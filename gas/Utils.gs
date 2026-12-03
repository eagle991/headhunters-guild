// ============================================================
// 🛠️ УТИЛИТЫ
// ============================================================

let requestSpreadsheet_ = null;
function getSpreadsheet_() {
  if (!requestSpreadsheet_) requestSpreadsheet_ = SpreadsheetApp.openById(SHEET_ID);
  return requestSpreadsheet_;
}

function getSheet(name, headers) {
  try {
    const ss = getSpreadsheet_();
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      if (headers) {
        sheet.appendRow(headers);
        sheet.setFrozenRows(1);
      }
    }
    return sheet;
  } catch (err) {
    throw err;
  }
}

function getEquipmentSections() {
  const sheet = getSheet('EquipmentSections', ['Name']);
  const values = sheet.getDataRange().getValues();
  const sections = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] && String(values[i][0]).trim() !== '') sections.push(String(values[i][0]).trim());
  }
  if (sections.length === 0) {
    DEFAULT_EQUIPMENT_SECTIONS.forEach(function(s) { sheet.appendRow([s]); sections.push(s); });
  }
  return sections;
}

function isFeatureEnabled(featureName) {
  try {
    const sheet = getSheet('SiteFeatures', ['Feature', 'Enabled', 'Description']);
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]).toLowerCase() === String(featureName).toLowerCase()) {
        return values[i][1] === true || values[i][1] === 'true';
      }
    }
    return false;
  } catch (e) { return false; }
}

function logAction(action, user, details) {
  try {
    const sheet = getSheet('ActionLog', ['ID', 'Action', 'User', 'Details', 'Date']);
    sheet.appendRow(['LOG_' + new Date().getTime(), action, user, details || '', new Date()]);
  } catch (e) {}
}

function createNotification(recipient, type, message, relatedId) {
  try {
    const sheet = getSheet('Notifications', ['ID', 'Recipient', 'Type', 'Message', 'RelatedId', 'IsRead', 'DateCreated']);
    sheet.appendRow(['NOTIF_' + new Date().getTime() + '_' + Math.floor(Math.random() * 1000), recipient, type, message, relatedId || '', false, new Date()]);
  } catch(e) {}
}

function createResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getDefaultRarity(skillName) {
  const map = {
    'Троица': 'legendary',
    'Мастер оружия': 'epic',
    'Несокрушимость': 'epic',
    'Мастер на все руки': 'epic',
    'Акт.нав.VI': 'rare',
    'Ясный разум': 'rare',
    'Кровавая ярость': 'rare',
    'Акт.нав.V': 'uncommon',
    'Толерант. к боли': 'uncommon'
  };
  return map[skillName] || 'common';
}

function initDefaultSkills() {
  const skillsSheet = getSheet('Skills', ['Название', 'Создан админом', 'Редкость', 'Цвет']);
  if (skillsSheet.getDataRange().getValues().length === 1) {
    DEFAULT_SKILLS.forEach(function(skill) {
      skillsSheet.appendRow([skill, false, getDefaultRarity(skill), 'Белый']);
    });
  }
}

function parseTier(tierStr) {
  if (!tierStr) return 0;
  const match = String(tierStr).match(/т(\d+)/i);
  return match ? parseInt(match[1]) : 0;
}

function getPlayerStats(nickname) {
  const pd = getSheet('PlayerData', ['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']);
  const values = pd.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(nickname).toLowerCase()) {
      return { level: Number(values[i][2]) || 0, bm: Number(values[i][1]) || 0 };
    }
  }
  return { level: 0, bm: 0 };
}

function checkIfPlayerHasSkill(nickname, skillName) {
  const pi = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
  const values = pi.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(nickname).toLowerCase() && values[i][2] === 'approved') {
      try {
        const skills = JSON.parse(values[i][1]) || [];
        return skills.includes(skillName);
      } catch(e) {}
    }
  }
  return false;
}

function normalizeSelections(raw) {
  const normalized = {};
  for (const sec in raw) {
    const v = raw[sec];
    if (v === null || v === undefined) continue;
    if (typeof v === 'object' && v.id !== undefined) {
      normalized[sec] = { id: Number(v.id), enh: Math.max(0, Math.min(15, Number(v.enh) || 0)) };
    } else if (typeof v === 'number' || /^\d+$/.test(String(v))) {
      normalized[sec] = { id: Number(v), enh: 0 };
    }
  }
  return normalized;
}

function getPlayerTotalDkp(nick, ds) {
  const v = ds.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0] || '').toLowerCase() === String(nick).toLowerCase()) return Number(v[i][1]) || 0;
  }
  return 0;
}

function getPlayerFrozenDkp(nick, bs) {
  const v = bs.getDataRange().getValues();
  let f = 0;
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][2] || '').toLowerCase() === String(nick).toLowerCase() && v[i][5] === 'active') {
      if (isAuctionStillActive(v[i][1])) {
        const amount = Number(v[i][3]);
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Некорректная замороженная ставка');
        f += amount;
        if (!Number.isFinite(f)) throw new Error('Некорректная сумма замороженных ставок');
      }
      else bs.getRange(i + 1, 6).setValue('expired');
    }
  }
  return f;
}

