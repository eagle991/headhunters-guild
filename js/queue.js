// ============================================================
// 📦 ОЧЕРЕДЬ ВЫДАЧИ (ЭТАП 4 — через API.call)
// ============================================================

async function loadQueueItems() {
    const l = document.getElementById('queueItemsList');
    if (!l) return;

    const res = await API.silent('getQueueItems');
    if (!res.success || !res.items || res.items.length === 0) {
        l.innerHTML = '<div class="empty-state">Очередь пуста</div>';
        return;
    }

    const canManage = (currentRole === 'Админ' || currentRole === 'Модератор');
    let html = '';

    for (let i = 0; i < res.items.length; i++) {
        const it = res.items[i];
        const sc = it.status === 'given' ? 'given' : 'pending';
        const sb = it.status === 'given'
            ? '<span class="given-badge given">✅ Выдан</span>'
            : '<span class="given-badge not-given">⚠️ Ожидает</span>';

        html += '<div class="queue-item-card ' + sc + '">';
        html += '<div class="queue-item-info">';
        html += '<div class="queue-item-name">' + escapeHtml(it.itemName) + '</div>';
        html += '<div class="queue-item-meta">' + escapeHtml(it.itemSection) + ' | ' + escapeHtml(it.itemTier) + ' | ' + escapeHtml(it.itemColor);
        if (it.itemEnhancement > 0) html += ' +' + it.itemEnhancement;
        html += '</div>';
        html += '<div class="queue-item-meta">Получатель: <span class="queue-item-recipient" onclick="viewPlayerCabinet(\'' + escapeForOnclick(it.recipient) + '\')">' + renderPlayerNickWithBioColor(it.recipient, null, true, true) + '</span>';
        if (it.notes) html += ' | 📝 ' + escapeHtml(it.notes);
        html += '</div></div>';
        html += '<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">' + sb;

        if (canManage) {
            html += '<button class="btn-edit" style="width:auto;margin-top:0;font-size:9px;padding:3px 6px;" onclick="markQueueItemGiven(\'' + escapeForOnclick(it.id) + '\',' + (it.status !== 'given') + ')">' + (it.status === 'given' ? '↩ Отменить' : '✓ Выдать') + '</button>';
            html += '<button class="btn-remove" onclick="deleteQueueItem(\'' + escapeForOnclick(it.id) + '\')">🗑</button>';
        }
        html += '</div></div>';
    }
    l.innerHTML = html;
}

async function loadAllItemsForQueueSelect() {
    const s = document.getElementById('queueItemSelect');
    if (!s) return;

    const res = await API.silent('getItemsWithIcons');
    if (!res.success || !res.items || res.items.length === 0) {
        s.innerHTML = '<option value="">— Нет предметов —</option>';
        return;
    }

    const bySection = {};
    for (let i = 0; i < res.items.length; i++) {
        const it = res.items[i];
        if (!bySection[it.section]) bySection[it.section] = [];
        bySection[it.section].push(it);
    }

    const colorEmojis = { 'Белый': '⚪', 'Зеленый': '🟢', 'Синий': '🔵', 'Фиолетовый': '🟣', 'Желтый': '🟡', 'Красный': '🔴' };
    let html = '<option value="">— Выберите предмет —</option>';
    const keys = Object.keys(bySection).sort();

    for (let i = 0; i < keys.length; i++) {
        const sec = keys[i];
        html += '<optgroup label="' + escapeHtml(sec) + '">';
        for (let j = 0; j < bySection[sec].length; j++) {
            const it = bySection[sec][j];
            const cEmoji = colorEmojis[it.color] || '⚪';
            html += '<option value="' + it.id + '">' + cEmoji + ' ' + escapeHtml(it.name) + ' (' + escapeHtml(it.tier || 'т0') + ', ' + escapeHtml(it.color) + ')</option>';
        }
        html += '</optgroup>';
    }

    s.innerHTML = html;
    window._allQueueItems = res.items;
}

function fillQueueItemDetails() {
    const s = document.getElementById('queueItemSelect');
    const id = s ? s.value : '';
    if (!id || !window._allQueueItems) return;

    const it = window._allQueueItems.find(function(i) { return i.id === parseInt(id); });
    if (!it) return;

    const set = function(elId, val) { const el = document.getElementById(elId); if (el) el.value = val; };
    set('queueItemName', it.name);
    set('queueItemSection', it.section);
    set('queueItemTier', it.tier || '');
    set('queueItemColor', it.color || 'Белый');
    set('queueItemEnhancement', it.enhancement || 0);

    const p = document.getElementById('queueItemPrime'); if (p) p.checked = it.isPrime || false;
    const b = document.getElementById('queueItemBoss'); if (b) b.checked = it.isBoss || false;
}

