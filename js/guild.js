// ============================================================
// 🏰 ГИЛЬДИИ (v18)
// ============================================================

async function loadMyGuild() {
    const block = document.getElementById('myGuildBlock');
    if (!block) return;
    const res = await api({ action: 'getMyGuild' });
    if (!res.success) { block.innerHTML = '<div class="empty-state">Ошибка загрузки</div>'; return; }

    const headerIndicator = document.getElementById('headerGuildIndicator');
    const headerIcon = document.getElementById('headerGuildIcon');
    const headerName = document.getElementById('headerGuildName');
    const tabGuildAdmin = document.getElementById('tabGuildAdmin');

    if (res.inGuild) {
        window._myGuild = { id: res.guildId, name: res.guildName, role: res.role,
            guildIcon: res.guildIcon, emblemData: res.emblemData };
        const roleLabel = res.role === 'leader' ? '👑 Лидер' : res.role === 'officer' ? '⭐ Офицер' : '👤 Участник';
        const iconHtml = res.emblemData
            ? '<img src="' + res.emblemData + '" style="width:50px;height:50px;border-radius:var(--radius-sm);border:2px solid var(--accent);object-fit:cover;">'
            : '<div style="font-size:28px;width:50px;height:50px;display:flex;align-items:center;justify-content:center;background:var(--bg-soft);border:2px solid var(--accent);border-radius:var(--radius-sm);">' + escapeHtml(res.guildIcon || '🏰') + '</div>';
        block.innerHTML =
            '<div class="guild-card" onclick="showGuildInfo(\'' + escapeForOnclick(res.guildId) + '\')">' +
            '<div class="guild-header">' + iconHtml +
            '<div class="guild-info"><div class="guild-name">' + escapeHtml(res.guildName) + '</div>' +
            '<div class="guild-leader">Ваша роль: <span class="guild-member-role ' + res.role + '">' + roleLabel + '</span></div></div>' +
            '<button class="btn-edit" style="width:auto;margin-top:0;">👁 Открыть</button></div></div>';
        if (headerIndicator) {
            headerIndicator.classList.remove('hidden');
            if (headerIcon) headerIcon.innerHTML = res.emblemData
                ? '<img src="' + res.emblemData + '" style="width:14px;height:14px;object-fit:cover;border-radius:2px;">'
                : (res.guildIcon || '🏰');
            if (headerName) headerName.innerText = res.guildName;
        }
        if (tabGuildAdmin) tabGuildAdmin.classList.toggle('hidden', !(res.role === 'leader' || res.role === 'officer'));
    } else {
        window._myGuild = null;
        block.innerHTML = '<div class="info-hint" style="border-style:dashed;text-align:center;">Вы не состоите в гильдии<br>' +
            '<button class="btn btn-primary" style="margin-top:8px;" onclick="toggleGuildCreate()">🏰 Создать гильдию (бесплатно)</button>' +
            (res.invites && res.invites.length
                ? '<div style="margin-top:10px;"><b>Приглашения:</b></div>' + renderGuildInvites(res.invites)
                : '') +
            '</div>';
        if (headerIndicator) headerIndicator.classList.add('hidden');
        if (tabGuildAdmin) tabGuildAdmin.classList.add('hidden');
    }
}

function renderGuildInvites(invites) {
    let html = '';
    for (const inv of invites) {
        html += '<div class="friend-item" style="justify-content:space-between;">' +
            '<span>🏰 ' + escapeHtml(inv.guildName) + ' · от ' + escapeHtml(inv.guildName) + '</span>' +
            '<span class="action-buttons">' +
            '<button class="btn-edit" onclick="handleAcceptInvite(\'' + escapeForOnclick(inv.inviteId) + '\')">✓</button>' +
            '<button class="btn-remove" onclick="handleDeclineInvite(\'' + escapeForOnclick(inv.inviteId) + '\')">✕</button>' +
            '</span></div>';
    }
    return '<div class="guild-invite-list">' + html + '</div>';
}

function toggleGuildCreate() {
    document.getElementById('guildCreateBlock').classList.toggle('hidden');
}

