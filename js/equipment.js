// ============================================================
// 🛡️ ЭКИПИРОВКА ИГРОКА
// ============================================================

let playerItemsSavePending_ = null, adminItemCreatePending_ = null, equipmentSectionCreatePending_ = null;

function playerItemsSavedDraftCurrent_(saved) {
    if (!saved) return true;
    if (!clientScopeCurrent_(saved.scope)) return false;
    if (JSON.stringify(playerItemSelections) === saved.snapshot) return true;
    const message = document.getElementById('equipmentMessage');
    if (message) { message.innerText = '✅ Отправленная экипировка сохранена. Новые изменения в форме ещё не сохранены.'; message.style.display = 'block'; }
    return false;
}

async function loadPlayerItems(savedDraft) {
    const task = beginClientTask_('loadPlayerItems');
    try {
        const sr = await apiRequest({ action: 'getEquipmentSections' }, task);
        const sres = await sr.json();
        if (!clientScopeCurrent_(task) || !playerItemsSavedDraftCurrent_(savedDraft)) return;
        const ir = await apiRequest({ action: 'getItems' }, task);
        const ires = await ir.json();
        if (!clientScopeCurrent_(task) || !playerItemsSavedDraftCurrent_(savedDraft)) return;
        const r = await apiRequest({ action: 'getPlayerItems', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task) || !playerItemsSavedDraftCurrent_(savedDraft)) return;
        if (sres.success) equipmentSections = sres.sections;
        if (ires.success) allItems = ires.items;
        const f = document.getElementById('equipmentForm');
        const am = document.getElementById('equipmentApprovedMessage');
        const ss = document.getElementById('equipmentStatus');
        const es = document.getElementById('equipmentEmpty');
        if (res.success) {
            myPlayerItems = res.data;
            playerItemSelections = {};
            for (const sec in res.data.selections) {
                const v = res.data.selections[sec];
                if (v === null || v === undefined) continue;
                if (typeof v === 'object' && v.id !== undefined) { const item=v.uuid?allItems.find(x=>x.uuid===v.uuid):allItems.find(x=>x.id===Number(v.id)); if(v.uuid&&!item)throw new Error('Каталог изменился; обновите страницу'); playerItemSelections[sec] = { id: item?item.id:Number(v.id), enh: Number(v.enh) || 0, ...(v.uuid?{uuid:v.uuid}:{}) }; }
                else playerItemSelections[sec] = { id: Number(v), enh: 0 };
            }
            if (res.data.status === 'approved') {
                if (ss) ss.innerHTML = '<span class="status-badge status-approved">Подтверждено</span>'+ (res.data.pendingChanges?' <span class="status-badge status-pending">Новые изменения на проверке</span>':'');
                if (f) f.classList.add('hidden');
                if (am) am.classList.remove('hidden');
                if (es) es.classList.add('hidden');
            } else if (res.data.status === 'pending') {
                if (ss) ss.innerHTML = '<span class="status-badge status-pending">На проверке</span>';
                if (f) f.classList.add('hidden');
                if (am) am.classList.add('hidden');
                if (es) es.classList.remove('hidden');
            } else {
                if (ss) ss.innerHTML = '<span class="status-badge status-rejected">Отклонено</span>';
                if (f) f.classList.remove('hidden');
                if (am) am.classList.add('hidden');
                if (es) es.classList.remove('hidden');
            }
        } else {
            if (ss) ss.innerHTML = '';
            if (f) f.classList.remove('hidden');
            if (am) am.classList.add('hidden');
            if (es) es.classList.remove('hidden');
            myPlayerItems = { selections: {}, status: '' };
            playerItemSelections = {};
        }
        buildEquipmentTabs();
        if (equipmentSections.length > 0 && !currentEquipmentSection) selectEquipmentSection(equipmentSections[0]);
        renderMmorpgInventory();
        return true;
    } catch (e) { if (!clientScopeCurrent_(task) || !playerItemsSavedDraftCurrent_(savedDraft) || isClientScopeError_(e)) return; console.error(e); }
}

