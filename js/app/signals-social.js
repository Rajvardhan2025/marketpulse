// ========== MACRO SIGNAL MATRIX (live) ==========
function _sigBadge(label,type){
  const cls={
    bullish:'bg-emerald-900/30 text-emerald-400',
    bearish:'bg-red-900/30 text-red-400',
    neutral:'bg-amber-900/30 text-amber-400',
    na:'bg-gray-800/50 text-gray-500'
  }[type]||'bg-gray-800/50 text-gray-500';
  return `<span class="text-[10px] font-semibold ${cls} px-2 py-0.5 rounded">${label}</span>`;
}

function updateSignalMatrix(results){
  const body=document.getElementById('signal-matrix-body');
  if(!body) return;
  const rows=[];
  let score=0, count=0;

  function addRow(signal,value,badge,impl){
    rows.push(`<tr class="hover:bg-blue-500/5 transition-colors group signal-row" data-signal="${escapeHTML(signal)}" data-value="${escapeHTML(value.replace(/<[^>]*>/g,''))}" data-bias="${escapeHTML(badge.replace(/<[^>]*>/g,''))}"><td class="px-4 py-2.5 font-medium text-gray-200">${signal}</td><td class="px-4 py-2.5 text-gray-300 font-mono">${value}</td><td class="px-4 py-2.5">${badge}</td><td class="px-4 py-2.5 text-gray-500 relative"><span>${impl}</span><button class="journal-pencil-news ml-2 text-gray-500 hover:text-blue-400 transition-colors opacity-0 group-hover:opacity-100 inline-flex align-middle" aria-label="Add journal note" onclick="event.stopPropagation();openJournalPopup(this.closest('tr'))"><svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button></td></tr>`);
  }

  // 1. Yield curve 10Y-2Y spread
  if(results.yields){
    const y=results.yields.current;
    const spread=((y[8]-y[4])*100).toFixed(0); // basis points
    const bp=parseInt(spread);
    let bias,impl;
    if(bp<-20){bias=_sigBadge('Inverted','bearish');impl='Yield curve inverted — recession signal';score-=2;}
    else if(bp<10){bias=_sigBadge('Flat','neutral');impl='Near-flat curve — late cycle caution';score-=1;}
    else if(bp<50){bias=_sigBadge('Positive','bullish');impl='Yield curve normal — no inversion';score+=1;}
    else{bias=_sigBadge('Steep','bullish');impl='Steep curve — expansion signal';score+=1;}
    count++;
    addRow('10Y-2Y spread',(bp>=0?'+':'')+bp+'bp',bias,impl);
  }

  // 2. CBOE VIX
  if(results.vol&&results.vol.vix){
    const v=results.vol.vix.price;
    let bias,impl;
    if(v<15){bias=_sigBadge('Calm','bullish');impl='Low volatility — complacency or confidence';score+=1;}
    else if(v<20){bias=_sigBadge('Normal','neutral');impl='Typical market volatility';score+=0;}
    else if(v<30){bias=_sigBadge('Elevated','bearish');impl='Rising fear — hedging activity increasing';score-=1;}
    else{bias=_sigBadge('Extreme','bearish');impl='Panic-level vol — capitulation possible';score-=2;}
    count++;
    addRow('CBOE VIX',v.toFixed(2),bias,impl);
  }

  // 3. WTI Oil
  if(results.wti){
    const p=results.wti.price,chg=results.wti.changePct;
    let bias,impl;
    if(p>100){bias=_sigBadge('Bearish','bearish');impl='High energy costs — stagflation risk';score-=1;}
    else if(p>80){bias=_sigBadge('Elevated','neutral');impl='Above average — inflation pressure';score-=0.5;}
    else if(p>55){bias=_sigBadge('Normal','bullish');impl='Moderate oil — supportive for growth';score+=0.5;}
    else{bias=_sigBadge('Low','bullish');impl='Cheap energy — demand concern or supply glut';score+=0;}
    count++;
    addRow('WTI Crude Oil','$'+p.toFixed(2)+' '+pctBadge(chg),bias,impl);
  }

  // 4. Gold
  if(results.gold){
    const p=results.gold.price,chg=results.gold.changePct;
    let bias,impl;
    if(chg>2){bias=_sigBadge('Safe haven','bearish');impl='Strong gold bid — risk aversion rising';score-=1;}
    else if(chg>0){bias=_sigBadge('Bid','neutral');impl='Modest safe-haven demand';score-=0.5;}
    else if(chg>-2){bias=_sigBadge('Neutral','neutral');impl='Gold stable — balanced sentiment';score+=0;}
    else{bias=_sigBadge('Risk-on','bullish');impl='Gold selling off — risk appetite returning';score+=0.5;}
    count++;
    addRow('Gold','$'+fmtNum(p)+' '+pctBadge(chg),bias,impl);
  }

  // 5. BTC Fear & Greed
  if(results.fearGreed){
    const v=parseInt(results.fearGreed.value);
    const cls=results.fearGreed.value_classification;
    let bias,impl;
    if(v<=25){bias=_sigBadge('Extreme fear','bearish');impl='Historically a contrarian buy signal';score-=1;}
    else if(v<=45){bias=_sigBadge('Fear','bearish');impl='Cautious sentiment — risk aversion';score-=0.5;}
    else if(v<=55){bias=_sigBadge('Neutral','neutral');impl='Balanced crypto sentiment';score+=0;}
    else if(v<=75){bias=_sigBadge('Greed','bullish');impl='Optimism building — momentum positive';score+=0.5;}
    else{bias=_sigBadge('Extreme greed','neutral');impl='Euphoria — contrarian caution warranted';score+=0;}
    count++;
    addRow('BTC Fear/Greed',v+' · '+cls,bias,impl);
  }

  // 6. DXY (USD strength)
  if(results.dxy){
    const d=results.dxy;
    let bias,impl;
    if(d.price>106){bias=_sigBadge('Strong $','bearish');impl='Strong dollar headwind for equities & EM';score-=1;}
    else if(d.price>102){bias=_sigBadge('Firm','neutral');impl='Dollar firm — modest EM pressure';score-=0.5;}
    else if(d.price>98){bias=_sigBadge('Neutral','neutral');impl='Dollar balanced — no major currency stress';score+=0;}
    else{bias=_sigBadge('Weak $','bullish');impl='Weak dollar — tailwind for commodities & EM';score+=1;}
    count++;
    addRow('USD Strength (DXY)',d.price.toFixed(2)+' '+pctBadge(d.changePct),bias,impl);
  }

  // 7. S&P 500 trend
  if(results.sp500){
    const chg=results.sp500.changePct;
    let bias,impl;
    if(chg<-2){bias=_sigBadge('Sell-off','bearish');impl='Sharp equity decline — risk-off';score-=1;}
    else if(chg<-0.5){bias=_sigBadge('Weak','bearish');impl='Equities under pressure';score-=0.5;}
    else if(chg<0.5){bias=_sigBadge('Flat','neutral');impl='Range-bound — no clear direction';score+=0;}
    else if(chg<2){bias=_sigBadge('Positive','bullish');impl='Equities advancing — risk-on';score+=0.5;}
    else{bias=_sigBadge('Rally','bullish');impl='Strong rally — broad risk appetite';score+=1;}
    count++;
    addRow('S&P 500',''+fmtNum(results.sp500.price)+' '+pctBadge(chg),bias,impl);
  }

  // 8. India VIX
  if(results.vol&&results.vol.indiaVix){
    const v=results.vol.indiaVix.price;
    let bias,impl;
    if(v<13){bias=_sigBadge('Calm','bullish');impl='Low India vol — confidence in Nifty';score+=0.5;}
    else if(v<18){bias=_sigBadge('Normal','neutral');impl='Typical India market volatility';score+=0;}
    else if(v<25){bias=_sigBadge('Elevated','bearish');impl='Rising India uncertainty';score-=0.5;}
    else{bias=_sigBadge('High','bearish');impl='India markets stressed';score-=1;}
    count++;
    addRow('India VIX',v.toFixed(2),bias,impl);
  }

  // 9. Global equities composite (Nifty + Nikkei + Shanghai)
  const globalPcts=[];
  if(results.nifty) globalPcts.push({name:'Nifty',pct:results.nifty.changePct});
  if(results.nikkei) globalPcts.push({name:'Nikkei',pct:results.nikkei.changePct});
  if(results.shanghai) globalPcts.push({name:'Shanghai',pct:results.shanghai.changePct});
  if(globalPcts.length>=2){
    const avg=globalPcts.reduce((s,g)=>s+g.pct,0)/globalPcts.length;
    const valStr=globalPcts.map(g=>g.name+' '+pctBadge(g.pct)).join(' ');
    let bias,impl;
    if(avg<-2){bias=_sigBadge('Sell-off','bearish');impl='Global equity contagion spreading';score-=1;}
    else if(avg<-0.3){bias=_sigBadge('Weak','bearish');impl='International markets under pressure';score-=0.5;}
    else if(avg<0.3){bias=_sigBadge('Mixed','neutral');impl='Global markets range-bound';score+=0;}
    else if(avg<2){bias=_sigBadge('Positive','bullish');impl='Broad global equity strength';score+=0.5;}
    else{bias=_sigBadge('Rally','bullish');impl='Global risk-on rally';score+=1;}
    count++;
    addRow('Global equities',valStr,bias,impl);
  }

  // 10. BTC Volatility (DVOL)
  if(results.vol&&results.vol.btcVol){
    const v=results.vol.btcVol.price;
    let bias,impl;
    if(v<40){bias=_sigBadge('Low','bullish');impl='Crypto vol compressed — breakout possible';score+=0.5;}
    else if(v<60){bias=_sigBadge('Normal','neutral');impl='Typical crypto volatility';score+=0;}
    else if(v<80){bias=_sigBadge('Elevated','bearish');impl='Crypto vol rising — uncertainty';score-=0.5;}
    else{bias=_sigBadge('Extreme','bearish');impl='Crypto in turmoil — capitulation zone';score-=1;}
    count++;
    addRow('BTC Volatility (30D)',v.toFixed(1),bias,impl);
  }

  // Render rows (or "no data" message)
  if(rows.length===0){
    body.innerHTML='<tr><td colspan="4" class="px-4 py-4 text-center text-gray-500 text-[12px] font-mono">No signal data available</td></tr>';
  } else {
    body.innerHTML=rows.join('');
  }

  // Regime badge
  const badge=document.getElementById('matrix-regime-badge');
  if(!badge||!count) return;
  const avg=score/count;
  let regime;
  if(avg>0.4) regime={label:'RISK-ON',bg:'bg-emerald-900/30',text:'text-emerald-400'};
  else if(avg>-0.4) regime={label:'NEUTRAL',bg:'bg-amber-900/30',text:'text-amber-400'};
  else regime={label:'RISK-OFF',bg:'bg-red-900/30',text:'text-red-400'};
  badge.className=`text-[10px] font-semibold tracking-wide ${regime.bg} ${regime.text} px-2.5 py-1 rounded-full`;
  badge.textContent=regime.label;
}

