function handleInviteToGuild(data) {
  const guildId = data.guildId;
  const inviter = data.inviter;
  const invitee = data.invitee;

  if (!guildId || !inviter || !invitee) {
    return createResponse({ success: false, message: 'Не заполнены поля' });
  }

  if (String(inviter).toLowerCase() === String(invitee).toLowerCase()) {
    return createResponse({ success: false, message: 'Нельзя пригласить самого себя' });
  }

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let inviterRole = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(inviter).toLowerCase()) {
      inviterRole = members[i][2];
      break;
    }
  }

  if (inviterRole !== 'leader' && inviterRole !== 'officer') {
    return createResponse({ success: false, message: 'Только лидер или офицер может приглашать' });
  }

  for (let i = 1; i < members.length; i++) {
    if (String(members[i][1] || '').toLowerCase() === String(invitee).toLowerCase()) {
      return createResponse({ success: false, message: 'Игрок уже состоит в гильдии' });
    }
  }

  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();

  const activeGuild=guilds.slice(1).filter(r=>r[0]===guildId);
  if(activeGuild.length!==1||!guildActiveRow_(activeGuild[0]))return createResponse({success:false,message:'Гильдия не найдена или архивирована'});
  if(members.slice(1).filter(r=>r[0]===guildId).length>=50)return createResponse({success:false,message:'Гильдия заполнена (макс. 50)'});

  const invSheet = getSheet('GuildInvitations', ['ID', 'GuildID', 'InviterName', 'InviteeName', 'Status', 'CreatedAt', 'ExpiresAt']);
  const invitations = invSheet.getDataRange().getValues();

  for (let i = 1; i < invitations.length; i++) {
    if (invitations[i][1] === guildId && String(invitations[i][3] || '').toLowerCase() === String(invitee).toLowerCase() && invitations[i][4] === 'pending') {
      return createResponse({ success: false, message: 'Приглашение уже отправлено' });
    }
  }

  const users=getSheet('Users').getDataRange().getValues().slice(1).filter(r=>String(r[0]||'').toLowerCase()===String(invitee).toLowerCase());
  if(users.length!==1||!['Игрок','Модератор','Админ'].includes(users[0][2])||String(users[0][5]).toLowerCase()==='banned')return createResponse({success:false,message:'Приглашать можно только действующие зарегистрированные аккаунты'});
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>r[1]===guildId&&r[4]==='pending');
  const invId = 'INV_' + Utilities.getUuid();
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  invSheet.appendRow(guildHistoryRecord_(invSheet,'GuildInvitations',[invId, guildId, inviter, invitee, 'pending', now, expires]));

  let guildName = '';
  for (let i = 1; i < guilds.length; i++) {
    if (guilds[i][0] === guildId) {
      guildName = guilds[i][1];
      break;
    }
  }

  createNotification(invitee, 'guild_invite', '📨 Вас приглашают в гильдию "' + guildName + '" от ' + inviter, guildId);
  return createResponse({ success: true, message: '✅ Приглашение отправлено игроку ' + invitee });
}

