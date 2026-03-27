// ========== STOCK DETAIL POPUP ==========
let _sdCurrentSym=null;
function openStockDetail(sym){
  if(!sym) return;
  _sdCurrentSym=sym;
  const modal=document.getElementById('stock-detail-modal');
  if(!modal) return;
  modal.classList.remove('hidden');
  document.body.style.overflow='hidden';

  // Header: symbol + market badge
  const symEl=document.getElementById('sd-symbol');
  symEl.textContent=sym;
  const mkt=getSymbolMarket(sym);
  const badgeEl=document.getElementById('sd-market-badge');
  if(mkt==='INDIA'){
    badgeEl.textContent='INDIA';
    badgeEl.className='text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-900/30 text-amber-400';
  }else if(mkt==='US'){
    badgeEl.textContent='US';
    badgeEl.className='text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-900/30 text-blue-400';
  }else{
    badgeEl.textContent='';
    badgeEl.className='hidden';
  }

  // Price from cache
  const priceEl=document.getElementById('sd-price');
  const cached=wlPriceCache[sym];
  if(cached){
    const cur=mkt==='INDIA'?'\u20B9':'$';
    const pct=cached.changePct||0;
    const up=pct>=0;
    const color=pct<0?'text-red-500':'text-gray-100';
    priceEl.innerHTML=`<span class="${color}">${cur}${fmtNum(cached.price)}</span> ${pctBadge(pct)}`;
  }else{
    priceEl.innerHTML='<span class="text-gray-500">\u2014</span>';
  }

  // Reset fundamentals + earnings + extended hours
  const fundEl=document.getElementById('sd-fundamentals');
  if(fundEl) fundEl.classList.add('hidden');
  const earnSec=document.getElementById('sd-earnings-section');
  if(earnSec) earnSec.classList.add('hidden');
  const extHrsEl=document.getElementById('sd-extended-hours');
  if(extHrsEl) extHrsEl.classList.add('hidden');

  // Holdings
  const holdEl=document.getElementById('sd-holdings');
  const pf=getPortfolio();
  const h=pf[sym];
  if(h&&h.shares>0&&cached){
    const cur=mkt==='INDIA'?'\u20B9':'$';
    const posVal=cached.price*h.shares;
    const cost=h.avgPrice*h.shares;
    const pl=posVal-cost;
    const plPct=cost>0?((pl/cost)*100):0;
    const sign=pl>=0?'+':'';
    holdEl.textContent=`${h.shares} shares @ ${cur}${h.avgPrice.toFixed(2)} | Pos: ${cur}${fmtNum(posVal)} | P&L: ${sign}${plPct.toFixed(1)}%`;
    holdEl.classList.remove('hidden');
  }else{
    holdEl.classList.add('hidden');
  }

  // Cached news (show immediately)
  const cachedNews=_wlNewsAll.filter(n=>n.sym===sym);
  if(cachedNews.length) _renderSDNews(cachedNews);

  // Journal notes
  _renderSDJournal(sym);

  // Stock chat
  loadStockChats(sym);

  // Reset loading states for events/news
  document.getElementById('sd-events').innerHTML='<div class="flex items-center gap-1.5 animate-pulse text-xs text-gray-500 font-mono"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-width="2" stroke-dasharray="4 4"/></svg>Loading...</div>';
  if(!cachedNews.length) document.getElementById('sd-news').innerHTML='<div class="flex items-center gap-1.5 animate-pulse text-xs text-gray-500 font-mono py-2"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-width="2" stroke-dasharray="4 4"/></svg>Loading news...</div>';
  document.getElementById('sd-news-count').textContent='';

  // Background fetches
  _fetchStockDetailData(sym);

  // Wire footer buttons
  document.getElementById('sd-add-note-btn').onclick=()=>{
    closeStockDetail();
    const card=document.getElementById('wl-'+sym);
    if(card) openJournalPopup(card);
  };
  document.getElementById('sd-refresh-btn').onclick=()=>_fetchStockDetailData(sym);
}

function closeStockDetail(){
  stopChatListener();
  _sdCurrentSym=null;
  const modal=document.getElementById('stock-detail-modal');
  if(modal) modal.classList.add('hidden');
  document.body.style.overflow='';
}

