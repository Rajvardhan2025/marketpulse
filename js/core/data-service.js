// ========== DATA SERVICE (shared network helpers) ==========
(function(){
  function fetchWithTimeout(url, ms=8000){
    const ctrl=new AbortController();
    const tid=setTimeout(()=>ctrl.abort(),ms);
    return fetch(url,{signal:ctrl.signal,credentials:'omit'}).finally(()=>clearTimeout(tid));
  }

  function getFinnhubQuoteUrl(symbol){
    const key=window.AppState?window.AppState.getFinnhubKey():'';
    return `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${key}`;
  }
  function getFinnhubSearchUrl(query){
    const key=window.AppState?window.AppState.getFinnhubKey():'';
    return `https://finnhub.io/api/v1/search?q=${encodeURIComponent(query)}&token=${key}`;
  }
  function getFinnhubCompanyNewsUrl(symbol,from,to){
    const key=window.AppState?window.AppState.getFinnhubKey():'';
    return `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}&token=${key}`;
  }
  function getFinnhubEarningsUrl(symbol,from,to){
    const key=window.AppState?window.AppState.getFinnhubKey():'';
    return `https://finnhub.io/api/v1/calendar/earnings?symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}&token=${key}`;
  }
  function buildProxyUrl(pathAndQuery){
    const base=window.AppState?window.AppState.getProxyBase():'';
    return base?base+pathAndQuery:pathAndQuery;
  }

  window.DataService={
    fetchWithTimeout,
    getFinnhubQuoteUrl,
    getFinnhubSearchUrl,
    getFinnhubCompanyNewsUrl,
    getFinnhubEarningsUrl,
    buildProxyUrl
  };
})();
