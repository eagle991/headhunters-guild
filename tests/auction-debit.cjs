const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const a=Array(26).fill('');a[0]='A';a[9]=10;a[10]='P';a[13]='active';
let d=['P',100,'[]'], writes=0, fail=true;
const rows={Auctions:[[],a],DKP:[[],d],AuctionBids:[[]],AuctionWins:[[]],AuctionHistory:[[]],PlayerData:[[]]};
const ctx={SpreadsheetApp:{flush(){}},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.getAuctionSettingsData=()=>({});ctx.getSheet=n=>({getDataRange:()=>({getValues:()=>rows[n]}),getRange:()=>({setValues(v){writes++;d[1]=v[0][0];d[2]=v[0][1]},setValue(){writes++}}),appendRow(){if(fail)throw Error('simulated failure');writes++}});
const run=()=>ctx.handleCompleteAuction({auctionId:'A'});d[2]='bad';assert.equal(JSON.parse(run().getContent()).success,false);assert.equal(writes,0);d[2]='[]';assert.throws(run,/simulated failure/);assert.equal(d[1],90);assert.equal(JSON.parse(d[2])[0].auctionId,'A');assert.equal(JSON.parse(run().getContent()).success,false);assert.equal(d[1],90);assert.equal(writes,1);console.log('Auction debit retry checks passed');
