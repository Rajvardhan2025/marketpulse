// ========== JOURNAL DATA LAYER ==========
function getJournal(){
  try{ const raw=localStorage.getItem('sigint_journal'); return raw?JSON.parse(raw):[]; }
  catch(e){ console.warn('[IF-Journal] Corrupted data, resetting:',e.message); return []; }
}
function saveJournal(entries){
  try{ localStorage.setItem('sigint_journal',JSON.stringify(entries)); }
  catch(e){ showToast('Journal storage full — delete old entries','warning'); console.warn('[IF-Journal] Save failed:',e.message); return; }
  if(typeof syncField==='function') syncField('journal',entries);
}
function mergeJournalEntries(local,cloud){
  const map=new Map();
  for(const e of (cloud||[])) map.set(e.id,e);
  for(const e of (local||[])){
    const existing=map.get(e.id);
    if(!existing||(e.updatedAt||0)>(existing.updatedAt||0)) map.set(e.id,e);
  }
  return [...map.values()].sort((a,b)=>b.ts-a.ts);
}
function addJournalEntry(entry){
  const entries=getJournal();
  entries.unshift(entry);
  saveJournal(entries);
  renderJournalBadges();
  renderJournalPage();
}
function updateJournalEntry(id,updates){
  const entries=getJournal();
  const idx=entries.findIndex(e=>e.id===id);
  if(idx===-1) return;
  Object.assign(entries[idx],updates,{updatedAt:Date.now()});
  saveJournal(entries);
  renderJournalBadges();
  renderJournalPage();
}
function deleteJournalEntry(id){
  let entries=getJournal();
  const removed=entries.find(e=>e.id===id);
  entries=entries.filter(e=>e.id!==id);
  saveJournal(entries);
  renderJournalBadges();
  renderJournalPage();
  if(removed){
    const undoId='undo_'+Date.now();
    showToast('Entry deleted');
    // Store for potential undo within 5s
    window._journalUndoEntry=removed;
    window._journalUndoTimer=setTimeout(()=>{ window._journalUndoEntry=null; },5000);
  }
}
function generateJournalId(){
  return 'j_'+Date.now()+'_'+Math.random().toString(36).slice(2,6);
}
function archiveOldJournalEntries(entries){
  if(!entries||entries.length<=500) return;
  // Keep newest 400, archive the rest to Firestore subcollection
  if(!_currentUser||!_fbDb) return;
  const keep=entries.slice(0,400);
  const archive=entries.slice(400);
  if(!archive.length) return;
  const year=new Date(archive[0].ts||Date.now()).getFullYear();
  const archRef=_fbDb.collection('users').doc(_currentUser.uid)
    .collection('journal-archive').doc(String(year));
  archRef.get().then(doc=>{
    const existing=doc.exists&&Array.isArray(doc.data().entries)?doc.data().entries:[];
    const merged=mergeJournalEntries(existing,archive);
    return archRef.set({entries:merged,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  }).then(()=>{
    saveJournal(keep);
    console.log('[IF-Journal] Archived',archive.length,'entries to',year);
  }).catch(e=>console.warn('[IF-Journal] Archive failed:',e.message));
}

// ========== JOURNAL POPUP (QUICK CAPTURE) ==========
let _journalPopupContext=null; // {itemKey, itemType, snapshot}

function getCardInfo(cardEl){
  // --- News item (global or watchlist) ---
  const newsLink=cardEl.querySelector?.('.news-item')||cardEl.querySelector?.('.wl-news-item');
  if(cardEl.classList?.contains('news-item-wrap')||cardEl.classList?.contains('wl-news-item-wrap')||newsLink){
    const link=newsLink||(cardEl.classList.contains('news-item')?cardEl:null)||(cardEl.classList.contains('wl-news-item')?cardEl:null);
    if(link){
      const headline=link.dataset.headline||link.querySelector('.text-gray-300')?.textContent?.trim()||'News';
      const source=link.dataset.source||'';
      const sym=link.dataset.sym||'';
      return {itemKey:sym?sym+': '+headline.slice(0,70):headline.slice(0,80), itemType:'news', snapshot:{value:source,change:''}};
    }
  }
  // --- Signal matrix row ---
  if(cardEl.tagName==='TR'&&cardEl.classList?.contains('signal-row')){
    const signal=cardEl.dataset.signal||cardEl.querySelector('td')?.textContent?.trim()||'Signal';
    const value=cardEl.dataset.value||'';
    const bias=cardEl.dataset.bias||'';
    return {itemKey:signal, itemType:'macro', snapshot:{value,change:bias}};
  }
  // --- Metric card / sub-card ---
  const labelEl=cardEl.querySelector('.tracking-wide');
  if(!labelEl) return null;
  const label=labelEl.textContent.trim();
  const valueEl=cardEl.querySelector('.text-xl,.text-2xl,.text-lg,.text-3xl');
  const value=valueEl?valueEl.textContent.trim():'';
  // Detect item type
  let itemType='general';
  const sec=cardEl.closest('section');
  if(sec){
    const sid=sec.id||'';
    if(sid.includes('equit')) itemType='index';
    else if(sid.includes('crypto')) itemType='crypto';
    else if(sid.includes('yield')) itemType='bond';
    else if(sid.includes('vix')) itemType='volatility';
    else if(sid.includes('watchlist')&&!sid.includes('news')&&!sid.includes('events')) itemType='stock';
    else if(sid.includes('fed')||sid.includes('global')) itemType='macro';
  }
  // Get change text if available
  const changeEl=cardEl.querySelector('.text-emerald-400,.text-red-400,.text-amber-400');
  const change=changeEl?changeEl.textContent.trim():'';
  return {itemKey:label, itemType, snapshot:{value,change}};
}

function openJournalPopup(cardEl){
  const info=cardEl?getCardInfo(cardEl):null;
  if(cardEl&&!info) return;
  _journalPopupContext=info||{itemKey:'General',itemType:'general',snapshot:{value:'',change:''}};
  const popup=document.getElementById('journal-popup');
  const card=document.getElementById('journal-popup-card');
  document.getElementById('journal-popup-title').textContent=_journalPopupContext.itemKey;
  const sub=_journalPopupContext.snapshot.value;
  document.getElementById('journal-popup-subtitle').textContent=sub?sub+((_journalPopupContext.snapshot.change)?' '+_journalPopupContext.snapshot.change:''):'';
  document.getElementById('journal-popup-text').value='';
  document.getElementById('journal-popup-charcount').textContent='0/2000';
  document.getElementById('journal-popup-save').disabled=false;
  popup.classList.remove('hidden');
  // Desktop: position near card
  if(window.innerWidth>=1024&&cardEl){
    const rect=cardEl.getBoundingClientRect();
    card.style.top=(rect.bottom+8)+'px';
    card.style.left=Math.min(rect.left,window.innerWidth-340)+'px';
  }
  setTimeout(()=>document.getElementById('journal-popup-text').focus(),100);
}
function closeJournalPopup(){
  document.getElementById('journal-popup').classList.add('hidden');
  _journalPopupContext=null;
}
function saveJournalPopup(){
  const text=document.getElementById('journal-popup-text').value.trim();
  if(!text){ closeJournalPopup(); return; }
  const btn=document.getElementById('journal-popup-save');
  if(btn.disabled) return;
  btn.disabled=true;
  const entry={
    id:generateJournalId(),
    itemKey:_journalPopupContext.itemKey,
    itemType:_journalPopupContext.itemType,
    text:text,
    sentiment:null,
    tags:[],
    snapshot:_journalPopupContext.snapshot,
    ts:Date.now(),
    updatedAt:Date.now()
  };
  addJournalEntry(entry);
  showToast('Note saved');
  closeJournalPopup();
}
function expandJournalPopup(){
  const text=document.getElementById('journal-popup-text').value;
  const ctx=_journalPopupContext;
  closeJournalPopup();
  openJournalModal(null,ctx,text);
}

// Character count for popup
document.addEventListener('DOMContentLoaded',()=>{
  const ta=document.getElementById('journal-popup-text');
  if(ta) ta.addEventListener('input',()=>{
    document.getElementById('journal-popup-charcount').textContent=ta.value.length+'/2000';
  });
});

// ========== JOURNAL FULL MODAL ==========
let _journalModalEditId=null;
let _journalModalContext=null;
let _journalModalTags=[];
let _journalModalSentiment=null;

function openJournalModal(editId,ctx,prefillText){
  _journalModalEditId=editId;
  _journalModalTags=[];
  _journalModalSentiment=null;
  const modal=document.getElementById('journal-modal');
  if(editId){
    const entry=getJournal().find(e=>e.id===editId);
    if(!entry) return;
    _journalModalContext={itemKey:entry.itemKey,itemType:entry.itemType,snapshot:entry.snapshot};
    _journalModalTags=[...(entry.tags||[])];
    _journalModalSentiment=entry.sentiment;
    document.getElementById('journal-modal-text').value=entry.text||'';
    document.getElementById('journal-modal-title').textContent='Edit Entry';
    document.getElementById('journal-modal-save').textContent='Update Entry';
  } else {
    _journalModalContext=ctx||{itemKey:'General',itemType:'general',snapshot:{value:'',change:''}};
    document.getElementById('journal-modal-text').value=prefillText||'';
    document.getElementById('journal-modal-title').textContent='Journal Entry';
    document.getElementById('journal-modal-save').textContent='Save Entry';
  }
  const sub=_journalModalContext.itemKey;
  const snapVal=_journalModalContext.snapshot?.value;
  document.getElementById('journal-modal-subtitle').textContent=sub+(snapVal?' \u00b7 '+snapVal:'');
  updateJournalModalCharcount();
  renderJournalModalTags();
  renderJournalSentimentBtns();
  modal.classList.remove('hidden');
  setTimeout(()=>document.getElementById('journal-modal-text').focus(),100);
}
function closeJournalModal(){
  document.getElementById('journal-modal').classList.add('hidden');
  _journalModalEditId=null;
  _journalModalContext=null;
}
function saveJournalModal(){
  const text=document.getElementById('journal-modal-text').value.trim();
  if(!text){ showToast('Note cannot be empty','warning'); return; }
  const btn=document.getElementById('journal-modal-save');
  if(btn.disabled) return;
  btn.disabled=true;
  if(_journalModalEditId){
    updateJournalEntry(_journalModalEditId,{
      text:text,
      sentiment:_journalModalSentiment,
      tags:[..._journalModalTags]
    });
    showToast('Entry updated');
  } else {
    const entry={
      id:generateJournalId(),
      itemKey:_journalModalContext.itemKey,
      itemType:_journalModalContext.itemType,
      text:text,
      sentiment:_journalModalSentiment,
      tags:[..._journalModalTags],
      snapshot:_journalModalContext.snapshot||{value:'',change:''},
      ts:Date.now(),
      updatedAt:Date.now()
    };
    addJournalEntry(entry);
    showToast('Entry saved');
  }
  btn.disabled=false;
  closeJournalModal();
}
function setJournalSentiment(s){
  _journalModalSentiment=(_journalModalSentiment===s)?null:s;
  renderJournalSentimentBtns();
}
function renderJournalSentimentBtns(){
  document.querySelectorAll('.journal-sentiment-btn').forEach(btn=>{
    const s=btn.dataset.sentiment;
    const active=s===_journalModalSentiment;
    btn.className='journal-sentiment-btn text-[11px] font-semibold px-3 py-1.5 rounded-lg border transition-colors '
      +(active?'j-sent-'+s:'bg-slate-800/50 text-gray-500 border-slate-700/30');
  });
}
function addJournalTag(){
  const inp=document.getElementById('journal-tag-input');
  const tag=escapeHTML(inp.value.trim().toLowerCase().replace(/[^a-z0-9_-]/g,''));
  if(!tag||_journalModalTags.includes(tag)) { inp.value=''; return; }
  if(_journalModalTags.length>=10){ showToast('Max 10 tags','warning'); return; }
  _journalModalTags.push(tag);
  inp.value='';
  renderJournalModalTags();
}
function removeJournalTag(tag){
  _journalModalTags=_journalModalTags.filter(t=>t!==tag);
  renderJournalModalTags();
}
function renderJournalModalTags(){
  const container=document.getElementById('journal-modal-tags');
  container.innerHTML=_journalModalTags.map(t=>
    '<span class="inline-flex items-center gap-1 bg-slate-800/60 text-gray-300 text-[10px] font-mono px-2 py-0.5 rounded-full border border-slate-700/40">#'+escapeHTML(t)+'<button onclick="removeJournalTag(\''+escapeHTML(t)+'\')" class="text-gray-500 hover:text-red-400 ml-0.5">&times;</button></span>'
  ).join('');
}
function updateJournalModalCharcount(){
  const ta=document.getElementById('journal-modal-text');
  if(ta) document.getElementById('journal-modal-charcount').textContent=ta.value.length+'/2000';
}

// ========== JOURNAL PAGE RENDERING ==========
let _journalView='timeline';
let _journalSentimentFilter='';
let journalPageOffset=0;

function setJournalView(view){
  _journalView=view;
  journalPageOffset=0;
  document.querySelectorAll('.journal-view-btn').forEach(btn=>{
    const active=btn.dataset.view===view;
    btn.className='journal-view-btn text-[10px] font-semibold px-2.5 py-1 rounded-full border '
      +(active?'bg-blue-900/30 text-blue-400 border-blue-700/30':'bg-slate-800/50 text-gray-500 border-slate-700/30');
  });
  renderJournalPage();
}
function setJournalFilter(sentiment){
  _journalSentimentFilter=(_journalSentimentFilter===sentiment&&sentiment!=='')?'':sentiment;
  journalPageOffset=0;
  document.querySelectorAll('.journal-filter-btn').forEach(btn=>{
    const active=btn.dataset.sentiment===_journalSentimentFilter;
    btn.className='journal-filter-btn text-[10px] font-semibold px-2 py-1 rounded-full border '
      +(active?'bg-blue-900/30 text-blue-400 border-blue-700/30':'bg-slate-800/50 text-gray-500 border-slate-700/30');
  });
  renderJournalPage();
}

function renderJournalPage(){
  const container=document.getElementById('journal-list');
  const loadMore=document.getElementById('journal-load-more');
  if(!container) return;
  let entries=getJournal();
  // Apply sentiment filter
  if(_journalSentimentFilter){
    entries=entries.filter(e=>e.sentiment===_journalSentimentFilter);
  }
  // Apply search
  const searchEl=document.getElementById('journal-search');
  const q=(searchEl?searchEl.value:'').trim().toLowerCase();
  if(q){
    entries=entries.filter(e=>
      (e.text||'').toLowerCase().includes(q)||
      (e.itemKey||'').toLowerCase().includes(q)||
      (e.tags||[]).some(t=>t.includes(q))
    );
  }
  if(entries.length===0){
    container.innerHTML='<div class="p-6 text-center"><div class="text-gray-500 text-sm mb-1">'
      +(q||_journalSentimentFilter?'No matching entries':'No journal entries yet')
      +'</div><div class="text-gray-600 text-[11px]">'
      +(q||_journalSentimentFilter?'Try adjusting your filters or search.':'Long-press any card on mobile or click the pencil icon on desktop to add your first note.')
      +'</div></div>';
    if(loadMore) loadMore.classList.add('hidden');
    return;
  }
  let html='';
  if(_journalView==='timeline'){
    const visible=entries.slice(0,journalPageOffset+50);
    html=visible.map(e=>renderJournalEntry(e)).join('');
    if(loadMore) loadMore.classList.toggle('hidden',visible.length>=entries.length);
  } else if(_journalView==='symbol'){
    const groups={};
    entries.forEach(e=>{
      const k=e.itemKey||'General';
      if(!groups[k]) groups[k]=[];
      groups[k].push(e);
    });
    const sortedKeys=Object.keys(groups).sort((a,b)=>groups[b].length-groups[a].length);
    html=sortedKeys.map(k=>{
      const g=groups[k];
      return '<div class="border-b border-slate-700/30 last:border-0">'
        +'<div class="px-4 py-2.5 bg-slate-800/30 flex items-center justify-between cursor-pointer" onclick="this.nextElementSibling.classList.toggle(\'hidden\')">'
        +'<span class="text-[11px] font-semibold text-gray-300">'+escapeHTML(k)+'</span>'
        +'<span class="journal-badge">'+g.length+'</span>'
        +'</div>'
        +'<div>'+g.map(e=>renderJournalEntry(e)).join('')+'</div>'
        +'</div>';
    }).join('');
    if(loadMore) loadMore.classList.add('hidden');
  } else if(_journalView==='tag'){
    const groups={};
    entries.forEach(e=>{
      const tags=(e.tags&&e.tags.length)?e.tags:['untagged'];
      tags.forEach(t=>{
        if(!groups[t]) groups[t]=[];
        groups[t].push(e);
      });
    });
    const sortedKeys=Object.keys(groups).sort((a,b)=>groups[b].length-groups[a].length);
    html=sortedKeys.map(k=>{
      const g=groups[k];
      return '<div class="border-b border-slate-700/30 last:border-0">'
        +'<div class="px-4 py-2.5 bg-slate-800/30 flex items-center justify-between cursor-pointer" onclick="this.nextElementSibling.classList.toggle(\'hidden\')">'
        +'<span class="text-[11px] font-semibold text-gray-300">#'+escapeHTML(k)+'</span>'
        +'<span class="journal-badge">'+g.length+'</span>'
        +'</div>'
        +'<div>'+g.map(e=>renderJournalEntry(e)).join('')+'</div>'
        +'</div>';
    }).join('');
    if(loadMore) loadMore.classList.add('hidden');
  }
  container.innerHTML=html;
}

function renderJournalEntry(e){
  const d=new Date(e.ts);
  const dateStr=d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  const timeStr=d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:true});
  const sentHtml=e.sentiment
    ?'<span class="text-[9px] font-semibold px-1.5 py-0.5 rounded j-sent-'+e.sentiment+' border">'+e.sentiment+'</span>':'';
  const tagsHtml=(e.tags||[]).map(t=>'<span class="text-[9px] text-gray-500 font-mono">#'+escapeHTML(t)+'</span>').join(' ');
  const snapHtml=e.snapshot?.value?'<span class="text-[10px] text-gray-500 font-mono">'+escapeHTML(e.snapshot.value)
    +(e.snapshot.change?' '+escapeHTML(e.snapshot.change):'')+'</span>':'';
  return '<div class="px-4 py-3 hover:bg-slate-800/30 transition-colors">'
    +'<div class="flex items-center gap-2 mb-1 flex-wrap">'
    +'<span class="text-[11px] font-semibold text-gray-200">'+escapeHTML(e.itemKey)+'</span>'
    +snapHtml+sentHtml
    +'</div>'
    +'<div class="text-[11px] text-gray-300 mb-1.5 whitespace-pre-wrap break-words">'+escapeHTML(e.text)+'</div>'
    +'<div class="flex items-center gap-3 flex-wrap">'
    +'<span class="text-[10px] text-gray-600">'+dateStr+' '+timeStr+'</span>'
    +tagsHtml
    +'<span class="ml-auto flex gap-2">'
    +'<button onclick="openJournalModal(\''+e.id+'\')" class="text-[10px] text-gray-500 hover:text-blue-400 transition-colors">Edit</button>'
    +'<button onclick="deleteJournalEntry(\''+e.id+'\')" class="text-[10px] text-gray-500 hover:text-red-400 transition-colors">Delete</button>'
    +'</span>'
    +'</div>'
    +'</div>';
}