// Batch Finnhub quotes (respects 60 calls/min rate limit)
async function batchFHQuotes(){
  const results={};
  const entries=Object.entries(FH_QUOTES);
  for(let i=0;i<entries.length;i+=4){
    const batch=entries.slice(i,i+4);
    const settled=await Promise.allSettled(batch.map(([k,sym])=>fetchFH(sym).then(d=>({key:k,data:d}))));
    settled.forEach(s=>{
      if(s.status==='fulfilled') results[s.value.key]=s.value.data;
      else console.warn('[SIGINT] quote failed:',s.reason?.message);
    });
    if(i+4<entries.length) await new Promise(r=>setTimeout(r,400));
  }
  return results;
}

function updateNews(articles){
  const container=document.getElementById('news-container');
  if(!container||!articles||!articles.length) return;

  container.innerHTML=articles.map((a,i)=>{
    const date=a.pubDate?new Date(a.pubDate):'';
    const dateStr=date?date.toLocaleDateString('en-US',{month:'short',day:'numeric'}):'';
    const isFirst=i===0;
    const borderCls=isFirst?'border-l-[3px] border-l-red-400':'';
    const breakTag='';
    const sourceName=a.source||'News';
    const cleanTitle=a.title.replace(/ - .+$/,'');
    return `<div class="news-item-wrap relative group border-b border-slate-700/30" style="break-inside:avoid">
      <a href="${a.link}" target="_blank" rel="noopener" class="news-item p-3.5 pr-9 ${borderCls} cursor-pointer transition-colors block hover:bg-slate-700" data-headline="${escapeHTML(cleanTitle)}" data-source="${escapeHTML(sourceName+' · '+dateStr)}">
        <div class="text-[12.5px] text-gray-300 leading-relaxed">${breakTag}${cleanTitle}</div>
        <div class="text-[10px] text-gray-400 font-mono mt-1.5">${sourceName} · ${dateStr}</div>
      </a>
      <button class="journal-pencil-news absolute top-3 right-2 text-gray-500 hover:text-blue-400 transition-colors opacity-0 group-hover:opacity-100" aria-label="Add journal note" onclick="event.stopPropagation();openJournalPopup(this.closest('.news-item-wrap'))"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
    </div>`;
  }).join('');
}

