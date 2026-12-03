// ============================================================
// 🏰 ГИЛЬДИИ — ОСНОВНЫЕ ФУНКЦИИ
// ============================================================

function handleCreateGuild(data) {
  const guildName = typeof data.guildName==='string'?data.guildName.trim():'';
  const leader = data.leader;
  const description = data.description===undefined?'':data.description;
  const icon = data.icon||'🏰';
  const emblemData = data.emblemData;

  if (!guildName || !leader) {
    return createResponse({ success: false, message: 'Заполните все поля' });
  }

  if (typeof description!=='string'||description.length>200||!guildValidIcon_(icon)||emblemData&&!guildValidEmblem_(emblemData)) return createResponse({success:false,message:'Некорректное описание, иконка или эмблема'});

  if (guildName.length < 3 || guildName.length > 30) {
    return createResponse({ success: false, message: 'Название: 3-30 символов' });
  }

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();

  for (let i = 1; i < members.length; i++) {
    if (String(members[i][1] || '').toLowerCase() === String(leader).toLowerCase()) {
      return createResponse({ success: false, message: 'Вы уже состоите в гильдии' });
    }
  }

  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();

  for (let i = 1; i < guilds.length; i++) {
    if (String(guilds[i][1] || '').trim().toLowerCase() === guildName.toLowerCase()) {
      return createResponse({ success: false, message: 'Гильдия с таким именем уже существует' });
    }
  }

  const guildId = 'GUILD_' + Utilities.getUuid();
  const now = new Date().toISOString();
  if(guilds.slice(1).some(r=>r[0]===guildId))throw new Error('Duplicate guild ID');
  const guildDkpSheet=getSheet('GuildDKP',['Nickname','GuildID','Balance','History']);
  const guildSettingsSheet=getSheet('GuildSettings',['GuildID','Key','Value']);
  const defaultSettings={dkp_per_event:100,allow_negative_balance:false,auto_promote_threshold:1000,guild_auction_enabled:true,require_screenshots:true};
  const requests=[guildAppendRequest_(guildsSheet,[guildId,guildName,leader,description,icon,now,0,1,0]),
    guildAppendRequest_(membersSheet,guildAccountBoundRecord_(membersSheet,'GuildMembers',[guildId,leader,'leader',now])),
    guildAppendRequest_(guildDkpSheet,guildAccountBoundRecord_(guildDkpSheet,'GuildDKP',[leader,guildId,0,'[]']))];
  for(const key of Object.keys(defaultSettings))requests.push(guildAppendRequest_(guildSettingsSheet,[guildId,key,JSON.stringify(defaultSettings[key])]));
  if(emblemData)requests.push(guildAppendRequest_(getSheet('GuildEmblems',['GuildID','EmblemData','Date']),[guildId,emblemData,now]));
  guildAtomicWrite_(requests);

  try {
    const achSheet = getSheet('PlayerAchievements', ['Nickname', 'AchievementId', 'UnlockedDate']);
    const achValues = achSheet.getDataRange().getValues();
    let hasAchievement = false;

    for (let i = 1; i < achValues.length; i++) {
      if (String(achValues[i][0] || '').toLowerCase() === String(leader).toLowerCase() && achValues[i][1] === 'guild_founder') {
        hasAchievement = true;
        break;
      }
    }

    if (!hasAchievement) {
      grantAchievementReward(leader, 'guild_founder');
    }
  } catch(e) {}

  try{logAction('create_guild', leader, 'Создана гильдия: ' + guildName + ' (ID: ' + guildId + ') БЕСПЛАТНО');}catch(e){}
  return createResponse({ success: true, message: '🏰 Гильдия "' + guildName + '" создана бесплатно!', guildId: guildId });
}

function handleGetGuilds(data={}) {
  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  const emblemSheet = getSheet('GuildEmblems', ['GuildID', 'EmblemData', 'Date']);
  const emblems = emblemSheet.getLastRow() > 1 ? emblemSheet.getDataRange().getValues() : [];
  const emblemMap = {};

  for (let i = 1; i < emblems.length; i++) {
    emblemMap[emblems[i][0]] = emblems[i][1];
  }

  const result = [];

  for (let i = 1; i < guilds.length; i++) {
    if (!guildActiveRow_(guilds[i])) continue;
    result.push({
      id: guilds[i][0],
      name: guilds[i][1],
      leader: guilds[i][2],
      description: guilds[i][3],
      icon: guilds[i][4],
      createdAt: guilds[i][5] ? new Date(guilds[i][5]).toLocaleDateString('ru-RU') : '',
      dkp: data.viewerGuildId===guilds[i][0] ? Number(guilds[i][6]) || 0 : null,
      membersCount: Number(guilds[i][7]) || 0,
      totalRating: Number(guilds[i][8]) || 0,
      emblemData: emblemMap[guilds[i][0]] || null
    });
  }

  result.sort(function(a, b) { return b.totalRating - a.totalRating; });
  return createResponse({ success: true, guilds: result });
}

