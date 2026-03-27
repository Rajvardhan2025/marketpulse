// ========== API CONFIG ==========
let FINNHUB_KEY = localStorage.getItem('sigint_finnhub_key') || '';
if(!FINNHUB_KEY){ document.getElementById('api-key-banner').style.display='flex'; }
// CORS proxy — Cloudflare Worker (override via localStorage if needed)
let PROXY_BASE = localStorage.getItem('sigint_proxy_url') || 'https://indexfusion-proxy.sauravkumarbehera.workers.dev';
function saveProxyUrl(){
  let v=document.getElementById('proxy-url-input').value.trim().replace(/\/+$/,'');
  if(v){ localStorage.setItem('sigint_proxy_url',v); PROXY_BASE=v;
    document.getElementById('proxy-banner').style.display='none';
    if(typeof showToast==='function') showToast('CORS proxy saved — refreshing…','success');
    refreshAll(); }
}

function saveFinnhubKey(){
  const v=document.getElementById('finnhub-key-input').value.trim();
  if(v){ localStorage.setItem('sigint_finnhub_key',v); FINNHUB_KEY=v;
    document.getElementById('api-key-banner').style.display='none';
    if(typeof syncField==='function') syncField('settings',{finnhubKey:v});
    refreshAll(); }
}

// --- Settings page helpers ---
function initSettingsFields(){
  const fhInp=document.getElementById('settings-fh-key');
  const proxyInp=document.getElementById('settings-proxy-url');
  const fhStatus=document.getElementById('settings-fh-status');
  const proxyStatus=document.getElementById('settings-proxy-status');
  if(fhInp) fhInp.value=FINNHUB_KEY||'';
  if(proxyInp) proxyInp.value=PROXY_BASE||'';
  if(fhStatus) {
    if(FINNHUB_KEY){ fhStatus.textContent='Active'; fhStatus.className='text-[10px] font-mono text-emerald-400'; }
    else { fhStatus.textContent='Not set'; fhStatus.className='text-[10px] font-mono text-amber-400'; }
  }
  if(proxyStatus){
    if(PROXY_BASE){ proxyStatus.textContent='Active'; proxyStatus.className='text-[10px] font-mono text-emerald-400'; }
    else { proxyStatus.textContent='Not set'; proxyStatus.className='text-[10px] font-mono text-blue-400'; }
  }
}
function saveSettingsFinnhubKey(){
  const v=document.getElementById('settings-fh-key').value.trim();
  if(!v){ showToast('Please enter an API key','error'); return; }
  localStorage.setItem('sigint_finnhub_key',v); FINNHUB_KEY=v;
  document.getElementById('api-key-banner').style.display='none';
  // Also update the banner input if visible
  const bannerInp=document.getElementById('finnhub-key-input');
  if(bannerInp) bannerInp.value=v;
  if(typeof syncField==='function') syncField('settings',{finnhubKey:v});
  initSettingsFields();
  showToast('Finnhub API key saved — refreshing data...','success');
  refreshAll();
}
function saveSettingsProxyUrl(){
  let v=document.getElementById('settings-proxy-url').value.trim().replace(/\/+$/,'');
  if(!v){ showToast('Please enter a proxy URL','error'); return; }
  localStorage.setItem('sigint_proxy_url',v); PROXY_BASE=v;
  document.getElementById('proxy-banner').style.display='none';
  // Also update the banner input if visible
  const bannerInp=document.getElementById('proxy-url-input');
  if(bannerInp) bannerInp.value=v;
  initSettingsFields();
  showToast('CORS proxy URL saved — refreshing data...','success');
  refreshAll();
}

// ETF tickers proxying indices on Finnhub free tier
const FH_QUOTES = {
  sp500:'SPY', dow:'DIA', nasdaq:'QQQ', russell:'IWM',
  nikkei:'EWJ', nifty:'INDA', shanghai:'FXI'
};

// ========== CARD MAP (find cards by their label text) ==========
const cardMap = {};
(function initCardMap(){
  document.querySelectorAll('.metric-card, .sub-card').forEach(card=>{
    const label = card.querySelector('.tracking-wide');
    if(label) cardMap[label.textContent.trim()] = card;
  });
})();

// ========== FETCH HELPERS ==========
let isRefreshing = false;

// Fetch with timeout
function fetchT(url, ms=8000){
  const ctrl=new AbortController();
  const tid=setTimeout(()=>ctrl.abort(),ms);
  return fetch(url,{signal:ctrl.signal,credentials:'omit'}).finally(()=>clearTimeout(tid));
}

