// ============================================================
// ⚔️ ЭКИПИРОВКА
// ============================================================

function handleGetEquipmentSections() {
  return createResponse({ success: true, sections: getEquipmentSections() });
}

function handleGetEquipmentSectionsList() {
  return createResponse({ success: true, sections: getEquipmentSections() });
}

function handleAddEquipmentSection(data) {
  if (!data.name || String(data.name).trim() === '') {
    return createResponse({ success: false, message: 'Пустое название' });
  }
  const sheet = getSheet('EquipmentSections', ['Name']);
  const values = sheet.getDataRange().getValues();
  const name = String(data.name).trim();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).toLowerCase() === name.toLowerCase()) {
      return createResponse({ success: false, message: 'Уже существует' });
    }
  }
  sheet.appendRow([name]);
  return createResponse({ success: true, message: 'Раздел "' + name + '" добавлен' });
}

function handleDeleteEquipmentSection(data) {
  if (!data.name) return createResponse({ success: false, message: 'Нет названия' });
  const sheet = getSheet('EquipmentSections', ['Name']);
  const values = sheet.getDataRange().getValues();
  const name = String(data.name).trim();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).toLowerCase() === name.toLowerCase()) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Раздел "' + name + '" удалён' });
    }
  }
  return createResponse({ success: false, message: 'Раздел не найден' });
}

function handleGetItems(data) {
  const sheet = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const values = sheet.getDataRange().getValues();
  const items = [];
  for (let i = 1; i < values.length; i++) {
    if (data && data.section && values[i][1] !== data.section) continue;
    items.push({
      id: i,
      ...(permanentUuidValid_(values[i][8])?{uuid:values[i][8]}:{}),
      name: values[i][0],
      section: values[i][1],
      isPrime: values[i][2] === true || values[i][2] === 'true' || values[i][2] === 'Да',
      enhancement: values[i][3] || 0,
      isBoss: values[i][4] === true || values[i][4] === 'true' || values[i][4] === 'Да',
      tier: values[i][5] || '',
      color: values[i][6] || 'Белый',
      isAdminCreated: values[i][7]
    });
  }
  return createResponse({ success: true, items: items });
}

function handleGetItemsWithIcons(data) {
  const itemsSheet = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const iconsSheet = getSheet('ItemIcons', ['ItemId', 'IconData', 'Date']);
  const values = itemsSheet.getDataRange().getValues();
  const iconValues = iconsSheet.getLastRow() > 1 ? iconsSheet.getDataRange().getValues() : [];
  const iconMap = {};
  for (let j = 1; j < iconValues.length; j++) { const id=catalogReferenceRow_(values,iconValues[j][0]); if(id){if(Object.prototype.hasOwnProperty.call(iconMap,id))throw new Error('Duplicate item icons');iconMap[id]=iconValues[j][1];} }
  const items = [];
  for (let i = 1; i < values.length; i++) {
    if (data && data.section && values[i][1] !== data.section) continue;
    items.push({
      id: i,
      ...(permanentUuidValid_(values[i][8])?{uuid:values[i][8]}:{}),
      name: values[i][0],
      section: values[i][1],
      isPrime: values[i][2] === true || values[i][2] === 'true' || values[i][2] === 'Да',
      enhancement: values[i][3] || 0,
      isBoss: values[i][4] === true || values[i][4] === 'true' || values[i][4] === 'Да',
      tier: values[i][5] || '',
      color: values[i][6] || 'Белый',
      isAdminCreated: values[i][7],
      iconData: iconMap[i] || null
    });
  }
  return createResponse({ success: true, items: items });
}

function handleAddItem(data) {
  const sheet = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const sections = getEquipmentSections();
  if (sections.indexOf(data.section) === -1) {
    return createResponse({ success: false, message: 'Недопустимый раздел' });
  }
  identityAppendRow_(sheet,sheet.getDataRange().getValues(),[
    data.name, data.section,
    data.isPrime ? 'Да' : 'Нет',
    data.enhancement || 0,
    data.isBoss ? 'Да' : 'Нет',
    data.tier || '',
    data.color || 'Белый',
    true
  ],'Items');
  return createResponse({ success: true, message: 'Добавлен' });
}

function handleRemoveItem(data) {
  const sheet = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const values = sheet.getDataRange().getValues();
  if (data.itemId < 1 || data.itemId >= values.length) {
    return createResponse({ success: false, message: 'Не найден' });
  }
  if (!values[data.itemId][7]) {
    return createResponse({ success: false, message: 'Нельзя' });
  }
  if(values[0][8]==='ItemUUID') return createResponse({success:false,message:'Удаление строк каталога заблокировано до завершения миграции исторических ссылок'});
  sheet.deleteRow(data.itemId + 1);
  return createResponse({ success: true, message: 'Удален' });
}

function handleSavePlayerItems(data) {
  const sheet = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  const items=getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues();
  const normalized = catalogSelectionReferences_(data.selections || {},items,items[0][8]==='ItemUUID',items[0][8]==='ItemUUID');
  const json = JSON.stringify(normalized);
  let found = false;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      found = true;
      sheet.getRange(i + 1, 2, 1, 3).setValues([[json, 'pending', new Date()]]);
      break;
    }
  }
  if (!found) sheet.appendRow([data.nickname, json, 'pending', new Date()]);
  try {
    const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
    const users = usersSheet.getDataRange().getValues();
    for (let i = 1; i < users.length; i++) {
      if (users[i][2] === 'Админ' || users[i][2] === 'Модератор') {
        createNotification(users[i][0], 'admin_equipment_pending', '🛡️ Новая заявка экипировки от ' + data.nickname, 'equipment_' + data.nickname);
      }
    }
  } catch(e) {}
  return createResponse({ success: true, message: 'Отправлено' });
}

function handleGetPlayerItems(data) {
  const sheet = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      let raw = {};
      try { raw = values[i][1] ? JSON.parse(values[i][1]) : {}; } catch(e) { throw new Error('Повреждённая запись экипировки'); }
      return createResponse({
        success: true,
        data: { selections: catalogSelectionReferences_(raw,getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues(),false), status: values[i][2] }
      });
    }
  }
  return createResponse({ success: false, message: 'Не найдено' });
}

function handleGetPendingItems() {
  const sheet = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  const pending = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][2] === 'pending') {
      let raw = {};
      try { raw = values[i][1] ? JSON.parse(values[i][1]) : {}; } catch(e) { throw new Error('Повреждённая запись экипировки'); }
      pending.push({ nickname: values[i][0], selections: catalogSelectionReferences_(raw,getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues(),false) });
    }
  }
  return createResponse({ success: true, players: pending });
}

function handleApproveItems(data) {
  const sheet = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      const raw=JSON.parse(values[i][1]);
      const items=getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues();
      catalogSelectionReferences_(raw,items,items[0][8]==='ItemUUID',items[0][8]==='ItemUUID');
      sheet.getRange(i + 1, 3).setValue('approved');
      return createResponse({ success: true, message: 'Подтверждено' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleRejectItems(data) {
  const sheet = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 3).setValue('rejected');
      return createResponse({ success: true, message: 'Отклонено' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