function buildEquipmentTabs() {
    const el = document.getElementById('equipmentSectionTabs');
    if (!el) return;
    let html = '';
    for (let i = 0; i < equipmentSections.length; i++) {
        const s = equipmentSections[i];
        html += '<button type="button" class="eq-tab ' + (s === currentEquipmentSection ? 'active' : '') + '" onclick="selectEquipmentSection(\'' + escapeForOnclick(s) + '\')">' + escapeHtml(s) + '</button>';
    }
    el.innerHTML = html;
}

function selectEquipmentSection(s) {
    currentEquipmentSection = s;
    buildEquipmentTabs();
    renderEquipmentItems();
}

function renderEquipmentItems() {
    const l = document.getElementById('equipmentItemsList');
    if (!l) return;
    const its = allItems.filter(function(i) { return i.section === currentEquipmentSection; });
    if (its.length === 0) { l.innerHTML = '<div class="empty-state">Нет предметов</div>'; return; }
    const current = playerItemSelections[currentEquipmentSection];
    let html = '';
    for (let i = 0; i < its.length; i++) {
        const it = its[i];
        const isSelected = current && current.id === it.id;
        const selEnh = isSelected ? current.enh : 0;
        const bc = getIconBorderColor(it.color);
        html += '<div class="item-card ' + (isSelected ? 'selected' : '') + '" onclick="selectItem(' + it.id + ', \'' + escapeForOnclick(currentEquipmentSection) + '\')">';
        html += '<div class="item-header">';
        html += '<div id="itemIconForm_' + it.id + '" class="icon-preview-cabinet" style="border-color:' + bc + ';cursor:default;" onclick="event.stopPropagation();"><span class="icon-placeholder" style="font-size:7px;">...</span></div>';
        html += '<div style="flex:1;">';
        html += '<div class="item-name">' + escapeHtml(it.name);
        if (isSelected) {
            html += '<span class="item-enh-box editable" onclick="event.stopPropagation()"> 🔧 +';
            html += '<input type="number" class="item-enh-input" min="0" max="15" value="' + selEnh + '" onchange="updateItemEnh(\'' + escapeForOnclick(currentEquipmentSection) + '\', ' + it.id + ', this.value)" onclick="event.stopPropagation()">';
            html += '<button class="item-enh-btn" onclick="event.stopPropagation(); stepEnh(\'' + escapeForOnclick(currentEquipmentSection) + '\', ' + it.id + ', -1)">−</button>';
            html += '<button class="item-enh-btn" onclick="event.stopPropagation(); stepEnh(\'' + escapeForOnclick(currentEquipmentSection) + '\', ' + it.id + ', 1)">+</button>';
            html += '</span>';
        } else {
            if (it.enhancement > 0) html += '<span style="color:var(--accent);font-family:var(--font-display);font-size:10px;font-weight:900;margin-left:4px;opacity:0.5;" title="Базовая заточка">🔧 +' + it.enhancement + '</span>';
        }
        html += '</div>';
        html += '<div class="item-badges">';
        if (it.isPrime) html += '<span class="item-badge prime">Прайм</span>';
        if (!isSelected && it.enhancement > 0) html += '<span class="item-badge enhance">+' + it.enhancement + '</span>';
        if (it.isBoss) html += '<span class="item-badge boss">Босс</span>';
        if (it.tier) html += '<span class="item-badge ' + getColorClass(it.color) + '">' + escapeHtml(it.tier) + '</span>';
        html += '<span class="item-badge ' + getColorClass(it.color) + '">' + escapeHtml(it.color) + '</span>';
        html += '</div></div></div></div>';
    }
    l.innerHTML = html;
    for (let i = 0; i < its.length; i++) {
        const it = its[i];
        loadAndDisplayIcon('item', it.id, 'itemIconForm_' + it.id, it.color);
    }
}

