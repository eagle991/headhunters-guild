// TEST 27: operator-only runtime readiness and repeat-safe clock trigger setup.
// This does not start a deployment or approve production operation.
// TEST 28: an absent, stale or malformed activation receipt is closed by default.
// This cheap property check is always used inside the shared ScriptLock.
function guildRuntimeActivationValue_(){return JSON.stringify({version:APP_VERSION,spreadsheetId:SHEET_ID});}
function guildRuntimeActivated_(){
  return SHEET_ID!=='REPLACE_WITH_TEST_SPREADSHEET_ID'&&PropertiesService.getScriptProperties().getProperty('V18_RUNTIME_ACTIVATION')===guildRuntimeActivationValue_();
}
function guildRuntimeSchedule_(){return [
  {handler:'autoCloseGuildAuctions',unit:'minutes',interval:5},
  {handler:'sendGuildAuctionReminders',unit:'minutes',interval:5},
  {handler:'autoApplyGuildPenalties',unit:'hours',interval:1},
  {handler:'cleanupExpiredSessions',unit:'days',interval:1}
];}
function guildRuntimeSetupPlan_(ss, triggers, props){
  const report={version:APP_VERSION,productionApproved:false,readOnly:true,blockers:[],schedule:guildRuntimeSchedule_().map(x=>({...x,status:'missing'})),schemaReady:false,archiveConfirmed:false,advancedSheetsAccessible:false,confirmation:null};
  const block=code=>report.blockers.push(code);
  const id=ss.getId();
  report.runtimeActivated=id===SHEET_ID&&id!=='REPLACE_WITH_TEST_SPREADSHEET_ID'&&props.V18_MIGRATION_PAUSE==null&&props.V18_RUNTIME_ACTIVATION===guildRuntimeActivationValue_();
  if(id!==SHEET_ID||id==='REPLACE_WITH_TEST_SPREADSHEET_ID')block('CONFIGURE_TEST_SPREADSHEET');
  if(props.V18_MIGRATION_PAUSE!==null&&props.V18_MIGRATION_PAUSE!==undefined)block('MAINTENANCE_ACTIVE');
  if(typeof props.RF_PASSWORD_PEPPER!=='string'||props.RF_PASSWORD_PEPPER.length<32)block('PASSWORD_PEPPER_NOT_CONFIGURED');
  if(typeof props.RF_ADMIN_KEY!=='string'||props.RF_ADMIN_KEY.length<16||typeof props.RF_MOD_KEY!=='string'||props.RF_MOD_KEY.length<16||new Set([props.RF_ADMIN_KEY,props.RF_MOD_KEY,props.RF_PASSWORD_PEPPER]).size!==3)block('INDEPENDENT_ROLE_KEYS_REQUIRED');
  try{const response=Sheets.Spreadsheets.get(id,{fields:'spreadsheetId'});report.advancedSheetsAccessible=response.spreadsheetId===id;}catch(e){}
  if(!report.advancedSheetsAccessible)block('ADVANCED_SHEETS_READ_FAILED');
  let archiveSnapshot=null;
  const snapshot=[];const counts=new Map();const names=[];
  try{
    for(const t of triggers){
      const name=t.getHandlerFunction();names.push(name);
      const spec=report.schedule.find(x=>x.handler===name);
      const clock=t.getTriggerSource()===ScriptApp.TriggerSource.CLOCK&&t.getEventType()===ScriptApp.EventType.CLOCK;
      if(!spec||!clock){block('UNEXPECTED_TRIGGER');continue;}
      counts.set(name,(counts.get(name)||0)+1);snapshot.push([name,t.getUniqueId()]);
    }
    for(const spec of report.schedule){const count=counts.get(spec.handler)||0;if(count>1){spec.status='duplicate';block('DUPLICATE_TRIGGER');}else if(count===1)spec.status='present';}
  }catch(e){block('TRIGGER_INSPECTION_FAILED');}
  try{const ready=guildMigrationReadiness_(ss,names);report.schemaReady=ready.allSchemaStagesReady&&!!ready.audit&&ready.audit.errors===0;}catch(e){}
  if(!report.schemaReady)block('MIGRATION_SCHEMA_NOT_READY');
  try{
    // The archive was acknowledged while triggers were stopped. Inspect the same
    // historical data independently of the current, permitted runtime triggers.
    const legacy=guildLegacyDispositionPlan_(ss,[],props);
    let receipt;try{receipt=JSON.parse(props.V18_LEGACY_DISPOSITION_RECEIPT||'null');}catch(e){}
    archiveSnapshot=[legacy.confirmation||null,legacy.policy||null,props.V18_LEGACY_DISPOSITION_RECEIPT||null];
    report.archiveConfirmed=legacy.canResume&&(!legacy.requiresConfirmation||!!receipt&&receipt.confirmation===legacy.confirmation&&receipt.policy===legacy.policy);
  }catch(e){}
  if(!report.archiveConfirmed)block('LEGACY_ARCHIVE_NOT_CONFIRMED');
  report.canInstall=report.blockers.length===0;
  report.pending=report.schedule.filter(x=>x.status==='missing').length;
  if(report.canInstall)report.confirmation=id+':TRIGGERS:'+guildLegacyImportDigest_([APP_VERSION,archiveSnapshot,snapshot.sort((a,b)=>a[0].localeCompare(b[0])),report.schedule]);
  return report;
}
function guildRuntimeSetupOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_(),props=PropertiesService.getScriptProperties(),key='V18_RUNTIME_TRIGGERS_CONFIRM';
    const report=guildRuntimeSetupPlan_(ss,ScriptApp.getProjectTriggers(),props.getProperties());
    if(!apply){console.log(JSON.stringify(report));return report;}
    if(!report.canInstall||props.getProperty(key)!==report.confirmation)throw new Error('Runtime setup blocked: review previewGuildRuntimeSetupV18 and confirm exact plan');
    // Close before any trigger changes. A failed install must not authorize work.
    props.deleteProperty('V18_RUNTIME_ACTIVATION');
    props.deleteProperty(key);
    const created=[];
    try{
      for(const spec of report.schedule.filter(x=>x.status==='missing')){
        let builder=ScriptApp.newTrigger(spec.handler).timeBased();
        builder=spec.unit==='minutes'?builder.everyMinutes(spec.interval):spec.unit==='hours'?builder.everyHours(spec.interval):builder.everyDays(spec.interval);
        created.push(builder.create());
      }
    }catch(e){
      // Only remove triggers created by this invocation, never pre-existing ones.
      // A remotely committed but unacknowledged create still requires reinspection.
      for(const t of created){try{ScriptApp.deleteTrigger(t);}catch(ignored){}}
      throw new Error('Trigger setup incomplete: inspect actual triggers and run preview again before retrying');
    }
    const next=guildRuntimeSetupPlan_(ss,ScriptApp.getProjectTriggers(),props.getProperties());
    if(!next.canInstall||next.pending)throw new Error('Trigger verification failed: review previewGuildRuntimeSetupV18');
    // Publish activation only after the actual trigger list passes reinspection.
    props.setProperty('V18_RUNTIME_ACTIVATION',guildRuntimeActivationValue_());
    const result={...next,runtimeActivated:true,readOnly:false,created:created.length,confirmation:null};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildRuntimeSetupV18(){return guildRuntimeSetupOperator_(false);}
function installGuildRuntimeTriggersV18(){return guildRuntimeSetupOperator_(true);}
