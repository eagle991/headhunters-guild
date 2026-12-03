// ============================================================
// 📋 СПИСКИ И ЭКСПОРТ
// ============================================================

function handleGetMissingItems(data) {
  if (!isFeatureEnabled('missingLists')) {
    return createResponse({ success: false, message: 'Функция выключена' });
  }

  const us = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const uv = us.getDataRange().getValues();
  const pv = pd.getDataRange().getValues();
  const approved = [];

  for (let i = 1; i < uv.length; i++) {
    const nick = uv[i][0];
    for (let j = 1; j < pv.length; j++) {
      if (String(pv[j][0] || '').toLowerCase() === String(nick).toLowerCase() && pv[j][9] === 'approved') {
        approved.push(nick);
        break;
      }
    }
  }

  const missing = [];

  if (data.itemType === 'skill') {
    const ss = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
    const sv = ss.getDataRange().getValues();

    approved.forEach(function(nick) {
      let has = false;
      for (let i = 1; i < sv.length; i++) {
        if (String(sv[i][0] || '').toLowerCase() === String(nick).toLowerCase() && sv[i][2] === 'approved') {
          try {
            const skills = JSON.parse(sv[i][1]);
            if (skills.indexOf(data.itemName) !== -1) has = true;
          } catch(e) {}
          break;
        }
      }
      if (!has) missing.push(nick);
    });
  } else if (data.itemType === 'equipment') {
    const is = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
    const iv = is.getDataRange().getValues();
    let targetId = -1;

    for (let i = 1; i < iv.length; i++) {
      if (iv[i][0] === data.itemName) { targetId = i; break; }
    }

    if (targetId > 0) {
      const pi = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
      const pv2 = pi.getDataRange().getValues();

      approved.forEach(function(nick) {
        let has = false;
        for (let i = 1; i < pv2.length; i++) {
          if (String(pv2[i][0] || '').toLowerCase() === String(nick).toLowerCase() && pv2[i][2] === 'approved') {
            try {
              const sel = JSON.parse(pv2[i][1]);
              for (const sec in sel) {
                const entry = sel[sec];
                const itemId = catalogReferenceRow_(iv,entry,sec);
                if (itemId === targetId) { has = true; break; }
              }
            } catch(e) {}
            break;
          }
        }
        if (!has) missing.push(nick);
      });
    }
  }

  return createResponse({
    success: true,
    missing: missing,
    total: approved.length,
    itemType: data.itemType,
    itemName: data.itemName
  });
}

function handleGetEquipmentTop() {
  if (!isFeatureEnabled('equipTop')) return createResponse({ success: true, top: [] });

  const pi = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const pv = pi.getDataRange().getValues();
  const is = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const iv = is.getDataRange().getValues();
  const scores = [];

  for (let i = 1; i < pv.length; i++) {
    if (pv[i][2] === 'approved') {
      const nick = pv[i][0];
      let score = 0;

      try {
        const sel = JSON.parse(pv[i][1]);
        for (const sec in sel) {
          const entry = sel[sec];
          if (!entry) continue;

          const itemId = catalogReferenceRow_(iv,entry,sec);
          const enh = (typeof entry === 'object' && entry.enh !== undefined)
            ? Number(entry.enh)
            : (iv[itemId] ? Number(iv[itemId][3]) || 0 : 0);

          if (itemId > 0 && itemId < iv.length) {
            const item = iv[itemId];
            const tierNum = parseInt(String(item[5]).replace('т', '')) || 0;
            const isPrime = item[2] === true || item[2] === 'true' || item[2] === 'Да';
            const colorScore = {
              'Белый': 0, 'Зеленый': 1, 'Синий': 2,
              'Фиолетовый': 4, 'Желтый': 5, 'Красный': 6
            }[item[6]] || 0;

            score += tierNum * 10 + enh * 2 + (isPrime ? 20 : 0) + colorScore * 5;
          }
        }
      } catch(e) {}

      scores.push({ nickname: nick, score: score });
    }
  }

  scores.sort(function(a, b) { return b.score - a.score; });
  return createResponse({ success: true, top: scores.slice(0, 10) });
}

