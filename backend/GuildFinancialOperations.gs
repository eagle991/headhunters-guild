// TEST 23: durable request identity for manual adjustments and donations.
// Called inside doPost's ScriptLock. Receipt and money changes share one batchUpdate.
function guildFinancialOperationHeaders_(){return ['OperationID','GuildID','Action','Actor','ActorUUID','Target','TargetUUID','Amount','Reason','AppliedAt'];}
function guildFinancialOperation_(data,action,actor,target,amount,reason){
  if(!permanentUuidValid_(data.operationId))throw new Error('Требуется идентификатор финансовой операции. Обновите сайт.');
  const id=data.operationId.toLowerCase();
  if(typeof reason!=='string'||reason.length>1000)throw new Error('Некорректная причина операции');
  const nick=r=>String(r[1]).toLowerCase();
  const uuid=r=>permanentUuidValid_(r[5])?r[5].toLowerCase():'';
  const record=[id,data.guildId,action,nick(actor),uuid(actor),nick(target),uuid(target),amount,reason];
  const sheet=getSheet('GuildFinancialOperations',guildFinancialOperationHeaders_()),h=guildFinancialOperationHeaders_();
  let last=typeof sheet.getLastRow==='function'?sheet.getLastRow():null;
  let header,matches=[];
  if(last!==null&&typeof sheet.getLastColumn==='function'&&typeof sheet.getRange==='function'){
    if(sheet.getLastColumn()!==h.length)throw new Error('Повреждена схема журнала финансовых операций');
    header=last?sheet.getRange(1,1,1,h.length).getValues()[0]:[];
    if(!header||header.length!==h.length||h.some((v,i)=>header[i]!==v))throw new Error('Повреждена схема журнала финансовых операций');
    if(last>1){
      const column=sheet.getRange(2,1,last-1,1);let rowNumbers=[];
      if(typeof column.createTextFinder==='function'){
        let finder=column.createTextFinder(id);
        if(finder.matchEntireCell)finder=finder.matchEntireCell(true);
        if(finder.matchCase)finder=finder.matchCase(false);
        if(finder.useRegularExpression)finder=finder.useRegularExpression(false);
        rowNumbers=(finder.findAll()||[]).map(x=>x.getRow());
      }else rowNumbers=column.getValues().map((r,i)=>String(r[0]||'').toLowerCase()===id?i+2:null).filter(Boolean);
      rowNumbers.sort((a,b)=>a-b);
      matches=rowNumbers.map(row=>sheet.getRange(row,1,1,h.length).getValues()[0]);
    }
  }else{
    const rows=sheet.getDataRange().getValues();header=rows[0];
    if(!header||header.length!==h.length||h.some((v,i)=>header[i]!==v))throw new Error('Повреждена схема журнала финансовых операций');
    matches=rows.slice(1).filter(r=>String(r[0]).toLowerCase()===id);
  }
  if(matches.length>1)throw new Error('Неоднозначная финансовая операция');
  if(matches.length===1){
    const r=matches[0];
    if(!record.every((v,i)=>v===r[i])||!Number.isFinite(Date.parse(r[9])))throw new Error('Идентификатор уже использован с другими параметрами');
    return {replayed:true,id};
  }
  return {replayed:false,id,request:guildAppendRequest_(sheet,[...record,new Date().toISOString()])};
}
function guildFinancialSuccess_(op,message){return createResponse({success:true,message,operationId:op.id,replayed:op.replayed});}
