// ============================================================
// 👥 ДРУЗЬЯ, КОСМЕТИКА, ТВИНКИ
// ============================================================

function handleGetFriends(data) {
  if (!isFeatureEnabled('friends')) {
    return createResponse({ success: true, friends: [] });
  }

  const sheet = getSheet('Friends', ['Nickname', 'Friend', 'AddedDate']);
  const values = sheet.getDataRange().getValues();
  const friends = [];

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      friends.push({
        nickname: values[i][1],
        addedDate: values[i][2] ? new Date(values[i][2]).toLocaleDateString('ru-RU') : ''
      });
    }
  }

  return createResponse({ success: true, friends: friends });
}

function handleAddFriend(data) {
  if (!isFeatureEnabled('friends')) {
    return createResponse({ success: false, message: 'Функция выключена' });
  }

  if (String(data.nickname).toLowerCase() === String(data.friend).toLowerCase()) {
    return createResponse({ success: false, message: 'Нельзя добавить себя' });
  }

  const sheet = getSheet('Friends', ['Nickname', 'Friend', 'AddedDate']);
  const values = sheet.getDataRange().getValues();
  let count = 0;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) count++;
  }

  if (count >= 50) return createResponse({ success: false, message: 'Лимит друзей (50)' });

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase() &&
        String(values[i][1] || '').toLowerCase() === String(data.friend).toLowerCase()) {
      return createResponse({ success: false, message: 'Уже в друзьях' });
    }
  }

  sheet.appendRow([data.nickname, data.friend, new Date()]);
  return createResponse({ success: true, message: '✅ ' + data.friend + ' добавлен в друзья' });
}

function handleRemoveFriend(data) {
  const sheet = getSheet('Friends', ['Nickname', 'Friend', 'AddedDate']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase() &&
        String(values[i][1] || '').toLowerCase() === String(data.friend).toLowerCase()) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удалён из друзей' });
    }
  }

  return createResponse({ success: false, message: 'Не найден' });
}

function handleGetCosmeticsShop(data) {
  if (!isFeatureEnabled('cosmeticsShop')) {
    return createResponse({ success: true, items: [] });
  }
  const context=data&&data.role!==GUEST_ROLE?accountRewardContext_(data.nickname,data.guildId):null;
  return createResponse({success:true,items:COSMETICS,canBuy:!!(context&&context.settings.guild_cosmetics_enabled===true)});
}

