// ============================================================
// 🎉 ФИНАЛ
// ============================================================

// Startup banner omitted: modules must not depend on initialization order.
// Stage 2: server-owned session and preliminary authorization policy.
function roleFromKey_(key) {
  const p = PropertiesService.getScriptProperties();
  if (key && p.getProperty('RF_ADMIN_KEY') === key) return 'Админ';
  if (key && p.getProperty('RF_MOD_KEY') === key) return 'Модератор';
  return 'Игрок';
}
function sessionKey_(token) { return 'RF_SESSION_' + token; }
// Called under the request lock before banning or deleting an account.
function revokeUserSessions_(nickname) {
  const p = PropertiesService.getScriptProperties();
  const all = p.getProperties();
  const target = String(nickname).toLowerCase();
  for (const key of Object.keys(all)) {
    if (!key.startsWith('RF_SESSION_')) continue;
    let session;
    try { session = JSON.parse(all[key]); } catch (_) { continue; }
    if (session && typeof session.nickname === 'string' && session.nickname.toLowerCase() === target) p.deleteProperty(key);
  }
}
function issueSession_(nickname) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  const rows=getSheet('Users').getDataRange().getValues();
  const binding=rows[0]&&rows[0][7]==='AccountUUID'?guildAccountIndex_(rows).get(String(nickname).trim().toLowerCase()):null;
  if(rows[0]&&rows[0][7]==='AccountUUID'&&!binding)throw new Error('Unknown session account');
  PropertiesService.getScriptProperties().setProperty(sessionKey_(token), JSON.stringify({nickname:String(nickname), expires:Date.now()+86400000,...(binding?{accountUuid:binding[7]}:{})}));
  return token;
}
function sessionUser_(token) {
  if (typeof token !== 'string' || !/^[a-f0-9-]{72}$/i.test(token)) return null;
  const p = PropertiesService.getScriptProperties(), key = sessionKey_(token);
  const raw = p.getProperty(key); if (!raw) return null;
  let session;
  try { session = JSON.parse(raw); } catch (_) { p.deleteProperty(key); return null; }
  if (!session || typeof session.nickname !== 'string' || !Number.isFinite(session.expires) || session.expires <= Date.now()) { p.deleteProperty(key); return null; }
  const rows = getSheet('Users').getDataRange().getValues();
  const matches=rows.slice(1).filter(r=>String(r[0]).toLowerCase()===session.nickname.toLowerCase());
  if(matches.length!==1||String(matches[0][5]).toLowerCase()==='banned')return null;
  if(rows[0]&&rows[0][7]==='AccountUUID'){
    try{const account=guildAccountIndex_(rows).get(session.nickname.trim().toLowerCase());if(!account||!permanentUuidValid_(session.accountUuid)||session.accountUuid.toLowerCase()!==account[7].toLowerCase()){p.deleteProperty(key);return null;}}catch(e){return null;}
  }else if(session.accountUuid){return null;}
  return {nickname:String(matches[0][0]),role:matches[0][2]};
  return null;
}
function upgradeRole_(data,user) {
  if (user.role !== GUEST_ROLE) return createResponse({success:false,message:'Только для гостя'});
  const role = roleFromKey_(data.roleKey);
  const result = handleSetUserRole({nickname:user.nickname,newRole:role});
  const obj = JSON.parse(result.getContent()); obj.role = role; return createResponse(obj);
}
function authorizeRequest_(data) {
  const action = data.action;
  if (typeof action !== 'string' || !('getVersion getSiteFeatures toggleSiteFeature register registerGuest login banUser unbanUser getUserEmail saveUserEmail savePlayerData getPlayerData getPendingPlayers approvePlayer rejectPlayer getAllPlayers getPlayerForCompare getAllUsers setUserRole deleteUser getDeletionRequests approveDeletion rejectDeletion getSkills getSkillsWithRarity addSkill removeSkill setSkillRarity setSkillColor savePlayerSkills getPlayerSkills getPendingSkills approveSkills rejectSkills getEquipmentSections getEquipmentSectionsList addEquipmentSection deleteEquipmentSection getItems getItemsWithIcons addItem removeItem savePlayerItems getPlayerItems getPendingItems approveItems rejectItems getEvents addEvent removeEvent updateEvent deleteEventWithHistory saveScreenshot submitDKP getPendingDKP approveDKP rejectDKP getPlayerDKP getAllDKP adjustDKP deleteDkpHistoryEntry editDkpHistoryEntry getDkpHistoryDetails getAllPlayersForValidation updateDkpSubmission deleteDkpSubmission getDkpSubmission approveMultipleDKP rejectMultipleDKP getAttendance getTodayActivity getWeeklyActivity createAuction getActiveAuctions getAuctionDetails placeBid cancelAuction completeAuction deleteCompletedAuction editCompletedAuction getAuctionDeletionRequests approveAuctionDeletion rejectAuctionDeletion getAllPlayersForAuction getCompletedAuctions getPlayerDkpInfo getEventIcon saveEventIcon deleteEventIcon getSkillIcon saveSkillIcon deleteSkillIcon getItemIcon saveItemIcon deleteItemIcon getProfessionIcon saveProfessionIcon deleteProfessionIcon getAllProfessionIcons getEventStats getTopAbsentees getAuctionSettings saveAuctionSettings getPenaltySettings savePenaltySettings getPlayerPenaltySettings savePlayerPenaltySettings applyPenalties getAuctionWins getEventCoefficientSettings saveEventCoefficientSettings getPlayerEventCoefSettings savePlayerEventCoefSettings markItemGiven getAuctionHistory getPlayerLootHistory getPlayerBioColor getAllPlayersBioColors getNextAuctionNumber createQueueItem getQueueItems markQueueItemGiven deleteQueueItem getUnifiedLootStats getPlayerUnifiedLootHistory getNotifications markNotificationRead clearAllNotifications deleteNotification getSiteBackground saveSiteBackground deleteSiteBackground getRepeatPurchaseInfo getAchievements getPlayerLevel addXP getAnnouncements createAnnouncement deleteAnnouncement editAnnouncement getAllAnnouncements getActionLog clearActionLog claimDailyBonus getDailyBonusStatus getFriends addFriend removeFriend getCosmeticsShop getPlayerCosmetics buyCosmetic equipCosmetic getMainAccount linkTwink unlinkTwink getMissingItems getEquipmentTop getPersonalStats exportData getAuctionRating getQueuePriority saveCharacterScreenshot getCharacterScreenshots deleteCharacterScreenshot getPlayerTier checkAuctionEligibility getAuctionPriorityList getSimilarNickname archiveDKP createGuild getGuilds getGuildInfo joinGuild leaveGuild donateToGuild distributeGuildTreasury getGuildTransactions getMyGuild getGuildsRating transferGuildLeadership promoteToOfficer demoteFromOfficer inviteToGuild getMyInvitations getPendingGuildInvitations acceptInvitation rejectInvitation cancelInvitation kickFromGuild uploadGuildEmblem getGuildEmblem deleteGuildEmblem getInactiveGuilds disbandGuild getGuildActivityStatus updateGuild deleteGuild getTopGuilds getGuildDKP getGuildDKPHistory adjustGuildDKP createGuildEvent getGuildEvents updateGuildEvent deleteGuildEvent getGuildSettings saveGuildSettings getGuildMembersList getMyGuildRoster listGuildAuctions getGuildAuctionCorrections correctGuildAuctionPrice getGuildAuctionWinnerCandidates correctGuildAuctionWinner getGuildAuctionSubscription setGuildAuctionSubscription getGuildAuctionRating quoteGuildAuction bidGuildAuction getGuildPlayerDossier createGuildAuction closeGuildAuction cancelGuildAuction deliverGuildAuction saveGuildScreenshot getGuildOfficerPermissions setGuildOfficerPermissions previewGuildPenalties applyGuildPenalties getGuildPenaltyAdmin setGuildPenaltyOverride setGuildAttendanceExcuse refundGuildPenalty submitGuildDKP getGuildPendingDKP approveGuildDKP rejectGuildDKP getInfoContent updateInfoContent subscribeToAuction unsubscribeFromAuction getAuctionSubscriptionStatus getNotificationTarget getAdminDashboard getPlayerAuctionStats getPlayerAttendanceStats getEventTimers createEventTimer updateEventTimer deleteEventTimer getTimerSettings saveTimerSettings sessionInfo logoutSession upgradeRole'.split(' ').includes(action))) return {error:'Некорректная команда'};
  if (legacyEconomyDisabled_(action)) return {error:'Старый глобальный API отключен. Используйте раздел гильдии'};
  const publicActions = 'getVersion getSiteFeatures getSiteBackground getAllProfessionIcons getAllPlayersBioColors getAllPlayers getEquipmentTop getTopGuilds getGuilds getGuildInfo getEventTimers getTimerSettings getEventIcon getItemIcon getSkillIcon getProfessionIcon getAnnouncements login register registerGuest'.split(' ');
  delete data.viewerGuildId;
  const user = sessionUser_(data.sessionToken);
  if (!user) return publicActions.includes(action) ? {} : {error:'Требуется вход в систему'};
  if (![GUEST_ROLE, 'Игрок', 'Модератор', 'Админ'].includes(user.role)) return {error:'Недопустимая роль'};
  data.role = user.role;
  if (user.role!==GUEST_ROLE&&['getGuilds','getGuildInfo','getInactiveGuilds'].includes(action)) {const m=guildMembership_(user.nickname);if(m)data.viewerGuildId=m[0];}
  const guildError = authorizeGuildScope_(data, user);
  if (guildError) return {error:guildError};
  const adminOnly = 'setUserRole banUser unbanUser toggleSiteFeature clearActionLog exportData archiveDKP updateInfoContent disbandGuild'.split(' ');
  const staff = 'getAllUsers getPendingPlayers approvePlayer rejectPlayer deleteUser getDeletionRequests approveDeletion rejectDeletion addSkill removeSkill setSkillRarity setSkillColor getPendingSkills approveSkills rejectSkills addEquipmentSection deleteEquipmentSection addItem removeItem getPendingItems approveItems rejectItems addEvent removeEvent updateEvent deleteEventWithHistory getPendingDKP approveDKP rejectDKP adjustDKP deleteDkpHistoryEntry editDkpHistoryEntry updateDkpSubmission deleteDkpSubmission getDkpSubmission approveMultipleDKP rejectMultipleDKP createAuction cancelAuction completeAuction deleteCompletedAuction editCompletedAuction getAuctionDeletionRequests approveAuctionDeletion rejectAuctionDeletion saveEventIcon deleteEventIcon saveSkillIcon deleteSkillIcon saveItemIcon deleteItemIcon saveProfessionIcon deleteProfessionIcon saveAuctionSettings savePenaltySettings savePlayerPenaltySettings applyPenalties saveEventCoefficientSettings savePlayerEventCoefSettings markItemGiven saveSiteBackground deleteSiteBackground createAnnouncement deleteAnnouncement editAnnouncement getAllAnnouncements getActionLog getInactiveGuilds createEventTimer updateEventTimer deleteEventTimer saveTimerSettings linkTwink unlinkTwink getMissingItems'.split(' ');
  if (adminOnly.includes(action) && user.role !== 'Админ') return {error:'Только администратор'};
  if (staff.includes(action) && !['Админ','Модератор'].includes(user.role)) return {error:'Недостаточно прав'};
  if (user.role === GUEST_ROLE && !('checkAuctionEligibility clearAllNotifications deleteNotification getAchievements getActiveAuctions getAllDKP getAllPlayers getAllPlayersBioColors getAllPlayersForAuction getAllPlayersForValidation getAllProfessionIcons getAnnouncements getAttendance getAuctionDetails getAuctionHistory getAuctionPriorityList getAuctionRating getAuctionSettings getAuctionSubscriptionStatus getAuctionWins getCharacterScreenshots getCompletedAuctions getCosmeticsShop getDailyBonusStatus getDkpHistoryDetails getEquipmentSections getEquipmentSectionsList getEquipmentTop getEventCoefficientSettings getEventIcon getEventStats getEventTimers getEvents getFriends getGuildActivityStatus getGuildDKP getGuildDKPHistory getGuildEmblem getGuildEvents getGuildInfo getGuildMembersList getGuildPendingDKP getGuildSettings getGuildTransactions getGuilds getGuildsRating getInfoContent getItemIcon getItems getItemsWithIcons getMainAccount getMyGuild getMyInvitations getNextAuctionNumber getNotificationTarget getNotifications getPenaltySettings getPendingGuildInvitations getPersonalStats getPlayerAttendanceStats getPlayerAuctionStats getPlayerBioColor getPlayerCosmetics getPlayerDKP getPlayerData getPlayerDkpInfo getPlayerEventCoefSettings getPlayerForCompare getPlayerItems getPlayerLevel getPlayerLootHistory getPlayerPenaltySettings getPlayerSkills getPlayerTier getPlayerUnifiedLootHistory getProfessionIcon getQueueItems getQueuePriority getRepeatPurchaseInfo getSimilarNickname getSiteBackground getSiteFeatures getSkillIcon getSkills getSkillsWithRarity getTimerSettings getTodayActivity getTopAbsentees getTopGuilds getUnifiedLootStats getUserEmail getVersion getWeeklyActivity login logoutSession markNotificationRead register registerGuest sessionInfo upgradeRole'.split(' ').includes(action))) return {error:'Гостевой режим'};
  if (action === 'upgradeRole' && user.role !== GUEST_ROLE) return {error:'Только для гостя'};
  const ownNick = 'getAchievements getCosmeticsShop submitDKP markNotificationRead clearAllNotifications deleteNotification getNotificationTarget getDailyBonusStatus getCharacterScreenshots getFriends getPersonalStats getDkpHistoryDetails getPlayerDKP getPlayerDkpInfo getPlayerCosmetics savePlayerData savePlayerSkills savePlayerItems saveUserEmail getUserEmail getNotifications claimDailyBonus addFriend removeFriend buyCosmetic equipCosmetic saveCharacterScreenshot deleteCharacterScreenshot'.split(' ');
  if (ownNick.includes(action)) data.nickname = user.nickname;
  for (const field of ['requester','submitter','createdBy','adminName','appliedBy','requestedBy','savedBy','inviter','currentLeader']) if (Object.prototype.hasOwnProperty.call(data,field)) data[field] = user.nickname;
  const actorFields = {disbandGuild:'adminName',createAnnouncement:'createdBy',createGuild:'leader',createGuildEvent:'creator',approveGuildDKP:'approver',uploadGuildEmblem:'playerName',deleteGuildEmblem:'playerName',getMyInvitations:'playerName',getMyGuild:'playerName',getAuctionSubscriptionStatus:'playerName'};
  if (actorFields[action]) data[actorFields[action]] = user.nickname;
  if (['submitGuildDKP','getGuildPendingDKP','getPendingGuildInvitations'].includes(action)) {
    const rows = getSheet('GuildMembers').getDataRange().getValues();
    const membership = rows.slice(1).find(r => String(r[0]) === String(data.guildId) && String(r[1]).toLowerCase() === user.nickname.toLowerCase());
    if (!membership || (action !== 'submitGuildDKP' && !['leader','officer'].includes(membership[2]))) return {error:'Недостаточно прав в гильдии'};
  }
  if (action === 'deleteCharacterScreenshot') {
    const rows = getSheet('CharacterScreenshots').getDataRange().getValues();
    if (!rows.slice(1).some(r => r[0] === data.screenshotId && String(r[1]).toLowerCase() === user.nickname.toLowerCase())) return {error:'Скриншот не найден или недоступен'};
  }
  if (action === 'placeBid') data.bidder = user.nickname;
  if (['joinGuild','leaveGuild','donateToGuild','acceptInvitation','rejectInvitation','subscribeToAuction','unsubscribeFromAuction'].includes(action)) data.playerName = user.nickname;
  if (action === 'addXP') return {error:'Внутренняя операция'};
  return {user:user};
}

