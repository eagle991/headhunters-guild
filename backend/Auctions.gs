// ============================================================
// 🔨 АУКЦИОНЫ
// ============================================================

function handleGetNextAuctionNumber() {
  const sheet = getSheet('AuctionCounter', ['LastNumber']);
  let lastNum = 0;

  if (sheet.getLastRow() >= 1 && sheet.getRange(1, 1).getValue()) {
    lastNum = Number(sheet.getRange(1, 1).getValue()) || 0;
  }

  return createResponse({ success: true, nextNumber: lastNum + 1 });
}

function handleCreateAuction(data) {
  const validNumber = (v, min, max) => (typeof v === 'number' || typeof v === 'string') && String(v).trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
  if (!validNumber(data.startPrice, 1, Number.MAX_SAFE_INTEGER) || !validNumber(data.durationHours, 1, 168)) return createResponse({success:false,message:'Некорректная цена или длительность'});
  if (!['standard','equipment','craft','skill'].includes(data.auctionType || 'standard')) return createResponse({success:false,message:'Некорректный тип аукциона'});
  if (data.allowedPlayers !== undefined && (!Array.isArray(data.allowedPlayers) || data.allowedPlayers.some(v => typeof v !== 'string' || !v.trim()))) return createResponse({success:false,message:'Некорректный список участников'});
  if (data.minAttendance !== undefined && !validNumber(data.minAttendance, 0, 100)) return createResponse({success:false,message:'Некорректная посещаемость'});

  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const uv = usersSheet.getDataRange().getValues();

  for (let i = 1; i < uv.length; i++) {
    if (String(uv[i][0] || '').toLowerCase() === String(data.createdBy).toLowerCase()) {
      if (uv[i][2] === GUEST_ROLE) {
        return createResponse({ success: false, message: '👁 Гости не могут создавать аукционы' });
      }
      break;
    }
  }

  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const us = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const ns = getSheet('AuctionCounter', ['LastNumber']);

  let lastNum = 0;
  if (ns.getLastRow() >= 1 && ns.getRange(1, 1).getValue()) {
    lastNum = Number(ns.getRange(1, 1).getValue()) || 0;
  }

  const auctionNumber = lastNum + 1;
  ns.getRange(1, 1).setValue(auctionNumber);

  const id = 'AUC_' + new Date().getTime();
  const startTime = new Date();
  const endTime = new Date(startTime.getTime() + data.durationHours * 60 * 60 * 1000);
  const auctionType = data.auctionType || 'standard';
  const craftItems = data.craftItems || [];
  const targetSkill = data.targetSkill || '';

  const itemName = auctionType === 'skill' ? targetSkill : data.itemName;
  const itemSection = auctionType === 'skill' ? 'Навык' : (auctionType === 'craft' ? 'Крафт-ресурс' : data.itemSection);
  const itemTier = auctionType === 'skill' ? 'Навык' : (data.itemTier || '');
  const itemColor = auctionType === 'skill' ? 'Фиолетовый' : (data.itemColor || 'Белый');

  as.appendRow([
    id, itemName, itemSection, itemTier, itemColor,
    data.itemEnhancement || 0, data.isPrime || false, data.isBoss || false,
    Number(data.startPrice), Number(data.startPrice), '',
    startTime, endTime, 'active', data.createdBy,
    JSON.stringify(data.allowedPlayers || []),
    Number(data.minAttendance) || 0, data.priorityOnly || false,
    new Date(), data.itemKey || itemName, auctionNumber, false, 0,
    auctionType, JSON.stringify(craftItems), targetSkill
  ]);

  const allowed = data.allowedPlayers || [];
  const uv2 = us.getDataRange().getValues();

  for (let i = 1; i < uv2.length; i++) {
    const nick = uv2[i][0];
    const role = uv2[i][2];

    if (String(nick || '').toLowerCase() !== String(data.createdBy).toLowerCase()) {
      if (allowed.length === 0 || allowed.includes(nick) || role === 'Админ' || role === 'Модератор') {
        createNotification(nick, 'new_auction', '🔨 Новый аукцион #' + auctionNumber + ': ' + itemName, id);
      }
    }
  }

  logAction('create_auction', data.createdBy, '#' + auctionNumber + ' ' + itemName);
  return createResponse({ success: true, message: 'Создан аукцион #' + auctionNumber, auctionId: id, auctionNumber: auctionNumber });
}

