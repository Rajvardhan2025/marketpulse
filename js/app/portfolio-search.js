// ========== MULTI-PORTFOLIO ==========
// Structure: { "Default": { symbols:["AAPL","GOOG"], holdings:{ AAPL:{shares,avgPrice}, ... } }, ... }
function getAllPortfolios(){ return JSON.parse(localStorage.getItem('sigint_portfolios')||'{}'); }
// Firebase state — declared early so syncField() can safely check _currentUser during migration/init
let _fbDb=null, _fbAuth=null, _currentUser=null, _unsubSnapshot=null, _syncFromCloud=false;
let _pendingPortfolioSyncJSON=null, _pendingActivePortfolioSync=null;

function saveAllPortfolios(all){ localStorage.setItem('sigint_portfolios',JSON.stringify(all)); if(typeof syncField==='function') syncField('portfolios',all); }
function getActivePortfolioName(){ return localStorage.getItem('sigint_active_portfolio')||'Default'; }
function setActivePortfolioName(n){ localStorage.setItem('sigint_active_portfolio',n); if(typeof syncField==='function') syncField('activePortfolio',n); }

// Migrate old data: sigint_watchlist (shared symbols) + sigint_portfolio (single holdings) → per-portfolio
(function migratePortfolio(){
  const all=getAllPortfolios();
  const oldWL=localStorage.getItem('sigint_watchlist');
  const oldPF=localStorage.getItem('sigint_portfolio');
  // Already migrated to new structure — check if any portfolio has .symbols array
  const alreadyMigrated=Object.values(all).some(p=>Array.isArray(p.symbols));
  if(alreadyMigrated&&!oldWL&&!oldPF) return;
  // Old format portfolios (flat holdings without symbols array) need restructuring
  if(Object.keys(all).length && !alreadyMigrated){
    const syms=oldWL?JSON.parse(oldWL):[];
    for(const name of Object.keys(all)){
      const oldHoldings=all[name];
      all[name]={symbols:[...syms], holdings:oldHoldings||{}};
    }
    saveAllPortfolios(all);
    if(oldWL) localStorage.removeItem('sigint_watchlist');
    if(oldPF) localStorage.removeItem('sigint_portfolio');
    return;
  }
  // Fresh migration from old single-portfolio format
  if(oldWL||oldPF){
    const syms=oldWL?JSON.parse(oldWL):[];
    const holdings=oldPF?JSON.parse(oldPF):{};
    if(!all['Default']){
      all['Default']={symbols:syms, holdings:holdings};
      saveAllPortfolios(all);
    }
    if(oldWL) localStorage.removeItem('sigint_watchlist');
    if(oldPF) localStorage.removeItem('sigint_portfolio');
  }
})();

// Ensure at least one portfolio exists
function ensureDefaultPortfolio(){
  const all=getAllPortfolios();
  if(!Object.keys(all).length){ all['Default']={symbols:[],holdings:{},cash:0}; saveAllPortfolios(all); }
  // Ensure each portfolio has the new structure
  let changed=false;
  for(const name of Object.keys(all)){
    if(!Array.isArray(all[name].symbols)){ all[name]={symbols:[],holdings:all[name]||{}}; changed=true; }
    if(!all[name].holdings){ all[name].holdings={}; changed=true; }
    if(typeof all[name].cash!=='number'){ all[name].cash=0; changed=true; }
  }
  if(changed) saveAllPortfolios(all);
  if(!all[getActivePortfolioName()]){ setActivePortfolioName(Object.keys(all)[0]); }
}
ensureDefaultPortfolio();

// Symbol → market registry (US or INDIA), persisted in localStorage
const _symbolMarketMap=(function(){
  try{ return JSON.parse(localStorage.getItem('sigint_symbol_markets')||'{}'); }catch(e){ return {}; }
})();
function _saveSymbolMarketMap(){ try{ localStorage.setItem('sigint_symbol_markets',JSON.stringify(_symbolMarketMap)); }catch(e){} }
function setSymbolMarket(sym,market){ _symbolMarketMap[sym.toUpperCase()]=market; _saveSymbolMarketMap(); }
function getSymbolMarket(sym){
  const s=sym.toUpperCase();
  // 1. Explicit market tag (set at creation time via toggle) — authoritative
  const mapped=_symbolMarketMap[s];
  if(mapped) return mapped;
  // 2. Suffix/prefix heuristic for older stocks only
  if(s.endsWith('.NS')||s.endsWith('.BO')||s.startsWith('NSE:')||s.startsWith('BSE:')) return 'INDIA';
  // 3. No exchange cache fallback — never reclassify based on which API happened to work
  return null;
}

