// ========== MY INVESTING CIRCLE ==========
let _inviteUnsub=null;
let _circleSearchTimeout=null;
let _localCircle={}; // cached circle map from user doc
let _localSentInvites={}; // cached sentInvites map

function renderUserCard(uid, name, photo, actionHTML){
  const safeName=_escHtml(name||uid);
  const avatarHTML=photo
    ? `<img src="${_escHtml(photo)}" alt="" class="w-10 h-10 rounded-full border border-slate-600 flex-shrink-0">`
    : `<div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">${safeName.charAt(0).toUpperCase()}</div>`;
  return `<div class="circle-card flex items-center gap-3 p-3" data-uid="${_escHtml(uid)}">
    ${avatarHTML}
    <div class="flex-1 min-w-0"><div class="text-sm font-medium text-gray-200 truncate">${safeName}</div></div>
    <div class="flex-shrink-0">${actionHTML}</div>
  </div>`;
}

function shimmerCards(count){
  let html='';
  for(let i=0;i<count;i++){
    html+=`<div class="flex items-center gap-3 p-3">
      <div class="shimmer-card w-10 h-10 rounded-full flex-shrink-0"></div>
      <div class="flex-1"><div class="shimmer-card h-3 w-24 mb-1.5"></div><div class="shimmer-card h-2.5 w-16"></div></div>
      <div class="shimmer-card h-7 w-16 rounded-lg"></div>
    </div>`;
  }
  return html;
}

// --- Public Profile upsert ---
function upsertPublicProfile(){
  if(!_currentUser||!_fbDb) return;
  _fbDb.collection('publicProfiles').doc(_currentUser.uid).set({
    displayName:_currentUser.displayName||'',
    displayNameLower:(_currentUser.displayName||'').toLowerCase(),
    email:_currentUser.email||'',
    photoURL:_currentUser.photoURL||'',
    uid:_currentUser.uid,
    joinedAt:firebase.firestore.FieldValue.serverTimestamp()
  },{merge:true}).catch(e=>console.warn('[IF] publicProfile upsert failed:',e.message));
}

// --- Invitation Listener ---
function startInvitationListener(){
  if(!_currentUser||!_fbDb) return;
  stopInvitationListener();
  _inviteUnsub=_fbDb.collection('users').doc(_currentUser.uid)
    .collection('invitations').where('status','==','pending')
    .onSnapshot(snap=>{
      const newCount=snap.docs.filter(d=>d.data().status==='pending').length;
      if(_prevInviteCount>=0&&newCount>_prevInviteCount) playNotifSound();
      _prevInviteCount=newCount;
      updateNotificationBell(snap.docs);
    },err=>{
      console.warn('[IF] Invitation listener error:',err.message);
      setTimeout(()=>startInvitationListener(),10000);
    });
}

function stopInvitationListener(){
  if(_inviteUnsub){_inviteUnsub();_inviteUnsub=null;}
  _prevInviteCount=-1;
}

// --- Notification Bell ---
function updateNotificationBell(docs){
  const list=document.getElementById('notif-list');
  if(!list) return;
  const pending=docs.filter(d=>d.data().status==='pending');
  _pendingInviteCount=pending.length;
  updateBellBadge();
  if(pending.length===0){
    list.innerHTML='<div class="p-4 text-center text-xs text-gray-500">No pending invitations</div>';
    return;
  }
  list.innerHTML=pending.map(d=>{
    const inv=d.data();
    return renderUserCard(
      inv.fromUid,
      inv.fromName,
      inv.fromPhoto,
      `<div class="flex gap-1.5">
        <button onclick="acceptInvitation('${_escHtml(inv.fromUid)}')" class="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg bg-emerald-900/30 text-emerald-400 border border-emerald-700/30 hover:bg-emerald-800/40 transition-colors">Accept</button>
        <button onclick="declineInvitation('${_escHtml(inv.fromUid)}')" class="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800/50 text-gray-500 border border-slate-700/30 hover:text-red-400 hover:border-red-700/30 transition-colors">Decline</button>
      </div>`
    );
  }).join('');
}

function toggleNotifDropdown(){
  const dd=document.getElementById('notif-dropdown');
  const bell=document.getElementById('notif-bell');
  if(!dd) return;
  const isOpen=dd.classList.contains('open');
  dd.classList.toggle('open');
  if(bell) bell.setAttribute('aria-expanded',!isOpen);
}

// Close notification dropdown when clicking outside
document.addEventListener('click',e=>{
  const dd=document.getElementById('notif-dropdown');
  const bell=document.getElementById('notif-bell');
  if(!dd||!bell) return;
  if(!dd.contains(e.target)&&!bell.contains(e.target)){
    dd.classList.remove('open');
    bell.setAttribute('aria-expanded','false');
  }
});

// Close dropdown on Escape
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    const dd=document.getElementById('notif-dropdown');
    if(dd&&dd.classList.contains('open')){
      dd.classList.remove('open');
      const bell=document.getElementById('notif-bell');
      if(bell) bell.setAttribute('aria-expanded','false');
    }
  }
});

// --- Stock Chat Activity Notifications ---
let _chatActivityUnsub=null;
let _unreadChatStocks=[];   // [{stock:'AAPL', chatIds:['AAPL_uid1_uid2']}]
let _pendingInviteCount=0;  // cached invite count for combined badge

