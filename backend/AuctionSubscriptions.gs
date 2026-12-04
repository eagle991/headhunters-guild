// ============================================================
// 🔔 ПОДПИСКИ НА АУКЦИОНЫ
// ============================================================

function handleSubscribeToAuction(data) {
  const auctionId = data.auctionId;
  const playerName = data.playerName;

  if (!auctionId || !playerName) {
    return createResponse({ success: false, message: 'Не заполнены поля' });
  }

  const subSheet = getSheet('AuctionSubscriptions', ['AuctionID', 'PlayerName', 'SubscribedAt']);
  const subs = subSheet.getDataRange().getValues();

  for (let i = 1; i < subs.length; i++) {
    if (subs[i][0] === auctionId && String(subs[i][1] || '').toLowerCase() === String(playerName).toLowerCase()) {
      return createResponse({ success: false, message: 'Вы уже подписаны' });
    }
  }

  subSheet.appendRow([auctionId, playerName, new Date()]);
  return createResponse({ success: true, message: '🔔 Вы подписались на уведомления' });
}

function handleUnsubscribeFromAuction(data) {
  const auctionId = data.auctionId;
  const playerName = data.playerName;
  const subSheet = getSheet('AuctionSubscriptions', ['AuctionID', 'PlayerName', 'SubscribedAt']);
  const subs = subSheet.getDataRange().getValues();

  for (let i = 1; i < subs.length; i++) {
    if (subs[i][0] === auctionId && String(subs[i][1] || '').toLowerCase() === String(playerName).toLowerCase()) {
      subSheet.deleteRow(i + 1);
      return createResponse({ success: true, message: '✅ Подписка отменена' });
    }
  }

  return createResponse({ success: false, message: 'Подписка не найдена' });
}

function handleGetAuctionSubscriptionStatus(data) {
  const auctionId = data.auctionId;
  const playerName = data.playerName;
  const subSheet = getSheet('AuctionSubscriptions', ['AuctionID', 'PlayerName', 'SubscribedAt']);
  const subs = subSheet.getDataRange().getValues();
  let subscribed = false;
  let subscribersCount = 0;

  for (let i = 1; i < subs.length; i++) {
    if (subs[i][0] === auctionId) {
      subscribersCount++;
      if (String(subs[i][1] || '').toLowerCase() === String(playerName).toLowerCase()) {
        subscribed = true;
      }
    }
  }

  return createResponse({ success: true, subscribed: subscribed, subscribersCount: subscribersCount });
}