// Per-portfolio watchlist (symbols)
function getWatchlist(){
  const all=getAllPortfolios();
  const pf=all[getActivePortfolioName()];
  return pf?pf.symbols:[];
}
function saveWatchlist(list){
  const all=getAllPortfolios();
  if(!all[getActivePortfolioName()]) all[getActivePortfolioName()]={symbols:[],holdings:{},cash:0};
  all[getActivePortfolioName()].symbols=list;
  saveAllPortfolios(all);
}

// Per-portfolio holdings
function getPortfolio(){
  const all=getAllPortfolios();
  const pf=all[getActivePortfolioName()];
  return pf?pf.holdings:{};
}
function savePortfolio(holdings){
  const all=getAllPortfolios();
  if(!all[getActivePortfolioName()]) all[getActivePortfolioName()]={symbols:[],holdings:{},cash:0};
  all[getActivePortfolioName()].holdings=holdings;
  saveAllPortfolios(all);
}

// Per-portfolio cash balance
function getPortfolioCash(){
  const all=getAllPortfolios();
  const pf=all[getActivePortfolioName()];
  return pf&&typeof pf.cash==='number'?pf.cash:0;
}
function savePortfolioCash(amount){
  const all=getAllPortfolios();
  const name=getActivePortfolioName();
  if(!all[name]) all[name]={symbols:[],holdings:{},cash:0};
  all[name].cash=amount;
  saveAllPortfolios(all);
}

// Union of all symbols across all portfolios (for news/events fetching)
function getAllWatchlistSymbols(){
  const all=getAllPortfolios();
  const set=new Set();
  for(const pf of Object.values(all)){
    if(Array.isArray(pf.symbols)) pf.symbols.forEach(s=>set.add(s));
  }
  return [...set];
}

// Live price cache for portfolio calculations
const wlPriceCache={};
let liveUsdInrRate=null;
const USD_INR_FALLBACK_RATE=100;

function getUsdInrRate(){
  return (typeof liveUsdInrRate==='number'&&liveUsdInrRate>0)?liveUsdInrRate:USD_INR_FALLBACK_RATE;
}

function createPortfolio(){
  const inp=document.getElementById('pf-new-name');
  const name=inp.value.trim();
  if(!name) return;
  const all=getAllPortfolios();
  if(all[name]){ inp.value=''; switchPortfolio(name); return; }
  all[name]={symbols:[],holdings:{},cash:0};
  saveAllPortfolios(all);
  inp.value='';
  setActivePortfolioName(name);
  if(typeof renderAll==='function') renderAll(); else { renderPortfolioTabs(); renderWatchlist(); reapplyCachedPrices(); updatePortfolioSummary(); }
}

function deletePortfolio(name){
  const all=getAllPortfolios();
  if(Object.keys(all).length<=1) return;
  const updated={...all};
  delete updated[name];
  const nextActive=getActivePortfolioName()===name?Object.keys(updated)[0]:getActivePortfolioName();
  _pendingPortfolioSyncJSON=JSON.stringify(updated);
  _pendingActivePortfolioSync=nextActive;
  persistPendingPortfolioSyncState();
  localStorage.setItem('sigint_portfolios',JSON.stringify(updated));
  localStorage.setItem('sigint_active_portfolio',nextActive);
  if(typeof syncField==='function'){
    syncField('portfolios',updated);
    syncField('activePortfolio',nextActive);
  }
  if(typeof renderAll==='function') renderAll(); else { renderPortfolioTabs(); renderWatchlist(); reapplyCachedPrices(); updatePortfolioSummary(); }
}

let pendingDeletePortfolioName=null;

function requestDeletePortfolio(event,name){
  if(event){
    event.preventDefault();
    event.stopPropagation();
  }
  const all=getAllPortfolios();
  if(Object.keys(all).length<=1) return;
  pendingDeletePortfolioName=name;
  const modal=document.getElementById('portfolio-delete-modal');
  const nameEl=document.getElementById('portfolio-delete-name');
  if(nameEl) nameEl.textContent=`"${name}"`;
  if(modal) modal.classList.remove('hidden');
}

function closePortfolioDeleteModal(){
  pendingDeletePortfolioName=null;
  const modal=document.getElementById('portfolio-delete-modal');
  if(modal) modal.classList.add('hidden');
}

function confirmDeletePortfolio(){
  if(!pendingDeletePortfolioName) return;
  const name=pendingDeletePortfolioName;
  closePortfolioDeleteModal();
  deletePortfolio(name);
}

function switchPortfolio(name){
  setActivePortfolioName(name);
  _wlPage=0;
  if(typeof renderAll==='function') renderAll(); else { renderPortfolioTabs(); renderWatchlist(); reapplyCachedPrices(); updatePortfolioSummary(); }
}

function reapplyCachedPrices(){
  const list=getWatchlist();
  list.forEach(sym=>{
    if(wlPriceCache[sym]) updateWatchlistCard(sym,wlPriceCache[sym]);
    if(_extHoursCache[sym]) updateWatchlistExtHours(sym,_extHoursCache[sym]);
  });
  updatePortfolioSummary();
}

