// ============================================================
// 📊 АНАЛИТИКА АДМИНА
// ============================================================

function handleGetAdminDashboard() {
  const users = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status', 'LastLogin']);
  const uv = users.getDataRange().getValues();
  const today = new Date().toISOString().split('T')[0];
  let activeToday = 0;

  for (let i = 1; i < uv.length; i++) {
    // Используем колонку LastLogin (индекс 6)
    if (uv[i][6]) {
      const loginDate = new Date(uv[i][6]).toISOString().split('T')[0];
      if (loginDate === today) activeToday++;
    }
  }

  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const dv = ds.getDataRange().getValues();
  let totalDKPDistributed = 0;
  let totalDKPSpent = 0;
  let totalDKPBalance = 0;

  for (let i = 1; i < dv.length; i++) {
    totalDKPBalance += Number(dv[i][1]) || 0;
    let hist = [];
    try { hist = dv[i][2] ? JSON.parse(dv[i][2]) : []; } catch(e) {}

    for (let j = 0; j < hist.length; j++) {
      const h = hist[j];
      if (h.amount > 0) totalDKPDistributed += h.amount;
      else totalDKPSpent += Math.abs(h.amount);
    }
  }

  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const av = as.getDataRange().getValues();
  let completedAuctions = 0;
  let totalAuctions = 0;

  for (let i = 1; i < av.length; i++) {
    totalAuctions++;
    if (av[i][13] === 'completed') completedAuctions++;
  }

  const guilds = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const gv = guilds.getDataRange().getValues();
  let totalGuilds = 0;

  for (let i = 1; i < gv.length; i++) {
    if (gv[i][0]) totalGuilds++;
  }

  let bannedPlayers = 0;
  for (let i = 1; i < uv.length; i++) {
    if (uv[i][5] === 'banned') bannedPlayers++;
  }

  const ahs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const hv = ahs.getDataRange().getValues();
  const itemCounts = {};

  for (let i = 1; i < hv.length; i++) {
    const name = hv[i][3];
    if (!itemCounts[name]) itemCounts[name] = 0;
    itemCounts[name]++;
  }

  const popularItems = Object.keys(itemCounts).map(function(name) {
    return { name: name, count: itemCounts[name] };
  }).sort(function(a, b) { return b.count - a.count; }).slice(0, 10);

  return createResponse({
    success: true,
    dashboard: {
      totalPlayers: uv.length - 1,
      activeToday: activeToday,
      totalDKPDistributed: totalDKPDistributed,
      totalDKPSpent: totalDKPSpent,
      totalDKPBalance: totalDKPBalance,
      completedAuctions: completedAuctions,
      totalAuctions: totalAuctions,
      totalGuilds: totalGuilds,
      bannedPlayers: bannedPlayers,
      popularItems: popularItems
    }
  });
}

function handleGetPlayerAuctionStats(data) {
  const ws = getSheet('AuctionWins', ['ID', 'AuctionId', 'ItemKey', 'Winner', 'WinDate', 'WinAmount']);
  const items = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const wv = ws.getDataRange().getValues();
  const iv = items.getDataRange().getValues();
  let wins = 0;
  let losses = 0;
  let totalSpent = 0;
  const itemsWon = [];

  for (let i = 1; i < wv.length; i++) {
    if (String(wv[i][3] || '').toLowerCase() === String(data.playerName).toLowerCase()) {
      wins++;
      totalSpent += Number(wv[i][5]) || 0;

      const itemName = wv[i][2];
      let tier = '';
      let color = 'Белый';

      for (let j = 1; j < iv.length; j++) {
        if (String(iv[j][0]).trim() === String(itemName).trim()) {
          tier = iv[j][5] || '';
          color = iv[j][6] || 'Белый';
          break;
        }
      }

      itemsWon.push({
        itemName: itemName,
        bid: Number(wv[i][5]) || 0,
        date: wv[i][4] ? new Date(wv[i][4]).toLocaleDateString('ru-RU') : '',
        tier: tier,
        color: color
      });
    }
  }

  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const bv = bs.getDataRange().getValues();

  for (let i = 1; i < bv.length; i++) {
    if (String(bv[i][2] || '').toLowerCase() === String(data.playerName).toLowerCase() && bv[i][5] === 'outbid') {
      losses++;
    }
  }

  return createResponse({
    success: true,
    stats: {
      wins: wins,
      losses: losses,
      totalSpent: totalSpent,
      itemsWon: itemsWon.slice(0, 10)
    }
  });
}

function handleGetPlayerAttendanceStats(data) {
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const av = as.getDataRange().getValues();
  const months = data.months || 3;
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);
  const startStr = startDate.toISOString().split('T')[0];
  let attended = 0;
  let missed = 0;

  for (let i = 1; i < av.length; i++) {
    if (String(av[i][3] || '').toLowerCase() !== String(data.playerName).toLowerCase()) continue;

    const rd = av[i][0];
    if (!rd) continue;

    const ds = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
    if (ds < startStr) continue;

    if (av[i][4] === 'attended') attended++;
    else if (av[i][4] === 'missed') missed++;
  }

  const total = attended + missed;
  const rate = total > 0 ? Math.round((attended / total) * 100) : 0;

  return createResponse({
    success: true,
    stats: {
      attended: attended,
      missed: missed,
      attendanceRate: rate
    }
  });
}

