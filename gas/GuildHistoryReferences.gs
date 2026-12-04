// TEST 21: additive account references for bids, attendance and invitations.
// Legacy rows are not assigned automatically without explicit operator verification.
function guildHistorySpecs_(){return [
  {name:'GuildAuctionBids',guild:1,headers:['AuctionID','GuildID','Bidder','Bid','Cost','Date'],refs:[{nick:2,date:5,label:'BidderUUID'}]},
  {name:'GuildAttendance',guild:0,headers:['GuildID','SubmissionID','EventID','EventName','ApprovedAt','SubmittedAt','Nickname','JoinedAt','Status'],refs:[{nick:6,date:7,label:'AccountUUID'}]},
  {name:'GuildInvitations',guild:1,headers:['ID','GuildID','InviterName','InviteeName','Status','CreatedAt','ExpiresAt'],refs:[{nick:2,date:5,label:'InviterUUID'},{nick:3,date:5,label:'InviteeUUID'}]},
  {name:'GuildAuctionSubscriptions',guild:0,headers:['GuildID','AuctionID','Nickname','JoinedAt','Active','UpdatedAt'],refs:[{nick:2,date:3,label:'AccountUUID'}]}
];}
function guildHistorySpec_(name){const s=[...guildHistorySpecs_(),...guildLedgerSpecs_()].find(x=>x.name===name);if(!s)throw new Error('Unknown history schema');return s;}
function guildHistoryHeaders_(s){return [...s.headers,...s.refs.map(x=>x.label)];}
function guildHistoryBound_(rows,s){
  const h=rows[0]||[],n=s.headers.length,extras=h.slice(n);
  if(!extras.some(v=>v!==''&&v!==null&&v!==undefined)){if(rows.slice(1).some(r=>r.slice(n).some(v=>v!==''&&v!==null&&v!==undefined)))throw new Error('Unlabeled historical UUID');return false;}
  if(h.length!==n+s.refs.length||guildHistoryHeaders_(s).some((v,i)=>h[i]!==v))throw new Error('Invalid history UUID schema');
  return true;
}
function guildHistoryAccount_(index,row,ref){
  if(ref.system&&row[ref.nick]==='AUTO'){if(index.has('auto'))throw new Error('Ambiguous automatic actor');return 'SYSTEM:AUTO';}
  if(ref.bidder&&!row[ref.nick]){if(Number(row[8])!==0||Number(row[10])!==0)throw new Error('Hold without bidder');return '';}
  const u=index.get(String(row[ref.nick]||'').trim().toLowerCase());
  if(ref.bidder){if(!u)throw new Error('Unresolved auction bidder');return u[7];}
  const date=guildMemberDate_(row[ref.date]),registered=u&&guildMemberDate_(u[3]);
  if(!u||!date||!registered||date<registered)throw new Error('Unresolved historical account');
  return u[7];
}
function guildHistoryCheckRow_(s,row,index){
  for(let i=0;i<s.refs.length;i++){
    const actual=row[s.headers.length+i],expected=guildHistoryAccount_(index,row,s.refs[i]);
    if(expected===''||expected==='SYSTEM:AUTO'?actual!==expected:!permanentUuidValid_(actual)||actual.toLowerCase()!==expected.toLowerCase())throw new Error('Invalid historical account binding');
  }
}
function guildHistoryCheckRows_(name,rows,predicate){
  const s=guildHistorySpec_(name);if(!guildHistoryBound_(rows,s))return;
  const index=guildAccountIndex_(getSheet('Users').getDataRange().getValues());
  for(const r of rows.slice(1))if(predicate(r))guildHistoryCheckRow_(s,r,index);
}
function guildHistoryRead_(name,guildId){
  const s=guildHistorySpec_(name),rows=getSheet(name,s.headers).getDataRange().getValues(),match=r=>r[s.guild]===guildId;
  guildHistoryCheckRows_(name,rows,match);return rows.slice(1).filter(match);
}
function guildHistoryRecords_(sheet,name,records){
  const s=guildHistorySpec_(name);if(!guildHistoryBound_(sheet.getDataRange().getValues(),s))return records;
  const index=guildAccountIndex_(getSheet('Users').getDataRange().getValues());
  return records.map(record=>{if(record.length!==s.headers.length)throw new Error('Invalid new history row');return [...record,...s.refs.map(ref=>guildHistoryAccount_(index,record,ref))];});
}
function guildHistoryRecord_(sheet,name,record){return guildHistoryRecords_(sheet,name,[record])[0];}
function guildHistoryReferencePlan_(ss,specs=guildHistorySpecs_(),skipRoster=false){
  const report={version:'18-test21',readOnly:true,productionApproved:false,tables:{},blockers:[]},requests=[];
  const block=(sheet,row,code)=>report.blockers.push({sheet,row,code});let index;
  try{index=guildAccountIndex_(ss.getSheetByName('Users').getDataRange().getValues());}catch(e){block('Users',1,'INVALID_ACCOUNT_UUID_SCHEMA');return {report:{...report,canApply:false},requests:[]};}
  for(const s of specs){
    const sh=ss.getSheetByName(s.name),stat=report.tables[s.name]={bound:0,unbound:0,headerNeeded:false};
    if(!sh){block(s.name,1,'MISSING_SHEET');continue;}
    const rows=sh.getDataRange().getValues(),h=rows[0]||[],full=guildHistoryHeaders_(s);let bound;
    try{bound=guildHistoryBound_(rows,s);if(s.headers.some((v,i)=>h[i]!==v)||h.length>full.length)throw new Error();}catch(e){block(s.name,1,'UNEXPECTED_HEADER');continue;}
    if(!bound){if(sh.getMaxColumns()<full.length)requests.push({appendDimension:{sheetId:sh.getSheetId(),dimension:'COLUMNS',length:full.length-sh.getMaxColumns()}});requests.push(guildCellUpdate_(sh,1,s.headers.length+1,s.refs.map(x=>x.label)));stat.headerNeeded=true;}
    for(let i=1;i<rows.length;i++){
      const r=rows[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      try{
        if(!r[s.guild])throw new Error();
        const ids=s.refs.map(ref=>guildHistoryAccount_(index,r,ref));
        const present=r.slice(s.headers.length).some(v=>v!==''&&v!==null&&v!==undefined);
        if(present){if(!bound)throw new Error();guildHistoryCheckRow_(s,r,index);stat.bound++;}
        else{if(bound)throw new Error();requests.push(guildCellUpdate_(sh,i+1,s.headers.length+1,ids));stat.unbound++;}
      }catch(e){block(s.name,i+1,'UNRESOLVED_OR_MISMATCHED_ACCOUNT');}
    }
  }
  // An old pending submission can award a replacement account. Resolve before migration,
  // rather than retroactively inventing an identity for its roster snapshot.
  if(!skipRoster){
  const subs=ss.getSheetByName('GuildDKPSubmissions');
  if(!subs)block('GuildDKPSubmissions',1,'MISSING_SHEET');else{
    const rows=subs.getDataRange().getValues();
    for(let i=1;i<rows.length;i++)if(rows[i][8]==='pending'){
      try{const r=rows[i],snapshot=JSON.parse(r[10]||'null');if(!Array.isArray(snapshot)||!snapshot.length)throw new Error();
        const seen=new Set();for(const e of snapshot){const nick=String(e[0]||'').toLowerCase();if(!Array.isArray(e)||seen.has(nick)||!guildMemberDate_(r[9])||guildMemberDate_(e[1])>guildMemberDate_(r[9]))throw new Error();seen.add(nick);const expected=guildHistoryAccount_(index,e,{nick:0,date:1});if(!permanentUuidValid_(e[2])||e[2].toLowerCase()!==expected.toLowerCase())throw new Error();}
      }catch(e){block('GuildDKPSubmissions',i+1,'PENDING_LEGACY_ROSTER');}
    }
  }
  }
  report.canApply=report.blockers.length===0;return {report,requests:report.canApply?requests:[]};
}
function guildHistoryReferenceOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'history',()=>guildHistoryReferencePlan_(ss));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('History reference migration blocked');
    const props=PropertiesService.getScriptProperties(),key='V18_HISTORY_REFERENCES_CONFIRM';
    if(ss.getId()!==SHEET_ID||props.getProperty(key)!==plan.report.confirmation)throw new Error('Set V18_HISTORY_REFERENCES_CONFIRM to the exact fresh preview confirmation');
    if(plan.requests.length&&typeof Sheets==='undefined')throw new Error('Enable advanced Google Sheets service');
    props.deleteProperty(key);if(plan.requests.length)guildAtomicWrite_(plan.requests);
    const result={...plan.report,readOnly:false,applied:true,changed:plan.requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildHistoryReferencesV18(){return guildHistoryReferenceOperator_(false);}
function prepareGuildHistoryReferencesV18(){return guildHistoryReferenceOperator_(true);}
