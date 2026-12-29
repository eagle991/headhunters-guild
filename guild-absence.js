(function(){
'use strict';
let view=null,key=null,revision=0,busy=false,loadedAt=0,loading=false,retryAt=0;
const errors={ABSENCE_DISABLED:'Предварительное отсутствие отключено руководством гильдии.',ABSENCE_PAST:'Прошедшее отсутствие нельзя отменить.',INVALID_DATE:'Выберите сегодняшний или будущий день и правильный диапазон.',NO_GUILD:'Нет доступа к гильдии.',FORBIDDEN:'Недостаточно полномочий.'};
function membership(){return current&&current.role!=='guest'&&guildData?.membership?.guildId&&guildData.membership.status!=='suspended'?guildData.membership:null}
const context=()=>{const m=membership();return m?current.userId+'|'+m.guildId+'|'+m.role:null};
const manager=m=>['leader','officer'].includes(m?.role);
function status(text,error=false){for(const id of ['guildAbsenceHomeMessage','guildAbsenceManageMessage']){const n=$(id);n.textContent=text;n.classList.toggle('error',error)}}
function clear(){revision++;view=null;key=null;busy=false;loadedAt=0;loading=false;retryAt=0;$('guildAbsenceHome').hidden=true;$('guildAbsenceManage').hidden=true;$('guildAbsenceDeclareForm').hidden=true;$('guildAbsenceOwn').replaceChildren();$('guildAbsenceNotices').replaceChildren();$('guildAbsenceFrom').value='';$('guildAbsenceTo').value='';status('')}
function controls(){const disabled=busy||loading||!view;$('guildAbsenceRefresh').disabled=busy||loading;$('guildAbsenceManageRefresh').disabled=busy||loading;$('guildAbsenceDeclareButton').disabled=disabled||view?.enabled!==true;$('guildAbsenceSettingsButton').disabled=disabled||!manager(membership())||$('guildAbsenceEnabled').checked===view?.enabled;$('guildAbsenceEnabled').disabled=disabled||!manager(membership())}
const format=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('.'):'—';
const interval=x=>format(x.from)+(x.from===x.to?'':' — '+format(x.to))+' МСК';
function render(x){
 view=x;loadedAt=Date.now();const member=membership();if(!member)return;
 $('guildAbsenceHome').hidden=false;$('guildAbsenceManage').hidden=!manager(member);
 (window.RFLocale?window.RFLocale.setText($('guildAbsenceMode'),x.enabled?'Разрешено. Объявленные заранее пропуски не снижают посещаемость, если настройка включена в момент рейда.':'Глава или офицеры пока отключили эту возможность.'):$('guildAbsenceMode').textContent=x.enabled?'Разрешено. Объявленные заранее пропуски не снижают посещаемость, если настройка включена в момент рейда.':'Глава или офицеры пока отключили эту возможность.');
 (window.RFLocale?window.RFLocale.setText($('guildAbsenceManageMode'),x.enabled?'Функция включена.':'Функция отключена.'):$('guildAbsenceManageMode').textContent=x.enabled?'Функция включена.':'Функция отключена.');
 $('guildAbsenceDeclareForm').hidden=!x.enabled;$('guildAbsenceEnabled').checked=x.enabled===true;
 $('guildAbsenceFrom').min=x.today;
 if(!$('guildAbsenceFrom').value||$('guildAbsenceFrom').value<x.today)$('guildAbsenceFrom').value=x.today;
 $('guildAbsenceTo').min=$('guildAbsenceFrom').value||x.today;
 if($('guildAbsenceTo').value&&$('guildAbsenceTo').value<x.today)$('guildAbsenceTo').value='';
 const own=$('guildAbsenceOwn'),list=$('guildAbsenceNotices');own.replaceChildren();list.replaceChildren();
 for(const a of x.own||[]){const c=el('article',undefined,'guild-card'),label=a.cancelledAt?'Отменено':a.to<x.today?'Завершено':x.enabled?'Объявлено':'Объявлено · учёт будущих пропусков отключён';
  c.append(el('strong',interval(a)),el('p',label,'hint'));if(a.canCancel){const b=(window.RFLocale?.trackText||((x)=>x))(el('button','Отменить будущую часть','compact'));b.type='button';b.disabled=busy;b.onclick=async ()=>{if(!(await window.RFDialog.ask(window.RFDialog.t('Отменить оставшееся отсутствие? Уже прошедшие рейды не изменятся.'))))return;mutate('guildAbsenceCancel',{id:a.id},'Будущая часть отсутствия отменена.')};c.append(b)}own.append(c)}
 if(!(x.own||[]).length)own.append((window.RFLocale?.trackText||((x)=>x))(el('p','Вы ещё не предупреждали об отсутствии.','hint')));
 if(manager(member)){for(const a of x.notices||[]){const c=el('article',undefined,'guild-card');c.append(typeof memberLink==='function'?memberLink(a.nickname,a.userId):el('strong',a.nickname),el('p',interval(a),'muted'));list.append(c)}if(!(x.notices||[]).length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Предстоящих отсутствий нет.','hint')))}
 controls();
}
async function load(force=false){
 const m=membership(),k=context();if(!m){clear();return}
 if(key!==k){clear();key=k}
 $('guildAbsenceHome').hidden=false;$('guildAbsenceManage').hidden=!manager(m);
 if(busy||loading||document.hidden||Date.now()<retryAt||(!force&&view&&Date.now()-loadedAt<180000))return;
 if(!force&&$('raidsPanel').hidden&&($('managePanel').hidden||$('manageRaidsPane').hidden))return;
 const who=current,rev=++revision;loading=true;controls();if(!view)status('Загрузка…');
 try{const x=await api('guildAbsenceList',{token:token(),guildId:m.guildId});if(who===current&&k===context()&&rev===revision){render(x);retryAt=0;status('')}}catch(e){if(who===current&&k===context()&&rev===revision){if(['NO_GUILD','FORBIDDEN','EXPIRED'].includes(e?.code)){clear();return}retryAt=Date.now()+45000;status(e?.code==='SERVER_BUSY'?'Сервер занят. Повторите обновление через минуту.':errors[e?.code]||'Не удалось загрузить уведомления. Обновите список.',true)}}finally{if(who===current&&k===context()&&rev===revision){loading=false;controls()}}
}
async function mutate(action,payload,success){
 const m=membership(),k=context();if(busy||loading||!m||!view||k!==key)return;
 const who=current,rev=++revision;busy=true;controls();status('Сохраняем…');
 try{const x=await api(action,{...payload,token:token(),guildId:m.guildId});if(who!==current||k!==context()||rev!==revision)return;busy=false;render(x);status(success);if(action==='guildAbsenceDeclare')$('guildAbsenceTo').value=''}catch(e){if(who===current&&k===context()&&rev===revision){busy=false;status(errors[e?.code]||'Не удалось сохранить уведомление. Обновите список.',true);controls()}}finally{if(who===current&&k===context()&&rev===revision){busy=false;controls()}}
}
$('guildAbsenceRefresh').onclick=()=>load(true);$('guildAbsenceManageRefresh').onclick=()=>load(true);
$('guildAbsenceEnabled').onchange=controls;
$('guildAbsenceFrom').onchange=()=>{$('guildAbsenceTo').min=$('guildAbsenceFrom').value||view?.today||'';if($('guildAbsenceTo').value&&$('guildAbsenceTo').value<$('guildAbsenceFrom').value)$('guildAbsenceTo').value=''};
$('guildAbsenceDeclareForm').onsubmit=e=>{e.preventDefault();if(!view?.enabled)return;const from=$('guildAbsenceFrom').value,to=$('guildAbsenceTo').value||from;if(!from||from<view.today||to<from){status(errors.INVALID_DATE,true);return}mutate('guildAbsenceDeclare',{from,to},'Гильдия предупреждена.')};
$('guildAbsenceSettingsForm').onsubmit=e=>{e.preventDefault();if(!manager(membership())||!view)return;mutate('guildAbsenceSettingsSave',{enabled:$('guildAbsenceEnabled').checked===true},'Настройка сохранена.')};
const oldAuth=showAuth;showAuth=function(...a){clear();return oldAuth(...a)};
const oldLoad=loadGuilds;loadGuilds=async function(...a){const who=current;$('guildAbsenceHome').hidden=true;$('guildAbsenceManage').hidden=true;const out=await oldLoad(...a);if(who===current&&!membership())clear();return out};
const oldRender=renderGuilds;renderGuilds=function(...a){const out=oldRender(...a),k=context();if(k!==key){clear();if(k){key=k;load(false)}}else if(k)load(false);return out};
const oldSwitch=switchDashboardTab;switchDashboardTab=function(...a){const out=oldSwitch(...a);if((a[0]==='raids'||a[0]==='manage')&&membership())load(false);return out};
window.RFAbsenceTabChanged=()=>load(false);
if(membership())load(false);else clear();
})();
