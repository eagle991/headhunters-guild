const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),c);
assert.match(c.auctionEditPublicError_(Error('Enable Advanced Sheets service')), /Google Sheets API/);
assert.match(c.auctionEditPublicError_(Error('Pending operation requires reconciliation')), /сверки/);
for(const value of ['secret spreadsheet ID','__proto__','constructor','toString','uncertain']) {
 const msg=c.auctionEditPublicError_(Error(value));assert.match(msg,/не повторяйте/);assert(!msg.includes(value));
}
console.log('Public auction error localization and redaction passed');