// Transitional keyed password verifier; not a memory-hard password KDF.
function passwordDigest_(password, salt) {
  const pepper = PropertiesService.getScriptProperties().getProperty('RF_PASSWORD_PEPPER');
  if (!pepper || pepper.length < 32) throw new Error('RF_PASSWORD_PEPPER is not configured');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(salt + ':' + String(password), pepper));
}
function encodePassword_(password) {
  const salt = Utilities.getUuid();
  return 'rfh1$' + salt + '$' + passwordDigest_(password, salt);
}
function verifyPassword_(password, stored) {
  if (password === undefined || password === null) return false;
  if (!stored.startsWith('rfh1$')) return stored === String(password);
  const parts = stored.split('$');
  if (parts.length !== 3) return false;
  const actual = passwordDigest_(password, parts[1]);
  let diff = actual.length ^ parts[2].length;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ (parts[2].charCodeAt(i) || 0);
  return diff === 0;
}

// Stage 13: bounded per-account login attempts, under the existing doPost lock.
function guardedLogin_(data) {
  if (typeof data.nickname !== 'string' || !data.nickname || data.nickname.length > 256 || typeof data.password !== 'string' || data.password.length > 4096) return createResponse({success:false,message:'Ошибка идентификации'});
  const cache = CacheService.getScriptCache();
  const key = 'RF_LOGIN_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, data.nickname.toLowerCase()));
  const now = Date.now();
  let state;
  try { state = JSON.parse(cache.get(key)); } catch (_) {}
  if (!state || state.until <= now) state = {count:0,until:now+900000};
  if (state.count >= 5) return createResponse({success:false,message:'Слишком много попыток. Повторите через 15 минут.'});
  const result = handleLogin(data);
  if (JSON.parse(result.getContent()).success) cache.remove(key);
  else {
    state.count++;
    if (state.count === 5) state.until = now+900000;
    cache.put(key, JSON.stringify(state), Math.max(1,Math.ceil((state.until-now)/1000)));
  }
  return result;
}