function startChatActivityListener(){
  if(!_currentUser||!_fbDb) return;
  stopChatActivityListener();
  _chatActivityUnsub=_fbDb.collection('stockChats')
    .where('participants','array-contains',_currentUser.uid)
    .onSnapshot(snap=>{
      const myUid=_currentUser.uid;
      // Group unread chats by stock symbol
      const stockMap={};
      snap.docs.forEach(d=>{
        const data=d.data();
        const lastAct=data.lastActivity;
        const lastRead=(data.lastRead&&data.lastRead[myUid])||null;
        // Skip the currently active chat (user is looking at it)
        if(d.id===_activeChatId) return;
        // Determine if unread: lastActivity > lastRead (or no lastRead = never read)
        let isUnread=false;
        if(!lastRead){
          // Never read — unread if there's any activity
          isUnread=!!lastAct;
        } else {
          const actTime=lastAct&&lastAct.seconds?lastAct.seconds:(lastAct&&lastAct.toMillis?lastAct.toMillis()/1000:0);
          const readTime=lastRead&&lastRead.seconds?lastRead.seconds:(lastRead&&lastRead.toMillis?lastRead.toMillis()/1000:0);
          isUnread=actTime>readTime;
        }
        if(isUnread&&data.stock){
          if(!stockMap[data.stock]) stockMap[data.stock]=[];
          stockMap[data.stock].push(d.id);
        }
      });
      // Check if any new activity happened since last snapshot
      let maxAct=0;
      snap.docs.forEach(d=>{
        const la=d.data().lastActivity;
        const t=la&&la.seconds?la.seconds:(la&&la.toMillis?la.toMillis()/1000:0);
        if(t>maxAct) maxAct=t;
      });
      const hasNewUnread=Object.keys(stockMap).length>0;
      if(!_chatListenerFirstSnap&&hasNewUnread&&maxAct>_prevChatMaxActivity) playNotifSound();
      _chatListenerFirstSnap=false;
      _prevChatMaxActivity=maxAct;
      _unreadChatStocks=Object.keys(stockMap).map(s=>({stock:s,chatIds:stockMap[s]}));
      updateChatBellSection();
      updateBellBadge();
    }, err=>{
      console.warn('[IF] Chat activity listener error:',err.message);
      setTimeout(()=>startChatActivityListener(),10000);
    });
}

function stopChatActivityListener(){
  if(_chatActivityUnsub){_chatActivityUnsub();_chatActivityUnsub=null;}
  _unreadChatStocks=[];
  _prevChatMaxActivity=0;
  _chatListenerFirstSnap=true;
}

function updateChatBellSection(){
  const list=document.getElementById('notif-chat-list');
  if(!list) return;
  if(_unreadChatStocks.length===0){
    list.innerHTML='<div class="p-4 text-center text-xs text-gray-500">No new stock discussions</div>';
    return;
  }
  list.innerHTML=_unreadChatStocks.map(item=>{
    const sym=_escHtml(item.stock);
    return `<div class="px-3 py-2.5 flex items-center gap-2.5 hover:bg-slate-700/50 cursor-pointer transition-colors" role="menuitem" aria-label="${sym} — New messages, click to open" onclick="onChatNotifClick('${sym}')">
      <span class="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-900/30 text-blue-400">${sym}</span>
      <span class="text-xs text-gray-400 flex-1">New messages</span>
      <svg class="w-3 h-3 text-gray-500 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
    </div>`;
  }).join('');
}

function onChatNotifClick(sym){
  // Close dropdown
  const dd=document.getElementById('notif-dropdown');
  const bell=document.getElementById('notif-bell');
  if(dd) dd.classList.remove('open');
  if(bell) bell.setAttribute('aria-expanded','false');
  // Open stock detail popup
  openStockDetail(sym);
}

function updateBellBadge(){
  const badge=document.getElementById('notif-badge');
  if(!badge) return;
  const total=_pendingInviteCount+_unreadChatStocks.length;
  if(total>0){
    badge.textContent=total>9?'9+':total;
    badge.style.display='';
    const parts=[];
    if(_pendingInviteCount>0) parts.push(_pendingInviteCount+' pending invitation'+(_pendingInviteCount!==1?'s':''));
    if(_unreadChatStocks.length>0) parts.push(_unreadChatStocks.length+' new stock discussion'+(_unreadChatStocks.length!==1?'s':''));
    badge.setAttribute('aria-label',parts.join(' and '));
  } else {
    badge.style.display='none';
  }
}

async function markChatAsRead(chatId){
  if(!chatId||!_currentUser||!_fbDb) return;
  try{
    const updateObj={};
    updateObj['lastRead.'+_currentUser.uid]=firebase.firestore.FieldValue.serverTimestamp();
    await _fbDb.collection('stockChats').doc(chatId).update(updateObj);
  }catch(e){
    // Non-blocking — mark-as-read is a convenience, not critical
    console.warn('[IF] markChatAsRead error:',e.message);
  }
}

// --- Search Users ---
function onCircleSearchInput(){
  clearTimeout(_circleSearchTimeout);
  const q=document.getElementById('circle-search').value.trim();
  const resultsArea=document.getElementById('circle-search-results');
  const membersArea=document.getElementById('circle-members-area');
  if(!q){
    resultsArea.style.display='none';
    membersArea.style.display='';
    return;
  }
  resultsArea.style.display='';
  membersArea.style.display='none';
  document.getElementById('circle-search-list').innerHTML=shimmerCards(3);
  _circleSearchTimeout=setTimeout(()=>searchUsers(q),300);
}

