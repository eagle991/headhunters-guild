// TEST 29: bind operator confirmation to the actual input snapshot, not only the DB ID.
// This is an operator-side stale-plan guard, not a lock on external Sheets editors.
function guildMigrationStageSnapshot_(ss, stage){
  const names={
    schema:()=>['Users',...Object.keys(guildMigrationSchemas_()),...guildLegacySheetNames_()],
    identity:()=>identityMigrationSpecs_().map(x=>x.name),
    accounts:()=>['Users',...guildAccountReferenceSpecs_().map(x=>x.name)],
    catalog:()=>['Items','PlayerItems','ItemIcons'],
    history:()=>['Users','GuildDKPSubmissions',...guildHistorySpecs_().map(x=>x.name)],
    ledger:()=>['Users','GuildAuctionBids',...guildLedgerSpecs_().map(x=>x.name)],
    dkpIndex:()=>['GuildDKP','GuildDkpHistoryArchive','GuildDkpHistoryArchiveIndex']
  };
  if(!Object.prototype.hasOwnProperty.call(names,stage))throw new Error('Unknown migration stage');
  const snapshot=[];
  for(const name of [...new Set(names[stage]())].sort()){
    const sh=ss.getSheetByName(name);
    if(!sh){snapshot.push([name,null]);continue;}
    // Schema preparation only adds missing sheets/headers. Hash its structure, not large legacy images.
    // The audit/plan result is also included in the confirmation below.
    let range;
    if(stage==='schema'){
      const rows=sh.getLastRow(),width=sh.getLastColumn();
      range=rows&&width?sh.getRange(1,1,1,width):null;
      snapshot.push([name,sh.getSheetId(),rows,width,sh.getMaxColumns(),range?guildLegacyImportDigest_([range.getValues(),range.getFormulas()]):null]);
    }else if(stage==='dkpIndex'&&name==='GuildDkpHistoryArchive'){
      const rows=sh.getLastRow(),width=Math.min(4,sh.getLastColumn());
      range=rows&&width?sh.getRange(1,1,rows,width):null;
      snapshot.push([name,sh.getSheetId(),rows,width,range?guildLegacyImportDigest_([range.getValues()]):null]);
    }else{
      range=sh.getDataRange();
      // Hash each sheet separately; never return the cell values or individual hashes to the operator.
      snapshot.push([name,sh.getSheetId(),sh.getMaxColumns(),guildLegacyImportDigest_([range.getValues(),range.getFormulas()])]);
    }
  }
  // Newly allocated sheet IDs depend on all existing sheet IDs, including unrelated sheets.
  if(stage==='schema')snapshot.push(['sheetIds',ss.getSheets().map(sh=>sh.getSheetId()).sort((a,b)=>a-b)]);
  return guildLegacyImportDigest_(snapshot);
}
function guildMigrationStagePlan_(ss,stage,build){
  const triggers=ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()).sort();
  const before=guildMigrationStageSnapshot_(ss,stage);
  const plan=build(triggers);
  const after=guildMigrationStageSnapshot_(ss,stage);
  const finalTriggers=ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()).sort();
  const report=plan.report;report.confirmation=null;
  if(triggers.length||finalTriggers.length){report.blockers.push({sheet:'Triggers',row:0,code:'STOP_PROJECT_TRIGGERS'});report.canApply=false;}
  if(before!==after){report.blockers.push({sheet:'Migration',row:0,code:'SNAPSHOT_CHANGED_DURING_PREVIEW'});report.canApply=false;}
  if(report.canApply===true){
    report.confirmation=ss.getId()+':'+stage+':'+guildLegacyImportDigest_([APP_VERSION,ss.getId(),stage,after,report,plan.requests||[]]);
  }
  return plan;
}

