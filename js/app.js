// ============================================================
// 🚀 RF ONLINE NEXT v18.0-test101 — ТОЧКА ВХОДА
// ============================================================

// ============================================================
// 🖱️ DRAG & DROP ДЛЯ СКРИНШОТОВ
// ============================================================

function initDragAndDrop() {
    const ua = document.getElementById('screenshotUploadArea');
    if (ua) {
        ua.addEventListener('dragover', function(e) { e.preventDefault(); ua.classList.add('dragover'); });
        ua.addEventListener('dragleave', function() { ua.classList.remove('dragover'); });
        ua.addEventListener('drop', function(e) {
            e.preventDefault();
            ua.classList.remove('dragover');
            const f = Array.from(e.dataTransfer.files).filter(function(x) { return x.type.startsWith('image/'); });
            if (f.length > 0) addScreenshots(f);
        });
    }
    
    const block1 = document.getElementById('screenshotBlock1');
    if (block1) {
        block1.addEventListener('dragover', function(e) { e.preventDefault(); block1.style.borderColor = 'var(--accent)'; block1.style.background = 'var(--accent-soft)'; });
        block1.addEventListener('dragleave', function() { block1.style.borderColor = ''; block1.style.background = ''; });
        block1.addEventListener('drop', function(e) {
            e.preventDefault();
            block1.style.borderColor = '';
            block1.style.background = '';
            const files = Array.from(e.dataTransfer.files).filter(function(f) { return f.type.startsWith('image/'); });
            if (files.length > 0) {
                const input = document.getElementById('charScreenshot1');
                if (input) {
                    const dt = new DataTransfer();
                    dt.items.add(files[0]);
                    input.files = dt.files;
                    handleCharacterScreenshot({ target: input }, 1);
                }
            }
        });
    }
    
    const block2 = document.getElementById('screenshotBlock2');
    if (block2) {
        block2.addEventListener('dragover', function(e) { e.preventDefault(); block2.style.borderColor = 'var(--accent)'; block2.style.background = 'var(--accent-soft)'; });
        block2.addEventListener('dragleave', function() { block2.style.borderColor = ''; block2.style.background = ''; });
        block2.addEventListener('drop', function(e) {
            e.preventDefault();
            block2.style.borderColor = '';
            block2.style.background = '';
            const files = Array.from(e.dataTransfer.files).filter(function(f) { return f.type.startsWith('image/'); });
            if (files.length > 0) {
                const input = document.getElementById('charScreenshot2');
                if (input) {
                    const dt = new DataTransfer();
                    dt.items.add(files[0]);
                    input.files = dt.files;
                    handleCharacterScreenshot({ target: input }, 2);
                }
            }
        });
    }
    
    const area = document.getElementById('emblemUploadArea');
    if (area) {
        area.addEventListener('dragover', function(e) { e.preventDefault(); area.style.borderColor = 'var(--accent)'; area.style.background = 'var(--accent-soft)'; });
        area.addEventListener('dragleave', function() { area.style.borderColor = ''; area.style.background = ''; });
        area.addEventListener('drop', function(e) {
            e.preventDefault();
            area.style.borderColor = '';
            area.style.background = '';
            const files = Array.from(e.dataTransfer.files).filter(function(f) { return f.type.startsWith('image/'); });
            if (files.length > 0) {
                const input = document.getElementById('guildEmblemInput');
                if (input) {
                    const dt = new DataTransfer();
                    dt.items.add(files[0]);
                    input.files = dt.files;
                    handleGuildEmblemSelect({ target: input });
                }
            }
        });
    }
}

// ============================================================
// ⌨️ ГЛОБАЛЬНЫЕ ОБРАБОТЧИКИ
// ============================================================

function initGlobalHandlers() {
    document.addEventListener('click', function(e) {
        const modal = document.getElementById('screenshotZoomModal');
        if (!modal || modal.classList.contains('hidden')) return;
        if (e.target === modal) closeScreenshotZoom();
    });
    
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' || e.keyCode === 27) {
            const zoomModal = document.getElementById('screenshotZoomModal');
            if (zoomModal && !zoomModal.classList.contains('hidden')) {
                closeScreenshotZoom();
                return;
            }
            const otherModals = [
                'imageModal', 'bidModal', 'iconModal',
                'editEventModal', 'deleteEventModal',
                'dkpDetailsModal', 'editDkpEntryModal',
                'editAuctionModal', 'notificationsModal',
                'editAnnouncementModal', 'upgradeModal',
                'banModal', 'viewPlayerModal', 'createGuildModal',
                'guildInfoModal', 'inviteToGuildModal',
                'myInvitationsModal', 'editGuildModal',
                'editInfoModal', 'adjustGuildDkpModal',
                'guildEventModal', 'guildDkpHistoryModal',
                'guildSubmitDkpModal'
            ];
            for (let i = 0; i < otherModals.length; i++) {
                const m = document.getElementById(otherModals[i]);
                if (m && !m.classList.contains('hidden')) {
                    m.classList.add('hidden');
                    return;
                }
            }
        }
    });
    
    const zoomModal = document.getElementById('screenshotZoomModal');
    if (zoomModal) {
        zoomModal.addEventListener('wheel', function(e) {
            if (zoomModal.classList.contains('hidden')) return;
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.2 : 0.2;
            zoomImage(delta);
        }, { passive: false });
    }
}

