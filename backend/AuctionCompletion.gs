function handleCompleteAuction(data) {
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const aws = getSheet('AuctionWins', ['ID', 'AuctionId', 'ItemKey', 'Winner', 'WinDate', 'WinAmount']);
  const ahs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const settings = getAuctionSettingsData();
  const values = as.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.auctionId) {
      if (values[i][13] !== 'active') return createResponse({success:false,message:'Auction is not active'});
      const currentBid = Number(values[i][9]);
      const currentBidder = values[i][10];
      const itemKey = values[i][19] || values[i][1];
      const auctionNumber = Number(values[i][20]) || 0;
      const bv = bs.getDataRange().getValues();

      if (!currentBidder) {
      for (let j = 1; j < bv.length; j++) {
        if (bv[j][1] === data.auctionId && bv[j][5] === 'active') {
          if (String(bv[j][2] || '').toLowerCase() === String(currentBidder).toLowerCase() && currentBidder) {
            bs.getRange(j + 1, 6).setValue('won');
          } else {
            bs.getRange(j + 1, 6).setValue('outbid');
          }
        }
      }


        as.getRange(i + 1, 14).setValue('completed');
        return createResponse({ success: true, message: 'Завершён без ставок' });
      }

      let finalAmount = currentBid;
      let coefBM = 1;
      let useBM = false;
      let repeatCoef = 1;
      let useRepeat = false;

      if (settings.repeatPurchaseCoefEnabled) {
        const pc = getPlayerPurchaseCount(currentBidder, itemKey);
        repeatCoef = calculateRepeatPurchaseCoef(pc, settings.repeatPurchaseBaseCoef, settings.repeatPurchaseMaxCount);

        if (repeatCoef > 1) {
          useRepeat = true;
          finalAmount = Math.round(currentBid * repeatCoef * 100) / 100;
        }
      }

      if (settings.coefficientEnabled && settings.coefficientMode !== 'disabled') {
        let should = false;

        if (settings.coefficientMode === 'all') {
          should = true;
        } else if (settings.coefficientMode === 'selective') {
          should = (settings.coefficientSelectiveList || []).some(function(n) {
            return String(n).toLowerCase() === String(currentBidder).toLowerCase();
          });
        }

        if (should) {
          const pv = pd.getDataRange().getValues();
          let bm = 0;

          for (let j = 1; j < pv.length; j++) {
            if (String(pv[j][0] || '').toLowerCase() === String(currentBidder).toLowerCase() && pv[j][9] === 'approved') {
              bm = Number(pv[j][1]) || 0;
              break;
            }
          }

          if (bm > 0) {
            coefBM = bm / 100000;
            finalAmount = Math.round(finalAmount * coefBM * 100) / 100;
            useBM = true;
          }
        }
      }

      const dv = ds.getDataRange().getValues();
      const j = dv.findIndex((r, idx) => idx > 0 && String(r[0]).toLowerCase() === String(currentBidder).toLowerCase());
      if (j < 0 || !Number.isFinite(currentBid) || currentBid <= 0 || !Number.isFinite(finalAmount) || finalAmount <= 0 || dv[j][1] === '' || !Number.isFinite(Number(dv[j][1]))) return createResponse({success:false,message:'Invalid auction balance or amount'});
      let hist;
      try { hist = dv[j][2] ? JSON.parse(dv[j][2]) : []; } catch(e) { return createResponse({success:false,message:'Invalid DKP history'}); }
      if (!Array.isArray(hist)) return createResponse({success:false,message:'Invalid DKP history'});
      if (hist.some(h => h && h.type === 'auction_win' && h.auctionId === data.auctionId)) return createResponse({success:false,message:'Auction debit already recorded; manual reconciliation required'});
      let reason = 'Победа: ' + values[i][1] + ' (аукцион #' + auctionNumber + ')';
      if (useRepeat) reason += ' | Повторная ×' + repeatCoef.toFixed(2);
      if (useBM) reason += ' | БМ ×' + coefBM.toFixed(2);
      hist.push({type:'auction_win', auctionId:data.auctionId, amount:-finalAmount, baseAmount:currentBid, coefficient:useBM ? coefBM : 1, repeatCoef:useRepeat ? repeatCoef : 1, reason:reason, date:new Date().toISOString()});
      ds.getRange(j + 1, 2, 1, 2).setValues([[Number(dv[j][1]) - finalAmount, JSON.stringify(hist)]]);
      SpreadsheetApp.flush();
      for (let j = 1; j < bv.length; j++) {
        if (bv[j][1] === data.auctionId && bv[j][5] === 'active') {
          if (String(bv[j][2] || '').toLowerCase() === String(currentBidder).toLowerCase() && currentBidder) {
            bs.getRange(j + 1, 6).setValue('won');
          } else {
            bs.getRange(j + 1, 6).setValue('outbid');
          }
        }
      }

      aws.appendRow(['WIN_' + new Date().getTime(), data.auctionId, itemKey, currentBidder, new Date(), finalAmount]);
      ahs.appendRow(['HIST_' + new Date().getTime(), data.auctionId, auctionNumber, values[i][1], values[i][2], values[i][3], values[i][4], values[i][5], values[i][6], values[i][7], currentBidder, finalAmount, new Date(), false]);
      as.getRange(i + 1, 14).setValue('completed');

      try {
        const subSheet = getSheet('AuctionSubscriptions', ['AuctionID', 'PlayerName', 'SubscribedAt']);
        const subs = subSheet.getDataRange().getValues();

        for (let j = subs.length - 1; j >= 1; j--) {
          if (subs[j][0] === data.auctionId) {
            const subscriber = subs[j][1];

            if (String(subscriber).toLowerCase() === String(currentBidder).toLowerCase()) {
              createNotification(subscriber, 'auction_won', '🏆 Вы победили на аукционе #' + auctionNumber + '! Предмет: ' + values[i][1] + ', цена: ' + finalAmount + ' DKP', data.auctionId);
            } else {
              createNotification(subscriber, 'auction_completed', '🔔 Аукцион #' + auctionNumber + ' (' + values[i][1] + ') завершён. Победитель: ' + currentBidder, data.auctionId);
            }

            subSheet.deleteRow(j + 1);
          }
        }
      } catch(e) {}

      try {
        handleAddXP({ nickname: currentBidder, amount: 200, reason: 'Победа на аукционе' });
      } catch(e) {}

      return createResponse({ success: true, message: 'Завершён. Победитель: ' + currentBidder + ', цена: ' + finalAmount + ' DKP.' });
    }
  }

  return createResponse({ success: false, message: 'Не найден' });
}

