// ============================================================
// 🎯 МЕРОПРИЯТИЯ
// ============================================================

function handleGetEvents() {
  const sheet = getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата']);
  const values = sheet.getDataRange().getValues();
  const events = [];
  for (let i = 1; i < values.length; i++) {
    events.push({
      id: values[i][0],
      name: values[i][1],
      dkp: Number(values[i][2]) || 0,
      createdBy: values[i][3],
      date: values[i][4] ? new Date(values[i][4]).toLocaleDateString('ru-RU') : ''
    });
  }
  return createResponse({ success: true, events: events });
}

function handleAddEvent(data) {
  const sheet = getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата']);
  const id = 'EVT_' + new Date().getTime();
  sheet.appendRow([id, data.name, Number(data.dkp), data.createdBy || '', new Date()]);
  return createResponse({ success: true, message: 'Создано', eventId: id });
}

function handleRemoveEvent(data) {
  const sheet = getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.eventId) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалено' });
    }
  }
  return createResponse({ success: false, message: 'Не найдено' });
}

function handleUpdateEvent(data) {
  const sheet = getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.eventId) {
      sheet.getRange(i + 1, 3).setValue(Number(data.newDkp));
      if (data.newName) sheet.getRange(i + 1, 2).setValue(data.newName);
      return createResponse({ success: true, message: 'Обновлено' });
    }
  }
  return createResponse({ success: false, message: 'Не найдено' });
}

function handleDeleteEventWithHistory(data) {
  const es = getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата']);
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const ss = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const ev = es.getDataRange().getValues();
  let eventName = null;
  for (let i = 1; i < ev.length; i++) {
    if (ev[i][0] === data.eventId) {
      eventName = ev[i][1];
      es.deleteRow(i + 1);
      break;
    }
  }
  if (!eventName) return createResponse({ success: false, message: 'Не найдено' });
  const stats = { attendanceDeleted: 0, submissionsDeleted: 0, dkpReverted: 0, iconDeleted: false };
  if (data.deleteRelated) {
    const av = as.getDataRange().getValues();
    for (let i = av.length - 1; i >= 1; i--) {
      if (av[i][7] === data.eventId || av[i][1] === eventName) {
        as.deleteRow(i + 1);
        stats.attendanceDeleted++;
      }
    }
    const sv = ss.getDataRange().getValues();
    for (let i = sv.length - 1; i >= 1; i--) {
      if (sv[i][2] === data.eventId) {
        ss.deleteRow(i + 1);
        stats.submissionsDeleted++;
      }
    }
    try {
      const is = getSheet('EventIcons', ['EventId', 'Data', 'Date']);
      const iv = is.getDataRange().getValues();
      for (let i = 1; i < iv.length; i++) {
        if (iv[i][0] === data.eventId) {
          is.deleteRow(i + 1);
          stats.iconDeleted = true;
          break;
        }
      }
    } catch(e) {}
  }
  if (data.revertDkp && data.deleteRelated) {
    const dv = ds.getDataRange().getValues();
    const affected = {};
    for (let i = 1; i < dv.length; i++) {
      let history = [];
      try { history = dv[i][2] ? JSON.parse(dv[i][2]) : []; } catch(e) { continue; }
      let total = 0;
      const newHist = [];
      for (const h of history) {
        if (h.type === 'earn' && h.event === eventName) total += h.amount;
        else newHist.push(h);
      }
      if (total > 0) {
        ds.getRange(i + 1, 2).setValue(Number(dv[i][1]) - total);
        newHist.push({
          type: 'manual_sub',
          amount: -total,
          reason: 'Возврат DKP за удалённое: ' + eventName,
          adjustedBy: 'system',
          date: new Date().toISOString()
        });
        ds.getRange(i + 1, 3).setValue(JSON.stringify(newHist));
        affected[dv[i][0]] = total;
        stats.dkpReverted += total;
      }
    }
    stats.affectedPlayers = Object.keys(affected).length;
  }
  return createResponse({
    success: true,
    message: 'Мероприятие "' + eventName + '" удалено.',
    stats: stats
  });
}

