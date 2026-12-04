// ============================================================
// 💰 DKP
// ============================================================

// Validate event snapshot and participant identities before creating a submission.
function validatedDkpNicks(nicks, allowed) {
  if (!Array.isArray(nicks) || !nicks.length) return null;
  const canonical = new Map(allowed.filter(n => typeof n === 'string' && n.trim()).map(n => [n.trim().toLowerCase(), n]));
  const seen = new Set(), result = [];
  for (const nick of nicks) {
    if (typeof nick !== 'string') return null;
    const key = nick.trim().toLowerCase();
    if (!canonical.has(key) || seen.has(key)) return null;
    seen.add(key); result.push(canonical.get(key));
  }
  return result;
}
function dkpEventSnapshot(eventId, guildId) {
  if (typeof eventId !== 'string' || !eventId) return null;
  const guild = guildId !== undefined;
  const rows = (guild ? getSheet('GuildEvents', ['ID', 'GuildID', 'Name', 'DKP', 'Description', 'CreatedBy', 'CreatedAt']) : getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата'])).getDataRange().getValues().slice(1);
  const matches = rows.filter(r => r[0] === eventId && (!guild || r[1] === guildId));
  if (matches.length !== 1) return null;
  const name = matches[0][guild ? 2 : 1], raw = matches[0][guild ? 3 : 2];
  if (typeof name !== 'string' || !name.trim() || (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) || !Number.isFinite(Number(raw))) return null;
  return {name: name, dkp: Number(raw)};
}

function handleSubmitDKP(data) {
  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const uv = usersSheet.getDataRange().getValues();
  for (let i = 1; i < uv.length; i++) {
    if (String(uv[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      if (uv[i][2] === GUEST_ROLE) {
        return createResponse({ success: false, message: '👁 Гости не могут загружать скриншоты DKP' });
      }
      break;
    }
  }
  const event = dkpEventSnapshot(data.eventId);
  const nicks = validatedDkpNicks(data.recognizedNicks, uv.slice(1).map(r => r[0]));
  if (!event || !nicks) return createResponse({success:false, message:'Некорректное мероприятие или список участников'});
  const sheet = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const id = 'DKP_' + new Date().getTime();
  sheet.appendRow([
    id, data.nickname, data.eventId, event.name,
    event.dkp,
    JSON.stringify(data.screenshotIds || []),
    JSON.stringify(nicks),
    'pending', new Date()
  ]);
  try {
    const usersSheet2 = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
    const users = usersSheet2.getDataRange().getValues();
    for (let i = 1; i < users.length; i++) {
      if (users[i][2] === 'Админ' || users[i][2] === 'Модератор') {
        createNotification(users[i][0], 'admin_dkp_pending', '💰 Новая заявка DKP от ' + data.nickname + ' на "' + event.name + '"', 'dkp_' + id);
      }
    }
  } catch(e) {}
  return createResponse({ success: true, message: 'Отправлено' });
}

function handleGetPendingDKP() {
  const ss = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const sc = getSheet('Screenshots', ['ID', 'Имя файла', 'Данные (base64)', 'Дата', 'SubmissionID']);
  const values = ss.getDataRange().getValues();
  const pending = [];
  const scMap = {};
  const scv = sc.getDataRange().getValues();
  for (let i = 1; i < scv.length; i++) scMap[scv[i][0]] = scv[i][2];
  for (let i = 1; i < values.length; i++) {
    if (values[i][7] === 'pending') {
      let sids = [], nicks = [];
      try { sids = values[i][5] ? JSON.parse(values[i][5]) : []; } catch(e) {}
      try { nicks = values[i][6] ? JSON.parse(values[i][6]) : []; } catch(e) {}
      pending.push({
        id: values[i][0],
        submitter: values[i][1],
        eventId: values[i][2],
        eventName: values[i][3],
        eventDkp: values[i][4],
        screenshots: sids.map(function(id) { return scMap[id] || ''; }).filter(function(u) { return u; }),
        screenshotIds: sids,
        nicks: nicks,
        date: values[i][8] ? new Date(values[i][8]).toLocaleString('ru-RU') : ''
      });
    }
  }
  return createResponse({ success: true, submissions: pending });
}

function handleGetDkpSubmission(data) {
  const ss = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const sc = getSheet('Screenshots', ['ID', 'Имя файла', 'Данные (base64)', 'Дата', 'SubmissionID']);
  const values = ss.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.submissionId) {
      let sids = [], nicks = [];
      try { sids = values[i][5] ? JSON.parse(values[i][5]) : []; } catch(e) {}
      try { nicks = values[i][6] ? JSON.parse(values[i][6]) : []; } catch(e) {}
      const scMap = {};
      const scv = sc.getDataRange().getValues();
      for (let j = 1; j < scv.length; j++) scMap[scv[j][0]] = scv[j][2];
      return createResponse({
        success: true,
        submission: {
          id: values[i][0],
          submitter: values[i][1],
          eventId: values[i][2],
          eventName: values[i][3],
          eventDkp: values[i][4],
          screenshots: sids.map(function(id) { return scMap[id] || ''; }).filter(function(u) { return u; }),
          screenshotIds: sids,
          nicks: nicks,
          status: values[i][7],
          date: values[i][8] ? new Date(values[i][8]).toLocaleString('ru-RU') : ''
        }
      });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function validateStoredDkpSubmission(row, guild, allowed) {
  const offset = guild ? 1 : 0;
  const raw = row[4 + offset];
  if ((typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) || !Number.isFinite(Number(raw))) return null;
  if (typeof row[3 + offset] !== 'string' || !row[3 + offset].trim()) return null;
  let nicks;
  try { nicks = JSON.parse(row[6 + offset]); } catch(e) { return null; }
  return validatedDkpNicks(nicks, allowed);
}

function handleUpdateDkpSubmission(data) {
  const sheet = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.submissionId) {
      if (values[i][7] !== 'pending') return createResponse({success:false, message:'Заявка уже обработана'});
      const allowed = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']).getDataRange().getValues().slice(1).map(r => r[0]);
      const nicks = validatedDkpNicks(data.nicks, allowed);
      if (!nicks) return createResponse({success:false, message:'Некорректный список участников'});
      sheet.getRange(i + 1, 7).setValue(JSON.stringify(nicks));
      return createResponse({ success: true, message: 'Обновлена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function handleDeleteDkpSubmission(data) {
  const sheet = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.submissionId) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function handleApproveDKP(data) {
  const ss = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const values = ss.getDataRange().getValues();
  let submission = null, rowIndex = -1, submissionDate = null;
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.submissionId) {
      submission = values[i];
      rowIndex = i + 1;
      submissionDate = values[i][8] ? new Date(values[i][8]) : new Date();
      break;
    }
  }
  if (!submission) return createResponse({ success: false, message: 'Не найдена' });
  if (submission[7] !== 'pending') return createResponse({ success: false, message: 'Заявка уже обработана' });
  const allowed = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']).getDataRange().getValues().slice(1).map(r => r[0]);
  const nicks = validateStoredDkpSubmission(submission, false, allowed);
  if (!nicks) return createResponse({success:false, message:'Некорректные данные заявки'});
  const baseDkp = Number(submission[4]) || 0;
  const eventName = submission[3];
  const eventId = submission[2];
  const pdv = pd.getDataRange().getValues();
  const bmMap = {};
  const allApproved = [];
  for (let i = 1; i < pdv.length; i++) {
    if (pdv[i][0] && pdv[i][9] === 'approved') {
      bmMap[String(pdv[i][0]).toLowerCase()] = Number(pdv[i][1]) || 0;
      allApproved.push(String(pdv[i][0]));
    }
  }
  const dv = ds.getDataRange().getValues();
  const results = [];
  const attended = {};
  const dateStr = submissionDate.toISOString().split('T')[0];
  const eventCoef = getEventCoefficientSettingsData();
  const pcs = getSheet('PlayerEventCoefficientSettings', ['Nickname', 'Enabled', 'Mode', 'Value']);
  const pcv = pcs.getLastRow() > 1 ? pcs.getDataRange().getValues() : [];
  const pcm = {};
  for (let i = 1; i < pcv.length; i++) {
    pcm[String(pcv[i][0]).toLowerCase()] = {
      enabled: pcv[i][1] === true || pcv[i][1] === 'true',
      mode: pcv[i][2] || 'disabled',
      value: Number(pcv[i][3]) || 1
    };
  }
  nicks.forEach(function(nick) {
    const clean = String(nick).trim();
    if (!clean) return;
    attended[clean.toLowerCase()] = true;
    const bm = bmMap[clean.toLowerCase()] || 0;
    const bmCoef = bm > 0 ? bm / 100000 : 1;
    let evCoef = 1, useEv = false;
    const pc = pcm[clean.toLowerCase()];
    if (pc && pc.enabled && pc.mode === 'fixed') {
      evCoef = pc.value;
      useEv = true;
    } else if (eventCoef.enabled && eventCoef.mode !== 'disabled') {
      if (eventCoef.mode === 'all') { evCoef = eventCoef.value; useEv = true; }
      else if (eventCoef.mode === 'selective' && (eventCoef.selectiveList || []).some(function(n) { return String(n).toLowerCase() === clean.toLowerCase(); })) {
        evCoef = eventCoef.value;
        useEv = true;
      }
    }
    const finalDkp = Math.round(baseDkp * bmCoef * evCoef * 100) / 100;
    let found = false;
    for (let i = 1; i < dv.length; i++) {
      if (String(dv[i][0] || '').toLowerCase() === clean.toLowerCase()) {
        ds.getRange(i + 1, 2).setValue(Number(dv[i][1]) + finalDkp);
        let hist = [];
        try { hist = dv[i][2] ? JSON.parse(dv[i][2]) : []; } catch(e) {}
        hist.push({
          type: 'earn',
          amount: finalDkp,
          baseAmount: baseDkp,
          coefficient: Math.round(bmCoef * 100) / 100,
          eventCoefficient: Math.round(evCoef * 100) / 100,
          useEventCoef: useEv,
          playerBm: bm,
          event: eventName,
          eventId: eventId,
          submissionId: data.submissionId,
          date: new Date().toISOString()
        });
        ds.getRange(i + 1, 3).setValue(JSON.stringify(hist));
        found = true;
        results.push({ nick: clean, bm: bm, coefficient: bmCoef, eventCoefficient: evCoef, useEventCoef: useEv, finalDkp: finalDkp });
        break;
      }
    }
    if (!found) {
      const nh = [{
        type: 'earn',
        amount: finalDkp,
        baseAmount: baseDkp,
        coefficient: Math.round(bmCoef * 100) / 100,
        eventCoefficient: Math.round(evCoef * 100) / 100,
        useEventCoef: useEv,
        playerBm: bm,
        event: eventName,
        eventId: eventId,
        submissionId: data.submissionId,
        date: new Date().toISOString()
      }];
      ds.appendRow([clean, finalDkp, JSON.stringify(nh)]);
      dv.push([clean, finalDkp, JSON.stringify(nh)]);
      results.push({ nick: clean, bm: bm, coefficient: bmCoef, eventCoefficient: evCoef, useEventCoef: useEv, finalDkp: finalDkp });
    }
    as.appendRow([dateStr, eventName, baseDkp, clean, 'attended', finalDkp, data.submissionId, eventId]);
    try { handleAddXP({ nickname: clean, amount: 50, reason: 'Участие в мероприятии' }); } catch(e) {}
  });
  allApproved.forEach(function(p) {
    if (!attended[p.toLowerCase()]) {
      as.appendRow([dateStr, eventName, baseDkp, p, 'missed', 0, data.submissionId, eventId]);
    }
  });
  ss.getRange(rowIndex, 8).setValue('approved');
  return createResponse({ success: true, message: 'Начислено DKP.', results: results });
}

function handleRejectDKP(data) {
  const sheet = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.submissionId) {
      if (values[i][7] !== 'pending') return createResponse({ success: false, message: 'Заявка уже обработана' });
      sheet.getRange(i + 1, 8).setValue('rejected');
      return createResponse({ success: true, message: 'Отклонена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

function handleApproveMultipleDKP(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }
  const ids = data.submissionIds || [];
  if (ids.length === 0) return createResponse({ success: false, message: 'Нет выбранных заявок' });
  const results = [];
  const errors = [];
  for (let i = 0; i < ids.length; i++) {
    try {
      const approveResult = JSON.parse(handleApproveDKP({ submissionId: ids[i] }).getContent());
      if (approveResult.success) results.push(ids[i]);
      else errors.push(ids[i] + ': ' + approveResult.message);
    } catch (e) {
      errors.push(ids[i] + ': ' + e.message);
    }
  }
  return createResponse({
    success: true,
    message: '✅ Одобрено: ' + results.length + ', Ошибок: ' + errors.length,
    results: results,
    errors: errors
  });
}

function handleRejectMultipleDKP(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }
  const ids = data.submissionIds || [];
  if (ids.length === 0) return createResponse({ success: false, message: 'Нет выбранных заявок' });
  const ss = getSheet('DKPSubmissions', ['ID', 'Отправитель', 'ID Мероприятия', 'Мероприятие', 'Очки за мероприятие', 'Скриншоты', 'Ники игроков', 'Статус', 'Дата']);
  const values = ss.getDataRange().getValues();
  let count = 0;
  for (let i = 0; i < ids.length; i++) {
    for (let j = 1; j < values.length; j++) {
      if (values[j][0] === ids[i] && values[j][7] === 'pending') {
        ss.getRange(j + 1, 8).setValue('rejected');
        count++;
        break;
      }
    }
  }
  return createResponse({ success: true, message: '✅ Отклонено заявок: ' + count });
}

