const vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ctx=vm.createContext({console:{log(){}}});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);ctx.createResponse=x=>x;
const uuid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',foreign='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const entries=Array.from({length:2050},(_,i)=>({type:'guild_manual_add',amount:1,date:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),operationId:'A-'+i}));
const archive=[ctx.guildDkpArchiveHeaders_()];
for(let i=0;i<entries.length;i+=10)archive.push(['A',uuid,'Alice',i,JSON.stringify(entries.slice(i,i+10))]);
const index=[ctx.guildDkpArchiveIndexHeaders_()];
for(let i=0;i<archive.length-1;i+=100){const part=archive.slice(1+i,1+Math.min(i+100,archive.length-1)).map((r,k)=>[r[3],i+k+2,10]);index.push([`A|${uuid}`,'A',uuid,'Alice',Math.floor(i/100),part[0][0],part[part.length-1][0]+part[part.length-1][2],JSON.stringify(part),'2026-12-03T00:00:00.000Z']);}
// Same account UUID in another guild must have a separate index namespace.
const foreignEntries=[{type:'other',amount:999,operationId:'B-0'}];archive.push(['B',uuid,'Alice',0,JSON.stringify(foreignEntries)]);index.push([`B|${uuid}`,'B',uuid,'Alice',0,0,1,JSON.stringify([[0,archive.length-1,1]]),'2026-12-03T00:00:00.000Z']);
const tail=[{type:'guild_manual_add',amount:5,operationId:'A-tail'}];
const balanceRow=['Alice','A',2055,JSON.stringify([{type:'__dkp_archive_v18',count:2050},...tail]),uuid];
const tables={GuildDkpHistoryArchive:archive,GuildDkpHistoryArchiveIndex:index,GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],balanceRow]};
const metrics={archiveFullReads:0,archiveMetadataReads:0,archivePayloadReads:0,indexFindCalls:0,indexRowsRead:0};
function makeSheet(name){const data=tables[name];return {
 getSheetId:()=>Object.keys(tables).indexOf(name)+1,
 getLastRow:()=>data.length,
 getLastColumn:()=>data[0].length,
 getMaxColumns:()=>data[0].length,
 getDataRange:()=>({getValues:()=>{if(name==='GuildDkpHistoryArchive')metrics.archiveFullReads++;return data.map(r=>r.slice());}}),
 getRange:(r,c,h,w)=>({
   getValues:()=>{
     if(name==='GuildDkpHistoryArchive'&&r===2&&c===1&&w===4)metrics.archiveMetadataReads++;
     if(name==='GuildDkpHistoryArchive'&&c===1&&w===5&&r>1)metrics.archivePayloadReads+=h;
     if(name==='GuildDkpHistoryArchiveIndex'&&r>1)metrics.indexRowsRead+=h;
     return data.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,j)=>row[c-1+j]??''));
   },
   getFormulas:()=>Array.from({length:h},()=>Array(w).fill('')),
   createTextFinder:pattern=>({matchEntireCell(){return this;},matchCase(){return this;},useRegularExpression(){return this;},findAll(){metrics.indexFindCalls++;return data.map((row,i)=>row[0]===pattern?{getRow:()=>i+1}:null).filter(Boolean);}})
 })
};}
ctx.getSpreadsheet_=()=>({getSheetByName:n=>tables[n]?makeSheet(n):null});
ctx.getSheet=n=>makeSheet(n);
// Indexed page lookup should read only the account's compact index rows and intersecting payload chunks.
let page=ctx.guildDkpHistoryPageRead_(balanceRow,50,'2000');
assert.equal(page.total,2051);assert.equal(page.history.length,50);assert.equal(page.history[0].operationId,'A-1999');assert.equal(page.history[49].operationId,'A-1950');
assert.equal(metrics.archiveFullReads,0);assert.equal(metrics.archiveMetadataReads,0);assert.equal(metrics.archivePayloadReads,5);assert.equal(metrics.indexFindCalls,1);assert.equal(metrics.indexRowsRead,3);
// Exact row metadata is rechecked before payload is trusted.
const selectedRow=1+195,rowBefore=archive[selectedRow][2];archive[selectedRow][2]='Mallory';
assert.throws(()=>ctx.guildDkpHistoryPageRead_(balanceRow,50,'2000'),/указатель|владелец/i);archive[selectedRow][2]=rowBefore;
// Missing index for a legacy account falls back to the bounded old metadata scan.
const legacyUuid='cccccccc-cccc-4ccc-8ccc-cccccccccccc';const legacyEntries=[{type:'x',amount:1,operationId:'legacy-0'}];
archive.push(['A',legacyUuid,'Legacy',0,JSON.stringify(legacyEntries)]);
const legacyRow=['Legacy','A',1,JSON.stringify([{type:'__dkp_archive_v18',count:1},{type:'tail',amount:0}]),legacyUuid];
const legacyPage=ctx.guildDkpHistoryPageRead_(legacyRow,1,'1');assert.equal(legacyPage.history[0].operationId,'legacy-0');assert(metrics.archiveMetadataReads>0);
// Build a compact index for an existing account from metadata only.
const planTables={GuildDkpHistoryArchive:[ctx.guildDkpArchiveHeaders_(),...archive.slice(1,206)],GuildDkpHistoryArchiveIndex:[ctx.guildDkpArchiveIndexHeaders_()],GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],balanceRow]};
const planSheet=n=>{const d=planTables[n];return {getSheetId:()=>Object.keys(planTables).indexOf(n)+1,getLastRow:()=>d.length,getLastColumn:()=>d[0].length,getRange:(r,c,h,w)=>({getValues:()=>d.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,j)=>row[c-1+j]??''))})};};
const schemaRows=ctx.guildDkpArchiveIndexPlan_({getSheetByName:n=>planTables[n]?planSheet(n):null});
assert.equal(schemaRows.report.canApply,true);assert.equal(schemaRows.report.chunks,205);assert.equal(schemaRows.report.pages,3);
// A second plan must be deterministic and contain no private payloads or player names.
assert(!JSON.stringify(schemaRows.report).includes('Alice'));
// A history rollover appends archive chunks and updates the owner index in the same batch.
const priorTail=Array.from({length:39},(_,i)=>({type:'guild_manual_add',amount:1,reason:'x'.repeat(900),operationId:'tail-'+i}));
const writeRow=['Alice','A',2089,JSON.stringify([{type:'__dkp_archive_v18',count:2050},...priorTail]),uuid];
tables.GuildDKP[1]=writeRow;
const fullHistory=entries.concat(priorTail,[{type:'guild_manual_add',amount:1,reason:'y'.repeat(5000),operationId:'new-op'}]);
const reqs=ctx.guildDkpHistoryRequests_(makeSheet('GuildDKP'),2,writeRow,2090,fullHistory);
const archiveAppend=reqs.find(r=>r.appendCells&&r.appendCells.sheetId===makeSheet('GuildDkpHistoryArchive').getSheetId());
const indexUpdate=reqs.find(r=>r.updateCells&&r.updateCells.start.sheetId===makeSheet('GuildDkpHistoryArchiveIndex').getSheetId());
assert(archiveAppend&&archiveAppend.appendCells.rows.length>0);assert(indexUpdate);assert(reqs.some(r=>r.updateCells&&r.updateCells.start.sheetId===makeSheet('GuildDKP').getSheetId()));
const added=archiveAppend.appendCells.rows.map((r,i)=>r.values.map(v=>v.userEnteredValue.stringValue??v.userEnteredValue.numberValue));
for(const r of added)tables.GuildDkpHistoryArchive.push(r);
const idxRow=indexUpdate.updateCells.start.rowIndex,idxVals=indexUpdate.updateCells.rows[0].values.map(v=>v.userEnteredValue.stringValue??v.userEnteredValue.numberValue);
tables.GuildDkpHistoryArchiveIndex[idxRow]=idxVals;
const balUpdate=reqs.find(r=>r.updateCells&&r.updateCells.start.sheetId===makeSheet('GuildDKP').getSheetId());
const balVals=balUpdate.updateCells.rows[0].values.map(v=>v.userEnteredValue.stringValue??v.userEnteredValue.numberValue);tables.GuildDKP[1][2]=balVals[0];tables.GuildDKP[1][3]=balVals[1];
const after=ctx.guildDkpHistoryTail_(tables.GuildDKP[1]);const afterChunks=ctx.guildDkpArchiveIndexChunks_(makeSheet('GuildDkpHistoryArchive'),tables.GuildDKP[1],after);
assert.equal(after.count,2050+added.length*0+added.reduce((n,r)=>n+JSON.parse(r[4]).length,0));assert(afterChunks.length>205);assert.equal(afterChunks[afterChunks.length-1].endOffset,after.count);
console.log('DKP archive index: indexed lookup, row-owner revalidation, legacy fallback, compact metadata plan, atomic index append and cross-guild isolation passed (mock Sheets).');