function renderPortfolioTabs(){
  const container=document.getElementById('pf-tabs');
  if(!container) return;
  const all=getAllPortfolios();
  const active=getActivePortfolioName();
  const names=Object.keys(all);
  const esc=typeof escapeHTML==='function'?escapeHTML:s=>s;
  container.innerHTML=names.map(name=>{
    const isActive=name===active;
    const activeCls=isActive?'bg-violet-900/40 text-violet-300 border-violet-600':'bg-slate-700/30 text-gray-500 border-slate-600/50 hover:bg-slate-700/60 hover:text-gray-300';
    const pf=all[name];
    const symCount=pf.symbols?pf.symbols.length:0;
    const safeName=esc(name);
    return `<div class="flex items-center gap-0.5">
      <button onclick="switchPortfolio('${name.replace(/'/g,"\\'")}')" class="px-3 py-1 rounded-l-lg text-[11px] font-semibold border ${activeCls} transition-colors">
        ${safeName}<span class="ml-1 text-[9px] opacity-60">${symCount?'('+symCount+')':''}</span>
      </button>${names.length>1?`<button onclick="requestDeletePortfolio(event,'${name.replace(/'/g,"\\'")}')" class="px-1.5 py-1 rounded-r-lg text-[11px] border border-l-0 ${isActive?'border-violet-600 text-violet-500 hover:text-red-400 hover:bg-red-900/20':'border-slate-600/50 text-gray-600 hover:text-red-400 hover:bg-red-900/20'} transition-colors" title="Delete ${safeName}">
        <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>`:`<span class="px-1.5 py-1 rounded-r-lg text-[11px] border border-l-0 ${isActive?'border-violet-600':'border-slate-600/50'}"></span>`}
    </div>`;
  }).join('');
}

function makeWatchlistCardHTML(sym){
  const esc=typeof escapeHTML==='function'?escapeHTML:s=>s;
  const safeSym=esc(sym);
  const pf=getPortfolio();
  const holding=pf[sym];
  const hasHolding=holding&&holding.shares>0;
  const sharesVal=hasHolding?holding.shares:'';
  const avgVal=hasHolding?holding.avgPrice:'';
  return `<div class="metric-card rounded-xl p-4 relative group cursor-pointer" id="wl-${safeSym}" onclick="openStockDetail('${safeSym}')">
      <button onclick="event.stopPropagation();removeWatchlistSymbol('${sym}')" class="absolute top-2 right-2 w-5 h-5 rounded flex items-center justify-center text-gray-600 hover:text-red-400 hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100" title="Remove">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
      <button onclick="event.stopPropagation();toggleHoldingEdit('${sym}')" class="absolute top-2 left-2 w-5 h-5 rounded flex items-center justify-center text-gray-600 hover:text-violet-400 hover:bg-violet-900/20 transition-colors opacity-0 group-hover:opacity-100" title="Edit holdings">
          <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      </button>
      <div class="text-[10px] font-semibold text-gray-400 tracking-wide font-mono mb-1 text-center">${safeSym}</div>
      <div class="text-xl font-bold text-gray-500 wl-value">\u2014</div>
      <div class="wl-ext-hours hidden text-center mt-0.5"></div>
      ${hasHolding?`<div class="wl-holding mt-2 pt-2 border-t border-slate-700/40">
        <div class="flex justify-between text-[10px] text-gray-400 font-mono"><span>${holding.shares} shares @ ${getSymbolMarket(sym)==='INDIA'?'\u20B9':'$'}${holding.avgPrice.toFixed(2)}</span></div>
        <div class="flex justify-between items-baseline mt-1"><span class="text-[10px] text-gray-500 font-mono">Position</span><span class="text-xs font-bold text-gray-300 wl-position">\u2014</span></div>
        <div class="flex justify-between items-baseline mt-0.5"><span class="text-[10px] text-gray-500 font-mono">P&L</span><span class="text-xs font-bold wl-pl text-gray-500">\u2014</span></div>
      </div>`:`<div class="wl-holding mt-2 pt-2 border-t border-slate-700/40 hidden">
        <div class="flex justify-between text-[10px] text-gray-400 font-mono wl-holding-info"></div>
        <div class="flex justify-between items-baseline mt-1"><span class="text-[10px] text-gray-500 font-mono">Position</span><span class="text-xs font-bold text-gray-300 wl-position">\u2014</span></div>
        <div class="flex justify-between items-baseline mt-0.5"><span class="text-[10px] text-gray-500 font-mono">P&L</span><span class="text-xs font-bold wl-pl text-gray-500">\u2014</span></div>
      </div>`}
      <div class="wl-edit hidden mt-2 pt-2 border-t border-slate-700/40" onclick="event.stopPropagation()">
        <div class="flex gap-2 mb-2">
          <div class="flex-1">
            <label class="text-[9px] text-gray-500 font-mono block mb-0.5">SHARES</label>
            <input type="number" min="0" step="any" value="${sharesVal}" class="wl-shares-input w-full text-xs px-2 py-1 rounded border border-slate-600 bg-slate-700/50 text-gray-200 font-mono focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-violet-500" placeholder="0">
          </div>
          <div class="flex-1">
            <label class="text-[9px] text-gray-500 font-mono block mb-0.5">AVG PRICE</label>
            <input type="number" min="0" step="any" value="${avgVal}" class="wl-avg-input w-full text-xs px-2 py-1 rounded border border-slate-600 bg-slate-700/50 text-gray-200 font-mono focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-violet-500" placeholder="0.00">
          </div>
        </div>
        <button onclick="event.stopPropagation();saveHolding('${sym}')" class="w-full text-[10px] font-semibold py-1 rounded bg-violet-900/40 border border-violet-700/50 text-violet-400 hover:bg-violet-800/50 transition-colors">Save</button>
      </div>
    </div>`;
}