function handleGetActiveAuctions() {
  try { checkAuctionEndingOnRequest(); } catch(e) {}

  const sheet = getSheet('Auctions', AUCTIONS_HEADERS);
  const values = sheet.getDataRange().getValues();
  const auctions = [];
  const now = new Date();

  for (let i = 1; i < values.length; i++) {
    if (values[i][13] === 'active') {
      const endTime = new Date(values[i][12]);
      const isExpired = endTime <= now;

      auctions.push({
        id: values[i][0],
        itemName: values[i][1],
        itemSection: values[i][2],
        itemTier: values[i][3],
        itemColor: values[i][4],
        itemEnhancement: values[i][5],
        isPrime: values[i][6],
        isBoss: values[i][7],
        startPrice: Number(values[i][8]),
        currentBid: Number(values[i][9]),
        currentBidder: values[i][10],
        startTime: values[i][11] ? new Date(values[i][11]).toLocaleString('ru-RU') : '',
        endTime: endTime.toISOString(),
        endTimeDisplay: endTime.toLocaleString('ru-RU'),
        status: values[i][13],
        createdBy: values[i][14],
        allowedPlayers: values[i][15] ? JSON.parse(values[i][15]) : [],
        minAttendance: Number(values[i][16]) || 0,
        priorityOnly: values[i][17] || false,
        itemKey: values[i][19] || values[i][1],
        auctionNumber: Number(values[i][20]) || 0,
        itemGiven: values[i][21] === true || values[i][21] === 'true',
        extensionsCount: values[i][22] !== undefined ? Number(values[i][22]) || 0 : 0,
        auctionType: values[i][23] || 'standard',
        craftItems: values[i][24] ? JSON.parse(values[i][24]) : [],
        targetSkill: values[i][25] || '',
        isExpired: isExpired
      });
    }
  }

  auctions.sort(function(a, b) {
    if (a.isExpired !== b.isExpired) return a.isExpired ? 1 : -1;
    return new Date(a.endTime) - new Date(b.endTime);
  });

  return createResponse({ success: true, auctions: auctions });
}

function checkAuctionEndingOnRequest() {
  if (!isFeatureEnabled('auction5min')) return;

  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const nlc = getSheet('NotifLastCheck', ['AuctionId', 'Notified5min']);
  const values = as.getDataRange().getValues();
  const now = new Date();
  const fiveMinLater = new Date(now.getTime() + 5 * 60 * 1000);
  const lcv = nlc.getLastRow() > 1 ? nlc.getDataRange().getValues() : [];
  const notified = {};

  for (let i = 1; i < lcv.length; i++) {
    notified[lcv[i][0]] = lcv[i][1];
  }

  for (let i = 1; i < values.length; i++) {
    if (values[i][13] !== 'active') continue;

    const endTime = new Date(values[i][12]);
    const auctionId = values[i][0];

    if (endTime > now && endTime <= fiveMinLater) {
      if (notified[auctionId] === true || notified[auctionId] === 'true') continue;

      const bv = bs.getDataRange().getValues();
      const participants = {};

      for (let j = 1; j < bv.length; j++) {
        if (bv[j][1] === auctionId) participants[bv[j][2]] = true;
      }

      const itemName = values[i][1];
      const auctionNumber = Number(values[i][20]) || 0;

      Object.keys(participants).forEach(function(nick) {
        createNotification(nick, 'auction_ending', '⏰ Аукцион #' + auctionNumber + ' (' + itemName + ') скоро завершится!', auctionId);
      });

      let found = false;
      for (let j = 1; j < lcv.length; j++) {
        if (lcv[j][0] === auctionId) {
          nlc.getRange(j + 1, 2).setValue(true);
          found = true;
          break;
        }
      }

      if (!found) nlc.appendRow([auctionId, true]);
    }
  }
}