function handleGetGuildInfo(data) {
  const guildId = data.guildId;
  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  let guild = null;

  for (let i = 1; i < guilds.length; i++) {
    if (guilds[i][0] === guildId && guildActiveRow_(guilds[i])) {
      guild = {
        id: guilds[i][0],
        name: guilds[i][1],
        leader: guilds[i][2],
        description: guilds[i][3],
        icon: guilds[i][4],
        createdAt: guilds[i][5] ? new Date(guilds[i][5]).toLocaleDateString('ru-RU') : '',
        dkp: data.viewerGuildId===guilds[i][0] ? Number(guilds[i][6]) || 0 : null,
        membersCount: Number(guilds[i][7]) || 0,
        totalRating: Number(guilds[i][8]) || 0
      };
      break;
    }
  }

  if (!guild) return createResponse({ success: false, message: 'Гильдия не найдена' });

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  const guildMembers = [];

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId) {
      const stats = getPlayerStats(members[i][1]);
      guildMembers.push({
        name: members[i][1],
        role: members[i][2],
        joinedAt: members[i][3] ? new Date(members[i][3]).toLocaleDateString('ru-RU') : '',
        bm: stats.bm,
        level: stats.level
      });
    }
  }

  guildMembers.sort(function(a, b) {
    const roleOrder = { 'leader': 0, 'officer': 1, 'member': 2 };
    if (roleOrder[a.role] !== roleOrder[b.role]) return roleOrder[a.role] - roleOrder[b.role];
    return b.bm - a.bm;
  });

  const totalRating = guildMembers.reduce(function(sum, m) { return sum + (m.bm || 0); }, 0);

  for (let i = 1; i < guilds.length; i++) {
    if (guilds[i][0] === guildId && guildActiveRow_(guilds[i])) {
      guildsSheet.getRange(i + 1, 9).setValue(totalRating);
      break;
    }
  }

  const emblemSheet = getSheet('GuildEmblems', ['GuildID', 'EmblemData', 'Date']);
  const emblems = emblemSheet.getLastRow() > 1 ? emblemSheet.getDataRange().getValues() : [];

  for (let i = 1; i < emblems.length; i++) {
    if (emblems[i][0] === guildId) {
      guild.emblemData = emblems[i][1];
      break;
    }
  }

  return createResponse({ success: true, guild: guild, members: guildMembers, totalRating: totalRating });
}

function handleJoinGuild(data) {
  const guildId = data.guildId;
  const playerName = data.playerName;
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
  if(count>=50)return createResponse({success:false,message:'Гильдия заполнена (макс. 50)'});
  const balance=prepareGuildJoinBalance_(guildId,playerName);
  if(!balance.ok)return createResponse({success:false,message:'Дублирующийся баланс DKP. Обратитесь к администратору.'});
  guildAtomicWrite_(guildJoinRequests_(membersSheet,guildsSheet,match[0].i+1,count,balance,guildId,playerName));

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

  try{logAction('join_guild',playerName,'Вступил в гильдию: '+guildId);}catch(e){}
  return createResponse({ success: true, message: '✅ Вы вступили в гильдию!' });
}

function handleLeaveGuild(data) {
  const playerName = data.playerName;
  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  const member=guildMembership_(playerName);
  if(!member)return createResponse({success:false,message:'Не найдено однозначное членство в гильдии'});
  if(member[2]==='leader')return createResponse({success:false,message:'Лидер не может выйти. Передайте лидерство.'});
  const guildId=member[0];
  const matches=members.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId&&String(x.r[1]).toLowerCase()===String(playerName).toLowerCase());
  if(matches.length!==1)return createResponse({success:false,message:'Неоднозначное членство'});
  const obligation=guildDepartureBlocker_(guildId,member[1]);
  if(obligation)return createResponse({success:false,message:obligation});
  guildAtomicWrite_(guildLeaveRequests_(membersSheet,members,matches[0].i+1,guildId));

  return createResponse({ success: true, message: '✅ Вы вышли из гильдии' });
}