function handleGetMyInvitations(data) {
  const playerName = data.playerName;
  const invSheet = getSheet('GuildInvitations', ['ID', 'GuildID', 'InviterName', 'InviteeName', 'Status', 'CreatedAt', 'ExpiresAt']);
  const invitations = invSheet.getDataRange().getValues();
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>String(r[3]||'').toLowerCase()===String(playerName).toLowerCase()&&r[4]==='pending');
  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  const guildMap = {};

  for (let i = 1; i < guilds.length; i++) {
    guildMap[guilds[i][0]] = {
      name: guilds[i][1],
      icon: guilds[i][4],
      leader: guilds[i][2],
      description: guilds[i][3]
    };
  }

  const now = new Date();
  const result = [];

  for (let i = 1; i < invitations.length; i++) {
    if (String(invitations[i][3] || '').toLowerCase() === String(playerName).toLowerCase() && invitations[i][4] === 'pending') {
      const expires = invitations[i][6] ? new Date(invitations[i][6]) : null;

      if (expires && expires < now) {
        invSheet.getRange(i + 1, 5).setValue('expired');
        continue;
      }

      const guild = guildMap[invitations[i][1]];
      result.push({
        id: invitations[i][0],
        guildId: invitations[i][1],
        guildName: guild ? guild.name : 'Неизвестно',
        guildIcon: guild ? guild.icon : '🏰',
        guildLeader: guild ? guild.leader : '',
        guildDescription: guild ? guild.description : '',
        inviter: invitations[i][2],
        createdAt: invitations[i][5] ? new Date(invitations[i][5]).toLocaleString('ru-RU') : '',
        expiresAt: expires ? expires.toLocaleString('ru-RU') : ''
      });
    }
  }

  result.sort(function(a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  return createResponse({ success: true, invitations: result });
}

function handleGetPendingGuildInvitations(data) {
  const guildId = data.guildId;
  const invSheet = getSheet('GuildInvitations', ['ID', 'GuildID', 'InviterName', 'InviteeName', 'Status', 'CreatedAt', 'ExpiresAt']);
  const invitations = invSheet.getDataRange().getValues();
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>r[1]===guildId&&r[4]==='pending');
  const now = new Date();
  const result = [];

  for (let i = 1; i < invitations.length; i++) {
    if (invitations[i][1] === guildId && invitations[i][4] === 'pending') {
      const expires = invitations[i][6] ? new Date(invitations[i][6]) : null;

      if (expires && expires < now) {
        invSheet.getRange(i + 1, 5).setValue('expired');
        continue;
      }

      result.push({
        id: invitations[i][0],
        invitee: invitations[i][3],
        inviter: invitations[i][2],
        createdAt: invitations[i][5] ? new Date(invitations[i][5]).toLocaleString('ru-RU') : '',
        expiresAt: expires ? expires.toLocaleString('ru-RU') : ''
      });
    }
  }

  return createResponse({ success: true, invitations: result });
}

function handleAcceptInvitation(data) {
  const invitationId = data.invitationId;
  const playerName = data.playerName;

  const invSheet = getSheet('GuildInvitations', ['ID', 'GuildID', 'InviterName', 'InviteeName', 'Status', 'CreatedAt', 'ExpiresAt']);
  const invitations = invSheet.getDataRange().getValues();
  if(invitations.slice(1).filter(r=>r[0]===invitationId).length!==1)return createResponse({success:false,message:'Приглашение не найдено или неоднозначно'});
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>r[0]===invitationId||String(r[3]||'').toLowerCase()===String(playerName).toLowerCase()&&r[4]==='pending');
  let invRow = -1;
  let guildId = null;

  for (let i = 1; i < invitations.length; i++) {
    if (invitations[i][0] === invitationId) {
      if (String(invitations[i][3] || '').toLowerCase() !== String(playerName).toLowerCase()) {
        return createResponse({ success: false, message: 'Это приглашение не для вас' });
      }

      if (invitations[i][4] !== 'pending') {
        return createResponse({ success: false, message: 'Приглашение уже обработано' });
      }

      const expires = invitations[i][6] ? new Date(invitations[i][6]) : null;

      if (expires && expires < new Date()) {
        invSheet.getRange(i + 1, 5).setValue('expired');
        return createResponse({ success: false, message: 'Приглашение истекло' });
      }

      invRow = i + 1;
      guildId = invitations[i][1];
      break;
    }
  }

  if (invRow === -1) return createResponse({ success: false, message: 'Приглашение не найдено' });

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();

  if (members.slice(1).some(r => String(r[1] || '').toLowerCase() === String(playerName).toLowerCase())) {
    return createResponse({ success: false, message: 'Вы уже состоите в гильдии. Сначала выйдите из неё.' });
  }

  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  const match=guilds.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(match.length!==1||!guildActiveRow_(match[0].r))return createResponse({success:false,message:'Гильдия не найдена, архивирована или неоднозначна'});
  const count=members.slice(1).filter(r=>r[0]===guildId).length;
  if(count>=50)return createResponse({success:false,message:'Гильдия заполнена'});
  const balance=prepareGuildJoinBalance_(guildId,playerName);
  if(!balance.ok)return createResponse({success:false,message:'Дублирующийся баланс DKP. Обратитесь к администратору.'});
  const requests=guildJoinRequests_(membersSheet,guildsSheet,match[0].i+1,count,balance,guildId,playerName);
  requests.push(guildCellUpdate_(invSheet,invRow,5,['accepted']));
  for(let i=1;i<invitations.length;i++){
    if(String(invitations[i][3]||'').toLowerCase()===String(playerName).toLowerCase()&&invitations[i][4]==='pending'&&invitations[i][0]!==invitationId)requests.push(guildCellUpdate_(invSheet,i+1,5,['cancelled']));
  }
  guildAtomicWrite_(requests);
  try{createNotification(invitations[invRow-1][2],'guild_invite_accepted','✅ '+playerName+' принял приглашение в гильдию "'+match[0].r[1]+'"',guildId);}catch(e){}

  try {
    const achSheet = getSheet('PlayerAchievements', ['Nickname', 'AchievementId', 'UnlockedDate']);
    const achValues = achSheet.getDataRange().getValues();
    let hasAchievement = false;

    for (let i = 1; i < achValues.length; i++) {
      if (String(achValues[i][0] || '').toLowerCase() === String(playerName).toLowerCase() && achValues[i][1] === 'guild_member') {
        hasAchievement = true;
        break;
      }
    }

    if (!hasAchievement) {
      grantAchievementReward(playerName, 'guild_member');
    }
  } catch(e) {}

  return createResponse({ success: true, message: '✅ Вы вступили в гильдию "' + match[0].r[1] + '"!' });
}