async function _fetchStockDetailData(sym){
  if(_sdCurrentSym!==sym) return;
  const svg=document.getElementById('sd-refresh-btn')?.querySelector('svg');
  if(svg) svg.classList.add('animate-spin');

  const [newsRes,earnRes,fundRes]=await Promise.allSettled([
    fetchCompanyNews(sym,10),
    fetchEarningsDate(sym),
    fetchStockFundamentals(sym)
  ]);

  if(_sdCurrentSym!==sym){ if(svg) svg.classList.remove('animate-spin'); return; }

  // Render fundamentals (PE + Market Cap)
  if(fundRes.status==='fulfilled'&&fundRes.value){
    const f=fundRes.value;
    const peEl=document.getElementById('sd-pe');
    const mcapEl=document.getElementById('sd-mcap');
    const fundWrap=document.getElementById('sd-fundamentals');
    let hasData=false;
    if(peEl){
      if(f.pe!=null){ peEl.textContent='PE: '+f.pe.toFixed(1); hasData=true; }
      else peEl.textContent='';
    }
    if(mcapEl){
      if(f.marketCap!=null){
        const mkt=getSymbolMarket(sym);
        const cur=mkt==='INDIA'?'\u20B9':'$';
        mcapEl.textContent='MCap: '+cur+fmtMarketCap(f.marketCap);
        hasData=true;
      }else mcapEl.textContent='';
    }
    if(fundWrap){ if(hasData) fundWrap.classList.remove('hidden'); else fundWrap.classList.add('hidden'); }

    // Render earnings history
    const earnSection=document.getElementById('sd-earnings-section');
    const earnContainer=document.getElementById('sd-earnings');
    if(earnSection&&earnContainer&&f.earnings&&f.earnings.length){
      // Sort most recent first
      const sorted=[...f.earnings].sort((a,b)=>b.quarter.localeCompare(a.quarter));
      earnContainer.innerHTML=sorted.map(e=>{
        const d=new Date(e.quarter+'T00:00:00');
        const label=d.toLocaleDateString('en-US',{month:'short',year:'numeric'});
        const pct=e.surprise*100;
        const beat=pct>=0;
        const color=beat?'text-emerald-400':'text-red-400';
        const text=beat?'EPS beaten by '+pct.toFixed(2)+'%':'EPS missed by '+pct.toFixed(2)+'%';
        return `<div class="flex items-center justify-between py-2 border-b border-slate-700/30 last:border-b-0">
          <span class="text-xs text-gray-300 font-mono">${_escHtml(label)}</span>
          <span class="text-xs font-semibold ${color}">${_escHtml(text)}</span>
        </div>`;
      }).join('');
      earnSection.classList.remove('hidden');
    }else if(earnSection){
      earnSection.classList.add('hidden');
    }

    // Render extended hours (pre-market / after-hours) price
    const extEl=document.getElementById('sd-extended-hours');
    if(extEl&&f.extendedHours){
      const mkt=getSymbolMarket(sym);
      const cur=mkt==='INDIA'?'\u20B9':'$';
      const state=getMarketState(mkt==='INDIA'?'nifty':'sp');
      // Hide during regular market hours — live prices are showing
      if(state==='open'){ extEl.classList.add('hidden'); }
      else{
      // Show pre-market data during pre-market or closed hours, after-hours data during after-hours or closed
      const ext=state==='pre-market'?f.extendedHours.pre
               :state==='after-hours'?f.extendedHours.post
               :(f.extendedHours.pre||f.extendedHours.post);
      const label=state==='pre-market'?'Pre-Market'
                 :state==='after-hours'?'After Hours'
                 :(f.extendedHours.pre?'Pre-Market':'After Hours');
      if(ext&&ext.price!=null){
        const color=ext.changePct!=null&&ext.changePct<0?'text-red-400':'text-emerald-400';
        const sign=ext.changePct!=null&&ext.changePct>=0?'+':'';
        const chgStr=ext.changePct!=null?` <span class="${color} text-[10px] font-semibold">${sign}${ext.changePct.toFixed(2)}%</span>`:'';
        const labelColor=state==='pre-market'?'text-amber-400':state==='after-hours'?'text-blue-400':'text-gray-400';
        extEl.innerHTML=`<span class="text-[10px] font-mono ${labelColor} mr-1.5">${label}</span><span class="text-sm font-bold text-gray-200">${cur}${fmtNum(ext.price)}</span>${chgStr}`;
        extEl.classList.remove('hidden');
      }else{
        extEl.classList.add('hidden');
      }
      } // end else (not open)
    }else if(document.getElementById('sd-extended-hours')){
      document.getElementById('sd-extended-hours').classList.add('hidden');
    }
  }

  // Render news
  if(newsRes.status==='fulfilled'&&newsRes.value.length){
    _renderSDNews(newsRes.value);
  }else if(!_wlNewsAll.some(n=>n.sym===sym)){
    document.getElementById('sd-news').innerHTML='<div class="py-3 text-xs text-gray-500 font-mono text-center">No recent news found</div>';
    document.getElementById('sd-news-count').textContent='';
  }

  // Render earnings
  if(earnRes.status==='fulfilled'&&earnRes.value){
    const e=earnRes.value;
    const d=new Date(e.date+'T00:00:00');
    const dateStr=d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    const qtr=e.quarter&&e.year?'Q'+e.quarter+' '+e.year:'';
    const eps=e.epsEst!=null?'EPS est: $'+e.epsEst:'';
    const rev=e.revenueEst!=null?'Rev est: $'+(e.revenueEst/1e9).toFixed(1)+'B':'';
    const detail=[qtr,eps,rev].filter(Boolean).join(' \u00b7 ');
    document.getElementById('sd-events').innerHTML=`<div class="bg-amber-900/10 border border-amber-800/30 rounded-lg p-3">
      <div class="flex items-center gap-2 text-xs text-gray-200">
        <svg class="w-3.5 h-3.5 text-amber-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
        <span>Earnings: <span class="font-semibold">${dateStr}</span></span>
      </div>
      ${detail?`<div class="text-[10px] text-gray-400 font-mono mt-1.5 ml-5">${_escHtml(detail)}</div>`:''}
    </div>`;
  }else{
    document.getElementById('sd-events').innerHTML='<div class="py-2 text-xs text-gray-500 font-mono">No upcoming events</div>';
  }

  if(svg) svg.classList.remove('animate-spin');
}