// ========== JOURNAL CARD BADGES + PENCIL ICONS ==========
function renderJournalBadges(){
  const entries=getJournal();
  const counts={};
  entries.forEach(e=>{ counts[e.itemKey]=(counts[e.itemKey]||0)+1; });
  // Update or create badges on all metric-card and sub-card elements
  document.querySelectorAll('.metric-card,.sub-card').forEach(card=>{
    const labelEl=card.querySelector('.tracking-wide');
    if(!labelEl) return;
    const key=labelEl.textContent.trim();
    // Badge
    let badge=card.querySelector('.journal-badge');
    if(counts[key]){
      if(!badge){
        badge=document.createElement('span');
        badge.className='journal-badge';
        labelEl.parentElement.appendChild(badge);
      }
      badge.textContent=counts[key];
      badge.title=counts[key]+' note'+(counts[key]>1?'s':'');
      badge.onclick=function(ev){ ev.stopPropagation(); setJournalFilter(''); _journalView='timeline';
        const si=document.getElementById('journal-search'); if(si) si.value=key;
        document.querySelector('[data-target="sec-journal"]')?.click(); };
    } else if(badge){
      badge.remove();
    }
    // Pencil icon (desktop only)
    if(!card.querySelector('.journal-pencil')){
      const pencil=document.createElement('button');
      pencil.className='journal-pencil absolute top-2 right-2 text-gray-500 hover:text-blue-400 transition-colors';
      pencil.setAttribute('aria-label','Add journal note');
      pencil.innerHTML='<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
      pencil.onclick=function(ev){ ev.stopPropagation(); openJournalPopup(card); };
      card.style.position='relative';
      card.appendChild(pencil);
    }
  });
}

