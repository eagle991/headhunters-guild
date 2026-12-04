const vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ctx=vm.createContext({console:{log(){}}});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const uuid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sheetId='REPLACE_WITH_TEST_SPREADSHEET_ID';
const history=Array.from({length:250},(_,i)=>({type:'guild_manual_add',amount:1,operationId:'h-'+i}));
const chunks=[];for(let i=0;i<history.length;i+=10)chunks.push(['G1',uuid,'Alice',i,JSON.stringify(history.slice(i,i+10))]);
const tables={
 GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],['Alice','G1',250,JSON.stringify([{type:'__dkp_archive_v18',count:250},{type:'tail',amount:0}]),uuid]],
 GuildDkpHistoryArchive:[ctx.guildDkpArchiveHeaders_(),...chunks],
 GuildDkpHistoryArchiveIndex:[ctx.guildDkpArchiveIndexHeaders_()]
};
const ids={GuildDKP:1,GuildDkpHistoryArchive:2,GuildDkpHistoryArchiveIndex:3};
function view(name){const d=tables[name];return {getSheetId:()=>ids[name],getLastRow:()=>d.length,getLastColumn:()=>d[0].length,getMaxColumns:()=>d[0].length,getRange:(r,c,h,w)=>({getValues:()=>d.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,i)=>row[c-1+i]??'')),getFormulas:()=>Array.from({length:h},()=>Array(w).fill(''))}),getDataRange:()=>({getValues:()=>d.map(r=>r.slice()),getFormulas:()=>d.map(r=>r.map(()=>''))})};}
const ss={getId:()=>sheetId,getSheetByName:n=>tables[n]?view(n):null,getSheets:()=>Object.keys(tables).map(view)};
const props=new Map([['V18_MIGRATION_PAUSE',sheetId]]);let writes=0;
ctx.SHEET_ID=sheetId;ctx.SpreadsheetApp={openById:()=>ss,flush(){}};ctx.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})};ctx.ScriptApp={getProjectTriggers:()=>[]};
ctx.PropertiesService={getScriptProperties:()=>({getProperty:k=>props.has(k)?props.get(k):null,deleteProperty:k=>props.delete(k),setProperty:(k,v)=>props.set(k,v),getProperties:()=>Object.fromEntries(props)})};
ctx.Utilities={DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg,value)=>Array.from(crypto.createHash('sha256').update(value).digest(),x=>x>127?x-256:x)};
ctx.Sheets={Spreadsheets:{batchUpdate:({requests},id)=>{assert.equal(id,sheetId);writes++;for(const req of requests){const target=Object.keys(ids).find(n=>ids[n]===(req.appendCells?.sheetId??req.updateCells?.start?.sheetId));assert(target);if(req.appendCells){for(const rr of req.appendCells.rows)tables[target].push(rr.values.map(v=>v.userEnteredValue.stringValue??v.userEnteredValue.numberValue));}else if(req.updateCells){const u=req.updateCells,rr=u.start.rowIndex,cc=u.start.columnIndex;u.rows[0].values.forEach((v,i)=>tables[target][rr][cc+i]=v.userEnteredValue.stringValue??v.userEnteredValue.numberValue);}}}}};
ctx.getSpreadsheet_=()=>ss;
const before=JSON.stringify(tables);
const preview=ctx.previewGuildDkpArchiveIndexV18();assert.equal(preview.canApply,true);assert.equal(preview.accounts,1);assert.equal(preview.chunks,25);assert.equal(preview.pages,1);assert.equal(preview.createdPages,1);assert.equal(writes,0);assert.equal(JSON.stringify(tables),before);assert(!JSON.stringify(preview).includes('Alice'));
assert.throws(()=>ctx.prepareGuildDkpArchiveIndexV18(),/V18_DKP_ARCHIVE_INDEX_CONFIRM/);assert.equal(writes,0);
props.set('V18_DKP_ARCHIVE_INDEX_CONFIRM',preview.confirmation);const applied=ctx.prepareGuildDkpArchiveIndexV18();assert.equal(applied.applied,true);assert.equal(writes,1);assert.equal(tables.GuildDkpHistoryArchiveIndex.length,2);
assert.equal(ctx.previewGuildDkpArchiveIndexV18().createdPages,0);assert.equal(ctx.previewGuildDkpArchiveIndexV18().requestCount,0);
// A stale confirmation is rejected if archive metadata changes after preview.
const stale=ctx.previewGuildDkpArchiveIndexV18();tables.GuildDkpHistoryArchive[1][2]='Mallory';props.set('V18_DKP_ARCHIVE_INDEX_CONFIRM',stale.confirmation);assert.throws(()=>ctx.prepareGuildDkpArchiveIndexV18(),/заблокирована|V18_DKP_ARCHIVE_INDEX_CONFIRM/);assert.equal(writes,1);tables.GuildDkpHistoryArchive[1][2]='Alice';
// A conflicting existing index is fail-closed and never overwritten.
tables.GuildDkpHistoryArchiveIndex[1][7]='[]';assert.equal(ctx.previewGuildDkpArchiveIndexV18().canApply,false);assert.equal(writes,1);
console.log('DKP index migration: read-only preview, explicit confirmation, one-batch build, repeat no-op, stale snapshot rejection and conflicting index blocked (mock Sheets).');