function _renderSDNews(articles){
  const container=document.getElementById('sd-news');
  const countEl=document.getElementById('sd-news-count');
  if(!container) return;
  articles.sort((a,b)=>(b.time||0)-(a.time||0));
  container.innerHTML=articles.map(a=>{
    const ago=a.time?_timeAgo(a.time):'';
    const src=a.source?_escHtml(a.source):'';
    const meta=[src,ago].filter(Boolean).join(' \u00b7 ');
    return `<a href="${_escHtml(a.url)}" target="_blank" rel="noopener" class="flex items-start justify-between gap-3 px-1 py-2.5 hover:bg-slate-700/30 transition-colors group">
      <div class="min-w-0 flex-1">
        <div class="text-[12px] text-gray-200 leading-snug group-hover:text-blue-300 transition-colors">${_escHtml(a.title)}</div>
        <div class="text-[10px] text-gray-500 font-mono mt-0.5">${meta}</div>
      </div>
      <svg class="w-3 h-3 text-gray-600 group-hover:text-blue-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
    </a>`;
  }).join('');
  if(countEl) countEl.textContent=articles.length+' articles';
}

function _renderSDJournal(sym){
  const container=document.getElementById('sd-journal');
  if(!container) return;
  const entries=getJournal().filter(e=>e.itemKey===sym&&e.itemType==='stock');
  if(!entries.length){
    container.innerHTML='<div class="py-2 text-xs text-gray-500 font-mono">No journal notes for this stock</div>';
    return;
  }
  entries.sort((a,b)=>b.ts-a.ts);
  container.innerHTML=entries.slice(0,10).map(e=>{
    const d=new Date(e.ts);
    const dateStr=d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    const sentimentBadge=e.sentiment?`<span class="text-[9px] font-bold px-1.5 py-0.5 rounded ${e.sentiment==='bullish'?'bg-emerald-900/30 text-emerald-400':e.sentiment==='bearish'?'bg-red-900/30 text-red-400':'bg-gray-700/50 text-gray-400'}">${_escHtml(e.sentiment)}</span>`:'';
    const tags=(e.tags||[]).map(t=>`<span class="text-[9px] bg-slate-700/50 text-gray-400 px-1.5 py-0.5 rounded">${_escHtml(t)}</span>`).join('');
    return `<div class="bg-slate-800/40 border border-slate-700/30 rounded-lg p-3">
      <div class="flex items-center gap-2 mb-1.5">
        <span class="text-[10px] text-gray-500 font-mono">${dateStr}</span>
        ${sentimentBadge}${tags}
      </div>
      <div class="text-[12px] text-gray-300 leading-relaxed">${_escHtml(e.text)}</div>
    </div>`;
  }).join('');
}

function _timeAgo(date){
  const now=Date.now();
  const t=date instanceof Date?date.getTime():date;
  const diff=Math.max(0,now-t);
  const mins=Math.floor(diff/60000);
  if(mins<1) return 'just now';
  if(mins<60) return mins+'m ago';
  const hrs=Math.floor(mins/60);
  if(hrs<24) return hrs+'h ago';
  const days=Math.floor(hrs/24);
  return days+'d ago';
}

// Keyboard close
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&_sdCurrentSym) closeStockDetail();
});

async function fetchAllWatchlistNewsAndEvents(){
  const list=getAllWatchlistSymbols();
  if(!list.length||!FINNHUB_KEY) return;

  // Auto-default region based on market hours (only on first load, not manual refresh)
  if(!_wlNewsRegionUserSet) setWlNewsRegion(_getDefaultWlNewsRegion());

  const newsCol1=document.getElementById('wl-news-col1');
  const newsCol2=document.getElementById('wl-news-col2');
  const evtCol1=document.getElementById('wl-events-col1');
  const evtCol2=document.getElementById('wl-events-col2');

  // Show loading placeholders
  const regionLabel=_wlNewsRegion==='INDIA'?'India':'US';
  if(newsCol1) newsCol1.innerHTML='<div class="p-4 text-center text-[12px] text-blue-400 font-mono">Loading '+regionLabel+' news...</div>';
  if(newsCol2) newsCol2.innerHTML='';
  if(evtCol1) evtCol1.innerHTML='<div class="p-4 text-center text-[12px] text-blue-400 font-mono">Loading earnings...</div>';
  if(evtCol2) evtCol2.innerHTML='';

  // Progressive rendering: fetch in batches of 4, re-render after each batch
  const allNews=[];
  const allEarnings=[];

  for(let i=0;i<list.length;i+=4){
    const batch=list.slice(i,i+4);
    const settled=await Promise.allSettled(
      batch.flatMap(sym=>[
        fetchCompanyNews(sym).then(news=>({type:'news',data:news})),
        fetchEarningsDate(sym).then(earn=>({type:'earn',data:earn}))
      ])
    );
    settled.forEach(s=>{
      if(s.status!=='fulfilled') return;
      if(s.value.type==='news') allNews.push(...s.value.data);
      if(s.value.type==='earn'&&s.value.data) allEarnings.push(s.value.data);
    });

    // Progressive render after each batch
    if(allNews.length) renderWatchlistNews(allNews,newsCol1,newsCol2);
    if(allEarnings.length) renderWatchlistEarnings(allEarnings,evtCol1,evtCol2);

    if(i+4<list.length) await new Promise(r=>setTimeout(r,300));
  }

  // Final render (handles empty states — check filtered count, not raw)
  if(!_wlNewsAll.length){
    const label=_wlNewsRegion==='INDIA'?'Indian':'US';
    const hasRaw=allNews.length>0;
    newsCol1.innerHTML=hasRaw
      ?'<div class="p-4 text-center text-[12px] text-gray-500 font-mono">No '+label+' stocks in your watchlist.<br><span class="text-gray-600">Add '+label+' stocks to see their news.</span></div>'
      :'<div class="p-4 text-center text-[12px] text-gray-500 font-mono">No recent news found</div>';
    newsCol2.innerHTML='<div class="p-4 text-center text-[12px] text-gray-500 font-mono">&nbsp;</div>';
  }
  if(!allEarnings.length){
    evtCol1.innerHTML='<div class="p-4 text-center text-[12px] text-gray-500 font-mono">No upcoming earnings found</div>';
    evtCol2.innerHTML='<div class="p-4 text-center text-[12px] text-gray-500 font-mono">&nbsp;</div>';
  }
}

