// ============================================================
// ⚙️ НАСТРОЙКИ АУКЦИОНА
// ============================================================

function handleGetAuctionSettings() {
  return createResponse({ success: true, settings: getAuctionSettingsData() });
}

function handleSaveAuctionSettings(data) {
  if (data.repeatBanDays !== undefined && !validSettingNumber_(data.repeatBanDays, 1, 365, true)) return createResponse({success:false,message:'Некорректное значение repeatBanDays'});
  if (data.repeatPurchaseBaseCoef !== undefined && !validSettingNumber_(data.repeatPurchaseBaseCoef, 1.1, 10, false)) return createResponse({success:false,message:'Некорректное значение repeatPurchaseBaseCoef'});
  if (data.repeatPurchaseMaxCount !== undefined && !validSettingNumber_(data.repeatPurchaseMaxCount, 2, 20, true)) return createResponse({success:false,message:'Некорректное значение repeatPurchaseMaxCount'});
  if (data.repeatBanPeriod !== undefined && !["week", "month", "custom_days", "forever"].includes(data.repeatBanPeriod)) return createResponse({success:false,message:'Некорректный режим'});
  if (data.coefficientMode !== undefined && !["disabled", "all", "selective"].includes(data.coefficientMode)) return createResponse({success:false,message:'Некорректный режим'});
  if (data.coefficientSelectiveList !== undefined && (!Array.isArray(data.coefficientSelectiveList) || !data.coefficientSelectiveList.every(v => typeof v === 'string'))) return createResponse({success:false,message:'Некорректный список игроков'});
  const sheet = getSheet('AuctionSettings', ['Key', 'Value']);
  const settings = {
    repeatBanEnabled: data.repeatBanEnabled || false,
    repeatBanPeriod: data.repeatBanPeriod || 'month',
    repeatBanDays: Number(data.repeatBanDays) || 30,
    coefficientEnabled: data.coefficientEnabled || false,
    coefficientMode: data.coefficientMode || 'disabled',
    coefficientSelectiveList: data.coefficientSelectiveList || [],
    autoExtendEnabled: data.autoExtendEnabled || false,
    repeatPurchaseCoefEnabled: data.repeatPurchaseCoefEnabled || false,
    repeatPurchaseBaseCoef: Number(data.repeatPurchaseBaseCoef) || 1.5,
    repeatPurchaseMaxCount: Number(data.repeatPurchaseMaxCount) || 5,
    allowRepeatSkillPurchase: data.allowRepeatSkillPurchase || false
  };

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, 2).clearContent();

  Object.keys(settings).forEach(function(key) {
    sheet.appendRow([key, JSON.stringify(settings[key])]);
  });

  return createResponse({ success: true, message: 'Сохранено' });
}

