// ============================================================
// 🏆 ДОСТИЖЕНИЯ, УРОВНИ, БОНУСЫ
// ============================================================

function handleGetAchievements(data) {
  if (!isFeatureEnabled('achievements')) {
    return createResponse({ success: true, achievements: [], unlocked: [], total: 0 });
  }

  const sheet = getSheet('PlayerAchievements', ['Nickname', 'AchievementId', 'UnlockedDate']);
  const values = sheet.getDataRange().getValues();
  const unlocked = [];

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      unlocked.push({
        id: values[i][1],
        date: values[i][2] ? new Date(values[i][2]).toLocaleString('ru-RU') : ''
      });
    }
  }

  const newUnlocked = data.role === GUEST_ROLE ? unlocked : checkAchievementConditions(data.nickname, unlocked);
  const context = data.role === GUEST_ROLE ? null : accountRewardContext_(data.nickname);
  return createResponse({
    success: true,
    achievements: ACHIEVEMENTS.map(a=>({...a,reward:context&&context.settings.guild_achievement_rewards_enabled===true?a.reward:0})),
    unlocked: newUnlocked,
    total: ACHIEVEMENTS.length
  });
}

// Account achievements remain global; any DKP reward is paid only by the
// current guild, if its leader opted in. Unlock and credit share one batch.
function accountRewardContext_(nickname, guildId) {
  const m = guildMembership_(nickname);
  if (!m || (guildId !== undefined && guildId !== m[0]) || !guildRoster_(m[0]).some(n => n.toLowerCase() === nickname.toLowerCase())) return null;
  return {id:m[0], settings:getGuildSettingsData(m[0])};
}
function accountRows_(sheet,nickname) {
  return sheet.getDataRange().getValues().map((r,i)=>({r,i:i+1})).slice(1).filter(x=>String(x.r[0]).toLowerCase()===String(nickname).toLowerCase());
}
function accountSingleRow_(sheet,nickname) {
  const rows=accountRows_(sheet,nickname);
  if(rows.length>1) throw new Error('Неоднозначная запись аккаунта');
  return rows[0]||null;
}
function guildAccountDkpRequest_(guildId,nickname,amount,reason,reference) {
  const sh=getSheet('GuildDKP',['Nickname','GuildID','Balance','History']);
  guildCheckBoundBalances_(sh.getDataRange().getValues(),guildId);
  const found=accountRows_(sh,nickname).filter(x=>x.r[1]===guildId);
  if(found.length!==1) throw new Error('Неоднозначный баланс DKP');
  const {r,i}=found[0], balance=Number(r[2]), next=balance+amount;
  const history=guildDkpHistoryRead_(r);
  if(!Number.isFinite(balance)||!Number.isFinite(amount)||!Number.isFinite(next)||Math.abs(next)>Number.MAX_SAFE_INTEGER||!Array.isArray(history)) throw new Error('Поврежденный баланс');
  if(amount<0&&next<0) throw new Error('Недостаточно доступных DKP');
  history.push({type:amount>=0?'guild_manual_add':'guild_manual_sub',amount,reason,reference,adjustedBy:'system',date:new Date().toISOString()});
  return guildDkpHistoryRequests_(sh,i,r,next,history);
}
// Account-wide achievements; guild gameplay evidence is restricted to current membership.
// A single read of each source; only unique, confirmed records qualify.
function achievementActiveAccounts_() {
  const rows=getSheet('Users').getDataRange().getValues().slice(1), counts=new Map();
  const key=v=>String(v||'').trim().toLowerCase();
  for(const r of rows){const k=key(r[0]);counts.set(k,(counts.get(k)||0)+1);}
  return new Set(rows.filter(r=>key(r[0])&&counts.get(key(r[0]))===1&&['Игрок','Модератор','Админ'].includes(r[2])&&String(r[5]).toLowerCase()!=='banned').map(r=>key(r[0])));
}
function achievementAdditionalConditions_(nickname,ids,context,now) {
  const out=[], missing=(...a)=>a.some(x=>!ids.has(x)), add=id=>{if(!ids.has(id))out.push(id);};
  const key=v=>String(v||'').trim().toLowerCase(), nick=key(nickname), eq=v=>key(v)===nick;
  const active=achievementActiveAccounts_();if(!active.has(nick))return out;
  if(missing('social')){
    const friends=new Set(accountRows_(getSheet('Friends',['Nickname','Friend','AddedDate']),nickname).map(x=>key(x.r[1])).filter(k=>k!==nick&&active.has(k)));
    if(friends.size>=10)add('social');
  }
  if(missing('daily_7','daily_30')){
    const d=dailyBonusState_(nickname);if(d.streak>=7)add('daily_7');if(d.streak>=30)add('daily_30');
  }
  if(missing('top_10','top_3','top_1')){
    const profiles=getSheet('PlayerData',['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']).getDataRange().getValues().slice(1), counts=new Map();
    for(const r of profiles){const k=key(r[0]);counts.set(k,(counts.get(k)||0)+1);}
    const approved=profiles.filter(r=>active.has(key(r[0]))&&counts.get(key(r[0]))===1&&r[9]==='approved'&&r[1]!==''&&r[1]!==null&&Number.isFinite(Number(r[1]))&&Number(r[1])>0);
    const own=approved.find(r=>eq(r[0]));if(own){const rank=1+approved.filter(r=>Number(r[1])>Number(own[1])).length;if(rank<=10)add('top_10');if(rank<=3)add('top_3');if(rank===1)add('top_1');}
  }
  if(!context)return out;
  const m=guildMembership_(nickname), joined=m&&m[0]===context.id?Date.parse(guildMemberDate_(m[3])):NaN;
  if(!Number.isFinite(joined)||joined>now)return out;
  const inPeriod=v=>{const t=Date.parse(v);return Number.isFinite(t)&&t>=joined&&t<=now;};
  if(missing('event_10','event_50')){
    const attendance=guildAttendanceRows_(context.id).filter(r=>eq(r[6])&&Date.parse(guildMemberDate_(r[7]))===joined&&inPeriod(r[4])&&r[1]);
    const records=new Map();for(const r of attendance){if(!records.has(r[1]))records.set(r[1],[]);records.get(r[1]).push(r);}
    const n=[...records.values()].filter(a=>a.length===1&&a[0][8]==='attended').length;
    if(n>=10)add('event_10');if(n>=50)add('event_50');
  }
  if(missing('first_blood','collector','shopper','win_streak')){
    const lots=guildAuctionRows_(context.id).slice(1).filter(r=>r[1]===context.id), counts=new Map();
    for(const r of lots)counts.set(r[0],(counts.get(r[0])||0)+1);
    const completed=lots.filter(r=>r[0]&&counts.get(r[0])===1&&r[6]==='completed'&&inPeriod(r[13])&&inPeriod(r[14])&&Date.parse(r[14])>=Date.parse(r[13])&&String(r[9]||'').trim()&&Number.isFinite(Number(r[10]))&&Number(r[10])>0);
    const bids=guildHistoryRead_('GuildAuctionBids',context.id).filter(r=>r[1]===context.id&&eq(r[2])&&inPeriod(r[5])&&Number(r[3])>0&&Number(r[4])>0);
    const participated=completed.filter(r=>bids.some(b=>b[0]===r[0]&&Date.parse(b[5])>=Date.parse(r[13])&&Date.parse(b[5])<=Date.parse(r[14])));
    const wins=participated.filter(r=>eq(r[9]));if(wins.length)add('first_blood');if(wins.length>=5)add('shopper');
    // Collection means delivered distinct items, not outstanding auction wins. Use names conservatively across both sources.
    if(missing('collector')){
      const names=new Set(wins.filter(r=>r[12]===true||r[12]==='true').map(r=>key(r[2])).filter(Boolean));
      const queue=guildQueueRows_(context.id).filter(r=>r[0]&&eq(r[9])&&r[10]==='given'&&inPeriod(r[12])&&inPeriod(r[13])&&Date.parse(r[13])>=Date.parse(r[12]));
      for(const r of queue)if(key(r[2]))names.add(key(r[2]));if(names.size>=10)add('collector');
    }
    if(missing('win_streak')){
      const chronological=participated.slice().sort((a,b)=>Date.parse(a[14])-Date.parse(b[14]));let streak=0;
      for(let i=0;i<chronological.length;){let j=i+1;while(j<chronological.length&&Date.parse(chronological[j][14])===Date.parse(chronological[i][14]))j++;
        const group=chronological.slice(i,j);if(group.every(r=>eq(r[9])))streak+=group.length;else streak=0;
        if(streak>=5){add('win_streak');break;}i=j;
      }
    }
  }
  return out;
}
function checkAchievementConditions(nickname, alreadyUnlocked) {
  const ids=new Set(alreadyUnlocked.map(a=>a.id));
  const result=alreadyUnlocked.slice();
  const context=accountRewardContext_(nickname);
  const eligible=[];
  if(!ids.has('veteran')) {
    const u=accountSingleRow_(getSheet('Users'),nickname);
    if(u&&Date.now()-new Date(u.r[3]).getTime()>=30*86400000)eligible.push('veteran');
  }
  if(!ids.has('rich')&&context) {
    const rows=accountRows_(getSheet('GuildDKP',['Nickname','GuildID','Balance','History']),nickname).filter(x=>x.r[1]===context.id);
    if(rows.length===1&&Number.isFinite(Number(rows[0].r[2]))&&Number(rows[0].r[2])>=10000)eligible.push('rich');
  }
  if(!ids.has('master_equip')) {
    const rows=accountRows_(getSheet('PlayerItems',['Никнейм','Выборы','Статус','Дата']),nickname);
    if(rows.length===1&&rows[0].r[2]==='approved') {
      try{const sel=JSON.parse(rows[0].r[1]);if(sel&&typeof sel==='object'&&!Array.isArray(sel)&&Object.keys(sel).length>=15)eligible.push('master_equip');}catch(e){}
    }
  }
  eligible.push(...achievementAdditionalConditions_(nickname,ids,context,Date.now()));
  for(const id of eligible)if(grantAchievementReward(nickname,id))result.push({id,date:new Date().toLocaleString('ru-RU')});
  return result;
}
function grantAchievementReward(nickname, achievementId) {
  if(!isFeatureEnabled('achievements'))return false;
  const ach=ACHIEVEMENTS.find(a=>a.id===achievementId);if(!ach)return false;
  const sh=getSheet('PlayerAchievements',['Nickname','AchievementId','UnlockedDate']);
  if(accountRows_(sh,nickname).some(x=>x.r[1]===achievementId))return false;
  const context=accountRewardContext_(nickname);
  const reward=context&&context.settings.guild_achievement_rewards_enabled===true?ach.reward:0;
  const requests=[guildAppendRequest_(sh,[nickname,achievementId,new Date().toISOString()])];
  if(reward>0)requests.push(...guildAccountDkpRequest_(context.id,nickname,reward,'Достижение: '+ach.name,'achievement:'+achievementId));
  guildAtomicWrite_(requests);
  try{createNotification(nickname,'achievement','Получено достижение: '+ach.name+(reward?' — '+reward+' DKP':''),null);}catch(e){}
  return true;
}

