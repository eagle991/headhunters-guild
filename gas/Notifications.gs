// ============================================================
// 🔔 УВЕДОМЛЕНИЯ
// ============================================================

function handleGetNotifications(data) {
  const sheet = getSheet('Notifications', ['ID', 'Recipient', 'Type', 'Message', 'RelatedId', 'IsRead', 'DateCreated']);
  const values = sheet.getDataRange().getValues();
  const notifications = [];
  let unread = 0;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      const isRead = values[i][5] === true || values[i][5] === 'true';
      if (!isRead) unread++;

      notifications.push({
        id: values[i][0],
        recipient: values[i][1],
        type: values[i][2],
        message: values[i][3],
        relatedId: values[i][4],
        isRead: isRead,
        date: values[i][6] ? new Date(values[i][6]).toLocaleString('ru-RU') : ''
      });
    }
  }

  notifications.sort(function(a, b) {
    if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
    return new Date(b.date) - new Date(a.date);
  });

  return createResponse({
    success: true,
    notifications: notifications.slice(0, 50),
    unreadCount: unread
  });
}

function handleMarkNotificationRead(data) {
  const sheet = getSheet('Notifications', ['ID', 'Recipient', 'Type', 'Message', 'RelatedId', 'IsRead', 'DateCreated']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.notificationId && String(values[i][1] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 6).setValue(true);
      return createResponse({ success: true, message: 'Отмечено' });
    }
  }

  return createResponse({ success: false, message: 'Не найдено' });
}

function handleDeleteNotification(data) {
  const sheet = getSheet('Notifications', ['ID', 'Recipient', 'Type', 'Message', 'RelatedId', 'IsRead', 'DateCreated']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.notificationId && String(values[i][1] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалено' });
    }
  }

  return createResponse({ success: false, message: 'Не найдено' });
}

function handleClearAllNotifications(data) {
  const sheet = getSheet('Notifications', ['ID', 'Recipient', 'Type', 'Message', 'RelatedId', 'IsRead', 'DateCreated']);
  const values = sheet.getDataRange().getValues();
  let count = 0;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 6).setValue(true);
      count++;
    }
  }

  return createResponse({ success: true, message: 'Очищено ' + count + ' уведомлений' });
}

function handleGetNotificationTarget(data) {
  const notificationId = data.notificationId;
  const nickname = data.nickname;
  const notifSheet = getSheet('Notifications', ['ID', 'Recipient', 'Type', 'Message', 'RelatedId', 'IsRead', 'DateCreated']);
  const values = notifSheet.getDataRange().getValues();
  let notification = null;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === notificationId && String(values[i][1] || '').toLowerCase() === String(nickname).toLowerCase()) {
      notification = { id: values[i][0], type: values[i][2], relatedId: values[i][4] };
      break;
    }
  }

  if (!notification) return createResponse({ success: false, message: 'Уведомление не найдено' });

  let target = { tab: 'home', action: null, param: null };
  const t = notification.type;
  const rid = notification.relatedId;

  if (t.indexOf('guild_auction_') === 0) {
    target = { tab: 'auction', action: 'openGuildAuctionNoticeV18', param: rid };
  } else if (t === 'bid_outbid' || t === 'auction_ending' || t === 'auction_won' || t === 'auction_bid_changed' || t === 'auction_bid_outbid_personal' || t === 'auction_completed' || t === 'auction_extended' || t === 'new_auction') {
    target = { tab: 'auction', action: 'openBidModal', param: rid };
  } else if (t === 'guild_invite' || t === 'guild_invite_accepted' || t === 'guild_invite_rejected') {
    target = { tab: 'guilds', action: 'openMyInvitations' };
  } else if (t.indexOf('guild_') === 0) {
    target = { tab: 'guilds', action: 'openGuildInfo', param: rid };
  } else if (t === 'achievement' || t === 'level_up') {
    target = { tab: 'cabinet', action: 'scrollToAchievements' };
  } else if (t === 'purchase' || t === 'daily_bonus' || t === 'guild_dkp_change' || t === 'guild_disband_refund') {
    target = { tab: 'dkp', action: 'showBalance' };
  } else if (t === 'admin_player_pending') {
    target = { tab: 'admin', action: 'switchAdminTab', param: 'players' };
  } else if (t === 'admin_dkp_pending') {
    target = { tab: 'admin', action: 'switchAdminTab', param: 'dkpPending' };
  } else if (t === 'admin_equipment_pending') {
    target = { tab: 'admin', action: 'switchAdminTab', param: 'equipmentPending' };
  } else if (t === 'admin_skills_pending') {
    target = { tab: 'admin', action: 'switchAdminTab', param: 'skillsPending' };
  } else if (t === 'admin_deletion_request' || t === 'admin_auction_deletion_request') {
    target = { tab: 'admin', action: 'switchAdminTab', param: 'users' };
  } else if (t === 'admin_guild_join_request') {
    target = { tab: 'guildAdmin', action: 'openInvites', param: rid };
  }

  return createResponse({ success: true, target: target });
}

