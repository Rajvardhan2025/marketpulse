// ========== APP STATE (single source of truth for storage/runtime) ==========
(function(){
  const KEYS={
    FINNHUB_KEY:'sigint_finnhub_key',
    PROXY_URL:'sigint_proxy_url',
    SCREENER_IDS:'sigint_screener_ids',
    EXCHANGE_CACHE:'sigint_exchange_cache',
    PORTFOLIOS:'sigint_portfolios',
    ACTIVE_PORTFOLIO:'sigint_active_portfolio',
    LEGACY_WATCHLIST:'sigint_watchlist',
    LEGACY_PORTFOLIO:'sigint_portfolio',
    SYMBOL_MARKETS:'sigint_symbol_markets',
    JOURNAL:'sigint_journal',
    PENDING_PORTFOLIO_SYNC:'sigint_pending_portfolio_sync',
    PENDING_ACTIVE_PORTFOLIO_SYNC:'sigint_pending_active_portfolio_sync'
  };

  function getLocal(key,fallback=''){
    const v=localStorage.getItem(key);
    return v===null?fallback:v;
  }
  function setLocal(key,value){ localStorage.setItem(key,String(value)); }
  function removeLocal(key){ localStorage.removeItem(key); }
  function getSession(key,fallback=''){
    const v=sessionStorage.getItem(key);
    return v===null?fallback:v;
  }
  function setSession(key,value){ sessionStorage.setItem(key,String(value)); }
  function removeSession(key){ sessionStorage.removeItem(key); }
  function getLocalJSON(key,fallback){
    try{
      const raw=localStorage.getItem(key);
      return raw?JSON.parse(raw):fallback;
    }catch(e){ return fallback; }
  }
  function setLocalJSON(key,value){ localStorage.setItem(key,JSON.stringify(value)); }
  function getSessionJSON(key,fallback){
    try{
      const raw=sessionStorage.getItem(key);
      return raw?JSON.parse(raw):fallback;
    }catch(e){ return fallback; }
  }
  function setSessionJSON(key,value){ sessionStorage.setItem(key,JSON.stringify(value)); }

  const runtime={
    finnhubKey:getLocal(KEYS.FINNHUB_KEY,''),
    proxyBase:getLocal(KEYS.PROXY_URL,'https://indexfusion-proxy.sauravkumarbehera.workers.dev'),
    isRefreshing:false
  };

  window.AppState={
    KEYS,
    runtime,
    getLocal,setLocal,removeLocal,getSession,setSession,removeSession,
    getLocalJSON,setLocalJSON,getSessionJSON,setSessionJSON,
    getFinnhubKey(){ return runtime.finnhubKey; },
    setFinnhubKey(v){
      runtime.finnhubKey=v||'';
      setLocal(KEYS.FINNHUB_KEY,runtime.finnhubKey);
    },
    getProxyBase(){ return runtime.proxyBase; },
    setProxyBase(v){
      runtime.proxyBase=v||'';
      setLocal(KEYS.PROXY_URL,runtime.proxyBase);
    }
  };
})();
