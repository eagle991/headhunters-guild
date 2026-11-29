// ============================================================
// 👤 КАБИНЕТ ИГРОКА (v18)
// ============================================================

async function loadPlayerData() {
    const res = await api({ action: 'getPlayerData' });
    const f = document.getElementById('playerDataForm');
    const am = document.getElementById('approvedMessage');
    const ce = document.getElementById('cabinetEmpty');
    const pb = document.getElementById('playerDataBlock');
    const ss = document.getElementById('playerStatus');
    const ag = document.getElementById('approvedDataGrid');
    const inv = document.getElementById('mmorpgInventoryView');
    const csb = document.getElementById('characterScreenshotsBlock');
    if (!pb) return;

    if (!res.success) {
        showToast(res.message || 'Ошибка загрузки', 'error');
        return;
    }
    const d = res.data || {};
    myPlayerData = d;

    const set = function(id, val) { const el = document.getElementById(id); if (el) el.value = val || ''; };
    set('bm', d.bm); set('level', d.level); set('attack', d.attack); set('defense', d.defense);
    set('accuracy', d.accuracy); set('evasion', d.evasion); set('collections', d.collections);
    set('profession', d.profession);

    if (d.status === 'approved') {
        if (ss) ss.innerHTML = '<span class="status-badge status-approved">Подтверждено</span>';
        if (f) f.classList.add('hidden');
        if (am) am.classList.remove('hidden');
        if (ag) ag.classList.add('hidden');
        if (inv) { inv.classList.remove('hidden'); renderMmorpgInventory(); }
        renderApprovedStatsGrid(); // патч 8б
        if (ce) ce.classList.add('hidden');
        if (csb) csb.classList.add('hidden');
    } else if (d.status === 'pending') {
        if (ss) ss.innerHTML = '<span class="status-badge status-pending">На проверке</span>';
        if (f) f.classList.remove('hidden');
        if (am) am.classList.add('hidden');
        if (ag) ag.classList.add('hidden');
        if (inv) inv.classList.add('hidden');
        if (ce) ce.classList.add('hidden');
        if (csb) csb.classList.remove('hidden');
    } else {
        if (ss) ss.innerHTML = d.status === 'rejected' ? '<span class="status-badge status-rejected">Отклонено</span>' : '';
        if (f) f.classList.remove('hidden');
        if (am) am.classList.add('hidden');
        if (ag) ag.classList.add('hidden');
        if (inv) inv.classList.add('hidden');
        if (ce) ce.classList.add('hidden');
        if (csb) csb.classList.remove('hidden');
    }

    const data = await apiAll([
        { action: 'getDailyBonusStatus', _key: 'bonus' }, // патч 8а
        { action: 'getAchievements', _key: 'ach' },
        { action: 'getCosmetics', _key: 'cos' },
        { action: 'getFriends', _key: 'fr' },
        { action: 'getTwinks', _key: 'tw' },
        { action: 'getMyLootHistory', _key: 'loot' }
    ]);
    if (data.bonus.success) renderDailyBonus(data.bonus);
    if (data.ach.success) renderAchievements(data.ach.achievements || []);
    if (data.cos.success) renderCosmeticsShop(data.cos.shop || [], data.cos.owned || []);
    if (data.fr.success) renderFriends(data.fr.friends || []);
    if (data.tw.success) renderTwinks(data.tw.twinks || []);
    if (data.loot.success) renderMyLootHistory(data.loot.items || []);
}

async function submitPlayerData(forReview) {
    const stats = {
        bm: Number(document.getElementById('bm').value) || 0,
        level: Number(document.getElementById('level').value) || 0,
        attack: Number(document.getElementById('attack').value) || 0,
        defense: Number(document.getElementById('defense').value) || 0,
        accuracy: Number(document.getElementById('accuracy').value) || 0,
        evasion: Number(document.getElementById('evasion').value) || 0,
        collections: Number(document.getElementById('collections').value) || 0,
        profession: document.getElementById('profession').value
    };
    const res = await api({ action: 'submitPlayerData', data: stats, submitForReview: !!forReview });
    if (res.success) { showToast(res.message, 'success'); loadPlayerData(); }
    else showToast(res.message || 'Ошибка', 'error');
}

