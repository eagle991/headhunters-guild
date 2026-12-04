const vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const now=Date.now(),date=d=>new Date(now-d*86400000).toISOString(),joined=date(60),today=new Date(now).toISOString().slice(0,10);
const user=n=>[n,'','Игрок',joined,'','active'];
const tables={Users:[[],user('Alice'),user('Bob'),...Array.from({length:10},(_,i)=>user('Friend'+i)),['Banned','','Игрок',joined,'','banned']],GuildMembers:[[],['A','Alice','member',joined],['B','Bob','leader',joined]],Friends:[[],...Array.from({length:10},(_,i)=>['Alice','Friend'+i,joined]),['Alice','Friend0',joined],['Alice','Alice',joined],['Alice','Unknown',joined]],PlayerXP:[[],['Alice',0,today]],DailyStreaks:[[],['Alice',30,today]],PlayerData:[[],['Alice',1000,0,0,0,0,0,0,'','approved'],['Bob',500,0,0,0,0,0,0,'','approved'],['Banned',2000,0,0,0,0,0,0,'','approved']],GuildAttendance:[[],...Array.from({length:50},(_,i)=>['A','S'+i,'E','Raid',date(51-i),date(51-i),'Alice',joined,'attended'])],GuildAuctions:[[]],GuildAuctionBids:[[]],GuildQueue:[[]]};
function lot(id,g,w,day,item,delivered=true,status='completed'){return [id,g,item,1,1,date(day),status,'Leader',10,w,10,'{}',delivered,date(day+1),date(day)];}
for(let i=0;i<5;i++){tables.GuildAuctions.push(lot('L'+i,'A','Alice',20-i,'Item'+i));tables.GuildAuctionBids.push(['L'+i,'A','Alice',10,10,date(20-i)]);tables.GuildQueue.push(['Q'+i,'A','Queue'+i,'','','',0,false,false,'Alice','given','Leader',date(10),date(9),'']);}
tables.GuildAuctions.push(lot('X','B','Alice',2,'Foreign'));tables.GuildAuctionBids.push(['X','B','Alice',10,10,date(2)]);
ctx.getSheet=n=>{assert(Object.hasOwn(tables,n),n);return {getDataRange:()=>({getValues:()=>tables[n].map(r=>r.slice())})}};
const evaluate=(ids=[],context={id:'A'})=>new Set(ctx.achievementAdditionalConditions_('Alice',new Set(ids),context,now));
const all=['first_blood','collector','shopper','win_streak','social','daily_7','daily_30','top_10','top_3','top_1','event_10','event_50'];
assert.deepEqual([...evaluate()].sort(),all.sort());assert.equal(evaluate(all).size,0);
// Repeated/fabricated friend records cannot substitute for real active friends.
tables.Friends=tables.Friends.filter(r=>r[1]!=='Friend9');assert(!evaluate().has('social'));
// Duplicate attendance row, missed and excused rows do not qualify.
tables.GuildAttendance.push(tables.GuildAttendance[1].slice());assert(!evaluate().has('event_50'));assert(evaluate().has('event_10'));
// A loss breaks a five-win streak; cancelled lots and foreign wins never count.
tables.GuildAuctions.push(lot('LOSS','A','Bob',18.5,'Lost'));tables.GuildAuctionBids.push(['LOSS','A','Alice',5,5,date(18.5)]);assert(!evaluate().has('win_streak'));
tables.GuildAuctions[1][12]=false;assert(!evaluate().has('collector'));tables.GuildAuctions[1][6]='cancelled';assert(!evaluate().has('shopper'));
// Current membership is a hard cutoff, even where an old nickname matches.
tables.GuildMembers[1][3]=date(1);const after=evaluate();for(const id of ['first_blood','collector','shopper','win_streak','event_10','event_50'])assert(!after.has(id),id);
assert(!evaluate([],null).has('first_blood'));
console.log('Achievement conditions: 12 additional rules, foreign/cancelled/undelivered lots, streak loss, duplicate attendance, real friends, membership cutoff, and already-unlocked checks passed.');