function isAuctionStillActive(id) {
  const as = getSheet('Auctions', AUCTIONS_HEADERS);
  const v = as.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (v[i][0] === id) return v[i][13] === 'active' && new Date(v[i][12]) > new Date();
  }
  return false;
}

function cancelPreviousBid(bidder, aid, bs) {
  const v = bs.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][2] || '').toLowerCase() === String(bidder).toLowerCase() && v[i][1] === aid && v[i][5] === 'active') {
      bs.getRange(i + 1, 6).setValue('outbid');
      return;
    }
  }
}

function unfreezeBid(bidder, aid, bs) {
  const v = bs.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][2] || '').toLowerCase() === String(bidder).toLowerCase() && v[i][1] === aid && v[i][5] === 'active') {
      bs.getRange(i + 1, 6).setValue('outbid');
      return;
    }
  }
}

function getPlayerLastBidTime(nickname, auctionId) {
  const bs = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
  const values = bs.getDataRange().getValues();
  let lastTime = null;
  for (let i = 1; i < values.length; i++) {
    if (values[i][1] === auctionId && String(values[i][2] || '').toLowerCase() === String(nickname).toLowerCase()) {
      const status = values[i][5];
      if (status === 'active' || status === 'won' || status === 'outbid') {
        const bidTime = values[i][4] ? new Date(values[i][4]).getTime() : 0;
        if (bidTime > 0 && (!lastTime || bidTime > lastTime)) lastTime = bidTime;
      }
    }
  }
  return lastTime;
}

function deleteUserRelatedData(nickname) {
  try {
    ['PlayerData','PlayerSkills','PlayerItems','DKP'].forEach(name => {
      const sheet = getSheet(name, []);
      const values = sheet.getDataRange().getValues();
      for (let i = values.length - 1; i >= 1; i--) {
        if (String(values[i][0] || '').toLowerCase() === String(nickname).toLowerCase()) sheet.deleteRow(i + 1);
      }
    });
  } catch (err) {}
}

function cancelAllActiveBids(nickname) {
  try {
    const bidsSheet = getSheet('AuctionBids', ['ID', 'AuctionId', 'Bidder', 'Amount', 'Date', 'Status']);
    const values = bidsSheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][2] || '').toLowerCase() === String(nickname).toLowerCase() && values[i][5] === 'active') {
        bidsSheet.getRange(i + 1, 6).setValue('cancelled');
      }
    }
  } catch (e) {}
}

function getAuctionSettingsData() {
  const sheet = getSheet('AuctionSettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const settings = {
    repeatBanEnabled: false, repeatBanPeriod: 'month', repeatBanDays: 30,
    coefficientEnabled: false, coefficientMode: 'disabled', coefficientSelectiveList: [],
    autoExtendEnabled: false, repeatPurchaseCoefEnabled: false,
    repeatPurchaseBaseCoef: 1.5, repeatPurchaseMaxCount: 5,
    allowRepeatSkillPurchase: false
  };
  for (let i = 1; i < values.length; i++) {
    const key = values[i][0];
    let value = values[i][1];
    try { value = JSON.parse(value); } catch(e) {}
    if (key in settings) settings[key] = value;
  }
  return settings;
}

function getPenaltySettingsData() {
  const sheet = getSheet('PenaltySettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const settings = { enabled: false, penaltyPercent: 10, periodType: 'week', customDays: 7, missPercent: 50, lastApplied: null };
  for (let i = 1; i < values.length; i++) {
    const key = values[i][0];
    let value = values[i][1];
    try { value = JSON.parse(value); } catch(e) {}
    if (key in settings) settings[key] = value;
  }
  return settings;
}

function getEventCoefficientSettingsData() {
  const sheet = getSheet('EventCoefficientSettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const settings = { enabled: false, mode: 'disabled', value: 1, selectiveList: [] };
  for (let i = 1; i < values.length; i++) {
    const key = values[i][0];
    let value = values[i][1];
    try { value = JSON.parse(value); } catch(e) {}
    if (key in settings) settings[key] = value;
  }
  return settings;
}

function getGuildSettingsData(guildId) {
  const sheet = getSheet('GuildSettings', ['GuildID', 'Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const settings = {
    dkp_per_event: 100,
    allow_negative_balance: false,
    auto_promote_threshold: 1000,
    guild_auction_enabled: true,
    guild_auction_priority_mode:'bid_only',guild_auction_auto_extend:false,guild_auction_notifications_enabled:true,guild_auction_repeat_ban_days:0,guild_auction_allow_repeat_skill:false,
    guild_rating_enabled:true,guild_rating_days:30,guild_rating_armor_sections:['Грудь','Штаны','Колени','Руки','Венец'],
    guild_queue_enabled: true,
    guild_daily_bonus_enabled:false,guild_achievement_rewards_enabled:false,guild_cosmetics_enabled:false,
    require_screenshots: true,
    repeat_purchase_enabled:false,repeat_purchase_base:1.5,repeat_purchase_max:5,
    penalty_enabled:false,penalty_automatic:false,penalty_percent:10,penalty_period_days:7,penalty_miss_percent:50,penalty_mode:'percent',penalty_fixed_amount:0,penalty_enabled_since:''
  };
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === guildId && Object.prototype.hasOwnProperty.call(settings,values[i][1])) {
      try { const v=JSON.parse(values[i][2]); if(validGuildSetting_(values[i][1],v)) settings[values[i][1]]=v; } catch(e) {}
    }
  }
  return settings;
}

function getPlayerPurchaseCount(winner, itemKey) {
  const sheet = getSheet('AuctionHistory', ['ID', 'AuctionId', 'AuctionNumber', 'ItemName', 'ItemSection', 'ItemTier', 'ItemColor', 'ItemEnhancement', 'IsPrime', 'IsBoss', 'Winner', 'WinAmount', 'WinDate', 'ItemGiven']);
  const values = sheet.getDataRange().getValues();
  let count = 0;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][10] || '').toLowerCase() === String(winner).toLowerCase() && String(values[i][3]) === String(itemKey)) count++;
  }
  return count;
}

