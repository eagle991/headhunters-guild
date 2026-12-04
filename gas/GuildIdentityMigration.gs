// Operator-only UUID bootstrap. Existing references remain unchanged until explicitly migrated.
function permanentUuidValid_(value){return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);}
function identityMigrationSpecs_(){return [
  {name:'Users',headers:['Никнейм','Пароль','Роль','Дата','Email','Status'],optional:'LastLogin',column:8,label:'AccountUUID'},
  {name:'Items',headers:['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом'],column:9,label:'ItemUUID'}
];}
function identityMigrationPlan_(ss){
  const report={version:'18-test18',readOnly:true,productionApproved:false,tables:{},blockers:[]},headers=[],pending=[],ids=new Set();
  const block=(sheet,row,code)=>report.blockers.push({sheet,row,code});
  for(const spec of identityMigrationSpecs_()){
    const {name,column,label}=spec,s=ss.getSheetByName(name),stats=report.tables[name]={existing:0,missing:0,headerNeeded:false};
    if(!s||s.getLastRow()<1){block(name,1,'MISSING_OR_EMPTY_SHEET');continue;}
    const width=s.getLastColumn();if(width<spec.headers.length||width>column){block(name,1,'UNEXPECTED_WIDTH');continue;}
    const rows=s.getRange(1,1,s.getLastRow(),width).getValues(),h=rows[0];
    if(spec.headers.some((v,i)=>h[i]!==v)||spec.optional&&h[6]&&h[6]!==spec.optional||h[column-1]&&h[column-1]!==label){block(name,1,'UNEXPECTED_HEADER');continue;}
    const hasHeader=h[column-1]===label;
    if(!hasHeader||spec.optional&&!h[6]){
      const start=spec.optional&&!h[6]?7:column;
      const values=start===7?[spec.optional,label]:[label];
      headers.push({s,start,values,column});stats.headerNeeded=true;
    }
    const names=new Set();
    for(let i=1;i<rows.length;i++){
      const r=rows[i],id=r[column-1],row=i+1;
      if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      if(typeof r[0]!=='string'||!r[0].trim()||name==='Items'&&(typeof r[1]!=='string'||!r[1].trim())){block(name,row,'INVALID_RECORD');continue;}
      if(name==='Users'){const key=r[0].trim().toLowerCase();if(names.has(key))block(name,row,'DUPLICATE_NICKNAME');names.add(key);}
      if(id!==undefined&&id!==null&&id!==''){
        if(!hasHeader||!permanentUuidValid_(id)){block(name,row,'INVALID_OR_UNLABELED_UUID');continue;}
        const key=id.toLowerCase();if(ids.has(key))block(name,row,'DUPLICATE_UUID');ids.add(key);stats.existing++;
      }else{pending.push({s,row,column});stats.missing++;}
    }
  }
  report.canApply=report.blockers.length===0;
  return {report,headers:report.canApply?headers:[],pending:report.canApply?pending:[],ids};
}
function identityMigrationRequests_(plan){
  if(!plan.report.canApply)throw new Error('UUID migration blocked');
  const req=[];
  for(const h of plan.headers){if(h.s.getMaxColumns()<h.column)req.push({appendDimension:{sheetId:h.s.getSheetId(),dimension:'COLUMNS',length:h.column-h.s.getMaxColumns()}});req.push(guildCellUpdate_(h.s,1,h.start,h.values));}
  for(const p of plan.pending){const id=Utilities.getUuid();if(!permanentUuidValid_(id)||plan.ids.has(id.toLowerCase()))throw new Error('UUID collision');plan.ids.add(id.toLowerCase());req.push(guildCellUpdate_(p.s,p.row,p.column,[id]));}
  return req;
}
function identityMigrationOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'identity',()=>identityMigrationPlan_(ss));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('UUID migration blocked: review preview');
    const props=PropertiesService.getScriptProperties(),key='V18_UUID_PREPARE_CONFIRM';
    if(ss.getId()!==SHEET_ID||props.getProperty(key)!==plan.report.confirmation)throw new Error('Set V18_UUID_PREPARE_CONFIRM to the exact fresh preview confirmation');
    const requests=identityMigrationRequests_(plan);if(requests.length&&typeof Sheets==='undefined')throw new Error('Enable advanced Google Sheets service');
    props.deleteProperty(key);if(requests.length)guildAtomicWrite_(requests);
    const result={...plan.report,readOnly:false,applied:true,changed:requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildIdentityV18(){return identityMigrationOperator_(false);}
function prepareGuildIdentityV18(){return identityMigrationOperator_(true);}
// Compatibility: allocate IDs on new records only after the schema has been prepared.
function identityAppendRow_(sheet,rows,record,name){
  const spec=identityMigrationSpecs_().find(x=>x.name===name);
  if(rows[0]&&rows[0][spec.column-1]===spec.label){
    const uuid=Utilities.getUuid();if(!permanentUuidValid_(uuid)||rows.slice(1).some(r=>String(r[spec.column-1]||'').toLowerCase()===uuid.toLowerCase()))throw new Error('UUID collision');
    while(record.length<spec.column-1)record.push('');record.push(uuid);
  }
  sheet.appendRow(record);
}

// Resolve an explicit UUID without ever falling back to a stale row number.
function catalogReferenceRow_(rows,entry,section){
  const object=entry&&typeof entry==='object';
  const uuid=object?entry.uuid:(permanentUuidValid_(entry)?entry:undefined);
  let id;
  if(uuid!==undefined){
    if(!permanentUuidValid_(uuid))return 0;
    const matches=[];for(let i=1;i<rows.length;i++)if(String(rows[i][8]||'').toLowerCase()===uuid.toLowerCase())matches.push(i);
    if(matches.length!==1)return 0;id=matches[0];
  }else{
    const value=object?entry.id:entry;
    if(typeof value!=='number'&&!(typeof value==='string'&&/^\d+$/.test(value)))return 0;
    id=Number(value);
  }
  return Number.isSafeInteger(id)&&id>0&&rows[id]&&rows[id][0]&&(!section||rows[id][1]===section)?id:0;
}
function catalogSelectionReferences_(raw,rows,requireUuid,requireInputUuid=false){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Invalid equipment selection');
  const result=Object.create(null);
  for(const [section,entry] of Object.entries(raw)){
    if(entry===null||entry===undefined||entry==='')continue;
    if(requireInputUuid&&(!entry||typeof entry!=='object'||!permanentUuidValid_(entry.uuid)))throw new Error('Требуется UUID предмета; обновите каталог');
    const id=catalogReferenceRow_(rows,entry,section);
    if(!id)throw new Error('Invalid equipment reference');
    const uuid=rows[id][8];if(requireUuid&&!permanentUuidValid_(uuid))throw new Error('Missing item UUID');
    const enh=entry&&typeof entry==='object'&&entry.enh!==undefined?Number(entry.enh):0;
    if(!Number.isInteger(enh)||enh<0||enh>15)throw new Error('Invalid enhancement');
    result[section]={id,enh,...(permanentUuidValid_(uuid)?{uuid}:{})};
  }
  return result;
}
function catalogIconRow_(icons,items,id){
  const matches=[];for(let i=1;i<icons.length;i++)if(catalogReferenceRow_(items,icons[i][0])===id)matches.push(i);
  if(matches.length>1)throw new Error('Duplicate item icons');return matches[0]||0;
}
// Operator explicitly confirms the current row-to-item mapping is correct.
function catalogReferenceMigrationPlan_(ss){
  const report={version:'18-test19',readOnly:true,blockers:[],equipmentUpdates:0,iconUpdates:0},requests=[];
  const block=(sheet,row,code)=>report.blockers.push({sheet,row,code});
  const items=ss.getSheetByName('Items');
  const rows=items&&items.getDataRange().getValues();
  if(!rows||!rows[0]||rows[0][8]!=='ItemUUID'){block('Items',1,'UUID_SCHEMA_REQUIRED');return {report,requests:[]};}
  const ids=new Set();for(let i=1;i<rows.length;i++){
    const id=rows[i][8];if(!permanentUuidValid_(id)||ids.has(String(id).toLowerCase()))block('Items',i+1,'INVALID_OR_DUPLICATE_UUID');else ids.add(id.toLowerCase());
  }
  for(const [name,header] of [['PlayerItems',['Никнейм','Выборы','Статус','Дата']],['ItemIcons',['ItemId','IconData','Date']]]){
    const s=ss.getSheetByName(name);if(!s)continue;
    const v=s.getDataRange().getValues();if(!v[0]||header.some((h,i)=>v[0][i]!==h)){block(name,1,'UNEXPECTED_HEADER');continue;}
    const seen=new Set();
    for(let i=1;i<v.length;i++){
      const r=v[i];if(!r.some(x=>x!==''&&x!==null&&x!==undefined))continue;
      try{
        if(name==='PlayerItems'){
          const nick=String(r[0]||'').trim().toLowerCase();if(!nick||seen.has(nick))throw new Error();seen.add(nick);
          const raw=JSON.parse(r[1]);const selected=catalogSelectionReferences_(raw,rows,true);
          // Preserve all existing metadata; only add/repair reference fields.
          const next=Object.create(null);for(const [section,entry] of Object.entries(raw)){if(!selected[section]){next[section]=entry;continue;}const ref=selected[section];next[section]={...(entry&&typeof entry==='object'?entry:{}),id:ref.id,uuid:ref.uuid};}
          const json=JSON.stringify(next);if(json!==JSON.stringify(raw)){requests.push(guildCellUpdate_(s,i+1,2,[json]));report.equipmentUpdates++;}
        }else{
          const id=catalogReferenceRow_(rows,r[0]);if(!id||seen.has(id))throw new Error();seen.add(id);
          if(r[0]!==rows[id][8]){requests.push(guildCellUpdate_(s,i+1,1,[rows[id][8]]));report.iconUpdates++;}
        }
      }catch(e){block(name,i+1,'INVALID_OR_DUPLICATE_REFERENCE');}
    }
  }
  report.canApply=report.blockers.length===0;return {report,requests:report.canApply?requests:[]};
}
function catalogReferenceMigrationOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'catalog',()=>catalogReferenceMigrationPlan_(ss));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('Reference migration blocked');
    const props=PropertiesService.getScriptProperties(),key='V18_CATALOG_REFERENCES_CONFIRM';
    if(ss.getId()!==SHEET_ID||props.getProperty(key)!==plan.report.confirmation)throw new Error('Set V18_CATALOG_REFERENCES_CONFIRM to the exact fresh preview confirmation');
    if(plan.requests.length&&typeof Sheets==='undefined')throw new Error('Enable advanced Google Sheets service');
    props.deleteProperty(key);if(plan.requests.length)guildAtomicWrite_(plan.requests);
    const result={...plan.report,readOnly:false,applied:true,changed:plan.requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildCatalogReferencesV18(){return catalogReferenceMigrationOperator_(false);}
function prepareGuildCatalogReferencesV18(){return catalogReferenceMigrationOperator_(true);}
