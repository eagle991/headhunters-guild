const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),c);
const a=Array(26).fill('');a[0]='A';a[9]=10;a[10]='P';a[13]='completed';
const b=[['P',85,JSON.stringify([{type:'auction_win',auctionId:'A',amount:-15}])],['Q',100,'[]']];
const w=[['W','A','','P','',15]],h=[Array(14).fill('')];h[0][1]='A';h[0][10]='P';h[0][11]=15;
const run=(who='Q',amount=20)=>c.buildAuctionEditPreview_('A',who,amount,[a],b,w,h,[['P'],['Q']]);
assert.equal(run().changes[0].after,100);assert.equal(run().changes[1].after,80);assert.equal(run('P').changes[0].after,80);assert.throws(()=>run('X'));assert.throws(()=>run('Q',-1));h[0][11]=10;assert.throws(()=>run());h[0][11]=15;b[0][2]='bad';assert.throws(()=>run());console.log('Auction edit preview passed');
