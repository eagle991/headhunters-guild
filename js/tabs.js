// ============================================================
// 📑 ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК (v18) — финальная версия
// ============================================================

async function switchMainTab(tab, e) {
    if ((tab === 'admin' || tab === 'guildAdmin' || tab === 'analytics') && !isModerator()) {
        showToast('Этот раздел доступен Модераторам и Админам', 'error');
        return;
    }

    document.querySelectorAll('#mainTabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const btn = document.querySelector('#mainTabs .tab-btn[data-tab="' + tab + '"]');
    if (btn) btn.classList.add('active');

    document.querySelectorAll('.tab-content').forEach(function(s) { s.classList.add('hidden'); });
    const target = document.getElementById(tab + 'Content');
    if (target) target.classList.remove('hidden');

    switch (tab) {
        case 'home':
            loadAnnouncements();
            loadEventTimers();
            loadEventStats();
            loadRecentWinners();
            loadPublicTops('bm');
            break;
        case 'cabinet':
            loadPlayerData();
            loadPlayerSkills();
            loadPlayerItems();
            loadCharacterScreenshots();
            break;
        case 'dkp':
            setDkpMode(currentDkpMode);
            break;
        case 'auction':
            loadActiveAuctions();
            loadAuctionHistory();
            loadItemsForGuestAuction();
            break;
        case 'queue':
            loadQueueItems();
            if (isModerator()) {
                loadPlayersForQueue();
                loadAllItemsForQueueSelect();
                const add = document.getElementById('tabQueueAdd');
                if (add) add.classList.remove('hidden');
            }
            break;
        case 'calendar':
            loadCalendarPlayers();
            loadCalendar();
            toggleCalendarAddBlock();
            break;
        case 'players':
            loadPlayersTop();
            break;
        case 'guilds':
            loadMyGuild();
            loadAllGuilds();
            break;
        case 'analytics':
            loadAnalytics();
            break;
        case 'info':
            loadInfoContent();
            break;
        case 'guildAdmin':
            loadGuildAdmin();
            break;
        case 'admin':
            switchAdminTab(adminCurrentTab);
            break;
    }
}

// Топ игроков на вкладке «Игроки»
async function loadPlayersTop() {
    await loadPublicTops(currentTopType.mainTopList, 'playersList');
}

async function loadItemsForGuestAuction() {
    if (!allItems.length) {
        const res = await api({ action: 'getItems' });
        if (res.success) allItems = res.items || [];
    }
}
