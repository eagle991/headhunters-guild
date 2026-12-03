// TEST 22: additive account bindings for guild ledger rows, queue and mutable auction ownership.
// This migration is operator-only; it never reallocates old global DKP.
function guildLedgerSpecs_(){return [
  {name:'GuildTransactions',guild:0,headers:['GuildID','PlayerName','Amount','Type','Date','Reason'],refs:[{nick:1,date:4,label:'AccountUUID'}]},
  {name:'GuildPenaltyRuns',guild:0,headers:['GuildID','Nickname','JoinedAt','PeriodStart','PeriodEnd','Eligible','Missed','Amount','AppliedAt','RunID','Actor'],refs:[{nick:1,date:2,label:'AccountUUID'},{nick:10,date:8,label:'ActorUUID',system:true}]},
  {name:'GuildPenaltyOverrides',guild:0,headers:['GuildID','Nickname','JoinedAt','Mode','Amount','Threshold','Reason','ChangedAt','Actor'],refs:[{nick:1,date:2,label:'AccountUUID'},{nick:8,date:7,label:'ActorUUID'}]},
  {name:'GuildPenaltyAudit',guild:0,headers:['GuildID','Action','ReferenceID','Nickname','JoinedAt','Previous','Next','Reason','Date','Actor'],refs:[{nick:3,date:4,label:'AccountUUID'},{nick:9,date:8,label:'ActorUUID'}]},
  {name:'GuildQueue',guild:1,headers:['ID','GuildID','ItemName','ItemSection','ItemTier','ItemColor','ItemEnhancement','IsPrime','IsBoss','Recipient','Status','CreatedBy','CreatedAt','GivenAt','Notes'],refs:[{nick:9,date:12,label:'RecipientUUID'},{nick:11,date:12,label:'CreatorUUID'}]},
  {name:'GuildQueueAudit',guild:1,headers:['ID','GuildID','QueueID','Action','Actor','Date'],refs:[{nick:4,date:5,label:'ActorUUID'}]},
  {name:'GuildAuctionCorrections',guild:1,headers:['ID','GuildID','AuctionID','Actor','Winner','OldCost','NewCost','Reason','Date'],refs:[{nick:3,date:8,label:'ActorUUID'},{nick:4,date:8,label:'WinnerUUID'}]},
  {name:'GuildAuctionWinnerCorrections',guild:1,headers:['ID','GuildID','AuctionID','Actor','OldWinner','NewWinner','OldBid','NewBid','OldCost','NewCost','Reason','Date'],refs:[{nick:3,date:11,label:'ActorUUID'},{nick:4,date:11,label:'OldWinnerUUID'},{nick:5,date:11,label:'NewWinnerUUID'}]},
  {name:'GuildAuctions',guild:1,headers:['ID','GuildID','Item','Quantity','StartBid','EndAt','Status','Creator','Bid','Bidder','HeldDKP','Rules','Delivered','CreatedAt','ClosedAt'],refs:[{nick:7,date:13,label:'CreatorUUID'},{nick:9,label:'BidderUUID',bidder:true}]}
];}
function guildLedgerRows_(sheet,name,id){
  const s=guildHistorySpec_(name),rows=sheet.getDataRange().getValues(),match=r=>r[s.guild]===id;
  guildHistoryCheckRows_(name,rows,match);return rows.slice(1).filter(match);
}
function guildLedgerAppend_(sheet,name,record){return guildAppendRequest_(sheet,guildHistoryRecord_(sheet,name,record));}
function guildLedgerAuctionBidder_(x,nick){
  const s=guildHistorySpec_('GuildAuctions');
  if(!guildHistoryBound_(x.s.getDataRange().getValues(),s))return [];
  const index=guildAccountIndex_(getSheet('Users').getDataRange().getValues()),u=index.get(String(nick).trim().toLowerCase());
  if(!u)throw new Error('Unresolved auction bidder UUID');
  return [guildCellUpdate_(x.s,x.i,s.headers.length+2,[u[7]])];
}
function guildLedgerBidEvidence_(ss,index,r){
  if(!r[9])return Number(r[8])===0&&Number(r[10])===0;
  const sh=ss.getSheetByName('GuildAuctionBids');if(!sh)return false;
  const spec=guildHistorySpec_('GuildAuctionBids'),rows=sh.getDataRange().getValues();
  if(!guildHistoryBound_(rows,spec))return false;
  const start=guildMemberDate_(r[13]),end=guildMemberDate_(r[14]||r[5]);if(!start||!end)return false;
  const matches=rows.slice(1).filter(b=>b[0]===r[0]&&b[1]===r[1]&&String(b[2]).toLowerCase()===String(r[9]).toLowerCase()&&Number(b[3])===Number(r[8])&&guildMemberDate_(b[5])>=start&&guildMemberDate_(b[5])<=end);
  if(!matches.length)return false;
  for(const b of matches)guildHistoryCheckRow_(spec,b,index);
  return true;
}
function guildLedgerReferencePlan_(ss){
  const plan=guildHistoryReferencePlan_(ss,guildLedgerSpecs_(),true);plan.report.version='18-test22';
  if(plan.report.canApply){
    const index=guildAccountIndex_(ss.getSheetByName('Users').getDataRange().getValues());
    const bidSheet=ss.getSheetByName('GuildAuctionBids');
    try{if(!bidSheet||!guildHistoryBound_(bidSheet.getDataRange().getValues(),guildHistorySpec_('GuildAuctionBids')))throw new Error();}
    catch(e){plan.report.blockers.push({sheet:'GuildAuctionBids',row:1,code:'PREPARE_HISTORY_REFERENCES_FIRST'});}
    const rows=ss.getSheetByName('GuildAuctions').getDataRange().getValues();
    for(let i=1;i<rows.length;i++){
      const r=rows[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      try{if(!guildLedgerBidEvidence_(ss,index,r))throw new Error();}
      catch(e){plan.report.blockers.push({sheet:'GuildAuctions',row:i+1,code:'NO_VERIFIED_BIDDER_EVIDENCE'});}
    }
  }
  plan.report.canApply=plan.report.blockers.length===0;if(!plan.report.canApply)plan.requests=[];
  return plan;
}
function guildLedgerReferenceOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'ledger',()=>guildLedgerReferencePlan_(ss));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('Ledger reference migration blocked');
    const props=PropertiesService.getScriptProperties(),key='V18_LEDGER_REFERENCES_CONFIRM';
    if(ss.getId()!==SHEET_ID||props.getProperty(key)!==plan.report.confirmation)throw new Error('Set V18_LEDGER_REFERENCES_CONFIRM to the exact fresh preview confirmation');
    if(plan.requests.length&&typeof Sheets==='undefined')throw new Error('Enable advanced Google Sheets service');
    props.deleteProperty(key);if(plan.requests.length)guildAtomicWrite_(plan.requests);
    const result={...plan.report,readOnly:false,applied:true,changed:plan.requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildLedgerReferencesV18(){return guildLedgerReferenceOperator_(false);}
function prepareGuildLedgerReferencesV18(){return guildLedgerReferenceOperator_(true);}