// Finnhub stock/ETF quote (CORS native, free tier)
async function fetchFH(symbol){
  if(!FINNHUB_KEY) throw new Error('No Finnhub key');
  const res=await fetchT(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_KEY}`);
  if(!res.ok) throw new Error('HTTP '+res.status);
  const d=await res.json();
  if(d.c===0&&d.d===null&&d.dp===null) throw new Error('No data for '+symbol);
  return {price:d.c, prev:d.pc, change:d.d||0, changePct:d.dp||0, currency:'USD'};
}

// Yahoo Finance quote fallback (no key)
async function fetchYahooQuote(symbol, market){
  const normalized=symbol.trim().toUpperCase();
  if(!normalized) throw new Error('No symbol');
  // Determine market: explicit param > symbol market registry > detect from suffix
  const mkt=market||(getSymbolMarket(normalized))||'US';

  let yfSym=normalized;
  if(yfSym.startsWith('NSE:')) yfSym=yfSym.slice(4);
  if(yfSym.startsWith('BSE:')) yfSym=yfSym.slice(4);
  if(yfSym.includes(':')) throw new Error('Unsupported symbol format for Yahoo: '+symbol);

  if(mkt==='INDIA'){
    // Indian stocks: add .NS suffix if not already present
    if(!yfSym.endsWith('.NS')&&!yfSym.endsWith('.BO')){
      yfSym=yfSym+'.NS';
    }
  }
  // US stocks: use symbol as-is (COIN, AAPL, etc.)

  const pts=await fetchYahooIntraday(yfSym);
  if(!pts||!pts.length) throw new Error('No Yahoo data for '+yfSym);
  const last=pts[pts.length-1];
  const prev=pts.length>1?pts[pts.length-2].close:pts[0].close;
  const price=last.close;
  const change=price-prev;
  const changePct=prev?((change/prev)*100):0;
  return {price, prev, change, changePct, currency:mkt==='INDIA'?'INR':'USD'};
}

// Screener.in quote for Indian stocks — fast, reliable daily prices via CORS proxy
const _screenerIdCache=(function(){
  try{ return JSON.parse(sessionStorage.getItem('sigint_screener_ids')||'{}'); }catch(e){ return {}; }
})();
function _saveScreenerIdCache(){ try{ sessionStorage.setItem('sigint_screener_ids',JSON.stringify(_screenerIdCache)); }catch(e){} }
// Throttle Screener.in calls — 4s gap between requests
let _screenerLastCall=0;
async function _screenerThrottle(){
  const now=Date.now(), gap=4000, wait=_screenerLastCall+gap-now;
  if(wait>0) await new Promise(r=>setTimeout(r,wait));
  _screenerLastCall=Date.now();
}

async function fetchScreenerQuote(symbol){
  const sym=symbol.trim().toUpperCase().replace(/^NSE:/,'').replace(/\.NS$/,'');
  if(!sym) throw new Error('No symbol');
  await _screenerThrottle();

  // Step 1: resolve screener company ID (cached in sessionStorage)
  let companyId=_screenerIdCache[sym];
  if(!companyId){
    let results;
    if(PROXY_BASE){
      const res=await fetchT(PROXY_BASE+'/screener?action=search&q='+encodeURIComponent(sym),8000);
      if(!res.ok) throw new Error('Screener proxy HTTP '+res.status);
      results=await res.json();
    }else{
      // Legacy fallback: public CORS proxies
      const searchUrl='https://www.screener.in/api/company/search/?q='+encodeURIComponent(sym);
      try{
        const res=await fetchT('https://api.allorigins.win/raw?url='+encodeURIComponent(searchUrl),6000);
        if(!res.ok) throw new Error('HTTP '+res.status);
        results=await res.json();
      }catch(e){
        const res=await fetchT('https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(searchUrl),6000);
        if(!res.ok) throw new Error('HTTP '+res.status);
        results=await res.json();
      }
    }
    if(!results||!results.length) throw new Error('Screener: no results for '+sym);
    const exact=results.find(r=>{
      const slug=(r.url||'').replace(/\/company\//,'').replace(/\/(consolidated\/)?$/,'').toUpperCase();
      return slug===sym;
    });
    companyId=(exact||results[0]).id;
    _screenerIdCache[sym]=companyId;
    _saveScreenerIdCache();
  }

  // Step 2: get chart prices (last 5 days of closing prices)
  await _screenerThrottle();
  let chartData;
  if(PROXY_BASE){
    const res=await fetchT(PROXY_BASE+'/screener?action=chart&id='+encodeURIComponent(companyId)+'&days=5',8000);
    if(!res.ok) throw new Error('Screener chart proxy HTTP '+res.status);
    chartData=await res.json();
  }else{
    const chartUrl='https://www.screener.in/api/company/'+companyId+'/chart/?q=Price&days=5';
    try{
      const res=await fetchT('https://api.allorigins.win/raw?url='+encodeURIComponent(chartUrl),6000);
      if(!res.ok) throw new Error('HTTP '+res.status);
      chartData=await res.json();
    }catch(e){
      const res=await fetchT('https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(chartUrl),6000);
      if(!res.ok) throw new Error('HTTP '+res.status);
      chartData=await res.json();
    }
  }

  const ds=chartData&&chartData.datasets&&chartData.datasets[0];
  if(!ds||!ds.values||!ds.values.length) throw new Error('Screener: no price data for '+sym);
  const vals=ds.values;
  const price=parseFloat(vals[vals.length-1][1]);
  const prev=vals.length>1?parseFloat(vals[vals.length-2][1]):price;
  if(isNaN(price)) throw new Error('Screener: invalid price for '+sym);
  const change=price-prev;
  const changePct=prev?((change/prev)*100):0;
  return {price, prev, change, changePct, currency:'INR'};
}

// Finnhub stock quote with fallback: direct US first, then NSE → Screener → Yahoo
// Exchange cache — remembers which API succeeded for each symbol to skip slow fallbacks
const _exchangeCache=(function(){
  try{ return JSON.parse(sessionStorage.getItem('sigint_exchange_cache')||'{}'); }catch(e){ return {}; }
})();
function _saveExchangeCache(){ try{ sessionStorage.setItem('sigint_exchange_cache',JSON.stringify(_exchangeCache)); }catch(e){} }

async function fetchFHWithFallback(symbol){
  const normalized=symbol.trim().toUpperCase();
  const cached=_exchangeCache[normalized];
  const knownMarket=getSymbolMarket(normalized); // 'US', 'INDIA', or null

  // If we know which exchange works, try it first (speed optimization)
  if(cached){
    try{
      let result;
      if(cached==='us') result=await fetchFH(normalized);
      else if(cached==='yahoo') result=await fetchYahooQuote(normalized, knownMarket||'INDIA');
      else if(cached==='screener') result=await fetchScreenerQuote(normalized);
      if(result) return result;
    }catch(e){
      // Cached exchange failed — fall through to full chain
      delete _exchangeCache[normalized];
    }
  }

  // ─── PATH 1: INDIA → Yahoo Finance first, then Screener ───
  if(knownMarket==='INDIA'){
    try{
      const r=await fetchYahooQuote(normalized,'INDIA');
      _exchangeCache[normalized]='yahoo'; _saveExchangeCache();
      return r;
    }catch(err){
      console.warn('[SIGINT] Yahoo India failed for',normalized,err.message);
    }
    try{
      const r=await fetchScreenerQuote(normalized);
      _exchangeCache[normalized]='screener'; _saveExchangeCache();
      return r;
    }catch(err){
      console.warn('[SIGINT] Screener.in failed for',normalized,err.message);
    }
    throw new Error('All India sources failed for '+normalized);
  }

  // ─── PATH 2: US (explicit or unknown) → Finnhub first, then Yahoo Finance ───
  // Unknown/untagged stocks default to the US path (never fall into India APIs)
  try{
    const r=await fetchFH(normalized);
    _exchangeCache[normalized]='us'; _saveExchangeCache();
    return r;
  }catch(err){
    console.warn('[SIGINT] Finnhub failed for',normalized,err.message);
  }
  try{
    const r=await fetchYahooQuote(normalized,'US');
    _exchangeCache[normalized]='us'; _saveExchangeCache(); // still tag as 'us' — don't reclassify
    return r;
  }catch(err2){
    console.warn('[SIGINT] Yahoo US failed for',normalized,err2.message);
  }
  throw new Error('All US sources failed for '+normalized);
}

// ─── Critical Global News — multi-source aggregation ──────────
async function fetchFHNews(){
  if(!FINNHUB_KEY) return [];
  try{
    const res=await fetchT(`https://finnhub.io/api/v1/news?category=general&token=${FINNHUB_KEY}`);
    const articles=await res.json();
    return articles.slice(0,6).map(a=>({
      title:a.headline||'', link:a.url||'#',
      pubDate:new Date((a.datetime||0)*1000).toISOString(), source:a.source||'News'
    }));
  }catch(e){ console.warn('[IF] Finnhub news failed:',e.message); return []; }
}

