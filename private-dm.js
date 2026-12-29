(function(){
'use strict';
const anchor=$('notifyBell');if(!anchor)return;
const button=(txt,fn)=>{const b=el('button',txt,'compact');b.type='button';b.onclick=fn;return b};
const bell=(window.RFLocale?.trackText||((x)=>x))(button('✉ Сообщения',open)),contacts=(window.RFLocale?.trackText||((x)=>x))(button('Открыть сообщения',open)),modal=el('dialog',undefined,'guild-card'),heading=(window.RFLocale?.trackText||((x)=>x))(el('h3','Сообщения')),status=el('p','','hint'),inbox=el('div'),threadRoot=el('div'),controls=el('div',undefined,'guild-actions');
anchor.after(bell);$('contactsPanel')?.prepend(contacts);modal.append(heading,controls,status,inbox,threadRoot);document.body.append(modal);
modal.id='rfHelpMessages';bell.id='rfDmBell';bell.setAttribute('data-unread','0');status.setAttribute('role','status');bell.hidden=true;contacts.hidden=true;
controls.append((window.RFLocale?.trackText||((x)=>x))(button('Обновить',()=>load(false))),(window.RFLocale?.trackText||((x)=>x))(button('Закрыть',()=>modal.close())));
let scope=null,view=null,thread=null,seq=0,busy=false,reply=null,editing=null,draft='',request=null;
const identity=()=>current?.userId&&current.role!=='guest'?{who:current,uid:current.userId,gid:myGuild()?.guildId||null}:null;
const same=(a,b)=>a&&b&&a.who===b.who&&a.uid===b.uid&&a.gid===b.gid;
function clear(){seq++;scope=null;view=null;thread=null;busy=false;reply=null;editing=null;draft='';request=null;inbox.replaceChildren();threadRoot.replaceChildren();(window.RFLocale?window.RFLocale.setText(bell,'✉ Сообщения'):bell.textContent='✉ Сообщения');bell.setAttribute('data-unread','0');bell.hidden=contacts.hidden=true;status.textContent='';if(modal.open)modal.close()}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}bell.hidden=contacts.hidden=!n;return n}
function opt(s,value,text){const o=el('option',text);window.RFLocale?.trackText(o);o.value=value;s.append(o)}
function showStatus(t){if(window.RFLocale)window.RFLocale.setText(status,t);else status.textContent=t}
function local(node,raw,suffix=''){if(window.RFLocale)window.RFLocale.setParts(node,raw,suffix);else node.textContent=raw+suffix;return node}
function key(){return thread?{scope:thread.scope,peerId:thread.peerId,nickname:thread.scope==='dm'?thread.name:undefined}:null}
function requestId(){return crypto.randomUUID?.()||('dm-'+Date.now()+'-'+Math.random().toString(36).slice(2))}
function setThread(t){if(thread?.scope!==t.scope||thread?.peerId!==t.peerId){reply=null;editing=null;draft='';request=null}thread=t}
const errorText={DM_UNAVAILABLE:'Этому игроку нельзя написать',DM_NOT_READY:'Сообщения пока не подключены.',DM_CHANGED:'Сообщение изменилось. Обновите переписку.',DM_THREAD_LIMIT:'Достигнут лимит переписки.',DM_CAPACITY:'Хранилище сообщений заполнено.',FORBIDDEN:'Нет доступа к переписке.',RATE:'Слишком много действий, подождите.',DM_INVALID:'Проверьте ник или текст (до 1000 символов).'};
async function call(a,p={},opts={}){
 const n=scope;if(!n||busy)return false;busy=true;const r=++seq;
 if(!opts.silent)showStatus('Загрузка…');
 try{const x=await api(a,{token:token(),guildId:n.gid,...p});if(r!==seq||!same(n,identity())||x.guildId!==n.gid)return false;view=x;local(bell,'✉ Сообщения',x.unread?' ('+x.unread+')':'');bell.setAttribute('data-unread',String(Math.max(0,Number(x.unread)||0)));bell.title=bell.textContent;if(x.thread)setThread(x.thread);if(a==='guildDmBlock'||a==='guildDmPreference'){if(typeof CustomEvent!=='undefined')document.dispatchEvent?.(new CustomEvent('rf-dm-privacy-changed'))}if(modal.open&&!opts.silent){draw();showStatus('')}return true}
 catch(e){if(r===seq&&same(n,identity())){if(!opts.silent)showStatus(errorText[e?.code]||'Не удалось выполнить действие. Повторите запрос.');if(e?.code==='FORBIDDEN'&&thread){thread=null;draft='';reply=null;editing=null;request=null;threadRoot.replaceChildren()}}return false}
 finally{if(r===seq)busy=false}
}
async function ack(){if(!thread||!thread.unread||thread.beforeId)return;const last=[...thread.messages].reverse().find(m=>!m.own);if(last)await call('guildDmRead',{...key(),throughId:last.id,confirm:true})}
async function load(silent=false){if(!sync())return;if(!silent&&thread){if(await call('guildDmThread',key()))await ack()}else await call('guildDmInbox',{}, {silent})}
async function choose(k){if(thread&&(draft.trim()||editing)&&!(await window.RFDialog.ask((window.RFLocale?.translate('Очистить черновик и открыть другую переписку?')??'Очистить черновик и открыть другую переписку?'))))return;
 const prev=thread;thread=null;draft='';reply=null;editing=null;request=null;
 if(await call('guildDmThread',k)){await ack()}else{thread=prev;draw()}}