// ========== LONG-PRESS DETECTION (MOBILE) ==========
let _longPressTimer=null;
let _longPressStartX=0;
let _longPressStartY=0;
let _longPressFired=false;

function initJournalLongPress(){
  const main=document.querySelector('.flex-1.lg\\:ml-\\[230px\\]');
  if(!main) return;
  main.addEventListener('touchstart',function(ev){
    const card=ev.target.closest('.metric-card,.sub-card')||ev.target.closest('.news-item-wrap,.wl-news-item-wrap')||ev.target.closest('tr.signal-row');
    if(!card) return;
    _longPressFired=false;
    _longPressStartX=ev.touches[0].clientX;
    _longPressStartY=ev.touches[0].clientY;
    _longPressTimer=setTimeout(()=>{
      _longPressTimer=null;
      _longPressFired=true;
      if(navigator.vibrate) navigator.vibrate(30);
      openJournalPopup(card);
    },500);
  },{passive:true});
  main.addEventListener('touchmove',function(ev){
    if(!_longPressTimer) return;
    const dx=ev.touches[0].clientX-_longPressStartX;
    const dy=ev.touches[0].clientY-_longPressStartY;
    if(Math.abs(dx)>10||Math.abs(dy)>10){
      clearTimeout(_longPressTimer);
      _longPressTimer=null;
    }
  },{passive:true});
  main.addEventListener('touchend',function(){
    if(_longPressTimer){ clearTimeout(_longPressTimer); _longPressTimer=null; }
  },{passive:true});
  main.addEventListener('touchcancel',function(){
    if(_longPressTimer){ clearTimeout(_longPressTimer); _longPressTimer=null; }
  },{passive:true});
  // Prevent link navigation after long-press opens journal popup
  main.addEventListener('click',function(ev){
    if(_longPressFired){
      _longPressFired=false;
      if(ev.target.closest('.news-item-wrap,.wl-news-item-wrap')){
        ev.preventDefault(); ev.stopPropagation();
      }
    }
  },true);
}

