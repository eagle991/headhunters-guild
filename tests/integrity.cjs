const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let opens=0, writes=0; const row=Array(26).fill(''); row[0]='A'; row[13]='completed';
const sheet={getDataRange:()=>({getValues:()=>[[],row]}),getRange:()=>({setValue:()=>writes++}),appendRow:()=>writes++};
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},SpreadsheetApp:{openById:()=>{opens++;return {getSheetByName:()=>sheet}},flush(){}},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}};
vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.getSheet('A');ctx.getSheet('B');assert.equal(opens,1);
ctx.getAuctionSettingsData=()=>({});
for(const status of ['completed','cancelled']) {row[13]=status;assert.equal(JSON.parse(ctx.handleCompleteAuction({auctionId:'A'}).getContent()).success,false);}
assert.equal(writes,0);ctx.guildRuntimeActivated_=()=>true;ctx.dispatchRequest_=()=>{ctx.getSheet('A');ctx.getSheet('B')};ctx.doPost({});ctx.doPost({});assert.equal(opens,3);console.log('Integrity checks passed');
