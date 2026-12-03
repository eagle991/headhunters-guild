function handleGetAllUsers() {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const values = sheet.getDataRange().getValues();
  const users = [];
  for (let i = 1; i < values.length; i++) {
    users.push({
      nickname: values[i][0], role: values[i][2],
      date: values[i][3] ? new Date(values[i][3]).toLocaleDateString('ru-RU') : '',
      email: values[i][4] || '', status: values[i][5] || 'active'
    });
  }
  return createResponse({ success: true, users: users });
}

function handleSetUserRole(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  if (!['Игрок', 'Модератор', 'Админ', GUEST_ROLE].includes(data.newRole)) {
    return createResponse({ success: false, message: 'Недопустимая роль' });
  }
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      sheet.getRange(i + 1, 3).setValue(data.newRole);
      return createResponse({ success: true, message: 'Роль изменена' });
    }
  }
  return createResponse({ success: false, message: 'Не найден' });
}

function accountCreationStamp_(value) {
  if (!value) return '';
  const ms = new Date(value).getTime();
  return Number.isSafeInteger(ms) && ms > 0 ? String(ms) : '';
}

function handleDeleteUser(data) {
  const sheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  if (data.role !== 'Админ' && data.role !== 'Модератор') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }
  const values = sheet.getDataRange().getValues();
  const matches = values.slice(1).filter(r => String(r[0] || '').toLowerCase() === String(data.nickname || '').toLowerCase());
  if (!data.nickname || matches.length !== 1) return createResponse({success:false,message:'Аккаунт не найден или неоднозначен'});
  if(values[0]&&values[0][7]==='AccountUUID')return createResponse({success:false,message:'Физическое удаление временно отключено до завершения миграции истории. Используйте блокировку аккаунта.'});
  const target = matches[0];
  const userRole = target[2];
  if (data.role === 'Модератор' && (userRole === 'Админ' || userRole === 'Модератор')) {
    return createResponse({ success: false, message: 'Нельзя' });
  }
  if (data.role === 'Админ') {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
        revokeUserSessions_(values[i][0]);
        sheet.deleteRow(i + 1);
        break;
      }
    }
    deleteUserRelatedData(data.nickname);
    return createResponse({ success: true, message: 'Удалён' });
  }
  if (data.role === 'Модератор') {
    const rs = getSheet('DeletionRequests', ['ID', 'Nickname', 'RequestedBy', 'Reason', 'Status', 'Date']);
    const stamp = accountCreationStamp_(target[3]);
    if (!stamp) return createResponse({success:false,message:'Дата регистрации не определена'});
    rs.appendRow(['DEL_' + Utilities.getUuid(), target[0], data.requestedBy, 'Запрос от модератора [account:' + stamp + ']', 'pending', new Date()]);
    try {
      const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
      const users = usersSheet.getDataRange().getValues();
      for (let i = 1; i < users.length; i++) {
        if (users[i][2] === 'Админ') {
          createNotification(users[i][0], 'admin_deletion_request', '🗑️ Заявка на удаление ' + data.nickname + ' от ' + data.requestedBy, 'delete_' + data.nickname);
        }
      }
    } catch(e) {}
    return createResponse({ success: true, message: 'Заявка отправлена' });
  }
  return createResponse({ success: false, message: 'Ошибка' });
}

function handleGetDeletionRequests() {
  const sheet = getSheet('DeletionRequests', ['ID', 'Nickname', 'RequestedBy', 'Reason', 'Status', 'Date']);
  const values = sheet.getDataRange().getValues();
  const requests = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][4] === 'pending') {
      requests.push({
        id: values[i][0], nickname: values[i][1], requestedBy: values[i][2],
        reason: String(values[i][3]).replace(/ \[account:\d+\]$/, ''),
        date: values[i][5] ? new Date(values[i][5]).toLocaleString('ru-RU') : ''
      });
    }
  }
  return createResponse({ success: true, requests: requests });
}

function handleApproveDeletion(data) {
  const rs = getSheet('DeletionRequests', ['ID', 'Nickname', 'RequestedBy', 'Reason', 'Status', 'Date']);
  const values = rs.getDataRange().getValues();
  let request = null, rowIndex = -1;
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.requestId) {
      request = values[i];
      rowIndex = i + 1;
      break;
    }
  }
  if (!request) return createResponse({ success: false, message: 'Не найдена' });
  if (request[4] !== 'pending') return createResponse({success:false,message:'Заявка уже обработана'});
  const nickname = request[1];
  const us = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status']);
  const uv = us.getDataRange().getValues();
  const matches = uv.slice(1).map((r,i)=>({r,i:i+2})).filter(x=>String(x.r[0] || '').toLowerCase()===String(nickname || '').toLowerCase());
  const binding = String(request[3] || '').match(/ \[account:(\d+)\]$/);
  if (!nickname || matches.length !== 1 || !binding || accountCreationStamp_(matches[0].r[3]) !== binding[1] || ['Админ','Модератор'].includes(matches[0].r[2])) {
    return createResponse({success:false,message:'Аккаунт изменился или заявка устарела. Отклоните заявку и создайте новую.'});
  }
  if(uv[0]&&uv[0][7]==='AccountUUID')return createResponse({success:false,message:'Физическое удаление временно отключено до завершения миграции истории.'});
  revokeUserSessions_(matches[0].r[0]);
  us.deleteRow(matches[0].i);
  deleteUserRelatedData(nickname);
  rs.getRange(rowIndex, 5).setValue('approved');
  rs.getRange(rowIndex, 6).setValue(new Date());
  return createResponse({ success: true, message: 'Удалён' });
}

function handleRejectDeletion(data) {
  const sheet = getSheet('DeletionRequests', ['ID', 'Nickname', 'RequestedBy', 'Reason', 'Status', 'Date']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.requestId) {
      if (values[i][4] !== 'pending') return createResponse({success:false,message:'Заявка уже обработана'});
      sheet.getRange(i + 1, 5).setValue('rejected');
      return createResponse({ success: true, message: 'Отклонена' });
    }
  }
  return createResponse({ success: false, message: 'Не найдена' });
}

