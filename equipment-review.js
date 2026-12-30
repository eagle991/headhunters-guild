(function(){
'use strict';
const ui=n=>(window.RFLocale?.trackText||((x)=>x))(n), tr=s=>window.RFDialog?.t?.(s)||s;
const ownRoot=el('details',undefined,'guild-card'),managerRoot=el('section',undefined,'guild-card');
ownRoot.id='equipmentOwnReviews';managerRoot.id='equipmentReviewQueue';
ownRoot.hidden=managerRoot.hidden=true;
const ownRows=el('div'),managerRows=el('div'),managerStatus=el('p',undefined,'message'),ownStatus=el('p',undefined,'message');
managerStatus.setAttribute('role','status');ownStatus.setAttribute('role','status');
const managerHead=el('div',undefined,'guild-title'),managerRefresh=ui(el('button','Обновить','compact'));managerRefresh.type='button';
managerHead.append(ui(el('h4','Заявки на экипировку')),managerRefresh);
managerRoot.append(managerHead,ui(el('p','Подтверждённая экипировка не меняется до решения главы гильдии.','hint')),managerRows,managerStatus);
const ownTitle=el('summary');ownTitle.append(ui(el('strong','Изменения экипировки')),el('span',' (0)','hint'));ownRoot.append(ownTitle,ui(el('p','Изменения отправляются на проверку. Плитки показывают подтверждённую экипировку.','hint')),ownRows,ownStatus);
$('ownEquipmentPanel')?.append(ownRoot);$('managePeoplePane')?.append(managerRoot);
const identity=()=>{const member=myGuild();return current&&member?.guildId===catalogGuildId&&member.role===catalogGuildRole&&member.status!=='suspended'?{who:current,gid:catalogGuildId,role:catalogGuildRole}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const set=(n,t,error=false)=>{window.RFLocale?window.RFLocale.setText(n,t):n.textContent=t;n.classList.toggle('error',error)};
let busy=null,seq=0;
const find=(data,key)=>data?.equipmentReview?.own?.find(q=>q.slot===key);
window.RFEquipmentReviewFind=find;
window.RFEquipmentReviewRequestKey=()=>globalThis.crypto?.randomUUID?.()||'equip-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
window.RFEquipmentReviewApplyPending=(key,select,upgrade,data)=>{
 const q=find(data,key);if(q?.status!=='pending'||q.stale)return;
 const v=q.desired.status==='equipped'?q.desired.itemId:q.desired.status;
 if(![...select.options].some(o=>o.value===v))return;select.value=v;upgrade.value=q.desired.upgrade??'';upgrade.disabled=q.desired.status!=='equipped';
};
const stateLabel=q=>q?.status==='pending'?(q.stale?'Заявка требует обновления':'Ожидает подтверждения'):q?.status==='approved'?'Подтверждено':q?.status==='rejected'?'Отклонено':q?.status==='cancelled'?'Заявка отменена':'Изменения отправляются на проверку.';
window.RFEquipmentReviewPaint=(u,key,d,done)=>{
 if(!catalogData?.equipmentReview)return false;
 const q=find(catalogData,key),s=d?.state;
 const text=s==='invalid'?'Введите заточку от 0 до 999 целым числом.':s==='error'?'Не сохранено. Повторите попытку.':s==='saving'?'Отправляем на проверку…':s?'Ожидает отправки…':stateLabel(q);
 set(u.status,text,['error','invalid'].includes(s));u.retry.hidden=s!=='error';return true
};
function itemText(p){if(!p||p.status==='unknown')return ui(el('span','Не указано'));if(p.status==='empty')return ui(el('span','Пустой слот'));return el('span',[p.itemName||p.itemId,p.itemTier,p.upgrade!=null?'+'+p.upgrade:null].filter(Boolean).join(' · '))}
function pair(label,pick){const n=el('p',undefined,'hint');n.append(ui(el('strong',label)),document.createTextNode(' '),itemText(pick));return n}
function dateText(value){const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':''}
function row(q,manager){
 const c=el('article',undefined,'guild-card');c.dataset.reviewId=q.id;
 const title=el('div',undefined,'guild-title');title.append(el('strong',q.slotLabel||q.slot),ui(el('span',stateLabel(q),'hint')));c.append(title);
 if(manager)c.append(typeof memberLink==='function'?memberLink(q.nickname,q.userId):el('span',q.nickname));
 c.append(pair('Подтверждённый выбор:',q.before),pair('Запрошенный выбор:',q.desired),el('small',dateText(q.createdAt),'muted'));
 if(q.reason){const reason=el('p',undefined,'hint');reason.append(ui(el('strong','Причина:')),document.createTextNode(' '+q.reason));c.append(reason)}
 if(q.status==='pending'){
  const actions=el('div',undefined,'guild-actions');
  const button=(label,fn)=>{const b=ui(el('button',label,'compact'));b.type='button';b.disabled=!!busy;b.onclick=fn;actions.append(b);return b};
  if(manager){button('Подтвердить',()=>decide(q,'approve')).disabled=!!busy||q.stale;button('Отклонить',()=>decide(q,'reject'))}
  else button('Отменить заявку',()=>decide(q,'cancel'));
  c.append(actions)
 }
 return c
}
function draw(data){
 const n=identity(),v=data?.equipmentReview;
 if(!n||!v||data.guildId!==n.gid||data.role!==n.role){clear();return}
 ownRoot.hidden=false;ownRows.replaceChildren();
 const own=(v.own||[]).slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));ownTitle.lastChild.textContent=' ('+own.filter(q=>q.status==='pending').length+')';
 for(const q of own)ownRows.append(row(q,false));if(!own.length)ownRows.append(ui(el('p','Заявок на экипировку пока нет.','hint')));
 managerRoot.hidden=n.role!=='leader';managerRows.replaceChildren();
 if(n.role==='leader'){
  for(const q of v.queue||[])managerRows.append(row(q,true));
  if(!v.queue?.length)managerRows.append(ui(el('p','Заявок на экипировку пока нет.','hint')));
 }
 managerRefresh.disabled=!!busy;
}
function clear(){seq++;busy=null;ownRoot.hidden=managerRoot.hidden=true;ownRows.replaceChildren();managerRows.replaceChildren();set(ownStatus,'');set(managerStatus,'')}
async function decide(q,decision){
 const n=identity(),manager=decision!=='cancel';if(!n||busy||manager&&n.role!=='leader')return;
 let reason='';
 if(decision==='reject'){const input=await window.RFDialog.input(tr('Причина отклонения (2–500 символов):'));if(typeof input!=='string')return;reason=input.trim();if(reason.length<2||reason.length>500){set(managerStatus,'Введите причину от 2 до 500 символов.',true);return}}
 else if(!await window.RFDialog.ask(tr(decision==='cancel'?'Отменить заявку на экипировку?':'Подтвердить изменение экипировки?')))return;
 if(!same(n,identity())||busy)return;
 const mark=++seq;busy={n,mark};draw(catalogData);const target=manager?managerStatus:ownStatus;set(target,'Сохраняем…');
 const outcome={};let ok=false;
 try{ok=await catalogMutate(decision==='cancel'?'guildEquipmentReviewCancel':'guildEquipmentReviewDecide',{reviewId:q.id,...(manager?{decision,reason}:{}),confirm:true},'Решение сохранено.',null,outcome)}catch(_){}
 if(!same(n,identity())||mark!==seq)return;
 busy=null;draw(catalogData);set(target,ok?'Решение сохранено.':outcome.code==='EQUIPMENT_REVIEW_STALE'?'Заявка устарела. Обновите список.':'Не удалось сохранить решение. Повторите попытку.',!ok);
 if(!ok&&outcome.code==='EQUIPMENT_REVIEW_STALE'){catalogDirty=true;loadCatalog(false)}
}
async function refresh(force=false){const n=identity();if(!n||n.role!=='leader')return;set(managerStatus,'Загрузка…');const ok=await loadCatalog(force);if(!same(n,identity()))return;draw(catalogData);set(managerStatus,ok?'':'Не удалось загрузить заявки.',!ok)}
managerRefresh.onclick=()=>refresh(true);
const priorRender=renderCatalog;renderCatalog=function(data){const result=priorRender(data);draw(data);return result};
const priorClear=catalogClear;catalogClear=function(...args){clear();return priorClear(...args)};
const priorRole=setManagementRole;setManagementRole=function(role){const result=priorRole(role);if(role!=='leader'){managerRoot.hidden=true;managerRows.replaceChildren();set(managerStatus,'')}return result};
const priorSection=selectManagementSection;selectManagementSection=function(key,load=true){const result=priorSection(key,load);if(key==='people'&&load&&managementRole==='leader'&&!$('managePanel').hidden)refresh(false);return result};
window.RFEquipmentReviewOpen=async ref=>{if(managementRole!=='leader')return;switchDashboardTab('manage');selectManagementSection('people',false);await refresh(true);const target=Array.from(managerRows.children).find(n=>n.dataset.reviewId===String(ref))||managerRoot;target.scrollIntoView?.({behavior:'smooth',block:'center'})};
window.RFEquipmentReviewExternalChanged=()=>{if(!identity())return;catalogDirty=true;const visible=activeDashboardTab==='character'||activeDashboardTab==='manage'&&manageChoice==='people'&&managementRole==='leader';if(visible&&!catalogBusy)loadCatalog(false)};
catalogMessages.EQUIPMENT_REVIEW_STALE='Заявка устарела. Обновите список.';
if(catalogData)draw(catalogData);
})();
