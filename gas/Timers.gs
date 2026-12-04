// ============================================================
// 🏰 ГИЛЬДИИ
// ============================================================

function initDefaultEventTimers() {
  const sheet = getSheet('EventTimers', ['ID', 'Name', 'Time', 'DayOfWeek', 'IsBiweekly', 'BaseDate', 'CreatedBy', 'CreatedAt', 'Active']);
  if (sheet.getLastRow() > 1) return;

  const defaults = [
    { name: 'Ядерный мир', time: '20:50', dayOfWeek: 1, isBiweekly: false, baseDate: '' },
    { name: 'Альберн', time: '19:20', dayOfWeek: 3, isBiweekly: false, baseDate: '' },
    { name: 'Вавилон', time: '19:20', dayOfWeek: 4, isBiweekly: false, baseDate: '' },
    { name: 'Ги рейд и Экспедиция', time: '21:00', dayOfWeek: 5, isBiweekly: false, baseDate: '' },
    { name: 'Младшая Лига — Война Фракций', time: '21:30', dayOfWeek: 6, isBiweekly: true, baseDate: '2026-11-22' },
    { name: 'Элизиум', time: '20:55', dayOfWeek: 0, isBiweekly: false, baseDate: '' }
  ];

  defaults.forEach(function(t, i) {
    sheet.appendRow([
      'TIMER_DEFAULT_' + (i + 1),
      t.name, t.time, t.dayOfWeek, t.isBiweekly, t.baseDate,
      'Система', new Date(), true
    ]);
  });
}

function handleGetEventTimers() {
  const sheet = getSheet('EventTimers', ['ID', 'Name', 'Time', 'DayOfWeek', 'IsBiweekly', 'BaseDate', 'CreatedBy', 'CreatedAt', 'Active']);
  const values = sheet.getDataRange().getValues();
  const timers = [];

  for (let i = 1; i < values.length; i++) {
    timers.push({
      id: values[i][0],
      name: values[i][1],
      time: values[i][2],
      dayOfWeek: Number(values[i][3]),
      isBiweekly: values[i][4] === true || values[i][4] === 'true',
      baseDate: values[i][5] ? new Date(values[i][5]).toISOString().split('T')[0] : null,
      createdBy: values[i][6],
      createdAt: values[i][7] ? new Date(values[i][7]).toLocaleString('ru-RU') : '',
      active: values[i][8] === true || values[i][8] === 'true' || values[i][8] === undefined
    });
  }

  return createResponse({ success: true, timers: timers });
}

function handleCreateEventTimer(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const sheet = getSheet('EventTimers', ['ID', 'Name', 'Time', 'DayOfWeek', 'IsBiweekly', 'BaseDate', 'CreatedBy', 'CreatedAt', 'Active']);
  const id = 'TIMER_' + new Date().getTime();

  sheet.appendRow([
    id,
    data.name || '',
    data.time || '20:00',
    Number(data.dayOfWeek) || 0,
    data.isBiweekly || false,
    data.baseDate || '',
    data.createdBy || '',
    new Date(),
    true
  ]);

  logAction('create_timer', data.createdBy, 'Создан таймер: ' + data.name);
  return createResponse({ success: true, message: '✅ Таймер создан', id: id });
}

function handleUpdateEventTimer(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const sheet = getSheet('EventTimers', ['ID', 'Name', 'Time', 'DayOfWeek', 'IsBiweekly', 'BaseDate', 'CreatedBy', 'CreatedAt', 'Active']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.id) {
      sheet.getRange(i + 1, 2).setValue(data.name !== undefined ? data.name : values[i][1]);
      sheet.getRange(i + 1, 3).setValue(data.time !== undefined ? data.time : values[i][2]);
      sheet.getRange(i + 1, 4).setValue(data.dayOfWeek !== undefined ? Number(data.dayOfWeek) : values[i][3]);
      sheet.getRange(i + 1, 5).setValue(data.isBiweekly !== undefined ? data.isBiweekly : values[i][4]);
      sheet.getRange(i + 1, 6).setValue(data.baseDate !== undefined ? data.baseDate : values[i][5]);
      sheet.getRange(i + 1, 9).setValue(data.active !== undefined ? data.active : values[i][8]);
      return createResponse({ success: true, message: '✅ Таймер обновлён' });
    }
  }

  return createResponse({ success: false, message: 'Таймер не найден' });
}

function handleDeleteEventTimer(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const sheet = getSheet('EventTimers', ['ID', 'Name', 'Time', 'DayOfWeek', 'IsBiweekly', 'BaseDate', 'CreatedBy', 'CreatedAt', 'Active']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.id) {
      const timerName = values[i][1];
      sheet.deleteRow(i + 1);
      logAction('delete_timer', data.deletedBy || '', 'Удалён таймер: ' + timerName);
      return createResponse({ success: true, message: '✅ Таймер удалён' });
    }
  }

  return createResponse({ success: false, message: 'Таймер не найден' });
}

function handleGetTimerSettings() {
  const sheet = getSheet('TimerSettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const settings = {
    eventDurationMinutes: 120,
    showPassedTimers: true,
    sortActiveFirst: true,
    pulseAnimation: true,
    statusColorActive: '#10b981',
    statusColorPassed: '#ef4444',
    statusColorUpcoming: '#2563eb',
    enableNotifications: true
  };

  for (let i = 1; i < values.length; i++) {
    const key = values[i][0];
    let value = values[i][1];
    try { value = JSON.parse(value); } catch(e) {}
    if (key in settings) settings[key] = value;
  }

  return createResponse({ success: true, settings: settings });
}

function handleSaveTimerSettings(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const sheet = getSheet('TimerSettings', ['Key', 'Value']);
  const settings = {
    eventDurationMinutes: Number(data.eventDurationMinutes) || 120,
    showPassedTimers: data.showPassedTimers !== undefined ? data.showPassedTimers : true,
    sortActiveFirst: data.sortActiveFirst !== undefined ? data.sortActiveFirst : true,
    pulseAnimation: data.pulseAnimation !== undefined ? data.pulseAnimation : true,
    statusColorActive: data.statusColorActive || '#10b981',
    statusColorPassed: data.statusColorPassed || '#ef4444',
    statusColorUpcoming: data.statusColorUpcoming || '#2563eb',
    enableNotifications: data.enableNotifications !== undefined ? data.enableNotifications : true
  };

  const values = sheet.getDataRange().getValues();

  for (const key in settings) {
    let found = false;
    for (let i = 1; i < values.length; i++) {
      if (values[i][0] === key) {
        sheet.getRange(i + 1, 2).setValue(JSON.stringify(settings[key]));
        found = true;
        break;
      }
    }
    if (!found) sheet.appendRow([key, JSON.stringify(settings[key])]);
  }

  logAction('save_timer_settings', data.savedBy || '', 'Обновлены настройки таймеров');
  return createResponse({ success: true, message: '✅ Настройки сохранены' });
}

