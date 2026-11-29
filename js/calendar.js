// ============================================================
// 📅 КАЛЕНДАРЬ ПОСЕЩАЕМОСТИ (v18)
// ============================================================

let calendarRecords = [];

async function loadCalendarPlayers() {
    const res = await api({ action: 'getAllPlayersForValidation' });
    const s = document.getElementById('calendarPlayerFilter');
    if (!res.success || !s) return;
    const cur = s.value;
    let html = '<option value="">Все</option>';
    for (const n of (res.nicks || [])) html += '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>';
    s.innerHTML = html;
    s.value = cur;

    // Дефолтный диапазон: последние 30 дней
    const today = new Date();
    const monthAgo = new Date(today.getTime() - 30 * 864e5);
    const si = document.getElementById('calendarStartDate');
    const ei = document.getElementById('calendarEndDate');
    if (si && !si.value) si.value = monthAgo.toISOString().slice(0, 10);
    if (ei && !ei.value) ei.value = today.toISOString().slice(0, 10);
}

async function loadCalendar() {
    const startDate = document.getElementById('calendarStartDate').value;
    const endDate = document.getElementById('calendarEndDate').value;
    const player = document.getElementById('calendarPlayerFilter').value;
    if (!startDate || !endDate) { showToast('Выберите диапазон дат', 'error'); return; }

    const res = await api({ action: 'getAttendance', startDate: startDate, endDate: endDate, nickname: player || null });
    if (!res.success) { showToast(res.message || 'Ошибка загрузки', 'error'); return; }
    renderCalendar(res.records || []);
}

async function loadMyCalendar() {
    const startDate = document.getElementById('calendarStartDate').value;
    const endDate = document.getElementById('calendarEndDate').value;
    if (!startDate || !endDate) { showToast('Выберите диапазон дат', 'error'); return; }
    document.getElementById('calendarPlayerFilter').value = currentUser;
    const res = await api({ action: 'getAttendance', startDate: startDate, endDate: endDate, nickname: currentUser });
    if (!res.success) { showToast(res.message || 'Ошибка загрузки', 'error'); return; }
    renderCalendar(res.records || []);
}

function renderCalendar(records) {
    calendarRecords = records;
    const list = document.getElementById('calendarRecordsList');
    if (!list) return;

    // Сводка
    const statsRow = document.getElementById('calendarStatsRow');
    const attended = records.filter(function(r) { return r.status === 'attended'; }).length;
    const missed = records.length - attended;
    const dkpSum = records.reduce(function(s, r) { return s + (Number(r.dkp) || 0); }, 0);
    const rate = records.length ? Math.round(attended / records.length * 100) : 0;
    if (statsRow) {
        statsRow.innerHTML =
            '<div class="dashboard-card"><div class="dashboard-value">' + records.length + '</div><div class="dashboard-label">Всего записей</div></div>' +
            '<div class="dashboard-card"><div class="dashboard-value success">' + attended + '</div><div class="dashboard-label">Посетил</div></div>' +
            '<div class="dashboard-card"><div class="dashboard-value" style="color:var(--danger);">' + missed + '</div><div class="dashboard-label">Пропустил</div></div>' +
            '<div class="dashboard-card"><div class="dashboard-value dkp">' + rate + '%</div><div class="dashboard-label">Посещаемость</div></div>' +
            '<div class="dashboard-card"><div class="dashboard-value dkp">' + fmtNum(dkpSum) + '</div><div class="dashboard-label">DKP за период</div></div>';
    }

    if (!records.length) {
        list.innerHTML = '<div class="empty-state">Записей за период нет</div>';
        return;
    }

    // Группировка по датам, внутри — по мероприятиям
    const byDate = {};
    for (const r of records) {
        const d = fmtDateOnly(r.date);
        if (!byDate[d]) byDate[d] = [];
        byDate[d].push(r);
    }

    const canModerate = isModerator();
    let html = '';
    for (const date of Object.keys(byDate)) {
        html += '<div class="calendar-date-group">';
        html += '<div class="calendar-date-title">📅 ' + escapeHtml(date) + '</div>';
        for (const r of byDate[date]) {
            const isAttended = r.status === 'attended';
            html += '<div class="calendar-record ' + (isAttended ? 'attended' : 'missed') + '">';
            html += '<div style="flex:1;">';
            html += '<div class="calendar-record-event">' + (isAttended ? '✅' : '❌') + ' ' + escapeHtml(r.event) + '</div>';
            html += '<div class="calendar-record-meta">👤 <span onclick="viewPlayerCabinet(\'' + escapeForOnclick(r.nickname) + '\')" style="cursor:pointer;">' +
                escapeHtml(r.nickname) + '</span>' +
                (Number(r.dkp) ? ' · <span style="color:var(--gold);">+' + fmtNum(r.dkp) + ' DKP</span>' : '') + '</div>';
            html += '</div>';
            if (canModerate) {
                html += '<button class="btn-remove" onclick="deleteAttendanceRecord(\'' + escapeForOnclick(r.id) + '\')">🗑</button>';
            }
            html += '</div>';
        }
        html += '</div>';
    }
    list.innerHTML = html;
}

