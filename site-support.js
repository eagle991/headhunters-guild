(function(){
'use strict';
const anchor=$('notifyBell');if(!anchor)return;
RF_READ_ACTIONS.add('siteSupportInbox');RF_READ_ACTIONS.add('siteSupportThread');
const words={
 title:['Поддержка сайта','Site support','Website-Support','Assistance du site'],
 help:['Личная переписка с администрацией сайта, не с главой гильдии. Не отправляйте пароли или коды.','Private conversation with site administration, not your guild leader. Do not send passwords or codes.','Privater Kontakt zur Website-Administration, nicht zur Gildenleitung. Keine Passwörter oder Codes senden.','Conversation privée avec l’administration du site, pas votre chef de guilde. N’envoyez ni mots de passe ni codes.'],
 close:['Закрыть','Close','Schließen','Fermer'], refresh:['Обновить','Refresh','Aktualisieren','Actualiser'],
 inbox:['Обращения игроков','Player enquiries','Spieleranfragen','Demandes des joueurs'], back:['К обращениям','Back to enquiries','Zu den Anfragen','Retour aux demandes'],
 empty:['Обращений пока нет.','No enquiries yet.','Noch keine Anfragen.','Aucune demande.'],
 message:['Сообщение (до 1000 символов)','Message (up to 1000 characters)','Nachricht (bis 1000 Zeichen)','Message (1000 caractères maximum)'],
 send:['Отправить','Send','Senden','Envoyer'], admin:['Администрация сайта','Site administration','Website-Administration','Administration du site'],
 you:['Вы','You','Du','Vous'], user:['Игрок','Player','Spieler','Joueur'], older:['Ранние сообщения','Older messages','Ältere Nachrichten','Messages précédents'],
 more:['Ещё обращения','More enquiries','Weitere Anfragen','Autres demandes'], read:['Отметить прочитанным','Mark as read','Als gelesen markieren','Marquer comme lu'],
 unread:['Непрочитано','Unread','Ungelesen','Non lus'], loading:['Загрузка…','Loading…','Laden…','Chargement…'],
 error:['Не удалось выполнить запрос. Повторите снова.','Request failed. Please try again.','Anfrage fehlgeschlagen. Bitte erneut versuchen.','Échec de la demande. Réessayez.'],
 rate:['Слишком много действий. Попробуйте позже.','Too many requests. Try later.','Zu viele Anfragen. Später erneut versuchen.','Trop de demandes. Réessayez plus tard.'],
 capacity:['Достигнут лимит хранения обращений.','Support storage limit reached.','Speicherlimit für Anfragen erreicht.','Limite de stockage atteinte.'],
 forbidden:['Нет доступа.','Access denied.','Zugriff verweigert.','Accès refusé.'],
};
const lang=()=>window.RFLocale?.language||document.documentElement.lang||'ru',tr=k=>words[k]?.[({ru:0,en:1,de:2,fr:3})[lang()]??0]||k;
const lab=(tag,key,cls)=>{const x=el(tag,tr(key),cls);x.dataset.supportLabel=key;return x},btn=(key,fn)=>{const x=lab('button',key,'compact');x.type='button';x.onclick=fn;return x};
const launcher=btn('title',open),panel=el('dialog',undefined,'guild-card rf-support-dialog'),head=el('div',undefined,'guild-title'),h=lab('h3','title'),help=lab('p','help','hint'),actions=el('div',undefined,'guild-actions'),status=el('p','','hint'),body=el('div',undefined,'rf-support-body');
launcher.id='rfSiteSupport';launcher.hidden=true;const strip=el('div',undefined,'rf-support-launcher-strip');strip.hidden=true;strip.append(launcher);$('dashboard').prepend(strip);panel.id='rfSiteSupportDialog';h.id='rfSiteSupportTitle';panel.setAttribute('aria-labelledby',h.id);status.setAttribute('role','status');
head.append(h,btn('close',()=>panel.close()));actions.append(btn('refresh',refresh));panel.append(head,help,actions,status,body);document.body.append(panel);
let ident=null,seq=0,busy=false,ticket=null,view=null,mode='thread',draft='',req=null,errorKey='';
const identity=()=>current?.userId&&current.role!=='guest'&&!$('dashboard').hidden&&token()?{who:current,uid:current.userId,token:token(),admin:current.role==='admin'}:null;
const same=(a,b)=>a&&b&&a.who===b.who&&a.uid===b.uid&&a.token===b.token&&a.admin===b.admin;
function clear(close=true){seq++;busy=false;ident=null;ticket=null;view=null;draft='';req=null;errorKey='';body.replaceChildren();status.textContent='';if(close&&panel.open)panel.close()}
function sync(){const n=identity();if(!same(n,ident)){if(n||ident)clear();ident=n}launcher.hidden=!n;strip.hidden=!n;return n}
function setStatus(key=''){errorKey=key;status.textContent=key?tr(key):''}
function locale(){for(const x of [launcher,...panel.querySelectorAll('[data-support-label]')])x.textContent=tr(x.dataset.supportLabel);if(errorKey)setStatus(errorKey)}
document.addEventListener('rf-language-changed',locale);new MutationObserver(locale).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
function date(ts){try{return new Date(ts).toLocaleString(lang(),{timeZone:'Europe/Moscow'})+' MSK'}catch{return ''}}
async function call(action,payload={},apply){
 const n=ident;if(!n||busy||!same(n,identity())||!panel.open)return false;busy=true;const mark=++seq;setStatus('loading');
 try{const x=await api(action,{token:n.token,...payload});if(mark!==seq||!same(n,identity())||!panel.open)return false;apply(x);setStatus();return true}
 catch(e){if(mark===seq&&same(n,identity())&&panel.open)setStatus(({RATE:'rate',SERVER_BUSY:'rate',FORBIDDEN:'forbidden',SUPPORT_CAPACITY:'capacity'})[e?.code]||'error');return false}
 finally{if(mark===seq)busy=false}
}
function open(){const n=sync();if(!n||panel.open)return;mode=n.admin?'inbox':'thread';ticket=null;view=null;panel.showModal();refresh()}
function refresh(){if(mode==='inbox')return inbox();return thread()}
function inbox(before){if(!ident?.admin)return false;return call('siteSupportInbox',before?{before}:{},x=>{mode='inbox';ticket=null;draft='';req=null;view=before&&view?{...x,tickets:[...view.tickets,...x.tickets]}:x;drawInbox()})}
function unreadLabel(count){const row=el('strong');row.append(lab('span','unread'),document.createTextNode(': '+String(count||0)));return row}
function drawInbox(){body.replaceChildren(lab('h4','inbox'));for(const t of view.tickets){const row=el('div',undefined,'rf-support-ticket'),b=el('button',t.nickname,'compact');b.type='button';b.onclick=()=>choose(t.ticketId);row.append(b,el('small',date(t.lastAt)),unreadLabel(t.unread));body.append(row)}if(!view.tickets.length)body.append(lab('p','empty','hint'));if(view.before)body.append(btn('more',()=>inbox(view.before)))}
function choose(id){if(busy)return;ticket=id;mode='thread';view=null;draft='';req=null;body.replaceChildren();return thread()}
function thread(before){const p={};if(ticket)p.ticketId=ticket;if(before)p.before=before;return call('siteSupportThread',p,x=>{if(x.thread)ticket=x.thread.ticketId;view=before&&view?{...x,messages:[...x.messages,...view.messages],markThrough:view.markThrough}:x;drawThread()})}
function drawThread(){body.replaceChildren();if(ident.admin){body.append(btn('back',()=>{if(busy)return;mode='inbox';view=null;inbox()}));if(view?.thread?.nickname)body.append(el('h4',view.thread.nickname))}
 if(view?.before)body.append(btn('older',()=>thread(view.before)));
 const list=el('div',undefined,'rf-support-messages');for(const m of view?.messages||[]){const own=ident.admin?m.side==='support':m.side==='requester',row=el('article',undefined,'rf-support-message'+(own?' own':'')),who=own?'you':m.side==='support'?'admin':'user';row.append(lab('strong',who),el('small',date(m.at)),el('p',m.text));list.append(row)}body.append(list);
 if(view?.unread&&view.markThrough&&ticket)body.append(unreadLabel(view.unread),btn('read',()=>call('siteSupportRead',{ticketId:ticket,through:view.markThrough},x=>{view.unread=x.unread;drawThread()})));
 if(!view||ident.admin&&!ticket)return;
 const label=lab('label','message'),field=el('textarea');field.id='rfSiteSupportText';label.htmlFor=field.id;field.rows=4;field.maxLength=1000;field.value=draft;field.oninput=()=>{draft=field.value;req=null};
 body.append(label,field,btn('send',async()=>{if(!draft.trim()||busy)return;req=req||crypto.randomUUID?.()||('support-'+Date.now()+'-'+Math.random().toString(36).slice(2));const p={text:draft,requestId:req,confirm:true};if(ticket)p.ticketId=ticket;field.readOnly=true;try{await call('siteSupportSend',p,x=>{draft='';req=null;view=x;ticket=x.thread.ticketId;drawThread()})}finally{field.readOnly=false}}))
}
panel.addEventListener('close',()=>{if(panel.open)return;clear(false);ident=identity()});
const oldAuth=showAuth;showAuth=function(...args){clear();launcher.hidden=strip.hidden=true;return oldAuth(...args)};
const oldDash=showDashboard;showDashboard=function(...args){const r=oldDash(...args);sync();return r};
sync();
})();
