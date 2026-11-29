// ============================================================
// ⏰ ТАЙМЕРЫ МЕРОПРИЯТИЙ (v18)
// ============================================================

const DAYS_OF_WEEK = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const DAYS_OF_WEEK_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

let eventTimersData = [];
let eventTimersInterval = null;

let timerSettings = {
    eventDurationMinutes: 120,
    showPassedTimers: true,
    sortActiveFirst: true,
    pulseAnimation: true,
    enableNotifications: true,
    statusColorActive: '#10b981',
    statusColorPassed: '#ef4444',
    statusColorUpcoming: '#2563eb'
};

function applyTimerSettingsToStyles() {
    const r = document.documentElement.style;
    r.setProperty('--timer-color-active', timerSettings.statusColorActive);
    r.setProperty('--timer-color-passed', timerSettings.statusColorPassed);
    r.setProperty('--timer-color-upcoming', timerSettings.statusColorUpcoming);
}

// ---------- Отрисовка расписания ----------

function getTimerState(timer, now) {
    // Пытаемся найти ближайшее время события сегодня/на неделе
    const days = (() => { try { return JSON.parse(timer.days || '[]'); } catch (e) { return []; } })();
    const timeParts = String(timer.time || '00:00').split(':');
    const hh = Number(timeParts[0]) || 0, mm = Number(timeParts[1]) || 0;
    const duration = Number(timer.durationMinutes) || timerSettings.eventDurationMinutes;

    // Ищем ближайшее наступление в пределах 7 дней
    for (let add = 0; add <= 7; add++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, hh, mm);
        if (days.length && days.indexOf(d.getDay()) === -1) continue;
        const start = d.getTime();
        const end = start + duration * 60000;
        if (now.getTime() < end) {
            if (now.getTime() >= start) return { state: 'active', start: start, end: end };
            if (add <= 1) return { state: 'upcoming', start: start, end: end };
            return { state: 'future', start: start, end: end };
        }
    }
    return null; // всё прошедшее в рамках цикла — покажем как passed при showPassedTimers
}

function formatTimerLeft(ms) {
    if (ms <= 0) return '—';
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    if (d > 0) return d + 'д ' + h + 'ч';
    if (h > 0) return h + 'ч ' + m + 'м';
    return m + 'м';
}

function renderEventTimers() {
    const l = document.getElementById('eventTimersList');
    if (!l) return;

    if (eventTimersInterval) clearInterval(eventTimersInterval);
    if (!eventTimersData.length) {
        l.innerHTML = '<div class="empty-state">Расписание пустое — админ может добавить мероприятия в админке</div>';
        return;
    }

    const now = new Date();
    const rows = [];
    for (const t of eventTimersData) {
        const st = getTimerState(t, now);
        if (st) rows.push({ timer: t, state: st });
        else if (timerSettings.showPassedTimers) rows.push({ timer: t, state: { state: 'passed' } });
    }

    // Активные — первыми, затем upcoming, затем future/passed
    const order = { active: 0, upcoming: 1, future: 2, passed: 3 };
    rows.sort(function(a, b) {
        if (order[a.state.state] !== order[b.state.state])
            return order[a.state.state] - order[b.state.state];
        const ta = a.state.start || Infinity, tb = b.state.start || Infinity;
        return ta - tb;
    });

    let html = '';
    for (const r of rows) {
        const t = r.timer;
        const cls = r.state.state;
        const daysLabels = (() => {
            let days = [];
            try { days = JSON.parse(t.days || '[]'); } catch (e) {}
            if (!days.length) return 'каждый день';
            return days.map(function(d) { return DAYS_OF_WEEK_SHORT[d] || ''; }).filter(Boolean).join(', ');
        })();

        html += '<div class="timer-row timer-' + cls + (timerSettings.pulseAnimation && cls === 'active' ? ' pulse' : '') + '">';
        html += '<div class="timer-info">';
        html += '<div class="timer-name">' + escapeHtml(t.name) + '</div>';
        html += '<div class="timer-meta">🕐 ' + escapeHtml(t.time) + ' · ' + escapeHtml(daysLabels) + ' · ' + (Number(t.durationMinutes) || timerSettings.eventDurationMinutes) + ' мин</div>';
        html += '</div>';
        html += '<div class="timer-status">';
        if (cls === 'active') html += '<span class="timer-badge" data-timer-end="' + r.state.end + '">🔴 Идёт · ' + formatTimerLeft(r.state.end - now.getTime()) + '</span>';
        else if (cls === 'upcoming') html += '<span class="timer-badge" data-timer-start="' + r.state.start + '">⏳ Через ' + formatTimerLeft(r.state.start - now.getTime()) + '</span>';
        else if (cls === 'future') html += '<span class="timer-badge">📅 ' + escapeHtml(fmtDateOnly(r.state.start)) + '</span>';
        else html += '<span class="timer-badge">✔ Прошло</span>';
        html += '</div>';
        html += '</div>';
    }
    l.innerHTML = html;

    // Живой тик: обновляем бейджи каждую минуту без запросов к серверу
    eventTimersInterval = setInterval(function() {
        renderEventTimers();
    }, 60000);
}

