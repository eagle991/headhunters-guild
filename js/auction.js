// ============================================================
// 🔨 АУКЦИОНЫ (v18): создание, ставки, таймеры, история
// ============================================================

let auctionCountdownInterval = null;

// ---------- Переключение полей по типу лота ----------

function toggleAuctionTypeFields() {
    const type = document.getElementById('auctionType').value;
    const eq = document.getElementById('equipmentFields');
    const cr = document.getElementById('craftFields');
    const sk = document.getElementById('skillFields');
    if (eq) eq.style.display = (type === 'equipment') ? 'block' : 'none';
    if (cr) cr.style.display = (type === 'craft') ? 'block' : 'none';
    if (sk) sk.style.display = (type === 'skill') ? 'block' : 'none';
    if (type === 'equipment') loadAuctionSectionsDynamic();
    if (type === 'craft') loadCraftItemsList();
    if (type === 'skill') loadSkillsForAuction();
}

async function loadAuctionSectionsDynamic() {
    if (!allItems.length) {
        const res = await api({ action: 'getItems' });
        if (res.success) allItems = res.items || [];
    }
    const container = document.getElementById('equipmentFields');
    if (!container) return;
    const sections = [];
    const seen = {};
    for (const it of allItems) if (it.section && !seen[it.section]) { seen[it.section] = true; sections.push(it.section); }

    let html = '<label>Категория</label><select id="aucSection" onchange="fillAuctionItems()"><option value="">— раздел —</option>';
    for (const s of sections) html += '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>';
    html += '</select><div id="aucItemWrap" class="form-group"></div>';
    container.innerHTML = html;
}

function fillAuctionItems() {
    const sec = document.getElementById('aucSection').value;
    const wrap = document.getElementById('aucItemWrap');
    if (!wrap) return;
    if (!sec) { wrap.innerHTML = ''; return; }
    let html = '<label>Предмет</label><select id="aucItem"><option value="">— предмет —</option>';
    for (const it of allItems) {
        if (it.section !== sec) continue;
        html += '<option value="' + it.id + '">' + getColorEmoji(it.color) + ' ' + escapeHtml(it.name) +
            (it.tier ? ' (' + escapeHtml(it.tier) + ')' : '') + '</option>';
    }
    html += '</select>';
    wrap.innerHTML = html;
}

async function loadCraftItemsList() {
    if (!allItems.length) {
        const res = await api({ action: 'getItems' });
        if (res.success) allItems = res.items || [];
    }
    const list = document.getElementById('craftItemsList');
    if (!list) return;
    const grouped = {};
    for (const item of allItems) {
        if (!grouped[item.section]) grouped[item.section] = [];
        grouped[item.section].push(item);
    }
    let html = '';
    for (const sec of Object.keys(grouped).sort()) {
        html += '<div style="font-weight:700;color:var(--accent);font-size:10px;margin:6px 0 3px 0;font-family:var(--font-display);text-transform:uppercase;">' + escapeHtml(sec) + '</div>';
        for (const item of grouped[sec]) {
            html += '<div class="checkbox-group"><input type="checkbox" id="craft_' + item.id + '" value="' + item.id + '">' +
                '<label for="craft_' + item.id + '">' + getColorEmoji(item.color) + ' ' + escapeHtml(item.name) +
                ' (' + escapeHtml(item.tier || 'т0') + ')</label></div>';
        }
    }
    list.innerHTML = html || '<div class="empty-state">Справочник пуст</div>';
}

async function loadSkillsForAuction() {
    if (!allSkills.length) {
        const res = await api({ action: 'getSkills' });
        if (res.success) allSkills = res.skills || [];
    }
    const list = document.getElementById('skillItemsList');
    if (!list) return;
    let html = '';
    for (const s of allSkills) {
        html += '<div class="checkbox-group"><input type="checkbox" id="skill_' + s.id + '" value="' + s.id + '">' +
            '<label for="skill_' + s.id + '">' + getColorEmoji(s.color) + ' ' + escapeHtml(s.name) + '</label></div>';
    }
    list.innerHTML = html || '<div class="empty-state">Справочник пуст</div>';
}

// ---------- Создание аукциона ----------

