// TEST 24: single read-only operator report, in dependency order. Never a production approval.
function guildMigrationReadiness_(ss,triggerNames){
  const report={version:APP_VERSION,readOnly:true,productionApproved:false,stages:[],audit:null,legacy:null,triggers:null,next:null,allSchemaStagesReady:false,operatorReviewRequired:true};
  const steps=[
    ['schema','previewGuildMigrationV18','prepareGuildMigrationV18',()=>guildMigrationPreparePlan_(ss,triggerNames),p=>p.requests.length],
    ['identity','previewGuildIdentityV18','prepareGuildIdentityV18',()=>identityMigrationPlan_(ss),p=>p.headers.length+p.pending.length],
    ['accounts','previewGuildAccountReferencesV18','prepareGuildAccountReferencesV18',()=>guildAccountReferencePlan_(ss),p=>p.requests.length],
    ['catalog','previewGuildCatalogReferencesV18','prepareGuildCatalogReferencesV18',()=>catalogReferenceMigrationPlan_(ss),p=>p.requests.length],
    ['history','previewGuildHistoryReferencesV18','prepareGuildHistoryReferencesV18',()=>guildHistoryReferencePlan_(ss),p=>p.requests.length],
    ['ledger','previewGuildLedgerReferencesV18','prepareGuildLedgerReferencesV18',()=>guildLedgerReferencePlan_(ss),p=>p.requests.length],
    ['dkpIndex','previewGuildDkpArchiveIndexV18','prepareGuildDkpArchiveIndexV18',()=>guildDkpArchiveIndexPlan_(ss),p=>p.requests.length]
  ];
  try{
    const audit=guildMigrationAudit_(ss,triggerNames);
    report.audit=audit.summary;report.legacy=audit.legacy;report.triggers=audit.triggers;
    report.auditIssues=audit.issues;
    if(audit.summary.errors)report.next={action:'auditGuildMigrationV18',reason:'AUDIT_ERRORS'};
  }catch(e){report.next={action:'auditGuildMigrationV18',reason:'AUDIT_READ_FAILED'};}
  for(const [name,preview,prepare,plan,count] of steps){
    const stage={name,preview,prepare,status:'notChecked',pendingChanges:null,blockers:[]};report.stages.push(stage);
    if(report.next)continue;
    try{
      const p=plan();
      if(p.report.canApply!==true){stage.status='blocked';stage.blockers=(p.report.blockers||[]).map(b=>({sheet:b.sheet,row:b.row||0,code:b.code}));report.next={action:preview,reason:'BLOCKED'};continue;}
      stage.pendingChanges=count(p);
      if(!Number.isSafeInteger(stage.pendingChanges)||stage.pendingChanges<0)throw new Error('Invalid migration count');
      if(stage.pendingChanges){stage.status='pending';report.next={action:preview,prepare,reason:'CHANGES_REQUIRED'};}
      else stage.status='ready';
    }catch(e){stage.status='blocked';stage.blockers=[{sheet:'',row:0,code:'STAGE_READ_FAILED'}];report.next={action:preview,reason:'BLOCKED'};}
  }
  report.allSchemaStagesReady=report.stages.every(s=>s.status==='ready');
  if(report.allSchemaStagesReady)report.next={action:'manualReview',reason:'LEGACY_DISPOSITION_AND_LIVE_ACCEPTANCE_REQUIRED',preview:'previewGuildLegacyDispositionV18'};
  return report;
}
function reportGuildMigrationReadinessV18(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Сервер занят; повторите проверку');
  requestSpreadsheet_=null;
  try{const result=guildMigrationReadiness_(getSpreadsheet_(),ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()));result.maintenancePaused=guildMigrationPaused_();console.log(JSON.stringify(result));return result;}
  finally{requestSpreadsheet_=null;lock.releaseLock();}
}