async function fetchGoogleNewsQuery(query,count=5){
  if(!PROXY_BASE) return [];
  try{
    const res=await fetchT(PROXY_BASE+'/google-news?q='+encodeURIComponent(query)+'&count='+count,12000);
    if(!res.ok) return [];
    const data=await res.json();
    return (data.articles||[]).map(a=>({
      title:a.title||'', link:a.link||'#',
      pubDate:a.pubDate||'', source:a.source||'News'
    }));
  }catch(e){ console.warn('[IF] Google News query failed:',query,e.message); return []; }
}

function dedupeNewsByTitle(articles){
  const seen=new Map();
  return articles.filter(a=>{
    const key=(a.title||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,60);
    if(!key||seen.has(key)) return false;
    // Also check partial overlap (first 40 chars match)
    const short=key.slice(0,40);
    for(const k of seen.keys()){ if(k.startsWith(short)||short.startsWith(k.slice(0,40))) return false; }
    seen.set(key,true);
    return true;
  });
}

async function fetchCriticalGlobalNews(){
  const queries=[
    {q:'"global markets" OR "world economy" OR "central bank" financial news',n:6},
    {q:'"Sensex" OR "Nifty" OR "RBI" India market news',n:6},
    {q:'"Federal Reserve" OR "tariffs" OR "trade war" OR "recession" stock market',n:6},
    {q:'stock market crash OR rally OR "interest rate" OR "oil prices" global',n:6}
  ];
  const [finnhub,...googleResults]=await Promise.all([
    fetchFHNews(),
    ...queries.map(q=>fetchGoogleNewsQuery(q.q,q.n))
  ]);
  const all=[...finnhub,...googleResults.flat()];
  // Sort by date (newest first)
  all.sort((a,b)=>{
    const da=a.pubDate?new Date(a.pubDate).getTime():0;
    const db=b.pubDate?new Date(b.pubDate).getTime():0;
    return db-da;
  });
  const deduped=dedupeNewsByTitle(all);
  return deduped.slice(0,20);
}

async function refreshNews(){
  const btn=document.getElementById('news-refresh-btn');
  const svg=btn?.querySelector('svg');
  if(btn) btn.disabled=true;
  if(svg) svg.classList.add('animate-spin');
  try{
    const articles=await fetchCriticalGlobalNews();
    updateNews(articles);
  }catch(e){ console.warn('[SIGINT] News refresh failed:',e.message); }
  if(svg) svg.classList.remove('animate-spin');
  if(btn) btn.disabled=false;
}

// ─── Polymarket Predictions — live from Gamma API ──────────────
const _polyRe=/\b(fed |federal reserve|rate cut|rate hike|interest rate|recession|tariff|inflation|bitcoin|btc |crypto|economy|stock market|s&p|gdp|treasury|crude oil|gold price|war |china|india|trade war|market crash|rally|employment|jobs report|unemployment|cpi |pce |monetary|fomc|central bank|debt ceiling|default)\b/i;
const _polySportsRe=/\b(nba|nfl|nhl|mlb|ncaa|premier league|champions league|ufc|boxing|tennis|formula|fifa|cricket|epl|wnba|mls|lpga|pga|atp|wta|game|match|finals|playoff|tournament|bout|fight|standings|longhorns|warriors|lakers|celtics|rockets|nets|bulls|bucks|knicks|cavaliers|pistons|thunder|spurs|heat|nuggets|76ers|pacers|hawks|grizzlies|pelicans|hornets|wizards|magic|raptors|timberwolves|blazers|mavericks|suns|kings|clippers|boilermakers)\b/i;

