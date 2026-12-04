// Operator-only, read-only migration preflight. Not exposed through doPost.
// Returns sheet names and row numbers, never account passwords, email, screenshots or cell values.
function guildMigrationAudit_(ss, triggerNames) {
  const report={version:'18-test12',readOnly:true,counts:{},missingSheets:[],issues:[],legacy:{},triggers:{present:[],missing:[],review:[]}};
  const issue=(severity,code,sheet,row)=>report.issues.push({severity,code,sheet,row});
  const schemas={Users:['Никнейм','Пароль','Роль','Дата','Email','Status'],Guilds:['ID','Name','Leader'],GuildMembers:['GuildID','PlayerName','Role','JoinedAt'],GuildDKP:['Nickname','GuildID','Balance','History'],GuildSettings:['GuildID','Key','Value'],GuildEvents:['ID','GuildID','Name','DKP'],GuildDKPSubmissions:['ID','GuildID','Submitter','EventID','EventName','EventDKP','Screenshots','Nicks','Status','Date'],GuildAttendance:['GuildID','SubmissionID','EventID','EventName','ApprovedAt','SubmittedAt','Nickname','JoinedAt','Status'],GuildAuctions:['ID','GuildID','Item','Quantity','StartBid','EndAt','Status','Creator','Bid','Bidder','HeldDKP','Rules','Delivered','CreatedAt','ClosedAt'],GuildAuctionBids:['AuctionID','GuildID','Bidder','Bid','Cost','Date'],GuildQueue:['ID','GuildID','ItemName'],GuildAuctionSubscriptions:['GuildID','AuctionID','Nickname','JoinedAt','Active','UpdatedAt'],GuildFinancialOperations:guildFinancialOperationHeaders_(),GuildLegacyDkpImports:guildLegacyImportHeaders_()};
  const read=(name,headers)=>{const sheet=ss.getSheetByName(name);if(!sheet){report.missingSheets.push(name);report.counts[name]=0;return [];}const last=sheet.getLastRow();if(!last){report.counts[name]=0;return [];}const width=headers?headers.length:1;if(sheet.getLastColumn()<width){issue('error','SCHEMA_WIDTH',name,1);report.counts[name]=Math.max(0,last-1);return [];}const values=sheet.getRange(1,1,last,width).getValues();if(headers&&headers.some((h,i)=>values[0][i]!==h)){issue('error','SCHEMA_HEADER',name,1);report.counts[name]=Math.max(0,last-1);return [];}const rows=values.slice(1).map((r,i)=>({r,n:i+2})).filter(x=>x.r.some(v=>v!==''&&v!==null));report.counts[name]=rows.length;return rows;};
  const t={};for(const [name,headers] of Object.entries(schemas))t[name]=read(name,headers);
  const nick=v=>String(v||'').trim().toLowerCase();const id=v=>typeof v==='string'&&v.trim()===v?v:'';const key=(...v)=>JSON.stringify(v);const number=v=>v!==''&&v!==null&&typeof v!=='boolean'&&Number.isFinite(Number(v));
  const json=(v,type)=>{try{const o=JSON.parse(v);return type==='array'?Array.isArray(o):!!o&&typeof o==='object'&&!Array.isArray(o);}catch(e){return false;}};
  const index=(name,fn)=>{const m=new Map();for(const x of t[name]){const k=fn(x.r);if(!k){issue('error','MISSING_KEY',name,x.n);continue;}if(!m.has(k))m.set(k,[]);m.get(k).push(x);}for(const a of m.values())if(a.length>1)for(const x of a)issue('error','DUPLICATE_KEY',name,x.n);return m;};
  const users=index('Users',r=>nick(r[0])),guilds=index('Guilds',r=>id(r[0])),members=index('GuildMembers',r=>nick(r[1])),balances=index('GuildDKP',r=>id(r[1])&&nick(r[0])?key(r[1],nick(r[0])):'');
  const events=index('GuildEvents',r=>id(r[0])&&id(r[1])?key(r[1],r[0]):''),subs=index('GuildDKPSubmissions',r=>id(r[0])&&id(r[1])?key(r[1],r[0]):''),lots=index('GuildAuctions',r=>id(r[0])&&id(r[1])?key(r[1],r[0]):'');
  index('GuildSettings',r=>id(r[0])&&id(r[1])?key(r[0],r[1]):'');index('GuildQueue',r=>id(r[0])&&id(r[1])?key(r[1],r[0]):'');index('GuildAttendance',r=>id(r[0])&&id(r[1])&&nick(r[6])?key(r[0],r[1],nick(r[6])):'');
  const single=(m,k)=>(m.get(k)||[]).length===1;const guildRef=(name,x,col)=>{if(!single(guilds,x.r[col]))issue('error','UNKNOWN_OR_AMBIGUOUS_GUILD',name,x.n);};
  for(const x of t.GuildMembers){const r=x.r;guildRef('GuildMembers',x,0);const u=users.get(nick(r[1]))||[];if(u.length!==1)issue('error','UNKNOWN_OR_AMBIGUOUS_ACCOUNT','GuildMembers',x.n);else if(!['Игрок','Модератор','Админ'].includes(u[0].r[2])||String(u[0].r[5]).toLowerCase()==='banned')issue('warning','INACTIVE_ACCOUNT_MEMBER','GuildMembers',x.n);if(!['leader','officer','member'].includes(r[2]))issue('error','INVALID_ROLE','GuildMembers',x.n);if(!guildMemberDate_(r[3]))issue('error','INVALID_JOIN_DATE','GuildMembers',x.n);if(!single(balances,key(r[0],nick(r[1]))))issue('error','MISSING_OR_AMBIGUOUS_BALANCE','GuildMembers',x.n);}
  // Older tables can still be audited before the additive ArchivedAt migration.
  const archivedGuilds=new Set(),guildSheet=ss.getSheetByName('Guilds');
  let archiveRows=[];
  if(guildSheet&&guildSheet.getLastColumn()>=10&&guildSheet.getLastRow()>0){
    const rows=guildSheet.getRange(1,1,guildSheet.getLastRow(),10).getValues();
    if(rows[0][9]==='ArchivedAt')archiveRows=rows;
  }
  for(const x of t.Guilds){
    const gm=t.GuildMembers.filter(m=>m.r[0]===x.r[0]),leaders=gm.filter(m=>m.r[2]==='leader'),row=archiveRows[x.n-1];
    if(row&&row[9]){
      archivedGuilds.add(x.r[0]);
      if(!guildMemberDate_(row[9])||gm.length||Number(row[7])!==0||Number(row[6])!==0)issue('error','INVALID_ARCHIVED_GUILD','Guilds',x.n);
    }else if(leaders.length!==1||nick(leaders[0].r[1])!==nick(x.r[2]))issue('error','LEADER_MISMATCH','Guilds',x.n);
  }
  for(const x of t.GuildDKP){const r=x.r;guildRef('GuildDKP',x,1);if(!number(r[2]))issue('error','INVALID_BALANCE','GuildDKP',x.n);if(!json(r[3]||'[]','array'))issue('error','INVALID_HISTORY','GuildDKP',x.n);if(String(r[3]||'').length>=45000)issue('warning','HISTORY_NEAR_CELL_LIMIT','GuildDKP',x.n);if(!single(users,nick(r[0])))issue('warning','HISTORICAL_ACCOUNT_UNRESOLVED','GuildDKP',x.n);}
  for(const x of t.GuildSettings){guildRef('GuildSettings',x,0);let v;try{v=JSON.parse(x.r[2]);}catch(e){}if(!validGuildSetting_(x.r[1],v))issue('warning','UNRECOGNIZED_OR_INVALID_SETTING','GuildSettings',x.n);}
  for(const name of ['GuildEvents','GuildDKPSubmissions','GuildAuctions','GuildAuctionBids','GuildQueue'])for(const x of t[name])guildRef(name,x,1);
  for(const x of t.GuildDKPSubmissions){const r=x.r;if(!['pending','approved','rejected'].includes(r[8]))issue('error','INVALID_SUBMISSION_STATUS','GuildDKPSubmissions',x.n);if(!single(events,key(r[1],r[3])))issue('warning','EVENT_REFERENCE_UNRESOLVED','GuildDKPSubmissions',x.n);}
  for(const x of t.GuildAttendance){const r=x.r;guildRef('GuildAttendance',x,0);if(!single(subs,key(r[0],r[1]))||(subs.get(key(r[0],r[1]))||[])[0]?.r[8]!=='approved')issue('error','ATTENDANCE_WITHOUT_APPROVAL','GuildAttendance',x.n);if(!['attended','missed','excused'].includes(r[8])||!guildMemberDate_(r[7])||!guildMemberDate_(r[4]))issue('error','INVALID_ATTENDANCE','GuildAttendance',x.n);}
  for(const x of t.GuildAuctions){const r=x.r;if(!['active','completed','cancelled','no_bids'].includes(r[6])||!json(r[11],'object')||!guildMemberDate_(r[5]))issue('error','INVALID_AUCTION','GuildAuctions',x.n);if(r[6]==='active'){if(r[9]){if(!number(r[10])||!Number.isSafeInteger(Number(r[10]))||Number(r[10])<=0||!single(balances,key(r[1],nick(r[9]))))issue('error','INVALID_ACTIVE_HOLD','GuildAuctions',x.n);}else if(Number(r[10])!==0||Number(r[8])!==0)issue('error','HOLD_WITHOUT_BIDDER','GuildAuctions',x.n);}}
  for(const x of t.GuildAuctionBids)if(!single(lots,key(x.r[1],x.r[0])))issue('error','BID_WITHOUT_GUILD_LOT','GuildAuctionBids',x.n);
  for(const x of t.GuildAuctionSubscriptions){guildRef('GuildAuctionSubscriptions',x,0);if(!single(lots,key(x.r[0],x.r[1])))issue('warning','SUBSCRIPTION_WITHOUT_GUILD_LOT','GuildAuctionSubscriptions',x.n);}
  index('GuildFinancialOperations',r=>permanentUuidValid_(r[0])?r[0].toLowerCase():'');
  const receiptBids=new Set(t.GuildAuctionBids.map(x=>key(x.r[0],x.r[1],nick(x.r[2]),x.r[3],x.r[4])));
  for(const x of t.GuildFinancialOperations){const r=x.r;
    if(!['adjustGuildDKP','donateToGuild','distributeGuildTreasury','createGuildAuction','bidGuildAuction'].includes(r[2])||!nick(r[3])||!nick(r[5])||r[4]&&!permanentUuidValid_(r[4])||r[6]&&!permanentUuidValid_(r[6])||typeof r[7]!=='number'||!Number.isFinite(r[7])||r[7]===0||Math.abs(r[7])>1000000000||['donateToGuild','distributeGuildTreasury','createGuildAuction','bidGuildAuction'].includes(r[2])&&r[7]<=0||!guildMemberDate_(r[9]))issue('error','INVALID_FINANCIAL_OPERATION','GuildFinancialOperations',x.n);
    if(r[2]==='createGuildAuction'||r[2]==='bidGuildAuction'){
      guildRef('GuildFinancialOperations',x,1);
      const actorMatches=nick(r[3])===nick(r[5])&&r[4]===r[6]&&Number.isSafeInteger(r[7]);
      let linked=false;
      if(r[2]==='createGuildAuction'){
        const lot=lots.get(key(r[1],'GA_'+String(r[0]).toLowerCase()))||[];
        linked=typeof r[8]==='string'&&/^lot:[a-f0-9]{64}$/.test(r[8])&&lot.length===1&&nick(lot[0].r[7])===nick(r[3])&&lot[0].r[4]===r[7];
      }else{
        try{const ref=JSON.parse(r[8]);linked=Array.isArray(ref)&&ref.length===2&&typeof ref[0]==='string'&&ref[0].length>0&&ref[0].length<=200&&validSettingNumber_(ref[1],1,1000000000,true)&&single(lots,key(r[1],ref[0]))&&receiptBids.has(key(ref[0],r[1],nick(r[3]),r[7],ref[1]));}catch(e){}
      }
      if(!actorMatches||!linked)issue('error','INVALID_AUCTION_OPERATION_RECEIPT','GuildFinancialOperations',x.n);
    }
  }
  index('GuildLegacyDkpImports',r=>nick(r[0]));
  for(const x of t.GuildLegacyDkpImports){const r=x.r;
    if(r[0]!==nick(r[0])||!/^[a-f0-9]{64}$/.test(r[1])||!permanentUuidValid_(r[2])||typeof r[3]!=='string'||!r[3]||typeof r[4]!=='number'||!Number.isFinite(r[4])||r[4]<=0||r[4]>1000000000||!guildMemberDate_(r[5]))issue('error','INVALID_LEGACY_IMPORT_RECEIPT','GuildLegacyDkpImports',x.n);
  }
  // Legacy records are not assigned to current guilds, even when membership is unambiguous today.
  const legacyNames=guildLegacySheetNames_();
  for(const name of legacyNames){const s=ss.getSheetByName(name);const count=s?Math.max(0,s.getLastRow()-1):0;report.legacy[name]=count;if(count)issue('review','LEGACY_RECORDS_REQUIRE_EXPLICIT_DISPOSITION',name,0);}
  const old=ss.getSheetByName('Auctions');if(old&&old.getLastRow()>1){if(old.getLastColumn()<14||old.getRange(1,14,1,1).getValues()[0][0]!=='Status')issue('error','LEGACY_AUCTION_SCHEMA','Auctions',1);else old.getRange(2,14,old.getLastRow()-1,1).getValues().forEach((r,i)=>{if(String(r[0]).toLowerCase()==='active')issue('error','LEGACY_ACTIVE_AUCTION','Auctions',i+2);});}
  const expected=['autoCloseGuildAuctions','autoApplyGuildPenalties','sendGuildAuctionReminders','cleanupExpiredSessions'];const names=Array.isArray(triggerNames)?triggerNames:[];report.triggers.present=expected.filter(n=>names.includes(n));report.triggers.missing=expected.filter(n=>!names.includes(n));report.triggers.review=names.filter(n=>!expected.includes(n));for(const n of expected)if(names.filter(x=>x===n).length>1)issue('warning','DUPLICATE_TRIGGER','Triggers',0);
  if(report.triggers.review.length)issue('review','OTHER_TRIGGERS_REQUIRE_REVIEW','Triggers',0);
  if(report.missingSheets.includes('Users'))issue('error','MISSING_USERS','Users',0);
  for(const x of t.GuildAuctions)if(archivedGuilds.has(x.r[1])&&(x.r[6]==='active'||x.r[6]==='completed'&&x.r[12]!==true&&x.r[12]!=='true'))issue('error','ARCHIVED_GUILD_OPEN_AUCTION','GuildAuctions',x.n);
  for(const x of t.GuildDKPSubmissions)if(archivedGuilds.has(x.r[1])&&x.r[8]==='pending')issue('error','ARCHIVED_GUILD_PENDING_RAID','GuildDKPSubmissions',x.n);
  if(archivedGuilds.size){const qs=ss.getSheetByName('GuildQueue');if(qs&&qs.getLastRow()>1&&qs.getLastColumn()>=11){const qr=qs.getRange(2,1,qs.getLastRow()-1,11).getValues();qr.forEach((r,i)=>{if(archivedGuilds.has(r[1])&&r[10]==='pending')issue('error','ARCHIVED_GUILD_PENDING_QUEUE','GuildQueue',i+2);});}}
  guildDkpHistoryAudit_(ss,issue);
  report.summary={errors:report.issues.filter(x=>x.severity==='error').length,warnings:report.issues.filter(x=>x.severity==='warning').length,review:report.issues.filter(x=>x.severity==='review').length};
  report.readyForManualReview=report.summary.errors===0;report.productionApproved=false;return report;
}
function auditGuildMigrationV18(){const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Сервер занят; повторите аудит');requestSpreadsheet_=null;try{const result=guildMigrationAudit_(getSpreadsheet_(),ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()));console.log(JSON.stringify(result));return result;}finally{requestSpreadsheet_=null;lock.releaseLock();}}
