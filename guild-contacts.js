(function(){
'use strict';
let scope=null,view=null,revision=0,busy=false,loading=false,dirty=false,editRevision=null,editRows=[],loadedAt=0,lastTry=null,wasVisible=false;
// Static addresses are cached per confirmed actor/guild/role. Revalidate only on a fresh visit after 15 min, or explicit refresh/save.
const CONTACT_TTL=15*60*1000,CONTACT_RETRY=60*1000;
const visible=()=>!document.hidden&&!$('dashboard').hidden&&(!$('contactsPanel').hidden||(!$('managePanel').hidden&&!$('manageSettingsPane').hidden));
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const labels={teamspeak:'TeamSpeak',discord:'Discord',website:'Сайт',custom:'Свой вариант'};
const customContactSuggestions=['Telegram','ВКонтакте','Mumble','Guilded','WhatsApp','Signal','Matrix','Element','MAX','Skype'];
const errors={INVALID_CONTACT:'Проверьте название, адрес и тип контакта. Discord — ссылка-приглашение HTTPS; TeamSpeak — адрес сервера и необязательный порт. Свой тип — название и HTTP/HTTPS-ссылка, адрес сервера или ник.',CONTACT_DUPLICATE:'Такой адрес уже указан.',CONTACT_CHANGED:'Контакты были изменены в другой вкладке. Обновите список перед сохранением.',FORBIDDEN:'Недостаточно прав.',NO_GUILD:'Нет доступа к гильдии.'};
function msg(s,err=false,where='guildContactsManageState'){message(s,err,where)}
function clear(){revision++;scope=null;view=null;busy=false;loading=false;dirty=false;editRevision=null;editRows=[];loadedAt=0;lastTry=null;wasVisible=false;$('guildContactsHome').hidden=true;$('guildContactsManage').hidden=true;$('guildContactsList').replaceChildren();$('guildContactsEditRows').replaceChildren();msg('');msg('',false,'guildContactsHomeState')}
function expose(){if(!scope||!same(scope,identity()))return;$('guildContactsHome').hidden=false;$('guildContactsManage').hidden=!(scope.role==='leader'&&(!view||view.canEdit));controls()}
function sync(){const n=identity();if(!same(n,scope)){if(n||scope)clear();scope=n}if(n)expose();return scope}
function safeUrl(x){try{const u=new URL(x.address);if(u.username||u.password||!(x.kind==='custom'?['http:','https:'].includes(u.protocol):u.protocol==='https:'))return null;if(x.kind==='discord'&&!/^https:\/\/(?:discord\.gg\/[A-Za-z0-9-]+|discord(?:app)?\.com\/invite\/[A-Za-z0-9-]+)\/?$/i.test(x.address))return null;return u.href}catch{return null}}
async function copy(input){try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(input.value);msg('Адрес скопирован.',false,'guildContactsHomeState')}catch{input.focus();input.select?.();msg('Адрес выделен. Скопируйте его вручную.',false,'guildContactsHomeState')}}
function renderHome(x){const list=$('guildContactsList');list.replaceChildren();for(const c of x.contacts||[]){const row=el('article',undefined,'guild-card'),actions=el('div',undefined,'guild-actions'),address=el('input');address.value=c.address;address.readOnly=true;address.setAttribute('aria-label','Адрес '+c.label);row.append(el('strong',c.label),el('p',c.kind==='custom'?c.typeName:labels[c.kind]||c.kind,'hint'),address);
 const b=(window.RFLocale?.trackText||((x)=>x))(el('button','Копировать адрес','compact'));b.type='button';b.onclick=()=>copy(address);actions.append(b);
 if(c.kind!=='teamspeak'){const url=safeUrl(c);if(url){const a=(window.RFLocale?.trackText||((x)=>x))(el('a',c.kind==='discord'?'Открыть Discord':c.kind==='custom'?'Открыть ссылку':'Открыть сайт','compact'));a.href=url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a)}}row.append(actions);list.append(row)}
 if(!(x.contacts||[]).length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Глава пока не добавил контакты.','hint')));
}
function controls(){$('guildContactsSave').disabled=busy||!dirty||!view?.canEdit;$('guildContactsAdd').disabled=busy||!view?.canEdit||editRows.length>=20;$('guildContactsRefresh').disabled=busy||loading;$('guildContactsManageRefresh').disabled=busy||loading;for(const row of editRows)for(const e of row.controls||[])e.disabled=busy}
function dirtyNow(){dirty=true;controls()}
function drawEditor(){const list=$('guildContactsEditRows');list.replaceChildren();let index=0;const bulkContacts=[];for(const row of editRows){
 const card=el('article',undefined,'guild-card guild-contact-edit'),kind=el('select'),label=el('input'),address=el('input'),remove=(window.RFLocale?.trackText||((x)=>x))(el('button','Удалить контакт','compact'));
 for(const [k,v] of Object.entries(labels)){if(k==='custom')continue;const o=el('option',v);o.value=k;kind.append(o)}
 const suggestions=[...new Set([...customContactSuggestions,...editRows.filter(x=>x.kind==='custom'&&x.typeName).map(x=>x.typeName)])];
 for(const type of suggestions){const o=el('option',type);o.value='custom:'+type;kind.append(o)}
 const own=(window.RFLocale?.trackText||((x)=>x))(el('option','Свой вариант'));own.value='custom';kind.append(own);
 kind.value=row.kind==='custom'&&suggestions.includes(row.typeName)?'custom:'+row.typeName:row.kind;
 const customName=el('input'),datalist=el('datalist');datalist.id='guildContactTypeHints-'+(++index);customName.setAttribute('list',datalist.id);
 for(const type of suggestions){const o=el('option',type);o.value=type;datalist.append(o)}
 customName.value=row.typeName||'';customName.maxLength=40;(window.RFLocale?window.RFLocale.setAttr(customName,"placeholder",'Например, Telegram или свой тип'):customName.placeholder='Например, Telegram или свой тип');(window.RFLocale?window.RFLocale.setAttr(customName,'aria-label','Своё название типа связи'):customName.setAttribute('aria-label','Своё название типа связи'));
 const customControl=()=>{customName.hidden=row.kind!=='custom';customName.required=row.kind==='custom';};customControl();
 label.value=row.label;label.maxLength=80;label.required=true;(window.RFLocale?window.RFLocale.setAttr(label,"placeholder",'Например, Основной сервер'):label.placeholder='Например, Основной сервер');address.value=row.address;address.maxLength=300;address.required=true;(window.RFLocale?window.RFLocale.setAttr(address,"placeholder",'Адрес или HTTPS-ссылка'):address.placeholder='Адрес или HTTPS-ссылка');
 (window.RFLocale?window.RFLocale.setAttr(kind,'aria-label','Тип контакта'):kind.setAttribute('aria-label','Тип контакта'));(window.RFLocale?window.RFLocale.setAttr(label,'aria-label','Название контакта'):label.setAttribute('aria-label','Название контакта'));(window.RFLocale?window.RFLocale.setAttr(address,'aria-label','Адрес контакта'):address.setAttribute('aria-label','Адрес контакта'));remove.type='button';
 kind.onchange=()=>{const v=kind.value;row.kind=v.startsWith('custom:')?'custom':v;if(v.startsWith('custom:')){row.typeName=v.slice(7);customName.value=row.typeName}customControl();dirtyNow()};customName.oninput=()=>{row.typeName=customName.value;kind.value='custom';dirtyNow()};label.oninput=()=>{row.label=label.value;dirtyNow()};address.oninput=()=>{row.address=address.value;dirtyNow()};remove.onclick=()=>{editRows=editRows.filter(x=>x!==row);dirty=true;drawEditor()};
 row.controls=[kind,label,address,customName,remove];card.append(kind,label,address,customName,datalist,remove);list.append(card);bulkContacts.push({node:card,name:row.label||'Контакт '+index,row})
 }rfBulkMount(list,'guild-contacts',bulkContacts,{allowed:()=>!busy&&same(scope,identity())&&!!view?.canEdit&&scope.role==='leader',warning:'Выбранные строки будут удалены из редактора. Изменения вступят в силу только после сохранения контактов.',batch:async entries=>{const selected=new Set(entries.map(e=>e.row));editRows=editRows.filter(r=>!selected.has(r));dirty=true;drawEditor();return entries.length},report:s=>msg(s+' Нажмите «Сохранить».')});controls()}
function render(x,reset=false){
 const n=scope;if(!n||!same(n,identity())||x.guildId!==n.gid)return false;
 const changed=!view||view.updatedAt!==x.updatedAt||view.canEdit!==x.canEdit||JSON.stringify(view.contacts||[])!==JSON.stringify(x.contacts||[]);
 view=x;loadedAt=Date.now();expose();if(changed)renderHome(x);
 if(x.canEdit&&n.role==='leader'&&(reset||(!dirty&&changed))){editRevision=x.updatedAt??null;editRows=(x.contacts||[]).map(r=>({...r}));dirty=false;drawEditor()}
 else if(!x.canEdit||n.role!=='leader'){editRevision=null;editRows=[];dirty=false;$('guildContactsEditRows').replaceChildren();controls()}
 return true;
}
async function load(force=false,reset=false){
 if(!identity())return;const n=sync();if(!n||busy||loading||(!force&&(!visible()||(view&&Date.now()-loadedAt<CONTACT_TTL)||(lastTry!==null&&Date.now()-lastTry<CONTACT_RETRY))))return;
 const rev=++revision;lastTry=Date.now();loading=true;controls();
 const text=view?'Обновляем контакты…':'Загрузка контактов…';msg(text,false,'guildContactsHomeState');if(!dirty||reset)msg(text);
 try{const x=await api('guildContactList',{token:token(),guildId:n.gid});if(rev===revision&&same(n,identity())){if(!render(x,reset))throw Error('CONTACT_SCOPE');msg('',false,'guildContactsHomeState');if(!dirty)msg('')}}
 catch(e){if(rev===revision&&same(n,identity())){if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear();scope=n;wasVisible=visible();lastTry=Date.now();return}const messageText=view?'Не удалось обновить. Показаны последние полученные контакты.':'Не удалось загрузить контакты. Нажмите обновить.';msg(messageText,true,'guildContactsHomeState');if(!dirty||reset)msg(messageText,true)}}
 finally{if(rev===revision){loading=false;if(!same(n,identity()))lastTry=null;controls()}}
}
$('guildContactsRefresh').onclick=()=>load(true);
$('guildContactsManageRefresh').onclick=async ()=>{if(dirty&&!(await window.RFDialog.ask(window.RFDialog.t('Сбросить несохранённые изменения и загрузить контакты?'))))return;load(true,true)};
$('guildContactsAdd').onclick=()=>{if(busy||!view?.canEdit||editRows.length>=20)return;editRows.push({kind:'teamspeak',label:'',address:''});dirty=true;drawEditor()};
$('guildContactsForm').onsubmit=async e=>{e.preventDefault();const n=scope;if(!n||!same(n,identity())||n.role!=='leader'||!view?.canEdit||busy||!dirty)return;
 const rows=editRows.map(r=>({id:r.id,kind:r.kind,label:r.label.trim(),address:r.address.trim(),...(r.kind==='custom'?{typeName:String(r.typeName||'').trim()}:{})}));if(!(await window.RFDialog.ask(window.RFDialog.t('Сохранить контакты гильдии? Их увидят только действующие участники.'))))return;
 if(!same(n,scope)||!same(n,identity())||busy||!dirty)return;const rev=++revision;busy=true;loading=false;controls();msg('',false,'guildContactsHomeState');msg('Сохраняем…');try{const x=await api('guildContactSave',{token:token(),guildId:n.gid,rows,expectedUpdatedAt:editRevision,confirm:true});if(rev===revision&&same(n,identity())){busy=false;render(x,true);msg('',false,'guildContactsHomeState');msg('Контакты сохранены.')}}catch(e){if(rev===revision&&same(n,identity()))msg(errors[e?.code]||'Не удалось сохранить контакты. Повторите попытку.',true)}finally{if(rev===revision){busy=false;controls()}}
};
const prevAuth=showAuth;showAuth=function(...a){clear();return prevAuth(...a)};
const prevLoad=loadGuilds;loadGuilds=async function(...a){const who=current;$('guildContactsHome').hidden=true;$('guildContactsManage').hidden=true;const r=await prevLoad(...a);if(who===current&&!identity())clear();return r};
function visit(){if(!visible()){wasVisible=false;return}if(!identity())return;const n=sync();if(!n||wasVisible)return;wasVisible=true;load(false)}
const prevRender=renderGuilds;renderGuilds=function(...a){const r=prevRender(...a);sync();visit();return r};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...a){const r=prevSwitch(...a);visit();return r};
const prevManage=selectManagementSection;selectManagementSection=function(...a){const r=prevManage(...a);visit();return r};
// No timer: unchanged contacts stay in memory while this confirmed scope is active.
document.addEventListener('visibilitychange',visit);
if(identity()){sync();visit()}else clear();
})();
