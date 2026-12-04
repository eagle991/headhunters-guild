const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
let writes=0;ctx.getSheet=()=>({getLastRow:()=>1,appendRow:()=>writes++,getDataRange:()=>({getValues:()=>[[]]})});
for(const [fn,patch] of [['handleSaveAuctionSettings',{repeatBanDays:0}],['handleSaveAuctionSettings',{repeatPurchaseMaxCount:2.5}],['handleSaveAuctionSettings',{repeatPurchaseBaseCoef:Infinity}],['handleSaveAuctionSettings',{coefficientMode:'bad'}],['handleSaveEventCoefficientSettings',{value:-1}],['handleSaveEventCoefficientSettings',{selectiveList:'bad'}],['handleSavePlayerEventCoefSettings',{value:11}],['handleSavePlayerEventCoefSettings',{mode:'all'}]]) assert.equal(JSON.parse(ctx[fn](patch).getContent()).success,false);
assert.equal(writes,0);assert.equal(JSON.parse(ctx.handleSaveEventCoefficientSettings({value:0.1,mode:'all',selectiveList:[]}).getContent()).success,true);assert.equal(writes,4);
ctx.isAuctionStillActive=()=>true;const sheet=amount=>({getDataRange:()=>({getValues:()=>[[],['B','A','Nick',amount,'','active']]})});
assert.equal(ctx.getPlayerFrozenDkp('nick',sheet(10)),10);for(const v of [-1,0,'bad',Infinity])assert.throws(()=>ctx.getPlayerFrozenDkp('nick',sheet(v)));
console.log('Settings and frozen balance validation passed');
