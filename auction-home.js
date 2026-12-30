(function(){
'use strict';
let scope=null,generation=0,loading=false,lastPoll=0,expanded=false,latest=null,memo=null;
const manager=r=>r==='leader'||r==='officer';
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId,role:m.role,uid:current.userId}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const visible=()=>!$('dashboard').hidden&&!document.hidden;
const eligible=()=>visible()&&identity()&&!$('homePanel').hidden;
const date=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'—'};
const money=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP':'—';
function clear(){generation++;scope=null;latest=null;loading=false;expanded=false;lastPoll=0;for(const id of ['homeAuctionMine','homeAuctionPending','homeActiveAuctionRows'])$(id).replaceChildren();for(const id of ['homeAuctionWins','homeAuctionDelivery','homeAuctionBadge','homeAuctionMore','homeActiveAuctions'])$(id).hidden=true;$('homeAuctionState').textContent='';$('homeAuctionBadge').textContent='';$('homeActiveAuctionCount').textContent='';$('homeAuctionPendingCount').textContent='0';$('homeAuctionRefresh').disabled=false}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n;if(n){$('homeAuctionWins').hidden=false;if(memo&&same(n,memo.scope)){const at=memo.at;render(memo.data);lastPoll=at;memo.at=at}else memo=null}}return scope}
function link(id){if(!identity())return;if(typeof window.RFOpenAuctionLot==='function'&&id)window.RFOpenAuctionLot(id);else $('auctionsTab').onclick()}
function icon(item){return rfEntityIcon(item,'item','home-auction-icon')}
function card(item,r,pending){
 const root=el('article',undefined,'guild-card home-auction-row'+(pending?' pending':'')),body=el('div',undefined,'home-auction-item');
 const tag=(window.RFLocale?.trackText||((x)=>x))(el('span',pending?'Ожидает выдачи':'Выдан','home-auction-tag'));window.RFLocale?.bindFormat?.(tag,pending?'pending':'delivered');root.append(icon(item));const titleText=item?.name||rfItemShort(item),title=rfItemLabelNode('strong',titleText,item);title.title=titleText;body.append(title);const meta=rfItemUniqueLabels(titleText,[item?.tier||rfItemColorMatch(item)?.tier,rfItemColor(item)]).join(' · ');if(meta)body.append(rfItemLabelNode('span',meta,item,'home-auction-tier hint'));body.append(tag,el('strong',money(r.cost),'home-auction-cost'));
 if(pending&&r.nickname){const recipient=el('span','Получатель: '+r.nickname);window.RFLocale?.bindFormat?.(recipient,'recipient',[r.nickname]);body.append(recipient)}
 const detail=(pending?'1 предмет · лот '+String(r.lotId):'Получение №'+(r.awardNumber??'—')+' · '+date(r.confirmedAt))+' · '+money(r.cost);
 const info=el('span',detail,'hint');window.RFLocale?.bindFormat?.(info,pending?'lotDetails':'awardDetails',pending?[String(r.lotId),r.cost]:[r.awardNumber??'—',r.confirmedAt,r.cost]);const extra=el('details',undefined,'home-auction-extra'),summary=(window.RFLocale?.trackText||((v)=>v))(el('summary','Подробнее'));extra.append(summary,info);body.append(extra);const b=(window.RFLocale?.trackText||((x)=>x))(el('button','К лоту','compact'));b.type='button';b.onclick=()=>link(r.lotId);const owners=window.RFItemOwnersButton?.(item);if(owners)extra.append(owners);root.append(body,b);return root
}
function activeLots(x){const host=$('homeActiveAuctionRows'),scopeNow=identity(),serverNow=Number.isFinite(x.serverTime)?x.serverTime:Date.now(),lots=(x.lots||[]).filter(l=>l.status==='open'&&l.endsAt>serverNow).sort((a,b)=>a.endsAt-b.endsAt);host.replaceChildren();$('homeActiveAuctions').hidden=!scopeNow;$('homeActiveAuctionCount').textContent=String(lots.length);for(const l of lots.slice(0,4)){const row=el('article',undefined,'home-active-auction-row'),body=el('div',undefined,'home-active-auction-body'),name=rfItemLabelNode('strong',l.item?.name||rfItemShort(l.item),l.item);name.title=l.item?.name||'';const lead=l.noEligibleWinner===true?null:Object.hasOwn(l,'leader')&&l.correction?l.leader||null:l.leader||(l.bids||[]).filter(b=>!b.excluded).sort((a,b)=>Number(b.priority===true)-Number(a.priority===true)||b.amount-a.amount)[0],amount=lead?.amount??l.minBid,info=rfResidualParts(el('p',undefined,'hint'),[['ui',lead?'Текущая ставка: ':'Начальная ставка: '],['raw',money(amount)]]),time=el('p',date(l.endsAt),'hint');window.RFLocale?.bindFormat?.(time,'date',[l.endsAt,true]);body.append(name);const meta=rfItemUniqueLabels(name.textContent,[l.item?.tier||rfItemColorMatch(l.item)?.tier,rfItemColor(l.item)]).join(' · ');if(meta)body.append(rfItemLabelNode('p',meta,l.item,'hint home-auction-tier'));body.append(info,time);const b=(window.RFLocale?.trackText||((v)=>v))(el('button','К лоту','compact'));b.type='button';b.onclick=()=>link(l.id);row.append(icon(l.item),body,b);host.append(row)}if(!lots.length)host.append((window.RFLocale?.trackText||((v)=>v))(el('p','Активных аукционов нет.','hint')))}
function render(x){
 const n=sync();if(!n||!x||x.guildId!==n.gid||x.role!==n.role)return;
 window.RFHomeDkpAuction?.(x);latest=x;lastPoll=Date.now();memo={scope:n,data:x,at:lastPoll};$('homeAuctionWins').hidden=false;$('homeAuctionState').textContent='';
 activeLots(x);const lots=Array.isArray(x.lots)?x.lots:[],byLot=new Map(lots.map(l=>[l.id,l])),history=Array.isArray(x.history)?x.history:[];
 const completed=new Set(history.filter(h=>h.status==='completed').map(h=>h.lotId));
 const pending=lots.filter(l=>l.status==='awaiting_settlement'&&l.settlement?.userId&&!completed.has(l.id)).map(l=>({item:l.item,record:{...l.settlement,lotId:l.id},endsAt:l.endsAt})).sort((a,b)=>a.endsAt-b.endsAt);
 const mine=$('homeAuctionMine');mine.replaceChildren();
 for(const x of pending.filter(y=>y.record.userId===n.uid))mine.append(card(x.item,x.record,true));
 const done=history.filter(h=>h.status==='completed'&&h.userId===n.uid).sort((a,b)=>Number(b.confirmedAt)-Number(a.confirmedAt));
 for(const h of (expanded?done:done.slice(0,8))){const item=byLot.get(h.lotId)?.item||{...h.item,id:h.itemId,name:h.itemName,slot:h.slot,tier:h.tier,icon:h.icon??h.item?.icon??null,colorLabel:h.colorLabel??h.item?.colorLabel,colorHex:h.colorHex??h.item?.colorHex};mine.append(card(item,h,false))}
 if(!mine.children.length)mine.append((window.RFLocale?.trackText||((x)=>x))(el('p','Выигранных предметов пока нет.','muted')));
 $('homeAuctionMore').hidden=done.length<=8;if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('homeAuctionMore'),expanded?'collapseHistory':'deliveryHistory',[done.length]);else $('homeAuctionMore').textContent=expanded?'Свернуть историю':'Показать все выдачи ('+done.length+')';
 const canManage=manager(n.role)&&manager(x.role),queue=$('homeAuctionPending');queue.replaceChildren();$('homeAuctionDelivery').hidden=!canManage;
 const count=canManage?pending.length:0;$('homeAuctionBadge').hidden=!count;$('homeAuctionBadge').textContent=count?String(count):'';if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('homeAuctionBadge'),'pendingItems',[count],'aria-label');else $('homeAuctionBadge').setAttribute('aria-label',count+' предметов ожидают выдачи');$('homeAuctionPendingCount').textContent=String(count);
 if(canManage){for(const x of pending)queue.append(card(x.item,x.record,true));if(!pending.length)queue.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет предметов, ожидающих выдачи.','muted')))}
}
async function load(force=false){
 const n=sync();if(!n||!eligible()||loading||(!force&&Date.now()-lastPoll<180000))return;
 // Auction tab has its own polling; the bridge below reuses those results.
 if(!$('auctionsPanel').hidden&&!force)return;
 loading=true;const rev=++generation;$('homeAuctionRefresh').disabled=true;
 try{const x=await api('auctionList',{token:token(),guildId:n.gid});if(rev===generation&&same(n,identity())&&x.guildId===n.gid)render(x)}
 catch(e){if(rev===generation&&same(n,identity())){if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear()}else{(window.RFLocale?window.RFLocale.setText($('homeAuctionState'),'Не удалось обновить выигрыши. Повторите попытку.'):$('homeAuctionState').textContent='Не удалось обновить выигрыши. Повторите попытку.');lastPoll=Date.now()}}}
 finally{if(rev===generation){loading=false;$('homeAuctionRefresh').disabled=false}}
}
$('homeAuctionRefresh').onclick=()=>load(true);$('homeAuctionOpen').onclick=()=>link(null);$('homeActiveAuctionOpen').onclick=()=>link(null);
$('homeAuctionMore').onclick=()=>{expanded=!expanded;if(latest){const at=lastPoll;render(latest);lastPoll=at;if(memo)memo.at=at}};
const priorAuth=showAuth;showAuth=function(...a){memo=null;return priorAuth(...a)};
const prevClear=clearHome;clearHome=function(...args){clear();return prevClear(...args)};
const prevIdentity=showHomeIdentity;showHomeIdentity=function(...args){const result=prevIdentity(...args);sync();if(eligible())load();return result};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...args){const result=prevSwitch(...args);if(args[0]==='home')load();return result};
window.RFAuctionHomeUpdate=x=>{const n=sync();if(!n||x.guildId!==n.gid)return;generation++;loading=false;$('homeAuctionRefresh').disabled=false;render(x)};
setInterval(()=>{if(eligible())load()},180000);
document.addEventListener('visibilitychange',()=>{if(eligible())load()});
const rfIconsPriorCatalog=renderCatalog;renderCatalog=function(...a){const result=rfIconsPriorCatalog(...a);if(latest&&same(scope,identity())){const last=lastPoll;render(latest);lastPoll=last;if(memo)memo.at=last}return result};
if(eligible())load(true);
})();
