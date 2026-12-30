(function(){
'use strict';
const rfResidualParts=(node,parts,attr=null)=>{if(window.RFLocale?.bindFormat)return window.RFLocale.bindFormat(node,'uiParts',parts,attr);const value=parts.map(x=>String(x[1]??'')).join('');if(attr)node.setAttribute(attr,value);else node.textContent=value;return node};
let scope=null,view=null,revision=0,loading=false,busy=false,lastPoll=0,draft=null;
const panelIds=['directAwardOwn','directAwardManage','directAwardHistory'];
const stateIds=['directAwardOwnState','directAwardManageState','directAwardHistoryState'];
const listIds=['directAwardOwnList','directAwardHistoryList','directAwardPending'];
const refreshIds=['directAwardOwnRefresh','directAwardManageRefresh','directAwardHistoryRefresh'];
const knownErrors={LOOT_MODE_FREE:'Гильдия распределяет новую добычу без DKP. Обновите данные гильдии.',FORBIDDEN:'Недостаточно полномочий.',NO_GUILD:'Нет доступа к гильдии.',INVALID_CATALOG:'Предмет больше не доступен в каталоге.',INVALID_RECIPIENT:'Игрок больше не активный участник гильдии.',INVALID_DIRECT_AWARD:'Проверьте сумму, предмет и получателя.',INSUFFICIENT_DKP:'Недостаточно свободных DKP с учётом аукционных резервов.',SAME_ITEM_PENDING:'У получателя есть незавершённая ставка на этот предмет. Дождитесь окончания выдачи или снимите галочку учёта коэффициента.',DIRECT_SETTLEMENT_PENDING:'Сохранение началось, но сумма пока недоступна. Повторите сохранение после проверки баланса.',DIRECT_REQUEST_CONFLICT:'Номер запроса уже связан с другой выдачей. Обновите список.',DIRECT_SETTLEMENT_CONFLICT:'Обнаружено расхождение в записи DKP. Не выдавайте предмет повторно.',PREVIEW_READONLY:'Это демонстрация. Реальные выдачи отключены.'};
const clearDraftErrors=new Set(['LOOT_MODE_FREE','INVALID_CATALOG','INVALID_RECIPIENT','INVALID_DIRECT_AWARD','INSUFFICIENT_DKP','SAME_ITEM_PENDING','PREVIEW_READONLY']);
const money=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP':'—';
const date=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'—'};
const manager=r=>r==='leader'||r==='officer';
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,uid:current.userId,gid:m.guildId,role:m.role}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const storageKey=n=>'rfnext.directAwardDraft.'+n.uid+'.'+n.gid;
function saveDraft(x){draft=x;if(scope){if(x)putStorage(localStorage,storageKey(scope),JSON.stringify(x));else delStorage(localStorage,storageKey(scope))}}
function readDraft(n){if(!manager(n.role))return null;try{const d=JSON.parse(getStorage(localStorage,storageKey(n))||'null');return d&&typeof d.userId==='string'&&typeof d.itemId==='string'&&typeof d.cost==='number'&&Number.isFinite(d.cost)&&d.cost>=0&&typeof d.countForMultiplier==='boolean'&&typeof d.requestId==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(d.requestId)?d:null}catch{return null}}
const member=()=>view?.members?.find(x=>x.userId===$('directAwardMember').value),item=()=>view?.items?.find(x=>x.id===$('directAwardItem').value);
const itemName=i=>rfItemFull(i,view?.items?.length?view.items:undefined);
function status(text,error=false,all=false){for(const id of all?stateIds:['directAwardManageState']){const n=$(id);n.textContent=text;n.classList.toggle('error',error)}}
function clear(){
 revision++;scope=null;view=null;loading=false;busy=false;lastPoll=0;draft=null;
 for(const id of panelIds)$(id).hidden=true;for(const id of listIds)$(id).replaceChildren();
 $('directAwardPendingSection').hidden=true;$('directAwardMember').replaceChildren();$('directAwardCategory').replaceChildren();$('directAwardItem').replaceChildren();$('directAwardHistoryCategory').replaceChildren();$('directAwardHistoryItem').replaceChildren();$('directAwardCost').value='0';$('directAwardCount').checked=false;$('directAwardSource').value='';$('directAwardSearch').value='';$('directAwardItemDetails').replaceChildren();$('directAwardSuggestion').textContent='';$('directAwardBalance').textContent='';status('',false,true);
}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n;if(n){draft=readDraft(n);for(const id of panelIds)$(id).hidden=id==='directAwardManage'&&!manager(n.role)}}return scope}
function validCost(){const raw=$('directAwardCost').value,n=raw===''?NaN:Number(raw);return Number.isFinite(n)&&n>=0&&n<=100000000&&Math.abs(n*100-Math.round(n*100))<1e-6?n:null}
function controls(){
 if(window.RFLootMode?.free()&&!draft&&!busy)$('directAwardCost').value='0';
 const m=member(),i=item(),cost=validCost(),locked=busy||!!draft;
 for(const id of ['directAwardMember','directAwardCategory','directAwardItem','directAwardCost','directAwardCount'])$(id).disabled=locked||!view||!manager(scope?.role)||(id==='directAwardItem'&&!$('directAwardCategory').value)||(id==='directAwardCategory'&&!view?.items?.length);
 $('directAwardCost').readOnly=!!window.RFLootMode?.free()&&!draft;for(const id of refreshIds)$(id).disabled=busy||loading;
 $('directAwardSubmit').disabled=busy||!view||!manager(scope?.role)||(!draft&&(!m||!i||cost===null||(cost>0&&cost>m.available)));
 (window.RFLocale?window.RFLocale.setText($('directAwardSubmit'),draft?'Повторить запрос без новой выдачи':'Подтвердить выдачу'):$('directAwardSubmit').textContent=draft?'Повторить запрос без новой выдачи':'Подтвердить выдачу');
 const box=$('directAwardItemDetails');box.replaceChildren();rfBindEntityPreview($('directAwardItem'),id=>view?.items?.find(x=>String(x.id)===id));
 const s=i?.suggestion;
 $('directAwardSuggestion').textContent=s?.samples?'Ориентир по '+s.samples+' завершённым аукционам этого предмета: медианная выигравшая ставка '+money(s.median)+' · диапазон '+money(s.min)+'—'+money(s.max)+(s.medianPaid!=null?' · медианная фактическая оплата '+money(s.medianPaid):'')+'. Стоимость вручную не меняется.':'Для этого предмета пока нет истории завершённых аукционов.';
 $('directAwardBalance').textContent=m?'Баланс '+money(m.balance)+' · резерв '+money(m.reserved)+' · доступно '+money(m.available)+(cost!==null?' · после оплаты '+money(m.available-cost):''):'Выберите получателя.';
}
function drawRow(x,own=false){
 const row=el('article',undefined,'guild-card direct-award-row'),body=el('div',undefined,'direct-award-row-main'),i=x.item||{};
 row.append(rfEntityIcon(i));body.append(rfItemLabelNode('strong',itemName(i),i));
 if(!own)body.append(typeof memberLink==='function'?memberLink(x.nickname||'Игрок',x.userId):el('p',x.nickname||'Игрок'));
 body.append(el('p',(x.source==='auction'?'Аукцион':x.source==='dice'?'Кубик':'Ручная выдача')+' · '+date(x.completedAt??x.confirmedAt)+' · '+(Number(x.cost)===0?'Бесплатно':money(x.cost)),'muted'));
 if(x.source==='direct'){body.append(rfResidualParts(el('p',undefined,'hint'),[['ui',"Коэффициент повторных покупок: "],['ui',x.countForMultiplier?'учитывается':'не учитывается']]));if(x.actorName)body.append(rfResidualParts(el('p',undefined,'hint'),[['ui',"Выдал(а): "],['raw',x.actorName]]))}
 else if(x.source==='dice'){if(x.rollValue!=null)body.append(rfResidualParts(el('p',undefined,'hint'),[['ui',"Бросок: "],['raw',x.rollValue],...(x.round?[['ui'," · тур "],['raw',x.round]]:[])]));if(x.participantExcluded)body.append(el('p','Получатель отмечен в корректировке истории; фактическая выдача сохранена'+(x.exclusionReason?': '+x.exclusionReason:'.'),'hint'))}
 else if(x.amount!=null)body.append(el('p','Ставка '+money(x.amount)+' · коэффициент ×'+String(x.multiplier??1),'hint'));
 const owners=window.RFItemOwnersButton?.(i);if(owners)body.append(owners);row.append(body);return row;
}
function drawHistory(){
 const n=scope;if(!n||!view)return;
 const all=view.history||[],mine=all.filter(x=>x.source==='direct'&&x.userId===n.uid);
 for(const id of ['directAwardOwnList']){const list=$(id);list.replaceChildren();for(const x of mine)list.append(drawRow(x,true));if(!mine.length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Ручных выдач пока нет.','hint')))}
 const type=$('directAwardSource').value,q=$('directAwardSearch').value.trim().toLowerCase(),match=rfRollHistoryFilter('directAwardHistoryCategory','directAwardHistoryItem',all.map(x=>x.item),itemName,drawHistory),rows=all.filter(x=>match(x.item)&&(!type||x.source===type)&&(!q||[x.nickname,x.item?.name,itemName(x.item),x.item?.categoryPath].some(v=>String(v||'').toLowerCase().includes(q))));
 const history=$('directAwardHistoryList');history.replaceChildren();for(const x of rows)history.append(drawRow(x));if(!rows.length)history.append((window.RFLocale?.trackText||((x)=>x))(el('p','Выдач по выбранному фильтру нет.','hint')));
}
function fill(id,items,field,label,selected){const s=$(id);s.replaceChildren();const blank=(window.RFLocale?.trackText||((x)=>x))(el('option','Выберите'));blank.value='';s.append(blank);for(const x of items){const o=el('option',label(x));o.value=x[field];s.append(o)}if(items.some(x=>x[field]===selected))s.value=selected;else s.value=''}
function render(x){
 const n=scope;if(!n||x.guildId!==n.gid)return;view=x;lastPoll=Date.now();
 for(const id of panelIds)$(id).hidden=id==='directAwardManage'&&!(manager(n.role)&&manager(x.role));drawHistory();
 if(!manager(n.role)||!manager(x.role))return;
 if(draft&&(x.receipts||[]).some(r=>r.requestId===draft.requestId)){saveDraft(null);$('directAwardCost').value='0';$('directAwardCount').checked=false;status('Выдача уже сохранена. Повторно ничего не списано.')}
 const selectedMember=draft?.userId||$('directAwardMember').value,selectedItem=draft?.itemId||$('directAwardItem').value;
 fill('directAwardMember',x.members||[],'userId',m=>m.nickname+' · доступно '+money(m.available),selectedMember);
 rfRollCategoryOptions($('directAwardCategory'),$('directAwardItem'),x.items||[],itemName,{selected:selectedItem,onCategory:()=>{if(!draft&&!busy)render(view)}});
 if(draft){$('directAwardCost').value=String(draft.cost);$('directAwardCount').checked=draft.countForMultiplier;status('Есть запрос с неизвестным результатом. Повторите тот же запрос; предмет повторно не выдавайте.')}
 const pending=$('directAwardPending');pending.replaceChildren();$('directAwardPendingSection').hidden=!(x.pending||[]).length;
 for(const p of x.pending||[]){const c=drawRow(p),b=(window.RFLocale?.trackText||((x)=>x))(el('button','Завершить сохранение','compact'));b.type='button';b.disabled=busy;b.onclick=async()=>{if(!(await window.RFDialog.ask(window.RFDialog.t('Завершить сохранение ранее подтверждённой выдачи «')+itemName(p.item)+window.RFDialog.t('» игроку ')+p.nickname+' ('+money(p.cost)+window.RFDialog.t(')? Предмет повторно не выдавайте.'))))return;await mutate('guildDirectAwardRetry',{awardId:p.id,confirm:true},false)};c.append((window.RFLocale?.trackText||((x)=>x))(el('p',p.paid?'DKP уже списаны, осталось подтвердить запись.':'Запрос сохранён; завершаем его без повторной выдачи.','hint')),b);pending.append(c)}
 controls();
}
async function load(force=false){
 const n=sync();if(!n||loading||busy||(!force&&view&&Date.now()-lastPoll<30000))return;
 loading=true;const rev=++revision;controls();if(!view)status('Загрузка истории…',false,true);
 try{const x=await api('guildDirectAwardList',{token:token(),guildId:n.gid});if(rev===revision&&same(n,identity())&&x.guildId===n.gid){if(!draft)status('',false,true);render(x)}}catch(e){if(rev===revision&&same(n,identity())){if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear();return}status(knownErrors[e?.code]||'Не удалось загрузить выдачи. Обновите список.',true,true)}}
 finally{if(rev===revision){loading=false;controls()}}
}
async function mutate(action,payload,isDraft){
 const n=scope;if(!n||!same(n,identity())||!manager(n.role)||busy)return;busy=true;loading=false;const rev=++revision;controls();status('Сохраняем подтверждённую выдачу…');
 try{const x=await api(action,{...payload,token:token(),guildId:n.gid});if(rev!==revision||!same(n,identity()))return;
  busy=false;if(isDraft)saveDraft(null);$('directAwardCost').value='0';$('directAwardCount').checked=false;render(x);window.RFHomeDkpChanged?.();status('Выдача сохранена. DKP списаны один раз, если сумма больше нуля.');loadCatalog();
 }catch(e){if(rev===revision&&same(n,identity())){busy=false;if(isDraft&&clearDraftErrors.has(e?.code))saveDraft(null);status(knownErrors[e?.code]||'Не удалось подтвердить результат. Не выдавайте предмет повторно: повторите тот же запрос или проверьте незавершённые записи.',true);controls()}}
 finally{if(rev===revision){busy=false;controls()}}
}
$('directAwardForm').onsubmit=async e=>{
 e.preventDefault();const n=scope;if(busy||!view||!manager(n?.role)||!same(n,identity()))return;
 if(draft){
  // A concurrent read may clear an already-completed draft while confirmation is open.
  // Never turn that confirmation into a new/empty write or reuse a different account's draft.
  const attempt=draft;
  if(!(await window.RFDialog.ask(window.RFDialog.t('Повторить сохранение прежней выдачи без повторной передачи предмета?'))))return;
  if(!same(n,scope)||!same(n,identity())||busy)return;
  if(draft!==attempt){if((view?.receipts||[]).some(r=>r.requestId===attempt.requestId))status('Выдача уже сохранена. Повторно ничего не списано.');return}
  return mutate('guildDirectAwardCreate',{...attempt,confirm:true},true);
 }
 const m=member(),i=item(),cost=validCost(),countForMultiplier=$('directAwardCount').checked===true;
 if(!m||!i||cost===null||(cost>0&&cost>m.available))return;
 if(!(await window.RFDialog.ask(window.RFDialog.t('Подтвердить фактическую выдачу «')+itemName(i)+window.RFDialog.t('» игроку ')+m.nickname+'?\n'+(cost===0?window.RFDialog.t('Бесплатно, DKP не списываются.'):window.RFDialog.t('Списать ровно ')+money(cost)+window.RFDialog.t(', без множителя.'))+'\n'+(countForMultiplier?window.RFDialog.t('Учитывать при повторном коэффициенте.'):window.RFDialog.t('Не учитывать при повторном коэффициенте.')))))return;
 if(!same(n,scope)||!same(n,identity())||busy||draft)return;
 const requestId=crypto.randomUUID?.()||'direct_'+Date.now()+'_'+Math.random().toString(36).slice(2);
 const attempt={requestId,userId:m.userId,itemId:i.id,cost,countForMultiplier};saveDraft(attempt);return mutate('guildDirectAwardCreate',{...attempt,confirm:true},true)
};
for(const id of ['directAwardMember','directAwardItem','directAwardCount'])$(id).onchange=controls;$('directAwardItem').onchange=()=>{if(!draft&&!busy)window.RFBasePriceDirect?.(item());controls()};$('directAwardCost').oninput=controls;
$('directAwardSearch').oninput=drawHistory;$('directAwardSource').onchange=drawHistory;
for(const id of refreshIds)$(id).onclick=()=>load(true);
$('directAwardHistoryOpen').onclick=()=>{$('awardsTab').onclick();$('directAwardHistory').scrollIntoView?.({behavior:'smooth'})};
window.RFDirectAwardsChanged=()=>{lastPoll=0;if(identity()&&!busy&&!loading)load(true)};
window.RFDirectProfile=uid=>{if(!view||!scope)return null;const rows=(view.history||[]).filter(x=>x.userId===uid),panel=el('details',undefined,'guild-card');panel.append(rfResidualParts(el('summary',undefined),[['ui',"Полученные предметы"],['raw'," ("],['raw',rows.length],['raw',")"]]));for(const x of rows)panel.append(drawRow(x,true));if(!rows.length)panel.append((window.RFLocale?.trackText||((x)=>x))(el('p','Выдач пока нет.','hint')));return panel};
const prevAuth=showAuth;showAuth=function(...a){clear();return prevAuth(...a)};
const prevRender=renderGuilds;renderGuilds=function(...a){const out=prevRender(...a),old=scope;sync();if(scope&&(!old||!same(old,scope)||!view))load(true);return out};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...a){const out=prevSwitch(...a);if(['home','character','guild','manage','auctions','awards'].includes(a[0])&&identity())load(a[0]==='awards');return out};
const prevLoad=loadGuilds;loadGuilds=async function(...a){const who=current;for(const id of panelIds)$(id).hidden=true;const out=await prevLoad(...a);if(who===current){if(!identity())clear();else if(view)render(view)}return out};
const rfIconsPriorCatalog=renderCatalog;renderCatalog=function(...a){const result=rfIconsPriorCatalog(...a);if(view&&same(scope,identity())){drawHistory();if(manager(scope.role))controls()}return result};
if(identity()){sync();load(true)}else clear();
})();
