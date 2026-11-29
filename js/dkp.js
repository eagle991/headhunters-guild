// ============================================================
// 💰 DKP: ЛИЧНЫЙ, ГИЛЬДЕЙСКИЙ, АДМИН-ОПЕРАЦИИ (v18)
// ============================================================

let currentDkpMode = 'personal';
let currentEditDkpEntry = null;

// ---------- Переключение режимов ----------

function setDkpMode(mode, e) {
    currentDkpMode = mode;
    document.querySelectorAll('#dkpContent .dkp-mode-tabs .tab-btn').forEach(function(b) {
        b.classList.remove('active');
    });
    if (e && e.target) e.target.classList.add('active');

    const p = document.getElementById('personalDkpBlock');
    const g = document.getElementById('guildDkpBlock');
    const a = document.getElementById('adminDkpBlock');
    if (p) p.classList.toggle('hidden', mode !== 'personal');
    if (g) g.classList.toggle('hidden', mode !== 'guild');
    if (a) a.classList.toggle('hidden', mode !== 'admin');

    if (mode === 'personal') loadMyDkp();
    if (mode === 'guild') loadGuildDkp();
    if (mode === 'admin') loadAdminDkpBlock();
}

// ============================================================
// ЛИЧНЫЙ DKP
// ============================================================

async function loadMyDkp() {
    const res = await api({ action: 'getPlayerDKP' });
    if (!res.success) {
        showToast(res.message || 'Ошибка загрузки DKP', 'error');
        return;
    }
    myDkpData = res.data;
    const bal = document.getElementById('myDkpBalance');
    const badge = document.getElementById('userDkpBadge');
    if (bal) bal.innerText = fmtNum(myDkpData.balance);
    if (badge) badge.innerText = '💰 ' + fmtNum(myDkpData.balance) + ' DKP';
    renderFrozenInfo();
    renderDkpHistory(myDkpData.history || []);
}

// Заморозка активными ставками — берём аукционы с сервера, считаем сами
async function renderFrozenInfo() {
    const el = document.getElementById('frozenDkpInfo');
    if (!el) return;
    const res = await api({ action: 'getAuctions' });
    if (!res.success) { el.innerText = ''; return; }
    let frozen = 0, count = 0;
    const now = Date.now();
    for (const a of (res.auctions || [])) {
        if (a.status === 'active' && a.currentBidder === currentUser &&
            new Date(a.endTime).getTime() > now) {
            frozen += Number(a.currentBid) || 0;
            count++;
        }
    }
    if (frozen > 0) {
        el.innerHTML = '🔒 Заморожено активными ставками: <b>' + fmtNum(frozen) +
            ' DKP</b> (' + count + ' аукцион' + (count === 1 ? '' : 'ов') + '). Свободно: <b>' +
            fmtNum(myDkpData.balance - frozen) + '</b>';
    } else {
        el.innerText = 'Всё свободно — активных ставок нет.';
    }
}

function dkpTypeLabel(type) {
    const map = {
        earn: '🏆', manual_add: '💵', manual_sub: '💸', auction_win: '🔨',
        penalty: '⚠️', guild_donation: '🏰'
    };
    const names = {
        earn: 'Мероприятие', manual_add: 'Начисление', manual_sub: 'Списание',
        auction_win: 'Победа на аукционе', penalty: 'Штраф', guild_donation: 'Пожертвование'
    };
    return (map[type] || '•') + ' ' + (names[type] || type);
}

function renderDkpHistory(h) {
    const l = document.getElementById('myDkpHistory');
    if (!l) return;
    if (!h || h.length === 0) { l.innerHTML = '<div class="empty-state">История пуста</div>'; return; }

    const canModerate = isModerator();
    let html = '';
    for (const x of h) {
        const pos = Number(x.amount) > 0;
        const dateStr = fmtDate(x.date);
        html += '<div class="dkp-entry ' + (pos ? 'income' : 'expense') + '">';
        html += '<div class="dkp-entry-main">';
        html += '<div class="dkp-entry-type">' + escapeHtml(dkpTypeLabel(x.type)) + '</div>';
        html += '<div class="dkp-entry-reason">' + escapeHtml(x.reason || x.event || '') + '</div>';
        html += '<div class="dkp-entry-date">📅 ' + escapeHtml(dateStr) + ' · 👤 ' + escapeHtml(x.createdBy || '—') + '</div>';
        html += '</div>';
        html += '<div class="dkp-entry-side">';
        html += '<div class="dkp-amount ' + (pos ? 'positive' : 'negative') + '">' + (pos ? '+' : '') + fmtNum(x.amount) + '</div>';
        if (canModerate) {
            html += '<div class="action-buttons">';
            html += '<button class="btn-edit" onclick="openEditDkpModal(\'' + escapeForOnclick(x.id) + '\')">✎</button>';
            html += '<button class="btn-remove" onclick="deleteDkpEntryConfirm(\'' + escapeForOnclick(x.id) + '\')">🗑</button>';
            html += '</div>';
        }
        html += '</div></div>';
    }
    l.innerHTML = html;
}

