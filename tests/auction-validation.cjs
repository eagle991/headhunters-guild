const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const ok={startPrice:10,durationHours:24};
for(const patch of [{startPrice:-1},{startPrice:Infinity},{durationHours:169},{durationHours:0},{auctionType:'unknown'},{allowedPlayers:'x'},{minAttendance:101}]) assert.equal(JSON.parse(ctx.handleCreateAuction({...ok,...patch}).getContent()).success,false);
const row=Array(26).fill('');row[0]='A';row[13]='active';row[12]=new Date(Date.now()+60000);row[15]='["Other"]';
ctx.getSheet=(name)=>({getDataRange:()=>({getValues:()=>name==='Auctions'?[[],row]:[[]]})});ctx.getAuctionSettingsData=()=>({});
assert.equal(JSON.parse(ctx.handlePlaceBid({auctionId:'A',bidder:'Player',amount:20}).getContent()).success,false);
row[15]='[]';row[23]='equipment';ctx.handleCheckAuctionEligibility=()=>{throw Error('test')};assert.equal(JSON.parse(ctx.handlePlaceBid({auctionId:'A',bidder:'Player',amount:20}).getContent()).success,false);
console.log('Auction validation checks passed');
