const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=(file,ctx)=>{vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/'+file+'.js','utf8'),ctx);return ctx};
(async()=>{
let calls=0,resolve,token='a',reads=0;
const n=load('notifications',{currentUser:'A',localStorage:{getItem:()=>token},apiRequest:()=>{calls++;return new Promise(r=>resolve=r)},document:{getElementById:()=>{reads++;return null}}});
const first=n.loadNotifications();await n.loadNotifications();assert.equal(calls,1);token='b';resolve({json:async()=>({success:true})});await first;assert.equal(reads,0);
const next=n.loadNotifications();assert.equal(calls,2);resolve({json:async()=>({success:false})});await next;
const fields={queueItemSelect:{value:'7'},queueItemName:{value:'Item'},queueRecipient:{value:'Player'},queueItemSection:{value:'S'},queueItemTier:{value:'T'},queueItemColor:{value:'C'},queueItemNotes:{value:''}};
calls=0;const q=load('queue',{currentRole:'Player',currentUser:'A',window:{},document:{getElementById:id=>fields[id]||null},alert(){},apiRequest:()=>{calls++;return new Promise(r=>resolve=r)}});
const pending=q.createQueueItem();await q.createQueueItem();assert.equal(calls,1);resolve({json:async()=>({success:false})});await pending;const retry=q.createQueueItem();assert.equal(calls,2);resolve({json:async()=>({success:false})});await retry;
let active=new Set(),id=0;const a=load('auction',{bidCooldownInterval:null,auctionEndInterval:null,setInterval:()=>{active.add(++id);return id},clearInterval:i=>active.delete(i),document:{getElementById:()=>null}});a.startBidCooldownTimer(0);a.startAuctionEndTimer(0);assert.equal(active.size,0);
console.log('Stability checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
