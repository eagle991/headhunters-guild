// TEST 37: a compact per-account index for archived DKP history.
// The archive sheet remains append-only; the index stores stable row pointers
// and counts, not history payloads. Reads use TextFinder to avoid scanning all
// archive metadata on every personal-history page.
function guildDkpArchiveHeaderCheck_(sheet){const h=guildDkpArchiveHeaders_();if(!sheet||sheet.getLastRow()<1||sheet.getLastColumn()!==h.length)throw new Error('Повреждена схема архива DKP');const a=sheet.getRange(1,1,1,h.length).getValues()[0];if(h.some((x,i)=>a[i]!==x))throw new Error('Повреждена схема архива DKP');}
function guildDkpArchiveIndexHeaders_(){return ['AccountKey','GuildID','AccountUUID','Nickname','Page','StartOffset','EndOffset','ChunksJSON','UpdatedAt'];}
function guildDkpArchiveIndexKey_(guildId,uuid){return String(guildId)+'|'+String(uuid||'').toLowerCase();}
function guildDkpArchiveIndexSheet_(){const s=getSpreadsheet_().getSheetByName('GuildDkpHistoryArchiveIndex');return s||null;}
function guildDkpArchiveIndexHeaderCheck_(sheet){
  const h=guildDkpArchiveIndexHeaders_();
  if(!sheet||sheet.getLastRow()<1||sheet.getLastColumn()!==h.length)throw new Error('Подготовьте схему индекса архива DKP');
  const actual=sheet.getRange(1,1,1,h.length).getValues()[0];
  if(h.some((x,i)=>actual[i]!==x))throw new Error('Повреждена схема индекса архива DKP');
}
function guildDkpArchiveIndexFindPages_(sheet,guildId,uuid){
  guildDkpArchiveIndexHeaderCheck_(sheet);
  const last=sheet.getLastRow();if(last<=1)return [];
  const key=guildDkpArchiveIndexKey_(guildId,uuid),first=sheet.getRange(2,1,last-1,1);
  let rowNumbers;
  if(typeof first.createTextFinder==='function'){
    let finder=first.createTextFinder(key);
    if(finder.matchEntireCell)finder=finder.matchEntireCell(true);
    if(finder.matchCase)finder=finder.matchCase(true);
    if(finder.useRegularExpression)finder=finder.useRegularExpression(false);
    rowNumbers=(finder.findAll()||[]).map(x=>x.getRow());
  }else{
    rowNumbers=first.getValues().map((r,i)=>r[0]===key?i+2:null).filter(Boolean);
  }
  rowNumbers.sort((a,b)=>a-b);
  const raw=[];
  for(let i=0;i<rowNumbers.length;){
    let j=i+1;while(j<rowNumbers.length&&rowNumbers[j]===rowNumbers[j-1]+1)j++;
    const group=sheet.getRange(rowNumbers[i],1,j-i,guildDkpArchiveIndexHeaders_().length).getValues();
    for(let k=0;k<group.length;k++)raw.push({rowNumber:rowNumbers[i]+k,row:group[k]});
    i=j;
  }
  const pages=raw.map(x=>{
    const r=x.row;
    if(r[0]!==key||r[1]!==guildId||String(r[2]).toLowerCase()!==String(uuid).toLowerCase()||!r[3]||!Number.isSafeInteger(r[4])||r[4]<0||!Number.isSafeInteger(r[5])||r[5]<0||!Number.isSafeInteger(r[6])||r[6]<=r[5]||typeof r[7]!=='string'||r[7].length>45000)throw new Error('Повреждена запись индекса архива DKP');
    let descriptors;try{descriptors=JSON.parse(r[7]);}catch(e){throw new Error('Повреждена запись индекса архива DKP');}
    if(!Array.isArray(descriptors)||!descriptors.length||descriptors.length>100)throw new Error('Повреждена запись индекса архива DKP');
    return {rowNumber:x.rowNumber,key:r[0],guildId:r[1],uuid:r[2],nickname:r[3],page:r[4],startOffset:r[5],endOffset:r[6],descriptors};
  }).sort((a,b)=>a.page-b.page);
  let expected=0;
  for(let i=0;i<pages.length;i++){
    const p=pages[i];if(p.page!==i||p.startOffset!==expected)throw new Error('Нарушена последовательность индекса архива DKP');
    for(const d of p.descriptors){
      if(!Array.isArray(d)||d.length!==3||!Number.isSafeInteger(d[0])||d[0]!==expected||!Number.isSafeInteger(d[1])||d[1]<2||!Number.isSafeInteger(d[2])||d[2]<1)throw new Error('Повреждён указатель фрагмента DKP');
      expected+=d[2];
    }
    if(p.endOffset!==expected)throw new Error('Нарушена последовательность индекса архива DKP');
  }
  return pages;
}
function guildDkpArchiveIndexChunks_(sheet,row,tail){
  const index=guildDkpArchiveIndexSheet_();if(!index)return null;
  const pages=guildDkpArchiveIndexFindPages_(index,row[1],row[4]);
  if(!pages.length)return null; // Legacy account: use the old metadata scan until it is indexed.
  const nickname=String(row[0]||'').toLowerCase(),chunks=[];
  let expected=0;
  for(const p of pages){
    if(String(p.nickname).toLowerCase()!==nickname)throw new Error('Владелец индекса архива DKP не совпадает');
    for(const d of p.descriptors){
      const c={guildId:p.guildId,uuid:p.uuid,nickname:p.nickname,offset:d[0],rowNumber:d[1],endOffset:d[0]+d[2],indexed:true};
      if(c.offset!==expected||c.endOffset<=c.offset||c.endOffset>tail.count)throw new Error('Нарушена последовательность индекса архива DKP');
      chunks.push(c);expected=c.endOffset;
    }
  }
  if(expected!==tail.count)throw new Error('Неполный индекс архива DKP');
  return chunks;
}
function guildDkpArchiveIndexAppendRowsRequest_(sheet,rows){
  return {appendCells:{sheetId:sheet.getSheetId(),rows:rows.map(row=>({values:row.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v??'')}}))})),fields:'userEnteredValue'}};
}
function guildDkpArchiveIndexWriteRequests_(indexSheet,row,existingChunks,newChunks){
  if(!indexSheet)return [];
  guildDkpArchiveIndexHeaderCheck_(indexSheet);
  const pages=guildDkpArchiveIndexFindPages_(indexSheet,row[1],row[4]);
  if(pages===null)throw new Error('Не удалось прочитать индекс архива DKP');
  const descriptors=[];
  if(pages.length){
    for(const p of pages)for(const d of p.descriptors)descriptors.push(d.slice());
    if(descriptors.length!==existingChunks.length||descriptors.some((d,i)=>d[0]!==existingChunks[i].offset||d[1]!==existingChunks[i].rowNumber||d[2]!==existingChunks[i].endOffset-existingChunks[i].offset))throw new Error('Индекс архива DKP не совпадает с балансом');
  }else{
    for(const c of existingChunks)descriptors.push([c.offset,c.rowNumber,c.endOffset-c.offset]);
  }
  for(const c of newChunks)descriptors.push([c.offset,c.rowNumber,c.endOffset-c.offset]);
  const rows=[],pageSize=100,key=guildDkpArchiveIndexKey_(row[1],row[4]),now=new Date().toISOString();
  for(let i=0;i<descriptors.length;i+=pageSize){
    const part=descriptors.slice(i,i+pageSize),start=part[0][0],end=part[part.length-1][0]+part[part.length-1][2],page=i/pageSize;
    rows.push([key,row[1],row[4],row[0],page,start,end,JSON.stringify(part),now]);
  }
  if(pages.length>rows.length)throw new Error('В индексе архива DKP есть лишние страницы');
  const requests=[];
  for(let i=0;i<pages.length;i++){
    const p=pages[i],expected=rows[i],same=p.rowNumber>1&&p.page===i&&p.startOffset===expected[5]&&p.endOffset===expected[6]&&JSON.stringify(p.descriptors)===expected[7];
    if(!same)requests.push(guildCellUpdate_(indexSheet,p.rowNumber,1,expected));
  }
  if(rows.length>pages.length)requests.push(guildDkpArchiveIndexAppendRowsRequest_(indexSheet,rows.slice(pages.length)));
  return requests;
}
// Read-only migration plan. It reads only archive owner/offset metadata and
// the current balance tails; chunk payloads are deliberately not copied.
function guildDkpArchiveIndexPlan_(ss){
  const archive=ss.getSheetByName('GuildDkpHistoryArchive'),balances=ss.getSheetByName('GuildDKP'),index=ss.getSheetByName('GuildDkpHistoryArchiveIndex');
  const report={version:APP_VERSION,readOnly:true,accounts:0,chunks:0,pages:0,createdPages:0,blockers:[],canApply:false,productionApproved:false};
  const block=code=>report.blockers.push({code});
  const auditIssues=[];guildDkpHistoryAudit_(ss,(severity,code)=>{if(severity==='error')auditIssues.push(code);});
  if(auditIssues.length){block('DKP_ARCHIVE_AUDIT_ERRORS');return {report,requests:[]};}
  if(!archive||!balances||!index){block('MISSING_REQUIRED_SHEET');return {report,requests:[]};}
  try{guildDkpArchiveHeaderCheck_(archive);guildDkpArchiveIndexHeaderCheck_(index);}catch(e){block('INVALID_ARCHIVE_SCHEMA');return {report,requests:[]};}
  if(balances.getLastRow()<1||balances.getLastColumn()<5){block('MISSING_ACCOUNT_UUID_SCHEMA');return {report,requests:[]};}
  const bh=balances.getRange(1,1,1,5).getValues()[0];
  if(bh[0]!=='Nickname'||bh[1]!=='GuildID'||bh[2]!=='Balance'||bh[3]!=='History'||bh[4]!=='AccountUUID'){block('INVALID_BALANCE_SCHEMA');return {report,requests:[]};}
  const owners=new Map(),balanceRows=balances.getLastRow()>1?balances.getRange(2,1,balances.getLastRow()-1,5).getValues():[];
  for(const r of balanceRows){
    if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
    let tail;try{tail=guildDkpHistoryTail_(r);}catch(e){block('INVALID_BALANCE_HISTORY');continue;}
    if(!tail.count)continue;
    if(!r[1]||!permanentUuidValid_(r[4])||!r[0]){block('INVALID_ARCHIVE_OWNER');continue;}
    const key=guildDkpArchiveIndexKey_(r[1],r[4]);if(owners.has(key)){block('DUPLICATE_BALANCE_OWNER');continue;}
    owners.set(key,{guildId:r[1],uuid:r[4],nickname:r[0],count:tail.count,chunks:[]});
  }
  const height=archive.getLastRow(),width=archive.getLastColumn();
  if(height<1||width!==5){block('INVALID_ARCHIVE_SCHEMA');return {report,requests:[]};}
  const header=archive.getRange(1,1,1,5).getValues()[0];if(guildDkpArchiveHeaders_().some((h,i)=>header[i]!==h)){block('INVALID_ARCHIVE_SCHEMA');return {report,requests:[]};}
  for(let start=2;start<=height;start+=1000){
    const n=Math.min(1000,height-start+1),meta=archive.getRange(start,1,n,4).getValues();
    for(let i=0;i<meta.length;i++){
      const r=meta[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      if(!r[0]||!permanentUuidValid_(r[1])||!r[2]||!Number.isSafeInteger(r[3])||r[3]<0){block('INVALID_ARCHIVE_CHUNK_OWNER');continue;}
      const owner=owners.get(guildDkpArchiveIndexKey_(r[0],r[1]));if(!owner||String(owner.nickname).toLowerCase()!==String(r[2]).toLowerCase()){block('ORPHAN_OR_MISMATCHED_ARCHIVE_CHUNK');continue;}
      owner.chunks.push({offset:r[3],rowNumber:start+i});
    }
  }
  const expectedRows=[];
  for(const owner of owners.values()){
    owner.chunks.sort((a,b)=>a.offset-b.offset);let expected=0;
    for(let i=0;i<owner.chunks.length;i++){
      const c=owner.chunks[i],end=i+1<owner.chunks.length?owner.chunks[i+1].offset:owner.count;
      if(c.offset!==expected||!Number.isSafeInteger(end)||end<=c.offset||end>owner.count){block('INVALID_ARCHIVE_SEQUENCE');break;}
      c.count=end-c.offset;expected=end;
    }
    if(expected!==owner.count){block('INCOMPLETE_ARCHIVE_SEQUENCE');continue;}
    report.accounts++;report.chunks+=owner.chunks.length;
    const key=guildDkpArchiveIndexKey_(owner.guildId,owner.uuid);
    for(let i=0;i<owner.chunks.length;i+=100){
      const part=owner.chunks.slice(i,i+100).map(c=>[c.offset,c.rowNumber,c.count]);
      expectedRows.push([key,owner.guildId,owner.uuid,owner.nickname,i/100,part[0][0],part[part.length-1][0]+part[part.length-1][2],JSON.stringify(part),'']);
    }
  }
  report.pages=expectedRows.length;
  const existingCount=Math.max(0,index.getLastRow()-1);
  let requests=[];
  if(existingCount){
    if(existingCount!==expectedRows.length){block('INDEX_ALREADY_POPULATED_MISMATCH');}
    else{
      const actual=index.getRange(2,1,existingCount,9).getValues();
      for(let i=0;i<actual.length;i++)if(actual[i].slice(0,8).some((v,j)=>String(v)!==String(expectedRows[i][j]))){block('INDEX_ALREADY_POPULATED_MISMATCH');break;}
      if(!report.blockers.length)report.createdPages=0;
    }
  }else if(expectedRows.length){
    requests=[guildDkpArchiveIndexAppendRowsRequest_(index,expectedRows)];report.createdPages=expectedRows.length;
  }
  report.canApply=report.blockers.length===0;report.requestCount=report.canApply?requests.length:0;
  return {report,requests:report.canApply?requests:[]};
}
function guildDkpArchiveIndexOperator_(apply){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Сервер занят; повторите миграцию индекса');
  requestSpreadsheet_=null;
  try{
    const ss=getSpreadsheet_();if(apply)requireGuildMigrationPause_(ss);
    const plan=guildMigrationStagePlan_(ss,'dkpIndex',()=>guildDkpArchiveIndexPlan_(ss));
    if(!apply){console.log(JSON.stringify(plan.report));return plan.report;}
    if(!plan.report.canApply)throw new Error('Миграция индекса заблокирована: устраните ошибки предварительной проверки');
    const props=PropertiesService.getScriptProperties(),key='V18_DKP_ARCHIVE_INDEX_CONFIRM';
    if(props.getProperty(key)!==plan.report.confirmation||ss.getId()!==SHEET_ID)throw new Error('Установите V18_DKP_ARCHIVE_INDEX_CONFIRM из свежего предварительного отчёта');
    if(plan.requests.length&&typeof Sheets==='undefined')throw new Error('Включите расширенный сервис Google Sheets API');
    props.deleteProperty(key);if(plan.requests.length)guildAtomicWrite_(plan.requests);
    const result={...plan.report,readOnly:false,applied:true,changed:plan.requests.length>0};console.log(JSON.stringify(result));return result;
  }finally{requestSpreadsheet_=null;lock.releaseLock();}
}
function previewGuildDkpArchiveIndexV18(){return guildDkpArchiveIndexOperator_(false);}
function prepareGuildDkpArchiveIndexV18(){return guildDkpArchiveIndexOperator_(true);}
