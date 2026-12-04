// TEST 24: explicit operator-selected opening balances. No global history is assigned by inference.
function guildLegacyImportHeaders_(){return ['SourceNickname','SourceDigest','AccountUUID','GuildID','Amount','ImportedAt'];}
function guildLegacyImportDigest_(value){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value),Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}
function guildLegacyImportPlan_(ss,triggerNames,entries){
  const report={version:'18-test24',readOnly:true,productionApproved:false,blockers:[],selected:0,pending:0,alreadyImported:0,totalToImport:0,confirmation:null};
  const requests=[],snapshots=[];const block=(sheet,row,code)=>report.blockers.push({sheet,row,code});
  const finish=()=>{report.canApply=report.blockers.length===0;if(report.canApply)report.confirmation=ss.getId()+':'+guildLegacyImportDigest_(snapshots);return {report,requests:report.canApply?requests:[]};};
  if(!Array.isArray(entries)||!entries.length||entries.length>100){block('Plan',0,'PLAN_REQUIRES_1_TO_100_ENTRIES');return finish();}
  report.selected=entries.length;
  if(triggerNames.length){block('Triggers',0,'STOP_PROJECT_TRIGGERS');return finish();}
  if(!guildMigrationReadiness_(ss,triggerNames).allSchemaStagesReady){block('Migration',0,'PREPARE_ALL_SCHEMA_STAGES_FIRST');return finish();}
  const read=(name,headers)=>{const s=ss.getSheetByName(name);if(!s)throw new Error('Missing sheet');const r=s.getDataRange().getValues();if(!r[0]||r[0].length!==headers.length||headers.some((v,i)=>r[0][i]!==v))throw new Error('Invalid header');return {s,r};};
  const nick=v=>typeof v==='string'?v.trim().toLowerCase():'';
  const amount=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1000000000;
  const date=new Date().toISOString();
  try{
    const old=read('DKP',['Никнейм','Баланс','История']);
    const balances=read('GuildDKP',['Nickname','GuildID','Balance','History','AccountUUID']);
    const members=read('GuildMembers',['GuildID','PlayerName','Role','JoinedAt','Permissions','AccountUUID']);
    const tx=read('GuildTransactions',guildHistoryHeaders_(guildHistorySpec_('GuildTransactions')));
    const receipts=read('GuildLegacyDkpImports',guildLegacyImportHeaders_());
    const accounts=guildAccountIndex_(ss.getSheetByName('Users').getDataRange().getValues());
    const lots=ss.getSheetByName('GuildAuctions').getDataRange().getValues();
    const oldSubs=ss.getSheetByName('DKPSubmissions');
    if(oldSubs&&oldSubs.getLastRow()>1){const rows=oldSubs.getDataRange().getValues();if(rows[0][7]!=='Статус'||rows.slice(1).some(r=>String(r[7]).toLowerCase()==='pending')){block('DKPSubmissions',0,'LEGACY_PENDING_SUBMISSIONS');return finish();}}
    const receiptMap=new Map();
    for(let i=1;i<receipts.r.length;i++){
      const r=receipts.r[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      if(!nick(r[0])||r[0]!==nick(r[0])||receiptMap.has(r[0])||!/^[a-f0-9]{64}$/.test(r[1])||!permanentUuidValid_(r[2])||typeof r[3]!=='string'||!r[3]||!amount(r[4])||!guildMemberDate_(r[5])){block('GuildLegacyDkpImports',i+1,'INVALID_OR_DUPLICATE_RECEIPT');continue;}
      receiptMap.set(r[0],r);
    }
    const seen=new Set();
    for(let i=0;i<entries.length;i++){
      const e=entries[i],row=i+1;
      if(!e||Object.keys(e).sort().join(',')!=='accountUuid,guildId,nickname,sourceBalance'||!nick(e.nickname)||!permanentUuidValid_(e.accountUuid)||typeof e.guildId!=='string'||!e.guildId||!amount(e.sourceBalance)||seen.has(nick(e.nickname))){block('Plan',row,'INVALID_OR_DUPLICATE_ENTRY');continue;}
      const n=nick(e.nickname);seen.add(n);const u=accounts.get(n),uuid=e.accountUuid.toLowerCase();
      const source=old.r.slice(1).filter(r=>nick(r[0])===n);
      if(source.length!==1||source[0][1]!==e.sourceBalance){block('Plan',row,'SOURCE_NOT_UNIQUE_OR_BALANCE_CHANGED');continue;}
      try{if(!Array.isArray(JSON.parse(source[0][2]||'[]')))throw new Error();}catch(err){block('Plan',row,'INVALID_SOURCE_HISTORY');continue;}
      const fingerprint=guildLegacyImportDigest_(source[0]);
      const receipt=receiptMap.get(n);
      if(receipt){
        if(receipt[1]!==fingerprint||receipt[2].toLowerCase()!==uuid||receipt[3]!==e.guildId||receipt[4]!==e.sourceBalance){block('Plan',row,'SOURCE_ALREADY_IMPORTED_DIFFERENTLY');continue;}
        report.alreadyImported++;snapshots.push(['imported',n,receipt]);continue;
      }
      if(!u||u[7].toLowerCase()!==uuid||!['Игрок','Модератор','Админ'].includes(u[2])||String(u[5]).toLowerCase()==='banned'){block('Plan',row,'ACCOUNT_NOT_VERIFIED');continue;}
      const m=members.r.slice(1).filter(r=>nick(r[1])===n);
      if(m.length!==1||m[0][0]!==e.guildId||String(m[0][5]).toLowerCase()!==uuid){block('Plan',row,'TARGET_MEMBERSHIP_MISMATCH');continue;}
      const targets=balances.r.map((r,j)=>({r,j})).slice(1).filter(x=>nick(x.r[0])===n&&x.r[1]===e.guildId);
      if(targets.length!==1||String(targets[0].r[4]).toLowerCase()!==uuid||targets[0].r[2]!==0){block('Plan',row,'TARGET_MUST_HAVE_ZERO_BALANCE');continue;}
      const target=targets[0];let history;try{history=JSON.parse(target.r[3]||'[]');}catch(err){}
      if(!Array.isArray(history)||history.length||tx.r.slice(1).some(r=>r[0]===e.guildId&&nick(r[1])===n)||lots.slice(1).some(r=>r[1]===e.guildId&&nick(r[9])===n&&r[6]!=='cancelled'&&r[6]!=='no_bids')){block('Plan',row,'TARGET_HAS_FINANCIAL_HISTORY');continue;}
      snapshots.push(['pending',n,uuid,e.guildId,source[0],m[0],target.r]);
      const historyEntry={type:'guild_legacy_opening',amount:e.sourceBalance,reason:'Согласованный перенос начального остатка DKP',date,sourceDigest:fingerprint};
      requests.push(guildCellUpdate_(balances.s,target.j+1,3,[e.sourceBalance,JSON.stringify([historyEntry])]),guildAppendRequest_(tx.s,[e.guildId,u[0],e.sourceBalance,'legacy_opening',date,historyEntry.reason,u[7]]),guildAppendRequest_(receipts.s,[n,fingerprint,u[7],e.guildId,e.sourceBalance,date]));
      report.pending++;report.totalToImport+=e.sourceBalance;
    }
  }catch(e){block('Migration',0,'READ_OR_SCHEMA_FAILED');}
  return finish();
}
function guildLegacyImportOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_(),props=PropertiesService.getScriptProperties(),key='V18_LEGACY_DKP_CONFIRM';let entries;
    try{entries=JSON.parse(props.getProperty('V18_LEGACY_DKP_PLAN')||'null');}catch(e){entries=null;}
    const p=guildLegacyImportPlan_(ss,ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()),entries);
    if(!apply){console.log(JSON.stringify(p.report));return p.report;}
    requireGuildMigrationPause_(ss);
    if(!p.report.canApply||ss.getId()!==SHEET_ID||props.getProperty(key)!==p.report.confirmation)throw new Error('Import blocked: review preview and confirm exact snapshot');
    if(p.requests.length&&typeof Sheets==='undefined')throw new Error('Enable advanced Google Sheets service');
    props.deleteProperty(key);if(p.requests.length)guildAtomicWrite_(p.requests);
    const report={...p.report,readOnly:false,applied:true,changed:p.requests.length>0,confirmation:null};console.log(JSON.stringify(report));return report;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildLegacyDkpImportV18(){return guildLegacyImportOperator_(false);}
function importGuildLegacyDkpV18(){return guildLegacyImportOperator_(true);}