// ========== TRUTH SOCIAL ==========
function parseRSSXml(xml){
  const doc=new DOMParser().parseFromString(xml,'text/xml');
  const items=doc.querySelectorAll('item');
  const posts=[];
  items.forEach((item,i)=>{
    if(i>=4) return;
    const desc=item.querySelector('description');
    const title=item.querySelector('title');
    const link=item.querySelector('link');
    const pubDate=item.querySelector('pubDate');
    const raw=(desc?desc.textContent:'')|| (title?title.textContent:'');
    const text=raw.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
    if(!text) return;
    posts.push({text, link:link?link.textContent:'', date:pubDate?new Date(pubDate.textContent):null});
  });
  return posts;
}

async function fetchTruthSocial(){
  const container=document.getElementById('truth-posts');
  if(!container) return;
  try{
    let posts;
    const rssUrl='https://www.trumpstruth.org/feed';
    const cacheBust='&_='+Date.now();

    // Method 0: Cloudflare Worker proxy (preferred — no CORS issues)
    if(PROXY_BASE&&(!posts||!posts.length)){
      try{
        const res=await fetchT(PROXY_BASE+'/rss',8000);
        if(res.ok){
          const text=await res.text();
          if(text.includes('<item')) posts=parseRSSXml(text);
        }
      }catch(e){ console.warn('[SIGINT] Worker RSS proxy:',e.message); }
    }

    // Method 1: Legacy — Fetch raw RSS XML via public CORS proxy
    if(!posts||!posts.length){
      const proxies=[
        u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),
        u=>'https://api.allorigins.win/get?url='+encodeURIComponent(u),
        u=>'https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(u)
      ];
      for(const proxy of proxies){
        if(posts&&posts.length) break;
        try{
          const res=await fetchT(proxy(rssUrl),8000);
          if(!res.ok) throw new Error('HTTP '+res.status);
          let text=await res.text();
          try{ const j=JSON.parse(text); if(j.contents) text=j.contents; }catch(e){}
          if(text.includes('<item')) posts=parseRSSXml(text);
        }catch(e){ console.warn('[SIGINT] Truth RSS proxy:',e.message); }
      }
    }

    // Method 2: Fallback to rss2json.com (may be cached but reliable CORS)
    if(!posts||!posts.length){
      try{
        const res=await fetchT('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(rssUrl)+cacheBust,8000);
        if(!res.ok) throw new Error('HTTP '+res.status);
        const data=await res.json();
        if(data.status==='ok'&&data.items&&data.items.length){
          posts=data.items.slice(0,4).map(item=>{
            const raw=item.description||item.content||item.title||'';
            const text=raw.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
            return {text, link:item.link||item.guid||'', date:item.pubDate?new Date(item.pubDate):null};
          });
        }
      }catch(e){ console.warn('[SIGINT] rss2json fallback:',e.message); }
    }

    if(!posts||!posts.length) throw new Error('All sources failed');

    container.innerHTML=posts.map(p=>{
      const ago=p.date?getTimeAgo(p.date):'';
      const truncated=p.text.length>300?p.text.slice(0,300)+'…':p.text;
      return `<a href="${p.link}" target="_blank" rel="noopener" class="panel-card rounded-xl p-4 hover:border-blue-500/20 transition-colors block">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2">
            <div class="w-5 h-5 rounded-full bg-red-900/40 flex items-center justify-center text-red-400 text-[9px] font-bold">T</div>
            <span class="text-[10px] font-semibold text-gray-400 font-mono">@realDonaldTrump</span>
          </div>
          <span class="text-[10px] text-gray-500 font-mono">${ago}</span>
        </div>
        <div class="text-[12.5px] text-gray-300 leading-relaxed whitespace-pre-line">${truncated}</div>
      </a>`;
    }).join('');
  }catch(e){
    console.warn('[SIGINT] Truth Social:',e.message);
    container.innerHTML='<div class="col-span-full text-center py-6 text-[12px] text-gray-500 font-mono">Failed to load Truth Social posts</div>';
  }
}

