/* Guild-defined character attributes. Independent of built-in OCR, combat power and DKP. */
(function(){
'use strict';
let scope=null,view=null,seq=0,busy=false,loading=false,drafts=new Map(),sortKey='',sortDir=-1,lastLoad=0;
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId,role:m.role,uid:current.userId}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const status=(text,error=false)=>{for(const id of ['customStatsState','customStatsManagerState','customStatsReviewState','customStatsRankState'])message(text,error,id)};
const defs=()=>view?.definitions||[],active=()=>defs().filter(d=>d.status==='active').sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label,'ru'));
const custom=()=>active().filter(d=>!d.builtin),manager=()=>['leader','officer'].includes(scope?.role);
const metricLabel=d=>d.label+(d.unit?' ('+d.unit+')':'');
const trNode=(tag,raw,cls)=>(window.RFLocale?.trackText||((x)=>x))(el(tag,raw,cls));
const metricTypeLabels={decimal:'Десятичное число',integer:'Целое число',percent:'Процент (0–100)'};
function metricMetaInputs(d={},prefix=''){
 const unit=el('input'),type=el('select');unit.type='text';unit.maxLength=24;unit.value=d.unit||'';if(prefix)unit.id=prefix+'Unit';if(prefix)type.id=prefix+'ValueType';
 for(const [id,title] of Object.entries(metricTypeLabels)){const option=trNode('option',title);option.value=id;type.append(option)}
 type.value=Object.hasOwn(metricTypeLabels,d.valueType)?d.valueType:'decimal';
 const ul=trNode('label','Единица измерения (необязательно)'),tl=trNode('label','Тип значения');ul.append(unit);tl.append(type);
 let previous=type.value,manual=previous==='percent'?'':unit.value;const locked=d.metadataLocked===true;
 function syncType(){if(type.value==='percent'){if(previous!=='percent')manual=unit.value;unit.value='%'}else if(previous==='percent')unit.value=manual;previous=type.value;unit.disabled=locked||type.value==='percent';type.disabled=locked}
 type.onchange=syncType;syncType();
 return {unit,type,ul,tl,locked,read:()=>({unit:unit.value.trim(),valueType:type.value}),reset:()=>{manual='';previous='decimal';unit.value='';type.value='decimal';syncType()}}
}
const newMeta=metricMetaInputs({},'customStatNew'),newForm=$('customStatNewForm');newForm.classList.add('rf-stat-meta-fields');newForm.querySelector('button[type="submit"]').before(newMeta.ul,newMeta.tl);
const universalHelp=trNode('p','Для другой MMORPG скройте все шесть базовых RF-показателей, затем добавьте свои. Стандартная форма RF исчезнет; ручной ввод, OCR и проверка собственных показателей останутся доступны. Подтверждённая история сохраняется.','hint'),baseMode=el('p','','hint');baseMode.id='customStatBaseMode';newForm.before(universalHelp,baseMode);
function valueIsValid(d,n){return Number.isFinite(n)&&Math.abs(n)<=1e12&&(d?.valueType==='integer'?Number.isSafeInteger(n):d?.valueType==='percent'?n>=0&&n<=100:true)}

