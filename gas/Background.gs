// ============================================================
// 🖼️ ФОН САЙТА
// ============================================================

function handleGetSiteBackground() {
  const sheet = getSheet('SiteSettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === 'backgroundImage') {
      const bgValue = values[i][1];

      if (bgValue && String(bgValue).trim() !== '' && String(bgValue).indexOf('data:image') === 0) {
        return createResponse({ success: true, backgroundImage: bgValue });
      } else {
        sheet.deleteRow(i + 1);
        return createResponse({ success: true, backgroundImage: null });
      }
    }
  }

  return createResponse({ success: true, backgroundImage: null });
}

function handleSaveSiteBackground(data) {
  if (data.role !== 'Админ') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  if (!data.imageData || String(data.imageData).trim() === '') {
    return createResponse({ success: false, message: 'Нет данных изображения' });
  }

  const sheet = getSheet('SiteSettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === 'backgroundImage') {
      sheet.getRange(i + 1, 2).setValue(data.imageData);
      found = true;
      break;
    }
  }

  if (!found) sheet.appendRow(['backgroundImage', data.imageData]);
  return createResponse({ success: true, message: '✅ Фон сохранён' });
}

function handleDeleteSiteBackground(data) {
  const sheet = getSheet('SiteSettings', ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();

  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i][0] === 'backgroundImage') sheet.deleteRow(i + 1);
  }

  return createResponse({ success: true, message: '✅ Фон удалён' });
}
