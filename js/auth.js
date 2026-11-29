// ============================================================
// 🔐 АВТОРИЗАЦИЯ
// ============================================================

function showAuthScreen() {
    document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
    const a = document.getElementById('authScreen');
    if (a) a.classList.add('active');
}

function showAppScreen() {
    document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
    const a = document.getElementById('appScreen');
    if (a) a.classList.add('active');
}

function switchAuthTab(t, e) {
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

function showAuthMessage(text, isError) {
    const m = document.getElementById('authMessage');
    if (!m) return;
    m.innerText = text;
    m.className = 'message ' + (isError ? 'error' : 'success');
    m.style.display = 'block';
}

async function handleAuth(e, action) {
    e.preventDefault();
    let payload = {};
    let remember = false;

    if (action === 'login') {
        payload = {
            action: 'login',
            nickname: document.getElementById('loginNick').value,
            password: document.getElementById('loginPass').value
        };
        remember = document.getElementById('rememberMe').checked;
    } else if (action === 'register') {
        payload = {
            action: 'register',
            nickname: document.getElementById('regNick').value,
            password: document.getElementById('regPass').value
        };
        remember = true; // после регистрации сессию сохраняем
    } else if (action === 'guest') {
        payload = {
            action: 'registerGuest',
            nickname: document.getElementById('guestNick').value,
            password: document.getElementById('guestPass').value
        };
        remember = true;
    }

    if (!payload.nickname || (action !== 'guest' && !payload.password)) {
        showAuthMessage('Заполните все поля', true);
        return;
    }

    const res = await api(payload);
    if (!res.success) { showAuthMessage(res.message || 'Ошибка', true); return; }

    // Сохраняем ТОЛЬКО токен — пароль уходит и не запоминается
    saveToken(res.token, remember);
    currentUser = res.profile.nickname;
    currentRole = res.profile.role;

    // Поле пароля очищаем сразу
    ['loginPass', 'regPass', 'guestPass'].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    await enterApp();
}

// Восстановление сессии при загрузке страницы
async function restoreSession() {
    if (!getToken()) { showAuthScreen(); return; }
    const res = await api({ action: 'getSessionInfo' });
    if (res.success && res.profile) {
        currentUser = res.profile.nickname;
        currentRole = res.profile.role;
        await enterApp();
    } else {
        clearToken();
        currentUser = null;
        currentRole = null;
        showAuthScreen();
    }
}

// Вход в приложение: подгрузка всего необходимого
async function enterApp() {
    showAppScreen();
    renderHeaderUser();

    // Начальные данные: параллельно, чтобы не жечь лимиты Apps Script
    const data = await apiAll([
        { action: 'getAnnouncements', _key: 'ann' },
        { action: 'getPublicTops', type: 'bm', _key: 'tops' },
        { action: 'getEventTimers', _key: 'timers' },
        { action: 'getTimerSettings', _key: 'timerSettings' },
        { action: 'getPlayerData', _key: 'player' }
    ]);

    if (data.ann.success) renderAnnouncements(data.ann.announcements || []);
    if (data.tops.success) renderPublicTops(data.tops.top || []);
    if (data.timers.success) { eventTimersData = data.timers.timers || []; renderEventTimers(); }
    if (data.timerSettings.success) {
        timerSettings = Object.assign({}, timerSettings, data.timerSettings.settings);
        applyTimerSettingsToStyles();
    }
    if (data.player.success) myPlayerData = data.player.data;

    updateGuildIndicator();
    loadNotifications();
    startNotificationPolling();
    switchMainTab('home');
}

function renderHeaderUser() {
    const el = document.getElementById('headerUser');
    if (!el) return;
    el.innerHTML = 'Позывной: ' + escapeHtml(currentUser) + getRoleBadge(currentRole);
    const badge = document.getElementById('userDkpBadge');
    if (badge && myDkpData) badge.innerText = '💰 ' + fmtNum(myDkpData.balance) + ' DKP';

    // Гостю показываем плашку с предложением зарегистрироваться
    const guestBar = document.getElementById('guestBanner');
    if (guestBar) guestBar.style.display = isGuest() ? 'block' : 'none';
}

async function handleLogout() {
    await api({ action: 'logout' });
    clearToken();
    currentUser = null;
    currentRole = null;
    myDkpData = null;
    myPlayerData = null;
    knownNotificationIds = new Set();
    lastNotificationCount = 0;
    if (notificationPollingInterval) clearInterval(notificationPollingInterval);
    showAuthScreen();
}

// Пароль восстановлению не подлежит без админа — подскажем это в интерфейсе
async function requestPasswordReset(targetNick) {
    // упрощение: гость/игрок пишет админу через почту; админ меняет роль/статус в админке
    const res = await api({ action: 'sendMail', to: 'admin', subject: 'Сброс пароля', body: 'Прошу сбросить пароль для ' + targetNick });
    return res;
}
