// ============================================================
// 📦 ОЧЕРЕДЬ
// ============================================================

function handleCreateQueueItem(data) {
  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const uv = usersSheet.getDataRange().getValues();

  for (let i = 1; i < uv.length; i++) {
    if (String(uv[i][0] || '').toLowerCase() === String(data.createdBy).toLowerCase()) {
      if (uv[i][2] === GUEST_ROLE) {
        return createResponse({ success: false, message: '👁 Гости не могут' });
      }
      break;
    }
  }

  const sheet = getSheet('QueueItems', ['ID', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Status', 'CreatedBy', 'DateCreated', 'DateGiven', 'Notes']);
  const id = 'QUE_' + new Date().getTime();

  sheet.appendRow([
    id, data.itemName, data.itemSection || '', data.itemTier || '',
    data.itemColor || 'Белый', data.itemEnhancement || 0,
    data.isPrime || false, data.isBoss || false,
    data.recipient, 'pending', data.createdBy || '',
    new Date(), '', data.notes || ''
  ]);

  return createResponse({ success: true, message: 'Предмет добавлен в очередь для ' + data.recipient, queueId: id });
}

function handleGetQueueItems() {
  const sheet = getSheet('QueueItems', ['ID', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Status', 'CreatedBy', 'DateCreated', 'DateGiven', 'Notes']);
  const values = sheet.getDataRange().getValues();
  const items = [];

  for (let i = 1; i < values.length; i++) {
    items.push({
      id: values[i][0],
      itemName: values[i][1],
      itemSection: values[i][2],
      itemTier: values[i][3],
      itemColor: values[i][4],
      itemEnhancement: values[i][5],
      isPrime: values[i][6] === true || values[i][6] === 'true' || values[i][6] === 'Да',
      isBoss: values[i][7] === true || values[i][7] === 'true' || values[i][7] === 'Да',
      recipient: values[i][8],
      status: values[i][9],
      createdBy: values[i][10],
      dateCreated: values[i][11] ? new Date(values[i][11]).toLocaleString('ru-RU') : '',
      dateGiven: values[i][12] ? new Date(values[i][12]).toLocaleString('ru-RU') : '',
      notes: values[i][13] || ''
    });
  }

  items.sort(function(a, b) { return new Date(b.dateCreated) - new Date(a.dateCreated); });
  return createResponse({ success: true, items: items });
}

function handleMarkQueueItemGiven(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const qs = getSheet('QueueItems', ['ID', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Status', 'CreatedBy', 'DateCreated', 'DateGiven', 'Notes']);
  const ul = getSheet('UnifiedLootHistory', ['ID', 'ItemType', 'ItemId', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Amount', 'DateReceived', 'Source', 'SourceId', 'Notes']);
  const values = qs.getDataRange().getValues();
  let qi = null;
  let ri = -1;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.queueId) {
      qi = values[i];
      ri = i + 1;
      break;
    }
  }

  if (!qi) return createResponse({ success: false, message: 'Предмет не найден' });

  if (data.given) {
    qs.getRange(ri, 10).setValue('given');
    qs.getRange(ri, 13).setValue(new Date());

    ul.appendRow([
      'LOOT_' + new Date().getTime(), 'queue', data.queueId,
      qi[1], qi[2], qi[3], qi[4], qi[5], qi[6], qi[7],
      qi[8], 0, new Date(), 'Очередь выдачи', data.queueId, qi[13] || ''
    ]);

    return createResponse({ success: true, message: '✅ Предмет выдан игроку ' + qi[8] });
  } else {
    qs.getRange(ri, 10).setValue('pending');
    qs.getRange(ri, 13).setValue('');
    return createResponse({ success: true, message: '⚠️ Статус сброшен' });
  }
}

function handleDeleteQueueItem(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const sheet = getSheet('QueueItems', ['ID', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Status', 'CreatedBy', 'DateCreated', 'DateGiven', 'Notes']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.queueId) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалено из очереди' });
    }
  }

  return createResponse({ success: false, message: 'Не найдено' });
}

function handleGetUnifiedLootStats(data) {
  const ahs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const uls = getSheet('UnifiedLootHistory', ['ID', 'ItemType', 'ItemId', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Amount', 'DateReceived', 'Source', 'SourceId', 'Notes']);
  const stats = {};
  const av = ahs.getLastRow() > 1 ? ahs.getDataRange().getValues() : [];

  for (let i = 1; i < av.length; i++) {
    if (String(av[i][10] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      const name = av[i][3];
      if (!stats[name]) stats[name] = { itemName: name, count: 0, sources: [] };
      stats[name].count++;
      stats[name].sources.push({
        type: 'auction',
        source: 'Аукцион #' + (av[i][2] || '?'),
        date: av[i][12] ? new Date(av[i][12]).toLocaleString('ru-RU') : '',
        amount: Number(av[i][11]) || 0,
        itemGiven: av[i][13] === true || av[i][13] === 'true'
      });
    }
  }

  const uv = uls.getLastRow() > 1 ? uls.getDataRange().getValues() : [];

  for (let i = 1; i < uv.length; i++) {
    if (String(uv[i][10] || '').toLowerCase() === String(data.nickname).toLowerCase() && uv[i][1] === 'queue') {
      const name = uv[i][3];
      if (!stats[name]) stats[name] = { itemName: name, count: 0, sources: [] };
      stats[name].count++;
      stats[name].sources.push({
        type: 'queue',
        source: 'Очередь выдачи',
        date: uv[i][12] ? new Date(uv[i][12]).toLocaleString('ru-RU') : '',
        amount: 0,
        itemGiven: true,
        notes: uv[i][15] || ''
      });
    }
  }

  return createResponse({
    success: true,
    stats: Object.values(stats).sort(function(a, b) { return b.count - a.count; })
  });
}

function handleGetPlayerUnifiedLootHistory(data) {
  const ahs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const uls = getSheet('UnifiedLootHistory', ['ID', 'ItemType', 'ItemId', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Amount', 'DateReceived', 'Source', 'SourceId', 'Notes']);
  const history = [];
  const av = ahs.getLastRow() > 1 ? ahs.getDataRange().getValues() : [];

  for (let i = 1; i < av.length; i++) {
    if (String(av[i][10] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      history.push({
        type: 'auction',
        itemName: av[i][3],
        itemSection: av[i][4],
        itemTier: av[i][5],
        itemColor: av[i][6],
        itemEnhancement: av[i][7],
        isPrime: av[i][8],
        isBoss: av[i][9],
        amount: Number(av[i][11]) || 0,
        date: av[i][12] ? new Date(av[i][12]).toLocaleString('ru-RU') : '',
        source: 'Аукцион #' + (av[i][2] || '?'),
        itemGiven: av[i][13] === true || av[i][13] === 'true'
      });
    }
  }

  const uv = uls.getLastRow() > 1 ? uls.getDataRange().getValues() : [];

  for (let i = 1; i < uv.length; i++) {
    if (String(uv[i][10] || '').toLowerCase() === String(data.nickname).toLowerCase() && uv[i][1] === 'queue') {
      history.push({
        type: 'queue',
        itemName: uv[i][3],
        itemSection: uv[i][4],
        itemTier: uv[i][5],
        itemColor: uv[i][6],
        itemEnhancement: uv[i][7],
        isPrime: uv[i][8],
        isBoss: uv[i][9],
        amount: 0,
        date: uv[i][12] ? new Date(uv[i][12]).toLocaleString('ru-RU') : '',
        source: 'Очередь выдачи',
        itemGiven: true,
        notes: uv[i][15] || ''
      });
    }
  }

  history.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });
  return createResponse({ success: true, history: history });
}

function handleGetQueuePriority(data) {
  if (!isFeatureEnabled('advancedQueue')) return createResponse({ success: true, queue: [] });

  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const pv = pd.getDataRange().getValues();
  const hs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const hv = hs.getDataRange().getValues();
  const ul = getSheet('UnifiedLootHistory', ['ID', 'ItemType', 'ItemId', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Recipient', 'Amount', 'DateReceived', 'Source', 'SourceId', 'Notes']);
  const uv = ul.getDataRange().getValues();
  const queue = [];

  for (let i = 1; i < pv.length; i++) {
    if (pv[i][9] === 'approved') {
      const nick = pv[i][0];
      const bm = Number(pv[i][1]) || 0;
      let wins = 0;

      for (let j = 1; j < hv.length; j++) {
        if (String(hv[j][10] || '').toLowerCase() === String(nick).toLowerCase() && String(hv[j][3]) === data.itemKey) {
          wins++;
        }
      }

      for (let j = 1; j < uv.length; j++) {
        if (String(uv[j][10] || '').toLowerCase() === String(nick).toLowerCase() && String(uv[j][3]) === data.itemKey) {
          wins++;
        }
      }

      queue.push({
        nickname: nick,
        bm: bm,
        winsCount: wins,
        priority: wins === 0 ? 3 : (wins === 1 ? 2 : 1)
      });
    }
  }

  queue.sort(function(a, b) {
    if (a.priority !== b.priority) return b.priority - a.priority;
    return b.bm - a.bm;
  });

  return createResponse({ success: true, queue: queue });
}

