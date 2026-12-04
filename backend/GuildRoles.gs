function handleTransferGuildLeadership(data) {
  const guildId = data.guildId;
  const currentLeader = data.currentLeader;
  const newLeader = data.newLeader;

  if (!guildId || !currentLeader || !newLeader) {
    return createResponse({ success: false, message: 'Не заполнены поля' });
  }

  if (String(currentLeader).toLowerCase() === String(newLeader).toLowerCase()) {
    return createResponse({ success: false, message: 'Нельзя передать лидерство самому себе' });
  }

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let currentLeaderRow = -1;
  let newLeaderRow = -1;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      if (String(members[i][1] || '').toLowerCase() === String(currentLeader).toLowerCase()) {
        if (members[i][2] !== 'leader') {
          return createResponse({ success: false, message: 'Вы не являетесь лидером' });
        }
        currentLeaderRow = i + 1;
      }
      if (String(members[i][1] || '').toLowerCase() === String(newLeader).toLowerCase()) {
        newLeaderRow = i + 1;
      }
    }
  }

  if (currentLeaderRow === -1) return createResponse({ success: false, message: 'Вы не состоите в этой гильдии' });
  if (newLeaderRow === -1) return createResponse({ success: false, message: 'Игрок не состоит в гильдии' });

  const guildsSheet=getSheet('Guilds');const guilds=guildsSheet.getDataRange().getValues();
  const gi=guilds.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(gi.length!==1||String(gi[0].r[2]).toLowerCase()!==String(currentLeader).toLowerCase()||members.slice(1).filter(r=>r[0]===guildId&&r[2]==='leader').length!==1||!guildMembership_(newLeader)||guildMembership_(newLeader)[0]!==guildId) return createResponse({success:false,message:'Нарушена целостность состава'});
  guildAtomicWrite_([guildCellUpdate_(membersSheet,currentLeaderRow,3,['member']),guildCellUpdate_(membersSheet,currentLeaderRow,5,['[]']),guildCellUpdate_(membersSheet,newLeaderRow,3,['leader']),guildCellUpdate_(membersSheet,newLeaderRow,5,['[]']),guildCellUpdate_(guildsSheet,gi[0].i+1,3,[String(members[newLeaderRow-1][1])])]);

  createNotification(newLeader, 'guild_leadership', '👑 Вам передали лидерство в гильдии!', guildId);
  return createResponse({ success: true, message: '✅ Лидерство передано игроку ' + newLeader });
}

function handlePromoteToOfficer(data) {
  const guildId = data.guildId;
  const requester = data.requester;
  const targetPlayer = data.targetPlayer;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let requesterRole = null;
  let targetRow = -1;
  let targetRole = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      if (String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) requesterRole = members[i][2];
      if (String(members[i][1] || '').toLowerCase() === String(targetPlayer).toLowerCase()) {
        targetRow = i + 1;
        targetRole = members[i][2];
      }
    }
  }

  if (requesterRole !== 'leader') {
    return createResponse({ success: false, message: 'Только лидер может назначать офицеров' });
  }

  if (targetRow === -1) return createResponse({ success: false, message: 'Игрок не состоит в гильдии' });
  if (targetRole === 'leader') return createResponse({ success: false, message: 'Нельзя назначить офицером лидера' });
  if (targetRole === 'officer') return createResponse({ success: false, message: 'Игрок уже является офицером' });

  guildAtomicWrite_([guildCellUpdate_(membersSheet,targetRow,3,['officer']),guildCellUpdate_(membersSheet,targetRow,5,['[]'])]);
  createNotification(targetPlayer, 'guild_promotion', '⭐ Вас назначили офицером гильдии!', guildId);
  return createResponse({ success: true, message: '✅ ' + targetPlayer + ' назначен офицером' });
}

function handleDemoteFromOfficer(data) {
  const guildId = data.guildId;
  const requester = data.requester;
  const targetPlayer = data.targetPlayer;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let requesterRole = null;
  let targetRow = -1;
  let targetRole = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      if (String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) requesterRole = members[i][2];
      if (String(members[i][1] || '').toLowerCase() === String(targetPlayer).toLowerCase()) {
        targetRow = i + 1;
        targetRole = members[i][2];
      }
    }
  }

  if (requesterRole !== 'leader') {
    return createResponse({ success: false, message: 'Только лидер может снимать офицеров' });
  }

  if (targetRow === -1) return createResponse({ success: false, message: 'Игрок не состоит в гильдии' });
  if (targetRole !== 'officer') return createResponse({ success: false, message: 'Игрок не является офицером' });

  guildAtomicWrite_([guildCellUpdate_(membersSheet,targetRow,3,['member']),guildCellUpdate_(membersSheet,targetRow,5,['[]'])]);
  createNotification(targetPlayer, 'guild_demotion', '📉 Вас сняли с должности офицера', guildId);
  return createResponse({ success: true, message: '✅ ' + targetPlayer + ' снят с должности офицера' });
}

function handleKickFromGuild(data) {
  const guildId = data.guildId;
  const requester = data.requester;
  const targetPlayer = data.targetPlayer;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let requesterRole = null;
  let targetRow = -1;
  let targetRole = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      if (String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) requesterRole = members[i][2];
      if (String(members[i][1] || '').toLowerCase() === String(targetPlayer).toLowerCase()) {
        targetRow = i + 1;
        targetRole = members[i][2];
      }
    }
  }

  if (requesterRole !== 'leader' && requesterRole !== 'officer') {
    return createResponse({ success: false, message: 'Только лидер или офицер может исключать' });
  }

  if (targetRow === -1) return createResponse({ success: false, message: 'Игрок не состоит в гильдии' });
  if (targetRole === 'leader') return createResponse({ success: false, message: 'Нельзя исключить лидера' });
  if (targetRole === 'officer' && requesterRole !== 'leader') {
    return createResponse({ success: false, message: 'Офицера может исключить только лидер' });
  }

  const target=guildMembership_(targetPlayer);
  if(!target||target[0]!==guildId)return createResponse({success:false,message:'Неоднозначное членство игрока'});
  const obligation=guildDepartureBlocker_(guildId,target[1]);
  if(obligation)return createResponse({success:false,message:obligation});
  guildAtomicWrite_(guildLeaveRequests_(membersSheet,members,targetRow,guildId));
  try{createNotification(targetPlayer,'guild_kick','🚫 Вас исключили из гильдии',guildId);}catch(e){}
  return createResponse({ success: true, message: '✅ ' + targetPlayer + ' исключён из гильдии' });
}

