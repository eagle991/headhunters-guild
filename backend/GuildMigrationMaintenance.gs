// TEST 25: persistent, operator-only migration pause, shared by current web API and guild jobs.
// This does not lock external spreadsheets editors, other script projects or old code versions.
function guildMigrationPaused_(){
  // Treat any present value (including malformed/empty values) as paused, never as an authorization.
  const value=PropertiesService.getScriptProperties().getProperty('V18_MIGRATION_PAUSE');
  return value!==null&&value!==undefined;
}
function requireGuildMigrationPause_(ss){
  if(ss.getId()!==SHEET_ID||PropertiesService.getScriptProperties().getProperty('V18_MIGRATION_PAUSE')!==SHEET_ID)
    throw new Error('Сначала включите режим миграции через beginGuildMigrationMaintenanceV18 для настроенной тестовой таблицы');
}
function guildMigrationMaintenanceOperator_(operation){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const props=PropertiesService.getScriptProperties(),ss=getSpreadsheet_(),id=ss.getId();
    if(id!==SHEET_ID)throw new Error('Spreadsheet configuration mismatch');
    const key='V18_MIGRATION_PAUSE',value=props.getProperty(key),paused=value!==null&&value!==undefined;
    if(operation==='status')return {paused,configurationMatches:paused?value===id:true,runtimeActivated:!paused&&guildRuntimeActivated_(),productionApproved:false};
    if(operation==='begin'){
      if(paused){requireGuildMigrationPause_(ss);return {paused:true,changed:false,productionApproved:false};}
      if(props.getProperty('V18_MAINTENANCE_START_CONFIRM')!==id)throw new Error('Set V18_MAINTENANCE_START_CONFIRM to the test spreadsheet ID');
      // A new pause requires fresh stage confirmations, not authorizations from an old run.
      for(const confirmation of ['V18_MAINTENANCE_END_CONFIRM','V18_SCHEMA_PREPARE_CONFIRM','V18_UUID_PREPARE_CONFIRM','V18_ACCOUNT_REFERENCES_CONFIRM','V18_CATALOG_REFERENCES_CONFIRM','V18_HISTORY_REFERENCES_CONFIRM','V18_LEDGER_REFERENCES_CONFIRM','V18_DKP_ARCHIVE_INDEX_CONFIRM','V18_LEGACY_DKP_CONFIRM','V18_LEGACY_DISPOSITION_CONFIRM','V18_RUNTIME_TRIGGERS_CONFIRM'])props.deleteProperty(confirmation);
      // Set pause before consuming start confirmation: a failure leaves the API closed.
      props.setProperty(key,id);props.deleteProperty('V18_RUNTIME_ACTIVATION');props.deleteProperty('V18_MAINTENANCE_START_CONFIRM');
      return {paused:true,changed:true,productionApproved:false};
    }
    if(operation!=='end')throw new Error('Unknown maintenance operation');
    requireGuildMigrationPause_(ss);
    if(props.getProperty('V18_MAINTENANCE_END_CONFIRM')!==id)throw new Error('Set V18_MAINTENANCE_END_CONFIRM after reviewing migration results');
    const triggerNames=ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction());
    if(triggerNames.length)throw new Error('Stop all project triggers before ending migration');
    const report=guildMigrationReadiness_(ss,triggerNames);
    if(!report.allSchemaStagesReady||!report.audit||report.audit.errors!==0)throw new Error('Migration schema not ready: review reportGuildMigrationReadinessV18');
    const disposition=guildLegacyDispositionPlan_(ss,triggerNames,props.getProperties());
    if(!disposition.canResume)throw new Error('Legacy records not ready: review previewGuildLegacyDispositionV18');
    if(disposition.requiresConfirmation&&props.getProperty('V18_LEGACY_DISPOSITION_CONFIRM')!==disposition.confirmation)throw new Error('Review previewGuildLegacyDispositionV18 and set V18_LEGACY_DISPOSITION_CONFIRM to the exact snapshot confirmation');
    // Store only the snapshot receipt, not historical cell values. Clear pause last.
    if(disposition.requiresConfirmation)props.setProperty('V18_LEGACY_DISPOSITION_RECEIPT',JSON.stringify({confirmation:disposition.confirmation,acceptedAt:new Date().toISOString(),policy:disposition.policy}));
    else props.deleteProperty('V18_LEGACY_DISPOSITION_RECEIPT');
    props.deleteProperty('V18_LEGACY_DISPOSITION_CONFIRM');
    props.deleteProperty('V18_MAINTENANCE_END_CONFIRM');
    props.deleteProperty('V18_RUNTIME_ACTIVATION');
    props.deleteProperty(key);
    return {paused:false,changed:true,runtimeActivated:false,productionApproved:false,operatorReviewRequired:true};
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function beginGuildMigrationMaintenanceV18(){return guildMigrationMaintenanceOperator_('begin');}
function endGuildMigrationMaintenanceV18(){return guildMigrationMaintenanceOperator_('end');}
function statusGuildMigrationMaintenanceV18(){return guildMigrationMaintenanceOperator_('status');}
