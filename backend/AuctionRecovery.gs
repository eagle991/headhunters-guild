// Read-only diagnostic, run from the Apps Script editor, not the public API.
function auditAuctionReconciliation() {
  return auditAuctionReconciliationLocked_(false);
}
function auditAuctionReconciliationLocked_(alreadyLocked) {
  const lock = LockService.getScriptLock();
  if (!alreadyLocked && !lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const read = name => { const sheet = ss.getSheetByName(name); if (!sheet) throw new Error('Missing sheet: '+name); return sheet.getDataRange().getValues().slice(1); };
    const auctions = read('Auctions'), balances = read('DKP');
    const wins = read('AuctionWins'), history = read('AuctionHistory');
    const issues = [], debits = new Map();
    balances.forEach((r,i) => {
      let entries;
      try { entries = JSON.parse(r[2] || '[]'); if (!Array.isArray(entries)) throw new Error(); }
      catch(e) { issues.push({code:'invalid_history',row:i+2}); return; }
      entries.forEach(h => { if (h && h.type === 'auction_win' && h.auctionId) {
        const id = String(h.auctionId); if (!debits.has(id)) debits.set(id,[]);
        debits.get(id).push({winner:r[0],amount:h.amount});
      }});
    });
    auctions.forEach(r => {
      const id = String(r[0]); if (!id) return;
      const dr = debits.get(id)||[], wr = wins.filter(x=>String(x[1])===id), hr = history.filter(x=>String(x[1])===id);
      const d=dr.length, w=wr.length, h=hr.length;
      const detail = {auctionId:id,status:r[13],debits:d,wins:w,history:h};
      if (d>1 || w>1 || h>1) issues.push(Object.assign({code:'duplicate_records'},detail));
      else if (r[13]==='active' && d) issues.push(Object.assign({code:'active_with_debit'},detail));
      else if (r[13]==='completed' && d && (w!==1 || h!==1)) issues.push(Object.assign({code:'missing_records'},detail));
      if (d===1) {
        const norm = v => String(v||'').trim().toLowerCase();
        const amount = v => v === '' || v == null ? NaN : Number(v);
        const debit = -amount(dr[0].amount);
        if (!Number.isFinite(debit) || debit<=0) issues.push(Object.assign({code:'invalid_debit_amount'},detail));
        if (norm(dr[0].winner)!==norm(r[10])) issues.push(Object.assign({code:'winner_mismatch',source:'Auctions'},detail));
        [[wr,3,5,'AuctionWins'],[hr,10,11,'AuctionHistory']].forEach(([records,who,cost,source])=>{
          if(records.length!==1) return;
          if(norm(records[0][who])!==norm(dr[0].winner)) issues.push(Object.assign({code:'winner_mismatch',source:source},detail));
          const actual=amount(records[0][cost]);
          if(!Number.isFinite(actual)||actual<=0||Math.abs(actual-debit)>0.000001) issues.push(Object.assign({code:'amount_mismatch',source:source,debit:debit,recorded:actual},detail));
        });
      }
    });
    const known = new Set(auctions.map(r=>String(r[0])));
    const referenced = new Set([...debits.keys(),...wins.map(r=>String(r[1]||'')),...history.map(r=>String(r[1]||''))]);
    referenced.forEach(id=>{if(id&&!known.has(id)) issues.push({code:'orphan_auction_reference',auctionId:id});});
    return {checked:auctions.length,issues:issues};
  } finally { if (!alreadyLocked) lock.releaseLock(); }
}

// Stage 24: read-only recovery proposal; never changes balances or statuses.
function planAuctionRecovery() {
  const audit = auditAuctionReconciliation();
  const blockers = audit.issues.filter(x => x.code === 'invalid_history');
  const proposals = [];
  audit.issues.forEach(issue => {
    if (issue.code !== 'active_with_debit' && issue.code !== 'missing_records') return;
    const conflicts = audit.issues.filter(x => x.auctionId === issue.auctionId && x !== issue);
    if (blockers.length || conflicts.length || issue.debits !== 1 || issue.wins > 1 || issue.history > 1) return;
    const actions = [];
    if (!issue.wins) actions.push('review_missing_win');
    if (!issue.history) actions.push('review_missing_history');
    if (issue.status === 'active') actions.push('review_bid_statuses_and_completion');
    proposals.push({auctionId:issue.auctionId, actions:actions, requiresManualReview:true});
  });
  return {readOnly:true, checked:audit.checked, proposals:proposals, issues:audit.issues};
}

// Editor-only repair of missing history for an already debited auction.
// Never changes DKP, grants XP, or sends notifications.
function recoverAuctionRecords(auctionId, confirmation) {
  if (typeof auctionId !== 'string' || !auctionId || confirmation !== 'RECOVER:'+auctionId) throw new Error('Explicit confirmation required');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Server busy');
  try {
    const audit = auditAuctionReconciliationLocked_(true);
    const issues = audit.issues.filter(x=>x.auctionId===auctionId);
    if (audit.issues.some(x=>x.code==='invalid_history') || issues.some(x=>!['active_with_debit','missing_records'].includes(x.code))) throw new Error('Conflicting records');
    const ss=SpreadsheetApp.openById(SHEET_ID);
    const sheet=n=>{const s=ss.getSheetByName(n);if(!s)throw new Error('Missing sheet: '+n);return s;};
    const rows=n=>sheet(n).getDataRange().getValues().slice(1);
    const matches=rows('Auctions').map((r,i)=>({r,i})).filter(x=>String(x.r[0])===auctionId);
    if(matches.length!==1) throw new Error('Ambiguous auction');
    const {r,i}=matches[0];
    if(r[13]!=='completed') throw new Error('Only completed auctions; active auctions require manual review');
    if(!issues.length) return {changed:false};
    const debits=[];
    rows('DKP').forEach(d=>JSON.parse(d[2]||'[]').forEach(h=>{if(h&&h.type==='auction_win'&&String(h.auctionId)===auctionId)debits.push(h);}));
    if(debits.length!==1)throw new Error('Ambiguous debit');
    const d=debits[0], amount=-Number(d.amount), date=new Date(d.date);
    if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(date.getTime())||!r[10])throw new Error('Invalid debit metadata');
    const wins=sheet('AuctionWins'), history=sheet('AuctionHistory');
    const actions=[];
    if(!issues[0].wins){wins.appendRow(['REC_WIN_'+auctionId,auctionId,r[19]||r[1],r[10],date,amount]);SpreadsheetApp.flush();actions.push('win');}
    // Item delivery status cannot be reconstructed reliably; do not invent it.
    return {changed:actions.length>0,actions:actions,manualHistoryRequired:!issues[0].history};
  } finally {lock.releaseLock();}
}

// Editor-only preview. No writes; caller must not treat this as a transaction.
