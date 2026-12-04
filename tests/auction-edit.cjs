const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const a=Array(26).fill('');a[0]='A';a[9]=10;a[10]='P';a[13]='completed';
const ctx={ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.getSheet=n=>{assert.equal(n,'Auctions');return {getDataRange:()=>({getValues:()=>[[],a]})}};
const run=(d)=>JSON.parse(ctx.handleEditCompletedAuction({auctionId:'A',role:'\u0410\u0434\u043c\u0438\u043d',...d}).getContent());
assert.equal(run({newWinner:'P',newAmount:10}).success,true);assert.equal(run({newWinner:'Q',newAmount:10}).success,false);assert.equal(run({newWinner:'P',newAmount:15}).success,false);assert.equal(run({newAmount:-1}).success,false);assert.equal(run({newAmount:NaN}).success,false);a[13]='active';assert.equal(run({}).success,false);console.log('Auction edit fail-closed checks passed');