function selectItem(id, section) {
    const it = allItems.find(function(x) { return x.id === id; });
    const current = playerItemSelections[section];
    if (current && current.id === id) {
        delete playerItemSelections[section];
    } else {
        playerItemSelections[section] = { id: id, enh: it ? (Number(it.enhancement) || 0) : 0, ...(it && it.uuid?{uuid:it.uuid}:{}) };
    }
    renderEquipmentItems();
}

function updateItemEnh(section, id, val) {
    if (!playerItemSelections[section] || playerItemSelections[section].id !== id) return;
    const n = Math.max(0, Math.min(15, parseInt(val) || 0));
    playerItemSelections[section].enh = n;
    renderEquipmentItems();
}

function stepEnh(section, id, delta) {
    if (!playerItemSelections[section] || playerItemSelections[section].id !== id) return;
    const cur = playerItemSelections[section].enh || 0;
    playerItemSelections[section].enh = Math.max(0, Math.min(15, cur + delta));
    renderEquipmentItems();
}

async function savePlayerItems(e) {
    e.preventDefault();
    if (playerItemsSavePending_ && clientScopeCurrent_(playerItemsSavePending_)) return;
    const task = beginClientTask_('savePlayerItems');
    const b = document.getElementById('saveEquipmentBtn');
    const m = document.getElementById('equipmentMessage');
    if (b) { b.disabled = true; b.innerHTML = '<span class="loader"></span> ...'; }
    const snapshot = JSON.stringify(playerItemSelections);
    const saved = {scope:task, snapshot};
    const pending = playerItemsSavePending_ = captureClientScope_();
    try {
        const r = await apiRequest({ action: 'savePlayerItems', nickname: currentUser, selections: JSON.parse(snapshot) }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (m) {
            if (res.success) {
                m.className = 'message success'; m.innerText = res.message;
                if (playerItemsSavedDraftCurrent_(saved)) setTimeout(async function() {
                    if (!playerItemsSavedDraftCurrent_(saved)) return;
                    const applied = await loadPlayerItems(saved);
                    // The applied server response may normalize IDs or add UUIDs.
                    // Draft equality was checked immediately before that commit.
                    if (applied && clientScopeCurrent_(task)) m.style.display = 'none';
                }, 1000);
            }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (err) { if (!clientScopeCurrent_(task) || isClientScopeError_(err)) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка.'; } }
    finally { if (playerItemsSavePending_ === pending) playerItemsSavePending_ = null; if (!clientScopeCurrent_(task)) return; if (b) { b.disabled = false; b.innerText = 'Отправить на проверку'; } if (m) m.style.display = 'block'; }
}

// ============================================================
// 🎒 MMORPG ИНВЕНТАРЬ
// ============================================================

function renderMmorpgInventory() {
    const inv = document.getElementById('mmorpgInventoryView');
    if (!inv) return;
    const approved = !!myPlayerData && myPlayerData.status === 'approved';
    inv.classList.toggle('hidden', !approved);
    if (!approved) return;
    const ag = document.getElementById('approvedDataGrid');
    if (ag) ag.classList.add('hidden');
    const cn = document.getElementById('characterNameDisplay');
    if (cn) cn.innerText = currentUser;
    const silhouette = document.getElementById('characterSilhouette');
    if (silhouette && myPlayerData.bioSuitIcon) {
        silhouette.innerHTML = '<img src="' + safeImageAttribute(myPlayerData.bioSuitIcon) + '" alt="' + escapeHtml(myPlayerData.bioSuitName || 'Биокостюм') + '">';
        silhouette.classList.add('has-biosuit');
        silhouette.style.borderColor = getIconBorderColor(myPlayerData.bioSuitColor || 'Белый');
    } else if (silhouette) {
        silhouette.innerHTML = '<span id="characterSilhouetteContent">👤</span>';
        silhouette.classList.remove('has-biosuit');
    }
    const pi = document.getElementById('characterProfIcon');
    if (pi) {
        const iconHtml = getProfessionIconHtml(myPlayerData.profession, 'large');
        const tmp = document.createElement('div');
        tmp.innerHTML = iconHtml;
        if (tmp.firstChild) {
            pi.innerHTML = tmp.firstChild.innerHTML;
            pi.className = 'profession-icon-large';
        }
    }
    const pn = document.getElementById('characterProfName');
    if (pn) pn.innerText = myPlayerData.profession || '—';
    const statsMini = document.getElementById('characterStatsMini');
    if (statsMini) {
        statsMini.innerHTML = '<div class="stat-mini"><span class="stat-mini-label">БМ</span><span class="stat-mini-value">' + Number(myPlayerData.bm).toLocaleString('ru-RU') + '</span></div><div class="stat-mini"><span class="stat-mini-label">Ур.</span><span class="stat-mini-value">' + escapeHtml(String(myPlayerData.level)) + '</span></div><div class="stat-mini"><span class="stat-mini-label">Ат.</span><span class="stat-mini-value">' + escapeHtml(String(myPlayerData.attack)) + '</span></div><div class="stat-mini"><span class="stat-mini-label">Защ.</span><span class="stat-mini-value">' + escapeHtml(String(myPlayerData.defense)) + '</span></div><div class="stat-mini"><span class="stat-mini-label">Мет.</span><span class="stat-mini-value">' + escapeHtml(String(myPlayerData.accuracy)) + '</span></div><div class="stat-mini"><span class="stat-mini-label">Укл.</span><span class="stat-mini-value">' + escapeHtml(String(myPlayerData.evasion)) + '</span></div>';
    }
    const sg = document.getElementById('equipmentSlotsGrid');
    const sel = playerItemSelections || {};
    if (sg) {
        let html = '';
        const renderedIcons = [];
        for (let i = 0; i < equipmentSections.length; i++) {
            const sec = equipmentSections[i];
            const info = getSelectionInfo(sel, sec, true);
            const it = info ? allItems.find(function(x) { return x.id === info.id; }) : null;
            const enh = info ? info.enh : 0;
            const bc = it ? getIconBorderColor(it.color) : 'var(--border)';
            const label = escapeHtml(sec);
            const accessibleName = escapeHtml('Изменить экипировку: ' + sec + ' — ' + (it ? it.name : 'Пусто'));
            const openAction = 'onclick="showEquipmentEditForm()" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();showEquipmentEditForm();}"';
            if (it) {
                // ID зависит и от номера слота: один предмет может встречаться в нескольких секциях.
                const iconId = 'slotIcon_' + i + '_' + it.id;
                renderedIcons.push({id:it.id, containerId:iconId, color:it.color});
                html += '<div class="equipment-slot equipped" style="border-color:' + bc + ';" role="button" tabindex="0" title="' + accessibleName + '" aria-label="' + accessibleName + '" ' + openAction + '>';
                html += '<div class="slot-label">' + label + '</div>';
                html += '<div class="slot-icon" id="' + iconId + '" style="border-color:' + bc + ';"><span class="icon-placeholder" style="font-size:10px;">...</span></div>';
                html += '<div class="slot-item-name">' + escapeHtml(it.name || 'Предмет') + '</div>';
                html += '<div class="slot-badges">';
                if (it.isPrime) html += '<span class="slot-badge" style="background:var(--warning-soft);color:var(--gold);border:1px solid var(--gold);">П</span>';
                if (enh > 0) html += '<span class="slot-badge" style="background:var(--accent-soft);color:var(--accent);border:1px solid var(--accent);">+' + enh + '</span>';
                if (it.isBoss) html += '<span class="slot-badge" style="background:var(--danger-soft);color:var(--danger);border:1px solid var(--danger);">Б</span>';
                if (it.tier) html += '<span class="slot-badge item-badge ' + getColorClass(it.color) + '">' + escapeHtml(it.tier) + '</span>';
                html += '</div></div>';
            } else {
                html += '<div class="equipment-slot empty" role="button" tabindex="0" title="' + accessibleName + '" aria-label="' + accessibleName + '" ' + openAction + '>';
                html += '<div class="slot-label">' + label + '</div><div class="slot-icon">＋</div><div class="slot-item-name">Пусто</div></div>';
            }
        }
        sg.innerHTML = html;
        for (const iconInfo of renderedIcons) {
            loadAndDisplayIcon('item', iconInfo.id, iconInfo.containerId, iconInfo.color);
        }
    }
}

// ============================================================
// 🛡️ ЭКИПИРОВКА АДМИН
// ============================================================

function populateNewItemSections_() {
    const select = document.getElementById('newItemSection');
    if (!select) return;
    const selected = select.value;
    select.innerHTML = equipmentSections.map(section => '<option value="' + escapeHtml(section) + '">' + escapeHtml(section) + '</option>').join('');
    if (equipmentSections.includes(selected)) select.value = selected;
}

async function loadAdminItems() {
    const task = beginClientTask_('loadAdminItems');
    try {
        if (equipmentSections.length === 0) await loadEquipmentSectionsDynamic();
        if (!clientScopeCurrent_(task)) return;
        const ir = await apiRequest({ action: 'getItems' }, task);
        const ires = await ir.json();
        if (!clientScopeCurrent_(task)) return;
        if (ires.success) allItems = ires.items;
        populateNewItemSections_();
        const tabs = document.getElementById('adminItemSectionTabs');
        if (tabs) { let html = ''; for (let i = 0; i < equipmentSections.length; i++) { const s = equipmentSections[i]; html += '<button type="button" class="eq-tab ' + (s === currentAdminItemSection ? 'active' : '') + '" onclick="selectAdminItemSection(\'' + escapeForOnclick(s) + '\')">' + escapeHtml(s) + '</button>'; } tabs.innerHTML = html; }
        if (!currentAdminItemSection && equipmentSections.length > 0) currentAdminItemSection = equipmentSections[0];
        renderAdminItems();
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

function selectAdminItemSection(s) {
    currentAdminItemSection = s;
    const tabs = document.querySelectorAll('#adminItemSectionTabs .eq-tab');
    for (let i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', tabs[i].innerText === s);
    renderAdminItems();
}

function renderAdminItems() {
    const l = document.getElementById('adminItemsList');
    if (!l) return;
    const its = allItems.filter(function(i) { return i.section === currentAdminItemSection; });
    if (its.length === 0) { l.innerHTML = '<div class="empty-state">Нет</div>'; return; }
    let html = '';
    for (let i = 0; i < its.length; i++) {
        const it = its[i];
        const bc = getIconBorderColor(it.color);
        html += '<div class="admin-item-card"><div style="display:flex;align-items:center;gap:6px;flex:1;"><div id="itemIcon_' + it.id + '" class="icon-preview-small" style="border:2px solid ' + bc + ';" onclick="openIconModal(\'item\',\'' + escapeForOnclick(String(it.uuid || it.id)) + '\',\'' + escapeForOnclick(it.name) + '\')"><span class="icon-placeholder">...</span></div><div class="admin-item-info"><div class="admin-item-name">' + escapeHtml(it.name) + '</div><div class="admin-item-meta">';
        if (it.isPrime) html += '<span class="item-badge prime">Прайм</span>';
        if (it.enhancement > 0) html += '<span class="item-badge enhance">+' + it.enhancement + '</span>';
        if (it.isBoss) html += '<span class="item-badge boss">Босс</span>';
        if (it.tier) html += '<span class="item-badge ' + getColorClass(it.color) + '">' + escapeHtml(it.tier) + '</span>';
        html += '<span class="item-badge ' + getColorClass(it.color) + '">' + escapeHtml(it.color) + '</span>';
        html += '</div></div></div><div class="action-buttons"><button class="btn-edit" onclick="openIconModal(\'item\',\'' + escapeForOnclick(String(it.uuid || it.id)) + '\',\'' + escapeForOnclick(it.name) + '\')" style="width:auto;margin-top:0;">🖼</button>';
        if (it.isAdminCreated) html += '<button class="btn-remove" onclick="removeItem(' + it.id + ')">✕</button>';
        html += '</div></div>';
    }
    l.innerHTML = html;
    for (let i = 0; i < its.length; i++) loadItemIcon(its[i].id);
}

async function loadItemIcon(id) {
    const task = beginClientTask_('item-icon:' + id + '');
    const target = document.getElementById('itemIcon_' + id);
    if (!target) return;
    try {
        const r = await apiRequest({ action: 'getItemIcon', itemId: Number(id), itemUuid: allItems.find(x=>x.id===Number(id))?.uuid }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const c = document.getElementById('itemIcon_' + id);
        if (c !== target || target.isConnected === false) return;
        
        if (!c) {
            console.warn('Контейнер предмета не найден:', 'itemIcon_' + id);
            return;
        }
        
        if (res.success && res.iconData) {
            const it = allItems.find(function(x) { return x.id === id; });
            const bc = it ? getIconBorderColor(it.color) : 'var(--border)';
            c.innerHTML = '<img src="' + safeImageAttribute(res.iconData) + '" style="width:100%;height:100%;object-fit:cover;border-radius:3px;">';
            c.style.border = '2px solid ' + bc;
        } else {
            c.innerHTML = '<span class="icon-placeholder">Нет</span>';
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return;
        console.error('Ошибка загрузки иконки предмета:', id, e);
    }
}

function adminItemDraft_() {
    return {
        name: document.getElementById('newItemName').value,
        section: document.getElementById('newItemSection').value,
        isPrime: document.getElementById('newItemPrime').checked,
        enhancement: document.getElementById('newItemEnhancement').value,
        isBoss: document.getElementById('newItemBoss').checked,
        tier: document.getElementById('newItemTier').value,
        color: document.getElementById('newItemColor').value
    };
}

function adminItemCreateJournalKey_(user) {
    return 'rf_item_create_v18:' + String(user).trim().toLowerCase();
}
function adminItemCreateUuid_() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
    const bytes = globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function'
        ? globalThis.crypto.getRandomValues(new Uint8Array(16)) : null;
    if (bytes) {
        bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
        return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const v = Math.floor(Math.random() * 16); return (c === 'x' ? v : (v & 3 | 8)).toString(16);
    });
}
function adminItemCreateJournal_(key) {
    const raw = localStorage.getItem(key); if (!raw) return [];
    try {
        const entries = JSON.parse(raw);
        if (Array.isArray(entries) && entries.length <= 30 && entries.every(entry => entry &&
            typeof entry.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entry.id) &&
            typeof entry.canonical === 'string' && entry.canonical.length <= 2000)) return entries;
    } catch (_) {}
    throw new Error('Повреждён журнал создания предметов. Сверьте каталог перед повтором.');
}
function adminItemCreateCanonical_(draft) {
    return JSON.stringify(['addItem', draft.name, draft.section, !!draft.isPrime,
        parseInt(draft.enhancement, 10) || 0, !!draft.isBoss, draft.tier || '', draft.color || 'Белый']);
}
async function addItem(e) {
    e.preventDefault();
    if (adminItemCreatePending_ && clientScopeCurrent_(adminItemCreatePending_)) return;
    const task = beginClientTask_('addItem');
    const m = document.getElementById('adminItemsMessage');
    const draft = adminItemDraft_(), snapshot = JSON.stringify(draft);
    const payload = {...draft, action:'addItem', enhancement:parseInt(draft.enhancement, 10) || 0};
    const canonical = adminItemCreateCanonical_(draft);
    const pending = adminItemCreatePending_ = captureClientScope_();
    let unchanged = false, afterSave;
    try {
        const user = String(currentUser || '').trim();
        if (!user) throw new Error('Требуется войти в аккаунт');
        const journalKey = adminItemCreateJournalKey_(user);
        const entries = adminItemCreateJournal_(journalKey);
        let entry = entries.find(item => item.canonical === canonical);
        if (!entry) {
            if (entries.length && !confirm('Есть неподтверждённое создание предмета. Сверьте каталог перед созданием другого предмета. Продолжить?')) return;
            if (entries.length >= 30) throw new Error('Слишком много неподтверждённых предметов: требуется сверка каталога');
            entry = {id:adminItemCreateUuid_(), canonical};
            entries.push(entry);
            localStorage.setItem(journalKey, JSON.stringify(entries));
        }
        const r = await apiRequest({...payload, requestId:entry.id}, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            if (res.requestId !== entry.id || res.itemUuid !== entry.id) throw new Error('Сервер подтвердил другой ID предмета; проверьте каталог');
            const rest = adminItemCreateJournal_(journalKey).filter(item => item.id !== entry.id);
            if (rest.length) localStorage.setItem(journalKey, JSON.stringify(rest));
            else localStorage.removeItem(journalKey);
            unchanged = JSON.stringify(adminItemDraft_()) === snapshot;
            if (m) { m.className = 'message success'; m.innerText = (res.message || 'Добавлен') + (unchanged ? '' : ' Новые изменения в форме ещё не сохранены.'); m.style.display = 'block'; }
            if (unchanged) document.getElementById('newItemName').value = '';
            afterSave = JSON.stringify(adminItemDraft_());
            setTimeout(function() {
                if (!clientScopeCurrent_(task)) return;
                loadAdminItems();
                if (unchanged && JSON.stringify(adminItemDraft_()) === afterSave && m) m.style.display = 'none';
            }, 800);
        } else if (m) {
            m.className = 'message error'; m.innerText = res.message || 'Ошибка сервера'; m.style.display = 'block';
        }
    } catch (err) {
        if (!clientScopeCurrent_(task) || isClientScopeError_(err)) return;
        if (m) { m.className = 'message error'; m.innerText = (err.message || 'Ошибка') + '; при неизвестном результате повторите исходное намерение с тем же ID.'; m.style.display = 'block'; }
    } finally { if (adminItemCreatePending_ === pending) adminItemCreatePending_ = null; }
}

async function removeItem(id) {
    const task = beginClientTask_('removeItem');
    if (!confirm('Удалить?')) return;
    try {
        const r = await apiRequest({ action: 'removeItem', itemId: id }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ ' + res.message); loadAdminItems(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); }
}

async function loadPendingEquipment() {
    const task = beginClientTask_('loadPendingEquipment');
    try {
        const ir = await apiRequest({ action: 'getItems' }, task);
        const ires = await ir.json();
        if (!clientScopeCurrent_(task)) return;
        if (ires.success) allItems = ires.items;
        const r = await apiRequest({ action: 'getPendingItems' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const l = document.getElementById('pendingEquipmentList');
        if (!l) return;
        if (res.success && res.players.length > 0) {
            let html = '';
            for (let i = 0; i < res.players.length; i++) {
                const p = res.players[i];
                html += '<div class="player-card"><div class="player-card-header"><div class="player-nick">' + escapeHtml(p.nickname) + '</div><div class="action-buttons"><button class="btn-approve" onclick="approveEquipment(\'' + escapeForOnclick(p.nickname) + '\')">✓</button><button class="btn-reject" onclick="rejectEquipment(\'' + escapeForOnclick(p.nickname) + '\')">✕</button></div></div><div class="approved-equipment">';
                let sh = '';
                for (const sec in p.selections) {
                    const entry = p.selections[sec];
                    if (!entry) continue;
                    const itemId = (typeof entry === 'object') ? entry.id : entry;
                    const enh = (typeof entry === 'object' && entry.enh !== undefined) ? Number(entry.enh) : 0;
                    const it = allItems.find(function(x) { return entry.uuid?x.uuid===entry.uuid:x.id===itemId; });
                    if (!it) continue;
                    sh += '<div class="approved-eq-item"><div class="approved-eq-section">' + escapeHtml(sec) + ':</div><div class="approved-eq-name">' + escapeHtml(it.name);
                    if (enh > 0) sh += ' 🔧 +' + enh;
                    sh += '</div></div>';
                }
                if (sh === '') sh = '<div style="color:var(--text-dim);">Пусто</div>';
                html += sh + '</div></div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Нет</div>';
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function approveEquipment(n) {
    const task = beginClientTask_('approveEquipment');
    try {
        const r = await apiRequest({ action: 'approveItems', nickname: n }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ ' + res.message); loadPendingEquipment(); }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return;}
}

async function rejectEquipment(n) {
    const task = beginClientTask_('rejectEquipment');
    try {
        const r = await apiRequest({ action: 'rejectItems', nickname: n }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ ' + res.message); loadPendingEquipment(); }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return;}
}

// ============================================================
// 📁 РАЗДЕЛЫ ЭКИПИРОВКИ
// ============================================================

async function loadEquipmentSectionsDynamic() {
    const task = beginClientTask_('loadEquipmentSectionsDynamic');
    try {
        const r = await apiRequest({ action: 'getEquipmentSectionsList' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success && res.sections && res.sections.length > 0) equipmentSections = res.sections;
        else equipmentSections = ['Оружие','Шея','Грудь','Штаны','Колени','Венец','Серьга','Ожерелье','Браслет','Кольцо','Привод','Звездочет','Руки','Биокостюм','Ровер','Материал'];
        populateNewItemSections_();
        const sl = document.getElementById('sectionsList');
        if (sl) { let html = ''; for (let i = 0; i < equipmentSections.length; i++) { html += '<div style="background:var(--bg-panel);padding:3px 6px;border-radius:var(--radius-sm);border:1px solid var(--border);font-size:10px;display:flex;align-items:center;gap:4px;">' + escapeHtml(equipmentSections[i]) + '<button onclick="deleteEquipmentSection(\'' + escapeForOnclick(equipmentSections[i]) + '\')" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:12px;line-height:1;">&times;</button></div>'; } sl.innerHTML = html; }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error('Ошибка:', e); }
}

async function loadAuctionSectionsDynamic() {
    const task = beginClientTask_('loadAuctionSectionsDynamic');
    try {
        const r = await apiRequest({ action: 'getEquipmentSectionsList' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const sel = document.getElementById('auctionItemSection');
        if (sel && res.success && res.sections && res.sections.length > 0) {
            const currentValue = sel.value;
            let html = '<option value="">— Выберите раздел —</option>';
            for (let i = 0; i < res.sections.length; i++) html += '<option value="' + escapeHtml(res.sections[i]) + '"' + (res.sections[i] === currentValue ? ' selected' : '') + '>' + escapeHtml(res.sections[i]) + '</option>';
            sel.innerHTML = html;
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error('Ошибка:', e); }
}

async function addEquipmentSection() {
    if (equipmentSectionCreatePending_ && clientScopeCurrent_(equipmentSectionCreatePending_)) return;
    const task = beginClientTask_('addEquipmentSection');
    const input = document.getElementById('newSectionName');
    const name = String(input.value || '').trim();
    if (!name) { alert('Введите название'); return; }
    const pending = equipmentSectionCreatePending_ = captureClientScope_();
    try {
        const r = await apiRequest({ action: 'addEquipmentSection', name: name }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            const unchanged = String(input.value || '').trim() === name;
            if (unchanged) input.value = '';
            alert('✅ ' + res.message + (unchanged ? '' : ' Новые изменения в форме ещё не сохранены.'));
            loadEquipmentSectionsDynamic(); loadAuctionSectionsDynamic();
        } else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка: ' + e.message); }
    finally { if (equipmentSectionCreatePending_ === pending) equipmentSectionCreatePending_ = null; }
}

async function deleteEquipmentSection(name) {
    const task = beginClientTask_('deleteEquipmentSection');
    if (!confirm('Удалить раздел "' + name + '"?')) return;
    try {
        const r = await apiRequest({ action: 'deleteEquipmentSection', name: name }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ ' + res.message); loadEquipmentSectionsDynamic(); loadAuctionSectionsDynamic(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка: ' + e.message); }
}

// TEST86: allow revising an approved set without replacing it until guild approval.
function showEquipmentEditForm86(){
    const form=document.getElementById('equipmentForm'),approved=document.getElementById('equipmentApprovedMessage');
    if(form)form.classList.remove('hidden');
    if(approved)approved.classList.add('hidden');
}
