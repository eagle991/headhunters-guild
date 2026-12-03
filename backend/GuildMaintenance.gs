function handleUploadGuildEmblem(data) {
  const guildId = data.guildId;
  const emblemData = data.emblemData;
  const role = data.role;
  const playerName = data.playerName;

  if (role !== 'Админ' && role !== 'Модератор') {
    const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
    const members = membersSheet.getDataRange().getValues();
    let isLeader = false;

    for (let i = 1; i < members.length; i++) {
      if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(playerName).toLowerCase() && members[i][2] === 'leader') {
        isLeader = true;
        break;
      }
    }

    if (!isLeader) {
      return createResponse({ success: false, message: 'Только лидер может менять эмблему' });
    }
  }

  if(!guildValidEmblem_(emblemData))return createResponse({success:false,message:'Некорректная эмблема или превышен лимит 49 000 символов после сжатия.'});
  if(getSheet('Guilds').getDataRange().getValues().slice(1).filter(r=>r[0]===guildId&&guildActiveRow_(r)).length!==1)return createResponse({success:false,message:'Гильдия не найдена или неоднозначна'});
  const emblemSheet=getSheet('GuildEmblems',['GuildID','EmblemData','Date']);
  const matches=emblemSheet.getDataRange().getValues().map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(matches.length>1)return createResponse({success:false,message:'Неоднозначная эмблема'});
  const now=new Date().toISOString();
  guildAtomicWrite_([matches.length?guildCellUpdate_(emblemSheet,matches[0].i+1,2,[emblemData,now]):guildAppendRequest_(emblemSheet,[guildId,emblemData,now])]);
  return createResponse({ success: true, message: '✅ Эмблема загружена!' });
}

function handleGetGuildEmblem(data) {
  const guildId = data.guildId;
  const emblemSheet = getSheet('GuildEmblems', ['GuildID', 'EmblemData', 'Date']);
  const emblems = emblemSheet.getDataRange().getValues();

  for (let i = 1; i < emblems.length; i++) {
    if (emblems[i][0] === guildId) {
      return createResponse({ success: true, emblemData: emblems[i][1] });
    }
  }

  return createResponse({ success: true, emblemData: null });
}

function handleDeleteGuildEmblem(data) {
  const guildId = data.guildId;
  const role = data.role;
  const playerName = data.playerName;

  if (role !== 'Админ' && role !== 'Модератор') {
    const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
    const members = membersSheet.getDataRange().getValues();
    let isLeader = false;

    for (let i = 1; i < members.length; i++) {
      if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(playerName).toLowerCase() && members[i][2] === 'leader') {
        isLeader = true;
        break;
      }
    }

    if (!isLeader) {
      return createResponse({ success: false, message: 'Только лидер может удалить эмблему' });
    }
  }

  if(getSheet('Guilds').getDataRange().getValues().slice(1).filter(r=>r[0]===guildId&&guildActiveRow_(r)).length!==1)return createResponse({success:false,message:'Гильдия не найдена или архивирована'});
  const emblemSheet = getSheet('GuildEmblems', ['GuildID', 'EmblemData', 'Date']);
  const emblems = emblemSheet.getDataRange().getValues();

  for (let i = 1; i < emblems.length; i++) {
    if (emblems[i][0] === guildId) {
      emblemSheet.deleteRow(i + 1);
      return createResponse({ success: true, message: '✅ Эмблема удалена' });
    }
  }

  return createResponse({ success: false, message: 'Эмблема не найдена' });
}

function handleGetGuildActivityStatus(data) {
  const guildId = data.guildId;
  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status', 'LastLogin']);
  const users = usersSheet.getDataRange().getValues();
  const lastLoginMap = {};

  for (let i = 1; i < users.length; i++) {
    if (users[i][6]) {
      lastLoginMap[String(users[i][0]).toLowerCase()] = new Date(users[i][6]).getTime();
    }
  }

  const now = Date.now();
  const threshold = GUILD_INACTIVE_DAYS * 24 * 60 * 60 * 1000;
  let lastActivity = 0;
  let activeMembers = 0;
  let inactiveMembers = 0;
  const memberDetails = [];

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      const nick = members[i][1];
      const lastLogin = lastLoginMap[String(nick).toLowerCase()] || 0;
      const daysSinceLogin = lastLogin > 0 ? Math.floor((now - lastLogin) / (24 * 60 * 60 * 1000)) : -1;
      const isActive = (now - lastLogin) < threshold;

      if (isActive) activeMembers++;
      else inactiveMembers++;

      if (lastLogin > lastActivity) lastActivity = lastLogin;

      memberDetails.push({
        name: nick,
        role: members[i][2],
        lastLogin: lastLogin > 0 ? new Date(lastLogin).toLocaleString('ru-RU') : 'Никогда',
        daysSinceLogin: daysSinceLogin,
        isActive: isActive
      });
    }
  }

  const isInactive = activeMembers === 0 && memberDetails.length > 0;
  const daysSinceLastActivity = lastActivity > 0 ? Math.floor((now - lastActivity) / (24 * 60 * 60 * 1000)) : -1;

  return createResponse({
    success: true,
    status: {
      guildId: guildId,
      isInactive: isInactive,
      daysSinceLastActivity: daysSinceLastActivity,
      activeMembers: activeMembers,
      inactiveMembers: inactiveMembers,
      totalMembers: memberDetails.length,
      lastActivityDate: lastActivity > 0 ? new Date(lastActivity).toLocaleDateString('ru-RU') : 'Нет данных',
      members: memberDetails
    }
  });
}