function handleGetAuctionDetails(data) {
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = as.getDataRange().getValues();
  let auction = null;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.auctionId) {
      auction = {
        id: values[i][0],
        itemName: values[i][1],
        itemSection: values[i][2],
        itemTier: values[i][3],
        itemColor: values[i][4],
        itemEnhancement: values[i][5],
        isPrime: values[i][6],
        isBoss: values[i][7],
        startPrice: Number(values[i][8]),
        currentBid: Number(values[i][9]),
        currentBidder: values[i][10],
        startTime: values[i][11] ? new Date(values[i][11]).toLocaleString('ru-RU') : '',
        endTime: values[i][12] ? new Date(values[i][12]).toISOString() : '',
        endTimeDisplay: values[i][12] ? new Date(values[i][12]).toLocaleString('ru-RU') : '',
        status: values[i][13],
        createdBy: values[i][14],
        allowedPlayers: values[i][15] ? JSON.parse(values[i][15]) : [],
        minAttendance: Number(values[i][16]) || 0,
        priorityOnly: values[i][17] || false,
        itemKey: values[i][19] || values[i][1],
        auctionNumber: Number(values[i][20]) || 0,
        itemGiven: values[i][21] === true || values[i][21] === 'true',
        extensionsCount: values[i][22] !== undefined ? Number(values[i][22]) || 0 : 0,
        auctionType: values[i][23] || 'standard',
        craftItems: values[i][24] ? JSON.parse(values[i][24]) : [],
        targetSkill: values[i][25] || ''
      };
      break;
    }
  }

  if (!auction) return createResponse({ success: false, message: 'Не найден' });

  const bv = bs.getDataRange().getValues();
  const allBids = [];
  const bidders = {};

  for (let i = 1; i < bv.length; i++) {
    if (bv[i][1] === data.auctionId) {
      allBids.push({
        bidder: bv[i][2],
        amount: Number(bv[i][3]),
        date: bv[i][4] ? new Date(bv[i][4]).toLocaleString('ru-RU') : '',
        timestamp: bv[i][4] ? new Date(bv[i][4]).getTime() : 0,
        status: bv[i][5] || 'active'
      });
      bidders[String(bv[i][2]).toLowerCase()] = true;
    }
  }

  allBids.sort(function(a, b) { return b.timestamp - a.timestamp; });
  auction.allBids = allBids;

  const dv = ds.getDataRange().getValues();
  const biddersDkp = {};

  Object.keys(bidders).forEach(function(nl) {
    for (let i = 1; i < dv.length; i++) {
      if (String(dv[i][0] || '').toLowerCase() === nl) {
        const total = Number(dv[i][1]) || 0;
        const frozen = getPlayerFrozenDkp(dv[i][0], bs);
        biddersDkp[nl] = {
          nickname: dv[i][0],
          total: total,
          frozen: frozen,
          available: total - frozen
        };
        break;
      }
    }
  });

  auction.biddersDkp = biddersDkp;

  if (data.bidder) {
    const total = getPlayerTotalDkp(data.bidder, ds);
    const frozen = getPlayerFrozenDkp(data.bidder, bs);
    auction.playerBalance = { total: total, frozen: frozen, available: total - frozen };

    const lastBidTime = getPlayerLastBidTime(data.bidder, data.auctionId);
    auction.lastBidTime = lastBidTime;
    auction.nextBidAvailableAt = lastBidTime ? lastBidTime + 5 * 60 * 1000 : 0;

    const endTime = new Date(auction.endTime).getTime();
    const now = Date.now();
    const timeToEnd = endTime - now;
    auction.isLastBidWarning = (timeToEnd > 0 && timeToEnd < 5 * 60 * 1000);
    auction.secondsToEnd = Math.max(0, Math.floor(timeToEnd / 1000));

    if (auction.auctionType === 'equipment' || auction.auctionType === 'craft' || auction.auctionType === 'skill') {
      try {
        const eligibilityResponse = handleCheckAuctionEligibility({ auctionId: data.auctionId, nickname: data.bidder });
        const eligibilityData = JSON.parse(eligibilityResponse.getContent());
        auction.eligibility = eligibilityData;
      } catch(e) {
        auction.eligibility = { success: true, eligible: true, priority: 0 };
      }
    }
  }

  return createResponse({ success: true, auction: auction });
}

