const vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ctx=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const date='2026-01-01T00:00:00.000Z',a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const history=Array.from({length:40},(_,i)=>({type:'guild_manual_add',amount:1,date,reason:'x'.repeat(900),reference:i}));
assert(JSON.stringify(history).length>39000&&JSON.stringify(history).length<49000);
const tables={
 Users:[['Nickname','Password','Role','Date','Email','Status','LastLogin','AccountUUID'],['Alice','','Игрок',date,'','active','',a],['Bob','','Игрок',date,'','active','',b]],
 GuildMembers:[['GuildID','PlayerName','Role','JoinedAt','Permissions','AccountUUID'],['A','Alice','leader',date,'[]',a],['B','Bob','leader',date,'[]',b]],
 GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],['Alice','A',40,JSON.stringify(history),a],['Bob','B',900,'[]',b],['Alice','B',4,'[]',a]],
 GuildDkpHistoryArchive:[Array.from(ctx.guildDkpArchiveHeaders_())],
 GuildTransactions:[['GuildID','PlayerName','Amount','Type','Date','Reason']],GuildFinancialOperations:[Array.from(ctx.guildFinancialOperationHeaders_())]
};
const names=Object.keys(tables);const view=n=>({getSheetId:()=>names.indexOf(n),getDataRange:()=>({getValues:()=>tables[n].map(r=>r.slice())}),getLastRow:()=>tables[n].length,getLastColumn:()=>tables[n][0].length,getRange:(r,col,h,w)=>({getValues:()=>tables[n].slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,i)=>row[col-1+i]??''))})});
ctx.getSheet=n=>view(n);ctx.getSpreadsheet_=()=>({getSheetByName:n=>tables[n]?view(n):null});ctx.createResponse=x=>x;ctx.getGuildSettingsData=()=>({allow_negative_balance:false});ctx.createNotification=()=>{};
let mode='ok',calls=0;ctx.guildAtomicWrite_=requests=>{if(mode==='before')throw Error('before commit');calls++;for(const req of requests){const u=req.updateCells||req.appendCells,t=tables[names[u.start?.sheetId??u.sheetId]],vals=r=>Array.from(r.values,v=>v.userEnteredValue.numberValue??v.userEnteredValue.stringValue);if(req.updateCells)vals(u.rows[0]).forEach((v,i)=>t[u.start.rowIndex][u.start.columnIndex+i]=v);else for(const r of u.rows)t.push(vals(r));}if(mode==='after')throw Error('after commit');};
const make=()=>({guildId:'A',requester:'Alice',targetPlayer:'Alice',amount:1,reason:'r'.repeat(1000),operationId:crypto.randomUUID()});
const row=()=>tables.GuildDKP[1],arch=()=>tables.GuildDkpHistoryArchive;
const op=make();mode='before';assert.throws(()=>ctx.handleAdjustGuildDKP(op),/before commit/);assert.equal(row()[2],40);assert.equal(arch().length,1);assert.equal(calls,0);
mode='after';assert.throws(()=>ctx.handleAdjustGuildDKP(op),/after commit/);mode='ok';assert.equal(row()[2],41);assert(arch().length>1);assert.equal(ctx.handleAdjustGuildDKP(op).replayed,true);assert.equal(calls,1);
assert.equal(ctx.guildDkpHistoryRead_(row()).length,41);assert.equal(ctx.guildDkpHistoryRead_(row())[40].operationId,op.operationId);assert.deepEqual(JSON.parse(JSON.stringify(ctx.guildDkpHistoryRead_(row()).slice(0,40))),history);
const count=arch().length;for(let i=0;i<45;i++)assert(ctx.handleAdjustGuildDKP(make()).success);assert.equal(row()[2],86);assert(arch().length>count);assert(row()[3].length<=40000);assert(arch().slice(1).every(r=>r[4].length<=49000));
let all=ctx.guildDkpHistoryRead_(row());assert.equal(all.length,86);assert.equal(new Set(Array.from(all.slice(40),h=>h.operationId)).size,46);assert.equal(all.reduce((s,h)=>s+h.amount,0),86);
const personal=ctx.handleGetGuildDKP({guildId:'A',requester:'Alice'});assert.equal(personal.data.history.length,86);assert(!personal.data.history.some(h=>h.type==='__dkp_archive_v18'));
// Same account in a different guild, and unrelated account history, cannot be mixed.
const foreign=['B',a,'Alice',0,JSON.stringify([{type:'foreign',amount:7}])];arch().push(foreign);tables.GuildDKP[3][3]=JSON.stringify([{type:'__dkp_archive_v18',count:1},{type:'foreign_tail',amount:1}]);assert.equal(ctx.guildDkpHistoryRead_(row()).length,86);assert.equal(ctx.guildDkpHistoryRead_(tables.GuildDKP[3]).length,2);assert.equal(ctx.guildDkpHistoryRead_(tables.GuildDKP[2]).length,0);
const audit=()=>{const issues=[];ctx.guildDkpHistoryAudit_(ctx.getSpreadsheet_(),(...x)=>issues.push(x));return issues;};assert.equal(audit().length,0);
// Physical row order is not identity: reordering archive chunks does not change reconstruction.
arch().splice(1,arch().length-1,...arch().slice(1).reverse());assert.equal(ctx.guildDkpHistoryRead_(row()).length,86);
const i=arch().findIndex(r=>r[0]==='A'),saved=arch().splice(i,1)[0];assert.throws(()=>ctx.guildDkpHistoryRead_(row()),/архив|архива/);assert(audit().some(x=>x[1]==='INVALID_DKP_ARCHIVE_LINK'));arch().splice(i,0,saved);
arch().push(saved.slice());assert.throws(()=>ctx.guildDkpHistoryRead_(row()),/последовательность|архив/);arch().pop();
const original=row()[3];row()[3]='[]';assert(audit().some(x=>x[1]==='INVALID_DKP_ARCHIVE_LINK'));row()[3]=original;
arch().push(['A',c,'Ghost',0,'[{"type":"x"}]']);assert(audit().some(x=>x[1]==='ORPHAN_DKP_ARCHIVE_CHUNK'));arch().pop();
const before=calls;assert.throws(()=>ctx.guildDkpHistoryRead_(['Alice','A',86,original,c]),/архив/);assert.equal(calls,before);assert.equal(audit().length,0);
console.log('TEST 35 DKP history: rollover across multiple chunks, exact reconstruction, atomic failure and lost response, no duplicate operation, UUID/guild isolation, reordered rows, missing/duplicate/orphan chunks, audit and client history passed (mock).');
