const vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const uuid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',chunkSize=20,chunkCount=205,total=chunkSize*chunkCount;
const archive=[ctx.guildDkpArchiveHeaders_()];
for(let offset=0;offset<total;offset+=chunkSize){
  const entries=Array.from({length:chunkSize},(_,i)=>({type:'guild_manual_add',amount:1,operationId:'op-'+(offset+i)}));
  archive.push(['G1',uuid,'Alice',offset,JSON.stringify(entries)]);
}
const tail=[{type:'guild_manual_add',amount:0,operationId:'tail'}];
const balances=[['Nickname','GuildID','Balance','History','AccountUUID'],['Alice','G1',total,JSON.stringify([{type:'__dkp_archive_v18',count:total},...tail]),uuid]];
const index=[ctx.guildDkpArchiveIndexHeaders_()];
for(let i=0;i<chunkCount;i+=100){
  const part=archive.slice(i+1,Math.min(i+101,archive.length)).map((r,k)=>[r[3],i+k+2,chunkSize]);
  index.push([`G1|${uuid}`,'G1',uuid,'Alice',i/100,part[0][0],part[part.length-1][0]+part[part.length-1][2],JSON.stringify(part),'2026-12-03T00:00:00.000Z']);
}
const tables={GuildDkpHistoryArchive:archive,GuildDKP:balances,GuildDkpHistoryArchiveIndex:index};
const metrics={archiveBatchSizes:[],archiveDataRangeCalls:0};
function view(name){
  const data=tables[name];
  return {
    getLastRow:()=>data.length,
    getLastColumn:()=>data[0].length,
    getDataRange:()=>{if(name==='GuildDkpHistoryArchive')metrics.archiveDataRangeCalls++;return {getValues:()=>data.map(r=>r.slice())};},
    getRange:(row,col,height,width)=>({getValues:()=>{
      if(name==='GuildDkpHistoryArchive')metrics.archiveBatchSizes.push(height);
      return data.slice(row-1,row-1+height).map(r=>Array.from({length:width},(_,i)=>r[col-1+i]??''));
    }})
  };
}
const ss={getSheetByName:name=>tables[name]?view(name):null};
function audit(){const issues=[];ctx.guildDkpHistoryAudit_(ss,(...x)=>issues.push(x));return issues;}
let issues=audit();
assert.equal(issues.filter(x=>x[0]==='error').length,0);
assert.equal(metrics.archiveDataRangeCalls,0);
assert.deepEqual(metrics.archiveBatchSizes,[1,100,100,5]);
assert.equal(Math.max(...metrics.archiveBatchSizes),100);
// The audit also verifies index descriptor counts against the actual payload sizes.
const descriptors=JSON.parse(index[1][7]);descriptors[0][2]=19;index[1][7]=JSON.stringify(descriptors);
issues=audit();assert(issues.some(x=>x[1]==='STALE_DKP_ARCHIVE_INDEX_POINTER'));
descriptors[0][2]=20;index[1][7]=JSON.stringify(descriptors);
// Corrupt payload is reported as an invalid archive link without loading all payloads at once.
const original=archive[103][4];archive[103][4]='not-json';
issues=audit();assert(issues.some(x=>x[1]==='INVALID_DKP_ARCHIVE_LINK'));
archive[103][4]=original;
assert.equal(audit().filter(x=>x[0]==='error').length,0);
console.log('DKP archive audit: 205 chunks validated in bounded batches, no full data-range read, index count mismatch and corrupt payload detected (mock Sheets).');