function handleDonateToGuild(data) {
  const {guildId,playerName,amount}=data;
  if(!validSettingNumber_(amount,0.01,1000000000,false))return createResponse({success:false,message:'Неверная сумма'});
  const member=guildMembership_(playerName);if(!member||member[0]!==guildId)return createResponse({success:false,message:'Не ваша гильдия'});
  const op=guildFinancialOperation_(data,'donateToGuild',member,member,amount,'Пожертвование');
  if(op.replayed)return guildFinancialSuccess_(op,'DKP уже пожертвованы');
  const ds=getSheet('GuildDKP');const rows=ds.getDataRange().getValues();guildCheckBoundBalances_(rows,guildId);const found=rows.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[1]===guildId&&String(x.r[0]).toLowerCase()===playerName.toLowerCase());
  const gs=getSheet('Guilds');const guild=gs.getDataRange().getValues().map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(found.length!==1||guild.length!==1)return createResponse({success:false,message:'Неоднозначный баланс'});
  const x=found[0],g=guild[0],bal=x.r[2],treasury=g.r[6];
  if(!guildActiveRow_(g.r)||typeof bal!=='number'||typeof treasury!=='number'||!Number.isFinite(bal)||!Number.isFinite(treasury)||treasury<0||!Number.isFinite(treasury+amount)||bal<amount||bal-amount>=bal||treasury+amount<=treasury)return createResponse({success:false,message:'Недостаточно гильдейских DKP'});
  let h;try{h=guildDkpHistoryRead_(x.r);}catch(e){return createResponse({success:false,message:'Повреждена история'});}
  if(!Array.isArray(h))return createResponse({success:false,message:'Повреждена история'});
  const now=new Date().toISOString();h.push({type:'guild_donation',amount:-amount,guildId,date:now,operationId:op.id});
  const t=getSheet('GuildTransactions',['GuildID','PlayerName','Amount','Type','Date','Reason']);
  guildAtomicWrite_([...guildDkpHistoryRequests_(ds,x.i+1,x.r,bal-amount,h),guildCellUpdate_(gs,g.i+1,7,[treasury+amount]),guildLedgerAppend_(t,'GuildTransactions',[guildId,playerName,amount,'donation',now,'Пожертвование']),op.request]);
  return guildFinancialSuccess_(op,'DKP пожертвованы в казну гильдии');
}

// Transfer existing treasury funds, not a new DKP award. The receipt, treasury,
// balance, and transaction are committed together under the request lock.
function handleDistributeGuildTreasury(data){
  const {guildId,requester,targetPlayer,amount}=data;
  const reason=typeof data.reason==='string'?data.reason.trim():'';
  if(!validSettingNumber_(amount,0,1000000000,false)||amount===0||!reason||reason.length>1000)return createResponse({success:false,message:'Укажите корректную сумму и причину'});
  const actor=guildMembership_(requester),target=guildMembership_(targetPlayer);
  if(!actor||actor[0]!==guildId||actor[2]!=='leader')return createResponse({success:false,message:'Только глава своей гильдии может распределять казну'});
  if(!target||target[0]!==guildId)return createResponse({success:false,message:'Получатель не состоит в гильдии'});
  const op=guildFinancialOperation_(data,'distributeGuildTreasury',actor,target,amount,reason);
  if(op.replayed)return guildFinancialSuccess_(op,'Средства казны уже выданы');
  if(!guildRoster_(guildId).includes(String(target[1])))return createResponse({success:false,message:'Получатель не является активным участником'});
  const gs=getSheet('Guilds'),guilds=gs.getDataRange().getValues(),found=guilds.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(found.length!==1||!guildActiveRow_(found[0].r)||String(found[0].r[2]).toLowerCase()!==String(actor[1]).toLowerCase())return createResponse({success:false,message:'Нарушена целостность гильдии'});
  const g=found[0],treasury=g.r[6];
  if(typeof treasury!=='number'||!Number.isFinite(treasury)||treasury<amount)return createResponse({success:false,message:'Недостаточно DKP в казне'});
  const ds=getSheet('GuildDKP'),rows=ds.getDataRange().getValues();guildCheckBoundBalances_(rows,guildId);
  const balances=rows.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[1]===guildId&&String(x.r[0]).toLowerCase()===String(target[1]).toLowerCase());
  if(balances.length!==1)return createResponse({success:false,message:'Неоднозначный баланс'});
  const x=balances[0],balance=x.r[2],next=balance+amount,remaining=treasury-amount;
  if(typeof balance!=='number'||!Number.isFinite(next)||next<=balance||remaining>=treasury)return createResponse({success:false,message:'Некорректная точность баланса'});
  let history;try{history=guildDkpHistoryRead_(x.r);}catch(e){return createResponse({success:false,message:'Повреждена история DKP'});}
  if(!Array.isArray(history))return createResponse({success:false,message:'Повреждена история DKP'});
  const now=new Date().toISOString();history.push({type:'guild_treasury_distribution',amount,reason,adjustedBy:actor[1],operationId:op.id,date:now});
  const t=getSheet('GuildTransactions',['GuildID','PlayerName','Amount','Type','Date','Reason']);
  guildAtomicWrite_([...guildDkpHistoryRequests_(ds,x.i+1,x.r,next,history),guildCellUpdate_(gs,g.i+1,7,[remaining]),guildLedgerAppend_(t,'GuildTransactions',[guildId,target[1],amount,'treasury_distribution',now,reason]),op.request]);
  try{createNotification(target[1],'guild_dkp_change','💰 Вам выдано из казны: '+amount+' DKP',guildId);}catch(e){}
  return guildFinancialSuccess_(op,'Средства казны выданы');
}