// Init journal on DOM ready
document.addEventListener('DOMContentLoaded',()=>{
  initJournalLongPress();
  renderJournalBadges();
  renderJournalPage();
  // Re-render badges after data loads (watchlist cards are dynamic)
  const observer=new MutationObserver(()=>renderJournalBadges());
  const wlGrid=document.getElementById('watchlist-grid');
  if(wlGrid) observer.observe(wlGrid,{childList:true,subtree:true});
});

// ========== RENDER ALL (DRY) ==========
function renderAll(){
  renderPortfolioTabs();
  renderWatchlist();
  reapplyCachedPrices();
  updatePortfolioSummary();
}

// ========== FIREBASE AUTH & SYNC ==========
// (Firebase state variables declared earlier — before saveAllPortfolios — to avoid TDZ errors)

function loadPendingPortfolioSyncState(){
  if(_pendingPortfolioSyncJSON===null){
    _pendingPortfolioSyncJSON=localStorage.getItem('sigint_pending_portfolio_sync');
  }
  if(_pendingActivePortfolioSync===null){
    _pendingActivePortfolioSync=localStorage.getItem('sigint_pending_active_portfolio_sync');
  }
}

function persistPendingPortfolioSyncState(){
  if(_pendingPortfolioSyncJSON) localStorage.setItem('sigint_pending_portfolio_sync',_pendingPortfolioSyncJSON);
  else localStorage.removeItem('sigint_pending_portfolio_sync');
  if(_pendingActivePortfolioSync) localStorage.setItem('sigint_pending_active_portfolio_sync',_pendingActivePortfolioSync);
  else localStorage.removeItem('sigint_pending_active_portfolio_sync');
}