function reopenPlayerForm() {
    const f = document.getElementById('playerDataForm');
    if (f) f.classList.remove('hidden');
    const am = document.getElementById('approvedMessage');
    if (am) am.classList.add('hidden');
}

// ---------- MMORPG-вид инвентаря ----------

function renderMmorpgInventory() {
    const inv = document.getElementById('mmorpgInventoryView');
    if (!inv || !myPlayerData) return;
    let html = '<div class="character-portrait">';
    html += '<div class="portrait-frame">👤</div>';
    html += '<div class="portrait-stats">';
    html += '<div class="portrait-stat">⚔ ' + fmtNum(myPlayerData.attack) + '</div>';
    html += '<div class="portrait-stat">🛡 ' + fmtNum(myPlayerData.defense) + '</div>';
    html += '<div class="portrait-stat">🎯 ' + fmtNum(myPlayerData.accuracy) + '</div>';
    html += '<div class="portrait-stat">💨 ' + fmtNum(myPlayerData.evasion) + '</div>';
    html += '</div></div>';
    if (myPlayerItems && Object.keys(myPlayerItems.selections || {}).length) {
        html += '<div class="mini-equipment">';
        for (const sec of Object.keys(myPlayerItems.selections)) {
            const info = getSelectionInfo(myPlayerItems.selections, sec, sec);
            if (!info) continue;
            html += '<div class="mini-item" style="border-color:' + getIconBorderColor(info.item && info.item.color) + ';">' +
                '<span class="mini-item-label">' + escapeHtml(sec) + '</span>' +
                '<span class="mini-item-name">' + getColorEmoji(info.item && info.item.color) + ' ' + escapeHtml(info.name) +
                (info.enh ? ' <b>+' + info.enh + '</b>' : '') + '</span></div>';
        }
        html += '</div>';
    } else {
        html += '<div class="empty-state">Экипировка не заполнена</div>';
    }
    inv.innerHTML = html;
}

// ---------- Карточка одобренных статов (патч 8б) ----------

function renderApprovedStatsGrid() {
    const ag = document.getElementById('approvedDataGrid');
    if (!ag || !myPlayerData) return;
    ag.innerHTML =
        '<div class="dashboard-card"><div class="dashboard-value dkp">' + fmtNum(myPlayerData.bm) + '</div><div class="dashboard-label">БМ</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value">' + (myPlayerData.level || 0) + '</div><div class="dashboard-label">Уровень</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value success">' + fmtNum(myPlayerData.attack) + '</div><div class="dashboard-label">Атака</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value">' + fmtNum(myPlayerData.defense) + '</div><div class="dashboard-label">Защита</div></div>';
    ag.classList.remove('hidden');
}

// ---------- Ежедневный бонус ----------

async function renderDailyBonus(data) {
    const b = document.getElementById('dailyBonusBlock');
    if (!b) return;
    if (data.claimedToday) {
        b.innerHTML = '<div class="info-hint success">✓ Бонус получен сегодня (серия: ' + (data.streak || 1) + ' дн.)</div>' +
            '<div class="info-hint">Приходите завтра — серия растёт, бонус до 30 DKP.</div>';
    } else {
        b.innerHTML = '<div class="info-hint">Серия: ' + (data.streak || 0) + ' дн. · Бонус растёт до 30 DKP</div>' +
            '<button class="btn btn-primary btn-block" onclick="handleClaimDailyBonus()">🎁 Забрать бонус</button>';
    }
}