function handleGetGuildTransactions(data) {
  const guildId = data.guildId;
  const transSheet = getSheet('GuildTransactions', ['GuildID', 'PlayerName', 'Amount', 'Type', 'Date', 'Reason']);
  const trans = transSheet.getDataRange().getValues();
  guildHistoryCheckRows_('GuildTransactions',trans,r=>r[0]===guildId);
  const result = [];

  for (let i = 1; i < trans.length; i++) {
    if (trans[i][0] === guildId) {
      result.push({
        playerName: trans[i][1],
        amount: Number(trans[i][2]) || 0,
        type: trans[i][3],
        date: trans[i][4] ? new Date(trans[i][4]).toLocaleString('ru-RU') : '',
        timestamp: trans[i][4] ? new Date(trans[i][4]).getTime() : 0,
        reason: trans[i][5]
      });
    }
  }

  result.sort((a,b)=>(b.timestamp||0)-(a.timestamp||0));
  return createResponse({ success: true, transactions: result.slice(0, 50).map(({timestamp,...t})=>t) });
}

function handleGetMyGuild(data) {
  const playerName = data.playerName;
  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();

  const member=guildMembership_(playerName);
  if(!member)return createResponse({success:true,inGuild:false});
  for (let i = 1; i < members.length; i++) {
    if (members[i][0]===member[0]&&String(members[i][1] || '').toLowerCase() === String(playerName).toLowerCase()) {
      const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
      const guilds = guildsSheet.getDataRange().getValues();

      for (let j = 1; j < guilds.length; j++) {
        if (guilds[j][0] === members[i][0] && guildActiveRow_(guilds[j])) {
          let emblemData = null;

          try {
            const emblemSheet = getSheet('GuildEmblems', ['GuildID', 'EmblemData', 'Date']);
            const emblems = emblemSheet.getLastRow() > 1 ? emblemSheet.getDataRange().getValues() : [];

            for (let k = 1; k < emblems.length; k++) {
              if (emblems[k][0] === guilds[j][0]) {
                emblemData = emblems[k][1];
                break;
              }
            }
          } catch(e) {}

          return createResponse({
            success: true,
            inGuild: true,
            guildId: guilds[j][0],
            guildName: guilds[j][1],
            guildIcon: guilds[j][4],
            role: members[i][2],
            emblemData: emblemData
          });
        }
      }
    }
  }

  return createResponse({ success: true, inGuild: false });
}

