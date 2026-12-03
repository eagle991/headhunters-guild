// Platform-wide announcements, not part of any guild economy.
function announcementSheet_(){return getSheet('Announcements',['ID','Title','Message','Type','CreatedBy','Date','Active']);}
function announcementRows_(activeOnly){
  const rows=announcementSheet_().getDataRange().getValues().slice(1);
  return rows.filter(r=>r[0]&&(!activeOnly||r[6]===true||r[6]==='true')).map(r=>{
    const date=new Date(r[5]);return {id:r[0],title:r[1],message:r[2],type:r[3]||'info',createdBy:r[4],date:Number.isFinite(date.getTime())?date.toLocaleString('ru-RU'):'',active:r[6]===true||r[6]==='true',sortTime:Number.isFinite(date.getTime())?date.getTime():0};
  }).sort((a,b)=>b.sortTime-a.sortTime).map(({sortTime,...r})=>r);
}
function handleGetAnnouncements(){return createResponse({success:true,announcements:announcementRows_(true).slice(0,5)});}
function handleGetAllAnnouncements(){return createResponse({success:true,announcements:announcementRows_(false)});}
function announcementInput_(data){
  if(typeof data.title!=='string'||typeof data.message!=='string')throw new Error('Заполните заголовок и сообщение');
  const title=data.title.trim(),message=data.message.trim(),type=data.type||'info';
  if(!title||title.length>200||!message||message.length>10000||!['info','event','important','success'].includes(type))throw new Error('Некорректное объявление');
  return [title,message,type];
}
function handleCreateAnnouncement(data){
  const fields=announcementInput_(data);
  if(typeof data.createdBy!=='string'||!data.createdBy)throw new Error('Не указан автор');
  const sh=announcementSheet_(),id='ANN_'+Utilities.getUuid();
  const request=guildAppendRequest_(sh,[id,...fields,data.createdBy,new Date().toISOString(),'true']);
  // Use native boolean for Active, keep all user text in stringValue.
  request.appendCells.rows[0].values[6].userEnteredValue={boolValue:true};
  guildAtomicWrite_([request]);
  return createResponse({success:true,message:'Объявление создано',id});
}
function handleEditAnnouncement(data){
  if(typeof data.id!=='string'||!data.id)return createResponse({success:false,message:'Нет ID'});
  const fields=announcementInput_(data),sh=announcementSheet_(),rows=sh.getDataRange().getValues();
  const matches=rows.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===data.id);
  if(matches.length!==1)return createResponse({success:false,message:'Объявление не найдено или ID неоднозначен'});
  guildAtomicWrite_([guildCellUpdate_(sh,matches[0].i+1,2,fields)]);
  return createResponse({success:true,message:'Объявление обновлено'});
}
function handleDeleteAnnouncement(data){
  const sh=announcementSheet_(),rows=sh.getDataRange().getValues();
  const matches=rows.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===data.id);
  if(matches.length!==1)return createResponse({success:false,message:'Объявление не найдено или ID неоднозначен'});
  sh.deleteRow(matches[0].i+1);
  return createResponse({success:true,message:'Объявление удалено'});
}
