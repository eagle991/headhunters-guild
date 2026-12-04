function previewAuctionEdit(auctionId, newWinner, newAmount) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const read = n => ss.getSheetByName(n).getDataRange().getValues().slice(1);
    return buildAuctionEditPreview_(auctionId,newWinner,newAmount,read('Auctions'),read('DKP'),read('AuctionWins'),read('AuctionHistory'),read('Users'));
  } finally { lock.releaseLock(); }
}
function buildAuctionEditPreview_(id,winner,amount,auctions,balances,wins,history,users) {
  const norm = x => String(x).trim().toLowerCase();
  const requireOne = (rows,message) => { if(rows.length!==1) throw new Error(message); return rows[0]; };
  if(typeof id!=='string'||!id||typeof winner!=='string'||!winner.trim()||typeof amount!=='number'||!Number.isFinite(amount)||amount<=0) throw new Error('Invalid edit');
  const a = requireOne(auctions.filter(r=>r[0]===id),'Ambiguous auction');
  if(a[13]!=='completed'||!a[10]) throw new Error('Not a completed sale');
  const u = requireOne(users.filter(r=>norm(r[0])===norm(winner)),'Unknown or ambiguous winner');
  const old = requireOne(balances.filter(r=>norm(r[0])===norm(a[10])),'Ambiguous old balance');
  const next = requireOne(balances.filter(r=>norm(r[0])===norm(u[0])),'Ambiguous new balance');
  const debits=[];
  balances.forEach(r=>{
    const entries=JSON.parse(r[2]||'[]');
    if(!Array.isArray(entries)) throw new Error('Invalid history');
    entries.forEach(h=>{if(h&&h.refundAuctionId===id) throw new Error('Already refunded'); if(h&&h.type==='auction_win'&&h.auctionId===id) debits.push({row:r,amount:-Number(h.amount)});});
  });
  const debit=requireOne(debits,'Missing or duplicate debit');
  if(debit.row!==old||!Number.isFinite(debit.amount)||debit.amount<=0) throw new Error('Invalid debit');
  const w=requireOne(wins.filter(r=>r[1]===id),'Ambiguous win');
  const h=requireOne(history.filter(r=>r[1]===id),'Ambiguous history');
  if(norm(w[3])!==norm(old[0])||norm(h[10])!==norm(old[0])||Number(w[5])!==debit.amount||Number(h[11])!==debit.amount) throw new Error('Conflicting records');
  const balance=r=>{if(r[1]===''||r[1]==null||!Number.isFinite(Number(r[1]))) throw new Error('Invalid balance');return Number(r[1]);};
  const changes=old===next?[{player:old[0],before:balance(old),after:balance(old)+debit.amount-amount}]:[{player:old[0],before:balance(old),after:balance(old)+debit.amount},{player:next[0],before:balance(next),after:balance(next)-amount}];
  if(changes.some(c=>!Number.isFinite(c.after))) throw new Error('Invalid resulting balance');
  return {readOnly:true,auctionId:id,oldWinner:old[0],newWinner:u[0],oldDebit:debit.amount,proposedFinalDebit:amount,changes:changes,requiresManualReview:true};
}

// Editor-only durable intent journal. Does not execute financial changes.
function prepareAuctionEditJournal(auctionId, newWinner, newAmount) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const read = n => ss.getSheetByName(n).getDataRange().getValues().slice(1);
    const preview = buildAuctionEditPreview_(auctionId,newWinner,newAmount,read('Auctions'),read('DKP'),read('AuctionWins'),read('AuctionHistory'),read('Users'));
    return storeAuctionEditIntent_(PropertiesService.getScriptProperties(),preview,new Date().toISOString());
  } finally { lock.releaseLock(); }
}
function storeAuctionEditIntent_(props,preview,now) {
  const key = 'RF_AUCTION_EDIT_'+preview.auctionId;
  const existing = props.getProperty(key);
  if (existing !== null && existing !== undefined) {
    const record = JSON.parse(existing);
    if (record.status === 'completed') {
      if(record.version!==1 || !record.preview || record.preview.auctionId!==preview.auctionId || typeof record.operationId!=='string' || !record.operationId) throw new Error('Invalid completed journal');
      const archiveKey='RF_AUCTION_ARCHIVE_'+record.operationId;
      const archived=props.getProperty(archiveKey);
      if(archived && archived!==existing) throw new Error('Conflicting archived journal');
      if(!archived) props.setProperty(archiveKey,existing);
    } else {
      if (record.status !== 'prepared' || JSON.stringify(record.preview)!==JSON.stringify(preview)) throw new Error('Existing intent requires manual review');
      return record;
    }
  }
  const record = {version:1,status:'prepared',createdAt:now,preview:preview};
  props.setProperty(key,JSON.stringify(record));
  return record;
}

// Editor-only validation of a prepared intent against current sheet data.
// No financial writes: a stale plan must never overwrite a newer balance.
function validateAuctionEditJournal(auctionId) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const props=PropertiesService.getScriptProperties();
    const record=readPreparedAuctionEdit_(props,auctionId);
    const ss=SpreadsheetApp.openById(SHEET_ID);
    const read=n=>ss.getSheetByName(n).getDataRange().getValues().slice(1);
    const p=record.preview;
    const fresh=buildAuctionEditPreview_(auctionId,p.newWinner,p.proposedFinalDebit,read('Auctions'),read('DKP'),read('AuctionWins'),read('AuctionHistory'),read('Users'));
    return compareAuctionEditIntent_(record,fresh);
  } finally {lock.releaseLock();}
}
function readPreparedAuctionEdit_(props,id) {
  if(typeof id!=='string'||!id) throw new Error('Invalid auction ID');
  const record=JSON.parse(props.getProperty('RF_AUCTION_EDIT_'+id));
  if(!record||record.version!==1||record.status!=='prepared'||!record.preview||record.preview.auctionId!==id) throw new Error('No valid prepared intent');
  return record;
}
function compareAuctionEditIntent_(record,fresh) {
  if(JSON.stringify(record.preview)!==JSON.stringify(fresh)) throw new Error('Stale intent; review and prepare again');
  return {valid:true,readOnly:true,auctionId:fresh.auctionId,preview:fresh};
}
// Cancel only a prepared intent; no balance or sheet writes.
function cancelAuctionEditJournal(auctionId,confirmation) {
  if(confirmation!=='CANCEL:'+auctionId) throw new Error('Explicit confirmation required');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const props=PropertiesService.getScriptProperties();
    readPreparedAuctionEdit_(props,auctionId);
    props.deleteProperty('RF_AUCTION_EDIT_'+auctionId);
    return {cancelled:true,auctionId:auctionId};
  } finally {lock.releaseLock();}
}

// Editor-only atomic price correction. Requires Advanced Sheets service.
