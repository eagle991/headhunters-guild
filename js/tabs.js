// ============================================================
// 🗂️ ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК
// ============================================================

// Account changes restore private navigation without starting requests for the
// identity that is leaving. The next main-tab entry loads its visible section.
function resetClientNavigationState_() {
    if (typeof RFMobile !== 'undefined') RFMobile.closeMore();
    const options = {deferLoad:true};
    switchDkpMode('global', options);
    switchDkpTab('my', null, options);
    switchAuctionTab('guild', null, options);
    switchQueueTab('list', null, options);
    switchAdminTab('settings', null, options);
    switchGuildAdminTab('members', null, options);
    const submit = document.getElementById('tabDkpSubmit');
    if (submit) submit.classList.add('hidden'); // guild requests use the guild screenshot flow
    const add = document.getElementById('tabQueueAdd');
    if (add) add.classList.add('hidden');
    const players = document.getElementById('playersList');
    if (players) players.classList.remove('hidden');
    const compare = document.getElementById('compareView');
    if (compare) compare.classList.add('hidden');
    for (const [id,label] of [['myNick','Мой'],['compareNick','Противник']]) {
        const element = document.getElementById(id); if (element) element.textContent = label;
    }
    invalidateClientTask_('analytics:compare');
}

function siteScopedEconomyTitleV101_() {
    const guild = typeof window !== 'undefined' ? window._myGuild : null;
    const name = guild && guild.name ? String(guild.name) : 'Нет выбранной гильдии';
    for (const [id,label] of [['scopeGuildDkp','DKP'],['scopeGuildAuction','Аукционы'],['scopeGuildQueue','Очередь']]) {
        const node = document.getElementById(id);
        if (node) node.textContent = '🏰 '+label+' — '+name+' (только ваша гильдия)';
    }
}
function switchMainTab(t, e, options = {}) {
    if (t === 'analytics') t = 'cabinet'; // legacy analytics deep link -> personal character stats
    // A deep link must not start guild-bound reads for a user without membership.
    if (['dkp','auction','queue','calendar'].includes(t) && !window._myGuild && options.deferLoad !== true) t = 'community';
    if (t === 'admin' && currentRole !== 'Админ') t = 'home';
    if (t === 'management' && !(currentRole === 'Админ' || (typeof guildManagerV101_ === 'function' ? guildManagerV101_() : window._myGuild && window._myGuild.role === 'leader'))) t = 'home';
    if (t === 'guildAdmin' && !(typeof guildManagerV101_ === 'function' ? guildManagerV101_() : window._myGuild && window._myGuild.role === 'leader')) t = 'guilds';
    siteScopedEconomyTitleV101_();
    window._mainTabV18 = t;
    const releaseTab = document.getElementById('tabAdminUpdates');
    if (releaseTab) releaseTab.classList.toggle('hidden', currentRole !== 'Админ');
    document.querySelectorAll('#mainTabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const selectedMainTab = document.querySelector('#mainTabs .tab-btn[data-tab="' + t + '"]');
    if (selectedMainTab) selectedMainTab.classList.add('active');
    if (typeof RFMobile !== 'undefined') RFMobile.syncNav(t);
    
    const tabs = ['home', 'cabinet', 'dkp', 'auction', 'queue', 'calendar', 'players', 'guilds', 'community', 'management', 'analytics', 'info', 'guildAdmin', 'admin'];
    for (let i = 0; i < tabs.length; i++) {
        const c = document.getElementById(tabs[i] + 'Content');
        if (c) {
            if (tabs[i] === t) c.classList.remove('hidden');
            else c.classList.add('hidden');
        }
    }
    
    const tabCreate = document.getElementById('tabAuctionCreate');
    if (tabCreate) {
        tabCreate.classList.add('hidden'); // guild auction creation is inside the guild panel
    }
    if (typeof syncNavigationV101_ === 'function') syncNavigationV101_(t);
    if (options.deferLoad === true) return;
    if (t === 'home') { loadAnnouncements(); loadPublicTops(); loadEventTimers(); loadTodayActivity(); loadWeeklyActivity(); loadEventStats(); loadRecentWinners(); }
    if (t === 'players') { loadAllPlayers(); loadGuildsRating(); }
    if (t === 'dkp') {
        loadMyDkp();
        if (currentDkpMode === 'guild') loadGuildDkp();
        const submitTab = document.getElementById('tabDkpSubmit');
        if (submitTab) submitTab.classList.add('hidden'); // old global DKP submission retired
        const submit = document.getElementById('dkpSubmitContent');
        if (currentRole === 'Гость' && submit && !submit.classList.contains('hidden')) switchDkpTab('my', null, {deferLoad:true});
    }
    if (t === 'auction') { switchAuctionTab('guild', {target:document.getElementById('tabAuctionGuild')}); }
    if (t === 'queue') switchQueueTab('list');
    if (t === 'calendar') loadCalendarPlayers();
    if (t === 'cabinet') {
        loadMyLootHistory();
        renderMmorpgInventory();
        loadUserEmail();
        loadPlayerLevel();
        loadDailyBonus();
        loadAchievements();
        loadPersonalStats();
        if (typeof loadPlayerAnalytics === 'function') loadPlayerAnalytics();
        loadCosmeticsShop();
        loadTwinksInfo();
        loadCharacterScreenshots();
    }
    if (t === 'guilds') {
        loadMyGuild();
        if (currentRole === 'Админ') loadInactiveGuilds();
    }
    if (t === 'community') { loadGuilds(); loadFriends(); }
    if (t === 'management') { if (typeof refreshNavigationAccessV101_ === 'function') refreshNavigationAccessV101_(); }
    // Legacy analytics content is rehomed into character and guild screens.
    if (t === 'info') loadInfoContent();
    if (t === 'guildAdmin') {
        if (typeof guildManagerV101_ === 'function' && guildManagerV101_()) {
            loadGuildAdmin();
        } else {
            alert('⛔ Доступ только для лидеров и офицеров');
            const homeBtn = document.querySelector('#mainTabs .tab-btn[data-tab="home"]');
            switchMainTab('home', { target: homeBtn });
        }
    }
    if (t === 'admin') {
        loadPendingPlayers();
        if (currentRole === 'Админ' || currentRole === 'Модератор') loadAllUsers();
    }
}

function switchDkpTab(t, e, options = {}) {
    if (!['my','rating'].includes(t)) t = 'my';
    document.querySelectorAll('#dkpGlobalContent > .tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const button = document.getElementById({my:'tabDkpMy',submit:'tabDkpSubmit',rating:'tabDkpRating'}[t]);
    if (button) button.classList.add('active');
    const my = document.getElementById('dkpMyContent');
    if (my) my.classList.toggle('hidden', t !== 'my');
    const submit = document.getElementById('dkpSubmitContent');
    if (submit) submit.classList.toggle('hidden', t !== 'submit');
    const rating = document.getElementById('dkpRatingContent');
    if (rating) rating.classList.toggle('hidden', t !== 'rating');
    if (options.deferLoad === true) return;
    if (t === 'my') loadMyDkp();
    if (t === 'submit') { if (typeof showGuildSubmitDkpModal === 'function') showGuildSubmitDkpModal(); }
    if (t === 'rating') loadDkpRating();
}

function switchDkpMode(mode, options = {}) {
    currentDkpMode = mode;
    const globalTab = document.getElementById('dkpModeGlobal');
    const guildTab = document.getElementById('dkpModeGuild');
    const globalContent = document.getElementById('dkpGlobalContent');
    const guildContent = document.getElementById('dkpGuildContent');
    
    if (globalTab) globalTab.classList.toggle('active', mode === 'global');
    if (guildTab) guildTab.classList.toggle('active', mode === 'guild');
    if (globalContent) globalContent.classList.toggle('hidden', mode !== 'global');
    if (guildContent) guildContent.classList.toggle('hidden', mode !== 'guild');
    
    if (options.deferLoad === true) return;
    if (mode === 'guild') loadGuildDkp();
    else loadMyDkp();
}

function switchAuctionTab(t, e, options = {}) {
    if(t!=='guild'){t='guild';e={target:document.getElementById('tabAuctionGuild')};}
    document.querySelectorAll('#auctionContent > .tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const button = document.getElementById('tabAuctionGuild');
    if (button) button.classList.add('active');
    const active = document.getElementById('auctionActiveContent');
    if (active) active.classList.toggle('hidden', t !== 'active');
    const completed = document.getElementById('auctionCompletedContent');
    if (completed) completed.classList.toggle('hidden', t !== 'completed');
    const create = document.getElementById('auctionCreateContent');
    if (create) create.classList.toggle('hidden', t !== 'create');
    const guild=document.getElementById('auctionGuildContent');if(guild)guild.classList.toggle('hidden',t!=='guild');
    if (options.deferLoad === true) return;
    if(t==='guild')loadGuildAuctionsV18();
    if (t === 'active') loadActiveAuctions();
    if (t === 'completed') loadCompletedAuctions();
    if (t === 'create') { loadPlayersForAuction(); loadAuctionSectionsDynamic(); toggleAuctionTypeFields(); }
}

function switchQueueTab(t, e, options = {}) {
    if (!['list','add','myloot'].includes(t)) t = 'list';
    if (t === 'add' && !canManageQueue_()) t = 'list';
    document.querySelectorAll('#queueContent > .tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const button = document.getElementById({list:'tabQueueList',add:'tabQueueAdd',myloot:'tabQueueMyLoot'}[t]);
    if (button) button.classList.add('active');
    const list = document.getElementById('queueListContent');
    if (list) list.classList.toggle('hidden', t !== 'list');
    const add = document.getElementById('queueAddContent');
    if (add) add.classList.toggle('hidden', t !== 'add');
    const loot = document.getElementById('queueMyLootContent');
    if (loot) loot.classList.toggle('hidden', t !== 'myloot');
    if (options.deferLoad === true) return;
    if (t === 'list') loadQueueItems();
    if (t === 'add') { loadPlayersForQueue(); loadAllItemsForQueueSelect(); }
    if (t === 'myloot') { loadMyUnifiedLootStats(); loadMyUnifiedLootHistory(); }
}

function switchAdminTab(t, e, options = {}) {
    if (currentRole !== 'Админ' && options.deferLoad !== true) return;
    if(['players','skillsPending','equipmentPending','dkpPending','dkpAdjust'].includes(t)){t='settings';e={target:document.getElementById('tabAdminSettings')};}
    document.querySelectorAll('#adminContent > .tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const button = document.getElementById('tabAdmin' + t.charAt(0).toUpperCase() + t.slice(1));
    if (button) button.classList.add('active');
    
    for (const id of ['tabAdminUpdates','tabAdminEconomy']) {
        const node=document.getElementById(id); if(node)node.classList.toggle('hidden',currentRole !== 'Админ');
    }
    if (['updates','economy'].includes(t) && currentRole !== 'Админ') { alert('Только глобальный администратор'); return; }
    const tabs = ['players','skillsPending','equipmentPending','dkpPending','events','dkpAdjust','skills','items','users','settings','features','timers','announcements','log','missing','export','twinks','economy','updates'];
    for (let i = 0; i < tabs.length; i++) {
        const c = document.getElementById('admin' + tabs[i].charAt(0).toUpperCase() + tabs[i].slice(1) + 'Content');
        if (c) c.classList.toggle('hidden', tabs[i] !== t);
    }
    
    if (typeof syncSiteAdminNavV101_ === 'function') syncSiteAdminNavV101_(t);
    if (options.deferLoad === true) return;
    if (t === 'skills') loadAdminSkills();
    if (t === 'skillsPending') loadPendingSkills();
    if (t === 'equipmentPending') loadPendingEquipment();
    if (t === 'dkpPending') loadPendingDkp();
    if (t === 'events') loadAdminEvents();
    if (t === 'items') { loadEquipmentSectionsDynamic(); loadAdminItems(); }
    if (t === 'users') { loadAllUsers(); }
    if (t === 'settings') { loadSiteBackgroundSettings(); loadProfessionIconsAdmin(); }
    if (t === 'features') loadAdminFeatures();
    if (t === 'timers') loadAdminTimers();
    if (t === 'announcements') loadAdminAnnouncements();
    if (t === 'log') loadActionLog();
    if (t === 'missing') loadMissingItemNames();
    if (t === 'twinks') loadAdminTwinksList();
    if (t === 'updates') loadReleaseUpdaterStatus();
    if (t === 'economy') loadSiteGlobalEconomyV101();
}

function switchGuildAdminTab(tab, event, options = {}) {
    // Do not fetch a management page when the officer has no matching grant.
    if (options.deferLoad !== true && typeof canGuildAdminTabV115_ === 'function' && !canGuildAdminTabV115_(tab)) {
        const fallback = ['members','invites','events','dkp','pending','review','planner'].find(canGuildAdminTabV115_);
        if (!fallback) return;
        tab=fallback;
    }
    const tabs = ['members', 'dkp', 'events', 'pending', 'settings', 'gear', 'freshness', 'review', 'invites', 'planner', 'audit', 'history'];
    for (const t of tabs) {
        const btn = document.getElementById('tabGuildAdmin' + t.charAt(0).toUpperCase() + t.slice(1));
        const content = document.getElementById('guildAdmin' + t.charAt(0).toUpperCase() + t.slice(1) + 'Content');
        if (btn) btn.classList.toggle('active', t === tab);
        if (content) content.classList.toggle('hidden', t !== tab);
    }
    const result = document.getElementById('guild84Result');
    if (result) result.classList.toggle('hidden', tab !== 'planner' && tab !== 'audit' && tab !== 'history');
    if (typeof syncGuildAdminNavV101_ === 'function') syncGuildAdminNavV101_(tab);
    if (options.deferLoad === true) return;
    if (tab === 'members') loadGuildAdminMembers();
    else if (tab === 'dkp') loadGuildDkpRanking();
    else if (tab === 'events') loadGuildEvents();
    else if (tab === 'pending') loadGuildPendingDkp();
    else if (tab === 'settings') loadGuildAdminSettings();
    else if (tab === 'gear') loadGuildGearAuditV18();
    else if (tab === 'freshness') loadGuildProfileFreshnessV18();
    else if (tab === 'review') loadGuildProfileReviewV18();
    else if (tab === 'planner') {guild84Load('raids');}
    else if (tab === 'invites') {loadGuildPendingInvitations();if(typeof loadGuildPendingApplicationsV18_==='function')loadGuildPendingApplicationsV18_();}
}

// ============================================================
// 🛡️ ФОРМЫ КАБИНЕТА
// ============================================================

function showEditForm() {
    const am = document.getElementById('approvedMessage'); if (am) am.classList.add('hidden');
    const ag = document.getElementById('approvedDataGrid'); if (ag) ag.classList.add('hidden');
    const inv = document.getElementById('mmorpgInventoryView'); if (inv) inv.classList.add('hidden');
    const f = document.getElementById('playerDataForm'); if (f) f.classList.remove('hidden');
    const csb = document.getElementById('characterScreenshotsBlock'); if (csb) csb.classList.remove('hidden');
}

function showSkillsEditForm() {
    const am = document.getElementById('skillsApprovedMessage'); if (am) am.classList.add('hidden');
    const al = document.getElementById('approvedSkillsList'); if (al) al.classList.add('hidden');
    const f = document.getElementById('skillsForm'); if (f) f.classList.remove('hidden');
}

function showEquipmentEditForm() {
    const inv = document.getElementById('mmorpgInventoryView'); if (inv) inv.classList.add('hidden');
    const am = document.getElementById('equipmentApprovedMessage'); if (am) am.classList.add('hidden');
    const f = document.getElementById('equipmentForm'); if (f) f.classList.remove('hidden');
    buildEquipmentTabs();
    if (equipmentSections.length > 0 && !currentEquipmentSection) selectEquipmentSection(equipmentSections[0]);
    else renderEquipmentItems();
}

function backToInventory() {
    const f = document.getElementById('equipmentForm'); if (f) f.classList.add('hidden');
    const inv = document.getElementById('mmorpgInventoryView');
    if (inv) { inv.classList.remove('hidden'); renderMmorpgInventory(); }
    const am = document.getElementById('equipmentApprovedMessage');
    if (am && myPlayerItems && myPlayerItems.status === 'approved') am.classList.remove('hidden');
}
