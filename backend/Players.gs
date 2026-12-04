// ============================================================
// 👤 ИГРОК
// ============================================================

function handleSavePlayerData(data) {
  const sheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const values = sheet.getDataRange().getValues();
  let found = false;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      found = true;
      sheet.getRange(i + 1, 2, 1, 10).setValues([[
        data.bm, data.level, data.attack, data.defense,
        data.accuracy, data.evasion, data.collections,
        data.profession, 'pending', new Date()
      ]]);
      break;
    }
  }
  if (!found) {
    sheet.appendRow([
      data.nickname, data.bm, data.level, data.attack, data.defense,
      data.accuracy, data.evasion, data.collections,
      data.profession, 'pending', new Date()
    ]);
  }
  try {
    const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
    const users = usersSheet.getDataRange().getValues();
    for (let i = 1; i < users.length; i++) {
      if (users[i][2] === 'Админ' || users[i][2] === 'Модератор') {
        createNotification(users[i][0], 'admin_player_pending', '👤 Новая заявка от ' + data.nickname, 'player_' + data.nickname);
      }
    }
  } catch(e) {}
  return createResponse({ success: true, message: 'Отправлено' });
}

function handleGetPlayerData(data) {
  const dataSheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const itemsSheet = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const piSheet = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const values = dataSheet.getDataRange().getValues();
  let bioSuitIcon = null, bioSuitName = null, bioSuitColor = 'Белый', bioSuitEnh = 0;
  const piValues = piSheet.getDataRange().getValues();
  for (let i = 1; i < piValues.length; i++) {
    if (String(piValues[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase() && piValues[i][2] === 'approved') {
      let selections = {};
      try { selections = piValues[i][1] ? JSON.parse(piValues[i][1]) : {}; } catch(e) {}
      const bioEntry = selections['Биокостюм'];
      const bioId = catalogReferenceRow_(itemsSheet.getDataRange().getValues(),bioEntry,'Биокостюм');
      if (bioEntry && bioEntry.enh !== undefined) bioSuitEnh = Number(bioEntry.enh) || 0;
      if (bioId) {
        const itemValues = itemsSheet.getDataRange().getValues();
        if (bioId < itemValues.length) {
          bioSuitName = itemValues[bioId][0];
          bioSuitColor = itemValues[bioId][6] || 'Белый';
          if (!bioSuitEnh) bioSuitEnh = Number(itemValues[bioId][3]) || 0;
          const iconSheet = getSheet('ItemIcons', ['ItemId', 'IconData', 'Date']);
          const iconValues = iconSheet.getDataRange().getValues();
          const iconRow=catalogIconRow_(iconValues,itemValues,bioId);if(iconRow)bioSuitIcon=iconValues[iconRow][1];
        }
      }
      break;
    }
  }
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      return createResponse({
        success: true,
        data: {
          bm: values[i][1], level: values[i][2], attack: values[i][3],
          defense: values[i][4], accuracy: values[i][5], evasion: values[i][6],
          collections: values[i][7], profession: values[i][8], status: values[i][9],
          bioSuitIcon: bioSuitIcon, bioSuitName: bioSuitName,
          bioSuitColor: bioSuitColor, bioSuitEnh: bioSuitEnh
        }
      });
    }
  }
  return createResponse({ success: false, message: 'Не найдено' });
}

function handleGetPendingPlayers() {
  const sheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const values = sheet.getDataRange().getValues();
  const pending = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][9] === 'pending') {
      pending.push({
        nickname: values[i][0], bm: values[i][1], level: values[i][2],
        attack: values[i][3], defense: values[i][4], accuracy: values[i][5],
        evasion: values[i][6], collections: values[i][7], profession: values[i][8]
      });
    }
  }
  return createResponse({ success: true, players: pending });
}

function handleApprovePlayer(data) {
  const sheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 10).setValue('approved');
      return createResponse({ success: true, message: 'Подтверждено' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleRejectPlayer(data) {
  const sheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 10).setValue('rejected');
      return createResponse({ success: true, message: 'Отклонено' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleGetAllPlayers() {
  const usersSheet = getSheet('Users', ['Никнейм','Пароль','Роль','Дата','Email','Status']);
  const dataSheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const users = usersSheet.getDataRange().getValues();
  const playerData = dataSheet.getDataRange().getValues();
  const all = [];
  for (let i = 1; i < users.length; i++) {
    const nick = users[i][0];
    const role = users[i][2];
    for (let j = 1; j < playerData.length; j++) {
      if (String(playerData[j][0] || '').toLowerCase() === String(nick).toLowerCase()) {
        if (playerData[j][9] === 'approved') {
          all.push({
            nickname: nick, role: role, bm: playerData[j][1],
            level: playerData[j][2], attack: playerData[j][3],
            defense: playerData[j][4], accuracy: playerData[j][5],
            evasion: playerData[j][6], collections: playerData[j][7],
            profession: playerData[j][8]
          });
        }
        break;
      }
    }
  }
  all.sort((a, b) => Number(b.bm) - Number(a.bm));
  return createResponse({ success: true, players: all });
}

function handleGetPlayerForCompare(data) {
  const sheet = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase() && values[i][9] === 'approved') {
      return createResponse({
        success: true,
        data: {
          nickname: values[i][0], bm: values[i][1], level: values[i][2],
          attack: values[i][3], defense: values[i][4], accuracy: values[i][5],
          evasion: values[i][6], collections: values[i][7], profession: values[i][8]
        }
      });
    }
  }
  return createResponse({ success: false, message: 'Недоступно' });
}

