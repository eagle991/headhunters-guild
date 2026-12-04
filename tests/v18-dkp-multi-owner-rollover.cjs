const vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console:{log(){}}});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const initial=nick=>Array.from({length:45},(_,i)=>({type:'guild_manual_add',amount:1,reason:'x'.repeat(880),operationId:nick+'-'+i}));
const oldA=initial('Alice'),oldB=initial('Bob');
const tables={GuildDKP:[['Nickname','GuildID','Balance','History','AccountUUID'],['Alice','A',100,JSON.stringify(oldA),a],['Bob','A',100,JSON.stringify(oldB),b]],Users:[['Nickname','Password','Role','Date','Email','Status','Other','AccountUUID'],['Alice','','','','','','',a],['Bob','','','','','','',b]],GuildDkpHistoryArchive:[ctx.guildDkpArchiveHeaders_()],GuildDkpHistoryArchiveIndex:[ctx.guildDkpArchiveIndexHeaders_()]};
const names=Object.keys(tables);
function sheet(n){const data=tables[n];if(!data)return null;return {getSheetId:()=>names.indexOf(n)+1,getLastRow:()=>data.length,getLastColumn:()=>data[0].length,getDataRange:()=>({getValues:()=>data.map(r=>r.slice())}),getRange:(r,c,h,w)=>({getValues:()=>data.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,j)=>row[c-1+j]??''))})};}
ctx.getSheet=sheet;ctx.getSpreadsheet_=()=>({getSheetByName:sheet});
function values(row){return row.values.map(v=>v.userEnteredValue.stringValue??v.userEnteredValue.numberValue??v.userEnteredValue.boolValue);}
// Plan an outbid: refund one owner and debit the next. Both histories roll over
// before any request is committed. A single batch must reserve distinct archive rows.
const reqs=ctx.guildAuctionBalanceUpdates_('A',[{nick:'Alice',amount:20,type:'guild_auction_refund'},{nick:'Bob',amount:-25,type:'guild_auction_hold'}],'LOT');
assert.equal(tables.GuildDkpHistoryArchive.length,1,'planning must not write');
for(const r of reqs){if(r.appendCells){const x=r.appendCells;tables[names[x.sheetId-1]].push(...x.rows.map(values));}else if(r.updateCells){const x=r.updateCells,t=tables[names[x.start.sheetId-1]];x.rows.forEach((v,i)=>values(v).forEach((value,j)=>{t[x.start.rowIndex+i][x.start.columnIndex+j]=value;}));}else throw Error('unexpected request');}
const pointers=tables.GuildDkpHistoryArchiveIndex.slice(1).flatMap(r=>JSON.parse(r[7]).map(d=>({owner:r[2],row:d[1]})));
assert.equal(new Set(pointers.map(p=>p.row)).size,pointers.length,'different owners must never reserve the same archive row');
for(const p of pointers)assert.equal(tables.GuildDkpHistoryArchive[p.row-1][1],p.owner,'index must point at its owner');
assert.equal(tables.GuildDKP[1][2],120);assert.equal(tables.GuildDKP[2][2],75);
for(const [row,old,type] of [[tables.GuildDKP[1],oldA,'guild_auction_refund'],[tables.GuildDKP[2],oldB,'guild_auction_hold']]){const history=ctx.guildDkpHistoryRead_(row);assert.equal(history.length,old.length+1);assert.deepEqual(JSON.parse(JSON.stringify(history.slice(0,-1))),old);assert.equal(history.at(-1).type,type);const page=ctx.guildDkpHistoryPageRead_(row,100);assert.equal(page.history.length,old.length+1);assert.equal(page.history[0].type,type);}
const issues=[];ctx.guildDkpHistoryAudit_(ctx.getSpreadsheet_(),(...x)=>issues.push(x));assert.deepEqual(issues,[]);
console.log('Multi-owner DKP archive rollover: one atomic outbid batch, distinct pointers, exact history recovery and clean archive audit passed (mock Sheets).');