async function fetchPolymarketData(){
  if(!PROXY_BASE) return [];
  try{
    const res=await fetchT(PROXY_BASE+'/polymarket?limit=100',15000);
    if(!res.ok) return [];
    const markets=await res.json();
    // Filter for finance/macro/geopolitics topics, exclude sports
    const filtered=markets.filter(m=>{
      if(!m.question||!m.outcomePrices) return false;
      if(_polySportsRe.test(m.question)) return false;
      return _polyRe.test(m.question);
    }).map(m=>{
      const prices=JSON.parse(m.outcomePrices||'[]').map(Number);
      const outcomes=JSON.parse(m.outcomes||'[]');
      const yesPrice=prices[0]||0;
      const eventSlug=(m.events&&m.events[0]&&m.events[0].slug)||m.slug;
      return {
        question:m.question,
        slug:eventSlug,
        yesPrice,
        noPrice:prices[1]||0,
        outcomes,
        prices,
        volume24h:m.volume24hr||0,
        change24h:m.oneDayPriceChange||0
      };
    });
    // Sort by 24h volume descending
    filtered.sort((a,b)=>b.volume24h-a.volume24h);
    return filtered.slice(0,16);
  }catch(e){
    console.warn('[IF] Polymarket fetch failed:',e.message);
    return [];
  }
}

function polymarketBadge(pct){
  if(pct>=70) return 'bg-emerald-900/30 text-emerald-400';
  if(pct>=40) return 'bg-amber-900/30 text-amber-400';
  if(pct>=15) return 'bg-blue-900/30 text-blue-400';
  return 'bg-red-900/30 text-red-400';
}

function renderPolymarket(markets){
  const container=document.getElementById('polymarket-container');
  const badge=document.getElementById('polymarket-vol-badge');
  if(!container) return;
  if(!markets.length){
    container.innerHTML='<div class="col-span-full p-6 text-center text-[12px] text-gray-500 font-mono">No predictions available</div>';
    return;
  }
  // Total 24h volume
  const totalVol=markets.reduce((s,m)=>s+m.volume24h,0);
  if(badge){
    if(totalVol>=1e9) badge.textContent='$'+Math.round(totalVol/1e9)+'B+ 24H VOL';
    else if(totalVol>=1e6) badge.textContent='$'+Math.round(totalVol/1e6)+'M+ 24H VOL';
    else badge.textContent='LIVE';
  }
  // Split into two columns
  const half=Math.ceil(markets.length/2);
  const col1=markets.slice(0,half);
  const col2=markets.slice(half);
  const renderItem=m=>{
    const pct=Math.round(m.yesPrice*100);
    const cls=polymarketBadge(pct);
    const changeStr=m.change24h!==0?(' <span class="text-[9px] '+(m.change24h>0?'text-emerald-500':'text-red-500')+'">'+(m.change24h>0?'+':'')+Math.round(m.change24h*100)+'%</span>'):'';
    return `<a href="https://polymarket.com/event/${_escHtml(m.slug)}" target="_blank" rel="noopener" class="flex items-center justify-between flex-wrap gap-1 px-3 sm:px-4 py-2.5 sm:py-3 hover:bg-slate-700 transition-colors cursor-pointer"><span class="text-[12.5px] text-gray-300">${_escHtml(m.question)}</span><span class="text-[10px] font-semibold ${cls} px-2 py-0.5 rounded whitespace-nowrap">${pct}% Yes${changeStr}</span></a>`;
  };
  container.innerHTML=`<div class="divide-y divide-slate-700/30">${col1.map(renderItem).join('')}</div><div class="divide-y divide-slate-700/30 lg:border-l lg:border-slate-700/30">${col2.map(renderItem).join('')}</div>`;
}

async function refreshPolymarket(){
  const btn=document.getElementById('polymarket-refresh-btn');
  const svg=btn?.querySelector('svg');
  if(btn) btn.disabled=true;
  if(svg) svg.classList.add('animate-spin');
  try{
    const markets=await fetchPolymarketData();
    renderPolymarket(markets);
  }catch(e){ console.warn('[IF] Polymarket refresh failed:',e.message); }
  if(svg) svg.classList.remove('animate-spin');
  if(btn) btn.disabled=false;
}

// Yahoo Finance 30D chart data (via CORS proxy, no key needed)
function parseYahooIntraday(json){
  const result=json.chart&&json.chart.result&&json.chart.result[0];
  if(!result||!result.timestamp) throw new Error('No data in response');
  const ts=result.timestamp;
  const closes=result.indicators.quote[0].close;
  const pts=[];
  for(let i=0;i<ts.length;i++){
    if(closes[i]!=null){
      const d=new Date(ts[i]*1000);
      pts.push({time:d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}),close:Math.round(closes[i]*100)/100});
    }
  }
  if(!pts.length) throw new Error('Empty data');
  return pts;
}

