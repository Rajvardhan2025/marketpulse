// ========== STOCK CHAT (1:1 Per-Stock Discussion) ==========
let _chatUnsub=null;       // current onSnapshot unsubscribe
let _activeChatId=null;    // currently active chat doc ID
let _loadedChats=[];       // chat docs loaded for current stock

function stopChatListener(){
  if(_chatUnsub){ _chatUnsub(); _chatUnsub=null; }
  _activeChatId=null;
  _loadedChats=[];
}

async function loadStockChats(sym){
  const section=document.getElementById('sd-chat-section');
  if(!section) return;
  // Auth gate
  if(!_currentUser||!_fbDb){
    section.classList.add('hidden');
    return;
  }
  section.classList.remove('hidden');
  const msgsEl=document.getElementById('sd-chat-messages');
  const tabsEl=document.getElementById('sd-chat-tabs');
  const inputArea=document.getElementById('sd-chat-input-area');
  const pickerEl=document.getElementById('sd-chat-friend-picker');
  pickerEl.classList.add('hidden');
  inputArea.classList.add('hidden');
  tabsEl.style.display='none';
  msgsEl.innerHTML='<div class="text-xs text-gray-500 p-4 text-center">Loading discussions...</div>';

  try{
    // Query by participant only (auto-indexed), filter by stock client-side
    // Avoids needing a composite Firestore index
    const snap=await _fbDb.collection('stockChats')
      .where('participants','array-contains',_currentUser.uid)
      .get();
    _loadedChats=snap.docs
      .map(d=>({id:d.id,...d.data()}))
      .filter(c=>c.stock===sym)
      .sort((a,b)=>{
        const aT=a.lastActivity&&a.lastActivity.seconds?a.lastActivity.seconds:0;
        const bT=b.lastActivity&&b.lastActivity.seconds?b.lastActivity.seconds:0;
        return bT-aT;
      });
  }catch(e){
    console.warn('[IF] loadStockChats error:',e.message);
    showToast('Failed to load chats','error');
    _loadedChats=[];
  }

  if(_loadedChats.length===0){
    // No chats — show "Discuss this stock" CTA
    msgsEl.innerHTML='';
    tabsEl.style.display='none';
    inputArea.classList.add('hidden');
    if(Object.keys(_localCircle).length===0){
      msgsEl.innerHTML='<div class="text-xs text-gray-400 p-4 text-center">Add friends to your circle to discuss stocks</div>';
      document.getElementById('sd-chat-new-btn').classList.add('hidden');
    }else{
      msgsEl.innerHTML=`<div class="text-xs text-gray-400 p-4 text-center">
        <button onclick="showChatFriendPicker()" class="text-blue-400 hover:text-blue-300 font-semibold transition-colors">Discuss this stock</button>
        <span class="text-gray-500 ml-1">with a circle friend</span>
      </div>`;
      document.getElementById('sd-chat-new-btn').classList.remove('hidden');
    }
    return;
  }

  document.getElementById('sd-chat-new-btn').classList.remove('hidden');

  // Render tabs if multiple chats
  if(_loadedChats.length>1){
    tabsEl.style.display='flex';
    tabsEl.innerHTML=_loadedChats.map(c=>{
      const friendUid=c.participants.find(u=>u!==_currentUser.uid);
      const info=c.participantInfo&&c.participantInfo[friendUid];
      const name=info?info.displayName:(friendUid||'?');
      return `<button class="chat-tab text-[11px] px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap min-h-[44px]"
        data-chatid="${_escHtml(c.id)}" onclick="switchChatTab('${_escHtml(c.id)}')"
        role="tab" aria-selected="false">${_escHtml(name)}</button>`;
    }).join('');
  }else{
    tabsEl.style.display='none';
  }

  // Activate the first (most recent) chat
  switchChatTab(_loadedChats[0].id);
}

