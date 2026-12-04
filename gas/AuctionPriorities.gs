// ============================================================
// 🎯 ПРИОРИТЕТЫ АУКЦИОНОВ
// ============================================================

function handleGetPlayerTier(data) {
  const nickname = data.nickname;
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const pi = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
  const items = getSheet('Items', ['Название', 'Раздел', 'Прайм', 'Заточка', 'Босс', 'Тир', 'Цвет', 'Создан админом']);
  const pdValues = pd.getDataRange().getValues();
  let playerLevel = 0;

  for (let i = 1; i < pdValues.length; i++) {
    if (String(pdValues[i][0] || '').toLowerCase() === String(nickname).toLowerCase()) {
      playerLevel = Number(pdValues[i][2]) || 0;
      break;
    }
  }

  const piValues = pi.getDataRange().getValues();
  let playerEquipment = {};

  for (let i = 1; i < piValues.length; i++) {
    if (String(piValues[i][0] || '').toLowerCase() === String(nickname).toLowerCase() && piValues[i][2] === 'approved') {
      try { playerEquipment = JSON.parse(piValues[i][1]) || {}; } catch(e) {}
      break;
    }
  }

  const itemsValues = items.getDataRange().getValues();
  let totalTier = 0;
  let slotCount = 0;
  const sectionTiers = {};

  for (const section in playerEquipment) {
    const entry = playerEquipment[section];
    const itemId = catalogReferenceRow_(itemsValues,entry,section);

    if (itemId && itemId < itemsValues.length) {
      const item = itemsValues[itemId];
      const tier = parseTier(item[5]);
      totalTier += tier;
      slotCount++;
      sectionTiers[section] = tier;
    }
  }

  const avgTier = slotCount > 0 ? totalTier / slotCount : 0;
  const overallTier = playerLevel + avgTier * 10;

  return createResponse({
    success: true,
    tier: {
      level: playerLevel,
      avgEquipmentTier: avgTier,
      overallTier: overallTier,
      sectionTiers: sectionTiers
    }
  });
}

function handleCheckAuctionEligibility(data) {
  const auctionId = data.auctionId;
  const nickname = data.nickname;
  const auctions = getSheet('Auctions', AUCTIONS_HEADERS);
  const auctionValues = auctions.getDataRange().getValues();
  let auction = null;

  for (let i = 1; i < auctionValues.length; i++) {
    if (auctionValues[i][0] === auctionId) {
      auction = {
        id: auctionValues[i][0],
        itemName: auctionValues[i][1],
        itemSection: auctionValues[i][2],
        itemTier: auctionValues[i][3],
        auctionType: auctionValues[i][23] || 'standard',
        craftItems: auctionValues[i][24] ? JSON.parse(auctionValues[i][24]) : [],
        targetSkill: auctionValues[i][25] || ''
      };
      break;
    }
  }

  if (!auction) return createResponse({ success: false, message: 'Аукцион не найден' });

  const tierResponse = handleGetPlayerTier({ nickname: nickname });
  const tierData = JSON.parse(tierResponse.getContent()).tier;

  if (auction.auctionType === 'equipment') {
    const itemTier = parseTier(auction.itemTier);
    const itemSection = auction.itemSection;
    const playerSectionTier = tierData.sectionTiers[itemSection] || 0;

    if (playerSectionTier >= itemTier && itemTier > 0) {
      return createResponse({
        success: true,
        eligible: false,
        reason: 'У вас уже есть вещь т' + playerSectionTier + ' в разделе "' + itemSection + '"',
        priority: -999
      });
    }

    const priority = (itemTier - playerSectionTier) * 1000 - tierData.level;
    return createResponse({ success: true, eligible: true, priority: priority, playerTier: tierData });
  }

  if (auction.auctionType === 'craft') {
    const craftItems = auction.craftItems;
    const pi = getSheet('PlayerItems', ['Никнейм', 'Выборы', 'Статус', 'Дата']);
    const piValues = pi.getDataRange().getValues();
    let playerEquipment = {};

    for (let i = 1; i < piValues.length; i++) {
      if (String(piValues[i][0] || '').toLowerCase() === String(nickname).toLowerCase() && piValues[i][2] === 'approved') {
        try { playerEquipment = JSON.parse(piValues[i][1]) || {}; } catch(e) {}
        break;
      }
    }

    const playerItemIds = [];
    for (const sec in playerEquipment) {
      const entry = playerEquipment[sec];
      playerItemIds.push(catalogReferenceRow_(getSheet('Items').getDataRange().getValues(),entry,sec));
    }

    for (let i = 0; i < craftItems.length; i++) {
      if (playerItemIds.includes(craftItems[i])) {
        return createResponse({
          success: true,
          eligible: false,
          reason: 'У вас уже есть предмет для крафта',
          priority: -9999
        });
      }
    }

    const priority = -tierData.overallTier;
    return createResponse({ success: true, eligible: true, priority: priority, playerTier: tierData });
  }

  if (auction.auctionType === 'skill') {
    const targetSkill = auction.targetSkill;
    const settings = getAuctionSettingsData();
    const allowRepeat = settings.allowRepeatSkillPurchase || false;
    const playerHasSkill = checkIfPlayerHasSkill(nickname, targetSkill);
    const stats = getPlayerStats(nickname);

    if (playerHasSkill && !allowRepeat) {
      return createResponse({
        success: true,
        eligible: false,
        reason: 'У вас уже есть навык "' + targetSkill + '", повторная покупка запрещена',
        priority: -9999
      });
    }

    let priority = (stats.level * 100) + Math.floor(stats.bm / 100);
    if (!playerHasSkill) priority += 100000;

    return createResponse({
      success: true,
      eligible: true,
      priority: priority,
      playerStats: stats,
      hasSkill: playerHasSkill
    });
  }

  return createResponse({ success: true, eligible: true, priority: 0 });
}

