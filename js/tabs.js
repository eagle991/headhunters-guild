// ============================================================
// 📑 ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК (v18)
// ============================================================

async function switchMainTab(tab, e) {
    // Гостю запрещаем админ-вкладки заранее (сервер всё равно проверит)
    if ((tab === 'admin' || tab === 'guildAdmin' || tab === 'analytics') && !isModerator()) {
        showToast('Этот раздел доступен Модераторам и Админам', 'error');
        return;
    }

    // Деактивируем вкладки
    document.querySelectorAll('#mainTabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    const btn = document.querySelector('#mainTabs .tab-btn[data-tab="' + tab + '"]');
    if (btn) btn.classList.add('active');

    // Прячем всё содержимое
    document.querySelectorAll('.tab-content').forEach(function(s) { s.classList.add('hidden'); });
    const target = document.getElementById(tab + 'Content');
    if (target) target.classList.remove('hidden');

    // Ленивая загрузка данных модуля при первом/повторном открытии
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
            if (isModerator()) loadPlayersForQueue(); // селекты пригодятся и для аукциона
            else loadItemsForGuestAuction();
            break;
        case 'queue':
            loadQueueItems();
            if (isModerator()) { loadPlayersForQueue(); loadAllItemsForQueueSelect(); document.getElementById('tabQueueAdd').classList.remove('hidden'); }
            break;
        case 'calendar':
            loadCalendarPlayers();
            loadCalendar();
            toggleCalendarAddBlock();
            break;
        case 'players':
            loadAllPlayers();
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
            if (isAdmin()) document.getElementById('tabAdmin').classList.add('admin-tab');
            switchAdminTab(adminCurrentTab);
            break;
    }
}

// Для гостей — только справочники для просмотра аукциона
async function loadItemsForGuestAuction() {
    if (!allItems.length) {
        const res = await api({ action: 'getItems' });
        if (res.success) allItems = res.items || [];
    }
}
