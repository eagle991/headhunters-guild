(function(){
'use strict';
const anchor=$('notifyBell');if(!anchor)return;
const button=(txt,fn)=>{const b=el('button',txt,'compact');b.type='button';b.onclick=fn;return b};
const bell=(window.RFLocale?.trackText||((x)=>x))(button('✉ Сообщения',open)),contacts=(window.RFLocale?.trackText||((x)=>x))(button('Открыть сообщения',open)),modal=el('dialog',undefined,'guild-card'),heading=(window.RFLocale?.trackText||((x)=>x))(el('h3','Сообщения')),status=el('p','','hint'),inbox=el('div'),threadRoot=el('div'),controls=el('div',undefined,'guild-actions');
anchor.after(bell);$('contactsPanel')?.prepend(contacts);modal.append(heading,controls,status,inbox,threadRoot);document.body.append(modal);
heading.dataset.rfTerminology='messages';modal.id='rfHelpMessages';bell.id='rfDmBell';bell.setAttribute('data-unread','0');status.setAttribute('role','status');bell.hidden=true;contacts.hidden=true;
controls.append((window.RFLocale?.trackText||((x)=>x))(button('Обновить',()=>load(false))),(window.RFLocale?.trackText||((x)=>x))(button('Закрыть',()=>modal.close())));
let scope=null,view=null,thread=null,seq=0,busy=false,reply=null,editing=null,draft='',request=null,lastInboxCheck=null,lastThreadCheck=null;
let composer=null,composerContext=null,confirmingDelete=null;
let inboxSignature=null,nickInput=null,nickScope=null;
const INBOX_INTERVAL=180000,THREAD_INTERVAL=30000,POLL_CHECK=10000;
const confirmed=()=>typeof guildData==='undefined'||guildData!==null;
const identity=()=>{if(!confirmed()||!current?.userId||current.role==='guest')return null;const m=myGuild();return {who:current,uid:current.userId,gid:m?.guildId||null,siteRole:current.role,guildRole:m?.role||null}};
const same=(a,b)=>a&&b&&a.who===b.who&&a.uid===b.uid&&a.gid===b.gid&&a.siteRole===b.siteRole&&a.guildRole===b.guildRole;
const due=(last,interval)=>last===null||Date.now()-last>=interval;
const pageVisible=()=>!document.hidden&&!$('dashboard').hidden;
const latestThread=()=>thread&&!draft.trim()&&!editing&&!reply&&!thread.beforeId;
function clear(){confirmingDelete=null;seq++;scope=null;view=null;thread=null;busy=false;reply=null;editing=null;draft='';request=null;lastInboxCheck=lastThreadCheck=null;inboxSignature=null;nickInput=null;nickScope=null;inbox.replaceChildren();composer=null;composerContext=null;threadRoot.replaceChildren();(window.RFLocale?window.RFLocale.setText(bell,'✉ Сообщения'):bell.textContent='✉ Сообщения');bell.setAttribute('data-unread','0');bell.hidden=contacts.hidden=true;status.textContent='';if(modal.open)modal.close()}
function sync(){if(!confirmed()){if(scope&&scope.who!==current)clear();return null}const n=identity();if(!same(n,scope)){if(n||scope)clear();scope=n}bell.hidden=contacts.hidden=!n;return n}
function opt(s,value,text){const o=el('option',text);window.RFLocale?.trackText(o);o.value=value;s.append(o)}
function showStatus(t){if(window.RFLocale)window.RFLocale.setText(status,t);else status.textContent=t}
function local(node,raw,suffix=''){if(window.RFLocale)window.RFLocale.setParts(node,raw,suffix);else node.textContent=raw+suffix;return node}
function key(){return thread?{scope:thread.scope,peerId:thread.peerId,nickname:thread.scope==='dm'?thread.name:undefined}:null}
function requestId(){return crypto.randomUUID?.()||('dm-'+Date.now()+'-'+Math.random().toString(36).slice(2))}
function setThread(t){if(thread?.scope!==t.scope||thread?.peerId!==t.peerId){reply=null;editing=null;draft='';request=null}thread=t}
const errorText={DM_UNAVAILABLE:'Этому игроку нельзя написать',DM_NOT_READY:'Сообщения пока не подключены.',DM_CHANGED:'Сообщение изменилось. Обновите переписку.',DM_THREAD_LIMIT:'Достигнут лимит переписки.',DM_CAPACITY:'Хранилище сообщений заполнено.',FORBIDDEN:'Нет доступа к переписке.',RATE:'Слишком много действий, подождите.',DM_INVALID:'Проверьте ник или текст (до 1000 символов).'};
async function call(a,p={},opts={}){
 const n=scope;if(!n||busy||!same(n,identity()))return false;busy=true;const r=++seq,hadView=!!view,startedAt=Date.now();if(a==='guildDmInbox')lastInboxCheck=startedAt;if((a==='guildDmThread'&&!p.beforeId)||a==='guildDmResolve')lastThreadCheck=startedAt;
 if(!opts.silent)showStatus(['guildDmDelete','guildDmHide'].includes(a)?'Сохраняем…':'Загрузка…');
 try{const x=await api(a,{token:token(),guildId:n.gid,...p});if(r!==seq||!same(n,identity())||x.guildId!==n.gid)return false;view=x;lastInboxCheck=startedAt;local(bell,'✉ Сообщения',x.unread?' ('+x.unread+')':'');bell.setAttribute('data-unread',String(Math.max(0,Number(x.unread)||0)));bell.title=bell.textContent;if(x.thread){setThread(x.thread);if(['guildDmHide','guildDmDelete'].includes(a)){if(editing?.id===p.messageId){editing=null;draft='';request=null}if(reply===p.messageId){reply=null;request=null}}if(!x.thread.beforeId&&((a==='guildDmThread'&&!p.beforeId)||a==='guildDmResolve'||lastThreadCheck===null))lastThreadCheck=startedAt}if(a==='guildDmBlock'||a==='guildDmPreference'){if(typeof CustomEvent!=='undefined')document.dispatchEvent?.(new CustomEvent('rf-dm-privacy-changed'))}if(modal.open&&(!opts.silent||!hadView)){draw();showStatus(a==='guildDmHide'?'Сообщение удалено только у вас':a==='guildDmDelete'?(p.scope==='dm'?'Сообщение удалено у всех':'Сообщение удалено'):'')}return true}
 catch(e){if(r===seq&&same(n,identity())){if(!opts.silent)showStatus(errorText[e?.code]||'Не удалось выполнить действие. Повторите запрос.');if(e?.code==='FORBIDDEN'&&thread){thread=null;draft='';reply=null;editing=null;request=null;composer=null;composerContext=null;threadRoot.replaceChildren()}}return false}
 finally{if(r===seq)busy=false}
}
async function ack(){if(!thread||!thread.unread||thread.beforeId)return;const last=[...thread.messages].reverse().find(m=>!m.own);if(last)await call('guildDmRead',{...key(),throughId:last.id,confirm:true})}
async function load(silent=false,force=true){if(confirmingDelete||(!force&&!pageVisible())||!sync())return;if(!silent&&thread){if(!force&&!due(lastThreadCheck,THREAD_INTERVAL))return;if(await call('guildDmThread',key()))await ack()}else{const interval=silent||!modal.open?INBOX_INTERVAL:THREAD_INTERVAL;if(!force&&view&&!due(lastInboxCheck,interval))return;if(!force&&silent&&!due(lastInboxCheck,INBOX_INTERVAL))return;await call('guildDmInbox',{}, {silent})}}
async function choose(k){const n=scope;if(!same(n,identity()))return;if(thread&&(draft.trim()||editing)&&!(await window.RFDialog.ask((window.RFLocale?.translate('Очистить черновик и открыть другую переписку?')??'Очистить черновик и открыть другую переписку?'))))return;if(!same(n,scope)||!same(n,identity()))return;
 const prev=thread;thread=null;draft='';reply=null;editing=null;request=null;
 const ok=await call('guildDmThread',k);if(!same(n,scope)||!same(n,identity()))return;if(ok){await ack()}else{thread=prev;draw()}}
async function resolve(nick){const n=scope;if(!nick.trim()||!same(n,identity()))return;const prev=thread;if(thread&&(draft.trim()||editing)&&!(await window.RFDialog.ask((window.RFLocale?.translate('Очистить черновик?')??'Очистить черновик?'))))return;if(!same(n,scope)||!same(n,identity()))return;
 thread=null;draft='';reply=null;editing=null;request=null;const ok=await call('guildDmResolve',{nickname:nick.trim()});if(!same(n,scope)||!same(n,identity()))return;if(ok){await ack()}else{thread=prev;draw()}}
function open(){if(!sync())return;if(!modal.open){modal.showModal();if(view)draw()}load(false,!view)}
// Resolve by exact nickname through the existing privacy-checked DM API; never sends a message.
window.RFCommunityContact=async function(nickname){if(typeof nickname!=='string'||!nickname.trim()||!sync()||window.RFFreeze?.blocked('directChat'))return false;if(busy){showStatus('Загрузка…');return false}if(!modal.open)modal.showModal();await resolve(nickname);return true};
// Community blocking shares the exact DM mutation, context guard, and current inbox state.
window.RFCommunityBlock=async function(nickname,blocked){if(typeof nickname!=='string'||!nickname.trim()||typeof blocked!=='boolean'||!sync()||busy)return false;return call('guildDmBlock',{nickname:nickname.trim(),blocked,confirm:true})};
function draw(){
 if(!view){inboxSignature=null;nickInput=null;nickScope=null;inbox.replaceChildren();return}
 // A thread-only update must not rebuild unchanged inbox controls or discard the nick field.
 const signature=JSON.stringify([view.mode,view.blocks,view.channels,view.peers]);
 if(signature!==inboxSignature){
 const oldNick=nickInput,keepNick=!!(oldNick&&same(nickScope,scope)&&same(scope,identity())&&modal.open),nickValue=keepNick?oldNick.value:'',nickFocused=keepNick&&!document.hidden&&document.activeElement===oldNick;
 const nickSelection=nickFocused?[oldNick.selectionStart,oldNick.selectionEnd,oldNick.selectionDirection]:null;
 inboxSignature=signature;nickInput=null;nickScope=null;inbox.replaceChildren();
 const pref=el('details');pref.append((window.RFLocale?.trackText||((x)=>x))(el('summary','Кто может писать мне личные сообщения')));
 const sel=el('select');for(const [v,t] of [['guild','Моя гильдия'],['alliance','Моя гильдия и альянс'],['all','Все игроки'],['nobody','Никто']])opt(sel,v,t);sel.value=view.mode;(window.RFLocale?window.RFLocale.setAttr(sel,'aria-label','Разрешить личные сообщения'):sel.setAttribute('aria-label','Разрешить личные сообщения'));pref.append(sel,(window.RFLocale?.trackText||((x)=>x))(button('Сохранить',()=>call('guildDmPreference',{mode:sel.value,confirm:true}))),(window.RFLocale?.trackText||((x)=>x))(el('p','Запрет относится только к личным сообщениям, не к общим каналам. Старые личные диалоги остаются у участников.','hint')));
 const ban=el('input');(window.RFLocale?window.RFLocale.setAttr(ban,"placeholder",'Точный ник'):ban.placeholder='Точный ник');ban.maxLength=30;pref.append(ban,(window.RFLocale?.trackText||((x)=>x))(button('Заблокировать',()=>call('guildDmBlock',{nickname:ban.value.trim(),blocked:true,confirm:true}))));for(const name of view.blocks)pref.append(el('span',name),local(button('',()=>call('guildDmBlock',{nickname:name,blocked:false,confirm:true})),'Разблокировать',' '+name));
 inbox.append(pref,(window.RFLocale?.trackText||((x)=>x))(el('h4','Общие каналы')));for(const ch of view.channels)inbox.append(local(button('',()=>choose({scope:ch.scope})),ch.scope==='guild'?'Гильдия':'Альянс',ch.unread?' ('+ch.unread+')':''));
 inbox.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Личные сообщения')));const nick=el('input');(window.RFLocale?window.RFLocale.setAttr(nick,"placeholder",'Точный ник игрока'):nick.placeholder='Точный ник игрока');nick.maxLength=30;nick.value=nickValue;nickInput=nick;nickScope=scope;inbox.append(nick,(window.RFLocale?.trackText||((x)=>x))(button('Открыть диалог',()=>resolve(nick.value))));
 for(const p of view.peers)inbox.append(button(p.nickname+(p.unread?' ('+p.unread+')':''),()=>choose({scope:'dm',peerId:p.userId})));
 if(nickFocused&&modal.open&&!document.hidden&&same(scope,identity())&&(document.activeElement===document.body||document.activeElement===modal||document.activeElement===oldNick||document.activeElement==null)){
  nick.focus?.({preventScroll:true});
  if(document.activeElement===nick&&Number.isInteger(nickSelection[0])&&Number.isInteger(nickSelection[1]))try{nick.setSelectionRange?.(nickSelection[0],nickSelection[1],nickSelection[2]||'none')}catch{}
 }
 }
 drawThread()
}
// Keep the exact conversation and message identity while native confirmation is open.
function deleteButton(m,kind){
 const personal=kind==='self',direct=thread.scope==='dm',label=personal?'Удалить у себя':direct?'Удалить у всех':'Удалить',action=personal?'guildDmHide':'guildDmDelete';
 const question=personal?'Удалить сообщение только у себя? У собеседника оно останется.':direct?'Удалить своё сообщение у всех участников переписки?':'Удалить своё сообщение из переписки?';
 let deleteRequest=null;const b=button(label,async()=>{
  if(confirmingDelete)return;if(busy){showStatus('Загрузка…');return}
  const n=scope,k=key(),revision=m.revision,beforeId=thread?.beforeId??null,context={freezeChanged:false};
  const validMessage=x=>x.id===m.id&&x.revision===revision&&(personal||x.own&&!x.deleted);
  if(!k||personal&&k.scope!=='dm'||!same(n,identity())||!modal.open||!thread.messages.some(validMessage))return;
  confirmingDelete=context;
  try{
   if(!(await window.RFDialog.ask(window.RFLocale?.translate(question)??question)))return;
   if(confirmingDelete!==context||!same(n,scope)||!same(n,identity())||!modal.open||thread?.scope!==k.scope||thread?.peerId!==k.peerId||(thread?.beforeId??null)!==beforeId||!thread?.messages.some(validMessage))return;
   if(busy){showStatus('Загрузка…');return}
   b.disabled=true;b.setAttribute('aria-busy','true');if(window.RFLocale)window.RFLocale.setText(b,'Сохраняем…');else b.textContent='Сохраняем…';
   await call(action,{...k,...(direct?{beforeId}:{}),messageId:m.id,expectedRevision:revision,requestId:deleteRequest||(deleteRequest=requestId()),confirm:true});
  }finally{
   if(confirmingDelete===context){confirmingDelete=null;if(context.freezeChanged&&modal.open)drawThread();if(b.isConnected!==false){b.disabled=false;b.removeAttribute?.('aria-busy');if(window.RFLocale)window.RFLocale.setText(b,label);else b.textContent=label}}
  }
 });return b;
}
function drawThread(){
 // A background thread refresh may redraw the composer while it is focused but still empty.
 // Restore only the focused composer belonging to this exact account/guild/thread/page.
 const oldComposer=composer,context=composerContext,focused=!!(oldComposer&&context&&thread&&modal.open&&!document.hidden&&document.activeElement===oldComposer&&same(context.owner,scope)&&same(scope,identity())&&context.scope===thread.scope&&context.peerId===thread.peerId&&context.beforeId===thread.beforeId);
 const selection=focused?[oldComposer.selectionStart,oldComposer.selectionEnd,oldComposer.selectionDirection]:null;
 composer=null;composerContext=null;threadRoot.replaceChildren();if(!thread)return;const flag={guild:'guildChat',alliance:'allianceChat',dm:'directChat'}[thread.scope];const freeze=!!window.RFFreeze?.blocked(flag),freezeButton=b=>{b.disabled=freeze;return b};threadRoot.append(thread.scope==='dm'?el('h4',thread.name):local(el('h4'),thread.scope==='guild'?'Гильдия':'Альянс'));if(thread.scope==='dm'&&!thread.canSend)threadRoot.append((window.RFLocale?.trackText||((x)=>x))(el('p','Этому игроку нельзя написать','hint')));
 if(thread.hasOlder&&thread.messages.length)threadRoot.append((window.RFLocale?.trackText||((x)=>x))(button('Показать предыдущие',()=>call('guildDmThread',{...key(),beforeId:thread.messages[0].id}))));if(thread.beforeId)threadRoot.append((window.RFLocale?.trackText||((x)=>x))(button('К последним сообщениям',()=>load(false))));
 const frozenNote=window.RFFreeze?.text(flag);if(frozenNote)threadRoot.append(el('p',frozenNote,'rf-freeze-control-note'));const index=new Map(thread.messages.map(m=>[m.id,m]));
 for(const m of thread.messages){const c=el('article',undefined,'guild-card');const time=el('p',new Date(m.at).toLocaleString(window.RFLocale?.language||'ru'),'hint');window.RFLocale?.bindFormat?.(time,'localTimestamp',[m.at]);c.append(m.own?local(el('strong'),'Вы'):el('strong',m.nickname),time);
 if(m.editedAt&&!m.deleted)c.append(local(el('small'),'изменено'));if(m.replyTo){const parent=index.get(m.replyTo);c.append(parent&&!parent.deleted?el('p','↪ '+parent.text.slice(0,120),'hint'):local(el('p',undefined,'hint'),'Сообщение недоступно'))}
 c.append(m.deleted?local(el('p'),'Сообщение удалено'):el('p',m.text));if(!m.deleted){if(thread.canSend)c.append((window.RFLocale?.trackText||((x)=>x))(freezeButton(button('Ответить',()=>{if(freeze)return;editing=null;reply=m.id;request=null;drawThread()}))));if(m.own&&thread.canSend)c.append((window.RFLocale?.trackText||((x)=>x))(freezeButton(button('Изменить',()=>{if(freeze)return;editing={id:m.id,revision:m.revision};reply=null;draft=m.text;request=null;drawThread()}))));if(m.own)c.append((window.RFLocale?.trackText||((x)=>x))(deleteButton(m,'all')))}if(thread.scope==='dm')c.append((window.RFLocale?.trackText||((x)=>x))(deleteButton(m,'self')));threadRoot.append(c)}
 if(!thread.canSend&&!editing)return;const input=el('textarea');input.maxLength=1000;input.rows=4;(window.RFLocale?window.RFLocale.setAttr(input,"placeholder",'Напишите сообщение'):input.placeholder='Напишите сообщение');input.value=draft;input.oninput=()=>{draft=input.value;request=null};composer=input;composerContext={owner:scope,scope:thread.scope,peerId:thread.peerId,beforeId:thread.beforeId};
 if(reply||editing){threadRoot.append((window.RFLocale?.trackText||((x)=>x))(el('p',editing?'Редактирование сообщения':'Ответ на сообщение','hint')),(window.RFLocale?.trackText||((x)=>x))(button('Отменить',()=>{editing=null;reply=null;draft='';request=null;drawThread()})))}
 threadRoot.append(input,(window.RFLocale?.trackText||((x)=>x))(freezeButton(button(editing?'Сохранить изменение':'Отправить',async()=>{if(window.RFFreeze?.blocked(flag))return;
 if(!draft.trim())return;if(!request)request=requestId();const payload={...key(),requestId:request,text:draft,confirm:true};
 if(editing)Object.assign(payload,{messageId:editing.id,expectedRevision:editing.revision});else payload.replyTo=reply;
 if(await call(editing?'guildDmEdit':'guildDmSend',payload)){draft='';reply=null;editing=null;request=null;drawThread()}
 }))));
 if(focused&&modal.open&&!document.hidden&&same(scope,identity())&&(document.activeElement===document.body||document.activeElement===modal||document.activeElement===oldComposer||document.activeElement==null)){
  input.focus?.({preventScroll:true});
  if(document.activeElement===input&&Number.isInteger(selection[0])&&Number.isInteger(selection[1]))try{input.setSelectionRange?.(selection[0],selection[1],selection[2]||'none')}catch{}
 }
}
document.addEventListener('rf-freeze-changed',()=>{if(confirmingDelete){confirmingDelete.freezeChanged=true;return}if(modal.open)drawThread()});
const beforeAuth=showAuth;showAuth=function(...args){clear();return beforeAuth(...args)};
const beforeGuilds=renderGuilds;renderGuilds=function(...args){const r=beforeGuilds(...args);if(sync()&&pageVisible())load(true,false);return r};
// A guild reload temporarily clears guildData. Wait for confirmed membership, and fail closed on a completed failed reload.
if(typeof loadGuilds==='function'){const beforeLoad=loadGuilds;loadGuilds=async function(...args){const who=current,result=beforeLoad(...args),rev=typeof guildRevision==='number'?guildRevision:null;try{return await result}finally{if(who===current&&(rev===null||rev===guildRevision)&&!confirmed()&&scope)clear()}}}
const beforeDash=showDashboard;showDashboard=function(...args){const r=beforeDash(...args);sync();return r};
modal.addEventListener('close',()=>{confirmingDelete=null;inboxSignature=null;nickInput=null;nickScope=null;thread=null;reply=null;editing=null;draft='';request=null;composer=null;composerContext=null;threadRoot.replaceChildren()});
// One due-check timer; no requests when hidden. Preserve unread cadence and active latest-thread updates, but do not poll a draft/older page at 30 s.
function poll(){if(!pageVisible()||busy||confirmingDelete||!confirmed())return;if(modal.open&&latestThread())load(false,false);else load(true,false)}
setInterval(poll,POLL_CHECK);document.addEventListener('visibilitychange',poll);sync();if(scope&&pageVisible())load(true,false)
})();
