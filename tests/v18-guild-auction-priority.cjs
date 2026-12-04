const operationUuid=()=>require('node:crypto').randomUUID();
const vm=require('node:vm'),assert=require('node:assert/strict');const ctx=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const now=Date.now(),date=d=>new Date(now+d*86400000).toISOString(),joined=date(-60);let seq=0;
const tables={GuildMembers:[[],['A','Alice','leader',joined],['A','Ann','member',joined],['B','Bob','leader',joined]],Users:[[],['Alice','','Игрок'],['Ann','','Игрок'],['Bob','','Игрок']],GuildSettings:[[],['A','guild_auction_auto_extend','true'],['A','guild_auction_repeat_ban_days','7']],Items:[[],['Chest','Грудь',false,0,false,'т3','Белый'],['Better','Грудь',false,0,false,'т4','Белый'],['Ore','Материал',false,0,false,'','Белый']],Skills:[[],['Skill']],PlayerItems:[[],['Alice','{"Грудь":{"id":2}}','approved'],['Ann','{}','approved']],PlayerSkills:[[],['Alice','["Skill"]','approved']],GuildAuctions:[[]],GuildDKP:[[],['Alice','A',100,'[]'],['Ann','A',100,'[]'],['Bob','B',100,'[]']],GuildAuctionSubscriptions:[[]],Notifications:[[]],GuildAuctionBids:[[]],GuildAttendance:[[],['A','r1','E','Raid',date(-1),date(-1),'Ann',joined,'attended'],['A','r2','E','Raid',date(-1),date(-1),'Ann',joined,'missed'],['B','r3','E','Raid',date(-1),date(-1),'Ann',joined,'attended']]};
tables.GuildFinancialOperations=[Array.from(ctx.guildFinancialOperationHeaders_())];const names=Object.keys(tables);ctx.createResponse=x=>x;ctx.Utilities={getUuid:()=>String(++seq)};ctx.getSheet=n=>({getSheetId:()=>names.indexOf(n),getDataRange:()=>({getValues:()=>tables[n].map(r=>r.slice())}),appendRow:r=>tables[n].push(r)});
ctx.guildAtomicWrite_=requests=>{for(const req of requests){const u=req.updateCells||req.appendCells;const vals=u.rows[0].values.map(v=>v.userEnteredValue.numberValue??v.userEnteredValue.stringValue);if(req.updateCells){const r=tables[names[u.start.sheetId]][u.start.rowIndex];vals.forEach((v,i)=>r[u.start.columnIndex+i]=v);}else tables[names[u.sheetId]].push(vals);}};
ctx.guildLegacyImportDigest_=value=>require('node:crypto').createHash('sha256').update(JSON.stringify(value)).digest('hex');
const create=(payload)=>ctx.handleCreateGuildAuction({operationId:operationUuid(),guildId:'A',requester:'Alice',item:'Chest',quantity:1,startBid:10,hours:1,...payload});
const quote=(id,nick)=>ctx.handleQuoteGuildAuction({auctionId:id,guildId:'A',requester:nick,bid:10});

// Use a complete one-section armor policy to exercise all modes.
tables.GuildSettings.push(['A','guild_rating_armor_sections','["Грудь"]']);
tables.PlayerData=[[],['Alice',50000,1,0,0,0,0,0,'','approved'],['Ann',10000,1,0,0,0,0,0,'','approved']];names.push('PlayerData');
tables.PlayerItems[1][1]='{"Грудь":{"id":2,"enh":8}}';tables.PlayerItems[2][1]='{"Грудь":{"id":1,"enh":2}}';
tables.GuildAttendance.push(['A','r1','E','Raid',date(-1),date(-1),'Alice',joined,'attended']);
const setMode=mode=>tables.GuildSettings.push(['A','guild_auction_priority_mode',JSON.stringify(mode)]);
const find=id=>tables.GuildAuctions.find(r=>r[0]===id);
const bid=(id,nick,amount)=>{const q=ctx.handleQuoteGuildAuction({auctionId:id,guildId:'A',requester:nick,bid:amount});return ctx.handleBidGuildAuction({operationId:operationUuid(),auctionId:id,guildId:'A',requester:nick,bid:amount,expectedCost:q.cost});};
assert.equal(ctx.getGuildSettingsData('A').guild_auction_priority_mode,'bid_only');
assert(!ctx.validGuildSetting_('guild_auction_priority_mode','arbitrary'));
let normal=create({item:'Ordinary'}).id;assert(bid(normal,'Ann',10).success);assert.throws(()=>bid(normal,'Alice',10),/приоритет/);
setMode('attendance');let id=create({item:'Priority'}).id;const snap=JSON.parse(find(id)[11]).priority;assert.equal(snap.mode,'attendance');assert.equal(snap.entries.length,2);assert.equal(snap.entries.find(x=>x.nickname==='Alice').score,100);assert.equal(snap.entries.find(x=>x.nickname==='Ann').score,50);assert(!snap.entries.some(x=>x.nickname==='Bob'));
assert(bid(id,'Ann',10).success);const beforeA=tables.GuildDKP[1][2],beforeAnn=tables.GuildDKP[2][2];
// Settings and attendance changes after creation do not change the stored score.
setMode('bid_only');tables.GuildAttendance.push(['A','r2','E','Raid',date(-1),date(-1),'Alice',joined,'missed']);
assert(bid(id,'Alice',10).success);assert.equal(find(id)[9],'Alice');assert.equal(tables.GuildDKP[1][2],beforeA-10);assert.equal(tables.GuildDKP[2][2],beforeAnn+10);assert.equal(tables.GuildDKP[3][2],100);
assert.throws(()=>bid(id,'Ann',10),/приоритет/);assert.throws(()=>bid(id,'Alice',10),/приоритет/);assert.throws(()=>bid(id,'Bob',10));
assert(bid(id,'Ann',11).success);assert.equal(find(id)[9],'Ann');
assert.equal(ctx.handleGetGuildAuctionRating({guildId:'A',auctionId:id}).priority.entries.find(x=>x.nickname==='Alice').score,100);
// Rejoining invalidates the historical priority; larger bids are still allowed.
tables.GuildMembers[1][3]=date(-2);assert.throws(()=>bid(id,'Alice',11),/приоритет/);assert(bid(id,'Alice',12).success);tables.GuildMembers[1][3]=joined;
for(const [mode,high] of [['enhancement_high','Alice'],['enhancement_low','Ann'],['armor_high','Alice'],['armor_low','Ann'],['combined_high','Alice'],['combined_low','Ann']]){
  setMode(mode);const lot=create({item:'Mode '+mode}).id;const entries=JSON.parse(find(lot)[11]).priority.entries.sort((a,b)=>b.score-a.score);assert.equal(entries[0].nickname,high,mode);assert(entries[0].score>entries[1].score,mode);
}
setMode('armor_low');tables.PlayerItems[2][1]='{}';const missing=create({item:'Missing data'}).id;assert(bid(missing,'Ann',10).success);assert.throws(()=>bid(missing,'Alice',10),/приоритет/);assert(bid(missing,'Alice',11).success);
console.log('v18 equal-bid priority: default, seven opt-in modes, frozen scores, roster isolation, no self-ties, missing data, membership epochs, atomic refund and hold passed (mock)');