function switchChatTab(chatId){
  // Stop previous listener
  if(_chatUnsub){ _chatUnsub(); _chatUnsub=null; }
  _activeChatId=chatId;

  // Update tab styling
  document.querySelectorAll('#sd-chat-tabs .chat-tab').forEach(t=>{
    if(t.dataset.chatid===chatId){
      t.className='chat-tab text-[11px] px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap min-h-[44px] bg-slate-700 text-gray-100';
      t.setAttribute('aria-selected','true');
    }else{
      t.className='chat-tab text-[11px] px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap min-h-[44px] text-gray-400 hover:text-gray-300';
      t.setAttribute('aria-selected','false');
    }
  });

  // Show input area
  const inputArea=document.getElementById('sd-chat-input-area');
  inputArea.classList.remove('hidden');
  const inp=document.getElementById('sd-chat-input');
  inp.value='';
  updateChatSendBtn();

  // Hide friend picker
  document.getElementById('sd-chat-friend-picker').classList.add('hidden');

  // Start listener + mark as read
  startChatListener(chatId);
  markChatAsRead(chatId);
}

function startChatListener(chatId){
  if(!_fbDb||!chatId) return;
  const msgsEl=document.getElementById('sd-chat-messages');
  msgsEl.innerHTML='<div class="text-xs text-gray-500 p-4 text-center">Loading messages...</div>';

  const chatDoc=_loadedChats.find(c=>c.id===chatId);
  _chatUnsub=_fbDb.collection('stockChats').doc(chatId)
    .collection('messages').orderBy('ts','desc').limit(100)
    .onSnapshot(snap=>{
      if(_activeChatId!==chatId) return; // stale listener
      const msgs=snap.docs.map(d=>({id:d.id,...d.data()})).reverse();
      renderChatMessages(msgs, chatDoc);
    }, err=>{
      console.warn('[IF] Chat listener error:',err.message);
      showToast('Failed to load messages','error');
    });
}

function renderChatMessages(msgs, chatDoc){
  const msgsEl=document.getElementById('sd-chat-messages');
  if(!msgs||msgs.length===0){
    msgsEl.innerHTML='<div class="text-xs text-gray-400 p-4 text-center">Start the conversation!</div>';
    return;
  }
  const pInfo=chatDoc&&chatDoc.participantInfo||{};
  let html='';
  let lastSender=null;
  msgs.forEach(m=>{
    const isMe=m.fromUid===_currentUser.uid;
    const info=pInfo[m.fromUid];
    const name=isMe?'You':(info?info.displayName:(m.fromUid||'?'));
    const ts=m.ts?new Date(m.ts.seconds*1000).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
    const separator=lastSender!==null&&lastSender!==m.fromUid?'border-t border-slate-700/30':'';
    html+=`<div class="px-3 py-1.5 ${separator}">
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-[11px] font-semibold ${isMe?'text-blue-400':'text-gray-300'}">${_escHtml(name)}</span>
        <span class="text-[10px] text-gray-500 flex-shrink-0">${ts}</span>
      </div>
      <div class="text-xs text-gray-100 mt-0.5 break-words">${_escHtml(m.text||'')}</div>
    </div>`;
    lastSender=m.fromUid;
  });
  msgsEl.innerHTML=html;
  msgsEl.scrollTop=msgsEl.scrollHeight;
}

async function startStockChat(sym, friendUid){
  if(!_currentUser||!_fbDb||!sym||!friendUid) return;
  const uids=[_currentUser.uid, friendUid].sort();
  const chatId=sym+'_'+uids.join('_');

  // Check if already exists (race condition guard)
  try{
    const existing=await _fbDb.collection('stockChats').doc(chatId).get();
    if(existing.exists){
      // Chat already exists — just load it
      _loadedChats=[{id:existing.id,...existing.data()},..._loadedChats.filter(c=>c.id!==existing.id)];
      switchChatTab(chatId);
      showToast('Chat loaded!');
      return;
    }
  }catch(e){
    // Permission error means it exists but we aren't participant — shouldn't happen for 1:1
    console.warn('[IF] Chat existence check:',e.message);
  }

  // Build participant info
  const friendInfo=_localCircle[friendUid]||{};
  const participantInfo={};
  participantInfo[_currentUser.uid]={
    displayName:_currentUser.displayName||'',
    photoURL:_currentUser.photoURL||''
  };
  participantInfo[friendUid]={
    displayName:friendInfo.displayName||'',
    photoURL:friendInfo.photoURL||''
  };

  const lastReadInit={};
  lastReadInit[_currentUser.uid]=firebase.firestore.FieldValue.serverTimestamp();
  const doc={
    stock:sym,
    createdBy:_currentUser.uid,
    participants:uids,
    participantInfo:participantInfo,
    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
    lastMessage:null,
    lastActivity:firebase.firestore.FieldValue.serverTimestamp(),
    lastRead:lastReadInit
  };

  try{
    await _fbDb.collection('stockChats').doc(chatId).set(doc);
    const newChat={id:chatId,...doc, lastActivity:{seconds:Date.now()/1000}};
    _loadedChats=[newChat,..._loadedChats];
    // Re-render tabs if needed
    await loadStockChats(sym);
    showToast('Chat started!');
  }catch(e){
    console.warn('[IF] startStockChat error:',e.message);
    showToast('Failed to start chat — try again','error');
  }
}