function toggleHoldingEdit(sym){
  const card=document.getElementById('wl-'+sym);
  if(!card) return;
  const editDiv=card.querySelector('.wl-edit');
  if(editDiv) editDiv.classList.toggle('hidden');
}

function saveHolding(sym){
  const card=document.getElementById('wl-'+sym);
  if(!card) return;
  const shares=parseFloat(card.querySelector('.wl-shares-input').value)||0;
  const avgPrice=parseFloat(card.querySelector('.wl-avg-input').value)||0;
  const pf=getPortfolio();
  if(shares>0&&avgPrice>0){
    pf[sym]={shares,avgPrice};
  } else {
    delete pf[sym];
  }
  savePortfolio(pf);
  renderWatchlist();
  if(wlPriceCache[sym]) updateWatchlistCard(sym,wlPriceCache[sym]);
  updatePortfolioSummary();
  renderPortfolioTabs();
}

function addWatchlistSymbol(){
  const inp=document.getElementById('watchlist-input');
  const sym=inp.value.trim().toUpperCase();
  if(!sym) return;
  const list=getWatchlist();
  if(list.includes(sym)){ inp.value=''; return; }
  list.push(sym);
  // Record which market this symbol belongs to based on the toggle
  setSymbolMarket(sym,_tickerMarketMode);
  saveWatchlist(list);
  inp.value='';
  // Navigate to last page so the newly added stock is visible
  _wlPage=Math.ceil(list.length/WL_PAGE_SIZE)-1;
  renderWatchlist();
  if(FINNHUB_KEY){
    fetchFHWithFallback(sym).then(d=>updateWatchlistCard(sym,d)).catch(e=>console.warn('[SIGINT] watchlist quote failed:',sym,e.message));
  }
  renderPortfolioTabs();
}

// ========== TICKER SEARCH AUTOCOMPLETE ==========
let _tickerSearchTimer=null,_tickerResults=[],_tickerActiveIdx=-1;
let _tickerMarketMode='US';
let _indiaTickerIndex=null;
let _indiaTickerIndexLoadPromise=null;

function setTickerMarketMode(mode){
  _tickerMarketMode=mode==='INDIA'?'INDIA':'US';
  const usBtn=document.getElementById('ticker-mode-us');
  const indiaBtn=document.getElementById('ticker-mode-india');
  const inp=document.getElementById('watchlist-input');
  if(usBtn) usBtn.classList.toggle('active',_tickerMarketMode==='US');
  if(indiaBtn) indiaBtn.classList.toggle('active',_tickerMarketMode==='INDIA');
  if(inp){
    inp.placeholder=_tickerMarketMode==='INDIA'?'Search Indian company or ticker':'Search US symbol or company';
    inp.value='';
  }
  hideTickerDropdown();
}

/* ── Twitter / X feeds ── */
const _twitterAccounts={
  finance:[
    {handle:'WSJ',name:'Wall Street Journal',desc:'Breaking news & analysis from the WSJ'},
    {handle:'CNBC',name:'CNBC',desc:'First in business worldwide'},
    {handle:'markets',name:'Bloomberg Markets',desc:'Global markets coverage'},
    {handle:'ReutersBiz',name:'Reuters Business',desc:'Business & financial news'}
  ],
  war:[
    {handle:'WarMonitors',name:'War Monitor',desc:'Live conflict tracking & updates'},
    {handle:'sentdefender',name:'OSINTdefender',desc:'OSINT & geopolitical analysis'},
    {handle:'IntelCrab',name:'IntelCrab',desc:'Intelligence & conflict reporting'},
    {handle:'AFP',name:'AFP News Agency',desc:'Global news from Agence France-Presse'}
  ],
  accounts:[
    {handle:'elonmusk',name:'Elon Musk',desc:'Tesla, SpaceX, X'},
    {handle:'realDonaldTrump',name:'Donald Trump',desc:'45th & 47th President'},
    {handle:'CathieDWood',name:'Cathie Wood',desc:'ARK Invest CEO'},
    {handle:'jimcramer',name:'Jim Cramer',desc:'CNBC Mad Money'},
    {handle:'WarMonitors',name:'War Monitor',desc:'Live conflict tracking'},
    {handle:'zaborona',name:'Zaborona',desc:'Ukraine conflict coverage'}
  ]
};