const FIREBASE_CONFIG={
  apiKey:"AIzaSyBgceQZ-noiVwEjKRswKAVN2VanhbyIYSY",
  authDomain:"marketpulse-3ff9f.firebaseapp.com",
  projectId:"marketpulse-3ff9f",
  storageBucket:"marketpulse-3ff9f.firebasestorage.app",
  messagingSenderId:"1045696841679",
  appId:"1:1045696841679:web:d03ea54960cd49e91eb4ba"
};

function initFirebase(){
  if(typeof firebase==='undefined'){
    console.warn('[IF] Firebase SDK not loaded — running in offline mode');
    return;
  }
  try{
    firebase.initializeApp(FIREBASE_CONFIG);
    _fbAuth=firebase.auth();
    _fbDb=firebase.firestore();
    // Enable offline persistence
    _fbDb.enablePersistence({synchronizeTabs:true}).catch(e=>{
      if(e.code!=='failed-precondition'&&e.code!=='unimplemented')
        console.warn('[IF] Firestore persistence:',e.message);
    });
    // Listen for auth state changes
    _fbAuth.onAuthStateChanged(onAuthChanged);
    console.log('[IF] Firebase initialized');
  }catch(e){
    console.warn('[IF] Firebase init failed:',e.message);
  }
}

function onAuthChanged(user){
  _currentUser=user;
  updateAuthUI(user);
  if(user){
    loadFromCloud().then(()=>{
      startRealtimeSync();
      startInvitationListener();
      startChatActivityListener();
      upsertPublicProfile();
      updateSyncIndicator('synced');
    }).catch(e=>{
      console.warn('[IF] Cloud load failed:',e.message);
      showToast('Cloud sync failed — using local data','warning');
      updateSyncIndicator('offline');
    });
  } else {
    stopRealtimeSync();
    stopInvitationListener();
    stopChatActivityListener();
    stopChatListener();
    _localCircle={};
    _localSentInvites={};
    renderCircleSection();
    updateSyncIndicator('offline');
  }
}

