(function(){
'use strict';
let scope=null,generation=0,loading=false,lastPoll=0,expanded=false,queueExpanded=false,latest=null,memo=null,loot=null,dirty=true,dirtyEpoch=0;
const manager=r=>r==='leader'||r==='officer';
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId,role:m.role,uid:current.userId}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const visible=()=>!$('dashboard').hidden&&!document.hidden;
const eligible=()=>visible()&&identity()&&!$('homePanel').hidden;
const date=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'—'};
const money=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP':'—';
function clear(){generation++;scope=null;latest=null;loot=null;dirty=true;dirtyEpoch++;document.documentElement.removeAttribute('data-rf-home-loot-ready');loading=false;expanded=false;queueExpanded=false;lastPoll=0;for(const id of ['homeAuctionMine','homeAuctionPending','homeActiveAuctionRows'])$(id).replaceChildren();for(const id of ['homeAuctionWins','homeAuctionDelivery','homeAuctionBadge','homeAuctionMore','homeAuctionPendingMore','homeActiveAuctions'])$(id).hidden=true;$('homeAuctionState').textContent='';$('homeAuctionBadge').textContent='';$('homeActiveAuctionCount').textContent='';$('homeAuctionPendingCount').textContent='0';$('homeAuctionRefresh').disabled=false}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n;if(n){$('homeAuctionWins').hidden=false;if(memo&&same(n,memo.scope)){const at=memo.at;loot=memo.loot;dirty=memo.dirty;render(memo.data);lastPoll=at;memo.at=at}else memo=null}}return scope}
function link(id){if(!identity())return;if(typeof window.RFOpenAuctionLot==='function'&&id)window.RFOpenAuctionLot(id);else $('auctionsTab').onclick()}
function icon(item){return rfEntityIcon(item,'item','home-auction-icon')}
const sourceLabel={auction:'Аукцион',dice:'Кубик',direct:'Ручная выдача'};
function lootLink(r){if(!identity())return;if(r.status==='pending'){if(r.source==='auction')return link(r.ref);if(r.source==='dice'&&typeof window.RFOpenDiceContest==='function')return window.RFOpenDiceContest(r.ref)}$('awardsTab').onclick?.()}
function card(item,r,pending,showRecipient=false){
 const root=el('article',undefined,'guild-card home-auction-row'+(pending?' pending':'')),body=el('div',undefined,'home-auction-item');root.dataset.lootId=r.id;root.dataset.lootSource=r.source;
 const tag=(window.RFLocale?.trackText||((x)=>x))(el('span',pending?'Ожидает выдачи':'Выдан','home-auction-tag'));window.RFLocale?.bindFormat?.(tag,pending?'pending':'delivered');root.append(icon(item));const titleText=item?.name||rfItemShort(item),title=rfItemLabelNode('strong',titleText,item);title.title=titleText;body.append(title);const meta=rfItemUniqueLabels(titleText,[item?.tier||rfItemColorMatch(item)?.tier,rfItemColor(item)]).join(' · ');if(meta)body.append(rfItemLabelNode('span',meta,item,'home-auction-tier hint'));
 const source=(window.RFLocale?.trackText||((x)=>x))(el('span',sourceLabel[r.source]||'—','home-auction-source hint'));body.append(source,tag);const price=rfResidualParts(el('strong',undefined,'home-auction-cost'),[['ui',pending?'К списанию: ':'Потрачено: '],['raw',money(r.cost)]]);body.append(price);
 if(showRecipient&&r.nickname){const recipient=el('span','Получатель: '+r.nickname);window.RFLocale?.bindFormat?.(recipient,'recipient',[r.nickname]);body.append(recipient)}
 if(Number.isFinite(r.at)){const dt=el('span',date(r.at),'hint home-auction-date');window.RFLocale?.bindFormat?.(dt,'date',[r.at,true]);body.append(dt)}
 const extra=el('details',undefined,'home-auction-extra'),summary=(window.RFLocale?.trackText||((v)=>v))(el('summary','Подробнее'));extra.append(summary);if(r.awardNumber!=null)extra.append(rfResidualParts(el('p',undefined,'hint'),[['ui','Выдача №'],['raw',r.awardNumber]]));if(r.rollValue!=null)extra.append(rfResidualParts(el('p',undefined,'hint'),[['ui','Бросок: '],['raw',r.rollValue],...(r.round?[['ui',' · тур '],['raw',r.round]]:[])]));const owners=window.RFItemOwnersButton?.(item);if(owners)extra.append(owners);if(extra.children.length>1)body.append(extra);
 const buttonLabel=pending?(r.source==='dice'?'К розыгрышу':'К лоту'):'К истории выдач',b=(window.RFLocale?.trackText||((x)=>x))(el('button',buttonLabel,'compact'));b.type='button';b.onclick=()=>lootLink(r);root.append(body,b);return root
}
function activeLots(x){const host=$('homeActiveAuctionRows'),scopeNow=identity(),serverNow=Number.isFinite(x.serverTime)?x.serverTime:Date.now(),lots=(x.lots||[]).filter(l=>l.status==='open'&&l.endsAt>serverNow).sort((a,b)=>a.endsAt-b.endsAt);host.replaceChildren();$('homeActiveAuctions').hidden=!scopeNow;$('homeActiveAuctionCount').textContent=String(lots.length);for(const l of lots.slice(0,4)){const row=el('article',undefined,'home-active-auction-row'),body=el('div',undefined,'home-active-auction-body'),name=rfItemLabelNode('strong',l.item?.name||rfItemShort(l.item),l.item);name.title=l.item?.name||'';const lead=l.noEligibleWinner===true?null:Object.hasOwn(l,'leader')&&l.correction?l.leader||null:l.leader||(l.bids||[]).filter(b=>!b.excluded).sort((a,b)=>Number(b.priority===true)-Number(a.priority===true)||b.amount-a.amount)[0],amount=lead?.amount??l.minBid,info=rfResidualParts(el('p',undefined,'hint'),[['ui',lead?'Текущая ставка: ':'Начальная ставка: '],['raw',money(amount)]]),time=el('p',date(l.endsAt),'hint');window.RFLocale?.bindFormat?.(time,'date',[l.endsAt,true]);body.append(name);const meta=rfItemUniqueLabels(name.textContent,[l.item?.tier||rfItemColorMatch(l.item)?.tier,rfItemColor(l.item)]).join(' · ');if(meta)body.append(rfItemLabelNode('p',meta,l.item,'hint home-auction-tier'));body.append(info,time);const b=(window.RFLocale?.trackText||((v)=>v))(el('button','К лоту','compact'));b.type='button';b.onclick=()=>link(l.id);row.append(icon(l.item),body,b);host.append(row)}if(!lots.length)host.append((window.RFLocale?.trackText||((v)=>v))(el('p','Активных аукционов нет.','hint')))}
function validLoot(l,n){return l&&l.guildId===n.gid&&l.userId===n.uid&&l.role===n.role&&Number.isFinite(l.serverTime)&&Array.isArray(l.own?.pending)&&Array.isArray(l.own?.completed)&&(!manager(n.role)||Array.isArray(l.queue?.rows))}
function drawLoot(n,x){
 const mine=$('homeAuctionMine'),queue=$('homeAuctionPending');mine.replaceChildren();queue.replaceChildren();
 const ownSeen=new Set(),otherSeen=new Set(),valid=(r,status)=>r&&Object.hasOwn(sourceLabel,r.source)&&r.status===status&&typeof r.id==='string'&&r.item?.id;
 if(loot&&validLoot(loot,n)){
  document.documentElement.setAttribute('data-rf-home-loot-ready','');
  const pending=loot.own.pending.filter(r=>valid(r,'pending')&&r.userId===n.uid&&!ownSeen.has(r.id)&&ownSeen.add(r.id)),done=loot.own.completed.filter(r=>valid(r,'delivered')&&r.userId===n.uid&&!ownSeen.has(r.id)&&ownSeen.add(r.id));const all=[...pending,...done];
  for(const r of all.slice(0,expanded?all.length:6))mine.append(card(r.item,r,r.status==='pending'));
  if(!all.length)mine.append((window.RFLocale?.trackText||((x)=>x))(el('p','Полученных предметов пока нет.','muted')));
  $('homeAuctionMore').hidden=all.length<=6;window.RFLocale?.setText?.($('homeAuctionMore'),expanded?'Свернуть историю':'Показать ещё');
  const canManage=manager(n.role)&&manager(x.role),pendingOthers=canManage?loot.queue.rows.filter(r=>valid(r,'pending')&&r.userId!==n.uid&&!otherSeen.has(r.id)&&otherSeen.add(r.id)):[];
  $('homeAuctionDelivery').hidden=!canManage;$('homeAuctionPendingMore').hidden=!canManage||pendingOthers.length<=6;window.RFLocale?.setText?.($('homeAuctionPendingMore'),queueExpanded?'Свернуть историю':'Показать ещё');
  const count=canManage?loot.queue.total:0,allCount=canManage?loot.queue.allTotal:0;$('homeAuctionBadge').hidden=!allCount;$('homeAuctionBadge').textContent=allCount?String(allCount):'';window.RFLocale?.bindFormat?.($('homeAuctionBadge'),'pendingItems',[allCount],'aria-label');$('homeAuctionPendingCount').textContent=String(count);
  if(canManage){for(const r of pendingOthers.slice(0,queueExpanded?pendingOthers.length:6))queue.append(card(r.item,r,true,true));if(!pendingOthers.length)queue.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет предметов, ожидающих выдачи другим игрокам.','muted')))}
  if(loot.own.completedTotal>done.length||loot.own.pendingTotal>pending.length||canManage&&count>pendingOthers.length)window.RFLocale?.setText?.($('homeAuctionState'),'Показаны последние записи. Полная история доступна в разделе выдач.');return;
 }
 // Deployment compatibility: keep auction-only data truthful until a combined snapshot arrives.
 document.documentElement.removeAttribute('data-rf-home-loot-ready');$('homeAuctionDelivery').hidden=true;$('homeAuctionPendingMore').hidden=true;$('homeAuctionBadge').hidden=true;const lots=x.lots||[],byLot=new Map(lots.map(l=>[l.id,l])),history=x.history||[];const old=history.filter(h=>h.status==='completed'&&h.userId===n.uid).sort((a,b)=>Number(b.confirmedAt)-Number(a.confirmedAt));const pending=lots.filter(l=>l.status==='awaiting_settlement'&&l.settlement?.userId===n.uid);const rows=[...pending.map(l=>({id:'auction:'+l.id,source:'auction',ref:l.id,status:'pending',item:l.item,cost:l.settlement.cost,at:l.endsAt})),...old.map(h=>({id:'auction:'+h.lotId,source:'auction',ref:h.lotId,status:'delivered',item:byLot.get(h.lotId)?.item||{id:h.itemId,name:h.itemName,slot:h.slot,tier:h.tier,icon:h.icon,colorHex:h.colorHex,colorLabel:h.colorLabel},cost:h.cost,at:h.confirmedAt,awardNumber:h.awardNumber}))];for(const r of rows.slice(0,expanded?rows.length:6))mine.append(card(r.item,r,r.status==='pending'));if(manager(n.role)){const other=lots.filter(l=>l.status==='awaiting_settlement'&&l.settlement?.userId&&l.settlement.userId!==n.uid);$('homeAuctionDelivery').hidden=false;$('homeAuctionPendingCount').textContent=String(other.length);for(const l of other.slice(0,queueExpanded?other.length:6)){const r={id:'auction:'+l.id,source:'auction',ref:l.id,status:'pending',nickname:l.settlement.nickname,item:l.item,cost:l.settlement.cost,at:l.endsAt};queue.append(card(r.item,r,true,true))}$('homeAuctionPendingMore').hidden=other.length<=6} $('homeAuctionMore').hidden=rows.length<=6;window.RFLocale?.setText?.($('homeAuctionMore'),expanded?'Свернуть историю':'Показать ещё');window.RFLocale?.setText?.($('homeAuctionState'),'Полная история добычи пока недоступна. Показаны данные аукционов.');
}
function render(x,fromHome=false){
 const n=sync();if(!n||!x||x.guildId!==n.gid||x.role!==n.role)return;
 window.RFHomeDkpAuction?.(x);latest=x;if(fromHome)lastPoll=Date.now();if(validLoot(x.homeLoot,n)&&(!loot||x.homeLoot.serverTime>=loot.serverTime))loot=x.homeLoot;memo={scope:n,data:x,at:lastPoll,loot,dirty};$('homeAuctionWins').hidden=false;$('homeAuctionState').textContent='';activeLots(x);drawLoot(n,x);
}
async function load(force=false){
 const n=sync();if(!n||!eligible()||loading||(!force&&!dirty&&Date.now()-lastPoll<180000))return;
 // Auction tab has its own polling; the bridge below reuses those results.
 if(!$('auctionsPanel').hidden&&!force)return;
 loading=true;const rev=++generation,epoch=dirtyEpoch;$('homeAuctionRefresh').disabled=true;
 try{const x=await api('auctionList',{token:token(),guildId:n.gid,homeLoot:1});if(rev===generation&&same(n,identity())&&x.guildId===n.gid){dirty=epoch!==dirtyEpoch;render(x,true)}}
 catch(e){if(rev===generation&&same(n,identity())){if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear()}else{(window.RFLocale?window.RFLocale.setText($('homeAuctionState'),'Не удалось обновить выигрыши. Повторите попытку.'):$('homeAuctionState').textContent='Не удалось обновить выигрыши. Повторите попытку.');lastPoll=Date.now();dirty=false}}}
 finally{if(rev===generation){loading=false;$('homeAuctionRefresh').disabled=false;if(dirty&&epoch!==dirtyEpoch&&eligible())load(true)}}
}
$('homeAuctionRefresh').onclick=()=>load(true);$('homeAuctionOpen').onclick=()=>$('awardsTab').onclick?.();$('homeActiveAuctionOpen').onclick=()=>link(null);
$('homeAuctionMore').onclick=()=>{expanded=!expanded;if(latest&&scope)drawLoot(scope,latest)};$('homeAuctionPendingMore').onclick=()=>{queueExpanded=!queueExpanded;if(latest&&scope)drawLoot(scope,latest)};
const priorAuth=showAuth;showAuth=function(...a){memo=null;return priorAuth(...a)};
const prevClear=clearHome;clearHome=function(...args){clear();return prevClear(...args)};
const prevIdentity=showHomeIdentity;showHomeIdentity=function(...args){const result=prevIdentity(...args);sync();if(eligible())load();return result};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...args){const result=prevSwitch(...args);if(args[0]==='home')load();return result};
window.RFAuctionHomeUpdate=x=>{const n=sync();if(!n||x.guildId!==n.gid)return;render(x)};
const beforeHomeLootApi=api;api=async function(action,payload={}){const n=identity(),r=await beforeHomeLootApi(action,payload);if(n&&same(n,identity())&&['auctionBid','auctionConfirm','auctionCancel','auctionCorrectionApply','diceThrow','diceDeliver','diceCancel','diceCorrectionApply','guildDirectAwardCreate','guildDirectAwardRetry','raidLootDistribute'].includes(action)){dirty=true;dirtyEpoch++;if(eligible())load(true)}return r};
setInterval(()=>{if(eligible())load()},180000);
document.addEventListener('visibilitychange',()=>{if(eligible())load()});
const rfIconsPriorCatalog=renderCatalog;renderCatalog=function(...a){const result=rfIconsPriorCatalog(...a);if(latest&&same(scope,identity())){const last=lastPoll;render(latest);lastPoll=last;if(memo)memo.at=last}return result};
if(eligible())load(true);
})();
