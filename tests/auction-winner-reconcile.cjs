const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c=vm.createContext({});vm.runInContext(require('../tools/backend-source.cjs').source(),c);
const a=Array(26).fill('');a[0]='A';a[10]='P';a[13]='completed';a[21]=false;
const h=Array(14).fill('');h[1]='A';h[10]='P';h[11]=15;h[13]=false;
const rows=[[a],[['P',85,JSON.stringify([{type:'auction_win',auctionId:'A',amount:-15}])],['Q',100,'[]']],[['W','A','','P','',15]],[h],[['P'],['Q']],[['B1','A','P',10,'','won'],['B2','A','Q',8,'','outbid']]];
const p=c.buildAuctionEditPreview_('A','Q',20,...rows), ids=[1,2,3,4,5,6];
const req=c.buildAuctionWinnerRequests_(p,rows,ids,'op');
const record={kind:'winner_transfer',operationId:'op',preview:p};
assert.throws(()=>c.verifyAuctionWinnerExecution_(record,rows));
for(const q of req){const u=q.updateCells;const r=rows[ids.indexOf(u.start.sheetId)][u.start.rowIndex-1];u.rows[0].values.forEach((v,i)=>r[u.start.columnIndex+i]=v.userEnteredValue.numberValue??v.userEnteredValue.stringValue);}
assert.equal(c.verifyAuctionWinnerExecution_(record,rows),true);
rows[1][1][1]+=30;assert.equal(c.verifyAuctionWinnerExecution_(record,rows),true);
assert.throws(()=>c.verifyAuctionWinnerExecution_({...record,operationId:'wrong'},rows));
rows[5][0][5]='won';assert.throws(()=>c.verifyAuctionWinnerExecution_(record,rows));rows[5][0][5]='outbid';
h[11]=19;assert.throws(()=>c.verifyAuctionWinnerExecution_(record,rows));h[11]=20;
const saved=rows[1][0][2];rows[1][0][2]='[]';assert.throws(()=>c.verifyAuctionWinnerExecution_(record,rows));rows[1][0][2]=saved;
console.log('Winner transfer reconciliation passed');