// Run manually or via a time-driven trigger from the Apps Script editor.
function cleanupExpiredSessions() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return 0;
  try {
    const p = PropertiesService.getScriptProperties();
    const all = p.getProperties();
    let removed = 0;
    for (const key of Object.keys(all)) {
      if (!key.startsWith('RF_SESSION_')) continue;
      let session;
      try { session = JSON.parse(all[key]); } catch (_) {}
      if (!session || typeof session.nickname !== 'string' || !Number.isFinite(session.expires) || session.expires <= Date.now()) {
        p.deleteProperty(key); removed++;
      }
    }
    return removed;
  } finally { lock.releaseLock(); }
}

// Stage 14: reject non-string credentials and spreadsheet formula nicknames.
function validRegistration_(nickname, password) {
  return typeof nickname === 'string' && nickname.trim().length > 0 && nickname.trim().toLowerCase() !== 'auto' && nickname.length <= 256 && !/^\s*=/.test(nickname) && typeof password === 'string' && password.length > 0 && password.length <= 4096;
}

// Stage 15: shared persistent throttle, called under doPost script lock.
function guardRoleKey_(key) {
  if (key === undefined || key === null || key === '') return null;
  if (typeof key !== 'string' || key.length > 4096) return 'Invalid role key';
  const props = PropertiesService.getScriptProperties();
  const name = 'RF_ROLE_KEY_ATTEMPTS';
  const now = Date.now();
  let state;
  try { state = JSON.parse(props.getProperty(name)); } catch (_) {}
  if (!state || !Number.isFinite(state.until) || !Number.isInteger(state.count) || state.until <= now) state = {count:0,until:now+900000};
  if (state.count >= 5) return 'Role key attempts temporarily limited. Try again in 15 minutes.';
  if (roleFromKey_(key) !== 'Игрок') return null;
  state.count++;
  if (state.count === 5) state.until = now+900000;
  props.setProperty(name, JSON.stringify(state));
  return null;
}