// TEST 13: operator-only preparation of the guild schema. No historical data is assigned or copied.
function guildMigrationSchemas_(){return {"GuildAttendance":["GuildID","SubmissionID","EventID","EventName","ApprovedAt","SubmittedAt","Nickname","JoinedAt","Status"],"GuildAuctionBids":["AuctionID","GuildID","Bidder","Bid","Cost","Date"],"GuildAuctionCorrections":["ID","GuildID","AuctionID","Actor","Winner","OldCost","NewCost","Reason","Date"],"GuildAuctionReminders":["GuildID","AuctionID","Deadline","SentAt","Recipients"],"GuildAuctionSubscriptions":["GuildID","AuctionID","Nickname","JoinedAt","Active","UpdatedAt"],"GuildAuctionWinnerCorrections":["ID","GuildID","AuctionID","Actor","OldWinner","NewWinner","OldBid","NewBid","OldCost","NewCost","Reason","Date"],"GuildAuctions":["ID","GuildID","Item","Quantity","StartBid","EndAt","Status","Creator","Bid","Bidder","HeldDKP","Rules","Delivered","CreatedAt","ClosedAt"],"GuildDKP":["Nickname","GuildID","Balance","History"],"GuildDkpHistoryArchive":guildDkpArchiveHeaders_(),"GuildDkpHistoryArchiveIndex":guildDkpArchiveIndexHeaders_(),"GuildDKPSubmissions":["ID","GuildID","Submitter","EventID","EventName","EventDKP","Screenshots","Nicks","Status","Date","RosterSnapshot"],"GuildEmblems":["GuildID","EmblemData","Date"],"GuildEvents":["ID","GuildID","Name","DKP","Description","CreatedBy","CreatedAt"],"GuildInvitations":["ID","GuildID","InviterName","InviteeName","Status","CreatedAt","ExpiresAt"],"GuildMembers":["GuildID","PlayerName","Role","JoinedAt"],"GuildPenaltyAudit":["GuildID","Action","ReferenceID","Nickname","JoinedAt","Previous","Next","Reason","Date","Actor"],"GuildPenaltyOverrides":["GuildID","Nickname","JoinedAt","Mode","Amount","Threshold","Reason","ChangedAt","Actor"],"GuildPenaltyRuns":["GuildID","Nickname","JoinedAt","PeriodStart","PeriodEnd","Eligible","Missed","Amount","AppliedAt","RunID","Actor"],"GuildQueue":["ID","GuildID","ItemName","ItemSection","ItemTier","ItemColor","ItemEnhancement","IsPrime","IsBoss","Recipient","Status","CreatedBy","CreatedAt","GivenAt","Notes"],"GuildQueueAudit":["ID","GuildID","QueueID","Action","Actor","Date"],"GuildScreenshots":guildScreenshotHeaders_(),"GuildSettings":["GuildID","Key","Value"],"GuildFinancialOperations":guildFinancialOperationHeaders_(),"GuildLegacyDkpImports":guildLegacyImportHeaders_(),"GuildTransactions":["GuildID","PlayerName","Amount","Type","Date","Reason"],"Guilds":["ID","Name","Leader","Description","Icon","CreatedAt","DKP","MembersCount","TotalRating","ArchivedAt"]};}
// Plan only. Neither missing sheets nor existing data are modified here.
function guildMigrationPreparePlan_(ss,triggerNames){
  const audit=guildMigrationAudit_(ss,triggerNames),schemas=guildMigrationSchemas_();
  const report={version:'18-test13',readOnly:true,created:[],extended:[],unchanged:[],blockers:[],auditErrors:audit.summary.errors,legacy:audit.legacy,productionApproved:false};
  const requests=[], used=new Set(ss.getSheets().map(s=>s.getSheetId()));let nextId=1;
  const cells=(sheetId,col,headers)=>({updateCells:{start:{sheetId,rowIndex:0,columnIndex:col},rows:[{values:headers.map(h=>({userEnteredValue:{stringValue:h}}))}],fields:'userEnteredValue'}});
  const block=(sheet,code)=>report.blockers.push({sheet,code});
  for(const [name,headers] of Object.entries(schemas)){
    const sheet=ss.getSheetByName(name);
    if(!sheet){
      while(used.has(nextId))nextId++;const sheetId=nextId++;used.add(sheetId);
      requests.push({addSheet:{properties:{sheetId,title:name,gridProperties:{rowCount:100,columnCount:Math.max(headers.length,20),frozenRowCount:1}}}},cells(sheetId,0,headers));
      report.created.push(name);continue;
    }
    const width=sheet.getLastColumn();
    if(sheet.getLastRow()<1||width<1){block(name,'EMPTY_EXISTING_SHEET');continue;}
    const actual=sheet.getRange(1,1,1,width).getValues()[0];
    const matches=actual.every((h,i)=>h===headers[i]);
    if(matches&&width===headers.length){
      if(name==='GuildScreenshots'){const occupied=sheet.getRange(1,1,sheet.getLastRow(),width).getValues().slice(1).filter(r=>r.some(v=>v!==''&&v!==null));if(new Set(occupied.map(r=>r[0])).size!==screenshotGroups_(occupied,'guild').size){block(name,'INVALID_SCREENSHOT_FRAGMENTS');continue;}}
      report.unchanged.push(name);continue;
    }
    // Officer permissions and the additive account reference migration are recognized schemas.
    if(name==='GuildMembers'&&headers.every((h,i)=>actual[i]===h)&&actual[4]==='Permissions'&&(width===5||width===6&&actual[5]==='AccountUUID')||name==='GuildDKP'&&width===5&&headers.every((h,i)=>actual[i]===h)&&actual[4]==='AccountUUID'){report.unchanged.push(name);continue;}

    const history=[...guildHistorySpecs_(),...guildLedgerSpecs_()].find(s=>s.name===name);
    if(history&&width===guildHistoryHeaders_(history).length&&guildHistoryHeaders_(history).every((h,i)=>actual[i]===h)){report.unchanged.push(name);continue;}

    // TEST 33: older raid uploads wrote fragment columns without headers.
    if(name==='GuildScreenshots'&&headers.slice(0,5).every((h,i)=>actual[i]===h)&&width>=5&&width<=7&&[actual[5],actual[6]].every(v=>v===undefined||v==='')){
      const all=sheet.getRange(1,1,sheet.getLastRow(),width).getValues();
      const occupied=all.slice(1).filter(r=>r.some(v=>v!==''&&v!==null));
      if(new Set(occupied.map(r=>r[0])).size!==screenshotGroups_(occupied,'guild').size){block(name,'INVALID_SCREENSHOT_FRAGMENTS');continue;}
      if(sheet.getMaxColumns()<headers.length)requests.push({appendDimension:{sheetId:sheet.getSheetId(),dimension:'COLUMNS',length:headers.length-sheet.getMaxColumns()}});
      requests.push(cells(sheet.getSheetId(),5,headers.slice(5)));report.extended.push(name);continue;
    }
    // The only known additive legacy schema: do not infer historical roster snapshots.
    if(['GuildDKPSubmissions','Guilds'].includes(name)&&matches&&width===headers.length-1){
      if(sheet.getMaxColumns()<headers.length)requests.push({appendDimension:{sheetId:sheet.getSheetId(),dimension:'COLUMNS',length:headers.length-sheet.getMaxColumns()}});
      requests.push(cells(sheet.getSheetId(),width,headers.slice(width)));report.extended.push(name);continue;
    }
    block(name,'UNEXPECTED_EXISTING_SCHEMA');
  }
  if(audit.summary.errors)block('Audit','PREFLIGHT_ERRORS');
  report.canApply=report.blockers.length===0;report.requestCount=report.canApply?requests.length:0;
  return {report,requests:report.canApply?requests:[]};
}
function guildMigrationPrepareOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Сервер занят; повторите подготовку');
  requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'schema',names=>guildMigrationPreparePlan_(ss,names));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('Подготовка заблокирована: выполните предварительный аудит и устраните ошибки');
    // A project property is an explicit, single-use operator authorization for this exact spreadsheet.
    const props=PropertiesService.getScriptProperties(),key='V18_SCHEMA_PREPARE_CONFIRM';
    if(props.getProperty(key)!==plan.report.confirmation||ss.getId()!==SHEET_ID)throw new Error('Set V18_SCHEMA_PREPARE_CONFIRM to the exact fresh preview confirmation');
    if(plan.requests.length&&typeof Sheets==='undefined')throw new Error('Включите расширенный сервис Google Sheets API');
    props.deleteProperty(key);
    if(plan.requests.length)guildAtomicWrite_(plan.requests);
    const result={...plan.report,readOnly:false,applied:true,changed:plan.requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildMigrationV18(){return guildMigrationPrepareOperator_(false);}
function prepareGuildMigrationV18(){return guildMigrationPrepareOperator_(true);}