function _escHtml(s){
  const d=document.createElement('div');d.textContent=s;return d.innerHTML;
}

// Static card — link to X profile with account info
function _makeTwitterCardStatic(a){
  return `<a href="https://x.com/${_escHtml(a.handle)}" target="_blank" rel="noopener" class="panel-card rounded-xl p-4 flex items-start gap-3 hover:bg-slate-700/50 transition-colors group cursor-pointer block no-underline">
    <div class="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0 text-gray-400 group-hover:text-gray-200 transition-colors">
      <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
    </div>
    <div class="min-w-0">
      <div class="text-sm font-semibold text-gray-200 group-hover:text-white transition-colors">${_escHtml(a.name)}</div>
      <div class="text-xs text-gray-500 font-mono">@${_escHtml(a.handle)}</div>
      <div class="text-xs text-gray-400 mt-1 leading-relaxed">${_escHtml(a.desc)}</div>
    </div>
    <svg class="w-4 h-4 text-gray-600 group-hover:text-gray-400 ml-auto flex-shrink-0 mt-1 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
  </a>`;
}

// Track which tabs have been loaded to avoid reloading
const _twitterTabLoaded={};

// Populate a tab with static handle cards (no tweet embeds)
function _loadTwitterTab(tabId){
  if(_twitterTabLoaded[tabId]) return;
  _twitterTabLoaded[tabId]=true;
  const accounts=_twitterAccounts[tabId];
  if(!accounts) return;
  const grid=document.querySelector('#twitter-tab-'+tabId+' .twitter-card-grid');
  if(!grid) return;
  grid.innerHTML=accounts.map(_makeTwitterCardStatic).join('');
}

function switchTwitterTab(tab){
  document.querySelectorAll('.twitter-tab-content').forEach(el=>el.classList.add('hidden'));
  document.querySelectorAll('.twitter-tab-btn').forEach(b=>b.classList.remove('active'));
  const panel=document.getElementById('twitter-tab-'+tab);
  if(panel){
    panel.classList.remove('hidden');
    _loadTwitterTab(tab);
  }
  document.querySelectorAll('.twitter-tab-btn').forEach(b=>{
    if(b.textContent.toLowerCase().includes(tab==='accounts'?'key':tab)) b.classList.add('active');
  });
}

// Initialize: load the default tab (finance) once widgets.js is ready or after timeout
function _initTwitterSection(){
  if(location.protocol==='file:'){
    // file:// — load static cards immediately
    _loadTwitterTab('finance');
    return;
  }
  // HTTP — wait for widgets.js, then load first tab with embeds
  const tryInit=()=>{
    if(window.twttr&&twttr.widgets){
      _loadTwitterTab('finance');
    }else{
      // widgets.js not loaded — try once more after 3s, then give up with static cards
      setTimeout(()=>_loadTwitterTab('finance'),3000);
    }
  };
  // Give widgets.js 3s to load
  setTimeout(tryInit,3000);
}
_initTwitterSection();

async function getIndiaTickerIndex(){
  if(_indiaTickerIndex) return _indiaTickerIndex;
  if(_indiaTickerIndexLoadPromise) return _indiaTickerIndexLoadPromise;
  _indiaTickerIndexLoadPromise=(async()=>{
    const res=await fetchT('data/india-equity.json',10000);
    if(!res.ok) throw new Error('India ticker index HTTP '+res.status);
    const raw=await res.json();
    if(!Array.isArray(raw)) throw new Error('India ticker index malformed payload');
    _indiaTickerIndex=raw
      .map(r=>{
        const symbol=(r&&r.symbol?r.symbol:'').trim().toUpperCase();
        const name=(r&&r.description?r.description:'').trim();
        return {
          symbol,
          description:name,
          type:'INDIA',
          searchText:(symbol+' '+name).toUpperCase()
        };
      })
      .filter(r=>r.symbol&&r.description);
    return _indiaTickerIndex;
  })();
  try{
    return await _indiaTickerIndexLoadPromise;
  }finally{
    _indiaTickerIndexLoadPromise=null;
  }
}