async function loadPlayersForQueue() {
    const s = document.getElementById('queueRecipient');
    if (!s) return;

    const res = await API.silent('getAllPlayersForValidation');
    if (!res.success) return;

    let html = '<option value="">— Выберите игрока —</option>';
    for (let i = 0; i < res.nicks.length; i++) {
        html += '<option value="' + escapeHtml(res.nicks[i]) + '">' + escapeHtml(res.nicks[i]) + '</option>';
    }
    s.innerHTML = html;
}

async function createQueueItem() {
    if (currentRole === 'Гость') { API.error('👁 Гости не могут добавлять предметы'); return; }

    const iname = document.getElementById('queueItemName').value.trim();
    const rec = document.getElementById('queueRecipient').value;
    if (!iname || !rec) { API.error('Заполните название и получателя'); return; }

    const res = await API.call('createQueueItem', {
        itemName: iname,
        recipient: rec,
        itemSection: document.getElementById('queueItemSection').value,
        itemTier: document.getElementById('queueItemTier').value,
        itemColor: document.getElementById('queueItemColor').value,
        itemEnhancement: Number(document.getElementById('queueItemEnhancement').value),
        isPrime: document.getElementById('queueItemPrime').checked,
        isBoss: document.getElementById('queueItemBoss').checked,
        notes: document.getElementById('queueItemNotes').value.trim(),
        createdBy: currentUser
    }, { debounce: true });

    if (res.success) {
        API.success(res.message);
        document.getElementById('queueItemName').value = '';
        document.getElementById('queueItemNotes').value = '';
        switchQueueTab('list', { target: document.getElementById('tabQueueList') });
    }
}

async function markQueueItemGiven(id, given) {
    const res = await API.confirm('markQueueItemGiven', {
        queueId: id,
        given: given
    }, (given ? 'Выдать предмет?' : 'Отменить выдачу?'));

    if (res.success) {
        API.success(res.message);
        loadQueueItems();
        loadMyUnifiedLootHistory();
    }
}

async function deleteQueueItem(id) {
    const res = await API.confirm('deleteQueueItem', { queueId: id }, 'Удалить предмет из очереди?');
    if (res.success) {
        API.success(res.message);
        loadQueueItems();
    }
}

async function loadMyUnifiedLootStats() {
    if (!currentUser) return;
    const b = document.getElementById('myUnifiedLootStats');
    if (!b) return;

    const res = await API.silent('getUnifiedLootStats', { nickname: currentUser });
    if (!res.success || !res.stats || res.stats.length === 0) {
        b.innerHTML = '<div class="empty-state">Вы ещё ничего не получали</div>';
        return;
    }

    let html = '';
    for (let i = 0; i < res.stats.length; i++) {
        const s = res.stats[i];
        let sh = '';
        for (let j = 0; j < s.sources.length; j++) {
            const x = s.sources[j];
            const bc = x.type === 'auction' ? 'auction' : 'queue';
            const bt = x.type === 'auction' ? '🔨' : '📦';
            sh += '<span class="source-badge ' + bc + '">' + bt + ' ' + escapeHtml(x.source) + '</span>';
        }
        html += '<div class="unified-loot-stat"><div class="unified-loot-header"><div class="unified-loot-name">' + escapeHtml(s.itemName) + '</div><div class="unified-loot-count">×' + s.count + '</div></div><div class="unified-loot-sources">' + sh + '</div></div>';
    }
    b.innerHTML = html;
}

async function loadMyUnifiedLootHistory() {
    if (!currentUser) return;
    const b = document.getElementById('myUnifiedLootHistory');
    if (!b) return;

    const res = await API.silent('getPlayerUnifiedLootHistory', { nickname: currentUser });
    if (!res.success || !res.history || res.history.length === 0) {
        b.innerHTML = '<div class="empty-state">История пуста</div>';
        return;
    }

    let html = '';
    for (let i = 0; i < res.history.length; i++) {
        const h = res.history[i];
        const sb = h.type === 'auction'
            ? '<span class="source-badge auction">🔨 Аукцион</span>'
            : '<span class="source-badge queue">📦 Очередь</span>';

        html += '<div class="loot-item ' + (h.itemGiven ? 'given' : 'not-given') + '">';
        html += '<div class="loot-info"><div class="loot-name">' + escapeHtml(h.itemName) + '</div>';
        html += '<div class="loot-date">' + escapeHtml(h.itemSection) + ' | ' + escapeHtml(h.itemTier) + ' | ' + escapeHtml(h.itemColor);
        if (h.itemEnhancement > 0) html += ' +' + h.itemEnhancement;
        html += ' | ' + escapeHtml(h.date) + '</div>';
        html += '<div style="margin-top:2px;">' + sb + '</div></div>';
        html += (h.type === 'auction')
            ? '<div class="loot-amount">' + h.amount + ' DKP</div>'
            : '<div class="loot-amount" style="color:var(--success);">Бесплатно</div>';
        html += '</div>';
    }
    b.innerHTML = html;
}