async function searchUsers(query){
  if(!_currentUser||!_fbDb) return;
  const list=document.getElementById('circle-search-list');
  if(!list) return;
  try{
    const isEmail=query.includes('@');
    let snap;
    if(isEmail){
      snap=await _fbDb.collection('publicProfiles').where('email','==',query.toLowerCase()).limit(10).get();
    } else {
      const lower=query.toLowerCase();
      snap=await _fbDb.collection('publicProfiles')
        .where('displayNameLower','>=',lower)
        .where('displayNameLower','<',lower+'\uf8ff')
        .limit(10).get();
    }
    const results=snap.docs.filter(d=>d.id!==_currentUser.uid);
    if(results.length===0){
      list.innerHTML=`<div class="p-4 text-center text-xs text-gray-500">No users found matching '${_escHtml(query)}'</div>`;
      return;
    }
    list.innerHTML=results.map(d=>{
      const u=d.data();
      const uid=u.uid||d.id;
      let actionHTML;
      if(_localCircle[uid]){
        actionHTML='<span class="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg bg-emerald-900/30 text-emerald-400 border border-emerald-700/30">In Circle</span>';
      } else if(_localSentInvites[uid]){
        actionHTML='<span class="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg bg-amber-900/30 text-amber-400 border border-amber-700/30">Pending</span>';
      } else {
        actionHTML=`<button onclick="sendInvitation('${_escHtml(uid)}','${_escHtml(u.displayName||'')}','${_escHtml(u.photoURL||'')}')" class="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg bg-blue-900/30 text-blue-400 border border-blue-700/30 hover:bg-blue-800/40 transition-colors">Invite</button>`;
      }
      return renderUserCard(uid,u.displayName,u.photoURL,actionHTML);
    }).join('');
  } catch(e){
    console.warn('[IF] Search failed:',e.message);
    showToast('Search failed — please try again','error');
    list.innerHTML=`<div class="p-4 text-center text-xs text-gray-500">Search failed</div>`;
  }
}

// --- Send Invitation ---
async function sendInvitation(friendUid, friendName, friendPhoto){
  if(!_currentUser||!_fbDb) return;
  // Find and disable the button
  const card=document.querySelector(`.circle-card[data-uid="${friendUid}"]`);
  const btn=card?.querySelector('button');
  if(btn){btn.textContent='Sending...';btn.disabled=true;btn.classList.add('opacity-50');}
  try{
    // Write invitation to friend's subcollection
    await _fbDb.collection('users').doc(friendUid).collection('invitations').doc(_currentUser.uid).set({
      fromUid:_currentUser.uid,
      fromName:_currentUser.displayName||'',
      fromPhoto:_currentUser.photoURL||'',
      status:'pending',
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt:firebase.firestore.FieldValue.serverTimestamp()
    });
    // Track in sentInvites
    _localSentInvites[friendUid]=Date.now();
    syncField('sentInvites',_localSentInvites);
    // Check if friend already sent us an invite — auto-accept
    const theirInvite=await _fbDb.collection('users').doc(_currentUser.uid).collection('invitations').doc(friendUid).get();
    if(theirInvite.exists&&theirInvite.data().status==='pending'){
      await acceptInvitation(friendUid);
      return;
    }
    // Update button to Pending badge
    if(btn){
      btn.outerHTML='<span class="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg bg-amber-900/30 text-amber-400 border border-amber-700/30">Pending</span>';
    }
    showToast('Invitation sent to '+(friendName||'user'),'success');
  } catch(e){
    console.warn('[IF] Send invitation failed:',e.message);
    showToast('Invite failed — try again','error');
    if(btn){btn.textContent='Invite';btn.disabled=false;btn.classList.remove('opacity-50');}
  }
}

// --- Accept Invitation ---
async function acceptInvitation(fromUid){
  // Find and disable buttons
  const card=document.querySelector(`.circle-card[data-uid="${fromUid}"]`);
  const btns=card?.querySelectorAll('button');
  btns?.forEach(b=>{b.disabled=true;b.classList.add('opacity-50');});
  const acceptBtn=btns?.[0];
  if(acceptBtn) acceptBtn.textContent='Accepting...';
  try{
    if(!_currentUser||!_fbDb) return;
    const myUid=_currentUser.uid;
    // 1. Update invitation status
    await _fbDb.collection('users').doc(myUid).collection('invitations').doc(fromUid).update({
      status:'accepted',
      updatedAt:firebase.firestore.FieldValue.serverTimestamp()
    });
    // Get sender's profile for circle entry
    let senderName='',senderPhoto='';
    try{
      const profile=await _fbDb.collection('publicProfiles').doc(fromUid).get();
      if(profile.exists){senderName=profile.data().displayName||'';senderPhoto=profile.data().photoURL||'';}
    }catch(e){}
    // 2. Add sender to MY circle
    const myCircleUpdate={};
    myCircleUpdate['circle.'+fromUid]={displayName:senderName,photoURL:senderPhoto,addedAt:firebase.firestore.FieldValue.serverTimestamp()};
    myCircleUpdate.lastUpdated=firebase.firestore.FieldValue.serverTimestamp();
    await _fbDb.collection('users').doc(myUid).update(myCircleUpdate);
    _localCircle[fromUid]={displayName:senderName,photoURL:senderPhoto,addedAt:new Date()};
    // 3. Add ME to sender's circle (cross-user write)
    try{
      const theirCircleUpdate={};
      theirCircleUpdate['circle.'+myUid]={displayName:_currentUser.displayName||'',photoURL:_currentUser.photoURL||'',addedAt:firebase.firestore.FieldValue.serverTimestamp()};
      theirCircleUpdate.lastUpdated=firebase.firestore.FieldValue.serverTimestamp();
      await _fbDb.collection('users').doc(fromUid).update(theirCircleUpdate);
    }catch(e){
      console.warn('[IF] Cross-user circle write failed:',e.message);
      // Will be repaired on next render
    }
    // Clear sentInvites entry if it exists
    if(_localSentInvites[fromUid]){
      delete _localSentInvites[fromUid];
      syncField('sentInvites',_localSentInvites);
    }
    // Fade out the card
    if(card){card.classList.add('fade-out');setTimeout(()=>card.remove(),200);}
    showToast('Added to your circle!','success');
    renderCircleMembers();
  }catch(e){
    console.warn('[IF] Accept failed:',e.message);
    showToast('Accept failed — try again','error');
    btns?.forEach(b=>{b.disabled=false;b.classList.remove('opacity-50');});
    if(acceptBtn) acceptBtn.textContent='Accept';
  }
}

