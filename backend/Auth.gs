// ============================================================
// 🔐 АВТОРИЗАЦИЯ
// ============================================================

function handleGetVersion() {
  return createResponse({ success: true, version: APP_VERSION, timestamp: new Date().getTime() });
}

function handleGetSiteFeatures() {
  const sheet = getSheet('SiteFeatures', ['Feature', 'Enabled', 'Description']);
  const values = sheet.getDataRange().getValues();
  const features = [];
  for (let i = 1; i < values.length; i++) {
    features.push({
      name: values[i][0],
      enabled: values[i][1] === true || values[i][1] === 'true',
      description: values[i][2] || ''
    });
  }
  return createResponse({ success: true, features: features });
}

function handleToggleSiteFeature(data) {
  const sheet = getSheet('SiteFeatures', ['Feature', 'Enabled', 'Description']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).toLowerCase() === String(data.featureName).toLowerCase()) {
      sheet.getRange(i + 1, 2).setValue(data.enabled);
      return createResponse({ success: true, message: data.enabled ? '✅ Включено' : '⚠️ Выключено' });
    }
  }
  return createResponse({ success: false, message: 'Функция не найдена' });
}

function handleRegister(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const { nickname, password, roleKey } = data;
  if (!validRegistration_(nickname, password)) return createResponse({ success: false, message: 'Заполните поля' });
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(nickname).toLowerCase()) {
      return createResponse({ success: false, message: 'Позывной занят!' });
    }
  }
  let role = 'Игрок';
  role = roleFromKey_(roleKey);
  identityAppendRow_(sheet,values,[nickname, encodePassword_(password), role, new Date(), '', 'active'],'Users');
  initDefaultSkills();
  logAction('register', nickname, 'Роль: ' + role);
  return createResponse({ success: true, message: 'Добро пожаловать, ' + role + '!', role: role, sessionToken: issueSession_(nickname) });
}

function handleRegisterGuest(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const { nickname, password } = data;
  if (!validRegistration_(nickname, password)) return createResponse({ success: false, message: 'Заполните поля' });
  if (nickname.length < 3 || nickname.length > 20) return createResponse({ success: false, message: 'Ник: 3-20 символов' });
  if (password.length < 4) return createResponse({ success: false, message: 'Пароль: минимум 4 символа' });
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(nickname).toLowerCase()) {
      return createResponse({ success: false, message: 'Позывной занят!' });
    }
  }
  identityAppendRow_(sheet,values,[nickname, encodePassword_(password), GUEST_ROLE, new Date(), '', 'active'],'Users');
  logAction('register_guest', nickname, 'Гостевая регистрация');
  return createResponse({ success: true, message: 'Добро пожаловать, Гость!', role: GUEST_ROLE, sessionToken: issueSession_(nickname) });
}

function handleLogin(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status', 'LastLogin']);
  const { nickname, password } = data;
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    const rowNick = String(values[i][0] || '').toLowerCase();
    const rowPass = String(values[i][1] || '');
    if (rowNick === String(nickname).toLowerCase() && verifyPassword_(password, rowPass)) {
      const status = values[i][5] || 'active';
      if (String(status).toLowerCase() === 'banned') {
        return createResponse({ success: false, message: '🚫 Ваш аккаунт заблокирован.' });
      }
      if (!rowPass.startsWith('rfh1$')) sheet.getRange(i + 1, 2).setValue(encodePassword_(password));
      try {
        sheet.getRange(i + 1, 7).setValue(new Date());
      } catch(e) {
        console.error('Ошибка обновления LastLogin:', e);
      }
      logAction('login', nickname, 'Роль: ' + values[i][2]);
      try { handleAddXP({ nickname: nickname, amount: 20, reason: 'Ежедневный вход' }); } catch(e) {}
      return createResponse({ success: true, message: 'Успешно', role: values[i][2], sessionToken: issueSession_(values[i][0]) });
    }
  }
  return createResponse({ success: false, message: 'Ошибка идентификации' });
}

function handleBanUser(data) {
  if (data.role !== 'Админ') return createResponse({ success: false, message: 'Только админ' });
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      if (values[i][2] === 'Админ' || values[i][2] === 'Модератор') {
        return createResponse({ success: false, message: 'Нельзя' });
      }
      revokeUserSessions_(values[i][0]);
      sheet.getRange(i + 1, 6).setValue('banned');
      cancelAllActiveBids(data.nickname);
      return createResponse({ success: true, message: '🚫 ' + data.nickname + ' заблокирован' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleUnbanUser(data) {
  if (data.role !== 'Админ') return createResponse({ success: false, message: 'Только админ' });
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 6).setValue('active');
      return createResponse({ success: true, message: '✅ ' + data.nickname + ' разблокирован' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleGetUserEmail(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      return createResponse({ success: true, email: values[i][4] || '' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleSaveUserEmail(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 5).setValue(data.email || '');
      return createResponse({ success: true, message: 'Email сохранён' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}