function handleGetPlayerCosmetics(data) {
  if (!isFeatureEnabled('cosmeticsShop')) {
    return createResponse({ success: true, owned: [], equipped: {} });
  }

  const cs = getSheet('PlayerCosmetics', ['Nickname', 'ItemId', 'PurchaseDate']);
  const cv = cs.getDataRange().getValues();
  const owned = [];

  for (let i = 1; i < cv.length; i++) {
    if (String(cv[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      owned.push({
        id: cv[i][1],
        date: cv[i][2] ? new Date(cv[i][2]).toLocaleDateString('ru-RU') : ''
      });
    }
  }

  const es = getSheet('PlayerEquippedCosmetics', ['Nickname', 'FrameId', 'EffectId', 'TitleId', 'AvatarId']);
  const ev = es.getDataRange().getValues();
  let equipped = {};

  for (let i = 1; i < ev.length; i++) {
    if (String(ev[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      equipped = { frame: ev[i][1], effect: ev[i][2], title: ev[i][3], avatar: ev[i][4] };
      break;
    }
  }

  return createResponse({ success: true, owned: owned, equipped: equipped });
}

function handleBuyCosmetic(data) {
  const context=accountRewardContext_(data.nickname,data.guildId);
  if(!isFeatureEnabled('cosmeticsShop')||!context||context.settings.guild_cosmetics_enabled!==true)return createResponse({success:false,message:'Покупки косметики не включены в вашей гильдии'});
  const item=COSMETICS.find(c=>c.id===data.itemId);if(!item)return createResponse({success:false,message:'Предмет не найден'});
  const sh=getSheet('PlayerCosmetics',['Nickname','ItemId','PurchaseDate']);
  if(accountRows_(sh,data.nickname).some(x=>x.r[1]===item.id))return createResponse({success:false,message:'Уже куплено'});
  guildAtomicWrite_([...guildAccountDkpRequest_(context.id,data.nickname,-item.price,'Покупка: '+item.name,'cosmetic:'+item.id),guildAppendRequest_(sh,[data.nickname,item.id,new Date().toISOString()])]);
  try{createNotification(data.nickname,'purchase','Вы купили '+item.name,null);}catch(e){}
  return createResponse({success:true,message:'Куплено: '+item.name});
}

function handleEquipCosmetic(data) {
  if (!isFeatureEnabled('cosmeticsShop')) {
    return createResponse({ success: false, message: 'Функция выключена' });
  }

  if (data.itemId) {
    if(!COSMETICS.some(c=>c.id===data.itemId&&c.type===data.slot))return createResponse({success:false,message:'Предмет не подходит к слоту'});
    const cs = getSheet('PlayerCosmetics', ['Nickname', 'ItemId', 'PurchaseDate']);
    const cv = cs.getDataRange().getValues();
    let owned = false;

    for (let i = 1; i < cv.length; i++) {
      if (String(cv[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase() && cv[i][1] === data.itemId) {
        owned = true;
        break;
      }
    }

    if (!owned) return createResponse({ success: false, message: 'Предмет не куплен' });
  }

  const es = getSheet('PlayerEquippedCosmetics', ['Nickname', 'FrameId', 'EffectId', 'TitleId', 'AvatarId']);
  const slotMap = { frame: 2, effect: 3, title: 4, avatar: 5 };
  const col = Object.prototype.hasOwnProperty.call(slotMap,data.slot)?slotMap[data.slot]:null;

  if (!col) return createResponse({ success: false, message: 'Неверный слот' });

  const ev = es.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < ev.length; i++) {
    if (String(ev[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      es.getRange(i + 1, col).setValue(data.itemId || '');
      found = true;
      break;
    }
  }

  if (!found) {
    const row = [data.nickname, '', '', '', ''];
    row[col - 1] = data.itemId || '';
    es.appendRow(row);
  }

  return createResponse({ success: true, message: '✅ Экипировано' });
}

function handleGetMainAccount(data) {
  if (!isFeatureEnabled('twinks')) {
    return createResponse({ success: true, main: data.nickname, twinks: [], isTwink: false });
  }

  const sheet = getSheet('Twinks', ['MainNick', 'TwinkNick', 'LinkedDate']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      return createResponse({ success: true, main: values[i][0], isTwink: true, twinks: [] });
    }
  }

  const twinks = [];
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      twinks.push(values[i][1]);
    }
  }

  return createResponse({ success: true, main: data.nickname, twinks: twinks, isTwink: false });
}

function handleLinkTwink(data) {
  if (!isFeatureEnabled('twinks')) {
    return createResponse({ success: false, message: 'Функция выключена' });
  }

  const sheet = getSheet('Twinks', ['MainNick', 'TwinkNick', 'LinkedDate']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').toLowerCase() === String(data.twinkNick).toLowerCase()) {
      return createResponse({ success: false, message: 'Этот игрок уже привязан' });
    }
  }

  sheet.appendRow([data.mainNick, data.twinkNick, new Date()]);
  return createResponse({
    success: true,
    message: '✅ ' + data.twinkNick + ' привязан к ' + data.mainNick
  });
}

function handleUnlinkTwink(data) {
  const sheet = getSheet('Twinks', ['MainNick', 'TwinkNick', 'LinkedDate']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').toLowerCase() === String(data.twinkNick).toLowerCase()) {
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Отвязан' });
    }
  }

  return createResponse({ success: false, message: 'Не найден' });
}

