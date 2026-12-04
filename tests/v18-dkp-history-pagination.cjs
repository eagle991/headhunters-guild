const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);ctx.createResponse=x=>x;
const uuid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',foreign='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const entries=Array.from({length:100},(_,i)=>({type:'guild_manual_add',amount:i+1,date:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),reason:'operation '+i,operationId:'op-'+i}));
const chunks=[];for(let offset=0;offset<80;offset+=20)chunks.push(['A',uuid,'Alice',offset,JSON.stringify(entries.slice(offset,offset+20))]);
const tail=entries.slice(80);
const balanceRow=['Alice','A',5050,JSON.stringify([{type:'__dkp_archive_v18',count:80},...tail]),uuid];
const tables={GuildDkpHistoryArchive:[ctx.guildDkpArchiveHeaders_(),...chunks,['B',uuid,'Alice',0,JSON.stringify([{type:'foreign',amount:999}])]],GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],balanceRow]};
let payloadReads=[];let fullPayloadReads=0;
const sheet=name=>({
 getLastRow:()=>tables[name].length,
 getLastColumn:()=>tables[name][0].length,
 getDataRange:()=>({getValues:()=>tables[name].map(r=>r.slice())}),
 getRange:(row,col,height,width)=>({getValues:()=>{
   if(col===5&&row>1){for(let k=0;k<height;k++)payloadReads.push(row+k);return tables[name].slice(row-1,row-1+height).map(r=>[r[4]]);}
   if(row===1&&col===1&&height===1)return [tables[name][0].slice(0,width)];
   if(row===2&&col===1&&width===4)return tables[name].slice(1,1+height).map(r=>r.slice(0,4));
   if(row===1&&col===1&&width===tables[name][0].length&&height===tables[name].length){fullPayloadReads++;return tables[name].map(r=>r.slice());}
   throw new Error('Unexpected range '+[row,col,height,width].join(','));
 }})
});
ctx.getSpreadsheet_=()=>({getSheetByName:n=>tables[n]?sheet(n):null});
ctx.getSheet=n=>sheet(n);
// Newest page returns only the two archive chunks intersecting the page, plus the current tail.
let page=ctx.guildDkpHistoryPageRead_(balanceRow,50,null);
assert.equal(page.total,100);assert.equal(page.history.length,50);assert.equal(page.history[0].operationId,'op-99');assert.equal(page.history[49].operationId,'op-50');assert.equal(page.cursor,'50');assert.equal(page.hasMore,true);
assert.equal(payloadReads.length,2);assert.deepEqual(payloadReads,[4,5]);assert.equal(fullPayloadReads,0);
// Older page fetches only the three required chunks and returns chronological continuity newest-first.
payloadReads=[];page=ctx.guildDkpHistoryPageRead_(balanceRow,50,page.cursor);
assert.equal(page.history.length,50);assert.equal(page.history[0].operationId,'op-49');assert.equal(page.history[49].operationId,'op-0');assert.equal(page.cursor,null);assert.equal(page.hasMore,false);
assert.equal(payloadReads.length,3);assert.deepEqual(payloadReads,[2,3,4]);assert.equal(fullPayloadReads,0);
// A second guild with the same account UUID is never mixed into this history.
tables.GuildDkpHistoryArchive.push(['B',uuid,'Alice',0,JSON.stringify([{type:'other-guild',amount:7}])]);
assert.equal(ctx.guildDkpHistoryPageRead_(balanceRow,3,null).history[0].operationId,'op-99');
// Small non-archived histories work without an archive sheet.
const small=['Alice','A',3,JSON.stringify(entries.slice(0,3)),uuid];
ctx.getSpreadsheet_=()=>({getSheetByName:()=>null});
page=ctx.guildDkpHistoryPageRead_(small,2,null);assert.deepEqual(JSON.parse(JSON.stringify(page.history.map(x=>x.operationId))),['op-2','op-1']);assert.equal(page.cursor,'1');
assert.throws(()=>ctx.guildDkpHistoryPageRead_(small,0,null),/размер страницы/);
assert.throws(()=>ctx.guildDkpHistoryPageRead_(small,2,'bad'),/курсор/);
assert.throws(()=>ctx.guildDkpHistoryPageRead_(small,2,4),/курсор/);
// A missing chunk or changed owner blocks the requested page instead of returning incomplete data.
ctx.getSpreadsheet_=()=>({getSheetByName:n=>tables[n]?sheet(n):null});
const saved=tables.GuildDkpHistoryArchive.splice(2,1)[0];
assert.throws(()=>ctx.guildDkpHistoryPageRead_(balanceRow,50,'50'),/последовательность|Неполный архив|Повреждены записи/);
tables.GuildDkpHistoryArchive.splice(2,0,saved);
const old= tables.GuildDkpHistoryArchive[1][2];tables.GuildDkpHistoryArchive[1][2]='Mallory';
assert.throws(()=>ctx.guildDkpHistoryPageRead_(balanceRow,50,'50'),/последовательность/);
tables.GuildDkpHistoryArchive[1][2]=old;
// Compatibility endpoint derives the account from the authenticated requester and returns a bounded page.
ctx.guildLegacyBalanceRows_=id=>{assert.equal(id,'A');return [{nickname:'Alice',balance:5050,historyRow:balanceRow}]};
const response=ctx.handleGuildLegacyPlayerDKP({guildId:'A',requester:'Alice',limit:10});
assert.equal(response.success,true);assert.equal(response.data.history.length,10);assert.equal(response.data.historyTotal,100);assert.equal(response.data.history[0].operationId,'op-99');
const client=fs.readFileSync(path.join(__dirname,'../js/dkp.js'),'utf8');
assert.match(client,/loadMoreDkpHistory/);assert.match(client,/historyCursor/);assert.match(client,/Загрузить ещё/);
// UI appends pages without discarding prior rows and sends the opaque cursor on retry.
const elements={myDkpHistory:{innerHTML:'',innerText:''},myDkpBalance:{innerText:''},userDkpBadge:{innerText:''},loadMoreDkpHistory:{disabled:false,textContent:''}};
let requests=[];const ui=vm.createContext({window:{},currentUser:'Alice',myDkpData:null,document:{getElementById:id=>elements[id]||null},escapeHtml:x=>String(x),apiRequest:async payload=>{requests.push({...payload});return {json:async()=>payload.action==='getPlayerDkpInfo'?({success:true,data:{total:5050,frozen:0,available:5050,activeBids:[]}}):({success:true,data:{balance:5050,history:payload.cursor?entries.slice(30,40).reverse():entries.slice(40,50).reverse(),historyTotal:100,historyCursor:payload.cursor?'30':'40',historyHasMore:true}})}} ,loadFrozenDkpInfo:()=>{},console});
vm.runInContext(client,ui);
(async()=>{
 await ui.loadMyDkp();const historyRequests=()=>requests.filter(x=>x.action==='getPlayerDKP');assert.equal(historyRequests()[0].limit,50);assert.equal(ui.window._currentDkpHistory.length,10);assert.match(elements.myDkpHistory.innerHTML,/Загрузить ещё/);await ui.loadMoreDkpHistory();assert.equal(historyRequests()[1].cursor,'40');assert.equal(ui.window._currentDkpHistory.length,20);assert.equal(ui.window._currentDkpHistory[0].operationId,'op-49');assert.equal(ui.window._currentDkpHistory[19].operationId,'op-30');
 // A late response from an earlier refresh must not overwrite the newest refresh.
 const raceElements={myDkpHistory:{innerHTML:''},myDkpBalance:{innerText:''},userDkpBadge:{innerText:''}};const pending=[];
 const race=vm.createContext({window:{},currentUser:'Alice',document:{getElementById:id=>raceElements[id]||null},escapeHtml:x=>String(x),apiRequest:()=>new Promise(resolve=>pending.push(resolve)),console});vm.runInContext(client,race);race.loadFrozenDkpInfo=()=>{};
 const stale=race.loadMyDkp(),fresh=race.loadMyDkp();
 pending[1]({json:async()=>({success:true,data:{balance:222,history:[{type:'guild_manual_add',amount:2,date:entries[0].date,operationId:'fresh'}],historyTotal:1,historyCursor:null,historyHasMore:false}})});await fresh;
 pending[0]({json:async()=>({success:true,data:{balance:111,history:[{type:'guild_manual_add',amount:1,date:entries[0].date,operationId:'stale'}],historyTotal:1,historyCursor:null,historyHasMore:false}})});await stale;
 assert.equal(raceElements.myDkpBalance.innerText,'222');assert.equal(race.window._currentDkpHistory[0].operationId,'fresh');
 console.log('DKP history UI page append, cursor retry and stale-response guard passed (mock DOM).');
})().catch(e=>{console.error(e);process.exitCode=1});
console.log('DKP history pagination: newest-first cursors, metadata-only scan, bounded payload reads, UUID/guild isolation, malformed archive rejection, legacy endpoint and UI load-more passed (mock).');