async function refreshWatchlistNews(){
  const btn=document.getElementById('wl-news-refresh-btn');
  const svg=btn?.querySelector('svg');
  if(btn) btn.disabled=true;
  if(svg) svg.classList.add('animate-spin');
  try{ await fetchAllWatchlistNewsAndEvents(); }catch(e){ console.warn('[SIGINT] WL news refresh failed:',e.message); }
  if(svg) svg.classList.remove('animate-spin');
  if(btn) btn.disabled=false;
}

// ========== UPDATE INTRADAY CHARTS ==========
function updateIntradayChart(key, pts){
  const cfg=CHART_CONFIG[key];
  if(!cfg||!pts||!pts.length) return;
  const chart=cfg.chart;
  const labels=pts.map(p=>p.time);
  const data=pts.map(p=>p.close);
  chart.data.labels=labels;
  chart.data.datasets[0].data=data;
  chart.options.scales.y.min=undefined;
  chart.options.scales.y.max=undefined;
  const down=data[data.length-1]<data[0];
  chart.data.datasets[0].borderColor=down?cfg.downHex:cfg.colorHex;
  chart.data.datasets[0].backgroundColor=function(ctx){
    const g=ctx.chart.ctx.createLinearGradient(0,0,0,220);
    const c=down?cfg.downColor:cfg.color;
    g.addColorStop(0,'rgba('+c+',0.12)');g.addColorStop(1,'rgba('+c+',0)');return g;
  };
  chart.options.scales.x.ticks.maxTicksLimit=8;
  chart.update();
}

function updateChartPriceInfo(key, pts){
  const el=document.getElementById('chart-price-'+key);
  if(!el||!pts||!pts.length) return;
  const current=pts[pts.length-1].close;
  const open=pts[0].close;
  const change=current-open;
  const pct=open?((change/open)*100):0;
  const up=change>=0;
  const color=up?'text-emerald-400':'text-red-400';
  const arrow=up?'&#9650;':'&#9660;';
  el.innerHTML=`<span class="text-lg font-bold text-gray-100">${current.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</span>`
    +`<span class="text-xs font-mono ${color}">${arrow} ${up?'+':''}${change.toFixed(2)} (${up?'+':''}${pct.toFixed(2)}%)</span>`;
}

// NSE/BSE holidays 2026 (YYYY-MM-DD in IST)
const _nseHolidays=new Set([
  '2026-01-26','2026-02-17','2026-03-10','2026-03-26','2026-03-27',
  '2026-03-30','2026-03-31','2026-04-14','2026-04-24','2026-05-01',
  '2026-06-25','2026-07-07','2026-08-15','2026-08-28','2026-10-02',
  '2026-10-20','2026-10-21','2026-10-23','2026-11-05','2026-11-16',
  '2026-12-25'
]);
// US market holidays 2026 (YYYY-MM-DD in ET)
const _usHolidays=new Set([
  '2026-01-01','2026-01-19','2026-02-16','2026-04-03',
  '2026-05-25','2026-06-19','2026-07-03','2026-09-07',
  '2026-11-26','2026-12-25'
]);

function getMarketState(key){
  const now=new Date();
  const utcH=now.getUTCHours(), utcM=now.getUTCMinutes();
  const mins=utcH*60+utcM;
  const day=now.getUTCDay();
  if(key==='nifty'){
    // IST = UTC+5:30. Market 9:15-15:30 IST = 3:45-10:00 UTC
    const istMins=mins+330;
    const istDay=(istMins>=1440)?((day+1)%7):day;
    const istM=istMins%1440;
    if(istDay===0||istDay===6) return 'closed';
    // Check NSE holidays (compute IST date)
    const istDate=new Date(now.getTime()+330*60000);
    const istStr=istDate.toISOString().slice(0,10);
    if(_nseHolidays.has(istStr)) return 'closed';
    if(istM>=555&&istM<930) return 'open';       // 9:15-15:30
    if(istM>=540&&istM<555) return 'pre-market';  // 9:00-9:15
    return 'closed';
  }
  // US markets: ET = UTC-4 (EDT) or UTC-5 (EST)
  // Approximate: use UTC-4 for Mar-Nov, UTC-5 for Nov-Mar
  const month=now.getUTCMonth();
  const etOffset=(month>=2&&month<=10)?240:300;
  let etMins=mins-etOffset;
  let etDay=day;
  if(etMins<0){ etMins+=1440; etDay=(day+6)%7; }
  if(etDay===0||etDay===6) return 'closed';
  // Check US holidays (compute ET date)
  const etDate=new Date(now.getTime()-etOffset*60000);
  const etStr=etDate.toISOString().slice(0,10);
  if(_usHolidays.has(etStr)) return 'closed';
  if(etMins>=570&&etMins<960) return 'open';         // 9:30-16:00
  if(etMins>=240&&etMins<570) return 'pre-market';    // 4:00-9:30
  if(etMins>=960&&etMins<1200) return 'after-hours';  // 16:00-20:00
  return 'closed';
}

