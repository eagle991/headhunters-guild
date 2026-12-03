function handleGetPlayerDKP(data) {
  const sheet = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      let h = [];
      try { h = values[i][2] ? JSON.parse(values[i][2]) : []; } catch(e) {}
      return createResponse({
        success: true,
        data: { balance: Number(values[i][1]) || 0, history: h }
      });
    }
  }
  return createResponse({ success: true, data: { balance: 0, history: [] } });
}

function handleGetAllDKP() {
  const sheet = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = sheet.getDataRange().getValues();
  const players = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][0]) {
      players.push({ nickname: values[i][0], balance: Number(values[i][1]) || 0 });
    }
  }
  players.sort((a, b) => b.balance - a.balance);
  return createResponse({ success: true, players: players });
}

function handleAdjustDKP(data) {
  if ((typeof data.amount !== 'number' && typeof data.amount !== 'string') || String(data.amount).trim() === '' || !Number.isFinite(Number(data.amount))) return createResponse({success:false,message:'Некорректная сумма DKP'});
  const sheet = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = sheet.getDataRange().getValues();
  let found = false;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      const bal = Number(values[i][1]) || 0;
      if (!Number.isFinite(bal + Number(data.amount))) return createResponse({success:false,message:"Invalid balance"});
      let hist = [];
      try { hist = values[i][2] ? JSON.parse(values[i][2]) : []; } catch(e) { return createResponse({success:false,message:'Invalid DKP history'}); }
      if (!Array.isArray(hist)) return createResponse({success:false,message:'Invalid DKP history'});
      hist.push({
        type: Number(data.amount) > 0 ? 'manual_add' : 'manual_sub',
        amount: Number(data.amount),
        reason: data.reason || 'Ручная',
        adjustedBy: data.adjustedBy || '',
        date: new Date().toISOString()
      });
      sheet.getRange(i + 1, 2, 1, 2).setValues([[bal + Number(data.amount), JSON.stringify(hist)]]);
      found = true;
      break;
    }
  }
  if (!found) {
    const nh = [{
      type: Number(data.amount) > 0 ? 'manual_add' : 'manual_sub',
      amount: Number(data.amount),
      reason: data.reason || 'Ручная',
      adjustedBy: data.adjustedBy || '',
      date: new Date().toISOString()
    }];
    sheet.appendRow([data.nickname, Number(data.amount), JSON.stringify(nh)]);
  }
  return createResponse({
    success: true,
    message: (Number(data.amount) > 0 ? 'Начислено' : 'Списано') + ' ' + Math.abs(Number(data.amount)) + ' DKP игроку ' + data.nickname
  });
}

function handleDeleteDkpHistoryEntry(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }
  const sheet = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      let hist = [];
      try { hist = values[i][2] ? JSON.parse(values[i][2]) : []; } catch(e) {}
      const orig = hist.length;
      hist = hist.filter(function(h) {
        return !(new Date(h.date).getTime() === new Date(data.entryDate).getTime() &&
          h.type === data.entryType &&
          Math.abs(Number(h.amount) - Number(data.entryAmount)) < 0.01);
      });
      if (hist.length === orig) return createResponse({ success: false, message: 'Запись не найдена' });
      sheet.getRange(i + 1, 3).setValue(JSON.stringify(hist));
      return createResponse({ success: true, message: 'Запись удалена' });
    }
  }
  return createResponse({ success: false, message: 'Игрок не найден' });
}

function handleEditDkpHistoryEntry(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }
  const sheet = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      let hist = [];
      try { hist = values[i][2] ? JSON.parse(values[i][2]) : []; } catch(e) {}
      let found = false;
      for (let j = 0; j < hist.length; j++) {
        if (new Date(hist[j].date).getTime() === new Date(data.entryDate).getTime() &&
            hist[j].type === data.entryType &&
            Math.abs(Number(hist[j].amount) - Number(data.entryAmount)) < 0.01) {
          if (data.newReason !== undefined) hist[j].reason = data.newReason;
          found = true;
          break;
        }
      }
      if (!found) return createResponse({ success: false, message: 'Запись не найдена' });
      sheet.getRange(i + 1, 3).setValue(JSON.stringify(hist));
      return createResponse({ success: true, message: 'Запись обновлена' });
    }
  }
  return createResponse({ success: false, message: 'Игрок не найден' });
}

function handleGetDkpHistoryDetails(data) {
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const values = ds.getDataRange().getValues();
  let target = null;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      let hist = [];
      try { hist = values[i][2] ? JSON.parse(values[i][2]) : []; } catch(e) {}
      for (let j = 0; j < hist.length; j++) {
        if (new Date(hist[j].date).getTime() === new Date(data.entryDate).getTime() && hist[j].type === data.entryType) {
          target = hist[j];
          break;
        }
      }
      break;
    }
  }
  if (!target) return createResponse({ success: false, message: 'Запись не найдена' });
  const participants = { attended: [], missed: [] };
  if (target.type === 'earn' && target.eventId) {
    const av = as.getDataRange().getValues();
    for (let i = 1; i < av.length; i++) {
      if (av[i][7] === target.eventId || av[i][6] === target.submissionId) {
        if (av[i][4] === 'attended') participants.attended.push({ nickname: av[i][3], dkpEarned: Number(av[i][5]) || 0 });
        else if (av[i][4] === 'missed') participants.missed.push(av[i][3]);
      }
    }
  }
  return createResponse({ success: true, entry: target, participants: participants });
}

function handleGetAllPlayersForValidation() {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  const nicks = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][0]) nicks.push(String(values[i][0]));
  }
  return createResponse({ success: true, nicks: nicks });
}

function handleGetPlayerDkpInfo(data) {
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const total = getPlayerTotalDkp(data.nickname, ds);
  const frozen = getPlayerFrozenDkp(data.nickname, bs);
  const bv = bs.getDataRange().getValues();
  const av = as.getDataRange().getValues();
  const activeBids = [];
  for (let i = 1; i < bv.length; i++) {
    if (String(bv[i][2] || '').toLowerCase() === String(data.nickname).toLowerCase() && bv[i][5] === 'active') {
      const aid = bv[i][1];
      for (let j = 1; j < av.length; j++) {
        if (av[j][0] === aid && av[j][13] === 'active') {
          activeBids.push({
            auctionId: aid,
            itemName: av[j][1],
            itemSection: av[j][2],
            bidAmount: Number(bv[i][3]),
            endTime: av[j][12] ? new Date(av[j][12]).toLocaleString('ru-RU') : '',
            isLeader: String(av[j][10] || '').toLowerCase() === String(data.nickname).toLowerCase()
          });
          break;
        }
      }
    }
  }
  return createResponse({
    success: true,
    data: { total: total, frozen: frozen, available: total - frozen, activeBids: activeBids }
  });
}
