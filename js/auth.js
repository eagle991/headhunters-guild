// ============================================================
// 🔐 АВТОРИЗАЦИЯ
// ============================================================

let authAttemptGeneration_ = 0;
const clientButtonDefaults_ = new Map();
const authButtonDefaults_ = new Map();
function resetAuthButtons_() {
    authButtonDefaults_.forEach((value,button) => { button.disabled = value.disabled; button.innerHTML = value.html; button.innerText = value.text; });
}
function captureClientViewDefaults_() {
    document.querySelectorAll('#mainScreen button').forEach(button => {
        if (!clientButtonDefaults_.has(button)) clientButtonDefaults_.set(button, {html:button.innerHTML,disabled:button.disabled});
    });
}
function authAttemptCurrent_(attempt) {
    return attempt.generation === authAttemptGeneration_ && attempt.accountEpoch === clientAccountEpoch_ &&
        attempt.token === getActiveApiSessionToken_() && attempt.sharedToken === localStorage.getItem('rf_session_token') &&
        attempt.user === currentUser && attempt.role === currentRole;
}
function resetClientGuildState_() {
    window._queueGuildId = null; window._allQueueItems = []; window._currentDkpHistory = [];
    if (typeof resetQueueAccess_ === 'function') resetQueueAccess_();
    window._dkpHistoryGeneration = (window._dkpHistoryGeneration || 0) + 1;
    window._dkpHistoryLoading = false; window._dkpHistoryCursor = null; window._dkpHistoryHasMore = false;
    if (typeof myDkpData !== 'undefined') myDkpData = null;
    if (typeof currentAuctionItems !== 'undefined') currentAuctionItems = [];
    if (typeof recentAuctionHistory !== 'undefined') recentAuctionHistory = [];
    if (typeof guildUploadedScreenshots !== 'undefined') guildUploadedScreenshots = [];
    if (typeof guildRecognizedNicks !== 'undefined') guildRecognizedNicks = [];
    if (typeof resetRaidScreenshotsV18 === 'function') resetRaidScreenshotsV18();
    if (typeof resetLegacyGuildDkpDraft_ === 'function') resetLegacyGuildDkpDraft_();
    window._adjustGuildDkpScope = null;
    for (const id of ['myDkpHistory','frozenDkpBlock','guildDkpMembersList','guildAdminDkpRanking','guildDkpHistoryList','queueItemsList','myLootHistory','myUnifiedLootHistory','myUnifiedLootStats','todayActivityBlock','weeklyActivityBlock','eventStatsBlock','recentWinnersBlock','auctionRecentWins','calendarGrid','calendarStats','guildAuctionPanelV18','dashboardGrid','popularItemsList','myWinsList','guildAdminMembersList','guildAdminSettingsPanel','guildAdminEventsList','guildAdminPendingList','guildAdminInvitesList','guildInfoContent','myInvitationsList','guildInvitePlayersList','auctionPlayersList','auctionRatingPreview','guildEventsList','dailyBonusDisplay','personalStatsDisplay','cosmeticsShopList']) {
        const element = document.getElementById(id); if (element) element.textContent = '';
    }
    for (const id of ['queueRecipient','queueItemSelect','auctionItemSelect','adjustGuildDkpPlayer','calendarPlayerFilter']) {
        const element = document.getElementById(id); if (element) element.innerHTML = '<option value="">— Выберите —</option>';
    }
    for (const id of ['myDkpBalance','userDkpBadge','guildDkpBalance','auctionWins','auctionLosses','totalSpent','attendanceRate','attendedEvents','missedEvents','excusedEvents','currentBM']) {
        const element = document.getElementById(id); if (element) element.textContent = '—';
    }
}
function resetClientPrivateState_() {
    if (typeof resetGuildDiscoveryV18_ === 'function') resetGuildDiscoveryV18_();
    if (typeof timerRemindersResetV18 === 'function') timerRemindersResetV18();
    window._myGuild = null; window._playerGuilds = {}; window._clientGuildStartupPending = false;
    resetClientGuildState_();
    if (typeof resetClientNavigationState_ === 'function') resetClientNavigationState_();
    for (const name of ['stopNotificationPolling','stopEventTimersUpdate','hideToast']) {
        if (typeof globalThis[name] === 'function') globalThis[name]();
    }
    const notificationBadge = document.getElementById('notificationBadge');
    if (notificationBadge) { notificationBadge.textContent = '0'; notificationBadge.classList.add('hidden'); }
    if (typeof eventTimersData !== 'undefined') eventTimersData = [];
    if (typeof countdownInterval !== 'undefined' && countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
    if (typeof bidCooldownInterval !== 'undefined' && bidCooldownInterval) { clearInterval(bidCooldownInterval); bidCooldownInterval = null; }
    if (typeof auctionEndInterval !== 'undefined' && auctionEndInterval) { clearInterval(auctionEndInterval); auctionEndInterval = null; }
    if (typeof lastNotificationCount !== 'undefined') lastNotificationCount = 0;
    if (typeof knownNotificationIds !== 'undefined') knownNotificationIds.clear();
    if (typeof myPlayerData !== 'undefined') myPlayerData = null;
    if (typeof myPlayerSkills !== 'undefined') myPlayerSkills = null;
    if (typeof myPlayerItems !== 'undefined') myPlayerItems = null;
    if (typeof playerItemSelections !== 'undefined') playerItemSelections = {};
    if (typeof currentEquipmentSection !== 'undefined') currentEquipmentSection = null;
    if (typeof currentAdminItemSection !== 'undefined') currentAdminItemSection = null;
    if (typeof allProfessionIcons !== 'undefined') allProfessionIcons = {};
    if (typeof allPlayersBioColors !== 'undefined') allPlayersBioColors = {};
    if (typeof siteFeatures !== 'undefined') siteFeatures = {};
    if (typeof allSkills !== 'undefined') allSkills = [];
    if (typeof allItems !== 'undefined') allItems = [];
    if (typeof equipmentSections !== 'undefined') equipmentSections = [];
    if (typeof allEvents !== 'undefined') allEvents = [];
    if (typeof uploadedScreenshots !== 'undefined') uploadedScreenshots = [];
    if (typeof recognizedNicks !== 'undefined') recognizedNicks = [];
    if (typeof allRegisteredNicks !== 'undefined') allRegisteredNicks = [];
    if (typeof matchedNicksMap !== 'undefined') matchedNicksMap = {};
    if (typeof currentIconType !== 'undefined') currentIconType = null;
    if (typeof currentIconId !== 'undefined') currentIconId = null;
    if (typeof currentIconName !== 'undefined') currentIconName = null;
    if (typeof currentEditDkpEntry !== 'undefined') currentEditDkpEntry = null;
    if (typeof currentEditAuctionId !== 'undefined') currentEditAuctionId = null;
    if (typeof currentEditEventId !== 'undefined') currentEditEventId = null;
    if (typeof currentDeleteEventId !== 'undefined') currentDeleteEventId = null;
    if (typeof currentDeleteEventName !== 'undefined') currentDeleteEventName = null;
    if (typeof guildEmblemBase64 !== 'undefined') guildEmblemBase64 = null;
    if (typeof resetCharacterScreenshotsV18 === 'function') resetCharacterScreenshotsV18();
    document.querySelectorAll('.modal-overlay, .screenshot-zoom-modal').forEach(modal => modal.classList.add('hidden'));
    document.querySelectorAll('#mainScreen input, #mainScreen textarea, #mainScreen select, .modal-overlay input, .modal-overlay textarea, .modal-overlay select').forEach(input => {
        if (input.tagName === 'SELECT') input.selectedIndex = 0;
        else if (input.type === 'checkbox' || input.type === 'radio') input.checked = !!input.defaultChecked;
        else input.value = input.defaultValue || '';
    });
    clientButtonDefaults_.forEach((value,button) => {
        if (button.isConnected !== false) { button.disabled = value.disabled; button.innerHTML = value.html; }
    });
    for (const id of ['approvedDataGrid','characterStatsMini','characterNameDisplay','characterProfName','characterProfIcon','characterSilhouette','equipmentSlotsGrid','approvedSkillsList','skillsList','equipmentItemsList','playerStatus','skillsStatus','equipmentStatus','myGuildBlock','headerGuildName','headerGuildIcon','notificationsList','toastMessage','eventTimersContainer','pendingPlayersList','pendingSkillsList','pendingEquipmentList','usersList','actionLogList','deletionRequestsList','auctionDeletionRequestsList','missingListResult','viewPlayerContent','compareStats','myStats','levelDisplay','achievementsList','achievementsCounter','friendsList','friendsCounter','twinksInfo']) {
        const element = document.getElementById(id); if (element) element.textContent = '';
    }
    const inventory = document.getElementById('mmorpgInventoryView'); if (inventory) inventory.classList.add('hidden');
    const indicator = document.getElementById('headerGuildIndicator'); if (indicator) indicator.classList.add('hidden');
    for (const id of ['loginPass','regPass','guestPass','regKey','upgradeKey']) {
        const element = document.getElementById(id); if (element) element.value = '';
    }
}
function refreshClientGuildViews_() {
    if (window._clientGuildStartupPending || !currentUser) return;
    resetClientGuildState_();
    const tab = window._mainTabV18 || 'home';
    // Refresh the active guild-dependent screen without reloading membership.
    const loaders = {
        home:['loadTodayActivity','loadWeeklyActivity','loadEventStats','loadRecentWinners'],
        cabinet:['loadMyLootHistory','loadDailyBonus','loadPersonalStats','loadCosmeticsShop'],
        dkp:['loadMyDkp','loadEventsForSelect','loadGuildDkp'],
        auction:['loadGuildAuctionsV18'],queue:['loadQueueItems','loadPlayersForQueue','loadAllItemsForQueueSelect'],
        calendar:['loadCalendarPlayers'],analytics:['loadAnalytics'],guildAdmin:['loadGuildAdmin'],
        guilds:['loadGuilds','loadGuildsRating']
    };
    (loaders[tab] || []).forEach(name => { if (typeof globalThis[name] === 'function') globalThis[name](); });
    if (tab === 'guilds' && currentRole === 'Админ' && typeof loadInactiveGuilds === 'function') loadInactiveGuilds();
}

function showAuthScreen() {
    document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
    const a = document.getElementById('authScreen');
    if (a) a.classList.add('active');
}

function switchAuthTab(t, e) {
    authAttemptGeneration_++;
    resetAuthButtons_();
    document.querySelectorAll('#authScreen .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    if (e && e.target) e.target.classList.add('active');
    const m = document.getElementById('authMessage');
    if (m) { m.className = 'message'; m.style.display = 'none'; }
    const lf = document.getElementById('loginForm');
    const rf = document.getElementById('registerForm');
    const gf = document.getElementById('guestForm');
    if (lf) lf.classList.add('hidden');
    if (rf) rf.classList.add('hidden');
    if (gf) gf.classList.add('hidden');
    if (t === 'login' && lf) lf.classList.remove('hidden');
    else if (t === 'register' && rf) rf.classList.remove('hidden');
    else if (t === 'guest' && gf) gf.classList.remove('hidden');
}

async function handleAuth(e, action) {
    e.preventDefault();
    const attempt = {generation:++authAttemptGeneration_,accountEpoch:clientAccountEpoch_,token:getActiveApiSessionToken_(),sharedToken:localStorage.getItem('rf_session_token'),user:currentUser,role:currentRole};
    const msg = document.getElementById('authMessage');
    let btn, payload = { action: action };
    
    if (action === 'login') {
        btn = document.getElementById('loginBtn');
        payload.nickname = document.getElementById('loginNick').value.trim();
        payload.password = document.getElementById('loginPass').value;
        if (document.getElementById('rememberMe').checked) {
            localStorage.setItem('rf_saved_login', payload.nickname);
            localStorage.removeItem('rf_saved_password');
        } else {
            localStorage.removeItem('rf_saved_login');
            localStorage.removeItem('rf_saved_password');
        }
    } else if (action === 'register') {
        btn = document.getElementById('regBtn');
        payload.nickname = document.getElementById('regNick').value.trim();
        payload.password = document.getElementById('regPass').value;
        payload.roleKey = document.getElementById('regKey').value;
    } else if (action === 'guest') {
        btn = document.getElementById('guestBtn');
        payload.action = 'registerGuest';
        payload.nickname = document.getElementById('guestNick').value.trim();
        payload.password = document.getElementById('guestPass').value;
    }
    
    if (btn) {
        if (!authButtonDefaults_.has(btn)) authButtonDefaults_.set(btn, {html:btn.innerHTML,text:btn.innerText,disabled:btn.disabled});
        btn.disabled = true;
        const ot = authButtonDefaults_.get(btn).text;
        btn.innerHTML = '<span class="loader"></span> ...';
        if (msg) { msg.className = 'message'; msg.style.display = 'none'; }
        let acceptedScope = null;
        try {
            const r = await apiRequest(payload);
            const res = await r.json();
            if (!authAttemptCurrent_(attempt)) {
                // A competing login/logout overtook this response. Revoke only
                // the unused token issued by this request, without changing UI.
                if (typeof res.sessionToken === 'string' && res.sessionToken) rawApiRequest({action:'logoutSession'}, res.sessionToken).catch(console.error);
                return;
            }
            if (res.success) {
                if (msg) { msg.className = 'message success'; msg.innerText = res.message; }
                if (res.sessionToken) {
                    setActiveApiSessionToken_(res.sessionToken);
                    resetClientPrivateState_();
                    setClientIdentity_(payload.nickname, res.role);
                    acceptedScope = captureClientScope_();
                    setTimeout(function() { if (attempt.generation === authAttemptGeneration_ && clientScopeCurrent_(acceptedScope)) showMainScreen(); }, 500);
                }
            } else {
                if (msg) { msg.className = 'message error'; msg.innerText = res.message; }
            }
        } catch (err) {
            if (!authAttemptCurrent_(attempt)) return;
            console.error('[RF NEXT] Вход или регистрация: соединение с сервером недоступно', err);
            if (msg) { msg.className = 'message error'; msg.innerText = 'Нет связи с сервером. Проверьте развертывание Google Apps Script: доступ «Все», выполнение от владельца и правильный адрес /exec. При ошибке CORS обратитесь к администратору сайта.'; }
        } finally {
            if (authAttemptCurrent_(attempt) || acceptedScope && clientScopeCurrent_(acceptedScope)) {
                btn.disabled = false;
                btn.innerText = ot;
                if (msg) msg.style.display = 'block';
            }
        }
    }
}

function showMainScreen() {
    const scope = beginClientTask_('main-startup');
    captureClientViewDefaults_();
    document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
    const main = document.getElementById('mainScreen');
    if (main) main.classList.add('active');
    
    const pn = document.getElementById('playerNick');
    if (pn) pn.innerText = currentUser;
    
    const rb = document.getElementById('roleBadge');
    if (rb) {
        if (currentRole === 'Гость') {
            rb.innerText = '👁 Гость';
            rb.className = 'role-badge role-guest';
        } else {
            rb.innerText = currentRole;
            rb.className = 'role-badge';
            if (currentRole === 'Админ') rb.classList.add('role-admin');
            else if (currentRole === 'Модератор') rb.classList.add('role-mod');
            else rb.classList.add('role-player');
        }
    }
    
    const previewButton = document.getElementById('adminRolePreviewButton');
    if (previewButton) previewButton.classList.toggle('hidden', currentRole !== 'Админ');
    if (window.RFRolePreview && currentRole !== 'Админ') window.RFRolePreview.close();

    const tabAdmin = document.getElementById('tabAdmin');
    if (tabAdmin) tabAdmin.classList.toggle('hidden', currentRole !== 'Админ');
    const tabAdminUsers = document.getElementById('tabAdminUsers');
    if (tabAdminUsers) tabAdminUsers.classList.toggle('hidden', currentRole !== 'Админ');
    
    const isGuest = currentRole === 'Гость';
    const guestBanner = document.getElementById('guestBanner');
    if (guestBanner) guestBanner.classList.toggle('hidden', !isGuest);
    
    localStorage.setItem('rf_session', JSON.stringify({
        user: currentUser,
        role: currentRole,
        timestamp: Date.now()
    }));
    
    loadSiteFeatures().then(() => { if (clientScopeCurrent_(scope)) loadAnnouncements(); });
    window.rfProfileReadyV112_=null;
    window.rfProfileOnboardShownForV112_=null;
    loadPlayerData();
    loadPlayerSkills();
    loadPlayerItems();
    loadPublicTops();
    loadUserEmail();
    if (typeof rfRecoveryOnMainScreenV18_ === 'function') rfRecoveryOnMainScreenV18_();
    
    const homeBtn = document.querySelector('#mainTabs .tab-btn[data-tab="home"]');
    switchMainTab('home', { target: homeBtn }, {deferLoad:true});
    window._clientGuildStartupPending = true;
    Promise.resolve(loadMyGuild()).then(() => {
        if (!clientScopeCurrent_(scope)) return;
        window._clientGuildStartupPending = false;
        loadMyDkp(); loadMyLootHistory(); startNotificationPolling();
        if (window._mainTabV18 === 'home') switchMainTab('home', {target:homeBtn});
        else refreshClientGuildViews_();
        setTimeout(() => { if (clientScopeCurrent_(scope)) loadEventTimers(); }, 1000);
    }).catch(error => {
        if (!clientScopeCurrent_(scope)) return;
        window._clientGuildStartupPending = false;
        if (!isClientScopeError_(error)) console.error(error);
    });
}

function logout() {
    if (typeof timerRemindersLogoutV18 === 'function') timerRemindersLogoutV18();
    authAttemptGeneration_++;
    resetAuthButtons_();
    apiRequest({action: 'logoutSession'}).catch(console.error);
    const clearedSharedSession = clearActiveApiSessionToken_();
    stopNotificationPolling();
    stopEventTimersUpdate();
    lastNotificationCount = 0;
    knownNotificationIds.clear();
    setClientIdentity_(null, null);
    resetClientPrivateState_();
    myPlayerData = null;
    myPlayerSkills = null;
    myPlayerItems = null;
    myDkpData = null;
    playerItemSelections = {};
    currentEquipmentSection = null;
    uploadedScreenshots = [];
    recognizedNicks = [];
    resetCharacterScreenshotsV18();
    if (countdownInterval) clearInterval(countdownInterval);
    if (bidCooldownInterval) { clearInterval(bidCooldownInterval); bidCooldownInterval = null; }
    if (auctionEndInterval) { clearInterval(auctionEndInterval); auctionEndInterval = null; }
    if (clearedSharedSession) {
        localStorage.removeItem('rf_saved_login');
        localStorage.removeItem('rf_saved_password');
    }
    
    document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
    const ps = document.getElementById('publicScreen');
    if (ps) ps.classList.add('active');
    const am = document.getElementById('authMessage');
    if (am) am.style.display = 'none';
    const plp = document.getElementById('publicLoginPrompt');
    if (plp) plp.style.display = 'block';
    const gb = document.getElementById('guestBanner');
    if (gb) gb.classList.add('hidden');
    
    loadPublicTops();
    loadTodayActivity();
    loadWeeklyActivity();
    loadEventStats();
    loadRecentWinners();
}

function clearSavedCredentials() {
    if (confirm('Очистить сохранённые данные?')) {
        localStorage.removeItem('rf_saved_login');
        localStorage.removeItem('rf_saved_password');
        const ln = document.getElementById('loginNick'); if (ln) ln.value = '';
        const lp = document.getElementById('loginPass'); if (lp) lp.value = '';
        const rm = document.getElementById('rememberMe'); if (rm) rm.checked = false;
        const i = document.getElementById('savedIndicator'); if (i) i.style.display = 'none';
        alert('✅ Очищено!');
    }
}

function showUpgradeToPlayerModal() {
    const nick = document.getElementById('upgradeNick');
    if (nick) nick.innerText = currentUser;
    document.getElementById('upgradeModal').classList.remove('hidden');
}

function closeUpgradeModal() {
    document.getElementById('upgradeModal').classList.add('hidden');
}

async function upgradeToPlayer() {
    const scope = beginClientTask_('upgrade-role');
    const key = document.getElementById('upgradeKey').value;
    const msg = document.getElementById('upgradeMessage');
    const token = getActiveApiSessionToken_();
    try {
        const r = await apiRequest({ action: 'upgradeRole', roleKey: key }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!apiSessionMatches_(token)) throw new Error('Сессия изменилась');
        if (msg) {
            if (res.success) {
                const newRole = res.role;
                msg.className = 'message success';
                msg.innerText = '✅ Вы теперь ' + newRole + '!';
                setClientIdentity_(currentUser, newRole);
                const updatedScope = captureClientScope_();
                setTimeout(function() { if (clientScopeCurrent_(updatedScope)) { closeUpgradeModal(); forceReload(); } }, 1500);
            } else {
                msg.className = 'message error';
                msg.innerText = '❌ ' + res.message;
            }
        }
    } catch (e) {
        if (!clientScopeCurrent_(scope)) return;
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; }
    }
}
