function executeAuctionWinnerEdit(auctionId, confirmation) {
  if(confirmation !== 'TRANSFER:'+auctionId) throw new Error('Explicit confirmation required');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const props=PropertiesService.getScriptProperties(), key='RF_AUCTION_EDIT_'+auctionId;
    const record=readPreparedAuctionEdit_(props,auctionId), p=record.preview;
    const ss=SpreadsheetApp.openById(SHEET_ID);
    const sheets=['Auctions','DKP','AuctionWins','AuctionHistory','Users','AuctionBids'].map(n=>ss.getSheetByName(n));
    const rows=sheets.map(s=>s.getDataRange().getValues().slice(1));
    const fresh=buildAuctionEditPreview_(auctionId,p.newWinner,p.proposedFinalDebit,...rows);
    compareAuctionEditIntent_(record,fresh);
    record.operationId=Utilities.getUuid();
    const requests=buildAuctionWinnerRequests_(fresh,rows,sheets.map(s=>s.getSheetId()),record.operationId);
    if(typeof Sheets==='undefined') throw new Error('Enable Advanced Sheets service');
    record.status='executing'; record.kind='winner_transfer';
    props.setProperty(key,JSON.stringify(record));
    Sheets.Spreadsheets.batchUpdate({requests:requests},SHEET_ID);
    record.status='completed'; props.setProperty(key,JSON.stringify(record));
    return {success:true,auctionId:auctionId};
  } finally {lock.releaseLock();}
}
function buildAuctionWinnerRequests_(p,rows,ids,operationId) {
  if(p.oldWinner===p.newWinner||p.changes.length!==2||!operationId) throw new Error('Invalid transfer');
  const [a,b,w,h,u,bids]=rows;
  const ai=a.findIndex(r=>r[0]===p.auctionId), oi=b.findIndex(r=>r[0]===p.oldWinner), ni=b.findIndex(r=>r[0]===p.newWinner), wi=w.findIndex(r=>r[1]===p.auctionId), hi=h.findIndex(r=>r[1]===p.auctionId);
  if([ai,oi,ni,wi,hi].some(i=>i<0)) throw new Error('Missing record');
  if(a[ai][21]!==false||h[hi][13]!==false) throw new Error('Delivery requires manual review');
  const norm=x=>String(x).toLowerCase();
  const related=bids.map((r,i)=>({r,i})).filter(x=>x.r[1]===p.auctionId);
  const old=related.filter(x=>x.r[5]==='won');
  const next=related.filter(x=>norm(x.r[2])===norm(p.newWinner)&&x.r[5]==='outbid');
  if(old.length!==1||norm(old[0].r[2])!==norm(p.oldWinner)||next.length!==1||related.some(x=>!['won','outbid'].includes(x.r[5]))) throw new Error('Ambiguous bids');
  const bid=Number(next[0].r[3]);
  if(!Number.isFinite(bid)||bid<=0) throw new Error('Invalid bid');
  const oldEntries=JSON.parse(b[oi][2]), newEntries=JSON.parse(b[ni][2]||'[]');
  const di=oldEntries.findIndex(e=>e&&e.type==='auction_win'&&e.auctionId===p.auctionId);
  if(di<0) throw new Error('Missing debit');
  const debit=oldEntries[di], date=new Date().toISOString();
  const marker={operationId:operationId,auctionId:p.auctionId,oldWinner:p.oldWinner,newWinner:p.newWinner,oldAmount:p.oldDebit,newAmount:p.proposedFinalDebit,date:date};
  oldEntries[di]={type:'auction_transfer_archive',auctionId:p.auctionId,amount:0,originalDebit:debit,transfer:marker,date:date};
  newEntries.push({...debit,amount:-p.proposedFinalDebit,baseAmount:bid,coefficient:1,repeatCoef:1,transfer:marker,reason:'Auction winner correction',date:date});
  const cell=(sheet,row,col,values)=>({updateCells:{start:{sheetId:sheet,rowIndex:row+1,columnIndex:col},rows:[{values:values.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:v}}))}],fields:'userEnteredValue'}});
  return [cell(ids[1],oi,1,[p.changes[0].after,JSON.stringify(oldEntries)]),cell(ids[1],ni,1,[p.changes[1].after,JSON.stringify(newEntries)]),cell(ids[0],ai,9,[bid,p.newWinner]),cell(ids[2],wi,3,[p.newWinner]),cell(ids[2],wi,5,[p.proposedFinalDebit]),cell(ids[3],hi,10,[p.newWinner,p.proposedFinalDebit]),cell(ids[5],old[0].i,5,['outbid']),cell(ids[5],next[0].i,5,['won'])];
}

