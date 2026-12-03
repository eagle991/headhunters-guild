const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const ctx=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const time='2026-01-01T00:00:00Z';
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',d='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const id=()=>crypto.randomUUID();
const tables={GuildMembers:[['GuildID','PlayerName','Role','JoinedAt','Permissions'],['A','Alice','leader',time,'[]'],['A','Ann','member',time,'[]'],['B','Bob','leader',time,'[]']],GuildDKP:[['Nickname','GuildID','Balance','History'],['Alice','A',100,'[]'],['Ann','A',100,'[]'],['Bob','B',100,'[]']],Guilds:[['ID','Name','Leader','Description','Icon','CreatedAt','DKP'],['A','A','Alice','','',time,50],['B','B','Bob','','',time,0]],GuildTransactions:[['GuildID','PlayerName','Amount','Type','Date','Reason']],GuildFinancialOperations:[Array.from(ctx.guildFinancialOperationHeaders_())]};
const names=Object.keys(tables),view=n=>({getSheetId:()=>names.indexOf(n),getDataRange:()=>({getValues:()=>tables[n].map(r=>r.slice())})});
ctx.getSheet=n=>view(n);ctx.createResponse=x=>x;ctx.getGuildSettingsData=()=>({allow_negative_balance:false});ctx.createNotification=()=>{};
let batches=0,mode='ok';ctx.guildAtomicWrite_=requests=>{
  if(mode==='before')throw Error('Network failed before commit');
  batches++;
  for(const req of requests){const u=req.updateCells||req.appendCells;const t=tables[names[u.start?.sheetId??u.sheetId]];const values=row=>Array.from(row.values,v=>v.userEnteredValue.numberValue??v.userEnteredValue.stringValue);
    if(req.updateCells){const row=t[u.start.rowIndex];values(u.rows[0]).forEach((v,i)=>row[u.start.columnIndex+i]=v);}else for(const row of u.rows)t.push(values(row));}
  if(mode==='after')throw Error('Network failed after commit');
};
const adjust={guildId:'A',requester:'Alice',targetPlayer:'Ann',amount:5,reason:'Raid adjustment',operationId:id()};
assert.throws(()=>ctx.handleAdjustGuildDKP({...adjust,operationId:undefined}),/идентификатор/);assert.equal(batches,0);
mode='after';assert.throws(()=>ctx.handleAdjustGuildDKP(adjust),/after commit/);assert.equal(tables.GuildDKP[2][2],105);assert.equal(tables.GuildTransactions.length,2);assert.equal(tables.GuildFinancialOperations.length,2);assert.equal(JSON.parse(tables.GuildDKP[2][3])[0].operationId,adjust.operationId);
mode='ok';let r=ctx.handleAdjustGuildDKP({...adjust,operationId:adjust.operationId.toUpperCase()});assert(r.success&&r.replayed&&r.operationId===adjust.operationId);assert.equal(batches,1);
for(const changed of [{amount:6},{targetPlayer:'Alice'},{reason:'changed'},{guildId:'B',requester:'Bob',targetPlayer:'Bob'}])assert.throws(()=>ctx.handleAdjustGuildDKP({...adjust,...changed}),/использован/);
assert.equal(batches,1);assert.equal(tables.GuildDKP[3][2],100);
const retry={...adjust,operationId:id(),amount:-10};mode='before';assert.throws(()=>ctx.handleAdjustGuildDKP(retry),/before commit/);assert.equal(tables.GuildDKP[2][2],105);mode='ok';assert(ctx.handleAdjustGuildDKP(retry).success);assert.equal(tables.GuildDKP[2][2],95);assert(ctx.handleAdjustGuildDKP(retry).replayed);
const donation={guildId:'A',playerName:'Alice',amount:20,operationId:id()};mode='after';assert.throws(()=>ctx.handleDonateToGuild(donation),/after commit/);mode='ok';assert(ctx.handleDonateToGuild(donation).replayed);assert.equal(tables.GuildDKP[1][2],80);assert.equal(tables.Guilds[1][6],70);assert.equal(tables.Guilds[2][6],0);assert.equal(batches,3);
assert.throws(()=>ctx.handleDonateToGuild({...donation,operationId:adjust.operationId}),/использован/);assert(!ctx.handleDonateToGuild({...donation,operationId:id(),amount:200}).success);assert.equal(batches,3);
const old=ctx.guildMembership_;ctx.guildMembership_=nick=>{const m=old(nick);if(!m)return m;return [...m,nick==='Alice'?a:nick==='Ann'?d:b];};assert.throws(()=>ctx.handleAdjustGuildDKP(adjust),/использован/);ctx.guildMembership_=old;
// Duplicate receipt or damaged header fails closed, not another debit.
tables.GuildFinancialOperations.push(tables.GuildFinancialOperations[1].slice());assert.throws(()=>ctx.handleAdjustGuildDKP(adjust),/Неоднозначная/);tables.GuildFinancialOperations.pop();tables.GuildFinancialOperations[0][0]='bad';assert.throws(()=>ctx.handleDonateToGuild({...donation,operationId:id()}),/схема/);assert.equal(batches,3);
// Browser transport: lost reply, reload, exact retry, concurrent click, changed intent and new operation after acknowledgment.
(async()=>{
const storage=new Map(),sent=[];let fail=true,allow=false,hold=null;
const make=()=>{const c=vm.createContext({APP_VERSION:'18.0-test38',currentUser:'Alice',crypto:{randomUUID:id},SCRIPT_URL:'test',localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},confirm:()=>allow,fetch:async(url,{body})=>{const p=JSON.parse(body);if(p.action==='getVersion')return {json:async()=>({success:true,version:'18.0-test38'})};sent.push(p);if(hold)await hold;if(fail)throw Error('lost');return {json:async()=>({success:true,operationId:p.operationId})};}});vm.runInContext(fs.readFileSync('js/api.js','utf8'),c);return c;};
const p={action:'adjustGuildDKP',guildId:'A',requester:'Alice',targetPlayer:'Ann',amount:5,reason:'Raid adjustment'};
let c=make();await assert.rejects(c.requestGuildFinancialOperation(p),/lost/);const first=sent.at(-1).operationId;assert.equal(storage.size,1);c=make();await assert.rejects(c.requestGuildFinancialOperation({...p,amount:6}),/сохранена/);assert.equal(sent.length,1);fail=false;assert((await c.requestGuildFinancialOperation(p)).success);assert.equal(sent.at(-1).operationId,first);assert.equal(storage.size,0);
let resolve;hold=new Promise(r=>resolve=r);const pending=c.requestGuildFinancialOperation(p);await assert.rejects(c.requestGuildFinancialOperation(p),/отправляется/);resolve();await pending;hold=null;assert.notEqual(sent.at(-1).operationId,first);assert.equal(storage.size,0);
console.log('Financial operation IDs: commit/lost reply, precommit failure, replay, changed payload and cross-guild collision, UUID binding, donation treasury, malformed journal, reload and overlapping click (mock).');
})().catch(e=>{console.error(e);process.exitCode=1;});