function onTickerInput(val){
  clearTimeout(_tickerSearchTimer);
  const q=val.trim();
  if(!q){hideTickerDropdown();return;}
  _tickerSearchTimer=setTimeout(()=>{
    if(_tickerMarketMode==='INDIA'){
      searchIndiaTickers(q).catch(e=>console.warn('[SIGINT] India ticker search failed:',e.message));
    }
    else fetchTickerSearch(q);
  },180);
}

async function fetchTickerSearch(q){
  if(!FINNHUB_KEY) return;
  try{
    const res=await fetchT(`https://finnhub.io/api/v1/search?q=${encodeURIComponent(q)}&token=${FINNHUB_KEY}`,5000);
    if(!res.ok) return;
    const data=await res.json();
    const results=(data.result||[]).filter(r=>r.type==='Common Stock'||r.type==='ETP'||r.type==='').slice(0,8);
    showTickerDropdown(results);
  }catch(e){/*silent*/}
}

async function searchIndiaTickers(q){
  const query=q.trim().toUpperCase();
  if(!query){hideTickerDropdown();return;}
  const results=(await getIndiaTickerIndex())
    .filter(r=>r.searchText.includes(query))
    .sort((a,b)=>{
      const aStarts=+(a.symbol.startsWith(query)||a.description.toUpperCase().startsWith(query));
      const bStarts=+(b.symbol.startsWith(query)||b.description.toUpperCase().startsWith(query));
      if(aStarts!==bStarts) return bStarts-aStarts;
      const aSym=a.symbol.startsWith(query)?0:1;
      const bSym=b.symbol.startsWith(query)?0:1;
      if(aSym!==bSym) return aSym-bSym;
      return a.description.localeCompare(b.description);
    })
    .slice(0,10);
  showTickerDropdown(results);
}

function showTickerDropdown(results){
  const dd=document.getElementById('ticker-search-dropdown');
  if(!dd) return;
  _tickerResults=results;_tickerActiveIdx=-1;
  if(!results.length){hideTickerDropdown();return;}
  const esc=typeof escapeHTML==='function'?escapeHTML:s=>s;
  dd.innerHTML=results.map((r,i)=>
    `<div class="ticker-result" data-idx="${i}" onmousedown="selectTickerResult(${i})">
       <span class="text-[11px] font-bold text-violet-300 font-mono">${esc(r.symbol)}</span>
       <span class="text-[10px] text-gray-400 truncate flex-1">${esc(r.description)}</span>
       <span class="ticker-result-meta">${esc(r.type||(_tickerMarketMode==='INDIA'?'INDIA':'US'))}</span>
     </div>`
  ).join('');
  dd.classList.remove('hidden');
}

function hideTickerDropdown(){
  const dd=document.getElementById('ticker-search-dropdown');
  if(dd) dd.classList.add('hidden');
  _tickerResults=[];_tickerActiveIdx=-1;
}

function selectTickerResult(idx){
  const r=_tickerResults[idx];
  if(!r) return;
  const inp=document.getElementById('watchlist-input');
  inp.value=r.symbol.toUpperCase();
  hideTickerDropdown();
  addWatchlistSymbol();
}

function handleWatchlistKeydown(e){
  const dd=document.getElementById('ticker-search-dropdown');
  const isOpen=dd&&!dd.classList.contains('hidden');
  if(isOpen){
    if(e.key==='ArrowDown'){e.preventDefault();_tickerActiveIdx=Math.min(_tickerActiveIdx+1,_tickerResults.length-1);updateTickerActive();}
    else if(e.key==='ArrowUp'){e.preventDefault();_tickerActiveIdx=Math.max(_tickerActiveIdx-1,-1);updateTickerActive();}
    else if(e.key==='Enter'){e.preventDefault();if(_tickerActiveIdx>=0)selectTickerResult(_tickerActiveIdx);else{hideTickerDropdown();addWatchlistSymbol();}}
    else if(e.key==='Escape') hideTickerDropdown();
  } else if(e.key==='Enter') addWatchlistSymbol();
}

function updateTickerActive(){
  document.querySelectorAll('.ticker-result').forEach((el,i)=>el.classList.toggle('active',i===_tickerActiveIdx));
}

document.addEventListener('click',e=>{
  const inp=document.getElementById('watchlist-input');
  const dd=document.getElementById('ticker-search-dropdown');
  if(!inp||!dd) return;
  if(!inp.contains(e.target)&&!dd.contains(e.target)) hideTickerDropdown();
});

function removeWatchlistSymbol(sym){
  const list=getWatchlist().filter(s=>s!==sym);
  saveWatchlist(list);
  // Also remove holdings for this symbol in the active portfolio
  const pf=getPortfolio();
  delete pf[sym];
  savePortfolio(pf);
  delete wlPriceCache[sym];
  renderWatchlist();
  renderPortfolioTabs();
}

const WL_PAGE_SIZE=16;
let _wlPage=0;

