// ============================================================
// 📸 СКРИНШОТЫ
// ============================================================

function handleSaveScreenshot(data) {
  const sheet = getSheet('Screenshots', ['ID', 'Имя файла', 'Данные (base64)', 'Дата', 'SubmissionID']);
  const id = 'SS_' + new Date().getTime() + '_' + Math.floor(Math.random() * 1000);
  sheet.appendRow([id, data.filename || 'screenshot.jpg', data.imageData, new Date(), data.submissionId || '']);
  return createResponse({ success: true, screenshotId: id, message: 'Сохранён' });
}

// Raster evidence is stored in bounded fragments, not one oversized Sheets cell.
function screenshotDataValid_(value) {
  return typeof value==='string' && value.length<=1000000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
function characterScreenshotHeaders_(){return ['ID','Nickname','ScreenshotType','ImageData','ParsedData','Date','ChunkIndex','ChunkCount'];}
function guildScreenshotHeaders_(){return ['ID','GuildID','Owner','Image','Date','ChunkIndex','ChunkCount'];}
function screenshotChunkHeaderRequests_(sheet,rows,headers){
  const base=headers.length-2, actual=rows[0]||[];
  if(headers.slice(0,base).some((h,i)=>actual[i]!==h))throw new Error('Invalid screenshot schema');
  if(actual[base]===headers[base]&&actual[base+1]===headers[base+1])return [];
  if((actual[base]||'')!==''||(actual[base+1]||'')!=='')throw new Error('Invalid screenshot chunk headers');
  const req=[];
  if(sheet.getMaxColumns()<headers.length)req.push({appendDimension:{sheetId:sheet.getSheetId(),dimension:'COLUMNS',length:headers.length-sheet.getMaxColumns()}});
  req.push(guildCellUpdate_(sheet,1,base+1,headers.slice(base)));return req;
}
// Both historical single-cell images and new chunked images are accepted. Never
// concatenate missing, duplicated, foreign-owner or out-of-range fragments.
function screenshotGroups_(rows,kind){
  const character=kind==='character', index=character?6:5, groups=new Map(), result=new Map();
  for(const r of rows){if(typeof r[0]!=='string'||!r[0])continue;if(!groups.has(r[0]))groups.set(r[0],[]);groups.get(r[0]).push(r);}
  const empty=v=>v===undefined||v===null||v==='';
  for(const [id,list] of groups){
    const first=list[0];if(!first[1]||!first[2]||character&&!['stats1','stats2'].includes(first[2]))continue;
    if(!list.every(r=>r[1]===first[1]&&r[2]===first[2]&&(!character||r[4]===first[4])))continue;
    let image;
    if(list.length===1&&empty(first[index])&&empty(first[index+1]))image=first[3];
    else{
      const count=Number(first[index+1]);if(!Number.isInteger(count)||count<1||count>23||list.length!==count)continue;
      const parts=new Map();let valid=true;
      for(const r of list){const i=Number(r[index]);if(empty(r[index])||!Number.isInteger(i)||i<0||i>=count||parts.has(i)||Number(r[index+1])!==count||typeof r[3]!=='string'||!r[3]||r[3].length>45000){valid=false;break;}parts.set(i,r[3]);}
      if(!valid)continue;image=Array.from({length:count},(_,i)=>parts.get(i)).join('');
    }
    if(!screenshotDataValid_(image))continue;
    result.set(id,{row:first,image});
  }
  return result;
}
function characterScreenshotParsed_(type,value){
  const allowed=type==='stats1'?['attack','defense','accuracy','evasion']:['bm','level'];
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const out={};for(const k of Object.keys(value)){const v=value[k];if(!allowed.includes(k)||!Number.isSafeInteger(v)||v<=0||v>(k==='level'?200:1000000000))return null;out[k]=v;}return out;
}
function handleSaveCharacterScreenshot(data) {
  const {nickname,screenshotType,imageData}=data;
  if(!nickname||!['stats1','stats2'].includes(screenshotType)||!screenshotDataValid_(imageData))return createResponse({success:false,message:'Неверный формат или слишком большой скриншот (до 1 МБ base64)'});
  const parsed=characterScreenshotParsed_(screenshotType,data.parsedData===undefined?{}:data.parsedData);
  if(!parsed)return createResponse({success:false,message:'Некорректные распознанные характеристики'});
  const headers=characterScreenshotHeaders_(),sheet=getSheet('CharacterScreenshots',headers),rows=sheet.getDataRange().getValues(),json=JSON.stringify(parsed);
  const previous=[...screenshotGroups_(rows.slice(1),'character').values()].filter(x=>String(x.row[1]).toLowerCase()===String(nickname).toLowerCase()&&x.row[2]===screenshotType).at(-1);
  if(previous&&previous.image===imageData&&previous.row[4]===json)return createResponse({success:true,screenshotId:previous.row[0],replayed:true});
  const id='CS_'+Utilities.getUuid(),date=new Date().toISOString(),parts=imageData.match(/.{1,45000}/g),requests=screenshotChunkHeaderRequests_(sheet,rows,headers);
  const records=parts.map((chunk,i)=>[id,nickname,screenshotType,chunk,json,date,i,parts.length]);
  const append=guildAppendRequest_(sheet,records[0]);append.appendCells.rows=records.map(r=>guildAppendRequest_(sheet,r).appendCells.rows[0]);requests.push(append);
  guildAtomicWrite_(requests);
  return createResponse({success:true,screenshotId:id,message:'Скриншот сохранён'});
}
function handleGetCharacterScreenshots(data) {
  const rows=getSheet('CharacterScreenshots',characterScreenshotHeaders_()).getDataRange().getValues(),latest=new Map();
  for(const [id,x] of screenshotGroups_(rows.slice(1),'character')){
    const r=x.row;if(String(r[1]).toLowerCase()!==String(data.nickname).toLowerCase())continue;
    let parsed={};try{parsed=characterScreenshotParsed_(r[2],JSON.parse(r[4]||'{}'))||{};}catch(e){}
    latest.set(r[2],{id,nickname:r[1],screenshotType:r[2],imageData:x.image,parsedData:parsed,date:r[5]?new Date(r[5]).toLocaleString('ru-RU'):''});
  }
  return createResponse({success:true,screenshots:[...latest.values()]});
}
function handleDeleteCharacterScreenshot(data) {
  const sheet=getSheet('CharacterScreenshots',characterScreenshotHeaders_()),rows=sheet.getDataRange().getValues(),indices=[];
  for(let i=1;i<rows.length;i++)if(rows[i][0]===data.screenshotId){if(String(rows[i][1]).toLowerCase()!==String(data.nickname).toLowerCase())return createResponse({success:false,message:'Скриншот недоступен'});indices.push(i+1);}
  if(!indices.length)return createResponse({success:false,message:'Не найден'});
  guildAtomicWrite_(indices.reverse().map(row=>guildDeleteRowRequest_(sheet,row)));
  return createResponse({success:true,message:'Скриншот удалён'});
}
// New guild screenshots are never read from the global screenshot table.
function handleSaveGuildScreenshot(data) {
  if(!screenshotDataValid_(data.imageData))return createResponse({success:false,message:'Неверное или слишком большое изображение'});
  const id='GSS_'+Utilities.getUuid(),headers=guildScreenshotHeaders_(),sh=getSheet('GuildScreenshots',headers),rows=sh.getDataRange().getValues(),date=new Date().toISOString();
  const chunks=data.imageData.match(/.{1,45000}/g),records=chunks.map((chunk,i)=>[id,data.guildId,data.submitter,chunk,date,i,chunks.length]);
  const requests=screenshotChunkHeaderRequests_(sh,rows,headers),append=guildAppendRequest_(sh,records[0]);append.appendCells.rows=records.map(r=>guildAppendRequest_(sh,r).appendCells.rows[0]);requests.push(append);guildAtomicWrite_(requests);
  return createResponse({success:true,screenshotId:id});
}
