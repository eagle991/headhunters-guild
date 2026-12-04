// ============================================================
// 📝 ЛОГ ДЕЙСТВИЙ
// ============================================================

function handleGetActionLog(data) {
  const sheet = getSheet('ActionLog', ['ID', 'Action', 'User', 'Details', 'Date']);
  const values = sheet.getDataRange().getValues();
  const logs = [];

  for (let i = 1; i < values.length; i++) {
    logs.push({
      id: values[i][0],
      action: values[i][1],
      user: values[i][2],
      details: values[i][3],
      date: values[i][4] ? new Date(values[i][4]).toLocaleString('ru-RU') : ''
    });
  }

  logs.reverse();
  return createResponse({ success: true, logs: logs.slice(0, data.limit || 100) });
}

function handleClearActionLog() {
  try {
    const sheet = getSheet('ActionLog', ['ID', 'Action', 'User', 'Details', 'Date']);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) sheet.deleteRows(2, lastRow - 1);
    return createResponse({ success: true, message: '✅ Логи очищены' });
  } catch (e) {
    return createResponse({ success: false, message: '❌ Ошибка: ' + e.toString() });
  }
}