async function resolve(nick){if(!nick.trim())return;const prev=thread;if(thread&&(draft.trim()||editing)&&!(await window.RFDialog.ask((window.RFLocale?.translate('Очистить черновик?')??'Очистить черновик?'))))return;
 thread=null;draft='';reply=null;editing=null;request=null;if(await call('guildDmResolve',{nickname:nick.trim()})){await ack()}else{thread=prev;draw()}}
function open(){if(!sync())return;if(!modal.open)modal.showModal();load(false)}
// Resolve by exact nickname through the existing privacy-checked DM API; never sends a message.
window.RFCommunityContact=async function(nickname){if(typeof nickname!=='string'||!nickname.trim()||!sync()||window.RFFreeze?.blocked('directChat'))return false;if(busy){showStatus('Загрузка…');return false}if(!modal.open)modal.showModal();await resolve(nickname);return true};
function draw(){
 inbox.replaceChildren();if(!view)return;
 const pref=el('details');pref.append((window.RFLocale?.trackText||((x)=>x))(el('summary','Кто может писать мне личные сообщения')));
 const sel=el('select');for(const [v,t] of [['guild','Моя гильдия'],['alliance','Моя гильдия и альянс'],['all','Все игроки'],['nobody','Никто']])opt(sel,v,t);sel.value=view.mode;(window.RFLocale?window.RFLocale.setAttr(sel,'aria-label','Разрешить личные сообщения'):sel.setAttribute('aria-label','Разрешить личные сообщения'));pref.append(sel,(window.RFLocale?.trackText||((x)=>x))(button('Сохранить',()=>call('guildDmPreference',{mode:sel.value,confirm:true}))),(window.RFLocale?.trackText||((x)=>x))(el('p','Запрет относится только к личным сообщениям, не к общим каналам. Старые личные диалоги остаются у участников.','hint')));
 const ban=el('input');(window.RFLocale?window.RFLocale.setAttr(ban,"placeholder",'Точный ник'):ban.placeholder='Точный ник');ban.maxLength=30;pref.append(ban,(window.RFLocale?.trackText||((x)=>x))(button('Заблокировать',()=>call('guildDmBlock',{nickname:ban.value.trim(),blocked:true,confirm:true}))));for(const name of view.blocks)pref.append(el('span',name),local(button('',()=>call('guildDmBlock',{nickname:name,blocked:false,confirm:true})),'Разблокировать',' '+name));
 inbox.append(pref,(window.RFLocale?.trackText||((x)=>x))(el('h4','Общие каналы')));for(const ch of view.channels)inbox.append(local(button('',()=>choose({scope:ch.scope})),ch.scope==='guild'?'Гильдия':'Альянс',ch.unread?' ('+ch.unread+')':''));
 inbox.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Личные сообщения')));const nick=el('input');(window.RFLocale?window.RFLocale.setAttr(nick,"placeholder",'Точный ник игрока'):nick.placeholder='Точный ник игрока');nick.maxLength=30;inbox.append(nick,(window.RFLocale?.trackText||((x)=>x))(button('Открыть диалог',()=>resolve(nick.value))));
 for(const p of view.peers)inbox.append(button(p.nickname+(p.unread?' ('+p.unread+')':''),()=>choose({scope:'dm',peerId:p.userId})));
 drawThread()
}
function drawThread(){
 threadRoot.replaceChildren();if(!thread)return;const flag={guild:'guildChat',alliance:'allianceChat',dm:'directChat'}[thread.scope];const freeze=!!window.RFFreeze?.blocked(flag),freezeButton=b=>{b.disabled=freeze;return b};threadRoot.append(thread.scope==='dm'?el('h4',thread.name):local(el('h4'),thread.scope==='guild'?'Гильдия':'Альянс'));if(thread.scope==='dm'&&!thread.canSend)threadRoot.append((window.RFLocale?.trackText||((x)=>x))(el('p','Этому игроку нельзя написать','hint')));
 if(thread.hasOlder&&thread.messages.length)threadRoot.append((window.RFLocale?.trackText||((x)=>x))(button('Показать предыдущие',()=>call('guildDmThread',{...key(),beforeId:thread.messages[0].id}))));if(thread.beforeId)threadRoot.append((window.RFLocale?.trackText||((x)=>x))(button('К последним сообщениям',()=>load(false))));
 const frozenNote=window.RFFreeze?.text(flag);if(frozenNote)threadRoot.append(el('p',frozenNote,'rf-freeze-control-note'));const index=new Map(thread.messages.map(m=>[m.id,m]));
 for(const m of thread.messages){const c=el('article',undefined,'guild-card');const time=el('p',new Date(m.at).toLocaleString(window.RFLocale?.language||'ru'),'hint');window.RFLocale?.bindFormat?.(time,'localTimestamp',[m.at]);c.append(m.own?local(el('strong'),'Вы'):el('strong',m.nickname),time);
 if(m.editedAt&&!m.deleted)c.append(local(el('small'),'изменено'));if(m.replyTo){const parent=index.get(m.replyTo);c.append(parent&&!parent.deleted?el('p','↪ '+parent.text.slice(0,120),'hint'):local(el('p',undefined,'hint'),'Сообщение недоступно'))}
 c.append(m.deleted?local(el('p'),'Сообщение удалено'):el('p',m.text));if(!m.deleted){if(thread.canSend)c.append((window.RFLocale?.trackText||((x)=>x))(freezeButton(button('Ответить',()=>{if(freeze)return;editing=null;reply=m.id;request=null;drawThread()}))));if(m.own&&thread.canSend)c.append((window.RFLocale?.trackText||((x)=>x))(freezeButton(button('Изменить',()=>{if(freeze)return;editing={id:m.id,revision:m.revision};reply=null;draft=m.text;request=null;drawThread()}))));if(m.own)c.append((window.RFLocale?.trackText||((x)=>x))(button('Удалить',async()=>{if(!(await window.RFDialog.ask(window.RFLocale?.translate('Удалить своё сообщение из переписки?')??'Удалить своё сообщение из переписки?')))return;await call('guildDmDelete',{...key(),messageId:m.id,expectedRevision:m.revision,requestId:requestId(),confirm:true})})))}threadRoot.append(c)}
 if(!thread.canSend&&!editing)return;const input=el('textarea');input.maxLength=1000;input.rows=4;(window.RFLocale?window.RFLocale.setAttr(input,"placeholder",'Напишите сообщение'):input.placeholder='Напишите сообщение');input.value=draft;input.oninput=()=>{draft=input.value;request=null};
 if(reply||editing){threadRoot.append((window.RFLocale?.trackText||((x)=>x))(el('p',editing?'Редактирование сообщения':'Ответ на сообщение','hint')),(window.RFLocale?.trackText||((x)=>x))(button('Отменить',()=>{editing=null;reply=null;draft='';request=null;drawThread()})))}
 threadRoot.append(input,(window.RFLocale?.trackText||((x)=>x))(freezeButton(button(editing?'Сохранить изменение':'Отправить',async()=>{if(window.RFFreeze?.blocked(flag))return;
 if(!draft.trim())return;if(!request)request=requestId();const payload={...key(),requestId:request,text:draft,confirm:true};
 if(editing)Object.assign(payload,{messageId:editing.id,expectedRevision:editing.revision});else payload.replyTo=reply;
 if(await call(editing?'guildDmEdit':'guildDmSend',payload)){draft='';reply=null;editing=null;request=null;drawThread()}
 }))))
}
document.addEventListener('rf-freeze-changed',()=>{if(modal.open)drawThread()});
const beforeAuth=showAuth;showAuth=function(...args){clear();return beforeAuth(...args)};
const beforeGuilds=renderGuilds;renderGuilds=function(...args){const r=beforeGuilds(...args);if(sync())load(true);return r};
const beforeDash=showDashboard;showDashboard=function(...args){const r=beforeDash(...args);sync();return r};
modal.addEventListener('close',()=>{thread=null;reply=null;editing=null;draft='';request=null;threadRoot.replaceChildren()});
setInterval(()=>{if(!document.hidden&&!$('dashboard').hidden&&!modal.open)load(true)},180000);setInterval(()=>{if(document.hidden||!modal.open||busy)return;if(thread&&!draft.trim()&&!editing&&!reply&&!thread.beforeId)load(false);else load(true)},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('dashboard').hidden)load(true)});sync();if(scope)load(true)
})();
