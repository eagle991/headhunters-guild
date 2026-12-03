function handleGetAuctionHistory(data) {
  const sheet = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const values = sheet.getDataRange().getValues();
  const history = [];

  for (let i = 1; i < values.length; i++) {
    history.push({
      id: values[i][0],
      auctionId: values[i][1],
      auctionNumber: Number(values[i][2]) || 0,
      itemName: values[i][3],
      itemSection: values[i][4],
      itemTier: values[i][5],
      itemColor: values[i][6],
      itemEnhancement: values[i][7],
      isPrime: values[i][8],
      isBoss: values[i][9],
      winner: values[i][10],
      winAmount: Number(values[i][11]) || 0,
      winDate: values[i][12] ? new Date(values[i][12]).toLocaleString('ru-RU') : '',
      itemGiven: values[i][13] === true || values[i][13] === 'true'
    });
  }

  history.sort(function(a, b) { return new Date(b.winDate) - new Date(a.winDate); });
  return createResponse({ success: true, history: data.limit ? history.slice(0, data.limit) : history });
}

function handleGetPlayerLootHistory(data) {
  const sheet = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const values = sheet.getDataRange().getValues();
  const loot = [];

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][10] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      loot.push({
        auctionNumber: Number(values[i][2]) || 0,
        itemName: values[i][3],
        itemSection: values[i][4],
        itemTier: values[i][5],
        itemColor: values[i][6],
        itemEnhancement: values[i][7],
        isPrime: values[i][8],
        isBoss: values[i][9],
        winAmount: Number(values[i][11]) || 0,
        winDate: values[i][12] ? new Date(values[i][12]).toLocaleString('ru-RU') : '',
        itemGiven: values[i][13] === true || values[i][13] === 'true'
      });
    }
  }

  loot.sort(function(a, b) { return new Date(b.winDate) - new Date(a.winDate); });
  return createResponse({ success: true, loot: loot });
}

function handleGetAuctionWins(data) {
  const sheet = getSheet('AuctionWins', ['ID', 'AuctionId', 'ItemKey', 'Winner', 'WinDate', 'WinAmount']);
  const values = sheet.getDataRange().getValues();
  const wins = [];

  for (let i = 1; i < values.length; i++) {
    if (!data.nickname || String(values[i][3] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      wins.push({
        id: values[i][0],
        auctionId: values[i][1],
        itemKey: values[i][2],
        winner: values[i][3],
        winDate: values[i][4] ? new Date(values[i][4]).toLocaleString('ru-RU') : '',
        winAmount: Number(values[i][5]) || 0
      });
    }
  }

  wins.sort(function(a, b) { return new Date(b.winDate) - new Date(a.winDate); });
  return createResponse({ success: true, wins: wins });
}

function handleGetRepeatPurchaseInfo(data) {
  const settings = getAuctionSettingsData();
  const purchaseCount = getPlayerPurchaseCount(data.nickname, data.itemKey);
  const coef = settings.repeatPurchaseCoefEnabled ? calculateRepeatPurchaseCoef(purchaseCount, settings.repeatPurchaseBaseCoef, settings.repeatPurchaseMaxCount) : 1.0;

  return createResponse({
    success: true,
    info: {
      enabled: settings.repeatPurchaseCoefEnabled,
      purchaseCount: purchaseCount,
      currentCoef: coef,
      baseCoef: settings.repeatPurchaseBaseCoef,
      maxCount: settings.repeatPurchaseMaxCount,
      nextPurchaseNumber: purchaseCount + 1,
      willResetAfter: settings.repeatPurchaseMaxCount
    }
  });
}

function handleGetAllPlayersForAuction() {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  const players = [];

  for (let i = 1; i < values.length; i++) {
    if (values[i][0]) players.push({ nickname: values[i][0], role: values[i][2] });
  }

  return createResponse({ success: true, players: players });
}

function handleGetCompletedAuctions() {
  const sheet = getSheet('Auctions', AUCTIONS_HEADERS);
  const values = sheet.getDataRange().getValues();
  const auctions = [];

  for (let i = 1; i < values.length; i++) {
    if (values[i][13] === 'completed' || values[i][13] === 'cancelled') {
      auctions.push({
        id: values[i][0],
        itemName: values[i][1],
        itemSection: values[i][2],
        itemTier: values[i][3],
        itemColor: values[i][4],
        itemEnhancement: values[i][5],
        isPrime: values[i][6],
        isBoss: values[i][7],
        currentBid: Number(values[i][9]),
        currentBidder: values[i][10],
        endTime: values[i][12] ? new Date(values[i][12]).toLocaleString('ru-RU') : '',
        status: values[i][13],
        auctionNumber: Number(values[i][20]) || 0,
        itemGiven: values[i][21] === true || values[i][21] === 'true',
        itemKey: values[i][19] || values[i][1],
        auctionType: values[i][23] || 'standard',
        targetSkill: values[i][25] || ''
      });
    }
  }

  auctions.sort(function(a, b) { return new Date(b.endTime) - new Date(a.endTime); });
  return createResponse({ success: true, auctions: auctions });
}

function handleGetAuctionDeletionRequests() {
  const rs = getSheet('AuctionDeletionRequests', ['ID', 'AuctionId', 'RequestedBy', 'Status', 'Date']);
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const values = rs.getDataRange().getValues();
  const av = as.getDataRange().getValues();
  const requests = [];

  for (let i = 1; i < values.length; i++) {
    if (values[i][3] === 'pending') {
      const aid = values[i][1];
      let info = null;

      for (let j = 1; j < av.length; j++) {
        if (av[j][0] === aid) {
          info = { name: av[j][1], number: av[j][20], winner: av[j][10] };
          break;
        }
      }

      requests.push({
        id: values[i][0],
        auctionId: aid,
        requestedBy: values[i][2],
        status: values[i][3],
        date: values[i][4] ? new Date(values[i][4]).toLocaleString('ru-RU') : '',
        auctionInfo: info
      });
    }
  }

  return createResponse({ success: true, requests: requests });
}

function handleApproveAuctionDeletion(data) {
  const rs = getSheet('AuctionDeletionRequests', ['ID', 'AuctionId', 'RequestedBy', 'Status', 'Date']);
  const values = rs.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] !== data.requestId) continue;
    if (values[i][3] !== 'pending') return createResponse({success:false,message:'Request already processed'});
    const result = handleDeleteCompletedAuction({auctionId:values[i][1],role:'Админ'});
    if (JSON.parse(result.getContent()).success) rs.getRange(i + 1, 4).setValue('approved');
    return result;
  }
  return createResponse({success:false,message:'Request not found'});
}

function handleRejectAuctionDeletion(data) {
  const rs = getSheet('AuctionDeletionRequests', ['ID', 'AuctionId', 'RequestedBy', 'Status', 'Date']);
  const values = rs.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.requestId) {
      rs.getRange(i + 1, 4).setValue('rejected');
      return createResponse({ success: true, message: 'Заявка отклонена' });
    }
  }

  return createResponse({ success: false, message: 'Не найдена' });
}

