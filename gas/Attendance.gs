// ============================================================
// 📅 ПОСЕЩАЕМОСТЬ
// ============================================================

function handleGetAttendance(data) {
  const sheet = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const values = sheet.getDataRange().getValues();
  const records = [];
  for (let i = 1; i < values.length; i++) {
    const rd = values[i][0];
    if (!rd) continue;
    const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
    if (data.startDate && ds < data.startDate) continue;
    if (data.endDate && ds > data.endDate) continue;
    if (data.nickname && String(values[i][3] || '').toLowerCase() !== data.nickname.toLowerCase()) continue;
    records.push({
      date: ds,
      eventName: values[i][1],
      eventDkp: Number(values[i][2]) || 0,
      nickname: values[i][3],
      status: values[i][4],
      dkpEarned: Number(values[i][5]) || 0,
      submissionId: values[i][6],
      eventId: values[i][7] || null
    });
  }
  return createResponse({ success: true, records: records });
}

function handleGetTodayActivity() {
  const sheet = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const today = new Date().toISOString().split('T')[0];
  const values = sheet.getDataRange().getValues();
  const events = {};
  for (let i = 1; i < values.length; i++) {
    const rd = values[i][0];
    if (!rd) continue;
    const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
    if (ds !== today) continue;
    const en = values[i][1];
    const eid = values[i][7] || null;
    if (!events[en]) events[en] = { name: en, eventId: eid, eventDkp: Number(values[i][2]) || 0, attended: [], missed: [] };
    if (values[i][4] === 'attended') events[en].attended.push({ nickname: values[i][3], dkpEarned: Number(values[i][5]) || 0 });
    else events[en].missed.push(values[i][3]);
  }
  return createResponse({ success: true, events: Object.values(events), date: today });
}

function handleGetWeeklyActivity() {
  const sheet = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const today = new Date();
  const ws = new Date(today);
  ws.setDate(today.getDate() - today.getDay() + 1);
  const we = new Date(ws);
  we.setDate(ws.getDate() + 6);
  const sd = ws.toISOString().split('T')[0];
  const ed = we.toISOString().split('T')[0];
  const values = sheet.getDataRange().getValues();
  const days = {};
  for (let i = 1; i < values.length; i++) {
    const rd = values[i][0];
    if (!rd) continue;
    const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
    if (ds < sd || ds > ed) continue;
    if (!days[ds]) days[ds] = { date: ds, events: {} };
    const en = values[i][1];
    const eid = values[i][7] || null;
    if (!days[ds].events[en]) days[ds].events[en] = { name: en, eventId: eid, eventDkp: Number(values[i][2]) || 0, attended: [], missed: [] };
    if (values[i][4] === 'attended') days[ds].events[en].attended.push({ nickname: values[i][3], dkpEarned: Number(values[i][5]) || 0 });
    else days[ds].events[en].missed.push(values[i][3]);
  }
  return createResponse({
    success: true,
    days: Object.values(days).sort((a, b) => a.date.localeCompare(b.date)),
    startDate: sd,
    endDate: ed
  });
}

function handleGetEventStats() {
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const es = getSheet('Events', ['ID', 'Название', 'DKP', 'Создан', 'Дата']);
  const values = as.getDataRange().getValues();
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
  const ws = weekAgo.toISOString().split('T')[0];
  const ms = monthAgo.toISOString().split('T')[0];
  const stats = {};
  const icons = {};
  const is = getSheet('EventIcons', ['EventId', 'IconData', 'Date']);
  const iv = is.getLastRow() > 1 ? is.getDataRange().getValues() : [];
  for (let i = 1; i < iv.length; i++) icons[iv[i][0]] = iv[i][1];
  const ev = es.getLastRow() > 1 ? es.getDataRange().getValues() : [];
  const nameToId = {};
  for (let i = 1; i < ev.length; i++) nameToId[ev[i][1]] = ev[i][0];
  for (let i = 1; i < values.length; i++) {
    const rd = values[i][0];
    if (!rd) continue;
    const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
    const en = values[i][1];
    const st = values[i][4];
    if (!stats[en]) stats[en] = { name: en, total: 0, week: 0, month: 0, attended: 0, missed: 0, eventId: nameToId[en] || null };
    stats[en].total++;
    if (ds >= ws) stats[en].week++;
    if (ds >= ms) stats[en].month++;
    if (st === 'attended') stats[en].attended++;
    else if (st === 'missed') stats[en].missed++;
  }
  const result = Object.values(stats).map(s => Object.assign({}, s, { iconData: s.eventId ? icons[s.eventId] : null }));
    result.sort((a, b) => b.month - a.month);
  return createResponse({ success: true, stats: result });
}

function handleGetTopAbsentees() {
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const pv = pd.getDataRange().getValues();
  const approved = [];
  for (let i = 1; i < pv.length; i++) {
    if (pv[i][0] && pv[i][9] === 'approved') {
      approved.push({ nickname: pv[i][0], bm: pv[i][1], level: pv[i][2], profession: pv[i][8] });
    }
  }
  const values = as.getDataRange().getValues();
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const ms = monthAgo.toISOString().split('T')[0];
  const stats = {};
  approved.forEach(p => stats[p.nickname.toLowerCase()] = { nickname: p.nickname, bm: p.bm, level: p.level, profession: p.profession, attended: 0, missed: 0, total: 0 });
  for (let i = 1; i < values.length; i++) {
    const rd = values[i][0];
    if (!rd) continue;
    const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
    if (ds < ms) continue;
    const nick = String(values[i][3] || '').toLowerCase();
    const st = values[i][4];
    if (stats[nick]) {
      stats[nick].total++;
      if (st === 'attended') stats[nick].attended++;
      else if (st === 'missed') stats[nick].missed++;
    }
  }
  const result = Object.values(stats).map(p => Object.assign({}, p, { attendanceRate: p.total > 0 ? Math.round((p.attended / p.total) * 100) : 0 }));
  result.sort((a, b) => a.attendanceRate - b.attendanceRate);
  return createResponse({ success: true, players: result.slice(0, 10) });
}