function handleDeleteCompletedAuction(data) {
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const aws = getSheet('AuctionWins', ['ID', 'AuctionId', 'ItemKey', 'Winner', 'WinDate', 'WinAmount']);
  const ahs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const ds = getSheet('DKP', ['Никнейм', 'Баланс', 'История']);
  const values = as.getDataRange().getValues();
  let auction = null;
  let rowIndex = -1;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.auctionId) {
      auction = values[i];
      rowIndex = i + 1;
      break;
    }
  }

  if (!auction) return createResponse({ success: false, message: 'Аукцион не найден' });
  if (auction[13] !== 'completed' && auction[13] !== 'cancelled') {
    return createResponse({ success: false, message: 'Можно удалять только завершённые' });
  }

  const winner = auction[10];
  const winAmount = Number(auction[9]);
  const auctionNumber = Number(auction[20]) || 0;

  if (data.role === 'Админ') {
    if (auction[13] === 'completed' && winner) {
      const dv = ds.getDataRange().getValues();
      const matches = dv.map((r,i) => i > 0 && String(r[0]).toLowerCase() === String(winner).toLowerCase() ? i : -1).filter(i => i >= 0);
      if (matches.length !== 1) return createResponse({success:false,message:'Missing or duplicate winner balance'});
      const i = matches[0];
      let hist;
      try { hist = JSON.parse(dv[i][2]); } catch(e) { return createResponse({success:false,message:'Invalid DKP history'}); }
      if (!Array.isArray(hist) || dv[i][1] === '' || !Number.isFinite(Number(dv[i][1]))) return createResponse({success:false,message:'Invalid DKP balance or history'});
      const debits = hist.filter(h => h && h.type === 'auction_win' && h.auctionId === data.auctionId);
      const refunds = hist.filter(h => h && h.type === 'manual_add' && h.refundAuctionId === data.auctionId);
      if (debits.length !== 1 || !Number.isFinite(Number(debits[0].amount)) || Number(debits[0].amount) >= 0) return createResponse({success:false,message:'Auction debit missing or ambiguous; manual reconciliation required'});
      const amount = -Number(debits[0].amount);
      if (refunds.length > 1 || (refunds.length === 1 && Number(refunds[0].amount) !== amount)) return createResponse({success:false,message:'Conflicting auction refund'});
      if (!refunds.length) {
        const balance = Number(dv[i][1]) + amount;
        if (!Number.isFinite(balance)) return createResponse({success:false,message:'Invalid refund balance'});
        hist.push({type:'manual_add', amount:amount, refundAuctionId:data.auctionId, reason:'Auction refund #' + auctionNumber, adjustedBy:'Admin', date:new Date().toISOString()});
        ds.getRange(i + 1, 2, 1, 2).setValues([[balance, JSON.stringify(hist)]]);
        SpreadsheetApp.flush();
      }
    }

    const bv = bs.getDataRange().getValues();
    for (let i = bv.length - 1; i >= 1; i--) {
      if (bv[i][1] === data.auctionId) bs.deleteRow(i + 1);
    }

    const wv = aws.getDataRange().getValues();
    for (let i = wv.length - 1; i >= 1; i--) {
      if (wv[i][1] === data.auctionId) aws.deleteRow(i + 1);
    }

    const hv = ahs.getDataRange().getValues();
    for (let i = hv.length - 1; i >= 1; i--) {
      if (hv[i][1] === data.auctionId) ahs.deleteRow(i + 1);
    }

    as.deleteRow(rowIndex);

    return createResponse({ success: true, message: 'Аукцион удалён. DKP возвращены.' });
  } else if (data.role === 'Модератор') {
    const rs = getSheet('AuctionDeletionRequests', ['ID', 'AuctionId', 'RequestedBy', 'Status', 'Date']);
    if (rs.getDataRange().getValues().slice(1).some(r => r[1] === data.auctionId && r[3] === 'pending')) return createResponse({success:false,message:'Deletion request already pending'});
    rs.appendRow(['ADEL_' + new Date().getTime(), data.auctionId, data.requestedBy || '', 'pending', new Date()]);

    try {
      const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
      const users = usersSheet.getDataRange().getValues();

      for (let i = 1; i < users.length; i++) {
        if (users[i][2] === 'Админ') {
          createNotification(users[i][0], 'admin_auction_deletion_request', '🗑️ Заявка на удаление аукциона #' + auctionNumber, data.auctionId);
        }
      }
    } catch(e) {}

    return createResponse({ success: true, message: 'Заявка отправлена админу' });
  }

  return createResponse({ success: false, message: 'Недостаточно прав' });
}