function parseYahooDailyQuote(json){
  const result=json.chart&&json.chart.result&&json.chart.result[0];
  if(!result) throw new Error('No data in response');
  const meta=result.meta||{};
  const ts=result.timestamp||[];
  const closes=result.indicators&&result.indicators.quote&&result.indicators.quote[0]&&result.indicators.quote[0].close;
  if(!closes) throw new Error('No close data');
  const pts=[];
  for(let i=0;i<ts.length;i++){
    if(closes[i]!=null) pts.push({ts:ts[i],close:Math.round(closes[i]*100)/100});
  }
  if(pts.length>=2){
    const last=pts[pts.length-1];
    const prev=pts[pts.length-2];
    const price=last.close;
    const change=price-prev.close;
    const changePct=prev.close?((change/prev.close)*100):0;
    return {price, prev:prev.close, change, changePct};
  }

  const price=typeof meta.regularMarketPrice==='number' ? meta.regularMarketPrice : (pts[0]&&pts[0].close);
  const prev=typeof meta.chartPreviousClose==='number' ? meta.chartPreviousClose : null;
  if(typeof price!=='number' || typeof prev!=='number') throw new Error('Not enough daily points');
  const change=price-prev;
  const changePct=prev?((change/prev)*100):0;
  return {price, prev, change, changePct};
}