function updateMarketStateBadges(){
  ['sp','nasdaq','nifty'].forEach(key=>{
    const el=document.getElementById('chart-state-'+key);
    if(!el) return;
    const state=getMarketState(key);
    const cfg={
      'open':       {bg:'bg-emerald-900/30',text:'text-emerald-400',dot:'bg-emerald-400',label:'LIVE',pulse:true},
      'pre-market': {bg:'bg-amber-900/30',text:'text-amber-400',dot:'bg-amber-400',label:'PRE-MKT',pulse:true},
      'after-hours':{bg:'bg-blue-900/30',text:'text-blue-400',dot:'bg-blue-400',label:'AFTER-HRS',pulse:false},
      'closed':     {bg:'bg-gray-800/50',text:'text-gray-500',dot:'bg-gray-500',label:'CLOSED',pulse:false}
    }[state];
    el.className=`text-[9px] font-semibold font-mono ${cfg.bg} ${cfg.text} px-2 py-0.5 rounded flex items-center gap-1`;
    el.innerHTML=`<span class="w-1.5 h-1.5 rounded-full ${cfg.dot}${cfg.pulse?' animate-pulse':''}"></span>${cfg.label}`;
  });
}

function updateHeaderMarketStatus(){
  const el=document.getElementById('header-market-status');
  if(!el) return;
  const india=getMarketState('nifty');
  const us=getMarketState('sp');
  let label,cls,dotCls;
  if(india==='open'&&us==='open'){
    label='India & US Markets Live';
    cls='bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    dotCls='bg-emerald-400 pulse-dot shadow-sm shadow-emerald-400/50';
  }else if(india==='open'){
    label='India Market Live';
    cls='bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    dotCls='bg-emerald-400 pulse-dot shadow-sm shadow-emerald-400/50';
  }else if(us==='open'){
    label='US Market Live';
    cls='bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    dotCls='bg-emerald-400 pulse-dot shadow-sm shadow-emerald-400/50';
  }else if(india==='pre-market'||us==='pre-market'){
    label='Pre-Market';
    cls='bg-amber-500/10 text-amber-400 border-amber-500/20';
    dotCls='bg-amber-400 animate-pulse';
  }else if(us==='after-hours'){
    label='US After-Hours';
    cls='bg-blue-500/10 text-blue-400 border-blue-500/20';
    dotCls='bg-blue-400';
  }else{
    label='Markets Closed';
    cls='bg-gray-500/10 text-gray-500 border-gray-500/20';
    dotCls='bg-gray-500';
  }
  el.className='inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wide px-2.5 py-1 rounded-full border '+cls;
  el.innerHTML='<span class="w-1.5 h-1.5 rounded-full '+dotCls+'"></span>'+label;
}

// Auto-refresh charts every 60s during market hours
let _chartAutoRefreshTimer=null;
function startChartAutoRefresh(){
  if(_chartAutoRefreshTimer) return;
  _chartAutoRefreshTimer=setInterval(()=>{
    const usState=getMarketState('sp');
    const inState=getMarketState('nifty');
    const usLive=usState==='open'||usState==='pre-market';
    const inLive=inState==='open'||inState==='pre-market';
    if(usLive||inLive){
      const fetchChartBg=async(key,ySym)=>{
        try{ const pts=await fetchYahooIntraday(ySym); updateIntradayChart(key,pts); updateChartPriceInfo(key,pts); }catch(e){}
      };
      const jobs=[];
      if(usLive){ jobs.push(fetchChartBg('sp','^GSPC')); jobs.push(fetchChartBg('nasdaq','^IXIC')); }
      if(inLive){ jobs.push(fetchChartBg('nifty','^NSEI')); }
      Promise.allSettled(jobs);
      // During pre-market: refresh watchlist quotes + extended hours for live pre-market prices
      if(usState==='pre-market'){
        fetchExtendedHoursForWatchlist().catch(()=>{});
        fetchIndexExtendedHours().catch(()=>{});
      }
      // Market is open — hide stale pre-market/after-hours labels
      if(usState==='open') hideAllExtendedHours();
      // Refresh watchlist quotes during any live session (already runs for open, now also pre-market)
      fetchWatchlistQuotes().catch(()=>{});
    }
    updateMarketStateBadges();
    updateHeaderMarketStatus();
  },60000);
}

// Refresh a single index chart on demand
const _chartSymbolMap={sp:'^GSPC',nasdaq:'^IXIC',nifty:'^NSEI'};
async function refreshSingleChart(key){
  const ySym=_chartSymbolMap[key];
  if(!ySym) return;
  const btn=document.querySelector(`[onclick="refreshSingleChart('${key}')"]`);
  const svg=btn?.querySelector('svg');
  if(btn){btn.disabled=true;}
  if(svg){svg.classList.add('animate-spin');}
  try{
    const pts=await fetchYahooIntraday(ySym);
    updateIntradayChart(key,pts); updateChartPriceInfo(key,pts);
  }catch(e){ console.warn('[SIGINT] Chart refresh failed for',key,e.message); }
  updateMarketStateBadges();
  if(btn){btn.disabled=false;}
  if(svg){svg.classList.remove('animate-spin');}
}

