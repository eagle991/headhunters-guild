const vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const uuid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',count=100000,chunkSize=20;
const archive=[ctx.guildDkpArchiveHeaders_()],index=[ctx.guildDkpArchiveIndexHeaders_()];
for(let offset=0;offset<count;offset+=chunkSize){const rowNumber=archive.length+1;const items=Array.from({length:chunkSize},(_,j)=>({type:'guild_manual_add',amount:1,operationId:'op-'+(offset+j)}));archive.push(['G1',uuid,'LoadTester',offset,JSON.stringify(items)]);}
for(let i=0;i<archive.length-1;i+=100){const part=archive.slice(1+i,1+Math.min(i+100,archive.length-1)).map((r,k)=>[r[3],i+k+2,chunkSize]);index.push([`G1|${uuid}`,'G1',uuid,'LoadTester',Math.floor(i/100),part[0][0],part[part.length-1][0]+part[part.length-1][2],JSON.stringify(part),'2026-12-03T00:00:00.000Z']);}
const tail=[{type:'guild_manual_add',amount:1,operationId:'tail'}],balance=['LoadTester','G1',count+1,JSON.stringify([{type:'__dkp_archive_v18',count},...tail]),uuid];
const metrics={archiveFullReads:0,archiveMetadataReads:0,payloadRows:0,indexFindCalls:0,indexRowsRead:0};
const sheets={GuildDkpHistoryArchive:archive,GuildDkpHistoryArchiveIndex:index};
function sheet(name){const data=sheets[name];return {getLastRow:()=>data.length,getLastColumn:()=>data[0].length,getRange:(r,c,h,w)=>({getValues:()=>{if(name==='GuildDkpHistoryArchive'&&r===2&&c===1&&w===4)metrics.archiveMetadataReads++;if(name==='GuildDkpHistoryArchive'&&c===1&&w===5&&r>1)metrics.payloadRows+=h;if(name==='GuildDkpHistoryArchiveIndex'&&r>1)metrics.indexRowsRead+=h;return data.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,j)=>row[c-1+j]??''));},createTextFinder:key=>({matchEntireCell(){return this;},matchCase(){return this;},useRegularExpression(){return this;},findAll(){metrics.indexFindCalls++;return data.map((row,i)=>row[0]===key?{getRow:()=>i+1}:null).filter(Boolean);}})})};}
ctx.getSpreadsheet_=()=>({getSheetByName:n=>sheets[n]?sheet(n):null});
const started=Date.now();const page=ctx.guildDkpHistoryPageRead_(balance,50,String(count));const elapsed=Date.now()-started;
assert.equal(page.total,count+1);assert.equal(page.history.length,50);assert.equal(page.history[0].operationId,'op-99999');assert.equal(page.history[49].operationId,'op-99950');
assert.equal(metrics.archiveFullReads,0);assert.equal(metrics.archiveMetadataReads,0);assert.equal(metrics.payloadRows,3);assert.equal(metrics.indexFindCalls,1);assert.equal(metrics.indexRowsRead,50);
const report={fixtureEntries:count,archiveChunks:archive.length-1,indexRows:index.length-1,pageSize:50,archivePayloadRowsRead:metrics.payloadRows,archiveMetadataFullScans:metrics.archiveMetadataReads,indexRowsRead:metrics.indexRowsRead,elapsedMs:elapsed,mode:'synthetic mock Sheets; not Google Apps Script quota or latency test'};
console.log(JSON.stringify(report));