function handleEditCompletedAuction(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') return createResponse({success:false,message:'Insufficient permissions'});
  const rows = getSheet('Auctions', AUCTIONS_HEADERS).getDataRange().getValues().slice(1).filter(r => r[0] === data.auctionId);
  if (rows.length !== 1 || rows[0][13] !== 'completed') return createResponse({success:false,message:'Completed auction not found or ambiguous'});
  const auction = rows[0];
  const winner = data.newWinner === undefined ? auction[10] : data.newWinner;
  const amount = data.newAmount === undefined ? Number(auction[9]) : data.newAmount;
  if (typeof winner !== 'string' || !winner.trim() || typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return createResponse({success:false,message:'Invalid winner or amount'});
  if (data.finalAmountConfirmed !== true && winner.toLowerCase() === String(auction[10]).toLowerCase() && amount === Number(auction[9])) return createResponse({success:true,message:'No changes'});
  if (data.finalAmountConfirmed === true) return executeAuctionEditFromApi_(data);
  // Financial edits require a recoverable multi-sheet journal. Never mutate partially.
  return createResponse({success:false,message:'Financial auction edits require manual reconciliation; no data changed'});
}

function handleMarkItemGiven(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const ahs = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const values = as.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.auctionId) {
      as.getRange(i + 1, 22).setValue(data.given);
      found = true;
      break;
    }
  }

  if (!found) return createResponse({ success: false, message: 'Аукцион не найден' });

  const hv = ahs.getDataRange().getValues();
  for (let i = 1; i < hv.length; i++) {
    if (hv[i][1] === data.auctionId) {
      ahs.getRange(i + 1, 14).setValue(data.given);
      break;
    }
  }

  return createResponse({ success: true, message: data.given ? '✅ Предмет выдан' : '⚠️ Выдача отменена' });
}

