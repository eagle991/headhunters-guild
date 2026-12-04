const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const a=Array(26).fill('');a[0]='A';a[9]=10;a[10]='P';a[13]='completed';
const d=['P',85,JSON.stringify([{type:'auction_win',auctionId:'A',amount:-15}])];
const rows={Auctions:[[],a],DKP:[[],d],AuctionBids:[[],['B','A']],AuctionWins:[[]],AuctionHistory:[[]]};let fail=true;
const ctx={SpreadsheetApp:{flush(){}},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.getSheet=n=>({getDataRange:()=>({getValues:()=>rows[n]}),getRange:()=>({setValues(v){d[1]=v[0][0];d[2]=v[0][1]}}),deleteRow(i){if(n==='AuctionBids'&&fail)throw Error('failure');rows[n].splice(i-1,1)}});
const run=()=>ctx.handleDeleteCompletedAuction({auctionId:'A',role:'\u0410\u0434\u043c\u0438\u043d'});assert.throws(run,/failure/);assert.equal(d[1],100);fail=false;assert.equal(JSON.parse(run().getContent()).success,true);assert.equal(d[1],100);assert.equal(JSON.parse(d[2]).length,2);console.log('Auction refund retry passed');