function handleGetInactiveGuilds(data={}) {
  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  const usersSheet = getSheet('Users', ['Никнейм', 'Пароль', 'Роль', 'Дата', 'Email', 'Status', 'LastLogin']);
  const users = usersSheet.getDataRange().getValues();
  const lastLoginMap = {};

  for (let i = 1; i < users.length; i++) {
    if (users[i][6]) {
      lastLoginMap[String(users[i][0]).toLowerCase()] = new Date(users[i][6]).getTime();
    }
  }

  const now = Date.now();
  const threshold = GUILD_INACTIVE_DAYS * 24 * 60 * 60 * 1000;
  const inactiveGuilds = [];

  for (let i = 1; i < guilds.length; i++) {
    if (!guildActiveRow_(guilds[i])) continue;

    const guildId = guilds[i][0];
    let lastActivity = 0;
    let memberCount = 0;
    let activeCount = 0;

    for (let j = 1; j < members.length; j++) {
      if (members[j][0] === guildId) {
        memberCount++;
        const nick = members[j][1];
        const lastLogin = lastLoginMap[String(nick).toLowerCase()] || 0;

        if (lastLogin > 0) {
          if (lastLogin > lastActivity) lastActivity = lastLogin;
          if ((now - lastLogin) < threshold) activeCount++;
        }
      }
    }

    const isInactive = activeCount === 0 && memberCount > 0;

    if (isInactive) {
      const daysSince = lastActivity > 0 ? Math.floor((now - lastActivity) / (24 * 60 * 60 * 1000)) : -1;

      inactiveGuilds.push({
        id: guildId,
        name: guilds[i][1],
        leader: guilds[i][2],
        icon: guilds[i][4],
        membersCount: memberCount,
        dkp: data.viewerGuildId===guildId?Number(guilds[i][6])||0:null,
        treasurySettled: typeof guilds[i][6]==='number'&&guilds[i][6]===0,
        lastActivity: lastActivity > 0 ? new Date(lastActivity).toLocaleDateString('ru-RU') : 'Нет данных',
        daysSinceLastActivity: daysSince,
        createdAt: guilds[i][5] ? new Date(guilds[i][5]).toLocaleDateString('ru-RU') : ''
      });
    }
  }

  inactiveGuilds.sort(function(a, b) {
    const aDays = a.daysSinceLastActivity === -1 ? 9999 : a.daysSinceLastActivity;
    const bDays = b.daysSinceLastActivity === -1 ? 9999 : b.daysSinceLastActivity;
    return bDays - aDays;
  });

  return createResponse({
    success: true,
    inactiveGuilds: inactiveGuilds,
    threshold: GUILD_INACTIVE_DAYS
  });
}

// Archive rather than delete the parent guild: its historical references must remain valid.
// Called under the web request lock, after platform-admin or own-leader authorization.
function handleDisbandGuild(data) {
  const guildId=data.guildId;
  if(!guildId)return createResponse({success:false,message:'Не указан ID гильдии'});
  const gs=getSheet('Guilds'),guilds=gs.getDataRange().getValues();
  if(guilds[0][9]!=='ArchivedAt')return createResponse({success:false,message:'Сначала подготовьте схему архивирования'});
  const found=guilds.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(found.length!==1)return createResponse({success:false,message:'Гильдия не найдена или неоднозначна'});
  const g=found[0];
  if(g.r[9])return createResponse({success:true,message:'Гильдия уже архивирована',stats:{guildName:g.r[1],membersAffected:0,dkpReturned:0,returnedDetails:{}}});
  if(typeof g.r[6]!=='number'||g.r[6]!==0)return createResponse({success:false,message:'Перед архивированием урегулируйте казну. Автоматический возврат в глобальный DKP отключён.'});
  const ms=getSheet('GuildMembers'),members=ms.getDataRange().getValues();
  const current=members.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(!current.length||current.filter(x=>x.r[2]==='leader').length!==1||!current.some(x=>x.r[2]==='leader'&&String(x.r[1]).toLowerCase()===String(g.r[2]).toLowerCase()))return createResponse({success:false,message:'Нарушена целостность руководства'});
  if(guildAuctionRows_(guildId).slice(1).some(r=>r[6]==='active'||r[6]==='completed'&&r[12]!==true&&r[12]!=='true'))return createResponse({success:false,message:'Сначала завершите торги и выдайте выигранные предметы'});
  if(getSheet('GuildDKPSubmissions').getDataRange().getValues().slice(1).some(r=>r[1]===guildId&&r[8]==='pending'))return createResponse({success:false,message:'Сначала обработайте заявки DKP'});
  if(guildQueueRows_(guildId).some(r=>r[10]==='pending'))return createResponse({success:false,message:'Сначала обработайте очередь выдачи'});
  const ds=getSheet('GuildDKP'),balances=ds.getDataRange().getValues();guildCheckBoundBalances_(balances,guildId);
  // No balance is transferred, forgiven or deleted. The frozen records remain auditable.
  const inv=getSheet('GuildInvitations'),invitations=inv.getDataRange().getValues();
  guildHistoryCheckRows_('GuildInvitations',invitations,r=>r[1]===guildId&&r[4]==='pending');
  const requests=[guildCellUpdate_(gs,g.i+1,8,[0,0,new Date().toISOString()])];
  for(const x of current.slice().reverse())requests.push(guildDeleteRowRequest_(ms,x.i+1));
  for(let i=1;i<invitations.length;i++)if(invitations[i][1]===guildId&&invitations[i][4]==='pending')requests.push(guildCellUpdate_(inv,i+1,5,['cancelled']));
  guildAtomicWrite_(requests);
  for(const x of current){try{createNotification(x.r[1],'guild_disbanded','🏰 Гильдия "'+g.r[1]+'" архивирована. DKP и история сохранены без переноса.',guildId);}catch(e){}}
  return createResponse({success:true,message:'✅ Гильдия "'+g.r[1]+'" архивирована; история сохранена',stats:{guildName:g.r[1],membersAffected:current.length,dkpReturned:0,returnedDetails:{}}});
}

