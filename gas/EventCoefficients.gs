// ============================================================
// 💰 КОЭФФИЦИЕНТЫ МЕРОПРИЯТИЙ
// ============================================================

function handleGetEventCoefficientSettings() {
  return createResponse({ success: true, settings: getEventCoefficientSettingsData() });
}

function handleSaveEventCoefficientSettings(data) {
  if (data.value !== undefined && !validSettingNumber_(data.value, 0.1, 10, false)) return createResponse({success:false,message:'Некорректное значение value'});
  if (data.mode !== undefined && !["disabled", "all", "selective"].includes(data.mode)) return createResponse({success:false,message:'Некорректный режим'});
  if (data.selectiveList !== undefined && (!Array.isArray(data.selectiveList) || !data.selectiveList.every(v => typeof v === 'string'))) return createResponse({success:false,message:'Некорректный список игроков'});
  const sheet = getSheet('EventCoefficientSettings', ['Key', 'Value']);
  const settings = {
    enabled: data.enabled || false,
    mode: data.mode || 'disabled',
    value: Number(data.value) || 1,
    selectiveList: data.selectiveList || []
  };

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, 2).clearContent();

  Object.keys(settings).forEach(function(key) {
    sheet.appendRow([key, JSON.stringify(settings[key])]);
  });

  return createResponse({ success: true, message: 'Сохранено' });
}

function handleGetPlayerEventCoefSettings(data) {
  const sheet = getSheet('PlayerEventCoefficientSettings', ['Nickname', 'Enabled', 'Mode', 'Value']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      return createResponse({
        success: true,
        settings: {
          nickname: values[i][0],
          enabled: values[i][1] === true || values[i][1] === 'true',
          mode: values[i][2] || 'disabled',
          value: Number(values[i][3]) || 1
        }
      });
    }
  }

  return createResponse({ success: false, message: 'Не найдено' });
}

function handleSavePlayerEventCoefSettings(data) {
  if (data.value !== undefined && !validSettingNumber_(data.value, 0.1, 10, false)) return createResponse({success:false,message:'Некорректное значение value'});
  if (data.mode !== undefined && !["disabled", "fixed"].includes(data.mode)) return createResponse({success:false,message:'Некорректный режим'});
  const sheet = getSheet('PlayerEventCoefficientSettings', ['Nickname', 'Enabled', 'Mode', 'Value']);
  const values = sheet.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 2, 1, 3).setValues([[
        data.enabled, data.mode || 'disabled', Number(data.value) || 1
      ]]);
      found = true;
      break;
    }
  }

  if (!found) {
    sheet.appendRow([data.nickname, data.enabled, data.mode || 'disabled', Number(data.value) || 1]);
  }

  return createResponse({ success: true, message: 'Сохранено' });
}