function updateAuthUI(user){
  const signedOut=document.getElementById('auth-signed-out');
  const signedIn=document.getElementById('auth-signed-in');
  if(!signedOut||!signedIn) return;
  if(user){
    signedOut.classList.add('hidden');
    signedIn.classList.remove('hidden');
    // Use textContent for XSS safety
    const nameEl=document.getElementById('auth-user-name');
    const emailEl=document.getElementById('auth-user-email');
    if(nameEl) nameEl.textContent=user.displayName||'User';
    if(emailEl) emailEl.textContent=user.email||'';
    // Avatar
    const avatar=document.getElementById('auth-avatar');
    const fallback=document.getElementById('auth-avatar-fallback');
    if(user.photoURL&&avatar){
      avatar.src=user.photoURL;
      avatar.style.display='';
      if(fallback) fallback.style.display='none';
    } else {
      if(avatar) avatar.style.display='none';
      if(fallback){
        fallback.style.display='';
        fallback.textContent=(user.displayName||'U').charAt(0).toUpperCase();
      }
    }
  } else {
    signedOut.classList.remove('hidden');
    signedIn.classList.add('hidden');
  }
}

function updateSyncIndicator(state){
  const indicator=document.getElementById('sync-indicator');
  const icon=document.getElementById('sync-icon');
  const text=document.getElementById('sync-text');
  if(!indicator) return;
  indicator.classList.remove('hidden');
  indicator.classList.add('flex');
  indicator.classList.remove('sync-spinning');
  if(state==='synced'){
    icon.setAttribute('stroke','#34d399');
    text.textContent='synced';
    text.className='text-emerald-400';
  } else if(state==='syncing'){
    icon.setAttribute('stroke','#60a5fa');
    text.textContent='syncing';
    text.className='text-blue-400';
    indicator.classList.add('sync-spinning');
  } else {
    icon.setAttribute('stroke','#6b7280');
    text.textContent='offline';
    text.className='text-gray-500';
  }
}

async function firebaseSignIn(){
  if(!_fbAuth){ showToast('Sign-in unavailable','error'); return; }
  const btn=document.getElementById('sign-in-btn');
  if(btn) btn.disabled=true;
  try{
    const provider=new firebase.auth.GoogleAuthProvider();
    await _fbAuth.signInWithPopup(provider);
    showToast('Signed in successfully','success');
  }catch(e){
    if(e.code==='auth/popup-blocked'){
      // Fallback to redirect for mobile/popup-blocked
      try{
        const provider=new firebase.auth.GoogleAuthProvider();
        await _fbAuth.signInWithRedirect(provider);
      }catch(re){ showToast('Sign-in failed: '+re.message,'error'); }
    } else if(e.code!=='auth/popup-closed-by-user'){
      showToast('Sign-in failed: '+e.message,'error');
    }
  }finally{
    if(btn) btn.disabled=false;
  }
}

async function firebaseSignOut(){
  if(!_fbAuth) return;
  try{
    await _fbAuth.signOut();
    showToast('Signed out','success');
  }catch(e){
    showToast('Sign-out failed: '+e.message,'error');
  }
}