// Editor-only reconciliation of a winner transfer; never repeats financial writes.
function reconcileAuctionWinnerEdit(auctionId) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const props=PropertiesService.getScriptProperties(), key='RF_AUCTION_EDIT_'+auctionId;
    const record=JSON.parse(props.getProperty(key));
    if(!record||record.status!=='executing'||record.kind!=='winner_transfer'||!record.preview||record.preview.auctionId!==auctionId) throw new Error('No executing transfer');
    const ss=SpreadsheetApp.openById(SHEET_ID);
    const rows=['Auctions','DKP','AuctionWins','AuctionHistory','Users','AuctionBids'].map(n=>ss.getSheetByName(n).getDataRange().getValues().slice(1));
    verifyAuctionWinnerExecution_(record,rows);
    record.status='completed'; props.setProperty(key,JSON.stringify(record));
    return {success:true,auctionId:auctionId,financialWrites:0};
  } finally {lock.releaseLock();}
}
function verifyAuctionWinnerExecution_(record,rows) {
  const p=record.preview;
  if(record.kind!=='winner_transfer'||!record.operationId||p.oldWinner===p.newWinner) throw new Error('Invalid transfer intent');
  const fresh=buildAuctionEditPreview_(p.auctionId,p.newWinner,p.proposedFinalDebit,...rows);
  if(fresh.oldWinner!==p.newWinner||fresh.oldDebit!==p.proposedFinalDebit) throw new Error('Unconfirmed transfer');
  const markers=[];
  rows[1].forEach(r=>JSON.parse(r[2]||'[]').forEach(e=>{
    if(e&&e.transfer&&e.transfer.operationId===record.operationId) markers.push({player:r[0],entry:e});
  }));
  if(markers.length!==2) throw new Error('Missing or duplicate transfer markers');
  const old=markers.find(m=>m.player===p.oldWinner&&m.entry.type==='auction_transfer_archive');
  const next=markers.find(m=>m.player===p.newWinner&&m.entry.type==='auction_win');
  if(!old||!next||old.entry.amount!==0||!old.entry.originalDebit||old.entry.originalDebit.type!=='auction_win'||old.entry.originalDebit.auctionId!==p.auctionId||old.entry.originalDebit.amount!==-p.oldDebit||next.entry.amount!==-p.proposedFinalDebit) throw new Error('Conflicting debit records');
  markers.forEach(m=>{const t=m.entry.transfer;if(m.entry.auctionId!==p.auctionId||t.auctionId!==p.auctionId||t.oldWinner!==p.oldWinner||t.newWinner!==p.newWinner||t.oldAmount!==p.oldDebit||t.newAmount!==p.proposedFinalDebit) throw new Error('Conflicting transfer marker');});
  const norm=x=>String(x).trim().toLowerCase();
  const bids=rows[5].filter(r=>r[1]===p.auctionId), won=bids.filter(r=>r[5]==='won');
  const auction=rows[0].find(r=>r[0]===p.auctionId);
  if(won.length!==1||norm(won[0][2])!==norm(p.newWinner)||bids.some(r=>!['won','outbid'].includes(r[5]))||!bids.some(r=>norm(r[2])===norm(p.oldWinner)&&r[5]==='outbid')||!Number.isFinite(Number(won[0][3]))||Number(won[0][3])<=0||Number(won[0][3])!==Number(auction[9])||Number(next.entry.baseAmount)!==Number(won[0][3])) throw new Error('Conflicting bid records');
  return true;
}