async function handleCreateGuild(e) {
    e.preventDefault();
    const res = await api({
        action: 'createGuild',
        name: document.getElementById('guildNameInput').value,
        icon: document.getElementById('guildIconInput').value || '🏰'
    });
    if (res.success) { showToast(res.message, 'success'); loadMyGuild(); loadAllGuilds(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function loadAllGuilds() {
    const l = document.getElementById('allGuildsList');
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getAllGuilds' });
    if (!res.success) { l.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
    const guilds = res.guilds || [];
    if (!guilds.length) { l.innerHTML = '<div class="empty-state">Гильдий пока нет — создайте первую!</div>'; return; }
    guilds.sort(function(a, b) { return (b.membersCount || 0) - (a.membersCount || 0); });
    let html = '';
    for (const g of guilds) {
        const iconHtml = g.emblemData
            ? '<img src="' + g.emblemData + '" style="width:36px;height:36px;border-radius:var(--radius-sm);object-fit:cover;">'
            : '<span style="font-size:22px;">' + escapeHtml(g.icon || '🏰') + '</span>';
        html += '<div class="guild-card" onclick="showGuildInfo(\'' + escapeForOnclick(g.id) + '\')">' +
            '<div class="guild-header">' + iconHtml +
            '<div class="guild-info"><div class="guild-name">' + escapeHtml(g.name) + '</div>' +
            '<div class="guild-leader">👥 ' + (g.membersCount || 0) + ' участников</div></div>' +
            '<button class="btn-edit" style="width:auto;">👁 Открыть</button></div></div>';
    }
    l.innerHTML = html;
}

async function showGuildInfo(guildId) {
    const res = await api({ action: 'getGuildInfo', guildId: guildId });
    if (!res.success) { showToast(res.message || 'Ошибка', 'error'); return; }
    const g = res.guild;
    const members = res.members || [];
    const myRole = window._myGuild && window._myGuild.id === guildId ? window._myGuild.role : null;

    let html = '';
    const iconHtml = g.emblemData
        ? '<img src="' + g.emblemData + '" style="width:56px;height:56px;border-radius:var(--radius-sm);border:2px solid var(--accent);object-fit:cover;">'
        : '<span style="font-size:36px;">' + escapeHtml(g.icon || '🏰') + '</span>';
    html += '<div class="guild-header">' + iconHtml +
        '<div class="guild-info"><div class="guild-name">' + escapeHtml(g.name) + '</div>' +
        '<div class="guild-leader">👑 ' + escapeHtml(g.leader) + ' · 👥 ' + members.length + '</div></div></div>';

    // Заявки на вступление — только для офицеров этой гильдии
    const pending = res.pendingApplications || [];
    if (myRole && (myRole === 'leader' || myRole === 'officer') && pending.length) {
        html += '<div class="panel-title" style="margin-top:8px;">📨 Заявки на вступление</div>';
        for (const p of pending) {
            html += '<div class="friend-item"><span>👤 ' + escapeHtml(p.nickname) + '</span><span class="action-buttons">';
            if (members.length < 30) html += '<button class="btn-edit" onclick="handleAcceptInvite(\'' + escapeForOnclick(p.inviteId) + '\')">✓ Принять</button>';
            else html += '<span class="info-hint warning">Лимит 30</span>';
            html += '<button class="btn-remove" onclick="handleDeclineInvite(\'' + escapeForOnclick(p.inviteId) + '\')">✕</button></span></div>';
        }
    }

    html += '<div class="panel-title" style="margin-top:8px;">👥 Состав</div>';
    if (members.length) {
        html += '<div class="top-list">';
        for (const m of members) {
            const rl = m.guildRole === 'leader' ? '👑' : m.guildRole === 'officer' ? '⭐' : '👤';
            html += '<div class="top-item">' +
                '<span>' + rl + ' <span onclick="viewPlayerCabinet(\'' + escapeForOnclick(m.nickname) + '\')" style="cursor:pointer;">' + escapeHtml(m.nickname) + '</span>' + getRoleBadge(m.role) + '</span>' +
                '<span style="font-size:10px;">Ур. ' + (m.level || 0) + ' · <b style="color:var(--accent);">' + fmtNum(m.bm) + ' БМ</b></span></div>';
        }
        html += '</div>';
    } else html += '<div class="empty-state">Пусто</div>';

    if (!myRole) {
        html += '<div class="form-actions"><button class="btn btn-primary" onclick="handleApplyToGuild(\'' +
            escapeForOnclick(guildId) + '\')">📨 Подать заявку на вступление</button></div>';
    }
    if (myRole === 'leader') {
        html += '<div class="form-actions"><button class="btn btn-danger" onclick="handleDisbandGuild()">💥 Распустить гильдию</button></div>';
    }
    openGenericModal('🏰 ' + g.name, html);
}

async function handleApplyToGuild(guildId) {
    const res = await api({ action: 'applyToGuild', guildId: guildId });
    if (res.success) { showToast(res.message, 'success'); closeModal('genericModal'); loadMyGuild(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function handleAcceptInvite(inviteId) {
    const res = await api({ action: 'acceptInvite', inviteId: inviteId });
    if (res.success) { showToast(res.message, 'success'); closeModal('genericModal'); loadMyGuild(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function handleDeclineInvite(inviteId) {
    const res = await api({ action: 'declineInvite', inviteId: inviteId });
    if (res.success) { showToast(res.message, 'success'); closeModal('genericModal'); loadMyGuild(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function handleDisbandGuild() {
    openConfirmModal('Распустить гильдию? Все участники будут исключены, восстановить нельзя.', async function() {
        const res = await api({ action: 'disbandGuild' });
        if (res.success) { showToast(res.message, 'success'); closeModal('genericModal'); loadMyGuild(); loadAllGuilds(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}