// --- Decline Invitation ---
async function declineInvitation(fromUid){
  const card=document.querySelector(`.circle-card[data-uid="${fromUid}"]`);
  const btns=card?.querySelectorAll('button');
  btns?.forEach(b=>{b.disabled=true;b.classList.add('opacity-50');});
  const declineBtn=btns?.[1];
  if(declineBtn) declineBtn.textContent='Declining...';
  try{
    if(!_currentUser||!_fbDb) return;
    await _fbDb.collection('users').doc(_currentUser.uid).collection('invitations').doc(fromUid).update({
      status:'declined',
      updatedAt:firebase.firestore.FieldValue.serverTimestamp()
    });
    if(card){card.classList.add('fade-out');setTimeout(()=>card.remove(),200);}
  }catch(e){
    console.warn('[IF] Decline failed:',e.message);
    showToast('Decline failed — try again','error');
    btns?.forEach(b=>{b.disabled=false;b.classList.remove('opacity-50');});
    if(declineBtn) declineBtn.textContent='Decline';
  }
}

// --- Render Circle Members ---
function renderCircleMembers(){
  const members=document.getElementById('circle-members');
  const empty=document.getElementById('circle-empty');
  const count=document.getElementById('circle-count');
  if(!members||!empty) return;
  const keys=Object.keys(_localCircle);
  if(count) count.textContent=keys.length>0?keys.length+' member'+(keys.length!==1?'s':''):'';
  if(keys.length===0){
    members.innerHTML='';
    empty.style.display='';
    return;
  }
  empty.style.display='none';
  members.innerHTML=keys.map(uid=>{
    const m=_localCircle[uid];
    const safeName=_escHtml(m.displayName||uid);
    const avatarHTML=m.photoURL
      ? `<img src="${_escHtml(m.photoURL)}" alt="" class="w-10 h-10 rounded-full border border-slate-600 mx-auto mb-1.5">`
      : `<div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white font-semibold text-sm mx-auto mb-1.5">${safeName.charAt(0).toUpperCase()}</div>`;
    return `<div class="panel-card rounded-xl p-3 text-center hover:bg-slate-700/30 transition-colors">
      ${avatarHTML}
      <div class="text-xs font-medium text-gray-200 truncate">${safeName}</div>
    </div>`;
  }).join('');
}

// --- Render Circle Section (called on auth change + circle updates) ---
function renderCircleSection(){
  const gate=document.getElementById('circle-auth-gate');
  const content=document.getElementById('circle-content');
  if(!gate||!content) return;
  if(!_currentUser){
    gate.style.display='';
    content.style.display='none';
    return;
  }
  gate.style.display='none';
  content.style.display='';
  renderCircleMembers();
  // Bidirectional repair check
  repairCircleLinks();
}

async function repairCircleLinks(){
  if(!_currentUser||!_fbDb) return;
  const myUid=_currentUser.uid;
  for(const friendUid of Object.keys(_localCircle)){
    try{
      const friendDoc=await _fbDb.collection('users').doc(friendUid).get();
      if(!friendDoc.exists) continue;
      const friendCircle=friendDoc.data()?.circle||{};
      if(!friendCircle[myUid]){
        // Repair: add myself to their circle
        const repair={};
        repair['circle.'+myUid]={displayName:_currentUser.displayName||'',photoURL:_currentUser.photoURL||'',addedAt:firebase.firestore.FieldValue.serverTimestamp()};
        repair.lastUpdated=firebase.firestore.FieldValue.serverTimestamp();
        await _fbDb.collection('users').doc(friendUid).update(repair);
        console.log('[IF] Repaired circle link with',friendUid);
      }
    }catch(e){
      // Non-critical — skip silently
    }
  }
}

// Load circle and sentInvites from cloud data
function loadCircleFromCloud(cloud){
  if(cloud.circle&&typeof cloud.circle==='object'){
    _localCircle={...cloud.circle};
  } else {
    _localCircle={};
  }
  if(cloud.sentInvites&&typeof cloud.sentInvites==='object'){
    _localSentInvites={...cloud.sentInvites};
  } else {
    _localSentInvites={};
  }
  renderCircleSection();
}

// Initialize Firebase after deferred scripts load
window.addEventListener('load',()=>{ initFirebase(); updateMarketStateBadges(); updateHeaderMarketStatus(); refreshAll(); startChartAutoRefresh(); initSettingsFields(); });