async function fetchYahooDailyQuote(symbol){
  // Prefer Cloudflare Worker proxy (no CORS issues)
  if(PROXY_BASE){
    const res=await fetchT(PROXY_BASE+'/yahoo?symbol='+encodeURIComponent(symbol)+'&type=daily',10000);
    if(!res.ok) throw new Error('Yahoo proxy HTTP '+res.status);
    return parseYahooDailyQuote(await res.json());
  }
  // Legacy fallback: public CORS proxies
  const yUrl='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=5d&interval=1d';
  let lastErr;

  try{
    const res=await fetchT('https://api.allorigins.win/get?url='+encodeURIComponent(yUrl),8000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    const wrap=await res.json();
    if(!wrap||!wrap.contents) throw new Error('Empty proxy response');
    return parseYahooDailyQuote(JSON.parse(wrap.contents));
  }catch(e){lastErr=e;console.warn('[SIGINT] yahoo daily allorigins/get failed for',symbol+':',e.message);}

  try{
    const res=await fetchT('https://api.allorigins.win/raw?url='+encodeURIComponent(yUrl),8000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    return parseYahooDailyQuote(await res.json());
  }catch(e){lastErr=e;console.warn('[SIGINT] yahoo daily allorigins/raw failed for',symbol+':',e.message);}

  try{
    const res=await fetchT('https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(yUrl),8000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    return parseYahooDailyQuote(await res.json());
  }catch(e){lastErr=e;console.warn('[SIGINT] yahoo daily codetabs failed for',symbol+':',e.message);}

  try{
    const q2='https://query2.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=5d&interval=1d';
    const res=await fetchT(q2,8000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    return parseYahooDailyQuote(await res.json());
  }catch(e){lastErr=e;console.warn('[SIGINT] yahoo daily query2 failed for',symbol+':',e.message);}

  throw lastErr||new Error('All Yahoo daily quote sources failed');
}

// Yahoo quote summary — PE ratio and market cap
async function fetchStockFundamentals(symbol){
  if(!PROXY_BASE) return null;
  // Normalize symbol for Yahoo Finance
  let yfSym=symbol.trim().toUpperCase();
  if(yfSym.startsWith('NSE:')) yfSym=yfSym.slice(4)+'.NS';
  else if(yfSym.startsWith('BSE:')) yfSym=yfSym.slice(4)+'.BO';
  else if(getSymbolMarket(symbol)==='INDIA'&&!yfSym.endsWith('.NS')&&!yfSym.endsWith('.BO')) yfSym=yfSym+'.NS';
  try{
    const res=await fetchT(PROXY_BASE+'/yahoo?symbol='+encodeURIComponent(yfSym)+'&type=quote',10000);
    if(!res.ok) return null;
    const json=await res.json();
    const summary=json&&json.quoteSummary&&json.quoteSummary.result&&json.quoteSummary.result[0];
    if(!summary) return null;
    const price=summary.price||{};
    const detail=summary.summaryDetail||{};
    const pe=detail.trailingPE&&detail.trailingPE.raw!=null?detail.trailingPE.raw
            :(price.trailingPE&&price.trailingPE.raw!=null?price.trailingPE.raw:null);
    const mcapRaw=price.marketCap&&price.marketCap.raw!=null?price.marketCap.raw:null;
    // Earnings history — last 4 quarters beat/miss from Yahoo
    const ehRaw=(summary.earningsHistory&&summary.earningsHistory.history)||[];
    const liveEarnings=ehRaw.map(h=>({
      quarter:h.quarter&&h.quarter.fmt||null,
      epsActual:h.epsActual&&h.epsActual.raw!=null?h.epsActual.raw:null,
      epsEstimate:h.epsEstimate&&h.epsEstimate.raw!=null?h.epsEstimate.raw:null,
      surprise:h.surprisePercent&&h.surprisePercent.raw!=null?h.surprisePercent.raw:null
    })).filter(e=>e.quarter&&e.surprise!=null);

    // Firebase earnings sync — merge live Yahoo with stored historical data
    let earnings=liveEarnings;
    if(_fbDb&&_currentUser){
      try{
        const docRef=_fbDb.collection('earningsHistory').doc(yfSym);
        const snap=await docRef.get();
        const stored=snap.exists?snap.data().quarters||{}:{};
        // Build quarters map from live data (live wins on conflict)
        const liveMap={};
        liveEarnings.forEach(e=>{liveMap[e.quarter]={epsActual:e.epsActual,epsEstimate:e.epsEstimate,surprise:e.surprise};});
        const merged={...stored,...liveMap};
        // Check if there are new quarters not already in Firestore
        const newKeys=Object.keys(liveMap).filter(k=>!stored[k]||stored[k].epsActual!==liveMap[k].epsActual);
        if(newKeys.length){
          docRef.set({symbol:yfSym,quarters:merged,lastUpdated:firebase.firestore.FieldValue.serverTimestamp()},{merge:true})
            .catch(e=>console.warn('[IF] Earnings sync write failed:',e.message));
        }
        // Convert merged map back to array
        earnings=Object.entries(merged).map(([q,d])=>({quarter:q,epsActual:d.epsActual,epsEstimate:d.epsEstimate,surprise:d.surprise}))
          .filter(e=>e.quarter&&e.surprise!=null);
      }catch(e){
        console.warn('[IF] Earnings sync read failed:',e.message);
      }
    }
    // Extract pre-market / after-hours data from Yahoo price module
    const preMarketPrice=price.preMarketPrice&&price.preMarketPrice.raw!=null?price.preMarketPrice.raw:null;
    const preMarketChange=price.preMarketChange&&price.preMarketChange.raw!=null?price.preMarketChange.raw:null;
    const preMarketChangePct=price.preMarketChangePercent&&price.preMarketChangePercent.raw!=null?(price.preMarketChangePercent.raw*100):null;
    const postMarketPrice=price.postMarketPrice&&price.postMarketPrice.raw!=null?price.postMarketPrice.raw:null;
    const postMarketChange=price.postMarketChange&&price.postMarketChange.raw!=null?price.postMarketChange.raw:null;
    const postMarketChangePct=price.postMarketChangePercent&&price.postMarketChangePercent.raw!=null?(price.postMarketChangePercent.raw*100):null;
    const extendedHours={};
    if(preMarketPrice!=null) extendedHours.pre={price:preMarketPrice,change:preMarketChange,changePct:preMarketChangePct};
    if(postMarketPrice!=null) extendedHours.post={price:postMarketPrice,change:postMarketChange,changePct:postMarketChangePct};

    return {pe, marketCap:mcapRaw, earnings, extendedHours};
  }catch(e){
    console.warn('[IF] Fundamentals fetch failed for',symbol,e.message);
    return null;
  }
}

function fmtMarketCap(val){
  if(val==null) return null;
  if(val>=1e12) return (val/1e12).toFixed(2)+'T';
  if(val>=1e9) return (val/1e9).toFixed(2)+'B';
  if(val>=1e6) return (val/1e6).toFixed(1)+'M';
  if(val>=1e3) return (val/1e3).toFixed(0)+'K';
  return val.toString();
}

// Finnhub intraday candles — CORS native, real-time, no proxy needed
async function fetchFinnhubIntraday(symbol){
  if(!FINNHUB_KEY) throw new Error('No Finnhub key');
  const now=Math.floor(Date.now()/1000);
  // Look back 5 days to handle weekends/holidays, filter to most recent trading day
  const from=now-5*86400;
  const url=`https://finnhub.io/api/v1/stock/candle?symbol=${encodeURIComponent(symbol)}&resolution=5&from=${from}&to=${now}&token=${FINNHUB_KEY}`;
  const res=await fetchT(url,10000);
  if(!res.ok) throw new Error('HTTP '+res.status);
  const data=await res.json();
  if(data.s!=='ok'||!data.t||!data.c) throw new Error('No candle data for '+symbol);
  // Group by trading day, pick the most recent day with data
  const dayMap={};
  for(let i=0;i<data.t.length;i++){
    if(data.c[i]==null) continue;
    const d=new Date(data.t[i]*1000);
    const key=d.toISOString().slice(0,10);
    if(!dayMap[key]) dayMap[key]=[];
    dayMap[key].push({time:d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}),close:Math.round(data.c[i]*100)/100});
  }
  const days=Object.keys(dayMap).sort();
  if(!days.length) throw new Error('Empty candle data');
  const latestDay=dayMap[days[days.length-1]];
  if(!latestDay.length) throw new Error('Empty candle data');
  return latestDay;
}

async function fetchYahooIntraday(symbol){
  // Prefer Cloudflare Worker proxy (no CORS issues)
  if(PROXY_BASE){
    console.log('[SIGINT] worker proxy for',symbol);
    const res=await fetchT(PROXY_BASE+'/yahoo?symbol='+encodeURIComponent(symbol)+'&type=intraday',10000);
    if(!res.ok) throw new Error('Yahoo proxy HTTP '+res.status);
    const json=await res.json();
    const pts=parseYahooIntraday(json);
    console.log('[SIGINT] worker proxy OK for',symbol,pts.length,'pts');
    return pts;
  }
  // Legacy fallback: public CORS proxies
  const yUrl='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=1d&interval=5m';
  let lastErr;

  try{
    console.log('[SIGINT] allorigins/get for',symbol);
    const res=await fetchT('https://api.allorigins.win/get?url='+encodeURIComponent(yUrl),15000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    const wrap=await res.json();
    const json=JSON.parse(wrap.contents);
    const pts=parseYahooIntraday(json);
    console.log('[SIGINT] allorigins/get OK for',symbol,pts.length,'pts');
    return pts;
  }catch(e){lastErr=e;console.warn('[SIGINT] allorigins/get failed for',symbol+':',e.message);}

  try{
    console.log('[SIGINT] allorigins/raw for',symbol);
    const res=await fetchT('https://api.allorigins.win/raw?url='+encodeURIComponent(yUrl),15000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    const json=await res.json();
    const pts=parseYahooIntraday(json);
    console.log('[SIGINT] allorigins/raw OK for',symbol,pts.length,'pts');
    return pts;
  }catch(e){lastErr=e;console.warn('[SIGINT] allorigins/raw failed for',symbol+':',e.message);}

  try{
    console.log('[SIGINT] codetabs for',symbol);
    const res=await fetchT('https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(yUrl),15000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    const json=await res.json();
    const pts=parseYahooIntraday(json);
    console.log('[SIGINT] codetabs OK for',symbol,pts.length,'pts');
    return pts;
  }catch(e){lastErr=e;console.warn('[SIGINT] codetabs failed for',symbol+':',e.message);}

  try{
    console.log('[SIGINT] query2 direct for',symbol);
    const q2='https://query2.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=1d&interval=5m';
    const res=await fetchT(q2,15000);
    if(!res.ok) throw new Error('HTTP '+res.status);
    const json=await res.json();
    const pts=parseYahooIntraday(json);
    console.log('[SIGINT] query2 OK for',symbol,pts.length,'pts');
    return pts;
  }catch(e){lastErr=e;console.warn('[SIGINT] query2 failed for',symbol+':',e.message);}

  throw lastErr||new Error('All proxies failed for '+symbol);
}

// CoinGecko (no key, CORS native)
async function fetchCrypto(){
  const res=await fetchT('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true');
  if(!res.ok) throw new Error('CoinGecko HTTP '+res.status);
  return await res.json();
}

// Alternative.me Fear & Greed (no key, CORS native)
async function fetchFearGreed(){
  const res=await fetchT('https://api.alternative.me/fng/?limit=1');
  if(!res.ok) throw new Error('FnG HTTP '+res.status);
  const data=await res.json(); return data.data[0];
}

// DXY from Frankfurter exchange rates (no key, CORS native)
async function fetchDXY(){
  const yd=new Date();yd.setDate(yd.getDate()-1);
  while(yd.getDay()===0||yd.getDay()===6) yd.setDate(yd.getDate()-1);
  const ydStr=yd.toISOString().split('T')[0];
  const [tRes,yRes]=await Promise.all([
    fetchT('https://api.frankfurter.app/latest?base=USD&symbols=EUR,JPY,GBP,CAD,SEK,CHF'),
    fetchT(`https://api.frankfurter.app/${ydStr}?base=USD&symbols=EUR,JPY,GBP,CAD,SEK,CHF`)
  ]);
  const t=await tRes.json(), y=await yRes.json();
  function calcDXY(r){
    return 50.14348112*Math.pow(r.EUR,0.576)*Math.pow(r.JPY,0.136)*Math.pow(r.GBP,0.119)*Math.pow(r.CAD,0.091)*Math.pow(r.SEK,0.042)*Math.pow(r.CHF,0.036);
  }
  const now=calcDXY(t.rates), prev=calcDXY(y.rates);
  return {price:now, prev, change:now-prev, changePct:((now-prev)/prev)*100};
}

async function fetchUsdInr(){
  return await fetchYahooDailyQuote('INR=X');
}

async function fetchGold(){
  return await fetchYahooDailyQuote('GC=F');
}

async function fetchWti(){
  return await fetchYahooDailyQuote('CL=F');
}

// ========== VOLATILITY GAUGES (live) ==========
// BTC 30-day realized volatility from CoinGecko (no API key, no proxy)
async function fetchBtcDvol(){
  const res=await fetchT('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=30&interval=daily',10000);
  if(!res.ok) throw new Error('HTTP '+res.status);
  const json=await res.json();
  const prices=json&&json.prices;
  if(!prices||prices.length<3) throw new Error('Not enough price data');
  // Calculate annualized realized volatility from daily log returns
  const logReturns=[];
  for(let i=1;i<prices.length;i++){
    logReturns.push(Math.log(prices[i][1]/prices[i-1][1]));
  }
  const mean=logReturns.reduce((s,v)=>s+v,0)/logReturns.length;
  const variance=logReturns.reduce((s,v)=>s+(v-mean)*(v-mean),0)/(logReturns.length-1);
  const vol=Math.sqrt(variance)*Math.sqrt(365)*100; // annualized %
  return {price:vol, changePct:0};
}

async function fetchVolatilityGauges(){
  const out={};
  const [vixRes,indiaVixRes,btcVolRes]=await Promise.allSettled([
    fetchYahooDailyQuote('^VIX'),
    fetchYahooDailyQuote('^INDIAVIX'),
    fetchBtcDvol()
  ]);
  if(vixRes.status==='fulfilled') out.vix=vixRes.value;
  else console.warn('[SIGINT] CBOE VIX failed:',vixRes.reason?.message);
  if(indiaVixRes.status==='fulfilled') out.indiaVix=indiaVixRes.value;
  else console.warn('[SIGINT] India VIX failed:',indiaVixRes.reason?.message);
  if(btcVolRes.status==='fulfilled') out.btcVol=btcVolRes.value;
  else console.warn('[SIGINT] BTC DVOL failed:',btcVolRes.reason?.message);
  return out;
}

// ========== GLOBAL BONDS (Japan, India, China 10Y yields via CORS proxy) ==========
async function fetchGlobalBonds(){
  if(!PROXY_BASE) return null;
  try{
    const res=await fetchT(PROXY_BASE+'/bonds',10000);
    if(!res.ok) throw new Error('bonds proxy returned '+res.status);
    const json=await res.json();
    // CNBC JSON format: { FormattedQuoteResult: { FormattedQuote: [...] } }
    const quotes=json?.FormattedQuoteResult?.FormattedQuote;
    if(!quotes||!Array.isArray(quotes)) return null;
    const out={};
    quotes.forEach(q=>{
      const sym=(q.symbol||'').toUpperCase();
      const yld=parseFloat(q.last);
      const chg=parseFloat(q.change);
      const chgPct=parseFloat((q.change_pct||'').replace('%',''));
      if(isNaN(yld)) return;
      if(sym.startsWith('JP10Y')) out.jp={yield:yld,change:isNaN(chg)?null:chg,changePct:isNaN(chgPct)?null:chgPct,name:q.name||'Japan 10Y'};
      else if(sym.startsWith('IN10Y')) out.in={yield:yld,change:isNaN(chg)?null:chg,changePct:isNaN(chgPct)?null:chgPct,name:q.name||'India 10Y'};
      else if(sym.startsWith('CN10Y')) out.cn={yield:yld,change:isNaN(chg)?null:chg,changePct:isNaN(chgPct)?null:chgPct,name:q.name||'China 10Y'};
    });
    return out;
  }catch(e){
    console.warn('[SIGINT] Global bonds fetch failed:',e.message);
    return null;
  }
}

function updateGlobalBondsUI(bonds){
  if(!bonds) return;
  const map=[
    {key:'jp',label:'JGB 10-YEAR'},
    {key:'in',label:'INDIA 10Y BOND'},
    {key:'cn',label:'CHINA 10Y BOND'}
  ];
  map.forEach(({key,label})=>{
    const b=bonds[key];
    if(!b) return;
    const yldStr=b.yield.toFixed(2)+'%';
    const chgHtml=b.changePct!=null?' '+pctBadge(b.changePct):'';
    const color=b.changePct!=null&&b.changePct<0?'text-red-400':'text-gray-100';
    updateCard(label,yldStr+chgHtml,{color});
    // Update sub text with change context
    if(b.change!=null){
      const dir=b.change>=0?'Up':'Down';
      updateSub(label,dir+' '+Math.abs(b.change).toFixed(3)+' today');
    }
  });
}

function _vixLevel(val,thresholds){
  // thresholds: [low,mod,elevated] — anything above elevated is extreme
  if(val<thresholds[0]) return {label:'LOW',bg:'bg-emerald-900/30',text:'text-emerald-400',bar:'bg-emerald-400',valColor:'text-emerald-500'};
  if(val<thresholds[1]) return {label:'MOD',bg:'bg-amber-900/30',text:'text-amber-400',bar:'bg-amber-400',valColor:'text-amber-500'};
  if(val<thresholds[2]) return {label:'ELEVATED',bg:'bg-red-900/30',text:'text-red-400',bar:'bg-red-400',valColor:'text-red-500'};
  return {label:'EXTREME',bg:'bg-red-900/30',text:'text-red-400',bar:'bg-red-500',valColor:'text-red-500'};
}

function _vixFailCard(label,source){
  updateCard(label,'<span class="text-gray-500">N/A</span>',{color:'text-gray-500'});
  updateSub(label,'Failed to load from '+source);
}

function updateVolatilityUI(volData){
  // CBOE VIX
  if(volData.vix){
    const v=volData.vix;
    const lv=_vixLevel(v.price,[15,25,35]);
    updateCard('CBOE VIX (US)',v.price.toFixed(2)+' '+pctBadge(v.changePct),{color:lv.valColor});
    updateSub('CBOE VIX (US)',v.changePct>=0?'Elevated risk sentiment':'Declining fear');
    const card=cardMap['CBOE VIX (US)'];
    if(card){
      const bar=card.querySelector('[style*="width"]');
      if(bar){bar.style.width=Math.min(v.price/80*100,100).toFixed(0)+'%';bar.className='h-full rounded-full '+lv.bar;}
    }
  } else {
    _vixFailCard('CBOE VIX (US)','Yahoo Finance');
  }

  // India VIX
  if(volData.indiaVix){
    const v=volData.indiaVix;
    const lv=_vixLevel(v.price,[13,20,30]);
    updateCard('INDIA VIX',v.price.toFixed(2)+' '+pctBadge(v.changePct),{color:lv.valColor});
    updateSub('INDIA VIX',v.changePct>=0?'Elevated India market uncertainty':'India vol declining');
    const card=cardMap['INDIA VIX'];
    if(card){
      const bar=card.querySelector('[style*="width"]');
      if(bar){bar.style.width=Math.min(v.price/50*100,100).toFixed(0)+'%';bar.className='h-full rounded-full '+lv.bar;}
    }
  } else {
    _vixFailCard('INDIA VIX','Yahoo Finance');
  }

  // BTC Volatility (30-day realized)
  if(volData.btcVol){
    const v=volData.btcVol;
    const lv=_vixLevel(v.price,[40,60,80]);
    const chgHtml=v.changePct?(' '+pctBadge(v.changePct)):'';
    updateCard('BTC VOLATILITY (BVIV)',v.price.toFixed(1)+chgHtml,{color:lv.valColor});
    updateSub('BTC VOLATILITY (BVIV)','30-day realized vol');
    const card=cardMap['BTC VOLATILITY (BVIV)'];
    if(card){
      const bar=card.querySelector('[style*="width"]');
      if(bar){bar.style.width=Math.min(v.price/150*100,100).toFixed(0)+'%';bar.className='h-full rounded-full '+lv.bar;}
    }
  } else {
    _vixFailCard('BTC VOLATILITY (BVIV)','CoinGecko');
  }

  // Update section header badge
  const badge=document.getElementById('vix-section-badge');
  if(!badge) return;
  const vals=[volData.vix&&volData.vix.price,volData.indiaVix&&volData.indiaVix.price].filter(Boolean);
  if(!vals.length){
    badge.className='text-[10px] font-semibold tracking-wide bg-gray-800/50 text-gray-500 px-2.5 py-1 rounded-full';
    badge.textContent='UNAVAILABLE';
    return;
  }
  const maxVix=Math.max(...vals);
  const lv=_vixLevel(maxVix,[15,25,35]);
  badge.className=`text-[10px] font-semibold tracking-wide ${lv.bg} ${lv.text} px-2.5 py-1 rounded-full`;
  badge.textContent=lv.label;
}

