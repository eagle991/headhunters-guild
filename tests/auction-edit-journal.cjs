const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),c);
const map=new Map();const props={getProperty:k=>map.get(k)??null,setProperty:(k,v)=>map.set(k,v)};
const p={auctionId:'A',newWinner:'Q',proposedFinalDebit:20,changes:[{player:'Q',before:100,after:80}]};
const run=(v=p,t='2026-01-01')=>c.storeAuctionEditIntent_(props,v,t);
assert.equal(run().status,'prepared');assert.equal(run(p,'later').createdAt,'2026-01-01');assert.equal(map.size,1);
assert.throws(()=>run({...p,proposedFinalDebit:30}));assert.throws(()=>run({...p,changes:[]}));
map.set('RF_AUCTION_EDIT_A','bad');assert.throws(()=>run());console.log('Auction edit intent journal passed');