function validSettingNumber_(value, min, max, integer) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value));
}


// v18: guild API access is derived from the authenticated account, never from client role.
function guildMembership_(nickname) {
  const rows = getSheet('GuildMembers', ['GuildID','PlayerName','Role','JoinedAt']).getDataRange().getValues();
  const matches = rows.slice(1).filter(r => String(r[1]).toLowerCase() === String(nickname).toLowerCase());
  if(matches.length!==1||!['leader','officer','member'].includes(matches[0][2]))return null;
  const spec=guildAccountReferenceSpecs_()[0];
  if(guildAccountReferenceBound_(rows,spec)){
    try{const index=guildAccountIndex_(getSheet('Users').getDataRange().getValues());
      const guild=matches[0][0];for(const row of rows.slice(1).filter(r=>r[0]===guild)){
        if(!guildAccountReferenceMatches_(row,spec,index)||rows.slice(1).filter(r=>String(r[1]).toLowerCase()===String(row[1]).toLowerCase()).length!==1)return null;
      }
      const balances=getSheet('GuildDKP').getDataRange().getValues();if(!guildAccountReferenceBound_(balances,guildAccountReferenceSpecs_()[1]))return null;
      guildCheckBoundBalances_(balances,matches[0][0]);
      if(balances.slice(1).filter(r=>r[1]===matches[0][0]&&String(r[0]).toLowerCase()===String(nickname).toLowerCase()).length!==1)return null;
    }catch(e){return null;}
  }
  return matches[0];
}
function guildRoster_(guildId) {
  const allMembers = getSheet('GuildMembers', ['GuildID','PlayerName','Role','JoinedAt']).getDataRange().getValues();
  const members=allMembers.slice(1),allUsers=getSheet('Users').getDataRange().getValues(),users=allUsers.slice(1);
  const spec=guildAccountReferenceSpecs_()[0],bound=guildAccountReferenceBound_(allMembers,spec),index=bound?guildAccountIndex_(allUsers):null;
  const counts = new Map();
  members.forEach(r => {const k=String(r[1]).toLowerCase(); counts.set(k,(counts.get(k)||0)+1);});
  return members.filter(r => r[0] === guildId && (!bound||guildAccountReferenceMatches_(r,spec,index)) && counts.get(String(r[1]).toLowerCase()) === 1 && users.filter(u => String(u[0]).toLowerCase() === String(r[1]).toLowerCase()).length === 1 && users.some(u => String(u[0]).toLowerCase() === String(r[1]).toLowerCase() && ['Игрок','Модератор','Админ'].includes(u[2]) && String(u[5]).toLowerCase() !== 'banned')).map(r => String(r[1]));
}
function authorizeGuildScope_(data,user) {
  const memberActions = 'getGuildActivityStatus getPlayerDKP getAllDKP getPlayerDkpInfo getDkpHistoryDetails getAuctionHistory getPlayerLootHistory getCompletedAuctions getAdminDashboard getAttendance getTodayActivity getWeeklyActivity getEventStats getTopAbsentees getPlayerAuctionStats getPlayerAttendanceStats getPersonalStats getGuildDKP getGuildDKPHistory getGuildEvents getGuildSettings getGuildMembersList getGuildTransactions submitGuildDKP saveGuildScreenshot getMyGuildRoster donateToGuild listGuildAuctions getGuildAuctionSubscription setGuildAuctionSubscription getGuildAuctionRating quoteGuildAuction bidGuildAuction getGuildPlayerDossier getQueueItems getUnifiedLootStats getPlayerUnifiedLootHistory getQueuePriority'.split(' ');
  const officerActions = 'adjustGuildDKP createGuildEvent updateGuildEvent deleteGuildEvent getGuildPendingDKP approveGuildDKP rejectGuildDKP inviteToGuild getPendingGuildInvitations cancelInvitation kickFromGuild createGuildAuction closeGuildAuction cancelGuildAuction deliverGuildAuction correctGuildAuctionPrice getGuildAuctionCorrections getGuildAuctionWinnerCandidates correctGuildAuctionWinner createQueueItem markQueueItemGiven deleteQueueItem'.split(' ');
  const leaderActions = 'distributeGuildTreasury saveGuildSettings transferGuildLeadership promoteToOfficer demoteFromOfficer updateGuild deleteGuild getGuildOfficerPermissions setGuildOfficerPermissions previewGuildPenalties applyGuildPenalties getGuildPenaltyAdmin setGuildPenaltyOverride setGuildAttendanceExcuse refundGuildPenalty'.split(' ');
  const a=data.action;
  const scopedExport=a==='exportData'&&data.type!=='players';
  if (!scopedExport && !memberActions.includes(a) && !officerActions.includes(a) && !leaderActions.includes(a)) return null;
  if (user.role === GUEST_ROLE) return 'Требуется зарегистрированный игрок';
  const m=guildMembership_(user.nickname);
  if (!m) return 'Не найдено однозначное членство в гильдии';
  if (scopedExport || 'getPlayerDKP getAllDKP getPlayerDkpInfo getDkpHistoryDetails getAuctionHistory getPlayerLootHistory getCompletedAuctions'.split(' ').includes(a)) {if(data.guildId===undefined)data.guildId=m[0];}
  if (a === 'getMyGuildRoster') data.guildId=m[0];
  if (['getAdminDashboard','getAttendance','getTodayActivity','getWeeklyActivity','getEventStats','getTopAbsentees','getPlayerAuctionStats','getPlayerAttendanceStats','getPersonalStats'].includes(a) && data.guildId===undefined) data.guildId=m[0];
  if (['getQueueItems','getUnifiedLootStats','getPlayerUnifiedLootHistory','getQueuePriority','createQueueItem','markQueueItemGiven','deleteQueueItem'].includes(a) && data.guildId===undefined) data.guildId=m[0];
  if (data.guildId !== m[0]) return 'Доступ только к своей гильдии';
  if (officerActions.includes(a) && !['leader','officer'].includes(m[2])) return 'Требуются права офицера';
  if (m[2]==='officer' && officerActions.includes(a) && !guildOfficerPermissions_(m).includes(guildPermissionForAction_(a))) return 'Глава не выдал это разрешение';
  if (leaderActions.includes(a) && m[2] !== 'leader') return 'Только глава гильдии';
  data.requester=user.nickname; data.submitter=user.nickname; data.creator=user.nickname;
  data.approver=user.nickname; data.inviter=user.nickname; data.currentLeader=user.nickname;
  data.playerName=user.nickname;
  return null;
}
function handleGetMyGuildRoster(data) {
  return createResponse({success:true,guildId:data.guildId,nicks:guildRoster_(data.guildId)});
}