async function sendCurrentChatMessage(){
  const inp=document.getElementById('sd-chat-input');
  const text=(inp.value||'').trim();
  if(!text||!_activeChatId||!_currentUser||!_fbDb) return;

  const btn=document.getElementById('sd-chat-send-btn');
  btn.disabled=true;
  btn.textContent='Sending...';
  inp.disabled=true;

  try{
    const batch=_fbDb.batch();
    const chatRef=_fbDb.collection('stockChats').doc(_activeChatId);
    const msgRef=chatRef.collection('messages').doc();
    batch.set(msgRef,{
      fromUid:_currentUser.uid,
      text:text,
      ts:firebase.firestore.FieldValue.serverTimestamp()
    });
    batch.update(chatRef,{
      lastMessage:{
        text:text.length>100?text.slice(0,100)+'…':text,
        fromName:_currentUser.displayName||'',
        ts:firebase.firestore.FieldValue.serverTimestamp()
      },
      lastActivity:firebase.firestore.FieldValue.serverTimestamp()
    });
    await batch.commit();
    inp.value='';
    markChatAsRead(_activeChatId);
  }catch(e){
    console.warn('[IF] sendChatMessage error:',e.message);
    showToast('Message failed — try again','error');
  }finally{
    btn.disabled=false;
    btn.textContent='Send';
    inp.disabled=false;
    inp.focus();
    updateChatSendBtn();
  }
}

function showChatFriendPicker(){
  const pickerEl=document.getElementById('sd-chat-friend-picker');
  if(!_currentUser||!_sdCurrentSym){
    pickerEl.classList.add('hidden');
    return;
  }
  // Get circle friends not already in a chat for this stock
  const existingFriendUids=new Set();
  _loadedChats.forEach(c=>{
    c.participants.forEach(uid=>{
      if(uid!==_currentUser.uid) existingFriendUids.add(uid);
    });
  });

  const available=Object.entries(_localCircle).filter(([uid])=>!existingFriendUids.has(uid));
  if(available.length===0){
    pickerEl.innerHTML='<div class="text-xs text-gray-400 p-2 text-center">All friends already have chats for this stock</div>';
    pickerEl.classList.remove('hidden');
    return;
  }

  pickerEl.innerHTML=available.map(([uid,info])=>{
    const name=info.displayName||uid;
    const photo=info.photoURL||'';
    const btn=`<button class="text-[10px] font-semibold text-blue-400 hover:text-blue-300 bg-blue-900/20 border border-blue-700/30 rounded-lg px-2 py-1 transition-colors"
      onclick="startStockChat('${_escHtml(_sdCurrentSym)}','${_escHtml(uid)}')">Chat</button>`;
    return renderUserCard(uid, name, photo, btn);
  }).join('');
  pickerEl.classList.remove('hidden');
}

function updateChatSendBtn(){
  const inp=document.getElementById('sd-chat-input');
  const btn=document.getElementById('sd-chat-send-btn');
  if(inp&&btn) btn.disabled=!(inp.value||'').trim();
}

// Wire up chat input events
document.addEventListener('DOMContentLoaded',()=>{
  const inp=document.getElementById('sd-chat-input');
  if(inp){
    inp.addEventListener('input',updateChatSendBtn);
    inp.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey){
        e.preventDefault();
        sendCurrentChatMessage();
      }
    });
  }
});