// ---------- Редактирование / удаление (Модератор+) ----------

function openEditDkpModal(entryId) {
    if (!myDkpData) return;
    const entry = myDkpData.history.find(function(x) { return x.id === entryId; });
    if (!entry) return;
    currentEditDkpEntry = entryId;
    openGenericModal('✎ Редактирование DKP', '' +
        '<div class="form-group"><label>Тип</label><select id="editDkpType">' +
        '<option value="manual_add"' + (entry.type === 'manual_add' ? ' selected' : '') + '>Начисление</option>' +
        '<option value="manual_sub"' + (entry.type === 'manual_sub' ? ' selected' : '') + '>Списание</option>' +
        '<option value="penalty"' + (entry.type === 'penalty' ? ' selected' : '') + '>Штраф</option>' +
        '<option value="earn"' + (entry.type === 'earn' ? ' selected' : '') + '>Мероприятие</option>' +
        '</select></div>' +
        '<div class="form-group"><label>Сумма (со знаком)</label><input type="number" id="editDkpAmount" value="' + Number(entry.amount) + '"></div>' +
        '<div class="form-group"><label>Комментарий</label><input type="text" id="editDkpReason" maxlength="200" value="' + escapeHtml(entry.reason || '') + '"></div>' +
        '<div class="form-actions"><button class="btn btn-primary" onclick="saveEditDkpEntry()">💾 Сохранить</button></div>');
}

async function saveEditDkpEntry() {
    if (!currentEditDkpEntry) return;
    const res = await api({
        action: 'editDkpEntry',
        entryId: currentEditDkpEntry,
        type: document.getElementById('editDkpType').value,
        amount: Number(document.getElementById('editDkpAmount').value),
        reason: document.getElementById('editDkpReason').value
    });
    currentEditDkpEntry = null;
    closeModal('genericModal');
    if (res.success) { showToast(res.message, 'success'); loadMyDkp(); }
    else showToast(res.message || 'Ошибка', 'error');
}