function guildPermissionForAction_(action) {
  return ({adjustGuildDKP:'dkp',createGuildEvent:'events',updateGuildEvent:'events',deleteGuildEvent:'events',getGuildPendingDKP:'raid_review',approveGuildDKP:'raid_review',rejectGuildDKP:'raid_review',inviteToGuild:'invitations',getPendingGuildInvitations:'invitations',cancelInvitation:'invitations',kickFromGuild:'kick',createGuildAuction:'auctions',closeGuildAuction:'auctions',cancelGuildAuction:'auctions',deliverGuildAuction:'auctions',correctGuildAuctionPrice:'auctions',getGuildAuctionWinnerCandidates:'auctions',correctGuildAuctionWinner:'auctions',getGuildAuctionCorrections:'auctions',createQueueItem:'queue',markQueueItemGiven:'queue',deleteQueueItem:'queue'})[action];
}
function guildPermissionKeys_(){return ['dkp','events','raid_review','invitations','kick','auctions','queue'];}
function guildOfficerPermissions_(row){try{const a=JSON.parse(row[4]||'[]');return Array.isArray(a)?a.filter(v=>guildPermissionKeys_().includes(v)):[];}catch(e){return [];}}
function handleGetGuildOfficerPermissions(data){
  const m=guildMembership_(data.targetPlayer);
  if(!m||m[0]!==data.guildId||m[2]!=='officer')return createResponse({success:false,message:'Офицер не найден'});
  return createResponse({success:true,permissions:guildOfficerPermissions_(m)});
}
function handleSetGuildOfficerPermissions(data){
  const m=guildMembership_(data.targetPlayer);
  if(!m||m[0]!==data.guildId||m[2]!=='officer'||!Array.isArray(data.permissions)||data.permissions.some(v=>!guildPermissionKeys_().includes(v)))return createResponse({success:false,message:'Некорректные полномочия'});
  const sh=getSheet('GuildMembers');const rows=sh.getDataRange().getValues();const i=rows.findIndex((r,i)=>i>0&&r[0]===m[0]&&r[1]===m[1]);
  if(i<1)return createResponse({success:false,message:'Офицер не найден'});
  sh.getRange(1,5).setValue('Permissions');sh.getRange(i+1,5).setValue(JSON.stringify([...new Set(data.permissions)]));
  return createResponse({success:true});
}