async function loadEventTimers() {
    const res = await api({ action: 'getEventTimers' });
    if (!res.success) return;
    eventTimersData = res.timers || [];
    renderEventTimers();
}

async function loadTimerSettings() {
    const res = await api({ action: 'getTimerSettings' });
    if (res.success && res.settings) {
        timerSettings = Object.assign({}, timerSettings, res.settings);
        applyTimerSettingsToStyles();
        applyTimerSettingsToForm();
    }
}

function applyTimerSettingsToForm() {
    const set = function(id, val, isCheck) {
        const el = document.getElementById(id);
        if (!el) return;
        if (isCheck) el.checked = !!val; else el.value = val;
    };
    set('timerEventDuration', timerSettings.eventDurationMinutes, false);
    set('timerShowPassed', timerSettings.showPassedTimers, true);
    set('timerSortActiveFirst', timerSettings.sortActiveFirst, true);
    set('timerPulseAnimation', timerSettings.pulseAnimation, true);
    set('timerEnableNotifications', timerSettings.enableNotifications, true);
    set('timerColorActive', timerSettings.statusColorActive, false);
    set('timerColorPassed', timerSettings.statusColorPassed, false);
    set('timerColorUpcoming', timerSettings.statusColorUpcoming, false);
}

// ---------- Админ: настройки и список таймеров ----------