function handleGetPlayerLevel(data) {
  if (!isFeatureEnabled('levels')) {
    return createResponse({
      success: true,
      level: 1,
      xp: 0,
      title: '🌱 Новичок',
      xpForNext: 100,
      progress: 0
    });
  }

  const sheet = getSheet('PlayerXP', ['Nickname', 'XP', 'LastDaily']);
  const values = sheet.getDataRange().getValues();
  let xp = 0;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      xp = Number(values[i][1]) || 0;
      break;
    }
  }

  const level = Math.floor(Math.sqrt(xp / 100)) + 1;
  const xpForNext = Math.pow(level, 2) * 100;
  const xpForCurrent = Math.pow(level - 1, 2) * 100;
  const progress = ((xp - xpForCurrent) / (xpForNext - xpForCurrent)) * 100;

  let title = '🌱 Новичок';
  if (level >= 31) title = '🌟 Легенда';
  else if (level >= 21) title = '👑 Мастер';
  else if (level >= 11) title = '🛡️ Ветеран';
  else if (level >= 6) title = '⚔️ Боец';

  return createResponse({
    success: true,
    level: level,
    xp: xp,
    xpForNext: xpForNext,
    progress: Math.min(100, Math.max(0, progress)),
    title: title
  });
}

function handleAddXP(data) {
  if (!isFeatureEnabled('levels')) {
    return createResponse({ success: false, message: 'Функция выключена' });
  }

  const sheet = getSheet('PlayerXP', ['Nickname', 'XP', 'LastDaily']);
  const values = sheet.getDataRange().getValues();
  let found = false;
  let oldXP = 0;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(data.nickname).toLowerCase()) {
      oldXP = Number(values[i][1]) || 0;
      sheet.getRange(i + 1, 2).setValue(oldXP + Number(data.amount));
      found = true;
      break;
    }
  }

  if (!found) sheet.appendRow([data.nickname, Number(data.amount), '']);

  const newXP = found ? oldXP + Number(data.amount) : Number(data.amount);
  const oldLevel = Math.floor(Math.sqrt(oldXP / 100)) + 1;
  const newLevel = Math.floor(Math.sqrt(newXP / 100)) + 1;

  if (newLevel > oldLevel) {
    createNotification(data.nickname, 'level_up', '🎉 Вы достигли ' + newLevel + ' уровня!', null);
  }

  return createResponse({ success: true, message: '+' + data.amount + ' XP' });
}