function calculateRepeatPurchaseCoef(purchaseCount, baseCoef, maxCount) {
  if (purchaseCount === 0) return 1.0;
  if (purchaseCount >= maxCount) return 1.0;
  return baseCoef * purchaseCount;
}

function checkRepeatBan(bidder, itemKey, aws, period, customDays) {
  const values = aws.getDataRange().getValues();
  const now = new Date();
  let cutoff = null;
  if (period === 'week') cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  else if (period === 'month') cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  else if (period === 'forever') cutoff = new Date(0);
  else if (period === 'custom_days') cutoff = new Date(now.getTime() - customDays * 24 * 60 * 60 * 1000);
  else cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  for (let i = 1; i < values.length; i++) {
    const winDate = values[i][4] ? new Date(values[i][4]) : null;
    if (String(values[i][3] || '').toLowerCase() === String(bidder).toLowerCase() &&
        String(values[i][2]) === String(itemKey) &&
        winDate && winDate >= cutoff) {
      return { banned: true, reason: 'Вы уже выигрывали "' + itemKey + '" ' + Math.floor((now - winDate) / (1000 * 60 * 60 * 24)) + ' дн. назад.' };
    }
  }
  return { banned: false, reason: '' };
}

function levenshteinDistance(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const m = [];
  for (let i = 0; i <= b.length; i++) m[i] = [i];
  for (let j = 0; j <= a.length; j++) m[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) m[i][j] = m[i - 1][j - 1];
      else m[i][j] = Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
    }
  }
  return m[b.length][a.length];
}


function validGuildSetting_(key,value) {
  if(key==='penalty_enabled_since')return typeof value==='string'&&Number.isFinite(Date.parse(value));
  if(['penalty_percent','penalty_miss_percent'].includes(key))return validSettingNumber_(value,0,100,false);
  if(key==='penalty_period_days')return validSettingNumber_(value,1,90,true);
  if(key==='penalty_fixed_amount')return validSettingNumber_(value,0,1000000000,false);
  if(key==='penalty_mode')return ['percent','fixed'].includes(value);
  if(key==='guild_auction_priority_mode')return ['bid_only','attendance','enhancement_high','enhancement_low','armor_high','armor_low','combined_high','combined_low'].includes(value);
  if(key==='guild_rating_days')return validSettingNumber_(value,1,365,true);
  if(key==='guild_rating_armor_sections')return Array.isArray(value)&&value.length>0&&value.length<=30&&new Set(value).size===value.length&&value.every(v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=100&&v.toLowerCase()!=='материал');
  if(key==='guild_auction_repeat_ban_days')return validSettingNumber_(value,0,365,true);
  if(key==='repeat_purchase_base')return validSettingNumber_(value,1.1,10,false);
  if(key==='repeat_purchase_max')return validSettingNumber_(value,2,20,true);
  if (['dkp_per_event','auto_promote_threshold'].includes(key)) return validSettingNumber_(value,0,1000000000,false);
  return ['guild_auction_notifications_enabled','guild_auction_auto_extend','guild_auction_allow_repeat_skill','guild_daily_bonus_enabled','guild_achievement_rewards_enabled','guild_cosmetics_enabled','allow_negative_balance','guild_auction_enabled','guild_rating_enabled','guild_queue_enabled','require_screenshots','repeat_purchase_enabled','penalty_enabled','penalty_automatic'].includes(key) && typeof value === 'boolean';
}
function guildCellUpdate_(sheet,row,col,values) {
  return {updateCells:{start:{sheetId:sheet.getSheetId(),rowIndex:row-1,columnIndex:col-1},rows:[{values:values.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v)}}))}],fields:'userEnteredValue'}};
}
function guildAtomicWrite_(requests) {
  if(typeof Sheets==='undefined') throw new Error('Включите расширенный сервис Google Sheets API');
  SpreadsheetApp.flush();
  Sheets.Spreadsheets.batchUpdate({requests:requests},SHEET_ID);
}