function handleGetGuildsRating() {
  const guildsSheet = getSheet('Guilds', ['ID', 'Name', 'Leader', 'Description', 'Icon', 'CreatedAt', 'DKP', 'MembersCount', 'TotalRating']);
  const guilds = guildsSheet.getDataRange().getValues();
  const emblemSheet = getSheet('GuildEmblems', ['GuildID', 'EmblemData', 'Date']);
  const emblems = emblemSheet.getLastRow() > 1 ? emblemSheet.getDataRange().getValues() : [];
  const emblemMap = {};

  for (let i = 1; i < emblems.length; i++) {
    emblemMap[emblems[i][0]] = emblems[i][1];
  }

  const result = [];

  for (let i = 1; i < guilds.length; i++) {
    if (!guildActiveRow_(guilds[i])) continue;
    result.push({
      id: guilds[i][0],
      name: guilds[i][1],
      icon: guilds[i][4],
      leader: guilds[i][2],
      membersCount: Number(guilds[i][7]) || 0,
      totalRating: Number(guilds[i][8]) || 0,
      emblemData: emblemMap[guilds[i][0]] || null
    });
  }

  result.sort(function(a, b) { return b.totalRating - a.totalRating; });
  return createResponse({ success: true, guilds: result.slice(0, 10) });
}

function handleGetTopGuilds() {
  return handleGetGuildsRating();
}


// v18 development: preserve historical balance only in the same guild.
function prepareGuildJoinBalance_(guildId, playerName) {
  const sheet = getSheet('GuildDKP', ['Nickname', 'GuildID', 'Balance', 'History']);
  const all=sheet.getDataRange().getValues();guildCheckBoundBalances_(all,guildId);
  const rows = all.slice(1).filter(r => String(r[1]) === String(guildId) && String(r[0] || '').toLowerCase() === String(playerName).toLowerCase());
  return {ok: rows.length <= 1, exists: rows.length === 1, sheet: sheet};
}

// TEST 31: literal text, bounded raster data and atomic membership transitions.
function guildActiveRow_(row){return !!row&&!!row[0]&&!row[9];}
function guildValidIcon_(value){return typeof value==='string'&&value.length>0&&value.length<=32&&!/[<>\x00-\x1f]/.test(value);}
function guildValidEmblem_(value){return typeof value==='string'&&value.length<=49000&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);}
function guildDeleteRowRequest_(sheet,row){return {deleteDimension:{range:{sheetId:sheet.getSheetId(),dimension:'ROWS',startIndex:row-1,endIndex:row}}};}
function guildJoinRequests_(membersSheet,guildsSheet,guildRow,count,balance,guildId,nick){
  const requests=[guildAppendRequest_(membersSheet,guildAccountBoundRecord_(membersSheet,'GuildMembers',[guildId,nick,'member',new Date().toISOString()])),guildCellUpdate_(guildsSheet,guildRow,8,[count+1])];
  if(!balance.exists)requests.push(guildAppendRequest_(balance.sheet,guildAccountBoundRecord_(balance.sheet,'GuildDKP',[nick,guildId,0,'[]'])));
  return requests;
}
function guildLeaveRequests_(membersSheet,members,row,guildId){
  const sh=getSheet('Guilds'),matches=sh.getDataRange().getValues().map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===guildId);
  if(matches.length!==1)throw new Error('Неоднозначная гильдия');
  const count=members.slice(1).filter(r=>r[0]===guildId).length;
  if(count<2||!members[row-1]||members[row-1][0]!==guildId||members[row-1][2]==='leader')throw new Error('Некорректное членство');
  return [guildDeleteRowRequest_(membersSheet,row),guildCellUpdate_(sh,matches[0].i+1,8,[count-1])];
}

// A departure must not strand a reserved bid, an undelivered award or an
// approved-in-the-future raid submission. Past attendance and balances stay.
function guildDepartureBlocker_(guildId,nick){
  const eq=v=>String(v||'').toLowerCase()===String(nick).toLowerCase();
  for(const r of guildAuctionRows_(guildId).slice(1))if(eq(r[9])){
    if(r[6]==='active')return 'Сначала завершите активную ставку';
    if(r[6]==='completed'&&r[12]!==true&&r[12]!=='true')return 'Сначала получите выигранный предмет';
  }
  if(guildQueueRows_(guildId).some(r=>r[10]==='pending'&&eq(r[9])))return 'Сначала обработайте назначенные предметы очереди';
  const subs=getSheet('GuildDKPSubmissions').getDataRange().getValues();
  for(const r of subs.slice(1))if(r[1]===guildId&&r[8]==='pending'){
    let nicks;try{nicks=JSON.parse(r[7]);}catch(e){return 'Сначала проверьте поврежденную заявку DKP';}
    if(!Array.isArray(nicks)||nicks.some(n=>typeof n!=='string'||!n.trim()))return 'Сначала проверьте поврежденную заявку DKP';
    if(nicks.some(eq))return 'Сначала подтвердите или отклоните заявку DKP с этим участником';
  }
  return '';
}