// One claim per account per UTC day, even after changing guilds.
function dailyBonusState_(nickname) {
  const xp=getSheet('PlayerXP',['Nickname','XP','LastDaily']);
  const streaks=getSheet('DailyStreaks',['Nickname','Streak','LastClaim']);
  const x=accountSingleRow_(xp,nickname), st=accountSingleRow_(streaks,nickname);
  const day=v=>{if(!v)return '';const d=new Date(v);if(!Number.isFinite(d.getTime()))throw new Error('Повреждена дата бонуса');return d.toISOString().slice(0,10);};
  const today=day(new Date()), yesterday=day(new Date(Date.now()-86400000));
  const last=[day(x&&x.r[2]),day(st&&st.r[2])].sort().pop();
  if(last>today)throw new Error('Некорректная дата бонуса');
  const saved=st?Number(st.r[1]):0;
  if(!Number.isSafeInteger(saved)||saved<0)throw new Error('Повреждена серия бонусов');
  return {xp,streaks,x,st,today,last,claimed:last===today,streak:last===today||last===yesterday?saved:0};
}
function handleClaimDailyBonus(data) {
  const context=accountRewardContext_(data.nickname,data.guildId);
  if(!isFeatureEnabled('dailyBonus')||!context||context.settings.guild_daily_bonus_enabled!==true)return createResponse({success:false,message:'Ежедневный бонус не включен в вашей гильдии'});
  const d=dailyBonusState_(data.nickname);
  if(d.claimed)return createResponse({success:false,message:'Бонус уже получен сегодня'});
  const streak=d.streak+1, rewards=[50,75,100,150,200,300,500], reward=rewards[Math.min(streak-1,6)];
  const requests=[...guildAccountDkpRequest_(context.id,data.nickname,reward,'Ежедневный бонус (день '+streak+')','daily:'+d.today)];
  requests.push(d.x?guildCellUpdate_(d.xp,d.x.i,3,[d.today]):guildAppendRequest_(d.xp,[data.nickname,0,d.today]));
  requests.push(d.st?guildCellUpdate_(d.streaks,d.st.i,2,[streak,d.today]):guildAppendRequest_(d.streaks,[data.nickname,streak,d.today]));
  guildAtomicWrite_(requests);
  return createResponse({success:true,message:'Получено '+reward+' DKP! Серия: '+streak+' дн.',reward,streak,nextReward:rewards[Math.min(streak,6)]});
}
function handleGetDailyBonusStatus(data) {
  const context=data.role===GUEST_ROLE?null:accountRewardContext_(data.nickname,data.guildId);
  if(!isFeatureEnabled('dailyBonus')||!context||context.settings.guild_daily_bonus_enabled!==true)return createResponse({success:true,enabled:false,claimed:false,streak:0});
  const d=dailyBonusState_(data.nickname);
  return createResponse({success:true,enabled:true,claimed:d.claimed,streak:d.streak,lastDaily:d.last});
}