// Fetch live US Treasury yield curve from treasury.gov (CORS native, no key)
// CSV columns: Date,1Mo,1.5Mo,2Mo,3Mo,4Mo,6Mo,1Yr,2Yr,3Yr,5Yr,7Yr,10Yr,20Yr,30Yr
// Chart labels: 1M,  3M,  6M,  1Y,  2Y,  3Y,  5Y,  7Y, 10Y, 20Y, 30Y
// CSV indices:   0    3    5    6    7    8    9   10   11   12   13
const YIELD_CSV_COLS=[0,3,5,6,7,8,9,10,11,12,13];

function parseTreasuryCSV(csv){
  const lines=csv.trim().split('\n');
  if(lines.length<2) return [];
  const rows=[];
  for(let i=1;i<lines.length;i++){
    const cols=lines[i].split(',').map(c=>c.replace(/"/g,'').trim());
    const date=cols[0];
    const vals=YIELD_CSV_COLS.map(ci=>parseFloat(cols[ci+1]));
    if(vals.some(isNaN)) continue;
    rows.push({date,vals});
  }
  return rows;
}

async function fetchTreasuryYields(){
  const now=new Date();
  const curYear=now.getFullYear();
  const curMonth=String(now.getMonth()+1).padStart(2,'0');

  // Get 1 month ago date for the comparison curve
  const oneMonthAgo=new Date(now);
  oneMonthAgo.setMonth(oneMonthAgo.getMonth()-1);
  const agoYear=oneMonthAgo.getFullYear();
  const agoMonth=String(oneMonthAgo.getMonth()+1).padStart(2,'0');

  const baseUrl='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/all/';
  const mkUrl=(yr,mo)=>baseUrl+yr+mo+'?type=daily_treasury_yield_curve&field_tdr_date_value='+yr+'&page&_format=csv';

  // Fetch current month + previous months to cover 1-month-ago comparison
  const seen=new Set();
  const urls=[];
  [[curYear,curMonth],[agoYear,agoMonth]].forEach(([y,m])=>{
    const key=y+m; if(!seen.has(key)){ seen.add(key); urls.push(mkUrl(y,m)); }
  });
  // Also fetch month before ago-month in case ago date falls on first days
  const twoMonthsAgo=new Date(oneMonthAgo);
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth()-1);
  const twoAgoKey=twoMonthsAgo.getFullYear()+String(twoMonthsAgo.getMonth()+1).padStart(2,'0');
  if(!seen.has(twoAgoKey)){ urls.push(mkUrl(String(twoMonthsAgo.getFullYear()),String(twoMonthsAgo.getMonth()+1).padStart(2,'0'))); }

  const responses=await Promise.allSettled(urls.map(u=>fetchT(u,10000).then(r=>{if(!r.ok) throw new Error('HTTP '+r.status); return r.text();})));
  let allRows=[];
  responses.forEach(r=>{ if(r.status==='fulfilled') allRows=allRows.concat(parseTreasuryCSV(r.value)); });

  // Sort by date descending — CSV rows are newest first but we concat multiple months
  allRows.sort((a,b)=>new Date(b.date)-new Date(a.date));
  if(!allRows.length) throw new Error('No Treasury yield data');

  // Current = most recent row
  const current=allRows[0];

  // 1 month ago = find row closest to 1 month ago date
  const targetTs=oneMonthAgo.getTime();
  let agoRow=allRows.find(r=>new Date(r.date).getTime()<=targetTs);
  if(!agoRow) agoRow=allRows[allRows.length-1]; // fallback to oldest available

  // Update chart
  yieldChart.data.datasets[0].data=current.vals;
  yieldChart.data.datasets[1].data=agoRow.vals;

  const allVals=[...current.vals,...agoRow.vals];
  const mn=Math.min(...allVals),mx=Math.max(...allVals);
  yieldChart.options.scales.y.min=Math.floor(mn*5)/5-0.2;
  yieldChart.options.scales.y.max=Math.ceil(mx*5)/5+0.2;
  yieldChart.update();

  // Also update the yield cards in the US Treasury section
  return {current:current.vals, ago:agoRow.vals, currentDate:current.date, agoDate:agoRow.date};
}

// ========== MASTER REFRESH ==========
let _isInitialLoad=true; // first load fetches everything; subsequent refreshes skip closed-market stocks
async function refreshAll(){
  if(isRefreshing)return;
  isRefreshing=true;

  const btn=document.getElementById('refresh-btn');
  const icon=document.getElementById('refresh-icon');
  const status=document.getElementById('refresh-status');

  btn.disabled=true;
  btn.style.opacity='0.6';
  icon.style.animation='spin 1s linear infinite';
  status.textContent='Fetching live data...';
  status.className='text-[10px] text-blue-500 font-medium transition-colors';

  let results={};
  let ok=0;

  // Phase 1: Fast no-key APIs first so core cards update immediately
  status.textContent='Fetching crypto, DXY, sentiment & charts...';

  // Fire intraday chart fetches in background — all 3 in parallel via Yahoo Finance
  const fetchChartDirect=async(key,yahooSymbol)=>{
    try{
      const pts=await fetchYahooIntraday(yahooSymbol);
      updateIntradayChart(key,pts);
      updateChartPriceInfo(key,pts);
    }catch(e){
      console.warn('[SIGINT]',key,'Yahoo chart failed:',e.message);
    }
  };
  const yahooWork=Promise.allSettled([
    fetchChartDirect('sp','^GSPC'),
    fetchChartDirect('nasdaq','^IXIC'),
    fetchChartDirect('nifty','^NSEI')
  ]);

  const [cryptoRes,fgRes,dxyRes,yieldRes,volRes,bondsRes]=await Promise.allSettled([
    fetchCrypto(),fetchFearGreed(),fetchDXY(),fetchTreasuryYields(),fetchVolatilityGauges(),fetchGlobalBonds()
  ]);
  if(cryptoRes.status==='fulfilled'){ results.crypto=cryptoRes.value; ok++; }
  if(fgRes.status==='fulfilled'){ results.fearGreed=fgRes.value; ok++; }
  if(dxyRes.status==='fulfilled'){ results.dxy=dxyRes.value; ok++; }
  if(yieldRes.status==='fulfilled'){ results.yields=yieldRes.value; ok++; }
  else console.warn('[SIGINT] Treasury yields failed:',yieldRes.reason?.message);
  if(volRes.status==='fulfilled'){ results.vol=volRes.value; ok++; }
  else console.warn('[SIGINT] Volatility gauges failed:',volRes.reason?.message);
  if(bondsRes.status==='fulfilled'&&bondsRes.value){ results.bonds=bondsRes.value; ok++; }

  // Phase 2: Finnhub APIs (requires API key)
  if(FINNHUB_KEY){
    status.textContent='Fetching market quotes...';
    const quotes=await batchFHQuotes();
    Object.assign(results,quotes);
    ok+=Object.keys(quotes).length;

  }else{
    // Show helpful hint on Finnhub-dependent cards when no API key
    const noKeyHtml='<span class="text-[11px] text-gray-500 italic">Add API key</span>';
    ['S&P 500','DOW 30','NASDAQ','RUSSELL 2000','NIKKEI 225','NIFTY 50','SHANGHAI (CSI)'].forEach(k=>updateCard(k,noKeyHtml));
  }

  // Critical Global News (multi-source, no API key required for Google News)
  status.textContent='Fetching global news & predictions...';
  const [newsRes,polyRes]=await Promise.allSettled([fetchCriticalGlobalNews(),fetchPolymarketData()]);
  if(newsRes.status==='fulfilled'){ results.news=newsRes.value; ok++; }
  if(polyRes.status==='fulfilled'){ renderPolymarket(polyRes.value); ok++; }

  const total=Object.keys(FH_QUOTES).length+12; // +crypto+fg+dxy+usdInr+gold+oil+news+yahoo30d×3

  // ---- UPDATE UI ----

  // Inject VIX into results for ticker strip
  if(results.vol&&results.vol.vix) results.vix=results.vol.vix;

  // Ticker
  updateTicker(results);

  // Crypto & Safe Havens
  if(results.crypto&&results.crypto.bitcoin){
    const btc=results.crypto.bitcoin;
    const btcPct=btc.usd_24h_change||0;
    updateCard('BITCOIN / USD','$'+fmtNum(btc.usd)+' '+pctBadge(btcPct));
    if(results.fearGreed){
      const fg=results.fearGreed;
      updateSub('BITCOIN / USD','Fear index: '+fg.value+' \u00b7 '+fg.value_classification);
      const bar=cardMap['BITCOIN / USD']&&cardMap['BITCOIN / USD'].querySelector('[style*="width"]');
      if(bar){
        bar.style.width=fg.value+'%';
        const v=parseInt(fg.value);
        bar.className=bar.className.replace(/bg-(red|amber|emerald)-400/g,'');
        bar.classList.add(v<=25?'bg-red-400':v<=50?'bg-amber-400':'bg-emerald-400');
      }
    }
    if(results.crypto.ethereum){
      const eth=results.crypto.ethereum;
      updateSub('BITCOIN / USD','ETH: $'+fmtNum(eth.usd)+' | Fear: '+(results.fearGreed?results.fearGreed.value:'--'));
    }
  }
  if(results.gold) updateCard('GOLD / USD','$'+fmtNum(results.gold.price)+' '+pctBadge(results.gold.changePct));
  if(results.wti) updateCard('CRUDE OIL (WTI)','$'+results.wti.price.toFixed(2)+' '+pctBadge(results.wti.changePct));
  if(results.usdInr){
    liveUsdInrRate=results.usdInr.price;
    updateCard('USD / INR','₹'+results.usdInr.price.toFixed(2)+' '+pctBadge(results.usdInr.changePct));
    reapplyCachedPrices();
  }

  // Fetch slower FX/commodity quotes in the background so they never block the main refresh.
  const safeHavenWork=(async()=>{
    const [usdInrRes,goldRes,wtiRes]=await Promise.allSettled([
      fetchUsdInr(),fetchGold(),fetchWti()
    ]);
    if(usdInrRes.status==='fulfilled'){
      results.usdInr=usdInrRes.value;
      ok++;
      liveUsdInrRate=results.usdInr.price;
      updateCard('USD / INR','₹'+results.usdInr.price.toFixed(2)+' '+pctBadge(results.usdInr.changePct));
      reapplyCachedPrices();
    }else{
      console.warn('[SIGINT] USD/INR quote failed:',usdInrRes.reason?.message);
    }
    if(goldRes.status==='fulfilled'){
      results.gold=goldRes.value;
      ok++;
      updateCard('GOLD / USD','$'+fmtNum(results.gold.price)+' '+pctBadge(results.gold.changePct));
    }else{
      console.warn('[SIGINT] gold quote failed:',goldRes.reason?.message);
    }
    if(wtiRes.status==='fulfilled'){
      results.wti=wtiRes.value;
      ok++;
      updateCard('CRUDE OIL (WTI)','$'+results.wti.price.toFixed(2)+' '+pctBadge(results.wti.changePct));
    }else{
      console.warn('[SIGINT] WTI quote failed:',wtiRes.reason?.message);
    }
    // Re-render signal matrix now that gold/oil/dxy are available
    updateSignalMatrix(results);
  })();
  safeHavenWork.catch(e=>console.warn('[SIGINT] safe haven background fetch failed:',e.message));

  // Treasury yields (from treasury.gov)
  if(results.yields){
    const y=results.yields.current;  // [1M,3M,6M,1Y,2Y,3Y,5Y,7Y,10Y,20Y,30Y]
    const a=results.yields.ago;
    const yFmt=(v,i)=>{
      const chg=v-a[i]; const up=chg>=0;
      const badge=`<span class="text-[10px] font-semibold ${up?'bg-emerald-900/30 text-emerald-400':'bg-red-900/30 text-red-400'} px-1.5 py-0.5 rounded">${up?'+':''}${chg.toFixed(2)}</span>`;
      return v.toFixed(2)+'% '+badge;
    };
    updateCard('2-YEAR',yFmt(y[4],4));
    updateCard('10-YEAR',yFmt(y[8],8));
    updateCard('20-YEAR',yFmt(y[9],9));
    updateCard('30-YEAR',yFmt(y[10],10));
  }

  // Volatility gauges (VIX, India VIX, BTC DVOL)
  if(results.vol) updateVolatilityUI(results.vol);

  // Equities (via ETF proxies)
  if(results.sp500) updateCard('S&P 500',fmtNum(results.sp500.price)+' '+pctBadge(results.sp500.changePct));
  if(results.dow) updateCard('DOW 30',fmtNum(results.dow.price)+' '+pctBadge(results.dow.changePct));
  if(results.nasdaq) updateCard('NASDAQ',fmtNum(results.nasdaq.price)+' '+pctBadge(results.nasdaq.changePct));
  if(results.russell) updateCard('RUSSELL 2000',fmtNum(results.russell.price)+' '+pctBadge(results.russell.changePct));

  // Global indices
  if(results.nikkei){
    const c=results.nikkei.changePct<0?'text-red-500':'text-gray-100';
    updateCard('NIKKEI 225',fmtNum(results.nikkei.price)+' '+pctBadge(results.nikkei.changePct),{color:c});
  }
  if(results.nifty){
    const c=results.nifty.changePct<0?'text-red-500':'text-gray-100';
    updateCard('NIFTY 50',fmtNum(results.nifty.price)+' '+pctBadge(results.nifty.changePct),{color:c});
  }
  if(results.shanghai){
    const c=results.shanghai.changePct<0?'text-red-500':'text-gray-100';
    updateCard('SHANGHAI COMP.',fmtNum(results.shanghai.price)+' '+pctBadge(results.shanghai.changePct),{color:c});
  }

  // Global bond yields (Japan, India, China 10Y)
  if(results.bonds) updateGlobalBondsUI(results.bonds);

  // Signal matrix (computed from all collected data)
  updateSignalMatrix(results);

  // News
  if(results.news) updateNews(results.news);

  // Truth Social (background — self-updating)
  fetchTruthSocial();

  // Watchlist: quotes + news/events in parallel, both non-blocking
  // Stagger news start by 2s to avoid Finnhub rate limit burst (60 calls/min free tier)
  const wlQuoteWork=fetchWatchlistQuotes();
  const wlNewsWork=new Promise(r=>setTimeout(r,2000)).then(()=>fetchAllWatchlistNewsAndEvents());
  // Extended hours (pre-market / after-hours) — fetch for watchlist + index cards during extended hours
  // When market is open, hide any stale pre-market labels instead of fetching
  if(getMarketState('sp')==='open') hideAllExtendedHours();
  const wlExtWork=wlQuoteWork.then(()=>fetchExtendedHoursForWatchlist());
  const idxExtWork=fetchIndexExtendedHours();
  wlQuoteWork.catch(e=>console.warn('[SIGINT] watchlist quotes failed:',e.message));
  wlNewsWork.catch(e=>console.warn('[SIGINT] watchlist news failed:',e.message));
  wlExtWork.catch(e=>console.warn('[SIGINT] extended hours fetch failed:',e.message));
  idxExtWork.catch(e=>console.warn('[SIGINT] index extended hours failed:',e.message));
  yahooWork.catch(e=>console.warn('[SIGINT] background chart fetch failed:',e.message));

  // Status
  const now=new Date();
  const timeStr=now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
  if(ok===0){
    status.textContent='All sources failed'+(!FINNHUB_KEY?' — add Finnhub key':'');
    status.className='text-[10px] text-red-500 font-medium';
  } else {
    status.textContent=ok+'/'+total+' updated \u00b7 '+timeStr;
    status.className=ok===total?'text-[10px] text-emerald-500 font-medium':'text-[10px] text-amber-500 font-medium';
  }

  _isInitialLoad=false;
  isRefreshing=false;
  btn.disabled=false;
  btn.style.opacity='1';
  icon.style.animation='';
}