// ========== SYNC LAYER ==========
function syncField(docName, data){
  if(!_currentUser||!_fbDb||_syncFromCloud) return;
  updateSyncIndicator('syncing');
  const ref=_fbDb.collection('users').doc(_currentUser.uid);
  // For 'portfolios', use update() to overwrite the entire field so deleted
  // portfolio keys are actually removed from Firestore. set({merge:true})
  // only adds/updates nested fields — it never removes keys within an object.
  const writeOp = (docName==='portfolios')
    ? ref.update({[docName]:data, lastUpdated:firebase.firestore.FieldValue.serverTimestamp()})
    : ref.set({[docName]:data, lastUpdated:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
  writeOp
    .then(()=>updateSyncIndicator('synced'))
    .catch(e=>{
      console.warn('[IF] Sync failed:',docName,e.message);
      if(e.code==='not-found'){
        // Document doesn't exist yet — fall back to set to create it
        ref.set({[docName]:data, lastUpdated:firebase.firestore.FieldValue.serverTimestamp()},{merge:true})
          .then(()=>updateSyncIndicator('synced'))
          .catch(()=>updateSyncIndicator('offline'));
        return;
      }
      if(e.code==='invalid-argument'){
        showToast('Portfolio data too large to sync','error');
      } else {
        showToast('Sync failed — changes saved locally','warning');
      }
      updateSyncIndicator('offline');
    });
}

async function loadFromCloud(){
  if(!_currentUser||!_fbDb) return;
  loadPendingPortfolioSyncState();
  updateSyncIndicator('syncing');
  const ref=_fbDb.collection('users').doc(_currentUser.uid);
  // Force server fetch — without this, Firestore serves stale offline cache
  // and the user sees old data until onSnapshot catches up.
  let doc;
  try { doc=await ref.get({source:'server'}); }
  catch(e){ doc=await ref.get(); } // fallback to cache if offline
  if(!doc.exists){
    // First login — initialize cloud with an empty default portfolio.
    const key=localStorage.getItem('sigint_finnhub_key')||'';
    const emptyPortfolios={Default:{symbols:[],holdings:{},cash:0}};
    await ref.set({
      portfolios:emptyPortfolios,
      activePortfolio:'Default',
      journal:[],
      settings:{finnhubKey:key},
      profile:{
        displayName:_currentUser.displayName||'',
        email:_currentUser.email||'',
        photoURL:_currentUser.photoURL||'',
        lastLogin:firebase.firestore.FieldValue.serverTimestamp()
      },
      lastUpdated:firebase.firestore.FieldValue.serverTimestamp()
    });
    _syncFromCloud=true;
    saveAllPortfolios(emptyPortfolios);
    setActivePortfolioName('Default');
    _syncFromCloud=false;
    renderAll();
    console.log('[IF] First login — empty cloud portfolio initialized');
    return;
  }
  // Cloud data exists — merge
  const cloud=doc.data();
  mergeLocalAndCloud(cloud);
  // Update profile on login
  ref.set({profile:{
    displayName:_currentUser.displayName||'',
    email:_currentUser.email||'',
    photoURL:_currentUser.photoURL||'',
    lastLogin:firebase.firestore.FieldValue.serverTimestamp()
  }},{merge:true}).catch(()=>{});
}

function mergeLocalAndCloud(cloud){
  if(!cloud) return;
  loadPendingPortfolioSyncState();
  const localJSON=JSON.stringify(getAllPortfolios());
  const cloudJSON=JSON.stringify((cloud&&cloud.portfolios)||{});
  if(_pendingPortfolioSyncJSON){
    if(cloudJSON===_pendingPortfolioSyncJSON){
      _pendingPortfolioSyncJSON=null;
      persistPendingPortfolioSyncState();
    } else if(localJSON===_pendingPortfolioSyncJSON){
      if(_pendingActivePortfolioSync&&cloud.activePortfolio===_pendingActivePortfolioSync){
        _pendingActivePortfolioSync=null;
        persistPendingPortfolioSyncState();
      }
      renderAll();
      return;
    }
  }
  // Validate cloud data shape
  const cloudPortfolios=(cloud.portfolios&&typeof cloud.portfolios==='object')?{...cloud.portfolios}:{Default:{symbols:[],holdings:{},cash:0}};
  for(const name of Object.keys(cloudPortfolios)){
    if(!Array.isArray(cloudPortfolios[name]?.symbols)) cloudPortfolios[name]={symbols:[],holdings:cloudPortfolios[name]?.holdings||{}};
    if(!cloudPortfolios[name].holdings) cloudPortfolios[name].holdings={};
  }
  _syncFromCloud=true;
  saveAllPortfolios(cloudPortfolios);
  _syncFromCloud=false;
  // Active portfolio — cloud wins
  if(cloud.activePortfolio&&typeof cloud.activePortfolio==='string'){
    _syncFromCloud=true;
    setActivePortfolioName(cloud.activePortfolio);
    _syncFromCloud=false;
  } else {
    _syncFromCloud=true;
    setActivePortfolioName(Object.keys(cloudPortfolios)[0]||'Default');
    _syncFromCloud=false;
  }
  // Settings — cloud wins if present
  if(cloud.settings?.finnhubKey){
    const key=cloud.settings.finnhubKey;
    localStorage.setItem('sigint_finnhub_key',key);
    FINNHUB_KEY=key;
    document.getElementById('api-key-banner').style.display='none';
  } else if(FINNHUB_KEY){
    // Local has key but cloud doesn't — push to cloud
    syncField('settings',{finnhubKey:FINNHUB_KEY});
  }
  // Journal — merge by ID, newest updatedAt wins
  if(cloud.journal||getJournal().length){
    const localJ=getJournal();
    const cloudJ=Array.isArray(cloud.journal)?cloud.journal:[];
    const merged=mergeJournalEntries(localJ,cloudJ);
    _syncFromCloud=true;
    try{ localStorage.setItem('sigint_journal',JSON.stringify(merged)); }catch(e){}
    _syncFromCloud=false;
    // If local had entries but cloud didn't, push to cloud
    if(!cloud.journal&&localJ.length) syncField('journal',merged);
    renderJournalBadges();
    renderJournalPage();
    archiveOldJournalEntries(merged);
  }
  // Load circle data
  loadCircleFromCloud(cloud);
  renderAll();
}

// ========== REAL-TIME SYNC ==========
function startRealtimeSync(){
  if(!_currentUser||!_fbDb) return;
  loadPendingPortfolioSyncState();
  stopRealtimeSync(); // clean up any existing listener
  const ref=_fbDb.collection('users').doc(_currentUser.uid);
  _unsubSnapshot=ref.onSnapshot(doc=>{
    if(!doc.exists) return;
    const cloud=doc.data();
    // Compare cloud portfolios with local to avoid unnecessary re-renders
    const cloudJSON=JSON.stringify(cloud.portfolios||{});
    const localJSON=JSON.stringify(getAllPortfolios());
    if(_pendingPortfolioSyncJSON){
      if(cloudJSON===_pendingPortfolioSyncJSON){
        _pendingPortfolioSyncJSON=null;
        persistPendingPortfolioSyncState();
      } else if(localJSON===_pendingPortfolioSyncJSON){
        return;
      }
    }
    if(_pendingActivePortfolioSync){
      if(cloud.activePortfolio===_pendingActivePortfolioSync){
        _pendingActivePortfolioSync=null;
        persistPendingPortfolioSyncState();
      } else if(getActivePortfolioName()===_pendingActivePortfolioSync){
        return;
      }
    }
    if(cloudJSON===localJSON){
      // Also check activePortfolio
      if(cloud.activePortfolio===getActivePortfolioName()) return;
    }
    console.log('[IF] Cloud data changed — updating local');
    _syncFromCloud=true;
    if(cloud.portfolios&&typeof cloud.portfolios==='object'){
      // Validate structure
      const validated={...cloud.portfolios};
      for(const name of Object.keys(validated)){
        if(!Array.isArray(validated[name]?.symbols)) validated[name]={symbols:[],holdings:validated[name]?.holdings||{}};
        if(!validated[name].holdings) validated[name].holdings={};
      }
      saveAllPortfolios(validated);
    }
    if(cloud.activePortfolio&&typeof cloud.activePortfolio==='string'){
      setActivePortfolioName(cloud.activePortfolio);
    }
    if(cloud.settings?.finnhubKey&&cloud.settings.finnhubKey!==FINNHUB_KEY){
      localStorage.setItem('sigint_finnhub_key',cloud.settings.finnhubKey);
      FINNHUB_KEY=cloud.settings.finnhubKey;
      document.getElementById('api-key-banner').style.display='none';
    }
    // Journal — merge cloud changes
    if(cloud.journal){
      const localJ=getJournal();
      const cloudJ=Array.isArray(cloud.journal)?cloud.journal:[];
      const localJSON_j=JSON.stringify(localJ);
      const cloudJSON_j=JSON.stringify(cloudJ);
      if(cloudJSON_j!==localJSON_j){
        const merged=mergeJournalEntries(localJ,cloudJ);
        try{ localStorage.setItem('sigint_journal',JSON.stringify(merged)); }catch(e){}
        renderJournalBadges();
        renderJournalPage();
        console.log('[IF] Journal synced from cloud:',merged.length,'entries');
      }
    }
    // Circle — detect changes from cross-user writes
    const cloudCircleJSON=JSON.stringify(cloud.circle||{});
    const localCircleJSON=JSON.stringify(_localCircle);
    if(cloudCircleJSON!==localCircleJSON){
      loadCircleFromCloud(cloud);
      console.log('[IF] Circle synced from cloud');
    }
    // sentInvites — sync
    if(cloud.sentInvites&&typeof cloud.sentInvites==='object'){
      _localSentInvites={...cloud.sentInvites};
    }
    _syncFromCloud=false;
    renderAll();
    updateSyncIndicator('synced');
  }, err=>{
    console.warn('[IF] onSnapshot error:',err.message);
    updateSyncIndicator('offline');
    // Re-subscribe after delay
    setTimeout(()=>startRealtimeSync(),10000);
  });
}

function stopRealtimeSync(){
  if(_unsubSnapshot){
    _unsubSnapshot();
    _unsubSnapshot=null;
  }
}

// ========== NOTIFICATION SOUND ==========
let _notifAudioCtx=null;
let _prevInviteCount=-1;  // -1 = first snapshot (skip sound)
let _prevChatMaxActivity=0;
let _chatListenerFirstSnap=true;

function playNotifSound(){
  try{
    if(!_notifAudioCtx) _notifAudioCtx=new (window.AudioContext||window.webkitAudioContext)();
    const ctx=_notifAudioCtx;
    if(ctx.state==='suspended') ctx.resume();
    const now=ctx.currentTime;
    // Two-tone chime: C5 then E5
    [523.25, 659.25].forEach((freq,i)=>{
      const osc=ctx.createOscillator();
      const gain=ctx.createGain();
      osc.type='sine';
      osc.frequency.value=freq;
      gain.gain.setValueAtTime(0.15,now+i*0.15);
      gain.gain.exponentialRampToValueAtTime(0.001,now+i*0.15+0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now+i*0.15);
      osc.stop(now+i*0.15+0.3);
    });
  }catch(e){
    // Audio not available — silent fallback
  }
}