async function handleClaimDailyBonus() {
    const res = await api({ action: 'claimDailyBonus' });
    if (res.success) {
        playNotificationSound('success');
        showToast(res.message, 'success');
        loadMyDkp();
        loadPlayerData();
    } else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Достижения ----------

const ACHIEVEMENT_CATALOG = {
    first_login: { name: 'Первый вход', icon: '🚪', desc: 'Зарегистрироваться в системе' },
    first_event: { name: 'Первый рейд', icon: '⚔', desc: 'Посетить первое мероприятие' },
    first_auction: { name: 'Торгуешься', icon: '🔨', desc: 'Сделать первую ставку' },
    first_win: { name: 'Победитель', icon: '🏆', desc: 'Выиграть аукцион' },
    streak7: { name: 'Неделя без перерыва', icon: '🔥', desc: 'Серия бонуса 7 дней' }
};

function renderAchievements(list) {
    const b = document.getElementById('achievementsBlock');
    if (!b) return;
    if (!list.length) { b.innerHTML = '<div class="empty-state">Пока нет достижений</div>'; return; }
    let html = '';
    for (const a of list) {
        const meta = ACHIEVEMENT_CATALOG[a.code] || { name: a.code, icon: '🏅', desc: '' };
        html += '<div class="achievement-item" title="' + escapeHtml(meta.desc) + '">' +
            '<span class="achievement-icon">' + meta.icon + '</span>' +
            '<span class="achievement-name">' + escapeHtml(meta.name) + '</span></div>';
    }
    b.innerHTML = html;
}

// ---------- Магазин косметики ----------

function renderCosmeticsShop(shop, owned) {
    const b = document.getElementById('cosmeticsShopBlock');
    if (!b) return;
    const ownedIds = {};
    for (const o of owned) ownedIds[o.itemId] = true;
    let html = '';
    for (const item of shop) {
        const has = ownedIds[item.id];
        html += '<div class="cosmetic-item">' +
            '<span class="cosmetic-icon">' + item.icon + '</span>' +
            '<span class="cosmetic-name">' + escapeHtml(item.name) + '</span>' +
            (has
                ? '<span class="given-badge given">✓ Куплено</span>'
                : '<button class="btn btn-primary btn-sm" onclick="handleBuyCosmetic(\'' + escapeForOnclick(item.id) + '\')">💎 ' + fmtNum(item.price) + '</button>') +
            '</div>';
    }
    b.innerHTML = html;
}

async function handleBuyCosmetic(itemId) {
    openConfirmModal('Купить косметику за DKP? Средства списываются сразу.', async function() {
        const res = await api({ action: 'buyCosmetic', itemId: itemId });
        if (res.success) {
            playNotificationSound('success');
            showToast(res.message, 'success');
            loadMyDkp();
            loadPlayerData();
        } else showToast(res.message || 'Ошибка', 'error');
    });
}

// ---------- Друзья ----------

function renderFriends(list) {
    const b = document.getElementById('friendsBlock');
    if (!b) return;
    let html = '<div class="input-row"><input type="text" id="friendNickInput" placeholder="Позывной друга" maxlength="20">' +
        '<button class="btn btn-primary btn-sm" onclick="handleAddFriend()">➕</button></div>';
    if (!list.length) html += '<div class="empty-state">Друзей пока нет</div>';
    else {
        for (const f of list) {
            html += '<div class="friend-item"><span onclick="viewPlayerCabinet(\'' + escapeForOnclick(f.friend) + '\')" style="cursor:pointer;">👤 ' +
                escapeHtml(f.friend) + '</span><button class="btn-remove" onclick="handleRemoveFriend(\'' + escapeForOnclick(f.id) + '\')">✕</button></div>';
        }
    }
    b.innerHTML = html;
}

async function handleAddFriend() {
    const inp = document.getElementById('friendNickInput');
    if (!inp || !inp.value.trim()) return;
    const res = await api({ action: 'addFriend', friend: inp.value.trim() });
    if (res.success) { showToast(res.message, 'success'); loadPlayerData(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function handleRemoveFriend(friendId) {
    const res = await api({ action: 'removeFriend', friendId: friendId });
    if (res.success) { showToast(res.message, 'success'); loadPlayerData(); }
    else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Твины ----------

function renderTwinks(list) {
    const b = document.getElementById('twinksBlock');
    if (!b) return;
    let html = '';
    if (list.length) {
        for (const t of list) {
            html += '<div class="friend-item"><span>🎭 ' + escapeHtml(t.name) +
                (t.class ? ' · ' + escapeHtml(t.class) : '') +
                (t.level ? ' · Ур. ' + t.level : '') +
                (t.bm ? ' · ' + fmtNum(t.bm) + ' БМ' : '') + '</span>' +
                '<button class="btn-remove" onclick="handleDeleteTwink(\'' + escapeForOnclick(t.id) + '\')">✕</button></div>';
        }
    }
    html += '<div class="input-row"><input type="text" id="twinkNameInput" placeholder="Имя твинка" maxlength="20">' +
        '<input type="text" id="twinkClassInput" placeholder="Класс" maxlength="20" style="max-width:80px;">' +
        '<button class="btn btn-primary btn-sm" onclick="handleAddTwink()">➕</button></div>';
    b.innerHTML = html;
}

async function handleAddTwink() {
    const name = document.getElementById('twinkNameInput');
    if (!name || !name.value.trim()) { showToast('Введите имя твинка', 'error'); return; }
    const res = await api({
        action: 'addTwink',
        name: name.value.trim(),
        twclass: document.getElementById('twinkClassInput').value.trim()
    });
    if (res.success) { showToast(res.message, 'success'); loadPlayerData(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function handleDeleteTwink(twinkId) {
    const res = await api({ action: 'deleteTwink', twinkId: twinkId });
    if (res.success) { showToast(res.message, 'success'); loadPlayerData(); }
    else showToast(res.message || 'Ошибка', 'error');
}

// ---------- История лута ----------

function renderMyLootHistory(items) {
    const b = document.getElementById('myLootHistoryBlock');
    if (!b) return;
    if (!items.length) { b.innerHTML = '<div class="empty-state">Лута пока нет</div>'; return; }
    let html = '';
    for (const it of items) {
        html += '<div class="history-item"><div><span>' + getColorEmoji(it.color) + ' ' + escapeHtml(it.itemName) +
            (Number(it.enh) > 0 ? ' +' + it.enh : '') + '</span>' +
            '<div class="history-meta">' + (it.notes ? escapeHtml(it.notes) + ' · ' : '') + escapeHtml(fmtDate(it.createdAt)) + '</div></div>' +
            (it.status === 'given' ? '<span class="given-badge given">✅</span>' : '<span class="given-badge not-given">⏳</span>') +
            '</div>';
    }
    b.innerHTML = html;
}

// ---------- Публичный просмотр чужого кабинета ----------

async function viewPlayerCabinet(nick) {
    const res = await api({ action: 'viewPlayerCabinet', nickname: nick });
    if (!res.success) { showToast(res.message || 'Ошибка', 'error'); return; }
    const d = res.data;
    let html = '<div class="character-portrait"><div class="portrait-frame">👤</div><div class="portrait-stats">';
    html += '<div class="portrait-stat">💪 БМ ' + fmtNum(d.bm) + '</div>';
    html += '<div class="portrait-stat">⭐ Ур. ' + fmtNum(d.level) + '</div>';
    html += '<div class="portrait-stat">⚔ ' + fmtNum(d.attack) + '</div>';
    html += '<div class="portrait-stat">🛡 ' + fmtNum(d.defense) + '</div>';
    html += '</div></div>';
    if (d.collections) html += '<div class="info-hint">📚 Коллекции: ' + escapeHtml(d.collections) + '</div>';
    if (d.profession) html += '<div class="info-hint">🛠 Профессия: ' + escapeHtml(d.profession) + '</div>';
    html += '<div class="info-hint">Личный кабинет игрока доступен, только когда данные подтверждены.</div>';
    openGenericModal('👤 Кабинет: ' + escapeHtml(nick), html);
}
