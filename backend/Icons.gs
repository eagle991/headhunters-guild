// ============================================================
// 🖼️ ИКОНКИ
// ============================================================

function handleGetEventIcon(data) {
  const s = getSheet('EventIcons', ['EventId', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  const targetId = String(data.eventId).trim();

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === targetId) {
      return createResponse({ success: true, iconData: v[i][1] });
    }
  }
  return createResponse({ success: true, iconData: null });
}

function handleSaveEventIcon(data) {
  const s = getSheet('EventIcons', ['EventId', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  let f = false;

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(data.eventId).trim()) {
      s.getRange(i + 1, 2).setValue(data.iconData);
      s.getRange(i + 1, 3).setValue(new Date());
      f = true;
      break;
    }
  }

  if (!f) s.appendRow([data.eventId, data.iconData, new Date()]);
  return createResponse({ success: true, message: 'Сохранена' });
}

function handleDeleteEventIcon(data) {
  const s = getSheet('EventIcons', ['EventId', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(data.eventId).trim()) {
      s.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function handleGetSkillIcon(data) {
  const s = getSheet('SkillIcons', ['SkillName', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  const targetName = String(data.skillName).trim();

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === targetName) {
      return createResponse({ success: true, iconData: v[i][1] });
    }
  }
  return createResponse({ success: true, iconData: null });
}

function handleSaveSkillIcon(data) {
  const s = getSheet('SkillIcons', ['SkillName', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  let f = false;

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(data.skillName).trim()) {
      s.getRange(i + 1, 2).setValue(data.iconData);
      s.getRange(i + 1, 3).setValue(new Date());
      f = true;
      break;
    }
  }

  if (!f) s.appendRow([data.skillName, data.iconData, new Date()]);
  return createResponse({ success: true, message: 'Сохранена' });
}

function handleDeleteSkillIcon(data) {
  const s = getSheet('SkillIcons', ['SkillName', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(data.skillName).trim()) {
      s.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function itemIconContext_(data,mutating=false){
  const items=getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues();
  const ref=data.itemUuid!==undefined?data.itemUuid:data.itemId;
  if(mutating&&items[0][8]==='ItemUUID'&&!permanentUuidValid_(ref))throw new Error('Требуется UUID предмета; обновите каталог');
  const id=catalogReferenceRow_(items,data.itemUuid!==undefined?{uuid:data.itemUuid}:data.itemId);
  if(!id)throw new Error('Предмет не найден');
  const s=getSheet('ItemIcons',['ItemId','IconData','Date']),v=s.getDataRange().getValues();
  return {s,row:catalogIconRow_(v,items,id),key:permanentUuidValid_(items[id][8])?items[id][8]:id};
}
function handleGetItemIcon(data){const x=itemIconContext_(data);return createResponse({success:true,iconData:x.row?x.s.getRange(x.row+1,2).getValue():null});}
function handleSaveItemIcon(data){const x=itemIconContext_(data,true);if(x.row)x.s.getRange(x.row+1,1,1,3).setValues([[x.key,data.iconData,new Date()]]);else x.s.appendRow([x.key,data.iconData,new Date()]);return createResponse({success:true,message:'Сохранена'});}
function handleDeleteItemIcon(data){const x=itemIconContext_(data,true);if(!x.row)return createResponse({success:false,message:'Не найдена'});x.s.deleteRow(x.row+1);return createResponse({success:true,message:'Удалена'});}

function handleGetProfessionIcon(data) {
  const s = getSheet('ProfessionIcons', ['Profession', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  const targetProf = String(data.profession).trim();

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === targetProf) {
      return createResponse({ success: true, iconData: v[i][1] });
    }
  }
  return createResponse({ success: true, iconData: null });
}

function handleSaveProfessionIcon(data) {
  const s = getSheet('ProfessionIcons', ['Profession', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  let f = false;

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(data.profession).trim()) {
      s.getRange(i + 1, 2).setValue(data.iconData);
      s.getRange(i + 1, 3).setValue(new Date());
      f = true;
      break;
    }
  }

  if (!f) s.appendRow([data.profession, data.iconData, new Date()]);
  return createResponse({ success: true, message: 'Сохранена' });
}

function handleDeleteProfessionIcon(data) {
  const s = getSheet('ProfessionIcons', ['Profession', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();

  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(data.profession).trim()) {
      s.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function handleGetAllProfessionIcons() {
  const s = getSheet('ProfessionIcons', ['Profession', 'IconData', 'Date']);
  const v = s.getDataRange().getValues();
  const icons = {};

  for (let i = 1; i < v.length; i++) {
    icons[v[i][0]] = v[i][1];
  }
  return createResponse({ success: true, icons: icons });
}

function handleGetPlayerBioColor(data) {
  const pi = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const is = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const pv = pi.getDataRange().getValues();

  for (let i = 1; i < pv.length; i++) {
    if (String(pv[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase() && pv[i][2] === 'approved') {
      let sel = {};
      try { sel = pv[i][1] ? JSON.parse(pv[i][1]) : {}; } catch(e) {}

      const bioEntry = sel['Биокостюм'];
      const bioId = catalogReferenceRow_(is.getDataRange().getValues(),bioEntry,'Биокостюм');

      if (bioId) {
        const iv = is.getDataRange().getValues();
        if (bioId < iv.length) {
          return createResponse({ success: true, color: iv[bioId][6] || 'Белый' });
        }
      }
      break;
    }
  }
  return createResponse({ success: true, color: null });
}

function handleGetAllPlayersBioColors() {
  const pi = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const is = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const iv = is.getDataRange().getValues();
  const pv = pi.getDataRange().getValues();
  const result = {};

  for (let i = 1; i < pv.length; i++) {
    if (pv[i][2] === 'approved') {
      const nick = pv[i][0];
      let sel = {};
      try { sel = pv[i][1] ? JSON.parse(pv[i][1]) : {}; } catch(e) {}

      const bioEntry = sel['Биокостюм'];
      const bioId = catalogReferenceRow_(iv,bioEntry,'Биокостюм');

      if (bioId && bioId < iv.length) {
        result[nick] = iv[bioId][6] || 'Белый';
      }
    }
  }

  return createResponse({ success: true, colors: result });
}