// ---------- Добавление записи (Модератор+) ----------

function toggleCalendarAddBlock() {
    const b = document.getElementById('calendarAddBlock');
    if (!b) return;
    if (!isModerator()) { b.classList.add('hidden'); return; }
    b.classList.toggle('hidden');
    if (!b.classList.contains('hidden') && !document.getElementById('attPlayer').options.length) {
        loadPlayersForAttendanceSelect();
    }
}

async function loadPlayersForAttendanceSelect() {
    const res = await api({ action: 'getAllPlayersForValidation' });
    const s = document.getElementById('attPlayer');
    if (!res.success || !s) return;
    let html = '';
    for (const n of (res.nicks || [])) html += '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>';
    s.innerHTML = html;
}

async function handleAddAttendance(e) {
    e.preventDefault();
    const res = await api({
        action: 'addAttendanceRecord',
        date: document.getElementById('attDate').value,
        event: document.getElementById('attEvent').value,
        nickname: document.getElementById('attPlayer').value,
        dkp: Number(document.getElementById('attDkp').value) || 0,
        status: document.getElementById('attStatus').value
    });
    if (res.success) {
        showToast(res.message, 'success');
        document.getElementById('attendanceAddForm').reset();
        loadCalendar();
    } else {
        showToast(res.message || 'Ошибка', 'error');
    }
}

async function deleteAttendanceRecord(recordId) {
    openConfirmModal('Удалить запись о посещении? Начисленный DKP не удаляется автоматически — уберите его вручную в разделе DKP, если нужно.', async function() {
        const res = await api({ action: 'deleteAttendanceRecord', recordId: recordId });
        if (res.success) { showToast(res.message, 'success'); loadCalendar(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}

// ---------- Блоки главной страницы ----------

async function loadEventStats() {
    const el = document.getElementById('homeEventStats');
    if (!el) return;
    const res = await api({ action: 'getEventStats' });
    if (!res.success) { el.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }
    const stats = (res.stats || []).sort(function(a, b) { return b.total - a.total; });
    if (!stats.length) { el.innerHTML = '<div class="empty-state">Нет данных</div>'; return; }
    let html = '';
    for (const s of stats) {
        html += '<div class="event-stat-row"><span class="event-stat-name">' + escapeHtml(s.event) + '</span>' +
            '<span class="event-stat-vals">месяц: ' + s.month + ' · неделя: ' + s.week + ' · всего: ' + s.total + '</span></div>';
    }
    el.innerHTML = html;
}

async function loadRecentWinners() {
    const el = document.getElementById('homeRecentWinners');
    if (!el) return;
    const res = await api({ action: 'getRecentWinners' });
    if (!res.success) { el.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }
    const w = res.winners || [];
    if (!w.length) { el.innerHTML = '<div class="empty-state">Победителей пока нет</div>'; return; }
    let html = '';
    for (const x of w.slice(0, 10)) {
        html += '<div class="history-item"><div><span>' + getColorEmoji(x.color) + ' ' + escapeHtml(x.itemName) + '</span>' +
            '<div class="history-meta">👤 ' + escapeHtml(x.winner) + ' · 📅 ' + escapeHtml(fmtDate(x.endTime)) + '</div></div>' +
            '<span class="auction-current-bid">' + fmtNum(x.amount) + '</span></div>';
    }
    el.innerHTML = html;
}