function updateWatchlistProgress(done,total){
  const el=document.getElementById('wl-progress');
  if(!el) return;
  if(done>=total){
    el.textContent=total+' symbols updated';
    el.className='text-[10px] text-emerald-500 font-mono';
    setTimeout(()=>{ el.textContent=''; },3000);
  } else {
    el.textContent='Updating '+done+'/'+total+' symbols...';
    el.className='text-[10px] text-blue-400 font-mono';
  }
}

async function refreshActivePortfolio(){
  const raw=getWatchlist();
  if(!raw.length||!FINNHUB_KEY) return;
  const usLive=getMarketState('sp')==='open'||getMarketState('sp')==='pre-market';
  const inLive=getMarketState('nifty')==='open'||getMarketState('nifty')==='pre-market';
  const india=raw.filter(_isLikelyIndianSymbol), us=raw.filter(s=>!_isLikelyIndianSymbol(s));
  // Manual refresh fetches ALL symbols — show last-close data even when markets are closed
  const list=inLive&&!usLive?[...india,...us]:usLive&&!inLive?[...us,...india]:[...india,...us];
  const btn=document.getElementById('pf-refresh-btn');
  const status=document.getElementById('pf-refresh-status');
  const svg=btn?.querySelector('svg');
  if(btn) btn.disabled=true;
  if(svg) svg.classList.add('animate-spin');
  if(status){status.textContent='0/'+list.length;status.className='text-[10px] text-blue-400 font-mono';}
  let done=0;
  for(let i=0;i<list.length;i+=6){
    const batch=list.slice(i,i+6);
    const settled=await Promise.allSettled(batch.map(sym=>fetchFHWithFallback(sym).then(d=>({sym,data:d}))));
    settled.forEach(s=>{
      if(s.status==='fulfilled'){
        wlPriceCache[s.value.sym]=s.value.data;
        updateWatchlistCard(s.value.sym,s.value.data);
      }
    });
    done+=batch.length;
    if(status) status.textContent=Math.min(done,list.length)+'/'+list.length;
    if(i+6<list.length) await new Promise(r=>setTimeout(r,300));
  }
  updatePortfolioSummary();
  if(svg) svg.classList.remove('animate-spin');
  if(btn) btn.disabled=false;
  if(status){status.textContent=list.length+' updated';status.className='text-[10px] text-emerald-500 font-mono';setTimeout(()=>{status.textContent='';status.className='text-[10px] font-mono hidden';},3000);}
}

function _isLikelyIndianSymbol(sym){
  const s=sym.toUpperCase();
  // 1. Check explicit market registry (set when user adds stock via toggle)
  const mkt=getSymbolMarket(s);
  if(mkt==='INDIA') return true;
  if(mkt==='US') return false;
  // 2. Suffix/prefix heuristic only (for older stocks without explicit tag)
  if(s.endsWith('.NS')||s.endsWith('.BO')||s.startsWith('NSE:')||s.startsWith('BSE:')) return true;
  // 3. Default: treat unknown as US — never reclassify based on exchange cache
  return false;
}
async function fetchWatchlistQuotes(){
  // Fetch quotes for ALL symbols across ALL portfolios
  const all=getAllWatchlistSymbols();
  if(!all.length||!FINNHUB_KEY) return;
  const usLive=getMarketState('sp')==='open'||getMarketState('sp')==='pre-market';
  const inLive=getMarketState('nifty')==='open'||getMarketState('nifty')==='pre-market';
  const india=all.filter(_isLikelyIndianSymbol);
  const us=all.filter(s=>!_isLikelyIndianSymbol(s));
  // Skip closed-market stocks on auto-refresh (initial load always fetches all)
  const activeIndia=(_isInitialLoad||inLive)?india:[];
  const activeUs=(_isInitialLoad||usLive)?us:[];
  // Prioritize: load stocks from the live market first
  const list=inLive&&!usLive?[...activeIndia,...activeUs]:usLive&&!inLive?[...activeUs,...activeIndia]
    :inLive&&usLive?[...activeIndia,...activeUs]:[...activeIndia,...activeUs];
  let done=0;
  updateWatchlistProgress(0,list.length);
  for(let i=0;i<list.length;i+=6){
    const batch=list.slice(i,i+6);
    const settled=await Promise.allSettled(batch.map(sym=>fetchFHWithFallback(sym).then(d=>({sym,data:d}))));
    settled.forEach(s=>{
      if(s.status==='fulfilled'){
        wlPriceCache[s.value.sym]=s.value.data;
        updateWatchlistCard(s.value.sym,s.value.data);
      }
      else console.warn('[SIGINT] watchlist quote failed:',s.reason?.message);
    });
    done+=batch.length;
    updateWatchlistProgress(done,list.length);
    if(i+6<list.length) await new Promise(r=>setTimeout(r,300));
  }
}

// Extended hours price cache (pre-market / after-hours from Yahoo)
const _extHoursCache={};
async function fetchExtendedHoursForWatchlist(){
  if(!PROXY_BASE) return;
  const state=getMarketState('sp');
  // Only fetch during pre-market, after-hours, or when market is closed (show most recent extended data)
  if(state==='open') return;
  const all=getWatchlist().filter(s=>getSymbolMarket(s)==='US'||(!_isLikelyIndianSymbol(s)&&!getSymbolMarket(s)));
  if(!all.length) return;
  // Batch — fetch fundamentals in groups of 3 (Yahoo quota-friendly)
  for(let i=0;i<all.length;i+=3){
    const batch=all.slice(i,i+3);
    const settled=await Promise.allSettled(batch.map(sym=>fetchStockFundamentals(sym).then(f=>({sym,f}))));
    settled.forEach(s=>{
      if(s.status==='fulfilled'&&s.value.f&&s.value.f.extendedHours){
        const sym=s.value.sym;
        const ext=s.value.f.extendedHours;
        _extHoursCache[sym]=ext;
        updateWatchlistExtHours(sym,ext);
      }
    });
    if(i+3<all.length) await new Promise(r=>setTimeout(r,500));
  }
}