function handleGetAuctionPriorityList(data) {
  const auctionId = data.auctionId;
  const users = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const userValues = users.getDataRange().getValues();
  const priorityList = [];

  for (let i = 1; i < userValues.length; i++) {
    const nickname = userValues[i][0];
    const role = userValues[i][2];
    const status = userValues[i][5];

    if (role === 'Гость' || status === 'banned') continue;

    try {
      const eligibilityResponse = handleCheckAuctionEligibility({ auctionId: auctionId, nickname: nickname });
      const eligibilityData = JSON.parse(eligibilityResponse.getContent());

      if (eligibilityData.success && eligibilityData.eligible) {
        priorityList.push({
          nickname: nickname,
          priority: eligibilityData.priority,
          playerTier: eligibilityData.playerTier || null,
          playerStats: eligibilityData.playerStats || null,
          hasSkill: eligibilityData.hasSkill || false
        });
      }
    } catch(e) {}
  }

  priorityList.sort(function(a, b) { return b.priority - a.priority; });
  return createResponse({ success: true, priorityList: priorityList.slice(0, 10) });
}

function handleGetAuctionRating(data) {
  if (!isFeatureEnabled('auctionRating')) return createResponse({ success: true, rating: [] });

  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const as = getSheet('Attendance', ['Дата', 'EventName', 'EventDkp', 'Nickname', 'Status', 'DkpEarned', 'SubmissionId', 'EventId']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const pv = pd.getDataRange().getValues();
  const av = as.getDataRange().getValues();
  const dv = ds.getDataRange().getValues();
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const ms = monthAgo.toISOString().split('T')[0];
  const rating = [];

  for (let i = 1; i < pv.length; i++) {
    if (pv[i][9] === 'approved') {
      const nick = pv[i][0];
      const bm = Number(pv[i][1]) || 0;
      let attended = 0;
      let total = 0;

      for (let j = 1; j < av.length; j++) {
        const rd = av[j][0];
        if (!rd) continue;

        const dstr = rd instanceof Date ? rd.toISOString().split('T')[0] : String(rd);
        if (dstr < ms) continue;

        if (String(av[j][3] || '').toLowerCase() === String(nick).toLowerCase()) {
          total++;
          if (av[j][4] === 'attended') attended++;
        }
      }

      const ar = total > 0 ? Math.round((attended / total) * 100) : 0;
      let balance = 0;

      for (let j = 1; j < dv.length; j++) {
        if (String(dv[j][0] || '').toLowerCase() === String(nick).toLowerCase()) {
          balance = Number(dv[j][1]) || 0;
          break;
        }
      }

      const bmScore = Math.min(100, bm / 1000);
      const dkpScore = Math.min(100, balance / 100);
      const totalScore = bmScore * 0.5 + ar * 0.3 + dkpScore * 0.2;

      rating.push({
        nickname: nick,
        bm: bm,
        attendanceRate: ar,
        balance: balance,
        totalScore: Math.round(totalScore)
      });
    }
  }

  rating.sort(function(a, b) { return b.totalScore - a.totalScore; });
  return createResponse({ success: true, rating: rating.slice(0, 20) });
}