function handleRejectInvitation(data) {
  const invitationId = data.invitationId;
  const playerName = data.playerName;

  const invSheet = getSheet('GuildInvitations', ['ID', 'GuildID', 'InviterName', 'InviteeName', 'Status', 'CreatedAt', 'ExpiresAt']);
  const invitations = invSheet.getDataRange().getValues();
  if(invitations.slice(1).filter(r=>r[0]===invitationId).length!==1)return createResponse({success:false,message:'Приглашение не найдено или неоднозначно'});
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>r[0]===invitationId);

  for (let i = 1; i < invitations.length; i++) {
    if (invitations[i][0] === invitationId) {
      if (String(invitations[i][3] || '').toLowerCase() !== String(playerName).toLowerCase()) {
        return createResponse({ success: false, message: 'Это приглашение не для вас' });
      }

      if (invitations[i][4] !== 'pending') {
        return createResponse({ success: false, message: 'Приглашение уже обработано' });
      }

      invSheet.getRange(i + 1, 5).setValue('rejected');

      const inviter = invitations[i][2];
      const guildId = invitations[i][1];

      createNotification(inviter, 'guild_invite_rejected', '❌ ' + playerName + ' отклонил приглашение', guildId);
      return createResponse({ success: true, message: 'Приглашение отклонено' });
    }
  }

  return createResponse({ success: false, message: 'Приглашение не найдено' });
}

function handleCancelInvitation(data) {
  const invitationId = data.invitationId;
  const requester = data.requester;
  const guildId = data.guildId;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let requesterRole = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) {
      requesterRole = members[i][2];
      break;
    }
  }

  if (requesterRole !== 'leader' && requesterRole !== 'officer') {
    return createResponse({ success: false, message: 'Только лидер или офицер может отменять' });
  }

  const invSheet = getSheet('GuildInvitations', ['ID', 'GuildID', 'InviterName', 'InviteeName', 'Status', 'CreatedAt', 'ExpiresAt']);
  const invitations = invSheet.getDataRange().getValues();
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>r[0]===invitationId&&r[1]===guildId);

  for (let i = 1; i < invitations.length; i++) {
    if (invitations[i][0] === invitationId && invitations[i][1] === guildId && invitations[i][4] === 'pending') {
      invSheet.getRange(i + 1, 5).setValue('cancelled');
      return createResponse({ success: true, message: 'Приглашение отменено' });
    }
  }

  return createResponse({ success: false, message: 'Приглашение не найдено' });
}