function hideAllExtendedHours(){
  // Hide all watchlist card extended hours labels
  document.querySelectorAll('.wl-ext-hours').forEach(el=>el.classList.add('hidden'));
  // Hide index card extended hours labels
  ['ext-sp500','ext-dow','ext-nasdaq','ext-russell'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.classList.add('hidden');
  });
  // Hide stock detail popup extended hours
  const sdExt=document.getElementById('sd-extended-hours');
  if(sdExt) sdExt.classList.add('hidden');
}

function updateWatchlistExtHours(sym,ext){
  const card=document.getElementById('wl-'+sym);
  if(!card) return;
  const el=card.querySelector('.wl-ext-hours');
  if(!el) return;
  const state=getMarketState('sp');
  // Hide during regular market hours — live prices are showing
  if(state==='open'){ el.classList.add('hidden'); return; }
  const data=state==='pre-market'?ext.pre
             :state==='after-hours'?ext.post
             :(ext.pre||ext.post);
  const label=state==='pre-market'?'Pre'
             :state==='after-hours'?'AH'
             :(ext.pre?'Pre':'AH');
  if(!data||data.price==null){ el.classList.add('hidden'); return; }
  const mkt=getSymbolMarket(sym);
  const cur=mkt==='INDIA'?'\u20B9':'$';
  const color=data.changePct!=null&&data.changePct<0?'text-red-400':'text-emerald-400';
  const sign=data.changePct!=null&&data.changePct>=0?'+':'';
  const pctStr=data.changePct!=null?`${sign}${data.changePct.toFixed(2)}%`:'';
  const labelColor=state==='pre-market'?'text-amber-400':state==='after-hours'?'text-blue-400':'text-gray-500';
  el.innerHTML=`<span class="text-[9px] font-mono ${labelColor}">${label}</span> <span class="text-xs font-semibold text-gray-300">${cur}${fmtNum(data.price)}</span> <span class="text-[9px] font-semibold ${color}">${pctStr}</span>`;
  el.classList.remove('hidden');
}

// Fetch pre-market / after-hours data for US equity index cards (S&P 500, Dow, Nasdaq, Russell)
async function fetchIndexExtendedHours(){
  if(!PROXY_BASE) return;
  const state=getMarketState('sp');
  if(state==='open') return; // no extended hours during regular session
  const indices=[
    {sym:'SPY', elId:'ext-sp500'},
    {sym:'DIA', elId:'ext-dow'},
    {sym:'QQQ', elId:'ext-nasdaq'},
    {sym:'IWM', elId:'ext-russell'}
  ];
  const settled=await Promise.allSettled(indices.map(idx=>fetchStockFundamentals(idx.sym).then(f=>({...idx,f}))));
  settled.forEach(s=>{
    if(s.status!=='fulfilled') return;
    const {elId,f}=s.value;
    const el=document.getElementById(elId);
    if(!el||!f||!f.extendedHours) { if(el) el.classList.add('hidden'); return; }
    const ext=state==='pre-market'?f.extendedHours.pre
             :state==='after-hours'?f.extendedHours.post
             :(f.extendedHours.pre||f.extendedHours.post);
    const label=state==='pre-market'?'Pre-Market'
               :state==='after-hours'?'After Hours'
               :(f.extendedHours.pre?'Pre-Market':'After Hours');
    if(!ext||ext.price==null){ el.classList.add('hidden'); return; }
    const color=ext.changePct!=null&&ext.changePct<0?'text-red-400':'text-emerald-400';
    const sign=ext.changePct!=null&&ext.changePct>=0?'+':'';
    const pctStr=ext.changePct!=null?`${sign}${ext.changePct.toFixed(2)}%`:'';
    const labelColor=state==='pre-market'?'text-amber-400':state==='after-hours'?'text-blue-400':'text-gray-500';
    el.innerHTML=`<span class="text-[9px] font-mono ${labelColor}">${label}</span> <span class="text-sm font-semibold text-gray-300">$${fmtNum(ext.price)}</span> <span class="text-[10px] font-semibold ${color}">${pctStr}</span>`;
    el.classList.remove('hidden');
  });
}

// Render watchlist on page load
renderWatchlist();

// ========== WATCHLIST NEWS & EARNINGS ==========
async function fetchCompanyNews(sym,limit=3){
  // Route Indian symbols through Yahoo Finance news (Finnhub doesn't support Indian stocks)
  if(_isLikelyIndianSymbol(sym)) return fetchIndianCompanyNews(sym,limit);
  if(!FINNHUB_KEY) return [];
  const to=new Date().toISOString().split('T')[0];
  const from=new Date(Date.now()-7*86400000).toISOString().split('T')[0];
  const res=await fetchT(`https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(sym)}&from=${from}&to=${to}&token=${FINNHUB_KEY}`,10000);
  if(!res.ok) return [];
  const articles=await res.json();
  return (articles||[]).slice(0,limit).map(a=>({
    sym, title:a.headline||'', url:a.url||'#',
    source:a.source||'', time:a.datetime?new Date(a.datetime*1000):null
  }));
}