function renderWatchlist(){
  const container=document.getElementById('watchlist-cards');
  const list=getWatchlist();
  if(!list.length){
    container.innerHTML='<div id="watchlist-empty" class="col-span-full text-center py-6 text-[12px] text-gray-500 font-mono">No stocks in watchlist \u2014 add a symbol above</div>';
    updatePortfolioSummary();
    updateWlPagination(0,0);
    return;
  }
  const totalPages=Math.ceil(list.length/WL_PAGE_SIZE);
  if(_wlPage>=totalPages) _wlPage=totalPages-1;
  if(_wlPage<0) _wlPage=0;
  const start=_wlPage*WL_PAGE_SIZE;
  const pageSymbols=list.slice(start,start+WL_PAGE_SIZE);
  container.innerHTML=pageSymbols.map(sym=>makeWatchlistCardHTML(sym)).join('');
  updatePortfolioSummary();
  reapplyCachedPrices();
  updateWlPagination(list.length,totalPages);
}

function updateWlPagination(total,totalPages){
  const pag=document.getElementById('wl-pagination');
  if(!pag) return;
  if(total<=WL_PAGE_SIZE){ pag.classList.add('hidden'); return; }
  pag.classList.remove('hidden');
  const info=document.getElementById('wl-page-info');
  const start=_wlPage*WL_PAGE_SIZE+1;
  const end=Math.min(start+WL_PAGE_SIZE-1,total);
  if(info) info.textContent=start+'\u2013'+end+' of '+total;
  const prev=document.getElementById('wl-prev');
  const next=document.getElementById('wl-next');
  if(prev) prev.disabled=_wlPage===0;
  if(next) next.disabled=_wlPage>=totalPages-1;
}

function wlPagePrev(){ if(_wlPage>0){ _wlPage--; renderWatchlist(); } }
function wlPageNext(){ const list=getWatchlist(); if((_wlPage+1)*WL_PAGE_SIZE<list.length){ _wlPage++; renderWatchlist(); } }

function updateWatchlistCard(sym,data){
  const card=document.getElementById('wl-'+sym);
  if(!card) return;
  wlPriceCache[sym]=data;
  const el=card.querySelector('.wl-value');
  if(el){
    const pct=data.changePct||0;
    const down=pct<0;
    const color=down?'text-red-500':'text-gray-100';
    const badge=pctBadge(pct);
    const isIndian = getSymbolMarket(sym)==='INDIA';
    const currencySymbol = isIndian ? '₹' : '$';
    el.className='text-xl font-bold flex items-baseline gap-2 '+color;
    el.innerHTML=currencySymbol+fmtNum(data.price)+' '+badge;
  }
  const pf=getPortfolio();
  const holding=pf[sym];
  if(holding&&holding.shares>0){
    const holdingDiv=card.querySelector('.wl-holding');
    if(holdingDiv) holdingDiv.classList.remove('hidden');
    const posEl=card.querySelector('.wl-position');
    const plEl=card.querySelector('.wl-pl');
    const posValue=data.price*holding.shares;
    const costBasis=holding.avgPrice*holding.shares;
    const pl=posValue-costBasis;
    const plPct=costBasis>0?((pl/costBasis)*100):0;
    const isInrStock=getSymbolMarket(sym)==='INDIA';
    const cur=isInrStock?'\u20B9':'$';
    const positionDisplay=cur+posValue.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    if(posEl) posEl.textContent=positionDisplay;
    if(plEl){
      const sign=pl>=0?'+':'';
      const plColor=pl>=0?'text-emerald-400':'text-red-400';
      plEl.className='text-xs font-bold wl-pl '+plColor;
      const absPl=Math.abs(pl);
      const plDisplay=sign+cur+absPl.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
      plEl.innerHTML=plDisplay+' <span class="text-[9px] font-semibold">('+sign+plPct.toFixed(1)+'%)</span>';
    }
  }
  updatePortfolioSummary();
}

