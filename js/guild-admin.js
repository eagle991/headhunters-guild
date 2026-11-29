// ============================================================
// 🏰 АДМИНКА ГИЛЬДИИ (v18)
// ============================================================

let guildAdminCurrentTab = 'members';
let guildAdminData = null;

async function loadGuildAdmin() {
    if (!window._myGuild) { showToast('Вы не состоите в гильдии', 'error'); return; }
    const name = document.getElementById('guildAdminName');
    const role = document.getElementById('guildAdminRole');
    if (name) name.innerText = window._myGuild.name;
    if (role) role.innerText = window._myGuild.role === 'leader' ? '👑 Лидер' : '⭐ Офицер';
    await loadGuildAdminMembers();
}

function switchGuildAdminTab(t, e) {
    guildAdminCurrentTab = t;
    document.querySelectorAll('#guildAdminContent .dkp-mode-tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    if (e && e.target) e.target.classList.add('active');
    const m = document.getElementById('guildAdminMembersList');
    const d = document.getElementById('guildAdminDkpBlock');
    const em = document.getElementById('guildAdminEmblemBlock');
    if (m) m.classList.toggle('hidden', t !== 'members');
    if (d) d.classList.toggle('hidden', t !== 'dkp');
    if (em) em.classList.toggle('hidden', t !== 'emblem');
    if (t === 'members') loadGuildAdminMembers();
    if (t === 'dkp') loadGuildAdminDkp();
    if (t === 'emblem') renderGuildAdminEmblem();
}

async function loadGuildAdminMembers() {
    const list = document.getElementById('guildAdminMembersList');
    if (!list) return;
    list.innerHTML = '<div class="empty-state">Загрузка...</div>';

    const res = await api({ action: 'getGuildInfo', guildId: window._myGuild.id });
    if (!res.success) { list.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
    guildAdminData = res;

    const cnt = document.getElementById('guildAdminMembersCount');
    if (cnt) cnt.innerText = res.members.length;

    const myRole = window._myGuild.role;
    const isLeader = myRole === 'leader';
    const isOfficer = myRole === 'officer';
    const officersCount = res.members.filter(function(m) { return m.guildRole === 'officer'; }).length;

    // Приглашение нового игрока
    let html = '<div class="input-row">' +
        '<input type="text" id="guildInviteNick" placeholder="Позывной игрока" maxlength="20">' +
        '<button class="btn btn-primary btn-sm" onclick="handleInviteToGuild()">📨 Пригласить</button></div>';

    for (const m of res.members) {
        const roleLabel = m.guildRole === 'leader' ? '👑 Лидер' : m.guildRole === 'officer' ? '⭐ Офицер' : '👤 Участник';
        html += '<div class="guild-member-item">';
        html += '<span class="guild-member-role ' + m.guildRole + '">' + roleLabel + '</span>';
        html += '<span style="flex:1;font-weight:600;font-size:11px;cursor:pointer;" onclick="viewPlayerCabinet(\'' +
            escapeForOnclick(m.nickname) + '\')">' + escapeHtml(m.nickname) + getRoleBadge(m.role) + '</span>';
        html += '<span style="font-size:10px;color:var(--text-dim);">Ур. ' + (m.level || 0) + '</span>';
        html += '<span style="font-size:10px;color:var(--accent);font-weight:700;">' + fmtNum(m.bm) + ' БМ</span>';

        if (m.nickname !== currentUser && m.guildRole !== 'leader') {
            html += '<div class="member-actions">';
            if (isLeader) {
                if (m.guildRole === 'member' && officersCount < 4)
                    html += '<button class="member-action-btn" title="Назначить офицером" onclick="handlePromoteOfficer(\'' + escapeForOnclick(m.nickname) + '\')">⭐</button>';
                if (m.guildRole === 'officer')
                    html += '<button class="member-action-btn" title="Снять офицера" onclick="handleDemoteOfficer(\'' + escapeForOnclick(m.nickname) + '\')">📉</button>';
                html += '<button class="member-action-btn" title="Передать лидерство" onclick="handleTransferLeadership(\'' + escapeForOnclick(m.nickname) + '\')">👑</button>';
            }
            if (isLeader || (isOfficer && m.guildRole === 'member'))
                html += '<button class="member-action-btn danger" title="Исключить" onclick="handleKickMember(\'' + escapeForOnclick(m.nickname) + '\')">🚫</button>';
            html += '</div>';
        }
        html += '</div>';
    }
    list.innerHTML = html;
}

async function handleInviteToGuild() {
    const inp = document.getElementById('guildInviteNick');
    if (!inp || !inp.value.trim()) return;
    const res = await api({ action: 'inviteToGuild', guildId: window._myGuild.id, targetNick: inp.value.trim() });
    if (res.success) { showToast(res.message, 'success'); inp.value = ''; }
    else showToast(res.message || 'Ошибка', 'error');
}

function handlePromoteOfficer(nick) {
    openConfirmModal('Назначить ' + nick + ' офицером? (максимум 4)', async function() {
        const res = await api({ action: 'promoteOfficer', guildId: window._myGuild.id, targetNick: nick });
        if (res.success) { showToast(res.message, 'success'); loadGuildAdminMembers(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

function handleDemoteOfficer(nick) {
    openConfirmModal('Снять с ' + nick + ' права офицера?', async function() {
        const res = await api({ action: 'demoteOfficer', guildId: window._myGuild.id, targetNick: nick });
        if (res.success) { showToast(res.message, 'success'); loadGuildAdminMembers(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

function handleTransferLeadership(nick) {
    openConfirmModal('Передать лидерство игроку ' + nick + '? Вы станете офицером. Отменить нельзя.', async function() {
        const res = await api({ action: 'transferLeadership', guildId: window._myGuild.id, targetNick: nick });
        if (res.success) { showToast(res.message, 'success'); loadMyGuild(); loadGuildAdmin(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

function handleKickMember(nick) {
    openConfirmModal('Исключить ' + nick + ' из гильдии?', async function() {
        const res = await api({ action: 'kickMember', guildId: window._myGuild.id, targetNick: nick });
        if (res.success) { showToast(res.message, 'success'); loadGuildAdminMembers(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

// ---------- Гильдейский DKP ----------

async function loadGuildAdminDkp() {
    const block = document.getElementById('guildAdminDkpBlock');
    if (!block) return;
    block.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getGuildDkp', guildId: window._myGuild.id });
    if (!res.success) { block.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
    const d = res.data;

    let html = '<div class="form-grid">' +
        '<div class="form-group"><label>Тип операции</label><select id="gDkpType">' +
        '<option value="add">Пополнение казны</option>' +
        '<option value="sub">Расход из казны</option>' +
        '</select></div>' +
        '<div class="form-group"><label>Сумма</label><input type="number" id="gDkpAmount" min="1" value="10"></div>' +
        '<div class="form-group"><label>Участник (необязательно)</label><input type="text" id="gDkpMember" maxlength="20"></div>' +
        '<div class="form-group"><label>Комментарий</label><input type="text" id="gDkpReason" maxlength="200"></div>' +
        '<div class="form-actions"><button class="btn btn-primary" onclick="handleGuildDkpAction()">💰 Выполнить</button></div>' +
        '</div>';
    html += '<div class="panel-title" style="margin-top:10px;">Баланс казны: <b>' + fmtNum(d.balance) + '</b></div>';
    html += '<div id="guildDkpHistory">';
    if (!d.history.length) html += '<div class="empty-state">Операций нет</div>';
    else {
        for (const x of d.history) {
            const pos = Number(x.amount) > 0;
            html += '<div class="dkp-entry ' + (pos ? 'income' : 'expense') + '">' +
                '<div class="dkp-entry-main">' +
                '<div class="dkp-entry-reason">' + escapeHtml(x.reason || x.type) +
                (x.member ? ' · 👤 ' + escapeHtml(x.member) : '') + '</div>' +
                '<div class="dkp-entry-date">📅 ' + escapeHtml(fmtDate(x.date)) + ' · ' + escapeHtml(x.createdBy || '') + '</div></div>' +
                '<div class="dkp-entry-side"><div class="dkp-amount ' + (pos ? 'positive' : 'negative') + '">' +
                (pos ? '+' : '') + fmtNum(x.amount) + '</div></div></div>';
        }
    }
    html += '</div>';
    block.innerHTML = html;
}

async function handleGuildDkpAction() {
    const type = document.getElementById('gDkpType').value;
    const abs = Math.abs(Number(document.getElementById('gDkpAmount').value) || 0);
    if (!abs) { showToast('Укажите сумму', 'error'); return; }
    const res = await api({
        action: 'guildDkpAction',
        guildId: window._myGuild.id,
        type: type,
        amount: type === 'add' ? abs : -abs,
        member: document.getElementById('gDkpMember').value.trim(),
        reason: document.getElementById('gDkpReason').value
    });
    if (res.success) { showToast(res.message, 'success'); loadGuildAdminDkp(); }
    else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Эмблема ----------

function renderGuildAdminEmblem() {
    const block = document.getElementById('guildAdminEmblemBlock');
    if (!block) return;
    block.innerHTML =
        '<div class="info-hint">Эмблема: PNG/JPG до 200 КБ. Доступно только лидеру.</div>' +
        '<div class="form-actions">' +
        '<input type="file" id="guildEmblemFile" accept="image/*" class="hidden" onchange="handleGuildEmblemUpload(event)">' +
        '<button class="btn btn-primary" onclick="document.getElementById(\'guildEmblemFile\').click()">🎨 Загрузить эмблему</button>' +
        '</div>';
}

async function handleGuildEmblemUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 200 * 1024) { showToast('Файл больше 200 КБ', 'error'); return; }
    const dataUrl = await fileToDataUrl(file, 128);
    const res = await api({ action: 'setGuildEmblem', emblemData: dataUrl });
    if (res.success) { showToast(res.message, 'success'); loadMyGuild(); }
    else showToast(res.message || 'Ошибка', 'error');
}