async function fetchIndianCompanyNews(sym,limit=3){
  if(!PROXY_BASE) return [];
  // Strip exchange prefixes/suffixes for a clean ticker
  const clean=sym.toUpperCase().replace(/^NSE:|^BSE:/,'').replace(/\.NS$|\.BO$/,'');
  // Look up company name from India ticker index for better search relevance
  const idx=await getIndiaTickerIndex();
  const match=idx.find(r=>r.symbol===clean);
  // Use quoted company name if available (e.g., "Reliance Industries" stock news)
  // Falls back to ticker if no match in CSV
  const searchTerm=match?'"'+match.description.replace(/\bLTD\.?$|\bLIMITED$/i,'').trim()+'"':clean;
  const query=searchTerm+' stock news';
  try{
    // Fetch extra to allow filtering out noise
    const fetchCount=limit+4;
    const res=await fetchT(PROXY_BASE+'/google-news?q='+encodeURIComponent(query)+'&count='+fetchCount,10000);
    if(!res.ok) return [];
    const data=await res.json();
    const articles=(data.articles||[]).filter(a=>{
      const t=(a.title||'').toLowerCase();
      // Filter out price pages, pre-market alerts, and chart pages (not real news)
      if(t.includes('share price —')||t.includes('stock price and chart')) return false;
      if(/^(close|open|intraday|volume spike|pre-market):/i.test(t)) return false;
      return true;
    });
    return articles.slice(0,limit).map(a=>({
      sym, title:a.title||'', url:a.link||'#',
      source:a.source||'', time:a.pubDate?new Date(a.pubDate):null
    }));
  }catch(e){
    console.warn('[IF] Indian news fetch failed for',sym,e.message);
    return [];
  }
}

async function fetchEarningsDate(sym){
  if(!FINNHUB_KEY) return null;
  const from=new Date().toISOString().split('T')[0];
  const to=new Date(Date.now()+90*86400000).toISOString().split('T')[0];
  const res=await fetchT(`https://finnhub.io/api/v1/calendar/earnings?symbol=${encodeURIComponent(sym)}&from=${from}&to=${to}&token=${FINNHUB_KEY}`,10000);
  if(!res.ok) return null;
  const data=await res.json();
  const ec=data.earningsCalendar||[];
  if(!ec.length) return null;
  const next=ec[0];
  return {sym, date:next.date, epsEst:next.epsEstimate, revenueEst:next.revenueEstimate, quarter:next.quarter, year:next.year};
}

const WL_NEWS_PAGE_SIZE=16;
const WL_NEWS_MAX=32;
let _wlNewsAll=[];       // filtered by current region
let _wlNewsAllRaw=[];    // unfiltered master list (all regions)
let _wlNewsPage=0;
let _wlNewsRegion='US';  // 'US' or 'INDIA'
let _wlNewsRegionUserSet=false; // true after user manually toggles

function renderWatchlistNews(allNews,newsCol1,newsCol2){
  allNews.sort((a,b)=>(b.time||0)-(a.time||0));
  _wlNewsAllRaw=allNews;
  _applyWlNewsRegionFilter();
  renderWlNewsPage();
}

function _applyWlNewsRegionFilter(){
  const isIndia=_wlNewsRegion==='INDIA';
  const filtered=_wlNewsAllRaw.filter(n=>isIndia?_isLikelyIndianSymbol(n.sym):!_isLikelyIndianSymbol(n.sym));
  _wlNewsAll=filtered.slice(0,WL_NEWS_MAX);
  _wlNewsPage=0;
}

function _getDefaultWlNewsRegion(){
  const indiaState=getMarketState('nifty');
  const usState=getMarketState('sp');
  const indiaLive=indiaState==='open'||indiaState==='pre-market';
  const usLive=usState==='open'||usState==='pre-market';
  if(indiaLive&&!usLive) return 'INDIA';
  if(usLive&&!indiaLive) return 'US';
  if(indiaLive&&usLive) return 'INDIA';
  return 'US';
}

function setWlNewsRegion(region,userInitiated){
  _wlNewsRegion=region==='INDIA'?'INDIA':'US';
  if(userInitiated) _wlNewsRegionUserSet=true;
  const usBtn=document.getElementById('wl-news-mode-us');
  const indiaBtn=document.getElementById('wl-news-mode-india');
  if(usBtn){ usBtn.classList.toggle('active',_wlNewsRegion==='US'); usBtn.setAttribute('aria-checked',_wlNewsRegion==='US'); }
  if(indiaBtn){ indiaBtn.classList.toggle('active',_wlNewsRegion==='INDIA'); indiaBtn.setAttribute('aria-checked',_wlNewsRegion==='INDIA'); }
  if(_wlNewsAllRaw.length){
    _applyWlNewsRegionFilter();
    const newsCol1=document.getElementById('wl-news-col1');
    const newsCol2=document.getElementById('wl-news-col2');
    if(_wlNewsAll.length){
      renderWlNewsPage();
    } else {
      const label=_wlNewsRegion==='INDIA'?'Indian':'US';
      if(newsCol1) newsCol1.innerHTML='<div class="p-4 text-center text-[12px] text-gray-500 font-mono">No '+label+' stocks in your watchlist.<br><span class="text-gray-600">Add '+label+' stocks to see their news.</span></div>';
      if(newsCol2) newsCol2.innerHTML='<div class="p-4 text-center text-[12px] text-gray-500 font-mono">&nbsp;</div>';
      const countEl=document.getElementById('wl-news-count');
      if(countEl) countEl.textContent='';
      const pag=document.getElementById('wl-news-pagination');
      if(pag){ pag.classList.add('hidden'); pag.classList.remove('flex'); }
    }
  }
}

