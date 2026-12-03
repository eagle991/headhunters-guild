function executeAuctionPriceEdit(auctionId, confirmation) {
  if (confirmation !== 'EXECUTE:'+auctionId) throw new Error('Explicit confirmation required');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const props=PropertiesService.getScriptProperties();
    const record=readPreparedAuctionEdit_(props,auctionId);
    const ss=SpreadsheetApp.openById(SHEET_ID);
    const names=['Auctions','DKP','AuctionWins','AuctionHistory','Users'];
    const sheets=names.map(n=>ss.getSheetByName(n));
    const rows=sheets.map(s=>s.getDataRange().getValues().slice(1));
    const p=record.preview;
    const fresh=buildAuctionEditPreview_(auctionId,p.newWinner,p.proposedFinalDebit,...rows);
    compareAuctionEditIntent_(record,fresh);
    record.operationId=Utilities.getUuid();
    const requests=buildAuctionPriceRequests_(fresh,rows,sheets.map(s=>s.getSheetId()),record.operationId);
    if(typeof Sheets==='undefined') throw new Error('Enable Advanced Sheets service');
    // Persist uncertain state before sending. Never automatically retry an uncertain write.
    record.status='executing';
    const key='RF_AUCTION_EDIT_'+auctionId;
    props.setProperty(key,JSON.stringify(record));
    Sheets.Spreadsheets.batchUpdate({requests:requests},SHEET_ID);
    record.status='completed';
    props.setProperty(key,JSON.stringify(record));
    return {success:true,auctionId:auctionId};
  } finally {lock.releaseLock();}
}
function buildAuctionPriceRequests_(p,rows,ids,operationId) {
  if(p.oldWinner!==p.newWinner||p.changes.length!==1) throw new Error('Winner change requires manual review');
  const [a,b,w,h]=rows;
  const ai=a.findIndex(r=>r[0]===p.auctionId),bi=b.findIndex(r=>r[0]===p.oldWinner),wi=w.findIndex(r=>r[1]===p.auctionId),hi=h.findIndex(r=>r[1]===p.auctionId);
  if([ai,bi,wi,hi].some(i=>i<0)) throw new Error('Missing record');
  const entries=JSON.parse(b[bi][2]);
  const debit=entries.find(e=>e.type==='auction_win'&&e.auctionId===p.auctionId);
  if(!debit) throw new Error('Missing debit');
  // Preserve original debit metadata for audit; current debit remains unique for refund logic.
  debit.priceCorrections=(debit.priceCorrections||[]).concat([{operationId:operationId,previousAmount:debit.amount,newAmount:-p.proposedFinalDebit,date:new Date().toISOString()}]);
  debit.amount=-p.proposedFinalDebit;
  const cell=(sheet,row,col,values)=>({updateCells:{start:{sheetId:sheet,rowIndex:row+1,columnIndex:col},rows:[{values:values.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:v}}))}],fields:'userEnteredValue'}});
  // Auctions current bid remains the original bid, not the coefficient-adjusted final price.
  return [cell(ids[1],bi,1,[p.changes[0].after,JSON.stringify(entries)]),cell(ids[2],wi,5,[p.proposedFinalDebit]),cell(ids[3],hi,11,[p.proposedFinalDebit])];
}

// Editor-only reconciliation. Never retries a financial write.
function reconcileAuctionPriceEdit(auctionId) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const props=PropertiesService.getScriptProperties(), key='RF_AUCTION_EDIT_'+auctionId;
    const record=JSON.parse(props.getProperty(key));
    if(!record||record.status!=='executing'||!record.operationId||record.preview.auctionId!==auctionId) throw new Error('No identifiable executing intent');
    const ss=SpreadsheetApp.openById(SHEET_ID);
    const rows=['Auctions','DKP','AuctionWins','AuctionHistory','Users'].map(n=>ss.getSheetByName(n).getDataRange().getValues().slice(1));
    verifyAuctionPriceExecution_(record,rows);
    record.status='completed';
    props.setProperty(key,JSON.stringify(record));
    return {success:true,auctionId:auctionId,financialWrites:0};
  } finally {lock.releaseLock();}
}
function verifyAuctionPriceExecution_(record,rows) {
  const p=record.preview;
  if(!record.operationId||p.oldWinner!==p.newWinner) throw new Error('Unsupported intent');
  const fresh=buildAuctionEditPreview_(p.auctionId,p.newWinner,p.proposedFinalDebit,...rows);
  if(fresh.oldDebit!==p.proposedFinalDebit||fresh.oldWinner!==p.oldWinner) throw new Error('Unconfirmed execution');
  const markers=[];
  rows[1].forEach(r=>JSON.parse(r[2]||'[]').forEach(e=>{
    if(e&&Array.isArray(e.priceCorrections)) e.priceCorrections.forEach(c=>{
      if(c&&c.operationId===record.operationId) markers.push({r:r,e:e,c:c});
    });
  }));
  if(markers.length!==1) throw new Error('Missing or duplicate execution marker');
  const m=markers[0];
  if(m.r[0]!==p.oldWinner||m.e.type!=='auction_win'||m.e.auctionId!==p.auctionId||m.c.previousAmount!==-p.oldDebit||m.c.newAmount!==-p.proposedFinalDebit) throw new Error('Conflicting execution marker');
  return true;
}


// Editor-only winner transfer, limited to undelivered items and an existing unique winning bid.
