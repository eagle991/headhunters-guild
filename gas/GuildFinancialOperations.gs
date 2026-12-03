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
  const sheet=getSheet('GuildFinancialOperations',guildFinancialOperationHeaders_());
  const rows=sheet.getDataRange().getValues(),h=guildFinancialOperationHeaders_();
  if(!rows[0]||rows[0].length!==h.length||h.some((v,i)=>rows[0][i]!==v))throw new Error('Повреждена схема журнала финансовых операций');
  const matches=rows.slice(1).filter(r=>String(r[0]).toLowerCase()===id);
  if(matches.length>1)throw new Error('Неоднозначная финансовая операция');
  if(matches.length===1){
    const r=matches[0];
    if(!record.every((v,i)=>v===r[i])||!Number.isFinite(Date.parse(r[9])))throw new Error('Идентификатор уже использован с другими параметрами');
    return {replayed:true,id};
  }
  return {replayed:false,id,request:guildAppendRequest_(sheet,[...record,new Date().toISOString()])};
}
function guildFinancialSuccess_(op,message){return createResponse({success:true,message,operationId:op.id,replayed:op.replayed});}