function renderWlNewsPage(){
  const newsCol1=document.getElementById('wl-news-col1');
  const newsCol2=document.getElementById('wl-news-col2');
  if(!newsCol1||!newsCol2) return;
  const total=_wlNewsAll.length;
  const totalPages=Math.ceil(total/WL_NEWS_PAGE_SIZE);
  if(_wlNewsPage>=totalPages) _wlNewsPage=totalPages-1;
  if(_wlNewsPage<0) _wlNewsPage=0;
  const start=_wlNewsPage*WL_NEWS_PAGE_SIZE;
  const pageItems=_wlNewsAll.slice(start,start+WL_NEWS_PAGE_SIZE);
  if(pageItems.length){
    const newsHTML=pageItems.map(n=>{
      const timeStr=n.time?n.time.toLocaleDateString('en-US',{month:'short',day:'numeric'}):'';
      const src=[n.source,timeStr].filter(Boolean).join(' \u00b7 ');
      return `<div class="wl-news-item-wrap relative group">
        <a href="${n.url}" target="_blank" rel="noopener" class="wl-news-item block px-3 sm:px-4 py-2.5 sm:py-3 pr-9 hover:bg-slate-700/50 transition-colors" data-headline="${escapeHTML(n.title)}" data-source="${escapeHTML(src)}" data-sym="${escapeHTML(n.sym)}">
          <div class="flex items-start gap-2">
            <span class="text-[10px] font-bold font-mono text-violet-400 bg-violet-900/30 px-1.5 py-0.5 rounded mt-0.5 shrink-0">${n.sym}</span>
            <div>
              <div class="text-[12px] text-gray-300 leading-relaxed">${n.title}</div>
              <div class="text-[10px] text-gray-500 font-mono mt-1">${src}</div>
            </div>
          </div>
        </a>
        <button class="journal-pencil-news absolute top-2.5 right-2 text-gray-500 hover:text-blue-400 transition-colors opacity-0 group-hover:opacity-100" aria-label="Add journal note" onclick="event.stopPropagation();openJournalPopup(this.closest('.wl-news-item-wrap'))"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
      </div>`;
    });
    const half=Math.ceil(newsHTML.length/2);
    newsCol1.innerHTML=newsHTML.slice(0,half).join('');
    newsCol2.innerHTML=newsHTML.slice(half).join('')||'<div class="p-4 text-center text-[12px] text-gray-500 font-mono">&nbsp;</div>';
  }
  // Count label
  const countEl=document.getElementById('wl-news-count');
  if(countEl) countEl.textContent=total>0?'('+total+' articles)':'';
  // Pagination
  const pag=document.getElementById('wl-news-pagination');
  if(pag){
    if(totalPages>1){
      pag.classList.remove('hidden');
      pag.classList.add('flex');
      document.getElementById('wl-news-page-info').textContent='Page '+(1+_wlNewsPage)+' of '+totalPages;
      document.getElementById('wl-news-prev').disabled=_wlNewsPage===0;
      document.getElementById('wl-news-next').disabled=_wlNewsPage>=totalPages-1;
    } else {
      pag.classList.add('hidden');
      pag.classList.remove('flex');
    }
  }
}

function wlNewsPagePrev(){ if(_wlNewsPage>0){ _wlNewsPage--; renderWlNewsPage(); } }
function wlNewsPageNext(){ const tp=Math.ceil(_wlNewsAll.length/WL_NEWS_PAGE_SIZE); if(_wlNewsPage<tp-1){ _wlNewsPage++; renderWlNewsPage(); } }

function renderWatchlistEarnings(allEarnings,evtCol1,evtCol2){
  allEarnings.sort((a,b)=>a.date.localeCompare(b.date));
  if(allEarnings.length){
    const evtHTML=allEarnings.map(e=>{
      const d=new Date(e.date+'T00:00:00');
      const dateStr=d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
      const qtr=e.quarter&&e.year?'Q'+e.quarter+' '+e.year:'';
      const eps=e.epsEst!=null?'EPS est: $'+e.epsEst:'';
      const rev=e.revenueEst!=null?'Rev est: $'+(e.revenueEst/1e9).toFixed(1)+'B':'';
      const detail=[qtr,eps,rev].filter(Boolean).join(' \u00b7 ');
      return `<div class="flex items-center justify-between flex-wrap gap-1 px-3 sm:px-4 py-2.5 sm:py-3 hover:bg-slate-700/50 transition-colors">
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-bold font-mono text-amber-400 bg-amber-900/30 px-1.5 py-0.5 rounded">${e.sym}</span>
          <span class="text-[12px] text-gray-300"><svg class="w-3 h-3 inline mr-1 text-amber-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>Earnings: ${dateStr}</span>
        </div>
        <span class="text-[10px] font-mono text-gray-500">${detail}</span>
      </div>`;
    });
    const half=Math.ceil(evtHTML.length/2);
    evtCol1.innerHTML=evtHTML.slice(0,half).join('');
    evtCol2.innerHTML=evtHTML.slice(half).join('')||'<div class="p-4 text-center text-[12px] text-gray-500 font-mono">&nbsp;</div>';
  }
}