function getTimeAgo(date){
  const s=Math.floor((Date.now()-date.getTime())/1000);
  if(s<60) return s+'s ago';
  const m=Math.floor(s/60);
  if(m<60) return m+'m ago';
  const h=Math.floor(m/60);
  if(h<24) return h+'h ago';
  const d=Math.floor(h/24);
  return d+'d ago';
}

// ========== FORMAT HELPERS ==========
function fmtNum(n){return n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
function pctBadge(pct,invert){
  const sign=pct>=0?'+':'';
  const good=invert?(pct<0):(pct>=0);
  const cls=good?'bg-emerald-900/30 text-emerald-400':'bg-red-900/30 text-red-400';
  return `<span class="text-[10px] font-semibold ${cls} px-1.5 py-0.5 rounded">${sign}${pct.toFixed(1)}%</span>`;
}
function bpBadge(price,prev){
  const bp=Math.round((price-prev)*100);
  const sign=bp>=0?'+':'';
  const cls=bp>=0?'bg-red-900/30 text-red-400':'bg-emerald-900/30 text-emerald-400';
  return `<span class="text-[10px] font-semibold ${cls} px-1.5 py-0.5 rounded">${sign}${bp}bp</span>`;
}

// ========== UPDATE CARD ==========
function updateCard(labelKey, valueHTML, opts){
  const card=cardMap[labelKey];
  if(!card)return;
  const el=card.querySelector('[class*="text-2xl"],[class*="text-xl"],[class*="text-lg"]');
  if(!el)return;
  if(!el.classList.contains('flex')){el.classList.add('flex','items-baseline','gap-2');}
  el.innerHTML=valueHTML;
  if(opts&&opts.color){
    el.className=el.className.replace(/\btext-(red|amber|emerald|gray)-\d+\b/g,'').replace(/\s+/g,' ').trim();
    el.classList.add(opts.color);
  }
}
function updateSub(labelKey, text){
  const card=cardMap[labelKey];
  if(!card)return;
  const sub=card.querySelector('.mt-1');
  if(sub) sub.textContent=text;
}

// ========== UPDATE TICKER ==========
function updateTicker(data){
  const el=document.getElementById('ticker-scroll');
  if(!el)return;
  const items=[];
  const add=(label,key,fmt,prefix,suffix)=>{
    if(!data[key])return;
    const d=data[key];
    const val=(prefix||'')+fmt(d.price)+(suffix||'');
    const pct=d.changePct;
    const color=pct>=0?'text-emerald-500':'text-red-500';
    const sign=pct>=0?'+':'';
    items.push(`<span class="text-[11px] text-gray-400 font-mono">${label} <span class="text-gray-200 font-medium">${val}</span> <span class="${color}">${sign}${pct.toFixed(2)}%</span></span>`);
  };
  add('S&P 500','sp500',fmtNum);
  add('Dow','dow',fmtNum);
  add('Nasdaq','nasdaq',fmtNum);
  if(data.crypto&&data.crypto.bitcoin){
    const b=data.crypto.bitcoin;const pct=b.usd_24h_change||0;
    const color=pct>=0?'text-emerald-500':'text-red-500';
    const sign=pct>=0?'+':'';
    items.push(`<span class="text-[11px] text-gray-400 font-mono">BTC <span class="text-gray-200 font-medium">$${fmtNum(b.usd)}</span> <span class="${color}">${sign}${pct.toFixed(2)}%</span></span>`);
  }
  add('Gold','gold',fmtNum,'$');
  add('WTI','wti',v=>v.toFixed(2),'$');
  add('Brent','brent',v=>v.toFixed(2),'$');
  add('VIX','vix',v=>v.toFixed(2));
  add('10Y','tnx',v=>v.toFixed(2),'','%');
  add('Nifty','nifty',fmtNum);
  add('Nikkei','nikkei',fmtNum);
  add('Shanghai','shanghai',fmtNum);
  const html=items.join('\n');
  el.innerHTML=html+'\n'+html;
}

