// ============================================================
// 📦 ОЧЕРЕДЬ ВЫДАЧИ (v18)
// ============================================================

async function loadPlayersForQueue() {
    const res = await api({ action: 'getAllPlayers' });
    const s = document.getElementById('queueRecipient');
    if (!res.success || !s) return;
    const cur = s.value;
    let html = '<option value="">— получатель —</option>';
    for (const p of (res.players || [])) html += '<option value="' + escapeHtml(p.nickname) + '">' + escapeHtml(p.nickname) + '</option>';
    s.innerHTML = html;
    s.value = cur;
}

async function loadAllItemsForQueueSelect() {
    if (!allItems.length) {
        const res = await api({ action: 'getItems' });
        if (res.success) allItems = res.items || [];
    }
    const s = document.getElementById('queueItem');
    if (!s) return;
    const cur = s.value;
    let html = '<option value="">— предмет —</option>';
    for (const it of allItems) {
        html += '<option value="' + it.id + '">' + getColorEmoji(it.color) + ' ' + escapeHtml(it.name) +
            (it.tier ? ' (' + escapeHtml(it.tier) + ')' : '') + '</option>';
    }
    s.innerHTML = html;
    s.value = cur;
}

async function handleAddQueueItem(e) {
    e.preventDefault();
    const recipient = document.getElementById('queueRecipient').value;
    const itemId = Number(document.getElementById('queueItem').value);
    const item = allItems.find(function(x) { return Number(x.id) === itemId; });
    if (!recipient || !item) { showToast('Выберите получателя и предмет', 'error'); return; }

    const res = await api({
        action: 'addQueueItem',
        recipient: recipient,
        itemName: item.name, section: item.section, tier: item.tier || '', color: item.color || 'Белый',
        enh: Number(document.getElementById('queueEnh').value) || 0,
        notes: document.getElementById('queueNotes').value
    });
    if (res.success) { showToast(res.message, 'success'); document.getElementById('queueAddForm').reset(); loadQueueItems(); }
    else showToast(res.message || 'Ошибка', 'error');
}

async function loadQueueItems() {
    const l = document.getElementById('queueItemsList');
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getQueueItems' });
    if (!res.success) { l.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }

    const items = res.items || [];
    if (!items.length) { l.innerHTML = '<div class="empty-state">Очередь пуста</div>'; return; }

    const canModerate = isModerator();
    let html = '';
    for (const it of items) {
        const isGiven = it.status === 'given';
        html += '<div class="queue-item-card ' + (isGiven ? 'given' : 'pending') + '">';
        html += '<div class="queue-item-info">';
        html += '<div class="queue-item-name">' + getColorEmoji(it.color) + ' ' + escapeHtml(it.itemName);
        if (Number(it.enh) > 0) html += ' <span class="enh-badge">+' + it.enh + '</span>';
        html += '</div>';
        html += '<div class="queue-item-meta">' + escapeHtml(it.section || '') +
            (it.tier ? ' | ' + escapeHtml(it.tier) : '') + '</div>';
        html += '<div class="queue-item-meta">Получатель: <span class="queue-item-recipient" onclick="viewPlayerCabinet(\'' +
            escapeForOnclick(it.recipient) + '\')">' + escapeHtml(it.recipient) + '</span>';
        if (it.notes) html += ' | 📝 ' + escapeHtml(it.notes);
        html += '</div>';
        html += '<div class="queue-item-meta">📅 ' + escapeHtml(fmtDate(it.createdAt)) + '</div>';
        html += '</div>';
        html += '<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">';
        html += isGiven ? '<span class="given-badge given">✅ Выдан</span>' : '<span class="given-badge not-given">⚠️ Ожидает</span>';
        if (canModerate) {
            html += '<button class="btn-edit" style="width:auto;font-size:9px;padding:3px 6px;" onclick="markQueueItemGiven(\'' +
                escapeForOnclick(it.id) + '\',' + (!isGiven) + ')">' + (isGiven ? '↩ Отменить' : '✓ Выдать') + '</button>';
            html += '<button class="btn-remove" onclick="deleteQueueItemConfirm(\'' + escapeForOnclick(it.id) + '\')">🗑</button>';
        }
        html += '</div></div>';
    }
    l.innerHTML = html;
}

async function markQueueItemGiven(itemId, give) {
    const res = await api({ action: 'markQueueItemGiven', itemId: itemId, give: give });
    if (res.success) { showToast(res.message, 'success'); loadQueueItems(); }
    else showToast(res.message || 'Ошибка', 'error');
}

function deleteQueueItemConfirm(itemId) {
    openConfirmModal('Удалить запись из очереди безвозвратно?', async function() {
        const res = await api({ action: 'deleteQueueItem', itemId: itemId });
        if (res.success) { showToast(res.message, 'success'); loadQueueItems(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}