// ============================================================
// 🚀 АВТОЗАГРУЗКА ПРИ СТАРТЕ
// ============================================================

// Refresh must never silently discard a valid server session. Do not trust the
// locally cached nickname/role for permissions: restore only after sessionInfo.
let sessionRestoreBusyV18_ = false;
function sessionRestoreScreenV18_(message, allowRetry) {
    document.documentElement.classList.remove('rf-session-pending');
    document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
    const screen = document.getElementById('sessionRestoreScreen');
    if (screen) screen.classList.add('active');
    const text = document.getElementById('sessionRestoreMessage');
    if (text) text.textContent = message;
    const retry = document.getElementById('sessionRestoreRetry');
    if (retry) retry.hidden = !allowRetry;
    const exit = document.getElementById('sessionRestoreSignOut');
    if (exit) exit.hidden = false; // Let the user sign out even if Apps Script hangs.
}
function sessionRestoreNeedsLoginV18_(result) {
    if (!result || result.success !== false) return false;
    // A definitive server-side rejection is different from a networking,
    // maintenance or release-version failure. Only these cases expire login.
    if (['AUTH_REQUIRED', 'SESSION_EXPIRED', 'INVALID_SESSION'].includes(result.code)) return true;
    return result.message === 'Требуется вход в систему' || result.message === 'Недопустимая роль';
}
function sessionRestoreShowLoginV18_(message) {
    document.documentElement.classList.remove('rf-session-pending');
    showAuthScreen();
    const savedNickname = localStorage.getItem('rf_saved_login');
    const loginNick = document.getElementById('loginNick');
    if (savedNickname && loginNick) loginNick.value = savedNickname;
    const notice = document.getElementById('authMessage');
    if (notice) {
        notice.textContent = message;
        notice.className = 'message error';
        notice.style.display = 'block';
    }
}
async function restoreSavedSessionV18_() {
    if (sessionRestoreBusyV18_) return;
    const token = getActiveApiSessionToken_();
    if (!token) {
        document.documentElement.classList.remove('rf-session-pending');
        return;
    }
    const scope = captureClientScope_();
    const generation = authAttemptGeneration_;
    const isCurrent = () => generation === authAttemptGeneration_ &&
        clientScopeCurrent_(scope) && apiSessionMatches_(token);
    sessionRestoreBusyV18_ = true;
    sessionRestoreScreenV18_('Проверяем сохранённый вход…', false);
    try {
        let result = null;
        let networkError = null;
        for (let attempt = 0; attempt < 2; attempt++) {
            if (!isCurrent()) return;
            try {
                result = await (await apiRequest({action:'sessionInfo'})).json();
                networkError = null;
                break;
            } catch (error) {
                networkError = error;
                if (isClientScopeError_(error) || !isCurrent()) return;
                if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 750));
            }
        }
        if (!isCurrent()) return;
        if (result && result.success === true && typeof result.nickname === 'string' &&
            ['Админ', 'Модератор', 'Игрок', 'Гость'].includes(result.role)) {
            document.documentElement.classList.remove('rf-session-pending');
            setClientIdentity_(result.nickname, result.role);
            showMainScreen();
            console.log('[RF NEXT] Вход восстановлен после обновления страницы');
            return;
        }
        if (sessionRestoreNeedsLoginV18_(result)) {
            clearActiveApiSessionToken_();
            setClientIdentity_(null, null);
            sessionRestoreShowLoginV18_('Срок действия сессии закончился или доступ был отозван. Войдите снова.');
            return;
        }
        // Missing server access, CORS errors, a busy backend or mismatched
        // versions are not evidence that a session expired. Keep the token.
        if (networkError) console.warn('[RF NEXT] Не удалось проверить сохранённую сессию', networkError);
        const reason = result && typeof result.message === 'string' && result.message
            ? result.message : 'Сервер временно недоступен. Сессия сохранена.';
        sessionRestoreScreenV18_(reason + ' Нажмите «Повторить», когда связь восстановится.', true);
    } finally {
        sessionRestoreBusyV18_ = false;
    }
}

