// ============================================================
// 🛡️ ЭКИПИРОВКА ИГРОКА (v18)
// ============================================================

async function loadPlayerItems() {
    // Справочники — параллельно
    const refs = await apiAll([
        { action: 'getEquipmentSections', _key: 'sec' },
        { action: 'getItems', _key: 'items' }
    ]);
    if (refs.sec.success) equipmentSections = refs.sec.sections || [];
    if (refs.items.success) allItems = refs.items.items || [];

    const res = await api({ action: 'getPlayerItems' });
    const f = document.getElementById('equipmentForm');
    const am = document.getElementById('equipmentApprovedMessage');
    const ss = document.getElementById('equipmentStatus');
    const es = document.getElementById('equipmentEmpty');
    const inv = document.getElementById('mmorpgInventoryView');
    if (!res.success) return;

    myPlayerItems = res.data;
    playerItemSelections = {};
    for (const sec in (res.data.selections || {})) {
        const v = res.data.selections[sec];
        if (v === null || v === undefined) continue;
        if (typeof v === 'object' && v.id !== undefined) playerItemSelections[sec] = { id: Number(v.id), enh: Number(v.enh) || 0 };
        else playerItemSelections[sec] = { id: Number(v), enh: 0 };
    }

    if (res.data.status === 'approved') {
        if (ss) ss.innerHTML = '<span class="status-badge status-approved">Подтверждено</span>';
        if (f) f.classList.add('hidden');
        if (am) { am.classList.remove('hidden'); am.innerHTML = '<button class="btn" onclick="reopenEquipmentForm()">✎ Изменить экипировку</button>'; }
        if (es) es.classList.add('hidden');
        if (inv) { inv.classList.remove('hidden'); renderMmorpgInventory(); }
    } else if (res.data.status === 'pending') {
        if (ss) ss.innerHTML = '<span class="status-badge status-pending">На проверке</span>';
        if (f) f.classList.add('hidden');
        if (am) am.classList.add('hidden');
        if (es) { es.classList.remove('hidden'); es.innerHTML = '<div class="info-hint">⏳ Заявка на проверке у модератора</div>'; }
        if (inv) inv.classList.add('hidden');
    } else {
        if (ss) ss.innerHTML = res.data.status === 'rejected' ? '<span class="status-badge status-rejected">Отклонено</span>' : '';
        if (f) f.classList.remove('hidden');
        if (am) am.classList.add('hidden');
        if (es) { es.classList.remove('hidden'); es.innerHTML = '<div class="info-hint">Выберите раздел и заполните слоты</div>'; }
        if (inv) inv.classList.add('hidden');
    }

    buildEquipmentTabs();
    if (equipmentSections.length) switchEquipmentSection(equipmentSections[0]);
}

function reopenEquipmentForm() {
    const f = document.getElementById('equipmentForm');
    const am = document.getElementById('equipmentApprovedMessage');
    if (f) f.classList.remove('hidden');
    if (am) am.classList.add('hidden');
}

function buildEquipmentTabs() {
    const nav = document.getElementById('equipmentSectionsNav');
    if (!nav) return;
    let html = '';
    for (const s of equipmentSections) {
        html += '<button class="chip' + (s === currentEquipmentSection ? ' active' : '') +
            '" onclick="switchEquipmentSection(\'' + escapeForOnclick(s) + '\', event)">' + escapeHtml(s) + '</button>';
    }
    nav.innerHTML = html;
}

function switchEquipmentSection(section, e) {
    currentEquipmentSection = section;
    if (e && e.target) {
        document.querySelectorAll('#equipmentSectionsNav .chip').forEach(function(c) { c.classList.remove('active'); });
        e.target.classList.add('active');
    }
    renderEquipmentSectionForm();
}

function renderEquipmentSectionForm() {
    const f = document.getElementById('equipmentForm');
    if (!f || !currentEquipmentSection) return;
    const items = allItems.filter(function(x) { return x.section === currentEquipmentSection; });
    if (!items.length) { f.innerHTML = '<div class="empty-state">В этом разделе нет предметов</div>'; return; }

    const sel = playerItemSelections[currentEquipmentSection];
    let html = '<div class="equipment-picker">';
    for (const it of items) {
        const isSel = sel && Number(sel.id) === Number(it.id);
        html += '<div class="equipment-option' + (isSel ? ' selected' : '') + '" style="border-color:' + getIconBorderColor(it.color) + ';"' +
            ' onclick="pickEquipmentItem(' + it.id + ')">';
        html += '<div class="equipment-option-head">' + getColorEmoji(it.color) + ' <b>' + escapeHtml(it.name) + '</b>' +
            (it.tier ? ' <small>(' + escapeHtml(it.tier) + ')</small>' : '') + '</div>';
        if (isSel) {
            html += '<div class="equipment-option-enh">Заточка: <input type="number" min="0" max="20" value="' + Number(sel.enh) +
                '" onclick="event.stopPropagation();" oninput="setEquipmentEnh(' + it.id + ', this.value)"></div>';
        }
        html += '</div>';
    }
    html += '</div><div class="form-actions">' +
        '<button type="button" class="btn btn-primary" onclick="submitPlayerItems(true)">📤 Отправить на проверку</button>' +
        '<button type="button" class="btn" onclick="submitPlayerItems(false)">💾 Черновик</button></div>';
    f.innerHTML = html;
}

function pickEquipmentItem(itemId) {
    const item = allItems.find(function(x) { return Number(x.id) === itemId; });
    if (!item || !currentEquipmentSection) return;
    const sel = playerItemSelections[currentEquipmentSection];
    if (sel && Number(sel.id) === itemId) delete playerItemSelections[currentEquipmentSection];
    else playerItemSelections[currentEquipmentSection] = { id: itemId, enh: (sel && sel.enh) || 0 };
    renderEquipmentSectionForm();
}

function setEquipmentEnh(itemId, value) {
    if (!currentEquipmentSection) return;
    const sel = playerItemSelections[currentEquipmentSection];
    if (sel && Number(sel.id) === itemId) sel.enh = Math.max(0, Math.min(20, Number(value) || 0));
}

async function submitPlayerItems(forReview) {
    const res = await api({ action: 'submitPlayerItems', selections: playerItemSelections, submitForReview: !!forReview });
    if (res.success) { showToast(res.message, 'success'); loadPlayerItems(); }
    else showToast(res.message || 'Ошибка', 'error');
}
