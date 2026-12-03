// ============================================================
// ⚠️ ШТРАФЫ
// ============================================================

function handleGetPenaltySettings() {
  return createResponse({ success: true, settings: getPenaltySettingsData() });
}

function handleSavePenaltySettings(data) {
  const sheet = getSheet('PenaltySettings', ['Key', 'Value']);
  const current = getPenaltySettingsData();
  const settings = {
    enabled: data.enabled !== undefined ? data.enabled : current.enabled,
    penaltyPercent: data.penaltyPercent !== undefined ? Number(data.penaltyPercent) : current.penaltyPercent,
    periodType: data.periodType || current.periodType,
    customDays: data.customDays !== undefined ? Number(data.customDays) : current.customDays,
    missPercent: data.missPercent !== undefined ? Number(data.missPercent) : current.missPercent,
    lastApplied: current.lastApplied
  };

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, 2).clearContent();

  Object.keys(settings).forEach(function(key) {
    sheet.appendRow([key, JSON.stringify(settings[key])]);
  });

  return createResponse({ success: true, message: 'Сохранено' });
}

function handleGetPlayerPenaltySettings(data) {
  const sheet = getSheet('PlayerPenaltySettings', ['Nickname', 'Enabled', 'PenaltyPercent', 'PeriodType', 'CustomDays', 'MissPercent']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      return createResponse({
        success: true,
        settings: {
          nickname: values[i][0],
          enabled: values[i][1] === true || values[i][1] === 'true',
          penaltyPercent: Number(values[i][2]) || 0,
          periodType: values[i][3] || 'week',
          customDays: Number(values[i][4]) || 7,
          missPercent: Number(values[i][5]) || 50
        }
      });
    }
  }

  return createResponse({ success: false, message: 'Не найдено' });
}

function handleSavePlayerPenaltySettings(data) {
  const sheet = getSheet('PlayerPenaltySettings', ['Nickname', 'Enabled', 'PenaltyPercent', 'PeriodType', 'CustomDays', 'MissPercent']);
  const values = sheet.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 2, 1, 5).setValues([[
        data.enabled, data.penaltyPercent, data.periodType, data.customDays, data.missPercent
      ]]);
      found = true;
      break;
    }
  }

  if (!found) {
    sheet.appendRow([
      data.nickname, data.enabled, data.penaltyPercent,
      data.periodType, data.customDays, data.missPercent
    ]);
  }

  return createResponse({ success: true, message: 'Сохранено' });
}

function handleApplyPenalties(data) {
  const settings = getPenaltySettingsData();
  if (!settings.enabled) return createResponse({ success: false, message: 'Штрафы отключены' });

  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const pps = getSheet('PlayerPenaltySettings', ['Nickname', 'Enabled', 'PenaltyPercent', 'PeriodType', 'CustomDays', 'MissPercent']);

  const pv = pd.getDataRange().getValues();
  const approved = [];

  for (let i = 1; i < pv.length; i++) {
    if (pv[i][0] && pv[i][9] === 'approved') approved.push(String(pv[i][0]));
  }

  const ppv = pps.getLastRow() > 1 ? pps.getDataRange().getValues() : [];
  const ppm = {};

  for (let i = 1; i < ppv.length; i++) {
    ppm[String(ppv[i][0]).toLowerCase()] = {
      enabled: ppv[i][1] === true || ppv[i][1] === 'true',
      penaltyPercent: Number(ppv[i][2]) || 0,
      periodType: ppv[i][3] || 'week',
      customDays: Number(ppv[i][4]) || 7,
      missPercent: Number(ppv[i][5]) || 50
    };
  }

  const av = as.getDataRange().getValues();
  const now = new Date();
  const results = [];

  approved.forEach(function(nick) {
    const ps = ppm[nick.toLowerCase()];
    const useP = ps && ps.enabled;
    const pt = useP ? ps.periodType : settings.periodType;
    const cd = useP ? ps.customDays : settings.customDays;
    const mp = useP ? ps.missPercent : settings.missPercent;
    const pp = useP ? ps.penaltyPercent : settings.penaltyPercent;

    let sd;
    if (pt === 'week') sd = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    else if (pt === 'month') sd = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    else if (pt === 'custom_days') sd = new Date(now.getTime() - cd * 24 * 60 * 60 * 1000);
    else sd = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const sds = sd.toISOString().split('T')[0];
    let total = 0;
    let attended = 0;
    const uniq = {};

    for (let i = 1; i < av.length; i++) {
      const rd = av[i][0];
      if (!rd) continue;

      const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
      if (ds < sds) continue;

      const en = av[i][1];
      const enick = String(av[i][3] || '').toLowerCase();
      const st = av[i][4];

      if (enick === nick.toLowerCase() && !uniq[en]) {
        uniq[en] = true;
        total++;
        if (st === 'attended') attended++;
      }
    }

    let should = false;
    let reason = '';

    if (pt === 'miss_percent') {
      if (total > 0) {
        const mr = Math.round(((total - attended) / total) * 100);
        if (mr >= mp) {
          should = true;
          reason = 'Пропусков: ' + mr + '% (порог: ' + mp + '%)';
        }
      }
    } else {
      if (total > 0) {
        const ar = Math.round((attended / total) * 100);
        const th = 100 - mp;
        if (ar < th) {
          should = true;
          reason = 'Посещаемость: ' + ar + '% (порог: ' + th + '%)';
        }
      } else {
        should = true;
        reason = 'Нет мероприятий за период';
      }
    }

    if (should && pp > 0) {
      const dv = ds.getDataRange().getValues();
      for (let i = 1; i < dv.length; i++) {
        if (String(dv[i][0] || '').toLowerCase() === nick.toLowerCase()) {
          const bal = Number(dv[i][1]) || 0;
          const pen = Math.round(bal * (pp / 100) * 100) / 100;
          ds.getRange(i + 1, 2).setValue(bal - pen);

          let hist = [];
          try { hist = dv[i][2] ? JSON.parse(dv[i][2]) : []; } catch(e) {}

          hist.push({
            type: 'penalty',
            amount: -pen,
            reason: 'Штраф: ' + reason,
            appliedBy: data.appliedBy,
            date: new Date().toISOString()
          });

          ds.getRange(i + 1, 3).setValue(JSON.stringify(hist));
          results.push({
            nickname: nick,
            penaltyAmount: pen,
            reason: reason,
            newBalance: bal - pen
          });
          break;
        }
      }
    }
  });

  const ps = getSheet('PenaltySettings', ['Key', 'Value']);
  const pv2 = ps.getDataRange().getValues();

  for (let i = 1; i < pv2.length; i++) {
    if (pv2[i][0] === 'lastApplied') {
      ps.getRange(i + 1, 2).setValue(JSON.stringify(new Date().toISOString()));
      break;
    }
  }

  return createResponse({
    success: true,
    message: 'Штрафы применены. Оштрафовано: ' + results.length,
    results: results
  });
}