function deleteDkpEntryConfirm(entryId) {
    const entry = myDkpData && myDkpData.history.find(function(x) { return x.id === entryId; });
    openConfirmModal('Удалить запись DKP «' + ((entry && (entry.reason || dkpTypeLabel(entry.type))) || '') + '»? История сохранится (мягкое удаление).', async function() {
        const res = await api({ action: 'deleteDkpEntry', entryId: entryId });
        if (res.success) { showToast(res.message, 'success'); loadMyDkp(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

// ============================================================
// ГИЛЬДЕЙСКИЙ DKP
// ============================================================

async function loadGuildDkp() {
    const block = document.getElementById('guildDkpBlock');
    if (!block) return;
    block.innerHTML = '<div class="empty-state">Загрузка...</div>';

    const my = await api({ action: 'getMyGuild' });
    if (!my.success || !my.inGuild) {
        block.innerHTML = '<div class="info-hint warning">⚠️ Вы не состоите в гильдии — гильдейский DKP недоступен.</div>';
        return;
    }

    const res = await api({ action: 'getGuildDkp', guildId: my.guildId });
    if (!res.success) { block.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }

    const d = res.data;
    let html = '<div class="panel"><div class="panel-title">🏰 Гильдейский баланс</div>';
    html += '<div class="big-value">' + fmtNum(d.balance) + '</div></div>';

    // Рейтинг вкладчиков
    const contributors = Object.keys(d.byMember).map(function(n) {
        return { nickname: n, value: Number(d.byMember[n]) || 0 };
    }).sort(function(a, b) { return b.value - a.value; });
    html += '<div class="panel"><div class="panel-title">🏆 Вклад участников</div>';
    if (contributors.length === 0) html += '<div class="empty-state">Нет данных</div>';
    else {
        html += '<div class="top-list">';
        for (let i = 0; i < contributors.length; i++) {
            html += '<div class="top-item"><span class="top-rank">#' + (i + 1) + '</span>' +
                '<span class="top-name" onclick="viewPlayerCabinet(\'' + escapeForOnclick(contributors[i].nickname) + '\')">' +
                escapeHtml(contributors[i].nickname) + '</span>' +
                '<span class="top-value">' + fmtNum(contributors[i].value) + '</span></div>';
        }
        html += '</div>';
    }
    html += '</div>';

    // История
    html += '<div class="panel"><div class="panel-title">📜 История операций гильдии</div>';
    if (!d.history.length) html += '<div class="empty-state">Пусто</div>';
    else {
        for (const x of d.history) {
            const pos = Number(x.amount) > 0;
            html += '<div class="dkp-entry ' + (pos ? 'income' : 'expense') + '">' +
                '<div class="dkp-entry-main">' +
                '<div class="dkp-entry-type">' + escapeHtml(dkpTypeLabel(x.type)) + '</div>' +
                '<div class="dkp-entry-reason">' + escapeHtml(x.reason || '') +
                (x.member ? ' · 👤 ' + escapeHtml(x.member) : '') + '</div>' +
                '<div class="dkp-entry-date">📅 ' + escapeHtml(fmtDate(x.date)) + ' · 👤 ' + escapeHtml(x.createdBy || '') + '</div>' +
                '</div>' +
                '<div class="dkp-entry-side"><div class="dkp-amount ' + (pos ? 'positive' : 'negative') + '">' +
                (pos ? '+' : '') + fmtNum(x.amount) + '</div></div></div>';
        }
    }
    html += '</div>';
    block.innerHTML = html;
}

// ============================================================
// АДМИН-ОПЕРАЦИИ DKP (Модератор+)
// ============================================================

async function loadAdminDkpBlock() {
    const block = document.getElementById('adminDkpBlock');
    if (!block) return;
    if (!isModerator()) {
        block.innerHTML = '<div class="info-hint warning">⚠️ Только для Модератора/Админа.</div>';
        return;
    }
    block.innerHTML = '<div class="empty-state">Загрузка...</div>';

    // Независимые данные — параллельно
    const [playersRes, logRes] = await Promise.all([
        api({ action: 'getAllPlayers' }),
        api({ action: 'getAdminDkpLog' })
    ]);
    if (!playersRes.success || !logRes.success) {
        block.innerHTML = '<div class="empty-state">❌ Ошибка загрузки</div>';
        return;
    }

    const players = playersRes.players || [];
    let options = '<option value="">— выбрать игрока —</option>';
    for (const p of players) options += '<option value="' + escapeHtml(p.nickname) + '">' + escapeHtml(p.nickname) + '</option>';

    let html = '<div class="panel"><div class="panel-title">➕ Начислить / списать DKP</div>' +
        '<div class="form-grid">' +
        '<div class="form-group"><label>Игрок</label><select id="dkpTargetNick">' + options + '</select></div>' +
        '<div class="form-group"><label>Тип</label><select id="dkpEntryType">' +
        '<option value="manual_add">Начисление</option>' +
        '<option value="manual_sub">Списание</option>' +
        '<option value="penalty">Штраф</option>' +
        '<option value="guild_donation">Пожертвование в казну</option>' +
        '</select></div>' +
        '<div class="form-group"><label>Сумма (абсолютная)</label><input type="number" id="dkpEntryAmount" value="10" min="1"></div>' +
        '<div class="form-group"><label>Комментарий</label><input type="text" id="dkpEntryReason" maxlength="200"></div>' +
        '<div class="form-actions"><button class="btn btn-primary" onclick="handleAddDkpEntry()">💰 Выполнить</button></div>' +
        '</div></div>';

    html += '<div class="panel"><div class="panel-title">📋 Полный журнал DKP</div><div id="adminDkpLog">';
    const entries = logRes.entries || [];
    if (!entries.length) html += '<div class="empty-state">Пусто</div>';
    else {
        for (const x of entries) {
            const pos = Number(x.amount) > 0;
            html += '<div class="dkp-entry ' + (pos ? 'income' : 'expense') + '">' +
                '<div class="dkp-entry-main">' +
                '<div class="dkp-entry-type">' + escapeHtml(dkpTypeLabel(x.type)) + '</div>' +
                '<div class="dkp-entry-reason">👤 <span onclick="viewPlayerCabinet(\'' + escapeForOnclick(x.player) + '\')">' +
                escapeHtml(x.player) + '</span> — ' + escapeHtml(x.reason || x.event || '') + '</div>' +
                '<div class="dkp-entry-date">📅 ' + escapeHtml(fmtDate(x.date)) + ' · создал: ' + escapeHtml(x.createdBy || '') + '</div>' +
                '</div>' +
                '<div class="dkp-entry-side">' +
                '<div class="dkp-amount ' + (pos ? 'positive' : 'negative') + '">' + (pos ? '+' : '') + fmtNum(x.amount) + '</div>' +
                '<div class="action-buttons">' +
                '<button class="btn-edit" onclick="openEditDkpModal(\'' + escapeForOnclick(x.id) + '\')">✎</button>' +
                '<button class="btn-remove" onclick="deleteDkpEntryConfirm(\'' + escapeForOnclick(x.id) + '\')">🗑</button>' +
                '</div></div></div>';
        }
    }
    html += '</div></div>';
    block.innerHTML = html;
}

async function handleAddDkpEntry() {
    const target = document.getElementById('dkpTargetNick').value;
    if (!target) { showToast('Выберите игрока', 'error'); return; }
    const type = document.getElementById('dkpEntryType').value;
    const abs = Math.abs(Number(document.getElementById('dkpEntryAmount').value) || 0);
    if (!abs) { showToast('Укажите сумму', 'error'); return; }
    const amount = (type === 'manual_add' || type === 'guild_donation') ? abs : -abs;

    const res = await api({
        action: 'addDkpEntry',
        targetNick: target,
        type: type,
        amount: amount,
        reason: document.getElementById('dkpEntryReason').value
    });
    if (res.success) { showToast(res.message, 'success'); loadAdminDkpBlock(); }
    else showToast(res.message || 'Ошибка', 'error');
}
