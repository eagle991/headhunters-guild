const vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console:{log(){}}});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const uuid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const archived=Array.from({length:100},(_,i)=>({type:'guild_manual_add',amount:1,operationId:'arch-'+i,date:'2026-01-01T00:00:00.000Z'}));
const tail=Array.from({length:39},(_,i)=>({type:'guild_manual_add',amount:1,reason:'x'.repeat(900),operationId:'tail-'+i,date:'2026-01-02T00:00:00.000Z'}));
const row=['Alice','A',139,JSON.stringify([{type:'__dkp_archive_v18',count:100},...tail]),uuid];
const tables={GuildDkpHistoryArchive:[ctx.guildDkpArchiveHeaders_(),['A',uuid,'Alice',0,JSON.stringify(archived)]],GuildDkpHistoryArchiveIndex:[ctx.guildDkpArchiveIndexHeaders_(),['A|'+uuid,'A',uuid,'Alice',0,0,100,JSON.stringify([[0,2,100]]),'2026-12-04T00:00:00.000Z']],GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],row.slice()]};
const names=Object.keys(tables),metrics={archivePayloadReads:0,archiveFullReads:0,archiveMetadataReads:0,indexFinds:0};
function sheet(name){const data=tables[name];return {getSheetId:()=>names.indexOf(name)+1,getLastRow:()=>data.length,getLastColumn:()=>data[0].length,getDataRange:()=>({getValues:()=>{if(name==='GuildDkpHistoryArchive')metrics.archiveFullReads++;return data.map(r=>r.slice());}}),getRange:(r,c,h,w)=>({getValues:()=>{if(name==='GuildDkpHistoryArchive'&&c===5)metrics.archivePayloadReads+=h;if(name==='GuildDkpHistoryArchive'&&c===1&&w===4)metrics.archiveMetadataReads+=h;return data.slice(r-1,r-1+h).map(x=>Array.from({length:w},(_,j)=>x[c-1+j]??''));},createTextFinder:pattern=>({matchEntireCell(){return this;},matchCase(){return this;},useRegularExpression(){return this;},findAll(){if(name==='GuildDkpHistoryArchiveIndex')metrics.indexFinds++;return data.slice(r-1,r-1+h).map((x,i)=>x[c-1]===pattern?{getRow:()=>r+i}:null).filter(Boolean);}})});}}
ctx.getSheet=n=>sheet(n);ctx.getSpreadsheet_=()=>({getSheetByName:n=>tables[n]?sheet(n):null});
const entry={type:'guild_auction_refund',amount:5,reason:'y'.repeat(5000),auctionId:'LOT-1',date:'2026-12-04T00:00:00.000Z'};
const requests=ctx.guildDkpHistoryAppendRequests_(sheet('GuildDKP'),2,row,144,[entry]);
assert.equal(metrics.archiveFullReads,0);assert.equal(metrics.archivePayloadReads,0);assert(metrics.archiveMetadataReads>=1);assert(metrics.indexFinds>=1);
const append=requests.find(x=>x.appendCells&&x.appendCells.sheetId===sheet('GuildDkpHistoryArchive').getSheetId());
assert(append&&append.appendCells.rows.length>0);assert(requests.some(x=>x.updateCells&&x.updateCells.start.sheetId===sheet('GuildDkpHistoryArchiveIndex').getSheetId()));
function decode(v){return v.map(x=>x.userEnteredValue.stringValue??x.userEnteredValue.numberValue??'');}
for(const req of requests){const u=req.appendCells||req.updateCells;if(req.appendCells)tables[names[u.sheetId-1]].push(...u.rows.map(r=>decode(r.values)));else u.rows.forEach((r,i)=>decode(r.values).forEach((v,j)=>tables[names[u.start.sheetId-1]][u.start.rowIndex+i][u.start.columnIndex+j]=v));}
const updated=tables.GuildDKP[1],all=ctx.guildDkpHistoryRead_(updated);assert.equal(all.length,140);assert.equal(all[0].operationId,'arch-0');assert.equal(all.at(-1).auctionId,'LOT-1');assert.equal(updated[2],144);
console.log('DKP append fast path passed (mock Sheets).');