function handleUpdateGuild(data) {
  const guildId = data.guildId;
  const requester = data.requester;
  const newName = typeof data.newName==='string'?data.newName.trim():data.newName;
  const newDescription = data.newDescription;
  const newIcon = data.newIcon;

  if (!guildId || !requester) {
    return createResponse({ success: false, message: 'Не заполнены поля' });
  }

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let isLeader = false;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase() && members[i][2] === 'leader') {
      isLeader = true;
      break;
    }
  }

  if (!isLeader) {
    return createResponse({ success: false, message: 'Только лидер может редактировать гильдию' });
  }

  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  let guildRow = -1;
  let oldName = '';

  for (let i = 1; i < guilds.length; i++) {
    if (guilds[i][0] === guildId) {
      guildRow = i + 1;
      oldName = guilds[i][1];
      break;
    }
  }

  if (guildRow === -1) return createResponse({ success: false, message: 'Гильдия не найдена' });

  if(guilds.slice(1).filter(r=>r[0]===guildId).length!==1)return createResponse({success:false,message:'Неоднозначная гильдия'});
  const requests=[];
  if(newName!==undefined){
    if(typeof newName!=='string'||newName.length<3||newName.length>30)return createResponse({success:false,message:'Название: 3-30 символов'});
    if(guilds.slice(1).some((r,i)=>i+2!==guildRow&&String(r[1]||'').trim().toLowerCase()===newName.toLowerCase()))return createResponse({success:false,message:'Гильдия с таким именем уже существует'});
    if(newName!==oldName)requests.push(guildCellUpdate_(guildsSheet,guildRow,2,[newName]));
  }
  if(newDescription!==undefined){if(typeof newDescription!=='string'||newDescription.length>200)return createResponse({success:false,message:'Описание: не более 200 символов'});requests.push(guildCellUpdate_(guildsSheet,guildRow,4,[newDescription]));}
  if(newIcon!==undefined){if(!guildValidIcon_(newIcon))return createResponse({success:false,message:'Некорректная иконка'});requests.push(guildCellUpdate_(guildsSheet,guildRow,5,[newIcon]));}
  if(requests.length)guildAtomicWrite_(requests);

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      const memberName = members[i][1];
      if (String(memberName).toLowerCase() !== String(requester).toLowerCase()) {
        let msg = '📝 Гильдия обновлена лидером ' + requester;
        if (newName && newName !== oldName) msg += '\n🏷️ Новое название: ' + newName;
        try{createNotification(memberName, 'guild_updated', msg, guildId);}catch(e){}
      }
    }
  }

  return createResponse({ success: true, message: '✅ Гильдия обновлена' });
}

function handleDeleteGuild(data) {
  const guildId = data.guildId;
  const requester = data.requester;

  if (!guildId || !requester) {
    return createResponse({ success: false, message: 'Не заполнены поля' });
  }

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let isLeader = false;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase() && members[i][2] === 'leader') {
      isLeader = true;
      break;
    }
  }

  if (!isLeader) {
    return createResponse({ success: false, message: 'Только лидер может удалить гильдию' });
  }

  return handleDisbandGuild({ guildId: guildId, adminName: requester });
}

function handleGetGuildMembersList(data) {
  const guildId = data.guildId;
  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  const result = [];

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      result.push({ name: members[i][1], role: members[i][2] });
    }
  }

  return createResponse({ success: true, members: result });
}

