// ============================================================
// 🔨 АУКЦИОНЫ
// ============================================================

function toggleAuctionTypeFields() {
    const type = document.getElementById('auctionType').value;
    const equipmentFields = document.getElementById('equipmentFields');
    const craftFields = document.getElementById('craftFields');
    const skillFields = document.getElementById('skillFields');
    if (equipmentFields) equipmentFields.style.display = (type === 'equipment' || type === 'standard') ? 'block' : 'none';
    if (craftFields) craftFields.style.display = (type === 'craft') ? 'block' : 'none';
    if (skillFields) skillFields.style.display = (type === 'skill') ? 'block' : 'none';
    if (type === 'craft') loadCraftItemsList();
    if (type === 'skill') loadSkillsForAuction();
    if (type === 'equipment' || type === 'standard') loadAuctionSectionsDynamic();
}

async function loadCraftItemsList() {
    const uiScope = beginClientTask_('auction.js:loadCraftItemsList', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try {
        const r = await apiRequest({ action: 'getItems' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const list = document.getElementById('craftItemsList');
        if (!list) return;
        const grouped = {};
        for (const item of res.items) {
            if (!grouped[item.section]) grouped[item.section] = [];
            grouped[item.section].push(item);
        }
        let html = '';
        const sections = Object.keys(grouped).sort();
        for (const sec of sections) {
            html += '<div style="font-weight:700;color:var(--accent);font-size:10px;margin:6px 0 3px 0;font-family:var(--font-display);text-transform:uppercase;">' + escapeHtml(sec) + '</div>';
            for (const item of grouped[sec]) {
                const colorEmojis = { 'Белый': '⚪', 'Зеленый': '🟢', 'Синий': '🔵', 'Фиолетовый': '🟣', 'Желтый': '🟡', 'Красный': '🔴' };
                const emoji = colorEmojis[item.color] || '⚪';
                html += '<div class="checkbox-group"><input type="checkbox" id="craft_' + item.id + '" value="' + item.id + '"><label for="craft_' + item.id + '">' + emoji + ' ' + escapeHtml(item.name) + ' (' + escapeHtml(item.tier || 'т0') + ')</label></div>';
            }
        }
        list.innerHTML = html || '<div class="empty-state">Нет предметов</div>';
    } catch (e) { if (!uiCurrent()) return; console.error('Ошибка:', e); }
}

async function loadSkillsForAuction() {
    const uiScope = beginClientTask_('auction.js:loadSkillsForAuction', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try {
        const r = await apiRequest({ action: 'getSkills' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const select = document.getElementById('auctionTargetSkill');
        if (!select) return;
        let html = '<option value="">— Выберите навык —</option>';
        const rarityLabels = { 'common': 'Обычный', 'uncommon': 'Необычный', 'rare': 'Редкий', 'epic': 'Эпический', 'legendary': 'Легендарный' };
        const colorMap = { 'Белый': '⚪', 'Зеленый': '🟢', 'Синий': '🔵', 'Фиолетовый': '🟣', 'Желтый': '🟡', 'Красный': '🔴' };
        for (const skill of res.skills) {
            const rarity = rarityLabels[skill.rarity] || 'Обычный';
            const color = colorMap[skill.color] || '⚪';
            html += '<option value="' + escapeHtml(skill.name) + '">' + color + ' ' + escapeHtml(skill.name) + ' [' + rarity + ']</option>';
        }
        select.innerHTML = html;
    } catch (e) { if (!uiCurrent()) return; console.error('Ошибка:', e); }
}

async function loadAuctionItems() {
    const uiScope = beginClientTask_('auction.js:loadAuctionItems', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const s = document.getElementById('auctionItemSection').value;
    const sel = document.getElementById('auctionItemSelect');
    if (sel) sel.innerHTML = '<option value="">— Сначала выберите раздел —</option>';
    currentAuctionItems = [];
    if (!s) return;
    try {
        const r = await apiRequest({ action: 'getItemsWithIcons', section: s }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.items && res.items.length > 0) {
            currentAuctionItems = res.items;
            const colorEmojis = { 'Белый': '⚪', 'Зеленый': '🟢', 'Синий': '🔵', 'Фиолетовый': '🟣', 'Желтый': '🟡', 'Красный': '🔴' };
            let html = '<option value="">— Выберите предмет —</option>';
            for (let i = 0; i < res.items.length; i++) {
                const it = res.items[i];
                const cEmoji = colorEmojis[it.color] || '⚪';
                html += '<option value="' + i + '">' + cEmoji + ' ' + escapeHtml(it.name) + ' (' + escapeHtml(it.tier || 'т0') + ', ' + escapeHtml(it.color) + ')</option>';
            }
            if (sel) sel.innerHTML = html;
        } else if (sel) sel.innerHTML = '<option value="">— Пусто —</option>';
    } catch (e) { if (!uiCurrent()) return; if (sel) sel.innerHTML = '<option value="">— Ошибка —</option>'; }
}

function fillAuctionItemDetails() {
    const sel = document.getElementById('auctionItemSelect');
    const i = sel ? sel.value : '';
    const ti = document.getElementById('auctionItemTier');
    const ci = document.getElementById('auctionItemColor');
    const ei = document.getElementById('auctionItemEnhancement');
    const pc = document.getElementById('auctionIsPrime');
    const bc = document.getElementById('auctionIsBoss');
    const ni = document.getElementById('auctionItemName');
    if (i === '' || !currentAuctionItems[i]) {
        if (ti) ti.value = '';
        if (ci) ci.value = '';
        if (ei) ei.value = '';
        if (pc) pc.checked = false;
        if (bc) bc.checked = false;
        if (ni) ni.value = '';
        return;
    }
    const it = currentAuctionItems[i];
    if (ni) ni.value = it.name;
    if (ti) ti.value = it.tier || 'т0';
    if (ci) ci.value = it.color || 'Белый';
    if (ei) ei.value = it.enhancement || 0;
    if (pc) pc.checked = it.isPrime || false;
    if (bc) bc.checked = it.isBoss || false;
}

async function loadPlayersForAuction() {
    const uiScope = beginClientTask_('auction.js:loadPlayersForAuction', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try {
        const r = await apiRequest({ action: 'getAllPlayersForAuction' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const l = document.getElementById('auctionPlayersList');
        if (!l) return;
        if (res.success && res.players.length > 0) {
            let html = '';
            for (let i = 0; i < res.players.length; i++) {
                const p = res.players[i];
                html += '<div class="checkbox-group"><input type="checkbox" id="player_' + i + '" value="' + escapeHtml(p.nickname) + '"><label for="player_' + i + '">' + renderPlayerNickWithBioColor(p.nickname, p.role, true, true) + ' <span style="color:var(--text-dim);font-size:9px;">(' + escapeHtml(p.role) + ')</span></label></div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div style="color:var(--text-dim);">Нет</div>';
    } catch (e) { if (!uiCurrent()) return;}
}

async function createAuction() {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (currentRole === 'Гость') { alert('👁 Гости не могут создавать аукционы'); return; }
    const auctionType = document.getElementById('auctionType').value;
    const sp = document.getElementById('auctionStartPrice').value;
    const dh = document.getElementById('auctionDuration').value;
    const ma = document.getElementById('auctionMinAttendance').value;
    const po = document.getElementById('auctionPriorityOnly').checked;
    let iname = '', isec = '', itier = '', icol = 'Белый', ienh = 0, ip = false, ib = false, ik = '';
    let craftItems = [], targetSkill = '';
    if (auctionType === 'equipment' || auctionType === 'standard') {
        iname = document.getElementById('auctionItemName').value;
        isec = document.getElementById('auctionItemSection').value;
        itier = document.getElementById('auctionItemTier').value;
        icol = document.getElementById('auctionItemColor').value;
        ienh = document.getElementById('auctionItemEnhancement').value;
        ip = document.getElementById('auctionIsPrime').checked;
        ib = document.getElementById('auctionIsBoss').checked;
        if (!iname || !isec) { alert('Выберите предмет'); return; }
        ik = iname;
    } else if (auctionType === 'craft') {
        const checkboxes = document.querySelectorAll('#craftItemsList input[type="checkbox"]:checked');
        for (let i = 0; i < checkboxes.length; i++) craftItems.push(parseInt(checkboxes[i].value));
        if (craftItems.length === 0) { alert('❌ Выберите хотя бы один предмет'); return; }
        iname = document.getElementById('craftResourceName').value.trim();
        itier = document.getElementById('craftResourceTier').value;
        icol = document.getElementById('craftResourceColor').value;
        isec = 'Крафт-ресурс';
        if (!iname) { alert('❌ Укажите название'); return; }
        ik = iname;
    } else if (auctionType === 'skill') {
        targetSkill = document.getElementById('auctionTargetSkill').value;
        if (!targetSkill) { alert('❌ Выберите навык'); return; }
        iname = targetSkill; isec = 'Навык'; itier = 'Навык'; icol = 'Фиолетовый'; ik = targetSkill;
    }
    if (!sp || !dh) { alert('Укажите цену и длительность'); return; }
    const cbs = document.querySelectorAll('#auctionPlayersList input[type="checkbox"]:checked');
    const ap = [];
    for (let i = 0; i < cbs.length; i++) ap.push(cbs[i].value);
    try {
        const r = await apiRequest({
                action: 'createAuction',
                itemName: iname, itemSection: isec, itemTier: itier, itemColor: icol,
                itemEnhancement: Number(ienh), isPrime: ip, isBoss: ib,
                startPrice: Number(sp), durationHours: Number(dh),
                allowedPlayers: ap, minAttendance: Number(ma), priorityOnly: po,
                createdBy: currentUser, itemKey: ik,
                auctionType: auctionType, craftItems: craftItems, targetSkill: targetSkill
            }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert('✅ ' + res.message); switchAuctionTab('active', { target: document.getElementById('tabAuctionActive') }); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('❌ Ошибка'); }
}

async function loadAuctionRating() {
    const uiScope = beginClientTask_('auction.js:loadAuctionRating', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!isFeatureEnabled('auctionRating')) {
        const p = document.getElementById('auctionRatingPreview');
        if (p) p.innerHTML = '';
        return;
    }
    const iname = document.getElementById('auctionItemName').value;
    if (!iname) { alert('Сначала выберите предмет'); return; }
    const b = document.getElementById('auctionRatingPreview');
    if (b) b.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    try {
        const r = await apiRequest({ action: 'getAuctionRating', itemKey: iname }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.rating && res.rating.length > 0 && b) {
            let html = '<div class="panel-title" style="font-size:11px;">🎯 Рейтинг участников (топ-20)</div>';
            for (let i = 0; i < res.rating.length; i++) {
                const rt = res.rating[i];
                html += '<div class="auction-rating-item"><div class="auction-rating-pos">#' + (i + 1) + '</div><div><div class="auction-rating-nick">' + renderPlayerNickWithBioColor(rt.nickname, null, true, true) + '</div><div class="auction-rating-info">БМ: ' + Number(rt.bm).toLocaleString('ru-RU') + ' | Посещ.: ' + rt.attendanceRate + '% | DKP: ' + Number(rt.balance).toLocaleString('ru-RU') + '</div></div><div class="auction-rating-score">' + rt.totalScore + '</div></div>';
            }
            b.innerHTML = html;
        } else if (b) b.innerHTML = '<div class="empty-state">Нет данных</div>';
    } catch (e) { if (!uiCurrent()) return; if (b) b.innerHTML = '<div class="empty-state">❌ Ошибка</div>'; }
}

async function loadActiveAuctions() {
    const uiScope = beginClientTask_('auction.js:loadActiveAuctions', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try {
        const r = await apiRequest({ action: 'getActiveAuctions' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const l = document.getElementById('activeAuctionsList');
        if (!l) return;
        if (res.success && res.auctions.length > 0) {
            const active = res.auctions.filter(function(a) { return !a.isExpired; });
            const expired = res.auctions.filter(function(a) { return a.isExpired; });
            let html = '';
            if (expired.length > 0) {
                html += '<div style="margin-bottom:12px;padding:10px;background:var(--danger-soft);border:1px solid var(--danger);border-radius:var(--radius-md);"><div style="font-family:var(--font-display);font-size:12px;font-weight:700;color:var(--danger);margin-bottom:6px;">⚠️ ТРЕБУЮТ ЗАВЕРШЕНИЯ (' + expired.length + ')</div></div>';
                for (let i = 0; i < expired.length; i++) html += renderAuctionCard(expired[i], true);
            }
            if (active.length > 0) {
                for (let i = 0; i < active.length; i++) html += renderAuctionCard(active[i], false);
            }
            l.innerHTML = html;
            startCountdowns();
            for (let i = 0; i < res.auctions.length; i++) {
                const a = res.auctions[i];
                loadAuctionItemIcon(a.id, a.itemName, a.itemSection, a.itemColor, 'auctionItemIcon_' + a.id);
            }
        } else l.innerHTML = '<div class="empty-state">Нет активных аукционов</div>';
    } catch (e) { if (!uiCurrent()) return; console.error(e); }
}

function renderAuctionCard(a, isExpired) {
    const tl = isExpired ? '<span style="color:var(--danger);font-weight:700;">⏰ ВРЕМЯ ИСТЕКЛО</span>' : getTimeLeft(a.endTime);
    const cc = getColorClass(a.itemColor);
    const ia = a.allowedPlayers.length === 0 || a.allowedPlayers.indexOf(currentUser) !== -1;
    const isGuest = currentRole === 'Гость';
    const cb = ia && a.currentBidder !== currentUser && !isExpired && !isGuest;
    const gb = a.itemGiven ? '<span class="given-badge given">✅ ВЫДАН</span>' : '<span class="given-badge not-given">⚠️ НЕ ВЫДАН</span>';
    const ei = a.extensionsCount > 0 ? '<div style="font-size:9px;color:var(--warning);margin-top:2px;">⏰ Продлений: ' + a.extensionsCount + '/5</div>' : '';
    const es = isExpired ? 'border-color:var(--danger);opacity:0.85;' : '';
    const typeLabels = { 'equipment': '🗡️ Экипировка', 'craft': '🔨 Крафт', 'skill': '✨ Навык', 'standard': '⚖️ Стандарт' };
    const typeBadge = '<span class="auction-type-badge ' + (a.auctionType || 'standard') + '">' + (typeLabels[a.auctionType] || '⚖️ Стандарт') + '</span>';
    let html = '<div class="auction-card" style="' + es + '"><div class="auction-header"><div style="display:flex;gap:8px;align-items:flex-start;"><div class="auction-item-icon" id="auctionItemIcon_' + a.id + '" style="border-color:' + getIconBorderColor(a.itemColor) + ';"><span class="icon-placeholder" style="font-size:6px;">...</span></div><div><div class="auction-title">';
    if (isExpired) html += '<span style="color:var(--danger);font-size:10px;">⚠️ </span>';
    html += '<span class="auction-number-badge">#' + (a.auctionNumber || '?') + '</span>🔨 ' + escapeHtml(a.itemName) + ' ' + typeBadge;
    html += '</div><div style="font-size:9px;color:var(--text-dim);margin-top:2px;">' + escapeHtml(a.itemSection) + ' | ' + escapeHtml(a.itemTier) + ' | <span class="item-badge ' + cc + '">' + escapeHtml(a.itemColor) + '</span>';
    if (a.itemEnhancement > 0) html += ' +' + a.itemEnhancement;
    html += '</div>' + ei + '</div></div><div class="timer-display" id="timer_' + a.id + '" data-end="' + a.endTime + '" style="' + (isExpired ? 'background:var(--danger-soft);border-color:var(--danger);color:var(--danger);animation:none;' : '') + '">' + tl + '</div></div>';
    html += '<div class="auction-info"><div class="auction-info-item"><div class="auction-info-label">Текущая</div><div class="auction-info-value" style="color:var(--dkp);">' + a.currentBid + ' DKP</div>';
    if (a.currentBidder) html += '<div style="font-size:9px;color:var(--accent);">👑 ' + escapeHtml(a.currentBidder) + '</div>';
    else html += '<div style="font-size:9px;color:var(--text-dim);">Ставок нет</div>';
    html += '</div><div class="auction-info-item"><div class="auction-info-label">Мин. ставка</div><div class="auction-info-value" style="color:var(--success);">' + (a.currentBid + 1) + ' DKP</div></div></div>';
    html += '<div style="margin-bottom:6px;">' + gb + '</div>';
    if (isGuest && !isExpired) html += '<div class="guest-only-notice">👁 Гости не могут делать ставки. <a href="#" onclick="showUpgradeToPlayerModal();return false;" style="color:var(--accent);">Стать игроком →</a></div>';
    html += '<div class="action-buttons">';
    if (!isExpired) html += '<button class="btn-compare" onclick="openBidModal(\'' + escapeForOnclick(a.id) + '\')" ' + (!cb ? 'disabled style="opacity:0.5;"' : '') + '>💰 Ставка</button>';
    if (currentRole === 'Админ' || currentRole === 'Модератор') {
        html += '<button class="btn-remove" onclick="cancelAuction(\'' + escapeForOnclick(a.id) + '\')">✕ Отмена</button>';
        html += '<button class="btn-approve" onclick="completeAuction(\'' + escapeForOnclick(a.id) + '\')">✓ Завершить</button>';
        html += '<button class="btn-edit" style="width:auto;margin-top:0;" onclick="markItemGiven(\'' + escapeForOnclick(a.id) + '\',' + (!a.itemGiven) + ')">' + (a.itemGiven ? '↩ Отменить' : '✓ Выдать') + '</button>';
    }
    html += '</div></div>';
    return html;
}

async function loadCompletedAuctions() {
    const uiScope = beginClientTask_('auction.js:loadCompletedAuctions', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try {
        const r = await apiRequest({ action: 'getCompletedAuctions' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const l = document.getElementById('completedAuctionsList');
        if (!l) return;
        if (res.success && res.auctions.length > 0) {
            let html = '';
            for (let i = 0; i < res.auctions.length; i++) {
                const a = res.auctions[i];
                const cc = getColorClass(a.itemColor);
                const st = a.status === 'completed' ? '✅ Завершён' : '❌ Отменён';
                const sc = a.status === 'completed' ? 'var(--success)' : 'var(--danger)';
                const gb = a.itemGiven ? '<span class="given-badge given">✅ Выдан</span>' : '<span class="given-badge not-given">⚠️ Не выдан</span>';
                const typeLabels = { 'equipment': '🗡️', 'craft': '🔨', 'skill': '✨', 'standard': '⚖️' };
                const typeBadge = '<span class="auction-type-badge ' + (a.auctionType || 'standard') + '">' + (typeLabels[a.auctionType] || '⚖️') + '</span>';
                html += '<div class="player-card"><div class="player-card-header"><div style="display:flex;gap:8px;align-items:flex-start;"><div class="auction-item-icon" id="completedItemIcon_' + a.id + '_' + i + '" style="border-color:' + getIconBorderColor(a.itemColor) + ';"><span class="icon-placeholder" style="font-size:6px;">...</span></div><div><div class="player-nick" style="color:var(--dkp);font-size:12px;"><span class="auction-number-badge">#' + (a.auctionNumber || '?') + '</span>🔨 ' + escapeHtml(a.itemName) + ' ' + typeBadge + '</div><div style="font-size:9px;color:var(--text-dim);margin-top:2px;">' + escapeHtml(a.itemSection) + ' | ' + escapeHtml(a.itemTier) + ' | <span class="item-badge ' + cc + '">' + escapeHtml(a.itemColor) + '</span></div></div></div><div style="text-align:right;"><div style="font-size:9px;color:var(--text-dim);">Победитель:</div><div style="font-size:12px;color:var(--accent);font-weight:700;">🏆 ' + escapeHtml(a.currentBidder || 'Нет') + '</div><div style="font-size:11px;color:var(--dkp);font-weight:700;">' + a.currentBid + ' DKP</div></div></div>';
                html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);flex-wrap:wrap;gap:4px;"><div style="font-size:9px;color:' + sc + ';font-weight:700;">' + st + ' | ' + escapeHtml(a.endTime) + '</div><div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">' + gb;
                if ((currentRole === 'Админ' || currentRole === 'Модератор') && a.status === 'completed') {
                    html += '<button class="btn-edit" style="width:auto;margin-top:0;font-size:9px;padding:3px 6px;" onclick="markItemGiven(\'' + escapeForOnclick(a.id) + '\',' + (!a.itemGiven) + ')">' + (a.itemGiven ? '↩ Отменить' : '✓ Выдать') + '</button>';
                    html += '<button class="btn-edit" style="width:auto;margin-top:0;font-size:9px;padding:3px 6px;" onclick="openEditCompletedAuctionModal(\'' + escapeForOnclick(a.id) + '\')">✎ Ред.</button>';
                    html += '<button class="btn-remove" style="padding:3px 6px;" onclick="deleteCompletedAuction(\'' + escapeForOnclick(a.id) + '\')">🗑</button>';
                }
                html += '</div></div></div>';
            }
            l.innerHTML = html;
            for (let i = 0; i < res.auctions.length; i++) {
                const a = res.auctions[i];
                loadAuctionItemIcon('completed_' + a.id + '_' + i, a.itemName, a.itemSection, a.itemColor, 'completedItemIcon_' + a.id + '_' + i);
            }
        } else l.innerHTML = '<div class="empty-state">Нет завершённых аукционов</div>';
    } catch (e) { if (!uiCurrent()) return; console.error(e); }
}

async function deleteCompletedAuction(id) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!confirm('Удалить завершённый аукцион?\n\n⚠️ DKP будут возвращены!')) return;
    try {
        const r = await apiRequest({ action: 'deleteCompletedAuction', auctionId: id, role: currentRole, requestedBy: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert('✅ ' + res.message); loadCompletedAuctions(); loadRecentWinners(); loadMyDkp(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('❌ Ошибка: ' + e.message); }
}

let legacyBidViewV18 = null, legacyEditViewV18 = null;
function legacyAuctionModalCurrentV18_(view, current) {
    return !!view && view === current && clientScopeCurrent_(view.scope) && document.getElementById(view.modal.id) === view.modal && !view.modal.classList.contains('hidden');
}

async function openBidModal(id) {
    const uiScope = beginClientTask_('auction.js:openBidModal', {guild:true});
    if (currentRole === 'Гость') { alert('👁 Гости не могут делать ставки'); return; }
    const modal = document.getElementById('bidModal');
    if (!modal) return;
    const view = legacyBidViewV18 = {scope:uiScope,id,modal};
    const uiCurrent = () => legacyAuctionModalCurrentV18_(view, legacyBidViewV18);
    invalidateClientTask_('auction-subscription');
    modal.classList.remove('hidden');
    const loading = document.getElementById('bidModalContent');
    if (loading) loading.textContent = 'Загрузка...';
    try {
        const r = await apiRequest({ action: 'getAuctionDetails', auctionId: id, bidder: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (!res.success) { alert('Ошибка: ' + res.message); return; }
        const a = res.auction;
        const mb = a.currentBid + 1;
        const cc = getColorClass(a.itemColor);
        const bi = a.playerBalance || { total: 0, frozen: 0, available: 0 };
        const ca = bi.available >= mb;
        if (bidCooldownInterval) { clearInterval(bidCooldownInterval); bidCooldownInterval = null; }
        if (auctionEndInterval) { clearInterval(auctionEndInterval); auctionEndInterval = null; }
        const now = Date.now();
        const nextBidAt = a.nextBidAvailableAt || 0;
        const inCooldown = nextBidAt > now;
        const endTimeMs = new Date(a.endTime).getTime();
        const timeToEndMs = endTimeMs - now;
        let priorityWarning = '';
        let canBid = ca && !inCooldown;
        if (a.eligibility && !a.eligibility.eligible) {
            priorityWarning = '<div class="last-bid-warning"><div class="warning-icon">⛔</div><div class="warning-title">Вы не можете участвовать</div><div class="warning-text">' + escapeHtml(a.eligibility.reason) + '</div></div>';
            canBid = false;
        }
        let cooldownHtml = '';
        if (inCooldown) cooldownHtml = '<div class="cooldown-block" id="cooldownBlock"><div class="cooldown-title">⏳ Кулдаун</div><div class="cooldown-timer" id="cooldownTimer">--:--</div></div>';
        let endTimerHtml = '<div class="auction-end-timer' + (timeToEndMs < 5 * 60 * 1000 ? ' urgent' : '') + '" id="auctionEndTimer"><div style="color:var(--text-dim);font-size:9px;">До окончания:</div><div class="time-left" id="auctionEndTimeLeft">--:--:--</div></div>';
        let subscribeHtml = '<div class="auction-subscribe-bar" id="auctionSubscribeBar"><div class="subscribe-hint">🔔 <b>Подписка на аукцион</b></div><button class="subscribe-btn" id="auctionSubscribeBtn" onclick="toggleAuctionSubscription(\'' + escapeForOnclick(a.id) + '\')">Загрузка...</button><div class="subscribers-count">👥 <span class="count-value" id="auctionSubscribersCount">—</span></div></div>';
        let content = '<h3 style="color:var(--dkp);font-family:var(--font-display);margin-bottom:10px;font-size:14px;"><span class="auction-number-badge">#' + (a.auctionNumber || '?') + '</span> 🔨 ' + escapeHtml(a.itemName) + '</h3>';
        content += subscribeHtml;
        content += endTimerHtml;
        content += priorityWarning;
        content += cooldownHtml;
        content += '<div style="margin-bottom:10px;"><div style="font-size:9px;color:var(--text-dim);margin-bottom:2px;">Характеристики:</div><div style="font-size:11px;">' + escapeHtml(a.itemSection) + ' | ' + escapeHtml(a.itemTier) + ' | <span class="item-badge ' + cc + '">' + escapeHtml(a.itemColor) + '</span>';
        if (a.itemEnhancement > 0) content += ' +' + a.itemEnhancement;
        if (a.isPrime) content += '<span class="item-badge prime">Прайм</span>';
        if (a.isBoss) content += '<span class="item-badge boss">Босс</span>';
        content += '</div></div>';
        content += '<div style="margin-bottom:8px;"><div style="font-size:9px;color:var(--text-dim);">Текущая ставка:</div><div style="font-size:18px;color:var(--dkp);font-weight:700;">' + a.currentBid + ' DKP</div>';
        if (a.currentBidder) content += '<div style="font-size:9px;color:var(--accent);">👑 ' + escapeHtml(a.currentBidder) + '</div>';
        content += '</div>';
        content += '<div style="margin-bottom:10px;"><div style="font-size:9px;color:var(--text-dim);">Мин. ставка:</div><div style="font-size:14px;color:var(--success);font-weight:700;">' + mb + ' DKP</div></div>';
        content += '<div style="margin-bottom:10px;padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);border:1px solid var(--border);"><div style="font-size:9px;color:var(--text-dim);margin-bottom:4px;font-weight:700;">💰 ВАШ БАЛАНС</div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;"><div style="text-align:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);"><div style="font-size:8px;color:var(--text-dim);">Всего</div><div style="font-size:12px;color:var(--accent);font-weight:700;">' + bi.total + '</div></div><div style="text-align:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);"><div style="font-size:8px;color:var(--warning);">Замор.</div><div style="font-size:12px;color:var(--warning);font-weight:700;">' + bi.frozen + '</div></div><div style="text-align:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);"><div style="font-size:8px;color:' + (ca ? 'var(--success)' : 'var(--danger)') + ';">Своб.</div><div style="font-size:12px;color:' + (ca ? 'var(--success)' : 'var(--danger)') + ';font-weight:700;">' + bi.available + '</div></div></div>';
        if (!ca) content += '<div style="font-size:9px;color:var(--danger);text-align:center;padding:4px;background:var(--danger-soft);border-radius:var(--radius-sm);margin-top:4px;">⚠️ Недостаточно DKP</div>';
        content += '</div>';
        content += '<div class="form-group"><label>Ваша ставка (мин. ' + mb + ')</label><input type="number" id="bidAmount" min="' + mb + '" max="' + bi.available + '" placeholder="' + mb + '" required ' + (!canBid ? 'disabled' : '') + '>';
        if (!ca) content += '<div style="font-size:9px;color:var(--danger);margin-top:2px;">Недостаточно DKP</div>';
        if (inCooldown) content += '<div style="font-size:9px;color:var(--warning);margin-top:2px;">⏳ Дождитесь окончания кулдауна</div>';
        content += '</div>';
        const btnDisabled = !canBid ? 'disabled style="opacity:0.5;"' : '';
        content += '<button type="button" class="submit-btn dkp-btn" id="placeBidBtn" onclick="placeBid(\'' + escapeForOnclick(a.id) + '\',' + mb + ')" ' + btnDisabled + '>💰 Сделать ставку</button>';
        const modalContent = document.getElementById('bidModalContent');
        if (modalContent) modalContent.innerHTML = content;
        document.getElementById('bidModal').classList.remove('hidden');
        if (inCooldown) startBidCooldownTimer(nextBidAt);
        startAuctionEndTimer(endTimeMs);
        loadAuctionSubscriptionStatus(id);
    } catch (e) { if (!uiCurrent()) return; alert('Ошибка: ' + e.message); }
}

function closeBidModal() {
    invalidateClientTask_('auction.js:openBidModal');
    invalidateClientTask_('auction-subscription');
    legacyBidViewV18 = null;
    document.getElementById('bidModal').classList.add('hidden');
    if (bidCooldownInterval) { clearInterval(bidCooldownInterval); bidCooldownInterval = null; }
    if (auctionEndInterval) { clearInterval(auctionEndInterval); auctionEndInterval = null; }
}

async function placeBid(id, mb) {
    const view = legacyBidViewV18;
    const uiCurrent = () => legacyAuctionModalCurrentV18_(view, legacyBidViewV18) && view.id === id;
    if (!uiCurrent()) return;
    const uiScope = view.scope;

    if (currentRole === 'Гость') { alert('👁 Гости не могут делать ставки'); return; }
    const a = document.getElementById('bidAmount').value;
    if (!a || Number(a) < mb) { alert('Мин. ' + mb + ' DKP'); return; }
    if (!confirm('Ставка ' + a + ' DKP?\n\n⏳ После этой ставки — кулдаун 5 минут.')) return;
    const btn = document.getElementById('placeBidBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span> Обработка...'; }
    try {
        const r = await apiRequest({ action: 'placeBid', auctionId: id, bidder: currentUser, amount: Number(a) }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) {
            alert('✅ ' + res.message);
            closeBidModal();
            loadActiveAuctions();
            loadMyDkp();
        } else {
            if (res.cooldownSeconds) {
                const min = Math.floor(res.cooldownSeconds / 60);
                const sec = res.cooldownSeconds % 60;
                alert('⏳ ' + res.message + '\n\nПодождите ' + min + ' мин ' + sec + ' сек.');
                if (res.nextBidAvailableAt) startBidCooldownTimer(res.nextBidAvailableAt);
            } else alert('❌ ' + res.message);
            if (btn) { btn.disabled = false; btn.innerHTML = '💰 Сделать ставку'; }
        }
    } catch (e) { if (!uiCurrent()) return; alert('❌ Ошибка: ' + e.message); if (btn) { btn.disabled = false; btn.innerHTML = '💰 Сделать ставку'; } }
}

function startBidCooldownTimer(nextBidAt) {
    if (bidCooldownInterval != null) clearInterval(bidCooldownInterval);
    const view = legacyBidViewV18;
    let interval;
    const stop = () => { clearInterval(interval); if (bidCooldownInterval === interval) bidCooldownInterval = null; };
    function updateCooldown() {
        if (!legacyAuctionModalCurrentV18_(view, legacyBidViewV18)) { stop(); return; }
        const now = Date.now();
        const remaining = nextBidAt - now;
        const timerEl = document.getElementById('cooldownTimer');
        const btn = document.getElementById('placeBidBtn');
        const input = document.getElementById('bidAmount');
        if (!timerEl) { stop(); return; }
        if (remaining <= 0) {
            stop();
            const block = document.getElementById('cooldownBlock');
            if (block) block.innerHTML = '<div style="color:var(--success);font-weight:700;">✅ Кулдаун завершён</div>';
            if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
            if (input) input.disabled = false;
            return;
        }
        const min = Math.floor(remaining / 60000);
        const sec = Math.floor((remaining % 60000) / 1000);
        timerEl.innerText = String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    }
    interval = bidCooldownInterval = setInterval(updateCooldown, 1000);
    updateCooldown();
}

function startAuctionEndTimer(endTimeMs) {
    if (auctionEndInterval != null) clearInterval(auctionEndInterval);
    const view = legacyBidViewV18;
    let interval;
    const stop = () => { clearInterval(interval); if (auctionEndInterval === interval) auctionEndInterval = null; };
    function updateEndTimer() {
        if (!legacyAuctionModalCurrentV18_(view, legacyBidViewV18)) { stop(); return; }
        const now = Date.now();
        const remaining = endTimeMs - now;
        const el = document.getElementById('auctionEndTimeLeft');
        const container = document.getElementById('auctionEndTimer');
        if (!el) { stop(); return; }
        if (remaining <= 0) {
            el.innerText = '⏰ ВРЕМЯ ИСТЕКЛО';
            el.style.color = 'var(--danger)';
            stop();
            return;
        }
        const h = Math.floor(remaining / 3600000);
        const m = Math.floor((remaining % 3600000) / 60000);
        const s = Math.floor((remaining % 60000) / 1000);
        el.innerText = (h > 0 ? h + 'ч ' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        if (container && remaining < 5 * 60 * 1000) container.classList.add('urgent');
    }
    interval = auctionEndInterval = setInterval(updateEndTimer, 1000);
    updateEndTimer();
}

async function loadAuctionSubscriptionStatus(auctionId) {
    const view = legacyBidViewV18;
    if (!legacyAuctionModalCurrentV18_(view, legacyBidViewV18) || view.id !== auctionId) return;
    const uiScope = beginClientTask_('auction-subscription', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope) && legacyAuctionModalCurrentV18_(view, legacyBidViewV18);

    const bar = document.getElementById('auctionSubscribeBar');
    if (!bar) return;
    try {
        const r = await apiRequest({ action: 'getAuctionSubscriptionStatus', auctionId: auctionId, playerName: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) {
            const btn = document.getElementById('auctionSubscribeBtn');
            const count = document.getElementById('auctionSubscribersCount');
            if (btn) {
                if (res.subscribed) { btn.classList.add('subscribed'); btn.innerText = 'Отписаться'; btn.title = 'Вы подписаны'; }
                else { btn.classList.remove('subscribed'); btn.innerText = 'Подписаться'; btn.title = 'Получать уведомления'; }
            }
            if (count) count.innerText = res.subscribersCount;
        }
    } catch (e) { if (!uiCurrent()) return; console.error(e); }
}

async function toggleAuctionSubscription(auctionId) {
    const view = legacyBidViewV18;
    const uiCurrent = () => legacyAuctionModalCurrentV18_(view, legacyBidViewV18) && view.id === auctionId;
    if (!uiCurrent()) return;
    const uiScope = view.scope;

    const btn = document.getElementById('auctionSubscribeBtn');
    if (btn && btn.disabled) return;
    if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
    const isSubscribed = btn && btn.classList.contains('subscribed');
    const action = isSubscribed ? 'unsubscribeFromAuction' : 'subscribeToAuction';
    try {
        const r = await apiRequest({ action: action, auctionId: auctionId, playerName: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) await loadAuctionSubscriptionStatus(auctionId);
        else alert('❌ ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('❌ Ошибка: ' + e.message); }
    finally { if (uiCurrent() && btn) { btn.disabled = false; btn.style.opacity = '1'; } }
}

async function openEditCompletedAuctionModal(id) {
    const uiScope = beginClientTask_('auction.js:openEditCompletedAuctionModal', {guild:true});
    const modal = document.getElementById('editAuctionModal');
    if (!modal) return;
    const view = legacyEditViewV18 = {scope:uiScope,id,modal};
    const uiCurrent = () => legacyAuctionModalCurrentV18_(view, legacyEditViewV18);
    modal.classList.remove('hidden');

    currentEditAuctionId = id;
    try {
        const r = await apiRequest({ action: 'getAllPlayersForValidation' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const sel = document.getElementById('editAuctionWinner');
        if (res.success && sel) {
            let html = '<option value="">— Выберите —</option>';
            for (let i = 0; i < res.nicks.length; i++) html += '<option value="' + escapeHtml(res.nicks[i]) + '">' + escapeHtml(res.nicks[i]) + '</option>';
            sel.innerHTML = html;
        }
    } catch (e) { if (!uiCurrent()) return;}
    try {
        const r = await apiRequest({ action: 'getAuctionDetails', auctionId: id }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) {
            const a = res.auction;
            const info = document.getElementById('editAuctionInfo');
            if (info) info.innerHTML = '<div style="font-weight:700;">#' + a.auctionNumber + ' — ' + escapeHtml(a.itemName) + '</div><div style="font-size:10px;color:var(--text-dim);margin-top:3px;">Победитель: <b style="color:var(--accent);">' + escapeHtml(a.currentBidder || 'Нет') + '</b> | Сумма: <b style="color:var(--dkp);">' + a.currentBid + ' DKP</b></div>';
            const winner = document.getElementById('editAuctionWinner');
            if (winner) winner.value = a.currentBidder || '';
            const amount = document.getElementById('editAuctionAmount');
            if (amount) amount.value = ''; // Explicit final debit, never prefill the raw bid.
        }
    } catch (e) { if (!uiCurrent()) return;}
    document.getElementById('editAuctionModal').classList.remove('hidden');
}

function closeEditAuctionModal() {
    invalidateClientTask_('auction.js:openEditCompletedAuctionModal');
    legacyEditViewV18 = null;
    document.getElementById('editAuctionModal').classList.add('hidden');
    currentEditAuctionId = null;
}

async function saveCompletedAuctionEdit() {
    const view = legacyEditViewV18;
    const uiCurrent = () => legacyAuctionModalCurrentV18_(view, legacyEditViewV18) && currentEditAuctionId === view.id;
    if (!uiCurrent()) return;
    const uiScope = view.scope;

    if (!currentEditAuctionId) return;
    const nw = document.getElementById('editAuctionWinner').value;
    const na = document.getElementById('editAuctionAmount').value;
    const m = document.getElementById('editAuctionMessage');
    if (!nw) { if (m) { m.className = 'message error'; m.innerText = 'Выберите победителя'; m.style.display = 'block'; } return; }
    if (!na || !Number.isFinite(Number(na)) || Number(na) <= 0) { if (m) { m.innerText = 'Введите итоговую стоимость DKP с коэффициентами'; m.className = 'message error'; m.style.display = 'block'; } return; }
    if (!confirm('Подтвердить итоговое списание ' + Number(na) + ' DKP для ' + nw + '?')) return;
    try {
        const r = await apiRequest({ action: 'editCompletedAuction', auctionId: currentEditAuctionId, newWinner: nw, newAmount: Number(na), finalAmountConfirmed: true, role: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ ' + res.message; m.style.display = 'block'; setTimeout(function() { if (!uiCurrent()) return; closeEditAuctionModal(); loadCompletedAuctions(); loadRecentWinners(); loadMyDkp(); }, 1500); }
            else { m.className = 'message error'; m.innerText = '❌ ' + res.message; m.style.display = 'block'; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка'; m.style.display = 'block'; } }
}

async function loadAuctionItemIcon(hid, iname, isec, icol, cid) {
    try {
        const it = allItems.find(function(i) { return i.name === iname && i.section === isec; });
        if (it) await loadAndDisplayIcon('item', it.id, cid, icol);
        else { const c = document.getElementById(cid); if (c) c.innerHTML = '📦'; }
    } catch (e) {}
}

async function cancelAuction(id) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!confirm('Отменить?')) return;
    try {
        const r = await apiRequest({ action: 'cancelAuction', auctionId: id, cancelledBy: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert(res.message); loadActiveAuctions(); }
        else alert('Ошибка: ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('Ошибка: ' + e.message); }
}

async function completeAuction(id) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!confirm('Завершить аукцион вручную?')) return;
    try {
        const r = await apiRequest({ action: 'completeAuction', auctionId: id }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert(res.message); loadActiveAuctions(); loadCompletedAuctions(); loadRecentWinners(); loadMyLootHistory(); loadMyDkp(); }
        else alert('Ошибка: ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('Ошибка: ' + e.message); }
}

async function markItemGiven(id, g) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!confirm((g ? 'Выдать' : 'Отменить выдачу') + '?')) return;
    try {
        const r = await apiRequest({ action: 'markItemGiven', auctionId: id, given: g, role: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert(res.message); loadActiveAuctions(); loadCompletedAuctions(); loadRecentWinners(); loadMyLootHistory(); }
        else alert('Ошибка: ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('Ошибка: ' + e.message); }
}

function getTimeLeft(et) {
    const e = new Date(et);
    const n = new Date();
    const d = e - n;
    if (d <= 0) return '<span style="color:var(--danger);font-weight:700;">⏰ ВРЕМЯ ИСТЕКЛО</span>';
    const h = Math.floor(d / (1000 * 60 * 60));
    const m = Math.floor((d % (1000 * 60 * 60)) / (1000 * 60));
    const s = Math.floor((d % (1000 * 60)) / 1000);
    return h + 'ч ' + m + 'м ' + s + 'с';
}

function startCountdowns() {
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(function() {
        const timers = document.querySelectorAll('[data-end]');
        for (let i = 0; i < timers.length; i++) {
            const el = timers[i];
            const et = el.getAttribute('data-end');
            if (et) {
                const nc = getTimeLeft(et);
                if (el.innerHTML.indexOf('ВРЕМЯ ИСТЕКЛО') === -1 || nc.indexOf('ВРЕМЯ ИСТЕКЛО') === -1) el.innerHTML = nc;
            }
        }
    }, 1000);
}

// ============================================================
// ⚙️ НАСТРОЙКИ АУКЦИОНА
// ============================================================

async function loadAuctionSettings() {
    const uiScope = beginClientTask_('auction.js:loadAuctionSettings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try {
        const r = await apiRequest({ action: 'getAuctionSettings' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.settings) {
            const s = res.settings;
            const el1 = document.getElementById('auctionRepeatBanEnabled'); if (el1) el1.checked = s.repeatBanEnabled;
            const el2 = document.getElementById('auctionRepeatBanPeriod'); if (el2) el2.value = s.repeatBanPeriod;
            const el3 = document.getElementById('auctionRepeatBanDays'); if (el3) el3.value = s.repeatBanDays;
            const el4 = document.getElementById('auctionCoefficientEnabled'); if (el4) el4.checked = s.coefficientEnabled;
            const el5 = document.getElementById('auctionCoefficientMode'); if (el5) el5.value = s.coefficientMode;
            const el6 = document.getElementById('auctionCoefficientList'); if (el6) el6.value = (s.coefficientSelectiveList || []).join(', ');
            const cdr = document.getElementById('customDaysRow'); if (cdr) cdr.style.display = s.repeatBanPeriod === 'custom_days' ? 'flex' : 'none';
            const slr = document.getElementById('selectiveListRow'); if (slr) slr.style.display = s.coefficientMode === 'selective' ? 'flex' : 'none';
            const ae = document.getElementById('auctionAutoExtendEnabled'); if (ae) ae.checked = s.autoExtendEnabled || false;
            const rp = document.getElementById('auctionRepeatPurchaseCoefEnabled'); if (rp) rp.checked = s.repeatPurchaseCoefEnabled || false;
            const bc = document.getElementById('auctionRepeatPurchaseBaseCoef'); if (bc) bc.value = s.repeatPurchaseBaseCoef || 1.5;
            const mc = document.getElementById('auctionRepeatPurchaseMaxCount'); if (mc) mc.value = s.repeatPurchaseMaxCount || 5;
            const arsp = document.getElementById('allowRepeatSkillPurchase'); if (arsp) arsp.checked = s.allowRepeatSkillPurchase || false;
            updateRepeatPurchasePreview();
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function saveAuctionSettings() {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const m = document.getElementById('auctionSettingsMessage');
    const ls = document.getElementById('auctionCoefficientList').value;
    const sl = ls ? ls.split(',').map(function(s) { return s.trim(); }).filter(function(s) { return s; }) : [];
    const ae = document.getElementById('auctionAutoExtendEnabled');
    const rp = document.getElementById('auctionRepeatPurchaseCoefEnabled');
    const bc = document.getElementById('auctionRepeatPurchaseBaseCoef');
    const mc = document.getElementById('auctionRepeatPurchaseMaxCount');
    const arsp = document.getElementById('allowRepeatSkillPurchase');
    try {
        const r = await apiRequest({
                action: 'saveAuctionSettings',
                repeatBanEnabled: document.getElementById('auctionRepeatBanEnabled').checked,
                repeatBanPeriod: document.getElementById('auctionRepeatBanPeriod').value,
                repeatBanDays: Number(document.getElementById('auctionRepeatBanDays').value),
                coefficientEnabled: document.getElementById('auctionCoefficientEnabled').checked,
                coefficientMode: document.getElementById('auctionCoefficientMode').value,
                coefficientSelectiveList: sl,
                autoExtendEnabled: ae ? ae.checked : false,
                repeatPurchaseCoefEnabled: rp ? rp.checked : false,
                repeatPurchaseBaseCoef: bc ? Number(bc.value) : 1.5,
                repeatPurchaseMaxCount: mc ? Number(mc.value) : 5,
                allowRepeatSkillPurchase: arsp ? arsp.checked : false
            }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ Настройки сохранены'; }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка связи'; } }
    if (m) { m.style.display = 'block'; setTimeout(function() { m.style.display = 'none'; }, 3000); }
}

function updateRepeatPurchasePreview() {
    const bc = document.getElementById('auctionRepeatPurchaseBaseCoef');
    if (!bc) return;
    const v = parseFloat(bc.value) || 1.5;
    const pb = document.getElementById('previewBaseCoef');
    if (pb) pb.innerText = v.toFixed(1);
    const p3 = document.getElementById('previewCoef3');
    if (p3) p3.innerText = (v * 2).toFixed(1);
    const p4 = document.getElementById('previewCoef4');
    if (p4) p4.innerText = (v * 3).toFixed(1);
    const p5 = document.getElementById('previewCoef5');
    if (p5) p5.innerText = (v * 4).toFixed(1);
}

// Guild auction pilot uses independent API and does not touch legacy auction data.
let guildAuctionPanelGenerationV18=0,guildAuctionPanelScopeV18=null;
function beginGuildAuctionPanelV18_(scope){
    const task=beginClientTask_('guild-auction-panel',{guild:scope.guildBound});
    scope.taskKey=task.taskKey;scope.taskGeneration=task.taskGeneration;
    guildAuctionPanelScopeV18=scope;
    return ++guildAuctionPanelGenerationV18;
}
function guildAuctionPanelCurrentV18_(panel,generation){return generation===guildAuctionPanelGenerationV18&&clientScopeCurrent_(guildAuctionPanelScopeV18)&&document.getElementById('guildAuctionPanelV18')===panel;}
async function guildAuctionApiV18(action,payload={},scope){
    scope=scope||captureClientScope_({guild:true});
    assertClientScope_(scope);
    const roster=await loadRaidRosterV18(scope);
    assertClientScope_(scope);
    const expected=scope.guildId||scope.resolvedGuildId;
    if(!roster.guildId||expected&&roster.guildId!==expected||payload.guildId&&payload.guildId!==roster.guildId)throw clientScopeError_();
    scope.resolvedGuildId=roster.guildId;
    const request={...payload,action,guildId:roster.guildId};
    const r=['createGuildAuction','bidGuildAuction'].includes(action)?await requestGuildFinancialOperation(request,scope):await(await apiRequest(request,scope)).json();
    assertClientScope_(scope);
    if(!r.success)throw new Error(r.message||'Ошибка');
    return r;
}
async function retryGuildAuctionOperationV18(action,scope){
    scope=scope||captureClientScope_({guild:true});
    assertClientScope_(scope);
    const pending=getPendingGuildFinancialOperation(action);if(!pending)return;
    const roster=await loadRaidRosterV18(scope);
    assertClientScope_(scope);
    if(pending.payload.guildId!==roster.guildId)throw new Error('Операция относится к прежней гильдии. Проверьте историю, не отправляйте её в новую гильдию.');
    if(!confirm('Повторить исходный запрос с прежним UUID? Новая ставка или новый лот не создаются при уже выполненной операции.'))return;
    const result=await requestGuildFinancialOperation(pending.payload,scope);
    assertClientScope_(scope);
    if(!result.success)throw new Error(result.message||'Ошибка');
    await loadGuildAuctionsV18();
}
// The guild auction uses the same item-card/icon language as the legacy auction.
// This affects presentation only: all business operations stay server-side.
function buildGuildAuctionCardV18(a, scope) {
    const card = document.createElement('article');
    card.className = 'auction-card guild-auction-card';
    card.dataset.guildAuctionId = String(a.id);
    const header = document.createElement('div');
    header.className = 'auction-header guild-auction-head';
    const item = document.createElement('div');
    item.className = 'guild-auction-item';
    const icon = document.createElement('div');
    icon.className = 'auction-item-icon guild-auction-icon';
    const typeIcons = {equipment:'⚔️', craft:'🔨', skill:'✨', standard:'🎁'};
    icon.textContent = typeIcons[a.auctionType] || '🎁';
    icon.setAttribute('aria-label', 'Иконка предмета');
    if (a.catalog && a.catalog.color) icon.style.borderColor = getIconBorderColor(a.catalog.color);
    item.append(icon);
    const itemText = document.createElement('div');
    itemText.className = 'guild-auction-item-text';
    const heading = document.createElement('div');
    heading.className = 'auction-title';
    heading.textContent = String(a.item || 'Без названия') + (Number(a.quantity) > 1 ? ' × ' + Number(a.quantity) : '');
    itemText.append(heading);
    const typeLabels = {standard:'Обычный',equipment:'Экипировка',craft:'Крафт',skill:'Навык'};
    const kind = document.createElement('div');
    kind.className = 'guild-auction-type';
    kind.textContent = [typeLabels[a.auctionType] || 'Обычный', a.catalog && a.catalog.section, a.catalog && a.catalog.tier,
        a.catalog && a.catalog.color, a.catalog && Number(a.catalog.enhancement) ? '+' + Number(a.catalog.enhancement) : ''].filter(Boolean).join(' · ');
    itemText.append(kind);
    item.append(itemText);
    header.append(item);
    const status = document.createElement('span');
    status.className = 'guild-auction-status status-' + (['active','completed','cancelled','no_bids'].includes(a.status) ? a.status : 'other');
    status.textContent = ({active:'● Торги',completed:'✓ Завершён',cancelled:'✕ Отменён',no_bids:'Без ставок'})[a.status] || String(a.status || 'Неизвестно');
    header.append(status);
    card.append(header);
    const info = document.createElement('div');
    info.className = 'auction-info guild-auction-info';
    const format = amount => Number.isFinite(Number(amount)) ? Number(amount).toLocaleString('ru-RU') : '—';
    const end = a.endAt && !Number.isNaN(new Date(a.endAt).getTime()) ? new Date(a.endAt).toLocaleString('ru-RU') : '—';
    for (const [label, value, highlight] of [
        ['Ставка', format(a.bid || a.startBid) + ' DKP', true],
        ['Лидер торгов', a.bidder || 'Нет ставок', false],
        ['Окончание', end, false],
        ['Количество', format(a.quantity || 1) + ' шт.', false]
    ]) {
        const field = document.createElement('div');field.className = 'auction-info-item';
        const title = document.createElement('span');title.className = 'auction-info-label';title.textContent = label;
        const valueText = document.createElement('span');valueText.className = 'auction-info-value' + (highlight?' guild-auction-price':'');valueText.textContent = value;
        field.append(title,valueText);info.append(field);
    }
    card.append(info);
    const flags = [];
    if (a.minAttendance) flags.push('Посещаемость от ' + a.minAttendance + '%');
    if (a.restricted) flags.push('Ограниченный состав');
    if (a.priorityMode && a.priorityMode !== 'bid_only') flags.push('Приоритет: ' + guildPriorityLabelV18(a.priorityMode));
    if (flags.length) {
        const note = document.createElement('p');note.className = 'guild-auction-flags';note.textContent = flags.join(' • ');card.append(note);
    }
    const actions = document.createElement('div');
    actions.className = 'guild-auction-actions';
    if (a.catalog || a.targetSkill) guildAuctionIconV18(a, icon, scope);
    return {card, actions};
}

async function loadGuildAuctionsV18(){
    const uiScope = captureClientScope_({guild:true});

    const p=document.getElementById('guildAuctionPanelV18');if(!p)return;const generation=beginGuildAuctionPanelV18_(uiScope);p.textContent='Загрузка...';
    try{const r=await guildAuctionApiV18('listGuildAuctions', {}, uiScope);assertClientScope_(uiScope);if(!guildAuctionPanelCurrentV18_(p,generation))return;p.replaceChildren();p.append(guildAdminBtnV18('Обновить',loadGuildAuctionsV18, uiScope),guildAdminBtnV18('Досье игрока',showGuildDossierV18, uiScope),guildAdminBtnV18('Рейтинг гильдии',()=>showGuildRatingV18(), uiScope));
        if(r.canManage)p.append(guildAdminBtnV18('Создать лот',showGuildAuctionCreateV18, uiScope));
        if(r.canVoid)p.append(guildAdminBtnV18('Журнал разбирательств',()=>showGuildAuctionReviews97(),uiScope));
        for(const [action,label] of [['createGuildAuction','Повторить неподтверждённое создание лота'],['bidGuildAuction','Повторить неподтверждённую ставку']]){
            try{if(getPendingGuildFinancialOperation(action))p.append(guildAdminBtnV18(label,()=>retryGuildAuctionOperationV18(action,uiScope), uiScope));}catch (e) { if (!clientScopeCurrent_(uiScope) || isClientScopeError_(e)) return;const warning=document.createElement('p');warning.textContent=e.message;p.append(warning);}
        }
        for(const a of r.auctions.slice().reverse()){const {card:div, actions}=buildGuildAuctionCardV18(a,uiScope);actions.append(guildAdminBtnV18('Рейтинг для лота',()=>showGuildRatingV18(a.id), uiScope));if(r.canVoid)actions.append(guildAdminBtnV18('Разбор расхождения',()=>showGuildAuctionReviews97(a.id),uiScope));
            if(a.status==='active'&&Date.now()<new Date(a.endAt).getTime()&&(a.notificationsEnabled!==false||a.subscribed))actions.append(guildAdminBtnV18((a.subscribed?'Отписаться':'Подписаться')+' ('+a.subscribersCount+')',async()=>{await guildAuctionApiV18('setGuildAuctionSubscription',{auctionId:a.id,subscribed:!a.subscribed}, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}, uiScope));
            if(a.status==='active'&&Date.now()<new Date(a.endAt).getTime())actions.append(guildAdminBtnV18('Ставка',async()=>{const value=prompt(a.priorityMode&&a.priorityMode!=='bid_only'?'Сумма ставки (равная допустима только при более высоком приоритете)':'Сумма ставки',a.bid?a.bid+1:a.startBid);if(value===null)return;const bid=Number(value),q=await guildAuctionApiV18('quoteGuildAuction',{auctionId:a.id,bid}, uiScope);assertClientScope_(uiScope);const ownBid=String(a.bidder||'').toLowerCase()===String(currentUser||'').toLowerCase();const reserveNote=ownBid?'Вы уже лидируете. Прежний резерв '+a.cost+' DKP будет возвращён, новый составит '+q.cost+' DKP (изменение '+(q.cost-a.cost)+' DKP).':'Будет зарезервировано '+q.cost+' DKP (×'+q.coefficient+').';if(!confirm(reserveNote+' Подтвердить?'))return;await guildAuctionApiV18('bidGuildAuction',{auctionId:a.id,bid,expectedCost:q.cost}, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}, uiScope));
            if(r.canManage&&a.status==='active'){if(Date.now()>=new Date(a.endAt).getTime())actions.append(guildAdminBtnV18('Завершить',async()=>{await guildAuctionApiV18('closeGuildAuction',{auctionId:a.id}, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}, uiScope));actions.append(guildAdminBtnV18('Отменить',async()=>{if(confirm('Отменить и вернуть резерв?')){await guildAuctionApiV18('cancelGuildAuction',{auctionId:a.id}, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}}, uiScope));}
            if(a.status==='completed'){const info=document.createElement('p');info.textContent='Оплачено '+a.cost+' DKP · '+(a.delivered?'Выдан':'Не выдан');div.append(info);if(r.canManage)actions.append(guildAdminBtnV18('История исправлений',async()=>{const v=await guildAuctionApiV18('getGuildAuctionCorrections',{auctionId:a.id}, uiScope);assertClientScope_(uiScope);const list=document.createElement('div');for(const h of v.corrections){const t=document.createElement('p');t.textContent=`${h.date} · ${h.actor}: ${h.oldCost} → ${h.newCost} DKP · ${h.reason}`;list.append(t);}for(const h of v.winnerCorrections||[]){const t=document.createElement('p');t.textContent=`${h.date} · ${h.actor}: ${h.oldWinner} → ${h.newWinner} · ${h.oldCost} → ${h.newCost} DKP · ${h.reason}`;list.append(t);}if(!v.corrections.length&&!v.winnerCorrections?.length)list.textContent='Исправлений нет';div.append(list);}, uiScope));if(r.canManage&&!a.delivered)actions.append(guildAdminBtnV18('Исправить цену',async()=>{const state=await guildAuctionApiV18('getGuildAuctionCorrections',{auctionId:a.id}, uiScope);assertClientScope_(uiScope);if(state.winner!==a.bidder||state.cost!==a.cost)throw new Error('Лот изменился, обновите список');const raw=prompt('Новая итоговая стоимость DKP',a.cost);if(raw===null)return;const reason=prompt('Причина исправления');if(!reason)return;if(!confirm('Изменить стоимость и баланс победителя?'))return;await guildAuctionApiV18('correctGuildAuctionPrice',{auctionId:a.id,expectedCost:a.cost,expectedWinner:a.bidder,expectedRevision:state.revision,newCost:Number(raw),reason}, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}, uiScope));if(r.canManage&&!a.delivered)actions.append(guildAdminBtnV18('Сменить победителя',()=>showGuildWinnerCorrectionV18(a.id), uiScope));if(r.canManage&&!a.delivered)actions.append(guildAdminBtnV18('Проверить и отметить выдачу',async()=>{const plan=await guildAuctionApiV18('previewGuildAuctionDelivery96',{auctionId:a.id},uiScope);assertClientScope_(uiScope);if(!plan.ready)throw new Error('Выдача не прошла проверку');const message='Лот: '+plan.item+'\nПолучатель: '+plan.winner+'\nСписано DKP: '+plan.cost+'\n\nВы ЛИЧНО проверили выдачу предмета в игре? Отметка на сайте не передаёт предмет в игре.';if(!confirm(message))return;await guildAuctionApiV18('deliverGuildAuction',{auctionId:a.id,operationId:crypto.randomUUID(),expectedState:plan.expectedState,expectedBalance:plan.expectedBalance,expectedWinner:plan.winner,expectedCost:plan.cost},uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();},uiScope));if(r.canVoid&&!a.delivered)actions.append(guildAdminBtnV18('\u0410\u043d\u043d\u0443\u043b\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0438 \u0432\u0435\u0440\u043d\u0443\u0442\u044c DKP',()=>showGuildAuctionVoidV88(a.id),uiScope));}if(a.status==='cancelled'&&r.canManage)actions.append(guildAdminBtnV18('\u0418\u0441\u0442\u043e\u0440\u0438\u044f \u043e\u0442\u043c\u0435\u043d\u044b',async()=>{const v=await guildAuctionApiV18('getGuildAuctionVoid88',{auctionId:a.id},uiScope);assertClientScope_(uiScope);alert(v.void?('ID: '+v.void.operationId+'\n'+v.void.actor+'; '+v.void.winner+'; +'+v.void.refund+' DKP\n'+v.void.reason):'\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 \u043d\u0435 \u0430\u043d\u043d\u0443\u043b\u0438\u0440\u043e\u0432\u0430\u043d');},uiScope));div.append(actions);p.append(div);}
        if(!r.auctions.length){const t=document.createElement('p');t.textContent='Нет гильдейских аукционов';p.append(t);}
    }catch (e) { if (!clientScopeCurrent_(uiScope) || isClientScopeError_(e)) return;if(guildAuctionPanelCurrentV18_(p,generation))p.textContent=e.message;}
}
async function showGuildDossierV18(){
    const panel=document.getElementById('guildAuctionPanelV18');if(!panel)return;
    const view=beginGuildAuctionPanelV18_(captureClientScope_({guild:!!window._myGuild})),user=currentUser,token=getActiveApiSessionToken_();
    const initialGuild=window._myGuild&&window._myGuild.id||null;
    let guildId=null,hadGuildCache=!!initialGuild;
    const currentView=()=>{
        const content=document.getElementById('auctionContent'),cachedGuild=window._myGuild&&window._myGuild.id||null;
        if(!guildAuctionPanelCurrentV18_(panel,view)||!user||currentUser!==user||!token||!apiSessionMatches_(token)||content&&content.classList.contains('hidden'))return false;
        if(!guildId)return !initialGuild||cachedGuild===initialGuild;
        if(cachedGuild&&cachedGuild!==guildId||!cachedGuild&&hadGuildCache)return false;
        if(cachedGuild===guildId)hadGuildCache=true;
        return true;
    };
    if(!currentView())return;
    panel.textContent='Загрузка состава...';
    let roster;
    try{
        roster=await(await apiRequest({action:'getMyGuildRoster'})).json();
        if(!currentView())return;
        if(!roster.success||!Array.isArray(roster.nicks)||typeof roster.guildId!=='string'||!roster.guildId)throw new Error(roster.message||'Нет доступа к составу');
        if(window._myGuild&&window._myGuild.id&&window._myGuild.id!==roster.guildId)throw new Error('Гильдия изменилась. Обновите страницу.');
        guildId=roster.guildId;
    }catch(e){if(currentView()){panel.replaceChildren(guildAdminBtnV18('Назад к торгам',loadGuildAuctionsV18));const message=document.createElement('p');message.textContent=e.message||'Не удалось загрузить состав';panel.append(message);}return;}
    if(!currentView())return;
    panel.replaceChildren(guildAdminBtnV18('Назад к торгам',loadGuildAuctionsV18));
    const select=document.createElement('select'),compare=document.createElement('select');compare.add(new Option('Без сравнения',''));roster.nicks.forEach(n=>{select.add(new Option(n,n));compare.add(new Option(n,n));});if(roster.nicks.includes(currentUser))select.value=currentUser;
    const from=document.createElement('input');from.type='date';const to=document.createElement('input');to.type='date';
    const scope=document.createElement('select');scope.add(new Option('Текущее членство','current'));scope.add(new Option('Все записанные периоды членства','all'));
    const out=document.createElement('div');out.className='guild-dkp-panel';
    const label=(title,el)=>{const l=document.createElement('label');l.textContent=title+' ';l.append(el);return l;};
    const fmtDate=v=>{const t=new Date(v);return v&&Number.isFinite(t.getTime())?t.toLocaleString('ru-RU',{timeZone:'UTC'})+' UTC':'Дата неизвестна';};
    const resultLabel=v=>({won:'победа',lost:'поражение',active:'активен',cancelled:'отменен',no_bids:'без ставок',unknown:'нет данных'})[v]||v;
    let generation=0,historyState=null,sectionStates=new Map();
    const sectionNames=['wins','bids','queueLoot','attendance','loot'];
    const sectionLabels={wins:'победы',bids:'ставки',queueLoot:'выдачу',attendance:'посещаемость',loot:'предметы'};
    const filters=()=>({targetPlayer:select.value,comparePlayer:compare.value,startDate:from.value,endDate:to.value,attendanceScope:scope.value});
    const active=(seq,selected)=>currentView()&&panel.contains(out)&&seq===generation&&Object.keys(selected).every(key=>filters()[key]===selected[key]);
    const readPage=(d,selected,previous)=>{
        const loaded=previous?previous.loaded:0,expectedOnly=!!previous;
        if(!d.success)throw new Error(d.message||'Не удалось загрузить досье');
        if(d.historyOnly!==expectedOnly||d.nick!==selected.targetPlayer||!d.period||d.period.from!==(selected.startDate||null)||d.period.to!==(selected.endDate||null)||d.attendanceScope!==selected.attendanceScope||!Array.isArray(d.history)||d.history.length>50||d.history.some(h=>!h||typeof h!=='object'||Array.isArray(h))||!Number.isSafeInteger(d.historyTotal)||d.historyTotal<0||typeof d.historyHasMore!=='boolean')throw new Error('Некорректная страница истории. Повторите загрузку.');
        const nextCount=loaded+d.history.length;
        if(previous&&d.historyTotal!==previous.total||nextCount>d.historyTotal||d.historyHasMore!==(nextCount<d.historyTotal)||d.historyHasMore&&(d.history.length!==50||typeof d.historyCursor!=='string'||!d.historyCursor||d.historyCursor.length>2048||previous&&previous.cursors.has(d.historyCursor))||!d.historyHasMore&&d.historyCursor!==null||previous&&d.history.length===0)throw new Error('Некорректное продолжение истории. Нажмите «Показать» для обновления.');
        if(!previous&&(selected.comparePlayer?(!d.comparison||d.comparison.nick!==selected.comparePlayer):d.comparison!==null))throw new Error('Не удалось подтвердить игрока для сравнения.');
        return {items:d.history,total:d.historyTotal,loaded:nextCount,cursor:d.historyCursor,hasMore:d.historyHasMore};
    };
    const addHistory=(state,page)=>{
        for(const h of page.items){const line=document.createElement('p');line.textContent=`${fmtDate(h.date)} · ${h.event||h.reason||h.type} · ${h.amount} DKP`;state.rows.append(line);}
        state.loaded=page.loaded;state.cursor=page.cursor;state.hasMore=page.hasMore;
        if(page.cursor)state.cursors.add(page.cursor);
        state.counter.textContent=`Показано ${state.loaded} из ${state.total} операций за период.`;
        state.more.hidden=!state.hasMore;
        state.more.textContent='Показать ещё';
        state.error.textContent='';
    };
    const loadMore=async(state)=>{
        if(!state||historyState!==state||state.loading||!state.hasMore||!active(state.seq,state.selected))return;
        state.loading=true;state.more.disabled=true;state.more.textContent='Загрузка...';state.error.textContent='';
        try{
            const d=await(await apiRequest({action:'getGuildPlayerDossier',guildId,...state.selected,historyLimit:50,historyCursor:state.cursor,historyOnly:true})).json();
            if(historyState!==state||!active(state.seq,state.selected))return;
            addHistory(state,readPage(d,state.selected,state));
        }catch(e){if(historyState===state&&active(state.seq,state.selected)){state.error.textContent=e.message||'Не удалось загрузить страницу';state.more.textContent='Повторить загрузку';}}
        finally{if(historyState===state&&active(state.seq,state.selected)){state.loading=false;state.more.disabled=false;}}
    };
    const readSectionPage=(items,page,previous)=>{
        if(!Array.isArray(items)||items.length>50||items.some(x=>!x||typeof x!=='object'||Array.isArray(x))||!page||typeof page!=='object'||Array.isArray(page)||Object.keys(page).length!==3||!['total','cursor','hasMore'].every(k=>Object.prototype.hasOwnProperty.call(page,k))||!Number.isSafeInteger(page.total)||page.total<0||typeof page.hasMore!=='boolean')throw new Error('Некорректная страница раздела. Нажмите «Показать» для обновления.');
        const loaded=(previous?previous.loaded:0)+items.length;
        if(previous&&page.total!==previous.total||loaded>page.total||page.hasMore!==(loaded<page.total)||page.hasMore&&(items.length!==50||typeof page.cursor!=='string'||!page.cursor||page.cursor.length>2048||previous&&previous.cursors.has(page.cursor))||!page.hasMore&&page.cursor!==null||previous&&items.length===0)throw new Error('Некорректное продолжение раздела. Нажмите «Показать» для обновления.');
        return {items,total:page.total,loaded,cursor:page.cursor,hasMore:page.hasMore};
    };
    const firstSectionPages=d=>{
        const pages=d.sectionPages;
        if(!pages||typeof pages!=='object'||Array.isArray(pages)||Object.keys(pages).length!==sectionNames.length||!sectionNames.every(key=>Object.prototype.hasOwnProperty.call(pages,key)))throw new Error('Не удалось получить страницы разделов. Нажмите «Показать» для обновления.');
        if(!d.loot||typeof d.loot!=='object'||Array.isArray(d.loot)||Object.values(d.loot).some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw new Error('Некорректная сводка предметов.');
        const result={};
        for(const key of sectionNames){const items=key==='loot'?Object.entries(d.loot).map(([itemKey,value])=>({...value,itemKey})):d[key];result[key]=readSectionPage(items,pages[key],null);}
        return result;
    };
    const sectionText=(key,item)=>{
        if(key==='wins')return `${item.itemLabel||item.item} × ${item.quantity} · ${item.cost} DKP · ${fmtDate(item.date)} · ${item.delivered?'выдан':'не выдан'}`;
        if(key==='loot')return `${item.itemLabel||item.item}: побед ${item.wins}, единиц ${item.quantity}, выдано ${item.deliveredQuantity}, стоимость ${item.cost} DKP`;
        if(key==='queueLoot')return `${item.itemName} × ${item.quantity} · ${fmtDate(item.date)} · выдан из очереди`;
        if(key==='bids')return `${fmtDate(item.date)} · ${item.item} · ${item.bid} DKP (резерв ${item.cost}) · итог лота: ${resultLabel(item.result)}`;
        return `${fmtDate(item.date)} · ${item.event} · ${item.status==='attended'?'посещен':item.status==='missed'?'пропущен':'уважительная причина'}${item.currentMembership?'':' · прежнее членство'}`;
    };
    const currentSection=state=>sectionStates.get(state.key)===state&&out.contains(state.host)&&active(state.seq,state.selected);
    const addSectionPage=(state,page)=>{
        for(const item of page.items){const row=document.createElement('p');row.textContent=sectionText(state.key,item);state.rows.append(row);}
        state.loaded=page.loaded;state.cursor=page.cursor;state.hasMore=page.hasMore;
        if(page.cursor)state.cursors.add(page.cursor);
        state.counter.textContent=`Показано ${state.loaded} из ${state.total} ${state.key==='loot'?'предметов':'записей'} за период.`;
        state.more.hidden=!state.hasMore;state.more.textContent='Показать ещё: '+sectionLabels[state.key];state.error.textContent='';
    };
    const loadSectionMore=async state=>{
        if(!currentSection(state)||state.loading||state.stale||!state.hasMore)return;
        state.loading=true;state.more.disabled=true;state.more.textContent='Загрузка: '+sectionLabels[state.key];state.error.textContent='';
        try{
            const d=await(await apiRequest({action:'getGuildPlayerDossier',guildId,...state.selected,section:state.key,sectionLimit:50,sectionCursor:state.cursor})).json();
            if(!currentSection(state))return;
            if(!d.success){
                if(d.code==='DOSSIER_SECTION_CHANGED'){state.stale=true;state.more.textContent='Обновите досье';state.error.textContent='Данные раздела изменились. Нажмите «Показать» для обновления досье.';return;}
                throw new Error(d.message||'Не удалось загрузить раздел');
            }
            if(d.sectionOnly!==true||d.section!==state.key||d.nick!==state.selected.targetPlayer||!d.period||d.period.from!==(state.selected.startDate||null)||d.period.to!==(state.selected.endDate||null)||d.attendanceScope!==state.selected.attendanceScope)throw new Error('Получены данные другого раздела или периода. Повторите загрузку.');
            if(state.key==='loot'&&(!Array.isArray(d.items)||d.items.some(x=>!x||typeof x.itemKey!=='string'||!x.itemKey)))throw new Error('Некорректная страница предметов.');
            addSectionPage(state,readSectionPage(d.items,d.page,state));
        }catch(e){if(currentSection(state)){state.error.textContent=e.message||'Не удалось загрузить раздел';state.more.textContent='Повторить: '+sectionLabels[state.key];}}
        finally{if(currentSection(state)){state.loading=false;state.more.disabled=state.stale;}}
    };
    const renderSection=(key,page,seq,selected)=>{
        const titles={wins:'Победы и выдача',loot:'Суммарно по предметам',queueLoot:'Выдача из очереди',bids:'Ставки',attendance:'Посещаемость по подтвержденным заявкам'};
        const empty={wins:'Нет побед за период.',loot:'Нет предметов за период.',queueLoot:'Нет выдач за период.',bids:'Нет ставок за период.',attendance:'Нет записей посещаемости за период. Старые рейды без снимка состава не учитываются.'};
        const host=document.createElement('div');host.dataset.dossierSection=key;
        const heading=document.createElement('h4');heading.textContent=titles[key];host.append(heading);
        if(key==='attendance'){const description=document.createElement('p');description.textContent='Уважительные причины исключены из процента посещаемости. Дата — подтверждение заявки, не фактическое время рейда.';host.append(description);}
        const rows=document.createElement('div'),counter=document.createElement('p'),error=document.createElement('p'),more=document.createElement('button');more.type='button';more.className='guild-action-btn-mini';counter.setAttribute('aria-live','polite');error.setAttribute('role','status');host.append(rows,counter,error,more);out.append(host);
        const state={key,seq,selected,host,rows,counter,error,more,total:page.total,loaded:0,cursor:null,hasMore:false,loading:false,stale:false,cursors:new Set()};more.onclick=()=>loadSectionMore(state);sectionStates.set(key,state);addSectionPage(state,page);
        if(!page.items.length){const message=document.createElement('p');message.textContent=empty[key];rows.append(message);}
    };
    const render=async()=>{if(!currentView()||!panel.contains(out))return;const seq=++generation,selected=filters();historyState=null;sectionStates=new Map();out.textContent='Загрузка...';try{
        const d=await(await apiRequest({action:'getGuildPlayerDossier',guildId,...selected,historyLimit:50,sectionLimit:50})).json();if(!active(seq,selected))return;const page=readPage(d,selected,null),sectionPages=firstSectionPages(d);out.replaceChildren();
        const line=t=>{const el=document.createElement('p');el.textContent=t;out.append(el);};const heading=t=>{const el=document.createElement('h4');el.textContent=t;out.append(el);};
        heading(d.nick+' · доступно '+d.balance+' DKP · резерв '+d.reserved+' · всего '+d.totalBalance);line('Фильтр дат UTC. Баланс и статус выдачи — текущие; стоимость — итоговая с учетом исправлений.');
        const metrics=[['Победы','wins'],['Поражения','losses'],['Выиграно единиц','items'],['Выдано единиц из торгов','deliveredItems'],['Выдано из очереди','queueItems'],['Потрачено на победы, DKP','spent'],['Число ставок','bidCount'],['Посещено','attended'],['Пропущено','missed'],['Уважительные причины','excused'],['Посещаемость, %','attendanceRate']];
        const table=document.createElement('table');const row=(cells,tag)=>{const tr=document.createElement('tr');cells.forEach(v=>{const td=document.createElement(tag);td.textContent=v==null?'—':String(v);tr.append(td);});table.append(tr);};row(['Показатель',d.nick,...(d.comparison?[d.comparison.nick]:[])],'th');for(const [name,key] of metrics)row([name,d.summary[key],...(d.comparison?[d.comparison.summary[key]]:[])],'td');out.append(table);
        if(d.comparison)line(`${d.comparison.nick}: доступно ${d.comparison.balance} DKP, резерв ${d.comparison.reserved}, всего ${d.comparison.totalBalance}`);
        for(const key of ['wins','loot','queueLoot','bids'])renderSection(key,sectionPages[key],seq,selected);
        heading('История DKP');line('Новые операции появятся после нажатия «Показать». Записи без даты показаны в конце и доступны только без фильтра дат.');
        const rows=document.createElement('div'),counter=document.createElement('p'),error=document.createElement('p'),more=document.createElement('button');more.type='button';more.className='guild-action-btn-mini';counter.setAttribute('aria-live','polite');error.setAttribute('role','status');
        out.append(rows,counter,error,more);
        const state={seq,selected,rows,counter,error,more,total:page.total,loaded:0,cursor:null,hasMore:false,loading:false,cursors:new Set()};more.onclick=()=>loadMore(state);historyState=state;addHistory(state,page);if(!page.items.length){const empty=document.createElement('p');empty.textContent='Нет операций за период.';rows.append(empty);}
        renderSection('attendance',sectionPages.attendance,seq,selected);
    }catch(e){if(active(seq,selected)){historyState=null;sectionStates=new Map();out.textContent=e.message||'Не удалось загрузить досье';}}};
    const invalidate=()=>{if(!currentView()||!panel.contains(out))return;++generation;historyState=null;sectionStates=new Map();out.textContent='Фильтры изменены. Нажмите «Показать».';};
    for(const input of [select,compare,from,to,scope]){input.addEventListener('input',invalidate);input.addEventListener('change',invalidate);}
    panel.append(label('Игрок',select),label('Сравнить с',compare),label('С (UTC)',from),label('По (UTC)',to),label('Посещаемость',scope),guildAdminBtnV18('Показать',render),out);await render();
}

function guildPriorityLabelV18(mode){return ({attendance:'посещаемость',enhancement_high:'высокая заточка',enhancement_low:'низкая заточка',armor_high:'высокий тир',armor_low:'низкий тир',combined_high:'40/30/30, сильная экипировка',combined_low:'40/30/30, слабая экипировка'})[mode]||'только сумма';}
async function showGuildRatingV18(auctionId){
    const uiScope = captureClientScope_({guild:true});

    const panel=document.getElementById('guildAuctionPanelV18');if(!panel)return;
    const generation=beginGuildAuctionPanelV18_(uiScope);
    panel.textContent='Загрузка рейтинга...';
    try{
        const r=await guildAuctionApiV18('getGuildAuctionRating',auctionId?{auctionId}:{}, uiScope);assertClientScope_(uiScope);
        if(!guildAuctionPanelCurrentV18_(panel,generation))return;
        panel.replaceChildren(guildAdminBtnV18('Назад к торгам',loadGuildAuctionsV18, uiScope));
        const add=(tag,t,host=panel)=>{const el=document.createElement(tag);el.textContent=t;host.append(el);return el;};
        add('h3',auctionId?'Рейтинг по правилам лота':'Рейтинг гильдии');
        if(r.priority){add('p','Зафиксированный приоритет равных ставок: '+guildPriorityLabelV18(r.priority.mode)+' · '+new Date(r.priority.createdAt).toLocaleString('ru-RU'));add('p','Большая ставка всегда выигрывает. Равная — только при строго большем балле; если у одного игрока нет балла, равная ставка не принимается.');for(const x of r.priority.entries.slice().sort((a,b)=>(b.score??-Infinity)-(a.score??-Infinity)))add('p',x.nickname+': '+(x.score??'нет данных'));}
        if(!r.enabled){add('p',r.message||'Справочный рейтинг отключен');return;}
        add('p',`Посещаемость за ${r.policy.days} дней; броня: ${r.policy.armorSections.join(', ')}. Показатели актуальны на момент просмотра. Правила лота фиксируются при создании. Текущие показатели справочные, не меняют зафиксированный приоритет или цену.`);
        add('p','Классический рейтинг: 50% БМ, 30% посещаемость за 30 дней, 20% DKP (с учетом резерва). Прочерк означает отсутствие достоверных данных. Неполная экипировка отмечена количеством слотов.');
        const select=document.createElement('select');for(const [key,label] of [['legacyRank','Классический рейтинг'],['attendanceRank','Посещаемость'],['enhancementRank','Сумма заточки'],['armorRank','Сумма тиров брони']])select.add(new Option(label,key));panel.append(select);
        const wrap=document.createElement('div');wrap.style.overflowX='auto';panel.append(wrap);
        const render=()=>{wrap.replaceChildren();const table=document.createElement('table');table.className='dkp-table';wrap.append(table);const header=table.createTHead().insertRow();for(const t of ['Место','Игрок','БМ','Рейды','Посещаемость','Заточка / слоты','Тир брони / слоты','Классический балл'])add('th',t,header);const body=table.createTBody();const dash=v=>v===null||v===undefined?'—':String(v);const key=select.value;for(const x of r.rating.slice().sort((a,b)=>(a[key]??Infinity)-(b[key]??Infinity)||a.nickname.localeCompare(b.nickname))){const row=body.insertRow();for(const t of [dash(x[key]),x.nickname,dash(x.bm),`${x.attended}/${x.attended+x.missed} (+${x.excused} ув.)`,x.attendanceRate===null?'—':`${x.attendanceRate}%`,`${dash(x.enhancement)} / ${x.equipmentSlots}`,`${dash(x.armorTier)} / ${x.armorSlots}/${x.armorExpected}`,dash(x.legacyScore)])add('td',t,row);}};select.onchange=render;render();
    }catch (e) { if (!clientScopeCurrent_(uiScope) || isClientScopeError_(e)) return;if(!guildAuctionPanelCurrentV18_(panel,generation))return;panel.replaceChildren(guildAdminBtnV18('Назад к торгам',loadGuildAuctionsV18, uiScope));const msg=document.createElement('p');msg.textContent=e.message;panel.append(msg);}
}

// Catalog IDs are row references; verify the identity again before loading an icon.
function guildCatalogIdentityV18(c){return JSON.stringify(['catalog',String(c.name).trim(),String(c.section||''),String(c.tier||''),String(c.color||'Белый'),Number(c.enhancement)||0,!!c.isPrime,!!c.isBoss]);}
function guildCatalogLabelV18(c){return [c.name,c.section,c.tier,c.color,'+'+(Number(c.enhancement)||0),c.isPrime?'Prime':'',c.isBoss?'Boss':''].filter(Boolean).join(' · ');}
async function guildAuctionIconV18(a,host,scope){
    scope=scope||captureClientScope_({guild:true});
    const current=()=>clientScopeCurrent_(scope)&&host.isConnected!==false;
    try{
        let payload;
        if(a.targetSkill){payload={action:'getSkillIcon',skillName:a.targetSkill};}
        else{
            const r=await(await apiRequest({action:'getItems'},scope)).json();
            if(!current())return;
            const candidates=(r.items||[]).filter(i=>{const c=a.catalog;return String(i.name).trim()===c.name&&i.section===c.section&&String(i.tier||'')===c.tier&&String(i.color||'Белый')===String(c.color||'Белый')&&(Number(i.enhancement)||0)===(Number(c.enhancement)||0)&&(c.isPrime===undefined||!!i.isPrime===c.isPrime)&&(c.isBoss===undefined||!!i.isBoss===c.isBoss);});
            if(candidates.length!==1||(a.catalog.uuid?candidates[0].uuid!==a.catalog.uuid:candidates[0].id!==a.catalog.id))return;
            const x=candidates[0];payload={action:'getItemIcon',itemId:x.id,itemUuid:x.uuid};
        }
        const r=await(await apiRequest(payload,scope)).json();
        if(!current()||!r.success||!safeImageAttribute(r.iconData))return;
        const img=document.createElement('img');img.src=r.iconData;img.alt='';img.style.cssText='width:100%;height:100%;object-fit:contain';host.replaceChildren(img);
    }catch(e){}
}
async function showGuildAuctionCreateV18(){
    const uiScope = captureClientScope_({guild:true});

    const p=document.getElementById('guildAuctionPanelV18');if(!p)return;
    const generation=beginGuildAuctionPanelV18_(uiScope);
    try{
    const [items,skills,roster]=await Promise.all([apiRequest({action:'getItems'}, uiScope).then(r=>r.json()),apiRequest({action:'getSkills'}, uiScope).then(r=>r.json()),loadRaidRosterV18(uiScope)]);
    if(!guildAuctionPanelCurrentV18_(p,generation))return;
    if(!items.success||!skills.success)throw new Error('Каталог недоступен');
    p.replaceChildren(guildAdminBtnV18('Назад',loadGuildAuctionsV18, uiScope));
    const form=document.createElement('div');form.className='guild-dkp-panel';p.append(form);
    const field=(label,el)=>{const l=document.createElement('label');l.className='guild-setting-item';l.textContent=label+' ';l.append(el);form.append(l);return l;};
    const select=(options)=>{const el=document.createElement('select');for(const [v,t] of options)el.add(new Option(t,v));return el;};
    const input=(type,value,min,max)=>{const el=document.createElement('input');el.type=type;el.value=value;if(min!==undefined)el.min=min;if(max!==undefined)el.max=max;return el;};
    const type=select([['standard','Обычный'],['equipment','Экипировка'],['craft','Крафт-ресурс'],['skill','Навык']]);field('Тип',type);
    const catalog=select([]),catalogLabel=field('Предмет каталога',catalog),custom=input('text',''),customLabel=field('Название вне каталога',custom);
    const skill=select((skills.skills||[]).map(x=>[x.name,x.name])),skillLabel=field('Навык',skill);
    const craft=select((items.items||[]).filter(x=>x.section!=='Материал').map(x=>[x.id,guildCatalogLabelV18(x)]));craft.multiple=true;craft.size=6;const craftLabel=field('Цели крафта (можно несколько)',craft);
    const allowed=select(roster.nicks.map(n=>[n,n]));allowed.multiple=true;allowed.size=6;field('Допущенные игроки (пусто — все)',allowed);
    const attendance=input('number','0',0,100),qty=input('number','1',1,1000000),bid=input('number','100',1,1000000000),hours=input('number','24',1,168);field('Минимальная посещаемость, %',attendance);field('Количество',qty);field('Начальная ставка',bid);field('Часов',hours);
    function refresh(){catalog.replaceChildren();if(type.value==='standard')catalog.add(new Option('Ввести вручную',''));for(const x of items.items||[]){if(type.value==='equipment'&&x.section==='Материал'||type.value==='craft'&&x.section!=='Материал')continue;catalog.add(new Option(guildCatalogLabelV18(x),x.id));}catalogLabel.hidden=type.value==='skill';skillLabel.hidden=type.value!=='skill';craftLabel.hidden=type.value!=='craft';customLabel.hidden=type.value!=='standard'||!!catalog.value;}
    type.onchange=refresh;catalog.onchange=()=>{customLabel.hidden=type.value!=='standard'||!!catalog.value;};refresh();
    form.append(guildAdminBtnV18('Создать',async()=>{const itemId=Number(catalog.value),x=(items.items||[]).find(i=>i.id===itemId);const data={auctionType:type.value,item:type.value==='skill'?skill.value:x?x.name:custom.value.trim(),quantity:Number(qty.value),startBid:Number(bid.value),hours:Number(hours.value),minAttendance:Number(attendance.value),allowedPlayers:Array.from(allowed.selectedOptions,o=>o.value)};if(type.value==='skill')data.targetSkill=skill.value;else if(itemId){data.itemId=itemId;data.expectedItemIdentity=guildCatalogIdentityV18(x);}if(type.value==='craft'){data.craftItems=Array.from(craft.selectedOptions,o=>Number(o.value));data.expectedCraftIdentities=data.craftItems.map(id=>guildCatalogIdentityV18(items.items.find(i=>i.id===id)));}await guildAuctionApiV18('createGuildAuction',data, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}, uiScope));
    }catch (e) { if (!clientScopeCurrent_(uiScope) || isClientScopeError_(e)) return;if(guildAuctionPanelCurrentV18_(p,generation))throw e;}
}

async function openGuildAuctionNoticeV18(id){
    const scope=beginClientTask_('guild-auction-notice',{guild:true});
    const loading=loadGuildAuctionsV18(),generation=guildAuctionPanelGenerationV18;
    await loading;
    const panel=document.getElementById('guildAuctionPanelV18');
    if(!clientScopeCurrent_(scope)||!panel||!guildAuctionPanelCurrentV18_(panel,generation))return;
    const lot=Array.from(panel.querySelectorAll('[data-guild-auction-id]')).find(x=>x.dataset.guildAuctionId===id);
    if(lot)lot.scrollIntoView({behavior:'smooth',block:'center'});
}

async function showGuildWinnerCorrectionV18(id){
    const uiScope = captureClientScope_({guild:true});

    const panel=document.getElementById('guildAuctionPanelV18');if(!panel)return;
    const generation=beginGuildAuctionPanelV18_(uiScope);
    try{
    const v=await guildAuctionApiV18('getGuildAuctionWinnerCandidates',{auctionId:id}, uiScope);assertClientScope_(uiScope);
    if(!guildAuctionPanelCurrentV18_(panel,generation))return;
    const title=document.createElement('p');title.textContent='Текущий победитель: '+v.winner+' · '+v.cost+' DKP';
    panel.replaceChildren(guildAdminBtnV18('Назад к торгам',loadGuildAuctionsV18, uiScope),title);
    if(!v.candidates.length){const p=document.createElement('p');p.textContent='Нет допустимых прежних участников';panel.append(p);return;}
    const sel=document.createElement('select');for(const c of v.candidates){const o=document.createElement('option');o.value=c.nickname;o.textContent=c.nickname+' · ставка '+c.bid+' · '+c.cost+' DKP';sel.append(o);}
    const reason=document.createElement('textarea');reason.placeholder='Причина смены победителя';reason.maxLength=500;
    panel.append(sel,reason,guildAdminBtnV18('Подтвердить смену',async()=>{const c=v.candidates.find(x=>x.nickname===sel.value);if(!c||!reason.value.trim())throw new Error('Выберите игрока и укажите причину');if(!confirm('Вернуть '+v.cost+' DKP игроку '+v.winner+' и списать '+c.cost+' DKP с '+c.nickname+'?'))return;await guildAuctionApiV18('correctGuildAuctionWinner',{auctionId:id,newWinner:c.nickname,expectedWinner:v.winner,expectedCost:v.cost,expectedRevision:v.revision,reason:reason.value.trim()}, uiScope);assertClientScope_(uiScope);await loadGuildAuctionsV18();}, uiScope));
    }catch (e) { if (!clientScopeCurrent_(uiScope) || isClientScopeError_(e)) return;if(guildAuctionPanelCurrentV18_(panel,generation))throw e;}
}

// TEST88: preview first, then an explicitly confirmed, UUID-keyed compensation.
// A lost response cannot cause a second refund; the server keeps the receipt.
async function showGuildAuctionVoidV88(id){
    const uiScope=captureClientScope_({guild:true});
    const panel=document.getElementById('guildAuctionPanelV18');if(!panel)return;
    const generation=beginGuildAuctionPanelV18_(uiScope);
    try{
        const v=await guildAuctionApiV18('previewGuildAuctionVoid88',{auctionId:id},uiScope);
        if(!guildAuctionPanelCurrentV18_(panel,generation))return;
        const title=document.createElement('p');
        title.textContent='\u041b\u043e\u0442: '+id+' / '+v.winner+' / '+v.cost+' DKP';
        const balance=document.createElement('p');
        balance.textContent='DKP: '+v.balance+' \u2192 '+v.after+'. \u041f\u0440\u0435\u0434\u043c\u0435\u0442 \u0434\u043e\u043b\u0436\u0435\u043d \u0431\u044b\u0442\u044c \u043d\u0435 \u0432\u044b\u0434\u0430\u043d.';
        const explanation=document.createElement('p');
        explanation.textContent='\u0410\u043d\u043d\u0443\u043b\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 \u043d\u0435 \u0443\u0434\u0430\u043b\u044f\u0435\u0442 \u0438\u0441\u0442\u043e\u0440\u0438\u044e \u0441\u0442\u0430\u0432\u043e\u043a.';
        const reason=document.createElement('textarea');reason.maxLength=500;
        reason.placeholder='\u041f\u0440\u0438\u0447\u0438\u043d\u0430 \u043e\u0442\u043c\u0435\u043d\u044b \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u0430';
        panel.replaceChildren(guildAdminBtnV18('\u041d\u0430\u0437\u0430\u0434',loadGuildAuctionsV18,uiScope),title,balance,explanation,reason);
        panel.append(guildAdminBtnV18('\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044c \u0432\u043e\u0437\u0432\u0440\u0430\u0442',async()=>{
            const why=reason.value.trim();if(!why||/^[=+@-]/.test(why))throw new Error('\u0423\u043a\u0430\u0436\u0438\u0442\u0435 \u043f\u0440\u0438\u0447\u0438\u043d\u0443');
            if(!confirm('\u041e\u0442\u043c\u0435\u043d\u0438\u0442\u044c \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 \u043b\u043e\u0442\u0430 '+id+' \u0438 \u0432\u0435\u0440\u043d\u0443\u0442\u044c '+v.cost+' DKP \u0438\u0433\u0440\u043e\u043a\u0443 '+v.winner+'?'))return;
            const operationId=crypto.randomUUID();
            const result=await guildAuctionApiV18('applyGuildAuctionVoid88',{auctionId:id,operationId,reason:why,
                expectedCost:v.cost,expectedWinner:v.winner,expectedRevision:v.revision,expectedBalance:v.balance},uiScope);
            assertClientScope_(uiScope);
            alert('\u0412\u043e\u0437\u0432\u0440\u0430\u0442 '+result.refund+' DKP. ID: '+result.operationId);
            await loadGuildAuctionsV18();
        },uiScope));
    }catch(e){if(!clientScopeCurrent_(uiScope)||isClientScopeError_(e))return;if(guildAuctionPanelCurrentV18_(panel,generation)){
        panel.replaceChildren(guildAdminBtnV18('\u041d\u0430\u0437\u0430\u0434',loadGuildAuctionsV18,uiScope));
        const msg=document.createElement('p');msg.textContent=e.message||String(e);panel.append(msg);
    }}
}
