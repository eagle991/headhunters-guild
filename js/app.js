// ============================================================
// 🚀 ГЛОБАЛЬНЫЕ ФУНКЦИИ: топы, модалки, тема, обновление
// ============================================================

// ---------- Топы ----------

async function loadPublicTops(type, listId) {
    const lid = listId || 'publicTopList';
    const l = document.getElementById(lid);
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getPublicTops', type: type });
    if (!res.success) { l.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }

    const top = res.top || [];
    if (!top.length) { l.innerHTML = '<div class="empty-state">Нет данных</div>'; return; }

    let html = '';
    for (let i = 0; i < top.length; i++) {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '#' + (i + 1);
        const main = top[i];
        if (type === 'guilds') {
            html += '<div class="top-item"><span class="top-rank">' + medal + '</span>' +
                '<span class="top-name">' + (main.icon || '🏰') + ' ' + escapeHtml(main.name) + '</span>' +
                '<span class="top-value">👥 ' + main.membersCount + '</span></div>';
        } else if (type === 'inactive') {
            const days = main.lastSeen ? Math.floor((Date.now() - main.lastSeen) / 864e5) : '∞';
            html += '<div class="top-item"><span class="top-rank">' + medal + '</span>' +
                '<span class="top-name" onclick="viewPlayerCabinet(\'' + escapeForOnclick(main.nickname) + '\')" style="cursor:pointer;">' + escapeHtml(main.nickname) + '</span>' +
                '<span class="top-value" style="color:' + (days > 14 ? 'var(--danger)' : 'var(--warning)') + ';">' + (days === '∞' ? 'нет данных' : days + ' дн.') + '</span></div>';
        } else {
            html += '<div class="top-item"><span class="top-rank">' + medal + '</span>' +
                '<span class="top-name" onclick="viewPlayerCabinet(\'' + escapeForOnclick(main.nickname) + '\')" style="cursor:pointer;">' + escapeHtml(main.nickname) + '</span>' +
                '<span class="top-value">' + fmtNum(main.value) + '</span></div>';
        }
    }
    l.innerHTML = html;
}

function setTopType(scope, type, e) {
    currentTopType[scope] = type;
    const parent = e && e.target ? e.target.closest('.top-switcher') : null;
    if (parent) parent.querySelectorAll('.chip').forEach(function(c) { c.classList.remove('active'); });
    if (e && e.target) e.target.classList.add('active');
    if (scope === 'publicTopList') loadPublicTops(type);
    else loadPlayersTop();
}

// ---------- Модалки ----------

function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove('hidden');
}

function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add('hidden');
}

function openGenericModal(title, bodyHtml) {
    const t = document.getElementById('genericModalTitle');
    const b = document.getElementById('genericModalBody');
    if (t) t.innerText = title;
    if (b) b.innerHTML = bodyHtml;
    openModal('genericModal');
}

let confirmCallback = null;
function openConfirmModal(text, onYes) {
    const t = document.getElementById('confirmModalText');
    if (t) t.innerText = text;
    confirmCallback = onYes;
    openModal('confirmModal');
    const yes = document.getElementById('confirmModalYes');
    if (yes) {
        const clone = yes.cloneNode(true);
        yes.parentNode.replaceChild(clone, yes);
        clone.onclick = function() {
            closeModal('confirmModal');
            if (confirmCallback) { const cb = confirmCallback; confirmCallback = null; cb(); }
        };
    }
}

// ---------- Тема ----------

function toggleTheme() {
    document.body.classList.toggle('light-theme');
    const isLight = document.body.classList.contains('light-theme');
    localStorage.setItem('rf_theme', isLight ? 'light' : 'dark');
    const btn = document.getElementById('themeBtn');
    if (btn) btn.innerText = isLight ? '☀️' : '🌙';
}

function applySavedTheme() {
    if (localStorage.getItem('rf_theme') === 'light') {
        document.body.classList.add('light-theme');
        const btn = document.getElementById('themeBtn');
        if (btn) btn.innerText = '☀️';
    }
}

// ---------- Общее обновление ----------

async function refreshAll() {
    showToast('Обновляю данные...', 'system');
    loadMyDkp();
    loadNotifications();
    const active = document.querySelector('#mainTabs .tab-btn.active');
    if (active) switchMainTab(active.getAttribute('data-tab'));
}

// ---------- Индикатор гильдии в шапке (патч 6) ----------

async function updateGuildIndicator() {
    try {
        await loadMyGuild();
    } catch (e) {
        // не критично: гильдейский индикатор просто не обновится
    }
}

// ---------- Глобальные обработчики ----------

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        ['notificationsModal', 'mailModal', 'genericModal', 'confirmModal'].forEach(closeModal);
    }
});

document.addEventListener('click', function(e) {
    if (e.target && e.target.classList && e.target.classList.contains('modal-overlay')) {
        e.target.classList.add('hidden');
    }
});
