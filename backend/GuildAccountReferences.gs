// TEST 20: additive UUID binding for membership and balance rows. Nicknames remain display/legacy lookup keys.
function guildAccountReferenceSpecs_(){return [
  {name:'GuildMembers',headers:['GuildID','PlayerName','Role','JoinedAt'],nick:1,guild:0,column:6,optional:'Permissions'},
  {name:'GuildDKP',headers:['Nickname','GuildID','Balance','History'],nick:0,guild:1,column:5}
];}
function guildAccountIndex_(rows){
  const index=new Map(),ids=new Set();
  if(!rows[0]||rows[0][7]!=='AccountUUID')throw new Error('Account UUID schema required');
  for(const r of rows.slice(1)){
    if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
    const nick=String(r[0]||'').trim().toLowerCase(),id=r[7];
    if(!nick||!permanentUuidValid_(id)||index.has(nick)||ids.has(id.toLowerCase()))throw new Error('Invalid or duplicate account UUID');
    index.set(nick,r);ids.add(id.toLowerCase());
  }return index;
}
function guildAccountReferenceMatches_(row,spec,index){
  const u=index.get(String(row[spec.nick]||'').trim().toLowerCase());
  return !!u&&permanentUuidValid_(row[spec.column-1])&&row[spec.column-1].toLowerCase()===u[7].toLowerCase();
}
function guildAccountReferenceBound_(rows,spec){return !!rows[0]&&rows[0][spec.column-1]==='AccountUUID';}
function guildAccountReferencePlan_(ss){
  const report={version:'18-test20',readOnly:true,productionApproved:false,tables:{},blockers:[]},requests=[];
  const block=(sheet,row,code)=>report.blockers.push({sheet,row,code});
  const us=ss.getSheetByName('Users');let index;
  try{index=guildAccountIndex_(us.getDataRange().getValues());}catch(e){block('Users',1,'INVALID_ACCOUNT_UUID_SCHEMA');return {report:{...report,canApply:false},requests:[]};}
  for(const spec of guildAccountReferenceSpecs_()){
    const s=ss.getSheetByName(spec.name),stat=report.tables[spec.name]={existing:0,missing:0,headerNeeded:false};
    if(!s){block(spec.name,1,'MISSING_SHEET');continue;}
    const rows=s.getDataRange().getValues(),h=rows[0]||[];
    if(h.length<spec.headers.length||h.length>spec.column||spec.headers.some((v,i)=>v!==h[i])||spec.optional&&h[4]&&h[4]!==spec.optional||h[spec.column-1]&&h[spec.column-1]!=='AccountUUID'){block(spec.name,1,'UNEXPECTED_HEADER');continue;}
    const bound=guildAccountReferenceBound_(rows,spec),seen=new Set();
    if(!bound||spec.optional&&!h[4]){
      if(s.getMaxColumns()<spec.column)requests.push({appendDimension:{sheetId:s.getSheetId(),dimension:'COLUMNS',length:spec.column-s.getMaxColumns()}});
      if(spec.optional&&!h[4])requests.push(guildCellUpdate_(s,1,5,[spec.optional]));
      if(!bound)requests.push(guildCellUpdate_(s,1,spec.column,['AccountUUID']));stat.headerNeeded=true;
    }
    for(let i=1;i<rows.length;i++){
      const r=rows[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      const nick=String(r[spec.nick]||'').trim().toLowerCase(),u=index.get(nick),key=spec.name==='GuildMembers'?nick:JSON.stringify([r[spec.guild],nick]);
      if(!u||!nick||!r[spec.guild]||seen.has(key)){block(spec.name,i+1,'UNKNOWN_OR_DUPLICATE_REFERENCE');continue;}seen.add(key);
      if(spec.name==='GuildMembers'){
        const joined=guildMemberDate_(r[3]),registered=guildMemberDate_(u[3]);if(!joined||!registered||joined<registered){block(spec.name,i+1,'MEMBERSHIP_PREDATES_ACCOUNT');continue;}
      }
      const id=r[spec.column-1];
      if(id!==undefined&&id!==null&&id!==''){
        if(!bound||!guildAccountReferenceMatches_(r,spec,index)){block(spec.name,i+1,'UUID_MISMATCH');continue;}stat.existing++;
      }else{requests.push(guildCellUpdate_(s,i+1,spec.column,[u[7]]));stat.missing++;}
    }
  }
  report.canApply=report.blockers.length===0;return {report,requests:report.canApply?requests:[]};
}
function guildAccountReferenceOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'accounts',()=>guildAccountReferencePlan_(ss));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('Account reference migration blocked');
    const props=PropertiesService.getScriptProperties(),key='V18_ACCOUNT_REFERENCES_CONFIRM';
    if(ss.getId()!==SHEET_ID||props.getProperty(key)!==plan.report.confirmation)throw new Error('Set V18_ACCOUNT_REFERENCES_CONFIRM to the exact fresh preview confirmation');
    if(plan.requests.length&&typeof Sheets==='undefined')throw new Error('Enable advanced Google Sheets service');
    props.deleteProperty(key);if(plan.requests.length)guildAtomicWrite_(plan.requests);
    const result={...plan.report,readOnly:false,applied:true,changed:plan.requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildAccountReferencesV18(){return guildAccountReferenceOperator_(false);}
function prepareGuildAccountReferencesV18(){return guildAccountReferenceOperator_(true);}
// Compatibility for unprepared test/legacy schemas. Once bound, no fallback on UUID mismatch.
function guildAccountBoundRecord_(sheet,name,record){
  const spec=guildAccountReferenceSpecs_().find(s=>s.name===name),rows=sheet.getDataRange().getValues();
  if(!guildAccountReferenceBound_(rows,spec))return record;
  const index=guildAccountIndex_(getSheet('Users').getDataRange().getValues()),u=index.get(String(record[spec.nick]||'').trim().toLowerCase());
  if(!u)throw new Error('Unknown account UUID');
  while(record.length<spec.column-1)record.push('');record.push(u[7]);return record;
}
function guildCheckBoundBalances_(rows,guildId){
  const spec=guildAccountReferenceSpecs_()[1];if(!guildAccountReferenceBound_(rows,spec))return;
  const index=guildAccountIndex_(getSheet('Users').getDataRange().getValues()),seen=new Set();
  for(const r of rows.slice(1).filter(r=>r[1]===guildId)){
    const nick=String(r[0]||'').trim().toLowerCase();if(seen.has(nick)||!guildAccountReferenceMatches_(r,spec,index))throw new Error('Invalid guild balance account binding');seen.add(nick);
  }
}