function renderAdminTimersBlock() {
    const b = document.getElementById('adminTimersBlock');
    if (!b) return;

    let html = '<div class="panel-title">⚙ Настройки отображения</div><div class="form-grid">';
    html += '<div class="form-group"><label>Длительность по умолчанию (мин)</label><input type="number" id="timerEventDuration" min="5" max="1440" value="' + timerSettings.eventDurationMinutes + '"></div>';
    html += '<div class="form-group checkbox-group"><input type="checkbox" id="timerShowPassed"' + (timerSettings.showPassedTimers ? ' checked' : '') + '><label for="timerShowPassed">Показывать прошедшие</label></div>';
    html += '<div class="form-group checkbox-group"><input type="checkbox" id="timerSortActiveFirst"' + (timerSettings.sortActiveFirst ? ' checked' : '') + '><label for="timerSortActiveFirst">Активные первыми</label></div>';
    html += '<div class="form-group checkbox-group"><input type="checkbox" id="timerPulseAnimation"' + (timerSettings.pulseAnimation ? ' checked' : '') + '><label for="timerPulseAnimation">Пульсация активных</label></div>';
    html += '<div class="form-group checkbox-group"><input type="checkbox" id="timerEnableNotifications"' + (timerSettings.enableNotifications ? ' checked' : '') + '><label for="timerEnableNotifications">Напоминания</label></div>';
    html += '<div class="form-group"><label>Цвет «активно»</label><input type="color" id="timerColorActive" value="' + timerSettings.statusColorActive + '"></div>';
    html += '<div class="form-group"><label>Цвет «прошло»</label><input type="color" id="timerColorPassed" value="' + timerSettings.statusColorPassed + '"></div>';
    html += '<div class="form-group"><label>Цвет «скоро»</label><input type="color" id="timerColorUpcoming" value="' + timerSettings.statusColorUpcoming + '"></div>';
    html += '<div class="form-actions"><button class="btn btn-primary" onclick="saveTimerSettingsForm()">💾 Сохранить настройки</button></div>';
    html += '</div>';

    html += '<div class="panel-title" style="margin-top:10px;">📅 Мероприятия</div>';
    if (!eventTimersData.length) html += '<div class="empty-state">Мероприятий нет</div>';
    else {
        html += '<div class="top-list">';
        for (const t of eventTimersData) {
            let days = [];
            try { days = JSON.parse(t.days || '[]'); } catch (e) {}
            const dl = days.length ? days.map(function(d) { return DAYS_OF_WEEK_SHORT[d]; }).join(', ') : 'ежедневно';
            html += '<div class="top-item"><span>' + escapeHtml(t.name) +
                ' <small style="color:var(--text-dim);">· ' + escapeHtml(t.time) + ' · ' + escapeHtml(dl) + '</small></span>' +
                '<button class="btn-remove" onclick="deleteTimerConfirm(\'' + escapeForOnclick(t.id) + '\')">🗑</button></div>';
        }
        html += '</div>';
    }

    // Форма добавления: дни недели чекбоксами
    html += '<div class="panel-title" style="margin-top:10px;">➕ Добавить мероприятие</div><div class="form-grid">';
    html += '<div class="form-group"><label>Название</label><input type="text" id="newTimerName" maxlength="50"></div>';
    html += '<div class="form-group"><label>Время</label><input type="time" id="newTimerTime" value="20:00"></div>';
    html += '<div class="form-group"><label>Длительность (мин)</label><input type="number" id="newTimerDuration" value="120" min="5"></div>';
    html += '<div class="form-group"><label>Цвет</label><input type="color" id="newTimerColor" value="#2563eb"></div>';
    html += '<div class="form-group"><label>Дни недели</label><div class="chips-row">';
    for (let d = 0; d < 7; d++) {
        html += '<label class="chip-wrap"><input type="checkbox" id="timerDay' + d + '" value="' + d + '" checked> ' + DAYS_OF_WEEK_SHORT[d] + '</label>';
    }
    html += '</div></div>';
    html += '<div class="form-actions"><button class="btn btn-primary" onclick="handleAddTimer()">➕ Добавить</button></div>';
    html += '</div>';

    b.innerHTML = html;
}

async function saveTimerSettingsForm() {
    const settings = {
        eventDurationMinutes: Number(document.getElementById('timerEventDuration').value) || 120,
        showPassedTimers: document.getElementById('timerShowPassed').checked,
        sortActiveFirst: document.getElementById('timerSortActiveFirst').checked,
        pulseAnimation: document.getElementById('timerPulseAnimation').checked,
        enableNotifications: document.getElementById('timerEnableNotifications').checked,
        statusColorActive: document.getElementById('timerColorActive').value,
        statusColorPassed: document.getElementById('timerColorPassed').value,
        statusColorUpcoming: document.getElementById('timerColorUpcoming').value
    };
    const res = await api({ action: 'saveTimerSettings', settings: settings });
    if (res.success) {
        showToast(res.message, 'success');
        timerSettings = Object.assign({}, timerSettings, settings);
        applyTimerSettingsToStyles();
        renderEventTimers();
    } else showToast(res.message || 'Ошибка', 'error');
}

async function handleAddTimer() {
    const days = [];
    for (let d = 0; d < 7; d++) {
        const cb = document.getElementById('timerDay' + d);
        if (cb && cb.checked) days.push(d);
    }
    const res = await api({
        action: 'addTimer',
        name: document.getElementById('newTimerName').value,
        time: document.getElementById('newTimerTime').value,
        durationMinutes: Number(document.getElementById('newTimerDuration').value) || 120,
        color: document.getElementById('newTimerColor').value,
        days: days
    });
    if (res.success) {
        showToast(res.message, 'success');
        await loadEventTimers();
        renderAdminTimersBlock();
    } else showToast(res.message || 'Ошибка', 'error');
}

function deleteTimerConfirm(timerId) {
    openConfirmModal('Удалить мероприятие из расписания?', async function() {
        const res = await api({ action: 'deleteTimer', timerId: timerId });
        if (res.success) {
            showToast(res.message, 'success');
            await loadEventTimers();
            renderAdminTimersBlock();
        } else showToast(res.message || 'Ошибка', 'error');
    });
}
