function handlePlaceBid(data) {
  if ((typeof data.amount !== 'number' && typeof data.amount !== 'string') || String(data.amount).trim() === '' || !Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0) return createResponse({success:false,message:'Некорректная ставка'});
  data.amount = Number(data.amount);
  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const uv = usersSheet.getDataRange().getValues();

  for (let i = 1; i < uv.length; i++) {
    if (String(uv[i][0] || '').toLowerCase() === String(data.bidder).toLowerCase()) {
      if (uv[i][2] === GUEST_ROLE) {
        return createResponse({ success: false, message: '👁 Гости не могут делать ставки' });
      }
      break;
    }
  }

  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const aws = getSheet('AuctionWins', ['ID', 'AuctionId', 'ItemKey', 'Winner', 'WinDate', 'WinAmount']);
  const settings = getAuctionSettingsData();
  const values = as.getDataRange().getValues();
  let auctionRow = -1;
  let auction = null;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.auctionId) {
      auctionRow = i + 1;
      auction = values[i];
      break;
    }
  }

  if (!auction) return createResponse({ success: false, message: 'Не найден' });
  if (auction[13] !== 'active') return createResponse({ success: false, message: 'Не активен' });

  let allowed;
  try { allowed = auction[15] ? JSON.parse(auction[15]) : []; } catch(e) { return createResponse({success:false,message:'Некорректный список участников'}); }
  if (!Array.isArray(allowed) || (allowed.length && !allowed.some(n => String(n).toLowerCase() === String(data.bidder).toLowerCase()))) return createResponse({success:false,message:'Нет допуска к аукциону'});
  const endTime = new Date(auction[12]);
  if (!Number.isFinite(endTime.getTime()) || endTime <= new Date()) return createResponse({ success: false, message: '⏰ Время аукциона истекло' });

  const auctionType = auction[23] || 'standard';

  if (auctionType === 'equipment' || auctionType === 'craft' || auctionType === 'skill') {
    try {
      const eligibilityResponse = handleCheckAuctionEligibility({ auctionId: data.auctionId, nickname: data.bidder });
      const eligibilityData = JSON.parse(eligibilityResponse.getContent());

      if (!eligibilityData.success || eligibilityData.eligible !== true) {
        return createResponse({ success: false, message: '⛔ ' + eligibilityData.reason });
      }
    } catch(e) { return createResponse({success:false,message:'Не удалось проверить допуск'}); }
  }

  const lastBidTime = getPlayerLastBidTime(data.bidder, data.auctionId);

  if (lastBidTime) {
    const cooldownMs = 5 * 60 * 1000;
    const elapsed = Date.now() - lastBidTime;

    if (elapsed < cooldownMs) {
      const remainingSec = Math.ceil((cooldownMs - elapsed) / 1000);
      const min = Math.floor(remainingSec / 60);
      const sec = remainingSec % 60;

      return createResponse({
        success: false,
        message: '⏳ Кулдаун: подождите ' + min + ' мин ' + sec + ' сек',
        cooldownSeconds: remainingSec,
        nextBidAvailableAt: lastBidTime + cooldownMs
      });
    }
  }

  const currentBid = Number(auction[9]);
  if (!Number.isFinite(currentBid) || currentBid < 0) return createResponse({success:false,message:'Некорректная текущая ставка'});
  const minBid = currentBid + 1;

  if (data.amount < minBid) {
    return createResponse({ success: false, message: 'Мин. ставка: ' + minBid + ' DKP' });
  }

  if (settings.repeatBanEnabled) {
    const itemKey = auction[19] || auction[1];
    const isBanned = checkRepeatBan(data.bidder, itemKey, aws, settings.repeatBanPeriod, settings.repeatBanDays);

    if (isBanned.banned) {
      return createResponse({ success: false, message: '⛔ Запрет повторной победы. ' + isBanned.reason });
    }
  }

  const total = getPlayerTotalDkp(data.bidder, ds);
  const frozen = getPlayerFrozenDkp(data.bidder, bs);
  const available = total - frozen;

  if (!Number.isFinite(total) || !Number.isFinite(frozen) || frozen < 0 || !Number.isFinite(available) || available < data.amount) {
    return createResponse({ success: false, message: 'Недостаточно DKP. Свободно: ' + available });
  }

  if (String(auction[10] || '').toLowerCase() === String(data.bidder).toLowerCase()) {
    return createResponse({ success: false, message: 'Вы уже лидируете' });
  }

  const prevLeader = auction[10];
  const prevBid = Number(auction[9]);
  const itemName = auction[1];
  const auctionNumber = Number(auction[20]) || 0;

  cancelPreviousBid(data.bidder, data.auctionId, bs);

  if (prevLeader && String(prevLeader).trim() !== '') {
    unfreezeBid(prevLeader, data.auctionId, bs);

    if (String(prevLeader).toLowerCase() !== String(data.bidder).toLowerCase()) {
      createNotification(prevLeader, 'bid_outbid', '💔 Ваша ставка ' + prevBid + ' DKP на аукционе #' + auctionNumber + ' (' + itemName + ') перебита!', data.auctionId);
    }
  }

  bs.appendRow(['BID_' + new Date().getTime(), data.auctionId, data.bidder, Number(data.amount), new Date(), 'active']);
  as.getRange(auctionRow, 10).setValue(Number(data.amount));
  as.getRange(auctionRow, 11).setValue(data.bidder);

  try {
    const subSheet = getSheet('AuctionSubscriptions', ['AuctionID', 'PlayerName', 'SubscribedAt']);
    const subs = subSheet.getDataRange().getValues();
    const bidderLower = String(data.bidder).toLowerCase();

    for (let j = 1; j < subs.length; j++) {
      if (subs[j][0] === data.auctionId && String(subs[j][1] || '').toLowerCase() !== bidderLower) {
        const subscriber = subs[j][1];

        if (String(subscriber).toLowerCase() === String(prevLeader).toLowerCase()) {
          createNotification(subscriber, 'auction_bid_outbid_personal', '💔 Ваша ставка на аукционе #' + auctionNumber + ' перебита игроком ' + data.bidder + ' (' + Number(data.amount) + ' DKP)', data.auctionId);
        } else {
          createNotification(subscriber, 'auction_bid_changed', '🔔 Новая ставка на аукционе #' + auctionNumber + ': ' + Number(data.amount) + ' DKP от ' + data.bidder, data.auctionId);
        }
      }
    }
  } catch(e) {}

  if (settings.autoExtendEnabled) {
    const now = new Date();
    const timeLeft = endTime.getTime() - now.getTime();
    const twoMinutes = 2 * 60 * 1000;
    const extCount = auction[22] !== undefined ? Number(auction[22]) || 0 : 0;
    const maxExt = 5;

    if (timeLeft <= twoMinutes && extCount < maxExt) {
      const newEnd = new Date(endTime.getTime() + 3 * 60 * 1000);
      as.getRange(auctionRow, 13).setValue(newEnd);
      as.getRange(auctionRow, 23).setValue(extCount + 1);

      const bv = bs.getDataRange().getValues();
      const parts = {};

      for (let j = 1; j < bv.length; j++) {
        if (bv[j][1] === data.auctionId) parts[bv[j][2]] = true;
      }

      Object.keys(parts).forEach(function(nick) {
        createNotification(nick, 'auction_extended', '⏰ Аукцион #' + auctionNumber + ' продлён на 3 минуты!', data.auctionId);
      });
    }
  }

  return createResponse({
    success: true,
    message: 'Ставка принята. Кулдаун 5 минут.',
    lastBidTime: Date.now(),
    nextBidAvailableAt: Date.now() + 5 * 60 * 1000
  });
}

function handleCancelAuction(data) {
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);

  if (data.cancelledBy !== 'Админ' && data.cancelledBy !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const values = as.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.auctionId) {
      if (values[i][13] !== "active") return createResponse({success:false,message:"Auction is not active"});
      const bv = bs.getDataRange().getValues();
      let unfrozen = 0;

      for (let j = 1; j < bv.length; j++) {
        if (bv[j][1] === data.auctionId && bv[j][5] === 'active') {
          bs.getRange(j + 1, 6).setValue('cancelled');
          unfrozen++;
        }
      }

      as.getRange(i + 1, 14).setValue('cancelled');
      return createResponse({ success: true, message: 'Отменён. Разморожено у ' + unfrozen });
    }
  }

  return createResponse({ success: false, message: 'Не найден' });
}

