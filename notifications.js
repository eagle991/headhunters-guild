(function(){
'use strict';
const kinds={raidNew:'Новые рейды и мероприятия',raidSoon:'Рейд через 15 минут',outbid:'Ставку перебили',win:'Выигрыш',delivery:'Предмет выдан',review:'Новые заявки на проверку'};
const period=90000,age=7*86400000;
let scope=null,rev=0,flight=null,last=0,data=null,pending=new Map(),settings=null,records=[],seen=new Set(),baseline=null,ctx=null,toastEnd=null,pendingStamp={auction:0,dice:0};
const ident=()=>{const m=myGuild();return current?.userId&&m?{who:current,uid:current.userId,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const manage=n=>['leader','officer'].includes(n?.role),visible=()=>!document.hidden&&!$('dashboard').hidden;
const storageKey=n=>'rfnotify.v1:'+encodeURIComponent(n.uid)+':'+encodeURIComponent(n.gid)+':'+n.role;
function persist(){if(!scope)return;try{localStorage.setItem(storageKey(scope),JSON.stringify({settings,records,seen:[...seen].slice(-600),baseline}))}catch{}}
function read(n,merge=false){let s={};try{const raw=localStorage.getItem(storageKey(n));if(!raw&&merge)return;s=JSON.parse(raw||'{}')||{}}catch{if(merge)return}settings={sound:s.settings?.sound===true,popups:s.settings?.popups!==false,types:{}};for(const k of Object.keys(kinds))settings.types[k]=s.settings?.types?.[k]!==false;baseline=Number.isFinite(s.baseline)?s.baseline:null;records=Array.isArray(s.records)?s.records.filter(x=>x&&kinds[x.type]&&Number.isFinite(x.at)&&typeof x.id==='string'&&typeof x.title==='string'&&x.at>=Date.now()-age).slice(-100):[];seen=new Set(Array.isArray(s.seen)?s.seen.filter(x=>typeof x==='string').slice(-600):[])}
function stopTone(){if(ctx?.state==='running')ctx.suspend().catch(()=>{})}
function clear(){rev++;scope=null;flight=null;last=0;data=null;pending.clear();pendingStamp={auction:0,dice:0};records=[];seen.clear();baseline=null;settings=null;$('notifyBell').hidden=true;$('notifyPanel').hidden=true;$('notifyWins').hidden=true;$('notifyWinsRows').replaceChildren();$('notifyRows').replaceChildren();$('notifyHistoryRows').replaceChildren();$('notifyHistory').hidden=true;$('notifyHistory').open=false;(window.RFLocale?window.RFLocale.setText($('notifyHistorySummary'),'Прочитанные уведомления'):$('notifyHistorySummary').textContent='Прочитанные уведомления');$('notifyToast').hidden=true;clearTimeout(toastEnd);stopTone()}
function sync(){const n=ident();if(!same(n,scope)){clear();if(n){scope=n;read(n);$('notifyBell').hidden=false;drawSettings();render()}}return scope}
async function openReviewTarget(target,ref,eventId){
 const n=scope;if(!manage(n))return;
 let container;
 if(eventId?.startsWith('review:custom:')){
  switchDashboardTab('manage');selectManagementSection('people',false);
  await $('customStatsReviewRefresh').onclick?.();container=$('customStatsReviews');
 }else if(target==='raids'){
  switchDashboardTab('raids');await loadRaids(true);container=$('raidRequests');
 }else if(target==='guild'){
  if(n.role!=='leader')return;
  switchDashboardTab('manage');selectManagementSection('people',false);
  await loadGuilds();container=$('guildApplications');
 }else{
  switchDashboardTab('manage');selectManagementSection('people',false);
  await loadReviews(true);container=$('profileReviews');
 }
 if(!same(n,ident())||!container||container.hidden)return;
 const row=[...container.querySelectorAll('[data-review-id]')].find(x=>x.dataset.reviewId===String(ref))||container;
 row.scrollIntoView?.({behavior:'smooth',block:'center'});
}
function openTarget(target,ref,type,eventId){$('notifyPanel').hidden=true;if(type==='review'&&manage(scope)){return openReviewTarget(target,ref,eventId)}if(target==='auctions'&&ref&&typeof window.RFOpenAuctionLot==='function'){window.RFOpenAuctionLot(ref);return}if(target==='dice'&&ref&&typeof window.RFOpenDiceContest==='function'){window.RFOpenDiceContest(ref);return}const id={home:'homeTab',character:'characterTab',raids:'raidsTab',guild:'guildTab',auctions:'auctionsTab',dice:'diceTab'}[target];if(id&&!$(id).hidden)$(id).click()}
function icon(item){if(typeof rfEntityIcon==='function')return rfEntityIcon(item,'item','notify-prize-icon');const im=el('img',undefined,'notify-prize-icon');if(typeof iconValid==='function'&&iconValid(item?.icon))im.src=item.icon;else im.hidden=true;im.alt='';return im}
function renderPending(){const root=$('notifyWinsRows');root.replaceChildren();for(const p of pending.values()){const line=el('article',undefined,'notify-prize'),body=el('div');const summary=el('span',p.own?'Ваш выигрыш · ожидает выдачи':'Получатель: '+p.nickname,'hint');window.RFLocale?.bindFormat?.(summary,p.own?'pendingPrize':'recipient',[p.nickname]);body.append(el('strong',p.item?.name||'Предмет'),summary);const b=(window.RFLocale?.trackText||((x)=>x))(el('button',p.own?'К розыгрышу':'К выдаче','compact'));window.RFLocale?.bindFormat?.(b,p.own?'openDraw':'openDelivery');b.type='button';b.onclick=()=>openTarget(p.target,p.ref);line.append(icon(p.item),body,b);root.append(line)}$('notifyWins').hidden=!pending.size}
function drawEntry(r){const card=el('article',undefined,'notify-entry'+(r.read?'':' unread'));const b=el('button',r.title,'compact');window.RFLocale?.bindFormat?.(b,'notificationTitle',[r.type,r.title]);b.type='button';b.onclick=()=>{r.read=true;persist();render();openTarget(r.target,r.ref,r.type,r.id)};const dt=el('small',new Date(r.at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК');window.RFLocale?.bindFormat?.(dt,'date',[r.at]);card.append(b,dt);return card}
function render(){if(!scope)return;const unread=records.filter(r=>!r.read).reverse(),history=records.filter(r=>r.read).reverse(),count=unread.length;$('notifyCount').hidden=!count;$('notifyCount').textContent=count>99?'99+':String(count);if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('notifyBell'),'unread',[count],'aria-label');else $('notifyBell').setAttribute('aria-label','Уведомления: '+count+' непрочитанных');$('notifyReadAll').disabled=!count;
 const root=$('notifyRows');root.replaceChildren();for(const r of unread)root.append(drawEntry(r));if(!count)root.append((window.RFLocale?.trackText||((x)=>x))(el('p','Новых уведомлений пока нет.','hint')));
 const details=$('notifyHistory'),historyRoot=$('notifyHistoryRows');historyRoot.replaceChildren();details.hidden=!history.length;if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('notifyHistorySummary'),'readHistory',[history.length]);else $('notifyHistorySummary').textContent='Прочитанные уведомления ('+history.length+')';if(!history.length)details.open=false;for(const r of history)historyRoot.append(drawEntry(r));renderPending()}
function drawSettings(){const root=$('notifyTypes');root.replaceChildren();for(const [k,name] of Object.entries(kinds)){if(k==='review'&&!manage(scope))continue;const l=el('label',undefined,'notify-setting'),c=el('input');c.type='checkbox';c.checked=settings.types[k];c.onchange=()=>{settings.types[k]=c.checked;persist()};l.append(c,(window.RFLocale?.trackText||((x)=>x))(el('span',name)));root.append(l)}$('notifySound').checked=settings.sound;$('notifyPopups').checked=settings.popups}
async function unlock(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error();ctx=ctx||new AC();await ctx.resume();(window.RFLocale?window.RFLocale.setText($('notifySoundHint'),'Звук включён в этой вкладке.'):$('notifySoundHint').textContent='Звук включён в этой вкладке.');return true}catch{(window.RFLocale?window.RFLocale.setText($('notifySoundHint'),'Браузер заблокировал звук. Нажмите ещё раз.'):$('notifySoundHint').textContent='Браузер заблокировал звук. Нажмите ещё раз.');return false}}
function tone(){if(!settings?.sound||ctx?.state!=='running')return;try{const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(660,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.18)}catch{}}
function popup(items){if(!visible()||!settings.popups||!items.length)return;const last=items[items.length-1];if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('notifyToastText'),'notificationToast',[last.type,last.title,items.length-1]);else $('notifyToastText').textContent=items.length===1?last.title:last.title+' · ещё '+(items.length-1);$('notifyToast').hidden=false;clearTimeout(toastEnd);toastEnd=setTimeout(()=>$('notifyToast').hidden=true,7000)}
function accept(n,x){if(!same(n,scope)||!same(n,ident())||x.guildId!==n.gid||x.userId!==n.uid||x.role!==n.role||!Number.isFinite(x.serverTime)||!Array.isArray(x.events)||!Array.isArray(x.pending))return false;
 if(data&&x.serverTime<data.serverTime)return false;read(n,true);data=x;last=Date.now();
 // First snapshot is a baseline, but actual pending prizes are always displayed.
 const initial=baseline===null,added=[];
 for(const a of x.events){if(!a||typeof a.id!=='string'||!kinds[a.type]||typeof a.title!=='string'||!Number.isFinite(a.at)||a.type==='review'&&!manage(n)||seen.has(a.id))continue;seen.add(a.id);if(!initial&&a.at>baseline&&settings.types[a.type]){const r={id:a.id,type:a.type,at:a.at,title:a.title,target:a.target,ref:a.ref,read:false};records.push(r);added.push(r)}}
 baseline=initial?x.serverTime:Math.max(baseline,x.serverTime-1000);
 records=records.filter(r=>r.at>=x.serverTime-age).sort((a,b)=>a.at-b.at).slice(-100);seen=new Set([...seen].slice(-600));for(const kind of ['auction','dice'])if(x.serverTime>=pendingStamp[kind]){for(const id of pending.keys())if(id.startsWith(kind+':'))pending.delete(id);for(const p of x.pending)if(p&&typeof p.id==='string'&&p.id.startsWith(kind+':')&&(p.own||manage(n)))pending.set(p.id,p);pendingStamp[kind]=x.serverTime}
 persist();render();if(added.length){popup(added);if(visible())tone()}window.RFNotifyReviewCount?.(x.reviewCount);return true
}
async function load(force=false){const n=sync();if(!n||!visible()||flight||!force&&Date.now()-last<period)return;const mark=++rev;flight=mark;$('notifyStatus').textContent='';try{const x=await api('guildNotificationList',{token:token(),guildId:n.gid});if(mark===rev){if(navigator.locks?.request)await navigator.locks.request(storageKey(n),()=>{if(mark===rev)accept(n,x)});else accept(n,x)}}catch(e){if(mark===rev&&same(n,ident())){last=Date.now();if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear()}else (window.RFLocale?window.RFLocale.setText($('notifyStatus'),e?.code==='SERVER_BUSY'?'Сервер занят, уведомления обновятся позже.':'Не удалось обновить уведомления.'):$('notifyStatus').textContent=e?.code==='SERVER_BUSY'?'Сервер занят, уведомления обновятся позже.':'Не удалось обновить уведомления.')}}finally{if(flight===mark)flight=null}}
function pendingFrom(n,action,x){if(!same(n,scope)||!same(n,ident())||x.guildId!==n.gid||x.role!==n.role)return;const kind=action.startsWith('auction')?'auction':action.startsWith('dice')?'dice':null,rows=kind==='auction'?x.lots:x.contests;if(!kind||!Array.isArray(rows)||!Number.isFinite(x.serverTime)||x.serverTime<pendingStamp[kind])return;pendingStamp[kind]=x.serverTime;
 for(const [id,p] of pending)if(id.startsWith(kind+':'))pending.delete(id);
 for(const l of rows){const winner=kind==='auction'?l.settlement:l.winner,status=kind==='auction'?'awaiting_settlement':'awaiting_delivery';if(l.status!==status||!winner?.userId||!(winner.userId===n.uid||manage(n)))continue;const own=winner.userId===n.uid,id=kind+':'+l.id;pending.set(id,{id,target:kind==='auction'?'auctions':'dice',ref:l.id,item:l.item,own,nickname:own?'':winner.nickname||'Участник'})}renderPending()
}
$('notifyBell').onclick=()=>{if(!sync())return;$('notifyPanel').hidden=!$('notifyPanel').hidden;if(!$('notifyPanel').hidden)load(true)};
$('notifyClose').onclick=()=>$('notifyPanel').hidden=true;$('notifyReadAll').onclick=()=>{if(!scope)return;for(const r of records)r.read=true;persist();$('notifyHistory').open=false;$('notifyToast').hidden=true;clearTimeout(toastEnd);render()};$('notifyToast').onclick=()=>{$('notifyToast').hidden=true;$('notifyPanel').hidden=false};
$('notifySound').onchange=async()=>{if(!scope)return;settings.sound=$('notifySound').checked;persist();if(settings.sound){if(await unlock())tone()}else stopTone()};$('notifySoundTest').onclick=async()=>{if(!scope)return;settings.sound=true;$('notifySound').checked=true;persist();if(await unlock())tone()};$('notifyPopups').onchange=()=>{if(!scope)return;settings.popups=$('notifyPopups').checked;persist()};
RF_READ_ACTIONS.add('guildNotificationList');
const priorApi=api;api=async function(action,payload={}){const n=ident(),r=await priorApi(action,payload);if(n&&same(n,ident())){sync();if(action.startsWith('auction')||action.startsWith('dice'))pendingFrom(n,action,r);if(['auctionBid','auctionConfirm','auctionCancel','diceThrow','diceDeliver','diceCancel','guildScheduleSave','guildScheduleCancel','profileSubmit','profileDecide','profileWithdraw','raidSubmit','raidDecide','raidWithdraw'].includes(action))last=0}return r};
const priorClear=clearHome;clearHome=function(...args){clear();return priorClear(...args)};
const priorIdentity=showHomeIdentity;showHomeIdentity=function(...args){const result=priorIdentity(...args);sync();load();return result};
const priorRole=setManagementRole;setManagementRole=function(...args){const result=priorRole(...args);sync();return result};
setInterval(()=>{if(visible())load();else sync()},period);document.addEventListener('visibilitychange',()=>{if(visible())load()});
if(ident()){sync();load()}
})();
