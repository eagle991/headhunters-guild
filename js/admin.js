// ============================================================
// ⚙ АДМИНКА (v18): заявки, пользователи, справочники
// ============================================================

let adminCurrentTab = 'reviews';

function switchAdminTab(t, e) {
    adminCurrentTab = t;
    document.querySelectorAll('#adminContent .dkp-mode-tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    if (e && e.target) e.target.classList.add('active');
    const blocks = ['reviews', 'users', 'dkp', 'timers', 'announcements', 'items'];
    const ids = { reviews: 'adminPendingList', users: 'adminUsersBlock', dkp: 'adminDkpOpsBlock',
                  timers: 'adminTimersBlock', announcements: 'adminAnnouncementsBlock', items: 'adminItemsBlock' };
    for (const b of blocks) {
        const el = document.getElementById(ids[b]);
        if (el) el.classList.toggle('hidden', b !== t);
    }
    if (t === 'reviews') loadAdminPending();
    if (t === 'users') loadAdminUsers();
    if (t === 'dkp') loadAdminDkpBlock && loadAdminDkpBlock();
    if (t === 'timers') renderAdminTimersBlock();
    if (t === 'announcements') loadAdminAnnouncements();
    if (t === 'items') loadAdminItems();
}

// ---------- Заявки на проверку ----------

async function loadAdminPending() {
    const block = document.getElementById('adminPendingList');
    if (!block) return;
    if (!isModerator()) { block.innerHTML = '<div class="info-hint warning">⚠️ Только для Модератора/Админа.</div>'; return; }
    block.innerHTML = '<div class="empty-state">Загрузка...</div>';

    const res = await api({ action: 'getPendingReviews' });
    if (!res.success) { block.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
    const reviews = res.reviews || [];
    if (!reviews.length) { block.innerHTML = '<div class="empty-state">✓ Новых заявок нет</div>'; return; }

    let html = '';
    for (const r of reviews) {
        const kindName = { player: '📊 Статы персонажа', skills: '🎯 Навыки', items: '🛡️ Экипировка' }[r.kind] || r.kind;
        let details = '';
        if (r.kind === 'player') {
            details = 'БМ: ' + fmtNum(r.data.bm) + ' · Ур: ' + r.data.level + ' · АТК: ' + fmtNum(r.data.attack) +
                ' · ЗЩ: ' + fmtNum(r.data.defense) + ' · МТК: ' + fmtNum(r.data.accuracy) + ' · УКЛ: ' + fmtNum(r.data.evasion);
        } else if (r.kind === 'skills') {
            let skills = [];
            try { skills = JSON.parse(r.data.skills || '[]'); } catch (e) {}
            details = skills.length ? skills.join(', ') : 'пусто';
        } else if (r.kind === 'items') {
            let sel = {};
            try { sel = JSON.parse(r.data.selections || '{}'); } catch (e) {}
            details = Object.keys(sel).map(function(sec) {
                const v = sel[sec];
                const id = typeof v === 'object' ? v.id : v;
                const enh = typeof v === 'object' ? v.enh : 0;
                const item = allItems.find(function(x) { return Number(x.id) === Number(id); });
                return sec + ': ' + (item ? getColorEmoji(item.color) + item.name : id) + (enh ? ' +' + enh : '');
            }).join('; ') || 'пусто';
        }
        html += '<div class="pending-review-card">';
        html += '<div style="flex:1;">';
        html += '<div class="pending-review-title">' + kindName + ' · <span onclick="viewPlayerCabinet(\'' + escapeForOnclick(r.nickname) + '\')" style="cursor:pointer;">' + escapeHtml(r.nickname) + '</span></div>';
        html += '<div style="font-size:10px;color:var(--text-dim);margin:3px 0;">' + escapeHtml(details) + '</div>';
        html += '</div>';
        html += '<div class="action-buttons">';
        html += '<button class="btn-edit" onclick="handleReviewDecision(\'' + escapeForOnclick(r.kind) + '\',\'' + escapeForOnclick(r.nickname) + '\',\'approve\')">✓ Одобрить</button>';
        html += '<button class="btn-remove" onclick="handleReviewDecision(\'' + escapeForOnclick(r.kind) + '\',\'' + escapeForOnclick(r.nickname) + '\',\'reject\')">✕ Отклонить</button>';
        html += '</div></div>';
    }
    block.innerHTML = html;
}

async function handleReviewDecision(kind, nick, decision) {
    const res = await api({ action: 'reviewSubmission', kind: kind, nickname: nick, decision: decision });
    if (res.success) { showToast(res.message, 'success'); loadAdminPending(); }
    else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Пользователи ----------

async function loadAdminUsers() {
    const block = document.getElementById('adminUsersBlock');
    if (!block) return;
    if (!isModerator()) { block.innerHTML = '<div class="info-hint warning">⚠️ Только для Модератора/Админа.</div>'; return; }
    block.innerHTML = '<div class="empty-state">Загрузка...</div>';

    const res = await api({ action: 'getAllPlayersForValidation' });
    if (!res.success) { block.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }
    const nicks = res.nicks || [];

    let html = '<div class="panel-title">👥 Управление пользователями</div>';
    html += '<div class="input-row"><input type="text" id="adminTargetNick" placeholder="Позывной игрока" maxlength="20"></div>';
    html += '<div class="form-grid">' +
        '<div class="form-group"><label>Новая роль</label><select id="adminNewRole">' +
        '<option value="Игрок">Игрок</option><option value="Модератор">Модератор</option><option value="Админ">Админ</option><option value="Гость">Гость</option>' +
        '</select><button class="btn btn-primary btn-sm" onclick="handleSetUserRole()">Роль</button></div>' +
        '<div class="form-group"><label>Статус</label><div class="action-buttons">' +
        '<button class="btn btn-sm" onclick="handleSetUserStatus(\'banned\')">🚫 Забанить</button>' +
        '<button class="btn btn-sm" onclick="handleSetUserStatus(\'active\')">✓ Разбанить</button>' +
        '</div></div>';
    html += isAdmin() ? '<div class="form-group"><label>Опасное</label><button class="btn btn-danger btn-sm" onclick="handleDeleteAccount()">🗑 Удалить аккаунт</button></div>' : '';
    html += '</div>';
    html += '<div class="info-hint">Всего пользователей: ' + nicks.length + '</div>';

    block.innerHTML = html;
}

async function resolveAdminTarget() {
    const nick = document.getElementById('adminTargetNick').value.trim();
    if (!nick) { showToast('Введите позывной игрока', 'error'); return null; }
    return nick;
}

async function handleSetUserRole() {
    const nick = await resolveAdminTarget();
    if (!nick) return;
    openConfirmModal('Изменить роль «' + nick + '» на «' + document.getElementById('adminNewRole').value + '»?', async function() {
        const res = await api({ action: 'setUserRole', targetNick: nick, newRole: document.getElementById('adminNewRole').value });
        if (res.success) { showToast(res.message, 'success'); loadAdminUsers(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

async function handleSetUserStatus(status) {
    const nick = await resolveAdminTarget();
    if (!nick) return;
    openConfirmModal((status === 'banned' ? 'Забанить' : 'Разбанить') + ' «' + nick + '»?', async function() {
        const res = await api({ action: 'setUserStatus', targetNick: nick, status: status });
        if (res.success) { showToast(res.message, 'success'); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

async function handleDeleteAccount() {
    const nick = await resolveAdminTarget();
    if (!nick) return;
    openConfirmModal('⚠️ Удалить аккаунт «' + nick + '» безвозвратно? Все его сессии будут сброшены.', async function() {
        const res = await api({ action: 'deleteAccount', targetNick: nick });
        if (res.success) { showToast(res.message, 'success'); loadAdminUsers(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

// ---------- Объявления (админ) ----------

async function loadAdminAnnouncements() {
    const block = document.getElementById('adminAnnouncementsBlock');
    if (!block) return;
    let html = '<div class="panel-title">📢 Новое объявление</div><div class="form-grid">' +
        '<div class="form-group"><label>Заголовок</label><input type="text" id="annTitle" maxlength="100"></div>' +
        '<div class="form-group"><label>Тип</label><select id="annType">' +
        '<option value="info">Инфо</option><option value="important">Важно</option>' +
        '<option value="event">Событие</option><option value="success">Успех</option></select></div>' +
        '<div class="form-group"><label>Текст</label><textarea id="annMessage" rows="4" maxlength="1000"></textarea></div>' +
        '<div class="form-actions"><button class="btn btn-primary" onclick="handleAddAnnouncement()">📢 Опубликовать</button></div></div>';
    block.innerHTML = html;
    await loadAnnouncements();
}

async function handleAddAnnouncement() {
    const res = await api({
        action: 'addAnnouncement',
        title: document.getElementById('annTitle').value.trim(),
        type: document.getElementById('annType').value,
        message: document.getElementById('annMessage').value.trim()
    });
    if (res.success) {
        showToast(res.message, 'success');
        document.getElementById('annTitle').value = '';
        document.getElementById('annMessage').value = '';
        loadAnnouncements();
    } else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Справочники: навыки и предметы ----------

async function loadAdminItems() {
    const block = document.getElementById('adminItemsBlock');
    if (!block) return;
    if (!isAdmin()) { block.innerHTML = '<div class="info-hint warning">⚠️ Только для Админа.</div>'; return; }
    block.innerHTML = '<div class="empty-state">Загрузка...</div>';

    // Справочники редактируются напрямую в таблице: Skills и Items.
    // Здесь — только просмотр и подсказка.
    const refs = await apiAll([
        { action: 'getSkills', _key: 'sk' },
        { action: 'getItems', _key: 'it' }
    ]);
    let html = '<div class="info-hint">Справочники заполняются напрямую в таблице (листы <b>Skills</b> и <b>Items</b>): id, название, раздел, цвет, иконка. Изменения подхватятся сайтом без перезапуска.</div>';

    html += '<div class="panel-title" style="margin-top:8px;">🎯 Навыки (' + ((refs.sk.skills || []).length) + ')</div><div class="chips-row">';
    for (const s of (refs.sk.skills || [])) {
        html += '<span class="chip">' + getColorEmoji(s.color) + ' ' + escapeHtml(s.name) + '</span>';
    }
    html += '</div>';

    html += '<div class="panel-title" style="margin-top:8px;">🗡 Предметы (' + ((refs.it.items || []).length) + ')</div>';
    const bySec = {};
    for (const it of (refs.it.items || [])) {
        if (!bySec[it.section]) bySec[it.section] = [];
        bySec[it.section].push(it);
    }
    for (const sec of Object.keys(bySec)) {
        html += '<div style="font-weight:700;color:var(--accent);font-size:10px;margin:6px 0 3px 0;text-transform:uppercase;">' + escapeHtml(sec) + ' (' + bySec[sec].length + ')</div><div class="chips-row">';
        for (const it of bySec[sec]) {
            html += '<span class="chip">' + getColorEmoji(it.color) + ' ' + escapeHtml(it.name) + (it.tier ? ' (' + escapeHtml(it.tier) + ')' : '') + '</span>';
        }
        html += '</div>';
    }
    block.innerHTML = html;
}