function handleGetPersonalStats(data) {
  if (!isFeatureEnabled('personalStats')) {
    return createResponse({ success: true, stats: {} });
  }

  const stats = {};
  const ws = getSheet('AuctionWins', ['ID', 'AuctionId', 'ItemKey', 'Winner', 'WinDate', 'WinAmount']);
  const wv = ws.getDataRange().getValues();
  let wins = 0;
  let spent = 0;

  for (let i = 1; i < wv.length; i++) {
    if (String(wv[i][3] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      wins++;
      spent += Number(wv[i][5]) || 0;
    }
  }

  stats.auctionWins = wins;
  stats.totalSpent = spent;

  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const av = as.getDataRange().getValues();
  let attended = 0;
  let missed = 0;
  let earned = 0;

  for (let i = 1; i < av.length; i++) {
    if (String(av[i][3] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      if (av[i][4] === 'attended') {
        attended++;
        earned += Number(av[i][5]) || 0;
      } else if (av[i][4] === 'missed') {
        missed++;
      }
    }
  }

  stats.eventsAttended = attended;
  stats.eventsMissed = missed;
  stats.attendanceRate = attended + missed > 0 ? Math.round((attended / (attended + missed)) * 100) : 0;
  stats.totalEarned = earned;

  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const dv = ds.getDataRange().getValues();
  const allBalances = [];

  for (let i = 1; i < dv.length; i++) {
    if (String(dv[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      stats.balance = Number(dv[i][1]) || 0;
    }
    if (dv[i][0]) allBalances.push({ nick: dv[i][0], balance: Number(dv[i][1]) || 0 });
  }

  allBalances.sort(function(a, b) { return b.balance - a.balance; });
  const rank = allBalances.findIndex(function(p) {
    return String(p.nick).toLowerCase() === String(data.nickname).toLowerCase();
  }) + 1;

  stats.rank = rank > 0 ? rank : allBalances.length;
  stats.totalPlayers = allBalances.length;

  return createResponse({ success: true, stats: stats });
}

function handleExportData(data) {
  if (!isFeatureEnabled('dataExport')) {
    return createResponse({ success: false, message: 'Функция выключена' });
  }

  let csv = '';

  if (data.type === 'players') {
    csv = 'Никнейм;Роль;БМ;Уровень;Атака;Защита;Меткость;Уклонение;Профессия;Дата\n';
    const us = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
    const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
    const uv = us.getDataRange().getValues();
    const pv = pd.getDataRange().getValues();

    for (let i = 1; i < uv.length; i++) {
      const nick = uv[i][0];
      for (let j = 1; j < pv.length; j++) {
        if (String(pv[j][0] || '').toLowerCase() === String(nick).toLowerCase() && pv[j][9] === 'approved') {
          csv += nick + ';' + uv[i][2] + ';' + pv[j][1] + ';' + pv[j][2] + ';' + pv[j][3] + ';' + pv[j][4] + ';' + pv[j][5] + ';' + pv[j][6] + ';' + pv[j][8] + ';' + uv[i][3] + '\n';
          break;
        }
      }
    }
  } else if (data.type === 'auctions') {
    csv = 'Номер;Предмет;Раздел;Победитель;Сумма;Дата\n';
    const hs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
    const hv = hs.getDataRange().getValues();

    for (let i = 1; i < hv.length; i++) {
      csv += hv[i][2] + ';' + hv[i][3] + ';' + hv[i][4] + ';' + hv[i][10] + ';' + hv[i][11] + ';' + hv[i][12] + '\n';
    }
  } else if (data.type === 'dkp') {
    csv = 'Никнейм;Баланс\n';
    const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
    const dv = ds.getDataRange().getValues();

    for (let i = 1; i < dv.length; i++) {
      csv += dv[i][0] + ';' + dv[i][1] + '\n';
    }
  }

  return createResponse({ success: true, csv: csv, type: data.type });
}

function handleGetSimilarNickname(data) {
  const recognizedNick = data.recognizedNick;
  if (!recognizedNick) return createResponse({ success: false, message: 'Нет ника' });

  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = usersSheet.getDataRange().getValues();
  const registeredNicks = [];

  for (let i = 1; i < values.length; i++) {
    if (values[i][0]) registeredNicks.push(String(values[i][0]));
  }

  let bestMatch = null;
  let bestDistance = Infinity;

  for (let i = 0; i < registeredNicks.length; i++) {
    const nick = registeredNicks[i];
    const distance = levenshteinDistance(recognizedNick.toLowerCase(), nick.toLowerCase());
    const maxLen = Math.max(recognizedNick.length, nick.length);
    const similarity = 1 - (distance / maxLen);

    if (similarity >= 0.7 && distance < bestDistance) {
      bestDistance = distance;
      bestMatch = {
        nickname: nick,
        distance: distance,
        similarity: Math.round(similarity * 100)
      };
    }
  }

  return createResponse({ success: true, match: bestMatch, allNicks: registeredNicks });
}

function handleArchiveDKP() {
  try {
    const dkpSheet = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
    const values = dkpSheet.getDataRange().getValues();
    const dataToArchive = [];
    const now = new Date();

    for (let i = 1; i < values.length; i++) {
      if (values[i][0]) {
        dataToArchive.push([String(values[i][0]), Number(values[i][1]) || 0, now]);
      }
    }

    if (dataToArchive.length === 0) {
      return createResponse({ success: false, message: 'Нет данных для архивации' });
    }

    const archiveSheet = getSheet('DKP_Archive', ['Никнейм', 'Баланс', 'Дата_архивации']);
    const startRow = archiveSheet.getLastRow() + 1;
    archiveSheet.getRange(startRow, 1, dataToArchive.length, 3).setValues(dataToArchive);

    return createResponse({
      success: true,
      message: '✅ Архив создан! Сохранено записей: ' + dataToArchive.length
    });
  } catch (e) {
    return createResponse({ success: false, message: '❌ Ошибка: ' + e.toString() });
  }
}