function updatePortfolioSummary(){
  const pf=getPortfolio();
  const cash=getPortfolioCash();
  const syms=Object.keys(pf).filter(s=>pf[s].shares>0);
  const summaryEl=document.getElementById('portfolio-summary');
  const noHoldingsEl=document.getElementById('pf-no-holdings');
  const hasHoldings=syms.length>0;
  const hasAnyPrice=syms.some(s=>wlPriceCache[s]);

  // Detect portfolio currency: all-India → ₹, all-US → $, mixed → $ (normalize)
  const pricedSyms=syms.filter(s=>wlPriceCache[s]);
  const indiaCount=pricedSyms.filter(s=>getSymbolMarket(s)==='INDIA').length;
  const usCount=pricedSyms.length-indiaCount;
  const isMixed=indiaCount>0&&usCount>0;
  const isAllIndia=indiaCount>0&&usCount===0;
  const cur=isAllIndia?'\u20B9':'$';

  // Compute stock values
  let stocksValue=0, totalCost=0, dayPL=0;
  const usdInrRate=getUsdInrRate();
  // Only normalize when portfolio is mixed (need common currency)
  const normalize=(value,isIndia)=>{
    if(!isMixed) return value; // same-currency portfolio: no conversion
    return isIndia?value/usdInrRate:value;
  };
  if(hasHoldings&&hasAnyPrice){
    syms.forEach(sym=>{
      const h=pf[sym];
      const d=wlPriceCache[sym];
      if(!d) return;
      const isIndia=getSymbolMarket(sym)==='INDIA';
      const mv=normalize(d.price*h.shares,isIndia);
      const cb=normalize(h.avgPrice*h.shares,isIndia);
      stocksValue+=mv;
      totalCost+=cb;
      const prev=d.prev||d.price;
      dayPL+=normalize((d.price-prev)*h.shares,isIndia);
    });
  }
  const totalValue=stocksValue+cash;
  const showSummary=(hasHoldings&&hasAnyPrice)||cash>0;
  if(showSummary){
    if(summaryEl) summaryEl.classList.remove('hidden');
    if(noHoldingsEl) noHoldingsEl.classList.add('hidden');
  } else {
    if(summaryEl) summaryEl.classList.add('hidden');
    if(noHoldingsEl) noHoldingsEl.classList.remove('hidden');
  }
  // Update stat cards
  const fmt=v=>cur+Math.round(Math.abs(v)).toLocaleString('en-US');
  const signedFmt=(v,pct)=>{
    const s=v>=0?'+':'\u2212';
    const c=v>=0?'text-emerald-400':'text-red-400';
    return `<span class="${c}">${s}${fmt(v)}</span><div class="text-[10px] font-mono ${c}">${v>=0?'+':''}${pct.toFixed(2)}%</div>`;
  };
  const totalPL=stocksValue-totalCost;
  const totalPLPct=totalCost>0?((totalPL/totalCost)*100):0;
  const prevCloseValue=stocksValue-dayPL;
  const dayPLPct=prevCloseValue>0?((dayPL/prevCloseValue)*100):0;
  document.getElementById('pf-total-value').innerHTML=cur+Math.round(totalValue).toLocaleString('en-US');
  document.getElementById('pf-cost-basis').innerHTML=cur+Math.round(totalCost).toLocaleString('en-US');
  document.getElementById('pf-total-pl').innerHTML=signedFmt(totalPL,totalPLPct);
  document.getElementById('pf-day-pl').innerHTML=signedFmt(dayPL,dayPLPct);
  // Cash card
  const cashDisplay=document.getElementById('pf-cash-display');
  if(cashDisplay) cashDisplay.textContent=cur+Math.round(cash).toLocaleString('en-US');
  // Allocation bar
  const stocksPct=totalValue>0?Math.round((stocksValue/totalValue)*100):0;
  const cashPct=totalValue>0?100-stocksPct:(cash>0?100:0);
  const allocText=document.getElementById('pf-alloc-text');
  if(allocText) allocText.textContent=totalValue>0?stocksPct+'% stocks \u00B7 '+cashPct+'% cash':'';
  const allocBar=document.getElementById('pf-alloc-stocks');
  if(allocBar) allocBar.style.width=stocksPct+'%';
  const allocRow=document.getElementById('pf-alloc-row');
  if(allocRow) allocRow.style.display=totalValue>0?'':'none';
}

function toggleCashEdit(){
  const editDiv=document.getElementById('pf-cash-edit');
  if(!editDiv) return;
  const isHidden=editDiv.classList.toggle('hidden');
  if(!isHidden){
    const inp=document.getElementById('pf-cash-input');
    if(inp){ inp.value=getPortfolioCash()||''; inp.focus(); }
  }
}

function saveCashBalance(){
  const inp=document.getElementById('pf-cash-input');
  if(!inp) return;
  const amount=parseFloat(inp.value)||0;
  savePortfolioCash(Math.max(0,amount));
  document.getElementById('pf-cash-edit').classList.add('hidden');
  updatePortfolioSummary();
}

// Init portfolio tabs
renderPortfolioTabs();

// ========== TOAST NOTIFICATIONS ==========
function showToast(msg, type='success'){
  const container=document.getElementById('toast-container');
  if(!container) return;
  const el=document.createElement('div');
  el.className='toast toast-'+type;
  el.textContent=msg;
  container.appendChild(el);
  setTimeout(()=>{
    el.classList.add('toast-out');
    el.addEventListener('animationend',()=>el.remove());
  },3000);
}

// ========== XSS SANITIZATION ==========
function escapeHTML(str){
  const d=document.createElement('div');
  d.textContent=str;
  return d.innerHTML;
}
