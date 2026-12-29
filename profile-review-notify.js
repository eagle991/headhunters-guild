(function(){
'use strict';
let scope=null,denied=null,generation=0,pending=null,lastPoll=0,count=0,ownBlocked=0;
const manager=r=>r==='leader'||r==='officer';
const identity=()=>{const m=myGuild();return current?.userId&&m&&manager(m.role)&&managementRole===m.role?{who:current,gid:m.guildId,role:m.role}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const eligible=()=>!document.hidden&&!$('dashboard').hidden&&!!identity();
function clear(){denied=null;generation++;scope=null;pending=null;lastPoll=0;count=0;ownBlocked=0;$('homeReviewNotice').hidden=true;$('profileReviewBadge').hidden=true;$('profileReviewBadge').textContent='';$('homeReviewCount').textContent='0';$('homeReviewHint').textContent='';$('homeReviewRefresh').disabled=false}
function sync(){const n=identity();if(!n){if(scope||denied)clear();return null}if(denied&&same(n,denied))return null;if(!same(n,scope)){clear();scope=n}return scope}
function render(n,raw){
 if(!same(n,sync())||raw.guildId!==n.gid||raw.role!==n.role)return false;
 const a=Array.isArray(raw.reviews)?raw.reviews.filter(r=>!r.status||r.status==='pending'):null;
 const c=a?a.length:raw.count,o=a?(n.role==='officer'?a.filter(r=>r.own).length:0):raw.ownBlocked;
 if(!Number.isSafeInteger(c)||c<0||!Number.isSafeInteger(o)||o<0||o>c)return false;
 count=c;ownBlocked=o;lastPoll=Date.now();
 $('homeReviewNotice').hidden=count===0;$('homeReviewCount').textContent=String(count);
 $('profileReviewBadge').hidden=count===0;$('profileReviewBadge').textContent=count?String(count):'';
 if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('profileReviewBadge'),'reviewCount',[count],'aria-label');else $('profileReviewBadge').setAttribute('aria-label','Заявок на проверку характеристик: '+count);
 if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('homeReviewHint'),ownBlocked?'reviewOwn':'reviewWaiting',[ownBlocked]);else $('homeReviewHint').textContent=ownBlocked?'Из них '+ownBlocked+' — ваша заявка. Её проверит другой офицер или глава.':'Ожидают подтверждения главы или офицера.';
 return true
}
function error(n,e){if(!same(n,identity()))return;if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear();denied=n;return}lastPoll=Date.now();if(count){if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('homeReviewHint'),e?.code==='SERVER_BUSY'?'reviewBusy':'reviewError',[count]);else $('homeReviewHint').textContent=(e?.code==='SERVER_BUSY'?'Сервер занят, обновление позже. ':'Не удалось обновить счётчик. ')+'Последнее известное число: '+count+'.'}}
async function load(force=false){
 const n=sync();if(!n||!eligible()||pending||(!force&&(!$('homePanel').hidden?Date.now()-lastPoll<90000:true)))return;
 const mark=++generation;pending=mark;$('homeReviewRefresh').disabled=true;
 try{const x=await api('profileReviewList',{token:token(),guildId:n.gid,countOnly:true});if(mark===generation&&same(n,identity()))render(n,x)}
 catch(e){if(mark===generation)error(n,e)}
 finally{if(mark===generation){pending=null;$('homeReviewRefresh').disabled=false}}
}
$('homeReviewRefresh').onclick=()=>load(true);
$('homeReviewOpen').onclick=async()=>{
 if(!eligible())return;const n=identity();switchDashboardTab('manage');selectManagementSection('people',false);
 await loadReviews();
 if(!same(n,identity()))return;
 const section=$('profileReviews');if(!section.hidden){section.scrollIntoView?.({behavior:'smooth',block:'start'});section.focus?.()}
};
// The existing full list read supplies the count, without a second API call.
// Only identical simultaneous count requests coalesce; mutation invalidates app's read epoch.
RF_READ_ACTIONS.add('profileReviewList');
const previousApi=api;
api=async function(action,payload={}){
 const n=identity(),started=generation;
 try{
  const result=await previousApi(action,payload);
  if(n&&same(n,identity())){
   if(action==='profileReviewList'&&!payload.countOnly&&started===generation){
    // Full result must prove its authenticated guild/role; older servers simply do not supply a count here.
    if(render(n,result)){generation++;pending=null;$('homeReviewRefresh').disabled=false}
   }
   if(['profileDecide','profileSubmit','profileWithdraw'].includes(action)){
    // A successful local mutation makes earlier pending count responses stale.
    generation++;pending=null;lastPoll=0;load(true);
   }
  }
  return result
 }catch(e){if(action==='profileReviewList'&&!payload.countOnly&&started===generation&&n)error(n,e);throw e}
};
const priorClear=clearHome;clearHome=function(...args){clear();return priorClear(...args)};
const priorRole=setManagementRole;setManagementRole=function(...args){const result=priorRole(...args);sync();return result};
const priorHome=showHomeIdentity;showHomeIdentity=function(...args){const result=priorHome(...args);denied=null;sync();if(eligible())load();return result};
const priorTab=switchDashboardTab;switchDashboardTab=function(...args){const result=priorTab(...args);if(args[0]==='home')load();return result};
window.RFNotifyReviewCount=x=>{const n=sync();if(n&&x&&render(n,x)){generation++;pending=null;$('homeReviewRefresh').disabled=false}};
document.addEventListener('visibilitychange',()=>{if(eligible())load()});
if(eligible())load(true);
})();