window.addEventListener('DOMContentLoaded', async function() {
    captureClientViewDefaults_();
    const previewNotice = document.getElementById('backendPreviewNotice');
    if (previewNotice) previewNotice.hidden = !(typeof SCRIPT_URL_BASE === 'string' && SCRIPT_URL_BASE === 'REPLACE_WITH_TEST_APPS_SCRIPT_URL');
    console.log('%c🌌 RF ONLINE NEXT v' + APP_VERSION, 'color: #2563eb; font-size: 16px; font-weight: bold;');
    console.log('%c✅ Загрузка модулей...', 'color: #10b981; font-size: 12px;');

    const savedTheme = localStorage.getItem('rf_theme') || 'dark';
    document.body.setAttribute('data-theme', savedTheme);
    updateThemeButton(savedTheme);
    initDragAndDrop();
    initGlobalHandlers();
    startPeriodicTasks();
    localStorage.removeItem('rf_saved_password');

    const retry = document.getElementById('sessionRestoreRetry');
    if (retry) retry.addEventListener('click', () => restoreSavedSessionV18_());
    const signOut = document.getElementById('sessionRestoreSignOut');
    if (signOut) signOut.addEventListener('click', () => {
        const token = getActiveApiSessionToken_();
        if (token) rawApiRequest({action:'logoutSession'}, token).catch(console.warn);
        clearActiveApiSessionToken_();
        setClientIdentity_(null, null);
        sessionRestoreShowLoginV18_('Вы вышли из аккаунта на этом устройстве.');
    });
    window.addEventListener('online', () => {
        if (document.getElementById('sessionRestoreScreen')?.classList.contains('active')) restoreSavedSessionV18_();
    });

    if (getActiveApiSessionToken_()) {
        await restoreSavedSessionV18_();
        // A temporary server error has its own recovery screen, not an
        // accidental public-page redirect or automatic sign-out.
        return;
    }
    document.documentElement.classList.remove('rf-session-pending');
    const savedNick = localStorage.getItem('rf_saved_login');
    const loginNick = document.getElementById('loginNick');
    const remember = document.getElementById('rememberMe');
    if (savedNick && loginNick) loginNick.value = savedNick;
    if (savedNick && remember) remember.checked = true;
    loadPublicTops();
    console.log('%c✅ Сайт загружен успешно', 'color: #10b981; font-size: 12px;');
});

let periodicTasksStartedV18 = false;
function startPeriodicTasks() {
    if (periodicTasksStartedV18) return;
    periodicTasksStartedV18 = true;
    setTimeout(checkForUpdates, 3000);
    setInterval(checkForUpdates, 5 * 60 * 1000);
    

    
    setTimeout(loadAllGuildsForBadges, 2000);
}

// ============================================================
// 📊 СТАТИСТИКА МОДУЛЕЙ
// ============================================================

function getModuleStats() {
    const modules = [
        { name: 'config.js', functions: 0, variables: 30 },
        { name: 'utils.js', functions: 15, variables: 0 },
        { name: 'auth.js', functions: 8, variables: 0 },
        { name: 'tabs.js', functions: 10, variables: 0 },
        { name: 'player.js', functions: 20, variables: 0 },
        { name: 'skills.js', functions: 11, variables: 0 },
        { name: 'equipment.js', functions: 18, variables: 0 },
        { name: 'dkp.js', functions: 35, variables: 0 },
        { name: 'auction.js', functions: 27, variables: 0 },
        { name: 'queue.js', functions: 10, variables: 0 },
        { name: 'calendar.js', functions: 9, variables: 0 },
        { name: 'guild.js', functions: 35, variables: 0 },
        { name: 'guild-admin.js', functions: 4, variables: 0 },
        { name: 'notifications.js', functions: 13, variables: 0 },
        { name: 'announcements.js', functions: 9, variables: 0 },
        { name: 'ocr.js', functions: 30, variables: 0 },
        { name: 'admin.js', functions: 30, variables: 0 },
        { name: 'analytics.js', functions: 7, variables: 0 },
        { name: 'info.js', functions: 5, variables: 0 },
        { name: 'app.js', functions: 5, variables: 0 }
    ];
    
    let totalFunctions = 0;
    let totalVariables = 0;
    
    console.log('%c📊 СТАТИСТИКА МОДУЛЕЙ RF ONLINE NEXT v' + APP_VERSION, 'color: #2563eb; font-size: 14px; font-weight: bold;');
    console.log('='.repeat(60));
    
    modules.forEach(function(m) {
        totalFunctions += m.functions;
        totalVariables += m.variables;
        console.log('%c' + m.name.padEnd(20) + '%c' + m.functions + ' функций, ' + m.variables + ' переменных', 'color: #f59e0b; font-weight: bold;', 'color: #64748b;');
    });
    
    console.log('='.repeat(60));
    console.log('%cИТОГО: ' + totalFunctions + ' функций, ' + totalVariables + ' переменных, ' + modules.length + ' модулей', 'color: #10b981; font-weight: bold; font-size: 12px;');
    
    return { functions: totalFunctions, variables: totalVariables, modules: modules.length };
}

window.getModuleStats = getModuleStats;

console.log('%c💡 Совет: вызовите getModuleStats() в консоли для просмотра статистики', 'color: #64748b; font-style: italic;');