const val=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))?Number(n).toLocaleString('ru-RU',{maximumFractionDigits:20}):'—';
const date=t=>t?new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}):'—';
const button=(text,fn,clazz='compact')=>{const b=el('button',text,clazz);b.type='button';b.disabled=busy;b.onclick=fn;return b};
const stateLabels={pending:'Ожидает проверки',approved:'Подтверждено',rejected:'Отклонено',withdrawn:'Отозвано'};
function clear(){
 historyReset();
 seq++;scope=null;view=null;busy=false;loading=false;lastLoad=0;drafts.clear();sortKey='';sortDir=-1;
 for(const id of ['customStatsPanel','customStatsManager','customStatsReviews','customStatsRank'])$(id).hidden=true;
 for(const id of ['customStatsFields','customStatsPending','customStatsDefinitions','customStatsReviewRows','customStatsRankRows'])$(id).replaceChildren();
 $('customStatNewLabel').value='';$('customStatNewOrder').value='';newMeta.reset();baseMode.textContent='';status('');window.RFCharacterStatsResetMemberOptions?.();
}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}if(!n)return null;$('customStatsPanel').hidden=false;$('customStatsManager').hidden=n.role!=='leader';$('customStatsReviews').hidden=!manager();return n}
function safeView(x,n){return x&&x.guildId===n.gid&&x.role===n.role&&Array.isArray(x.definitions)&&x.own&&Array.isArray(x.members)&&Array.isArray(x.pending)}
function table(rows,label){
 const t=el('table',undefined,'custom-stats-table');t.setAttribute('aria-label',label);
 const head=el('thead'),tr=el('tr');for(const s of ['Показатель','Значение']){const th=el('th',s);th.setAttribute('scope','col');tr.append(th)}head.append(tr);t.append(head);
 const body=el('tbody');for(const [name,value] of rows){const row=el('tr'),th=el('th',name);th.setAttribute('scope','row');row.append(th,el('td',val(value)));body.append(row)}t.append(body);return t
}
window.RFCharacterStatRows=(base,label,uid)=>{
 if(!view||!same(scope,identity()))return null;
 const pending=label==='Характеристики последней заявки';
 const target=uid?view.members.find(m=>m.userId===uid):view.own;
 const shown=pending?defs().filter(d=>d.builtin).sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label,'ru')):active();return shown.map(d=>[metricLabel(d)+(pending&&d.status==='archived'?' · скрыта':''),d.builtin?base?.[d.id]:target?.values?.[d.id]])
};
window.RFCharacterProgressFields=fields=>{if(!view||!same(scope,identity()))return fields.map(([id,label])=>({id,label,builtin:true}));return active().map(d=>({id:d.id,label:d.label,builtin:d.builtin,...(d.builtin?{}:{unit:d.unit||'',valueType:d.valueType||'decimal'})}))};
window.RFCharacterStatBuiltinFields=fields=>{if(!view||!same(scope,identity()))return fields;return active().filter(d=>d.builtin&&fields.some(([id])=>id===d.id)).map(d=>[d.id,d.label])};
window.RFCharacterCustomMember=(id)=>{
 if(!same(scope,identity())||!custom().length)return null;
 const member=view?.members?.find(m=>m.userId===id);if(!member)return null;return table(custom().map(d=>[metricLabel(d),member.values?.[d.id]]),'Дополнительные характеристики')
};
function refreshOverview(){if(profileData&&same(scope,identity())){profileTable($('profileConfirmed'),profileData.profile,'Подтверждённые характеристики персонажа');const p=profileData.latest;if(p&&p.status!=='approved'){const grid=el('div',undefined,'profile-summary');profileTable(grid,p,'Характеристики последней заявки');const box=$('profilePendingValues');box.replaceChildren(el('p',stateLabels[p.status]||p.status,'guild-tag'),grid);if(p.evidence==='manual')box.append((window.RFLocale?.trackText||((x)=>x))(el('p','Ручной ввод · без скриншотов','hint')));if(p.status==='rejected')box.append((window.RFLocale?.trackText||((x)=>x))(el('p','Исправьте сведения и отправьте повторно, при необходимости со скриншотами.','hint')))}}}
function reviewBlock(r,own=false){
 const box=el('article',undefined,'guild-card custom-stat-review');box.dataset.reviewId=String(r.id);if(!own)box.append(memberLink(r.nickname,r.userId));
 box.append(el('p',(stateLabels[r.status]||r.status)+' · '+date(r.submittedAt),'hint'));
 const rows=(r.fields||custom()).map(d=>[metricLabel(d),r.values?.[d.id]]);box.append(table(rows,'Заявленные характеристики'));
 if(r.status==='pending'){if(own)box.append((window.RFLocale?.trackText||((x)=>x))(button('Отозвать заявку',async ()=>(await window.RFDialog.ask(window.RFDialog.t('Отозвать эту заявку?')))&&mutate('characterStatWithdraw',{reviewId:r.id}))));else if(manager()&&(scope.role==='leader'||r.userId!==scope.uid)){box.append((window.RFLocale?.trackText||((x)=>x))(button('Подтвердить',async ()=>(await window.RFDialog.ask(window.RFDialog.t('Подтвердить указанные характеристики?')))&&mutate('characterStatDecide',{reviewId:r.id,decision:'approve'}),'primary')),(window.RFLocale?.trackText||((x)=>x))(button('Отклонить',async ()=>(await window.RFDialog.ask(window.RFDialog.t('Отклонить заявку?')))&&mutate('characterStatDecide',{reviewId:r.id,decision:'reject'}))))}}
 return box
}
// Local crop OCR for guild-defined fields. Existing review API still accepts only numeric values.
const customOCRLabel=(window.RFLocale?.trackText||((x)=>x))(el('label','Распознать дополнительные характеристики по снимку')),customOCRFile=el('input');customOCRFile.type='file';customOCRFile.accept='image/png,image/jpeg,image/webp';customOCRFile.id='customStatsOCRFile';customOCRLabel.append(customOCRFile);
const customOCRHint=(window.RFLocale?.trackText||((x)=>x))(el('p','Выделите область каждого показателя. Скриншот обрабатывается локально; на проверку отправляются только проверенные числа.','hint'));
$('customStatsFields').before(customOCRLabel,customOCRHint);
customOCRFile.onchange=async()=>{
 const file=customOCRFile.files?.[0],n=identity();customOCRFile.value='';
 if(!file||busy||!same(scope,n)||view?.own?.latest?.status==='pending')return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024)return status('Выберите PNG, JPG или WebP до 20 МБ.',true);
 const fields=custom().map(d=>({key:d.id,label:metricLabel(d)}));if(!fields.length)return;
 try{
  const result=await window.RFOCR.chooseRegions(file,fields,{decimal:true,templateKey:JSON.stringify([n.uid,n.gid,'custom-stats'])});
  if(!result||busy||!same(scope,n)||!same(n,identity())||view?.own?.latest?.status==='pending')return;
  for(const input of $('customStatsFields').querySelectorAll('input[data-stat-id]'))if(Object.hasOwn(result.values,input.dataset.statId)&&!input.disabled){input.value=String(result.values[input.dataset.statId]);input.dispatchEvent(new Event('input',{bubbles:true}))}
  status('Проверьте значения перед отправкой на проверку.');
 }catch{if(same(scope,n))status('Распознавание недоступно. Введите значения вручную.',true)}
};
function drawOwn(){
 const list=$('customStatsFields'),pending=$('customStatsPending'),latest=view.own.latest;list.replaceChildren();pending.replaceChildren();
 $('customStatsForm').hidden=!custom().length||latest?.status==='pending';$('customStatsPanel').hidden=!custom().length&&!latest;
 if(latest&&latest.status!=='approved')pending.append(reviewBlock(latest,true));
 for(const d of custom()){
  const label=el('label',metricLabel(d)),input=el('input');input.type='number';input.step=d.valueType==='integer'?'1':'any';input.min=d.valueType==='percent'?'0':'-1000000000000';input.max=d.valueType==='percent'?'100':'1000000000000';
  input.setAttribute('aria-label',metricLabel(d));input.dataset.statId=d.id;input.value=drafts.has(d.id)?drafts.get(d.id):latest?.status==='rejected'&&Object.hasOwn(latest.values||{},d.id)?String(latest.values[d.id]):view.own.values?.[d.id]??'';
  input.disabled=busy;input.oninput=()=>drafts.set(d.id,input.value);label.append(input);list.append(label);
 }
 $('customStatsSubmit').disabled=busy;customOCRFile.disabled=busy||Boolean(window.RF_CONFIG?.demo);
}
function drawDefinitions(){
 const root=$('customStatsDefinitions');root.replaceChildren();if(scope.role!=='leader')return;
 for(const d of [...defs()].sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label,'ru'))){
  const row=el('form',undefined,'custom-stat-definition'),name=el('input'),order=el('input'),heading=el('div',undefined,'custom-stat-def-name');
  heading.append((window.RFLocale?.trackText||((x)=>x))(el('strong',d.builtin?'Базовая характеристика':'Своя характеристика')),(window.RFLocale?.trackText||((x)=>x))(el('span',d.status==='archived'?(d.builtin?'Скрыта':'Архив'):'Показывается','hint')));
  name.type='text';name.maxLength=60;name.required=true;name.value=d.label;name.setAttribute('aria-label','Название '+d.label);order.type='number';order.min='0';order.max='999';order.step='1';order.required=true;order.value=String(d.order);order.setAttribute('aria-label','Порядок '+d.label);
  const fields=el('div',undefined,'custom-stat-edit-fields'),l1=(window.RFLocale?.trackText||((x)=>x))(el('label','Название')),l2=(window.RFLocale?.trackText||((x)=>x))(el('label','Порядок'));l1.append(name);l2.append(order);fields.append(l1,l2);const meta=d.builtin?null:metricMetaInputs(d);if(meta){fields.classList.add('rf-stat-meta-fields');fields.append(meta.ul,meta.tl)}const save=(window.RFLocale?.trackText||((x)=>x))(el('button','Сохранить','compact'));save.type='submit';save.disabled=busy;row.onsubmit=e=>{e.preventDefault();if(!name.value.trim())return;mutate('characterStatSave',{id:d.id,expectedRevision:d.revision,label:name.value.trim(),order:Number(order.value),status:d.status,...(meta?meta.read():{})})};
  const toggle=(window.RFLocale?.trackText||((x)=>x))(button(d.status==='active'?(d.builtin?'Скрыть':'Архивировать'):'Показать',async ()=>{if((await window.RFDialog.ask(d.status==='active'?window.RFDialog.t('Скрыть характеристику? Её значения и история сохранятся.'):window.RFDialog.t('Вернуть характеристику в обзор?'))))mutate('characterStatSave',{id:d.id,expectedRevision:d.revision,label:d.label,order:d.order,status:d.status==='active'?'archived':'active'})}));
  row.append(heading,fields);if(meta?.locked)row.append(trNode('p','Тип и единица закреплены первой заявкой. Для других единиц или типа создайте новый показатель.','hint rf-stat-meta-lock'));row.append(save,toggle);root.append(row);
 }
}
function drawRank(){
 const ds=custom();$('customStatsRank').hidden=!ds.length;const root=$('customStatsRankRows');root.replaceChildren();if(!ds.length)return;
 if(!ds.some(d=>d.id===sortKey))sortKey=ds[0].id;
 const t=el('table',undefined,'custom-stats-ranking'),head=el('thead'),tr=el('tr');tr.append((window.RFLocale?.trackText||((x)=>x))(el('th','Игрок')));
 for(const d of ds){const th=el('th'),b=button(metricLabel(d)+(sortKey===d.id?(sortDir===-1?' ↓':' ↑'):''),()=>{sortDir=sortKey===d.id?-sortDir:-1;sortKey=d.id;drawRank()});th.setAttribute('scope','col');if(sortKey===d.id)th.setAttribute('aria-sort',sortDir===-1?'descending':'ascending');th.append(b);tr.append(th)}head.append(tr);t.append(head);
 const numeric=m=>m.values?.[sortKey],valid=m=>typeof numeric(m)==='number'&&Number.isFinite(numeric(m));const rows=[...view.members].sort((a,b)=>valid(a)!==valid(b)?valid(a)?-1:1:valid(a)?sortDir*(numeric(a)-numeric(b))||String(a.nickname).localeCompare(String(b.nickname),'ru'):String(a.nickname).localeCompare(String(b.nickname),'ru'));
 const body=el('tbody');for(const m of rows){const tr=el('tr'),name=el('th');name.setAttribute('scope','row');name.append(memberLink(m.nickname,m.userId));tr.append(name);for(const d of ds)tr.append(el('td',val(m.values?.[d.id])));body.append(tr)}t.append(body);root.append(t)
}
function render(x,n){
 if(!same(n,identity())||!safeView(x,n))return false;
 scope=n;view=x;lastLoad=Date.now();window.RFLocale?.setText?.(baseMode,active().some(d=>d.builtin)?'Базовые RF-показатели включены.':'Режим только собственных показателей: стандартная RF-форма скрыта.');$('customStatsHistory').hidden=!defs().some(d=>!d.builtin||d.status==='archived');applyBaseVisibility();$('customStatsManager').hidden=n.role!=='leader';$('customStatsReviews').hidden=!manager();drawOwn();drawDefinitions();drawRank();const root=$('customStatsReviewRows');root.replaceChildren();
 if(manager()){for(const r of x.pending)root.append(reviewBlock(r));if(!x.pending.length)root.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет заявок.','hint')))}refreshOverview();window.RFCharacterStatsRefreshMembers?.();window.RFWeeklyVisibleFieldsChanged?.();window.RFGuildProgressMetricsChanged?.();window.RFHeaderMetrics?.();renderRanking();return true
}
async function load(force=false){
 const n=sync();if(!n||busy||loading||(!force&&view&&(activeDashboardTab==='manage'||Date.now()-lastLoad<180000)))return;
 loading=true;const r=++seq;if(!view)status('Загрузка характеристик гильдии…');
 try{const x=await api('characterStatCatalog',{token:token(),guildId:n.gid});if(r===seq&&same(n,identity())){if(!render(x,n))throw Error('response');status('')}}
 catch(e){if(r===seq&&same(n,identity())){if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear();return}status('Не удалось загрузить характеристики. Обновите список.',true)}}
 finally{if(r===seq)loading=false}
}
const errors={STAT_INVALID:'Проверьте название, порядок, тип, единицу и значения.',STAT_META_LOCKED:'Тип и единица закреплены первой заявкой. Создайте новый показатель.',STAT_VALUE_TYPE:'Число не соответствует типу показателя (целое, десятичное или процент 0–100).',STAT_EXISTS:'Такая характеристика уже существует.',STAT_CHANGED:'Настройки изменились. Обновите список.',STAT_PENDING:'Уже есть заявка на проверку.',STAT_REVIEW_NOT_FOUND:'Заявка уже обработана.',SELF_REVIEW:'Свою заявку офицер передаёт другому проверяющему.',FORBIDDEN:'Недостаточно прав.',INVALID_CHARACTER_STAT:'Проверьте название, порядок и значения.',CHARACTER_STAT_PENDING:'Уже есть заявка на проверку.',NO_REVIEW:'Заявка уже обработана.',PREVIEW_READONLY:'Демонстрационный режим: изменения не сохраняются.'};
async function mutate(action,payload){
 const n=scope;if(busy||!same(n,identity()))return false;
 busy=true;loading=false;const r=++seq;status('Сохраняем…');try{
 const x=await api(action,{...payload,token:token(),guildId:n.gid});
 if(r!==seq||!same(n,identity()))return false;busy=false;
 if(action==='characterStatSubmit')drafts.clear();
 if(!render(x,n))throw Error('response');status('Сохранено.');return true
 }catch(e){if(r===seq&&same(n,identity()))status(errors[e.code]||'Не удалось сохранить. Обновите список и повторите.',true);return false}
 finally{if(r===seq)busy=false}
}
$('customStatNewForm').onsubmit=async e=>{e.preventDefault();if(scope?.role!=='leader'||!$('customStatNewLabel').value.trim())return;if(await mutate('characterStatSave',{label:$('customStatNewLabel').value.trim(),order:Number($('customStatNewOrder').value||0),status:'active',...newMeta.read()})){$('customStatNewLabel').value='';$('customStatNewOrder').value='';newMeta.reset()}};
$('customStatsForm').onsubmit=async e=>{e.preventDefault();if(!same(scope,identity())||view?.own?.latest?.status==='pending')return;const values={};for(const label of $('customStatsFields').children){const input=label.children[0],n=Number(input.value);if(input.value==='')continue;if(!valueIsValid(custom().find(d=>d.id===input.dataset.statId),n))return status('Число не соответствует типу показателя (целое, десятичное или процент 0–100).',true);values[input.dataset.statId]=n}if(!Object.keys(values).length)return status('Укажите хотя бы одну характеристику.',true);if((await window.RFDialog.ask(window.RFDialog.t('Отправить характеристики на проверку?'))))mutate('characterStatSubmit',{values})};
for(const id of ['customStatsRefresh','customStatsManagerRefresh','customStatsReviewRefresh','customStatsRankRefresh'])$(id).onclick=()=>load(true);
let historySeq=0,historyRows=[],historyShown=0;
function historyReset(){
 historySeq++;historyRows=[];historyShown=0;$('customStatsHistory').open=false;$('customStatsHistory').hidden=true;$('customStatsHistoryRows').replaceChildren();$('customStatsHistoryMore').hidden=true;$('customStatsHistoryLoad').disabled=false;$('customStatsHistoryFrom').value='';$('customStatsHistoryTo').value='';message('',false,'customStatsHistoryState');
}
function historyMore(){
 const root=$('customStatsHistoryRows'),end=Math.min(historyShown+50,historyRows.length);
 for(const entry of historyRows.slice(historyShown,end)){const box=el('section',undefined,'custom-stat-history-entry');box.append(el('strong',entry.prefix+date(entry.at)),table(entry.rows,'Подтверждённые значения'));root.append(box)}
 historyShown=end;$('customStatsHistoryMore').hidden=historyShown>=historyRows.length;
}
function historyInvalidate(){
 historySeq++;historyRows=[];historyShown=0;$('customStatsHistoryRows').replaceChildren();$('customStatsHistoryMore').hidden=true;$('customStatsHistoryLoad').disabled=false;message('',false,'customStatsHistoryState')
}
function historyData(x){
 if(!Array.isArray(x.definitions)||!Array.isArray(x.history))return false;
 const relevant=x.definitions.filter(d=>!d.builtin||d.status==='archived');
 const name=d=>metricLabel(d)+(d.status==='archived'?(d.builtin?' · скрыта':' · архив'):'');
 const rows=(point,changedOnly)=>relevant.filter(d=>Number.isFinite(point?.values?.[d.id])&&(!changedOnly||point.changedIds?.includes(d.id))).map(d=>[name(d),point.values[d.id]]);
 historyRows=[...x.history].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).map(p=>({at:p.at,rows:rows(p,true),prefix:'Подтверждено · '})).filter(p=>p.rows.length&&Number.isFinite(Date.parse(p.at)));
 const before=rows(x.baseline,false);if(before.length&&Number.isFinite(Date.parse(x.baseline.at)))historyRows.push({at:x.baseline.at,rows:before,prefix:'До выбранного периода · '});
 return true
}
$('customStatsHistoryForm').onsubmit=async e=>{
 e.preventDefault();const n=scope;if(!same(n,identity())||!view)return;
 const from=$('customStatsHistoryFrom').value,to=$('customStatsHistoryTo').value;
 historyInvalidate();if(from&&to&&from>to)return message('Дата начала позже даты окончания.',true,'customStatsHistoryState');
 const rev=++historySeq;$('customStatsHistoryLoad').disabled=true;message('Загрузка истории…',false,'customStatsHistoryState');
 try{const x=await api('characterStatHistory',{token:token(),guildId:n.gid,userId:n.uid,from,to});if(rev!==historySeq||!same(n,identity()))return;
  if(x.guildId!==n.gid||x.userId!==n.uid||!historyData(x))throw Error('response');
  historyMore();message(historyRows.length?'Записей: '+historyRows.length:'Нет подтверждённых значений за этот период.',false,'customStatsHistoryState')
 }catch(e){if(rev===historySeq&&same(n,identity()))message(e?.code==='INVALID_DATE'?'Проверьте даты.':'Не удалось загрузить историю.',true,'customStatsHistoryState')}
 finally{if(rev===historySeq)$('customStatsHistoryLoad').disabled=false}
};
$('customStatsHistoryFrom').onchange=historyInvalidate;$('customStatsHistoryTo').onchange=historyInvalidate;$('customStatsHistoryMore').onclick=historyMore;
window.RFCharacterStatBaseVisible=()=>!view||!same(scope,identity())||active().some(d=>d.builtin);
function applyBaseVisibility(){
 if(!window.RFCharacterStatBaseVisible()){ $('profileEditToggle').hidden=true;$('profileForm').hidden=true; }
 else if(profileData)$('profileEditToggle').hidden=profileData.latest?.status==='pending';
}

const needsStats=()=>['character','guild'].includes(activeDashboardTab)||activeDashboardTab==='manage'&&manageChoice==='settings';
const oldGuild=renderGuilds;renderGuilds=function(...a){const ret=oldGuild(...a);sync();if(needsStats())load();return ret};
const oldSwitch=switchDashboardTab;switchDashboardTab=function(...a){const ret=oldSwitch(...a);if(needsStats())load();return ret};
const oldManage=selectManagementSection;selectManagementSection=function(...a){const ret=oldManage(...a);if(needsStats())load();return ret};
const oldClear=clearHome;clearHome=function(...a){clear();return oldClear(...a)};
if(identity()){sync();if(needsStats())load()}
})();
