// ============================================================
// 🎯 НАВЫКИ
// ============================================================

function handleGetSkills() {
  const sheet = getSheet('Skills', ['Название', 'Создан админом', 'Редкость', 'Цвет']);
  initDefaultSkills();
  const values = sheet.getDataRange().getValues();
  const skills = [];
  for (let i = 1; i < values.length; i++) {
    skills.push({
      name: values[i][0],
      isAdminCreated: values[i][1],
      rarity: values[i][2] || 'common',
      color: values[i][3] || 'Белый'
    });
  }
  return createResponse({ success: true, skills: skills });
}

function handleGetSkillsWithRarity() { return handleGetSkills(); }

function handleAddSkill(data) {
  const sheet = getSheet('Skills', ['Название', 'Создан админом', 'Редкость', 'Цвет']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.skillName).toLowerCase()) {
      return createResponse({ success: false, message: 'Уже есть' });
    }
  }
  sheet.appendRow([data.skillName, true, 'common', 'Белый']);
  return createResponse({ success: true, message: 'Добавлен' });
}

function handleRemoveSkill(data) {
  const sheet = getSheet('Skills', ['Название', 'Создан админом', 'Редкость', 'Цвет']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.skillName) {
      if (!values[i][1]) return createResponse({ success: false, message: 'Нельзя' });
      sheet.deleteRow(i + 1);
      return createResponse({ success: true, message: 'Удален' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleSetSkillRarity(data) {
  const sheet = getSheet('Skills', ['Название', 'Создан админом', 'Редкость', 'Цвет']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.skillName) {
      sheet.getRange(i + 1, 3).setValue(data.rarity);
      return createResponse({ success: true, message: 'Редкость установлена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдено' });
}

function handleSetSkillColor(data) {
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }
  const sheet = getSheet('Skills', ['Название', 'Создан админом', 'Редкость', 'Цвет']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.skillName) {
      sheet.getRange(i + 1, 4).setValue(data.color);
      return createResponse({ success: true, message: 'Цвет установлен: ' + data.color });
    }
  }
  return createResponse({ success: false, message: 'Навык не найден' });
}

function handleSavePlayerSkills(data) {
  const sheet = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  let found = false;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      found = true;
      sheet.getRange(i + 1, 2, 1, 3).setValues([[JSON.stringify(data.skills), 'pending', new Date()]]);
      break;
    }
  }
  if (!found) sheet.appendRow([data.nickname, JSON.stringify(data.skills), 'pending', new Date()]);
  try {
    const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
    const users = usersSheet.getDataRange().getValues();
    for (let i = 1; i < users.length; i++) {
      if (users[i][2] === 'Админ' || users[i][2] === 'Модератор') {
        createNotification(users[i][0], 'admin_skills_pending', '🎯 Новая заявка навыков от ' + data.nickname, 'skills_' + data.nickname);
      }
    }
  } catch(e) {}
  return createResponse({ success: true, message: 'Отправлено' });
}

function handleGetPlayerSkills(data) {
  const sheet = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      return createResponse({
        success: true,
        data: {
          skills: values[i][1] ? JSON.parse(values[i][1]) : [],
          status: values[i][2]
        }
      });
    }
  }
  return createResponse({ success: false, message: 'Не найдено' });
}

function handleGetPendingSkills() {
  const sheet = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  const pending = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][2] === 'pending') {
      pending.push({
        nickname: values[i][0],
        skills: values[i][1] ? JSON.parse(values[i][1]) : []
      });
    }
  }
  return createResponse({ success: true, players: pending });
}

function handleApproveSkills(data) {
  const sheet = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 3).setValue('approved');
      return createResponse({ success: true, message: 'Подтверждено' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function handleRejectSkills(data) {
  const sheet = getSheet('PlayerSkills', ['Никнейм', 'Навыки', 'Статус', 'Дата']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 3).setValue('rejected');
      return createResponse({ success: true, message: 'Отклонено' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