async function handleCreateAuction(e) {
    e.preventDefault();
    const type = document.getElementById('auctionType').value;
    let itemName = '', section = '', tier = '', color = 'Белый', enh = 0;

    if (type === 'equipment') {
        const itemId = Number(document.getElementById('aucItem').value);
        const item = allItems.find(function(x) { return Number(x.id) === itemId; });
        if (!item) { showToast('Выберите предмет', 'error'); return; }
        itemName = item.name; section = item.section; tier = item.tier || ''; color = item.color || 'Белый';
        enh = Number(document.getElementById('aucEnh') ? document.getElementById('aucEnh').value : 0) || 0;
    } else if (type === 'craft') {
        const checked = document.querySelectorAll('#craftItemsList input[type=checkbox]:checked');
        if (!checked.length) { showToast('Выберите хотя бы один ресурс', 'error'); return; }
        const names = [];
        for (const cb of checked) {
            const it = allItems.find(function(x) { return Number(x.id) === Number(cb.value); });
            if (it) names.push(it.name);
        }
        itemName = names.join(', ');
        section = 'Крафт';
    } else if (type === 'skill') {
        const checked = document.querySelectorAll('#skillItemsList input[type=checkbox]:checked');
        if (!checked.length) { showToast('Выберите хотя бы один навык', 'error'); return; }
        const names = [];
        for (const cb of checked) {
            const s = allSkills.find(function(x) { return Number(x.id) === Number(cb.value); });
            if (s) names.push(s.name);
        }
        itemName = 'Навыки: ' + names.join(', ');
        section = 'Навыки';
    }

    const res = await api({
        action: 'createAuction',
        itemName: itemName, section: section, tier: tier, color: color, enh: enh,
        type: type,
        startPrice: Number(document.getElementById('auctionStartPrice').value) || 0,
        durationMinutes: Number(document.getElementById('auctionDuration').value) || 60
    });
    if (res.success) { showToast(res.message, 'success'); loadActiveAuctions(); }
    else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Загрузка и отображение ----------

async function loadActiveAuctions() {
    const l = document.getElementById('activeAuctionsList');
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getAuctions' });
    if (!res.success) { l.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }

    const now = Date.now();
    const active = (res.auctions || []).filter(function(a) { return a.status === 'active'; });
    currentAuctionItems = active;

    if (auctionCountdownInterval) clearInterval(auctionCountdownInterval);

    if (!active.length) {
        l.innerHTML = '<div class="empty-state">Активных аукционов нет</div>';
        if (auctionCountdownInterval) clearInterval(auctionCountdownInterval);
        return;
    }

    // Активные — первыми (по времени окончания)
    active.sort(function(a, b) { return new Date(a.endTime) - new Date(b.endTime); });
    renderAuctionList(l, active, now);

    // Таймер раз в секунду обновляет оставшееся время без запросов к серверу
    auctionCountdownInterval = setInterval(function() {
        const nowTick = Date.now();
        const els = document.querySelectorAll('[data-auction-end]');
        for (const el of els) {
            const end = Number(el.getAttribute('data-auction-end'));
            el.innerText = formatLeftTime(end - nowTick);
        }
    }, 1000);
}

function formatLeftTime(ms) {
    if (ms <= 0) return 'завершается...';
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return h + 'ч ' + m + 'м';
    if (m > 0) return m + 'м ' + sec + 'с';
    return sec + 'с';
}

function renderAuctionList(l, list, now) {
    let html = '';
    for (const a of list) {
        const myBid = a.currentBidder === currentUser;
        const canBid = !isGuest() && !myBid;
        const msLeft = new Date(a.endTime).getTime() - now;

        html += '<div class="auction-card ' + (myBid ? 'my-auction' : '') + '">';
        html += '<div class="auction-header">';
        html += '<div class="auction-item-name">' + getColorEmoji(a.color) + ' ' + escapeHtml(a.itemName);
        if (Number(a.enh) > 0) html += ' <span class="enh-badge">+' + a.enh + '</span>';
        html += '</div>';
        html += '<div class="auction-timer" data-auction-end="' + new Date(a.endTime).getTime() + '">⏳ ' + formatLeftTime(msLeft) + '</div>';
        html += '</div>';
        html += '<div class="auction-meta">' + escapeHtml(a.section || '') +
            (a.tier ? ' · ' + escapeHtml(a.tier) : '') + ' · старт: ' + fmtNum(a.startPrice) + '</div>';
        html += '<div class="auction-bid-row">';
        html += '<div><span class="auction-current-bid">' + fmtNum(a.currentBid) + ' DKP</span>';
        html += '<span class="auction-bidder">' + (a.currentBidder ? '👤 ' + escapeHtml(a.currentBidder) : 'без ставок') + '</span></div>';
        html += '</div>';

        if (canBid) {
            const minBid = Number(a.currentBid) + 1;
            html += '<div class="auction-bid-form">';
            html += '<input type="number" id="bidInput_' + a.id + '" min="' + minBid + '" value="' + minBid + '" class="bid-input">';
            html += '<button class="btn btn-primary btn-sm" onclick="placeBid(\'' + escapeForOnclick(a.id) + '\')">🔨 Ставка</button>';
            html += '</div>';
            html += '<div class="auction-free-info">Свободно: <span id="freeDkp_' + a.id + '">…</span></div>';
        } else if (myBid) {
            html += '<div class="info-hint success">✓ Ваша ставка — вы лидируете</div>';
        } else {
            html += '<div class="info-hint">👁 Ставки доступны только зарегистрированным игрокам</div>';
        }

        if (isModerator()) {
            html += '<div class="action-buttons" style="margin-top:6px;">';
            html += '<button class="btn-edit" onclick="endAuctionConfirm(\'' + escapeForOnclick(a.id) + '\')">⏹ Завершить</button>';
            html += '<button class="btn-remove" onclick="deleteAuctionConfirm(\'' + escapeForOnclick(a.id) + '\')">🗑</button>';
            html += '</div>';
        }
        html += '</div>';
    }
    l.innerHTML = html;

    // Подгрузим свободные DKP для каждого лота одним запросом данных
    if (myDkpData) {
        for (const a of list) {
            const el = document.getElementById('freeDkp_' + a.id);
            if (el) {
                let frozen = 0;
                for (const other of currentAuctionItems) {
                    if (other.status === 'active' && other.currentBidder === currentUser && other.id !== a.id)
                        frozen += Number(other.currentBid) || 0;
                }
                el.innerText = fmtNum(myDkpData.balance - frozen) + ' DKP';
            }
        }
    }
}

// ---------- Ставки ----------

let bidCooldownUntil = 0;

async function placeBid(auctionId) {
    if (Date.now() < bidCooldownUntil) {
        showToast('Подождите пару секунд перед следующей ставкой', 'error');
        return;
    }
    const input = document.getElementById('bidInput_' + auctionId);
    if (!input) return;
    const amount = Number(input.value);

    const res = await api({ action: 'placeBid', auctionId: auctionId, amount: amount });
    if (res.success) {
        bidCooldownUntil = Date.now() + 5000;
        playNotificationSound('auction');
        showToast(res.message, 'success');
        loadActiveAuctions();
        loadMyDkp();
    } else {
        showToast(res.message || 'Ошибка', 'error');
        // подскажем актуальный минимум
        if (/Минимальная ставка/.test(res.message || '')) input.focus();
    }
}

function endAuctionConfirm(auctionId) {
    openConfirmModal('Завершить аукцион досрочно? Победитель заплатит DKP и получит предмет.', async function() {
        const res = await api({ action: 'endAuction', auctionId: auctionId });
        if (res.success) { showToast(res.message, 'success'); loadActiveAuctions(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

function deleteAuctionConfirm(auctionId) {
    openConfirmModal('Удалить аукцион? Ставки вернутся к ставившим (заморозка снимется).', async function() {
        const res = await api({ action: 'deleteAuction', auctionId: auctionId });
        if (res.success) { showToast(res.message, 'success'); loadActiveAuctions(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

// ---------- История ----------

async function loadAuctionHistory() {
    const l = document.getElementById('auctionHistoryList');
    if (!l) return;
    const res = await api({ action: 'getRecentWinners' });
    if (!res.success) { l.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }
    const w = res.winners || [];
    if (!w.length) { l.innerHTML = '<div class="empty-state">Победителей пока нет</div>'; return; }
    let html = '';
    for (const x of w) {
        html += '<div class="history-item">' +
            '<div><span>' + getColorEmoji(x.color) + ' ' + escapeHtml(x.itemName) + '</span>' +
            '<div class="history-meta">👤 <span onclick="viewPlayerCabinet(\'' + escapeForOnclick(x.winner) + '\')" style="cursor:pointer;">' +
            escapeHtml(x.winner) + '</span> · 📅 ' + escapeHtml(fmtDate(x.endTime)) + '</div></div>' +
            '<span class="auction-current-bid">' + fmtNum(x.amount) + '</span></div>';
    }
    l.innerHTML = html;
}
