// ============================================================
// ⏰ ТАЙМЕРЫ МЕРОПРИЯТИЙ — ПОЛНАЯ ВЕРСИЯ
// ============================================================

const DAYS_OF_WEEK = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const DAYS_OF_WEEK_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

let eventTimersData = [];
let eventTimersInterval = null;
let eventTimerStatusSignature_ = '';
let timerCreatePending_ = null;

function timerCreateDraft_() {
    return {
        name: document.getElementById('newTimerName').value.trim(),
        time: document.getElementById('newTimerTime').value,
        dayOfWeek: Number(document.getElementById('newTimerDayOfWeek').value),
        type: document.getElementById('newTimerType').value,
        baseDate: document.getElementById('newTimerBaseDate').value
    };
}
function timerCreateCanonical_(draft) {
    return JSON.stringify(['createEventTimer', draft.name, draft.time, draft.dayOfWeek, draft.type, draft.type === 'biweekly' ? draft.baseDate : '']);
}
function timerCreateJournalKey_(user) { return 'rf_event_timer_create_v18:' + String(user || '').trim().toLowerCase(); }
function timerCreateUuid_() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const v = Math.floor(Math.random() * 16); return (c === 'x' ? v : (v & 3 | 8)).toString(16); });
}
function timerCreateJournal_(key) {
    const raw = localStorage.getItem(key); if (!raw) return [];
    try {
        const entries = JSON.parse(raw);
        if (Array.isArray(entries) && entries.length <= 30 && entries.every(entry => entry &&
            typeof entry.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entry.id) &&
            typeof entry.canonical === 'string' && entry.canonical.length <= 1000)) return entries;
    } catch (_) {}
    throw new Error('Повреждён журнал таймеров. Сверьте список перед повтором.');
}

// ============================================================
// ⚙️ ГЛОБАЛЬНЫЕ НАСТРОЙКИ ТАЙМЕРОВ
// ============================================================

let timerSettings = {
    eventDurationMinutes: 120,
    showPassedTimers: true,
    sortActiveFirst: true,
    pulseAnimation: true,
    statusColorActive: '#10b981',
    statusColorPassed: '#ef4444',
    statusColorUpcoming: '#2563eb',
    enableNotifications: true
};

async function loadTimerSettings() {
    const scope = beginClientTask_('timers:loadTimerSettings',{});
    try {
        const r = await apiRequest({ action: 'getTimerSettings' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success && res.settings) {
            timerSettings = Object.assign({}, timerSettings, res.settings);
            applyTimerSettingsToForm();
            applyTimerSettingsToStyles();
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;
        console.error('Ошибка загрузки настроек таймеров:', e);
    }
}

function applyTimerSettingsToForm() {
    const duration = document.getElementById('timerEventDuration');
    const showPassed = document.getElementById('timerShowPassed');
    const sortActive = document.getElementById('timerSortActiveFirst');
    const pulse = document.getElementById('timerPulseAnimation');
    const enableNotif = document.getElementById('timerEnableNotifications');
    const colorActive = document.getElementById('timerColorActive');
    const colorPassed = document.getElementById('timerColorPassed');
    const colorUpcoming = document.getElementById('timerColorUpcoming');
    
    if (duration) duration.value = timerSettings.eventDurationMinutes;
    if (showPassed) showPassed.checked = timerSettings.showPassedTimers;
    if (sortActive) sortActive.checked = timerSettings.sortActiveFirst;
    if (pulse) pulse.checked = timerSettings.pulseAnimation;
    if (enableNotif) enableNotif.checked = timerSettings.enableNotifications;
    if (colorActive) colorActive.value = timerSettings.statusColorActive;
    if (colorPassed) colorPassed.value = timerSettings.statusColorPassed;
    if (colorUpcoming) colorUpcoming.value = timerSettings.statusColorUpcoming;
}

function applyTimerSettingsToStyles() {
    const root = document.documentElement;
    root.style.setProperty('--timer-color-active', timerSettings.statusColorActive);
    root.style.setProperty('--timer-color-passed', timerSettings.statusColorPassed);
    root.style.setProperty('--timer-color-upcoming', timerSettings.statusColorUpcoming);
    
    if (!timerSettings.pulseAnimation) {
        document.body.classList.add('no-pulse');
    } else {
        document.body.classList.remove('no-pulse');
    }
}

async function saveTimerSettings() {
    const scope = beginClientTask_('timers:saveTimerSettings',{});
    const msg = document.getElementById('timerSettingsMessage');
    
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
    
    try {
        const r = await apiRequest({
                action: 'saveTimerSettings',
                role: currentRole,
                savedBy: currentUser,
                eventDurationMinutes: settings.eventDurationMinutes,
                showPassedTimers: settings.showPassedTimers,
                sortActiveFirst: settings.sortActiveFirst,
                pulseAnimation: settings.pulseAnimation,
                enableNotifications: settings.enableNotifications,
                statusColorActive: settings.statusColorActive,
                statusColorPassed: settings.statusColorPassed,
                statusColorUpcoming: settings.statusColorUpcoming
            }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        
        if (msg) {
            if (res.success) {
                msg.className = 'message success';
                msg.innerText = '✅ ' + res.message;
                timerSettings = settings;
                applyTimerSettingsToStyles();
                renderEventTimers();
            } else {
                msg.className = 'message error';
                msg.innerText = '❌ ' + res.message;
            }
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; msg.style.display = 'block'; }
    }
    
    if (msg) { msg.style.display = 'block'; setTimeout(function() { if (!clientScopeCurrent_(scope)) return; msg.style.display = 'none'; }, 3000); }
}

// ============================================================
// 📥 ЗАГРУЗКА ТАЙМЕРОВ
// ============================================================

// Time-only cells from Google Sheets can arrive as Excel serials (0.868055...) or
// as a serialized 1899-12-30T20:50:00.000Z. Never pass either to Date parsing:
// recurring timers use an explicit local wall-clock HH:mm.
function normalizeEventTimerTime_(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        const fraction = value - Math.floor(value);
        const minutes = Math.round(fraction * 1440) % 1440;
        return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    }
    if (typeof value !== 'string') return null;
    const text = value.trim();
    let match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(text);
    if (!match) match = /^\d{4}-\d{2}-\d{2}T(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(text);
    if (!match) return null;
    const hours = Number(match[1]);
    if (!Number.isInteger(hours) || hours > 23) return null;
    return String(hours).padStart(2, '0') + ':' + match[2];
}

function normalizeEventTimerDate_(value) {
    if (typeof value === 'string') {
        const text = value.trim();
        const match = /^(\d{4}-\d{2}-\d{2})(?:T.*)?$/.exec(text);
        if (match) return match[1];
        return null;
    }
    if (typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 100000) {
        return new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000).toISOString().slice(0, 10);
    }
    return null;
}

function normalizeEventTimer_(raw) {
    return Object.assign({}, raw, {
        time: normalizeEventTimerTime_(raw.time),
        dayOfWeek: Number(raw.dayOfWeek),
        isBiweekly: raw.isBiweekly === true || String(raw.isBiweekly).toLowerCase() === 'true',
        baseDate: normalizeEventTimerDate_(raw.baseDate),
        active: raw.active === true || String(raw.active).toLowerCase() === 'true' || raw.active == null
    });
}

async function loadEventTimers() {
    const scope = beginClientTask_('timers:loadEventTimers',{});
    const container = document.getElementById('eventTimersContainer');
    if (!container) return;

    await loadTimerSettings();
    if (!clientScopeCurrent_(scope)) return;
    try {
        const r = await apiRequest({action:'getEventTimers'}, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!res.success) throw new Error(res.message || 'Ошибка сервера');
        eventTimersData = Array.isArray(res.timers) ? res.timers.map(normalizeEventTimer_).filter(t => t.active) : [];
        if (eventTimersData.length) {
            renderEventTimers();
            startEventTimersUpdate();
        } else {
            stopEventTimersUpdate();
            container.innerHTML = '<div class="empty-state" style="grid-column:1/-1">Нет активных таймеров</div>';
        }
    } catch (e) {
        if (!clientScopeCurrent_(scope)) return;
        console.error('Ошибка загрузки таймеров:', e);
        container.innerHTML = '<div class="empty-state" style="grid-column:1/-1">Не удалось загрузить расписание</div>';
    }
}

function startEventTimersUpdate() {
    const scope = captureClientScope_();
    if (eventTimersInterval) clearInterval(eventTimersInterval);
    eventTimersInterval = setInterval(function() {
        if (!clientScopeCurrent_(scope)) { stopEventTimersUpdate(); return; }
        updateEventTimerCountdowns_();
    }, 1000);
}
function stopEventTimersUpdate() {
    invalidateClientTask_('timers:loadEventTimers');
    if (eventTimersInterval) clearInterval(eventTimersInterval);
    eventTimersInterval = null;
    eventTimerStatusSignature_ = '';
}

function eventTimerLocalDate_(dateText, hours, minutes) {
    if (typeof dateText !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return null;
    const parts = dateText.split('-').map(Number);
    const date = new Date(parts[0], parts[1] - 1, parts[2], hours, minutes, 0, 0);
    return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2] ? date : null;
}

// Model the last scheduled occurrence AND the next one. Looking only at the
// future occurrence made the status "Идёт" mathematically impossible.
function eventTimerSchedule_(timer, now) {
    const time = normalizeEventTimerTime_(timer.time);
    const day = Number(timer.dayOfWeek);
    if (!time || !Number.isInteger(day) || day < 0 || day > 6) return null;
    const [hours, minutes] = time.split(':').map(Number);
    const moveDays = (date, amount) => { const result = new Date(date); result.setDate(result.getDate() + amount); return result; };
    if (timer.isBiweekly) {
        let base = eventTimerLocalDate_(normalizeEventTimerDate_(timer.baseDate), hours, minutes);
        if (!base) return null;
        base = moveDays(base, (day - base.getDay() + 7) % 7);
        const dayOrdinal = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
        const periods = Math.floor((dayOrdinal(now) - dayOrdinal(base)) / 14);
        if (periods < 0) return {previousEvent:null, nextEvent:base};
        const candidate = moveDays(base, periods * 14);
        return candidate > now
            ? {previousEvent:periods === 0 ? null : moveDays(base, (periods - 1) * 14), nextEvent:candidate}
            : {previousEvent:candidate, nextEvent:moveDays(candidate, 14)};
    }
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    const candidate = moveDays(today, (day - today.getDay() + 7) % 7);
    return candidate > now
        ? {previousEvent:moveDays(candidate, -7), nextEvent:candidate}
        : {previousEvent:candidate, nextEvent:moveDays(candidate, 7)};
}

function calculateNextEvent(timer, now = new Date()) {
    const schedule = eventTimerSchedule_(timer, now);
    return schedule ? schedule.nextEvent : null;
}

function getTimerStatus(timer, now = new Date()) {
    const schedule = eventTimerSchedule_(timer, now);
    if (!schedule) return {status:'invalid', nextEvent:null, endsAt:null};
    const duration = Number(timerSettings.eventDurationMinutes);
    const durationMs = (Number.isFinite(duration) && duration > 0 ? Math.min(duration, 1440) : 120) * 60000;
    const previous = schedule.previousEvent;
    if (previous && now >= previous) {
        const endsAt = new Date(previous.getTime() + durationMs);
        if (now < endsAt) return {status:'active', nextEvent:schedule.nextEvent, endsAt};
        if (previous.getFullYear() === now.getFullYear() && previous.getMonth() === now.getMonth() && previous.getDate() === now.getDate()) {
            return {status:'passed', nextEvent:schedule.nextEvent, endsAt};
        }
    }
    return {status:'upcoming', nextEvent:schedule.nextEvent, endsAt:null};
}

function currentEventTimerStatusSignature_(now) {
    return eventTimersData.map(t => getTimerStatus(t, now).status).join('|');
}
function updateEventTimerCountdowns_() {
    const container = document.getElementById('eventTimersContainer');
    if (!container || !eventTimersData.length) return;
    const now = new Date();
    if (currentEventTimerStatusSignature_(now) !== eventTimerStatusSignature_) {
        renderEventTimers();
        return;
    }
    container.querySelectorAll('[data-timer-target-ms]').forEach(element => {
        element.textContent = getTimeUntil(Number(element.getAttribute('data-timer-target-ms')), now);
    });
}

function renderEventTimers() {
    const container = document.getElementById('eventTimersContainer');
    if (!container || !eventTimersData.length) return;
    const now = new Date();
    eventTimerStatusSignature_ = currentEventTimerStatusSignature_(now);
    const filteredTimers = eventTimersData.map(t => Object.assign({}, t, getTimerStatus(t, now)))
        .filter(t => timerSettings.showPassedTimers || t.status !== 'passed');
    if (timerSettings.sortActiveFirst) {
        const rank = {active:0, upcoming:1, passed:2, invalid:3};
        filteredTimers.sort((a,b) => rank[a.status] - rank[b.status] || (a.nextEvent || Infinity) - (b.nextEvent || Infinity));
    } else {
        filteredTimers.sort((a,b) => (a.nextEvent || Infinity) - (b.nextEvent || Infinity));
    }
    if (!filteredTimers.length) {
        container.innerHTML = '<div class="empty-state" style="grid-column:1/-1">Нет предстоящих событий</div>';
        return;
    }
    let html = '';
    filteredTimers.forEach(timer => {
        const status = timer.status;
        const statusLabel = {active:'🟢 ИДЁТ',passed:'🔴 ПРОШЛО',upcoming:'🔵 ОЖИДАНИЕ',invalid:'⚠ ПРОВЕРЬТЕ'}[status];
        const target = status === 'active' ? timer.endsAt : timer.nextEvent;
        const targetMs = target instanceof Date && Number.isFinite(target.getTime()) ? target.getTime() : null;
        const countdown = targetMs !== null ? getTimeUntil(targetMs, now) : '—';
        const nextText = timer.nextEvent instanceof Date && Number.isFinite(timer.nextEvent.getTime())
            ? timer.nextEvent.toLocaleString('ru-RU', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})
            : 'Проверьте дату и время';
        html += '<article class="event-timer-card status-' + status + '">';
        html += '<div class="event-timer-header"><div class="event-timer-name">' + escapeHtml(timer.name || 'Без названия') + '</div>';
        html += '<span class="event-timer-status-badge ' + status + '">' + statusLabel + '</span></div>';
        html += '<div class="event-timer-schedule"><span class="schedule-day">' + (DAYS_OF_WEEK_SHORT[timer.dayOfWeek] || '—') + '</span>';
        html += '<span class="schedule-time">⏰ ' + escapeHtml(normalizeEventTimerTime_(timer.time) || '—') + '</span>';
        if (timer.isBiweekly) html += '<span class="schedule-biweekly">2 недели</span>';
        html += '</div><div class="event-timer-countdown">';
        html += '<div class="countdown-label">' + (status === 'active' ? 'До окончания' : 'До начала') + '</div>';
        html += '<div class="countdown-value"' + (targetMs !== null ? ' data-timer-target-ms="' + targetMs + '"' : '') + '>' + countdown + '</div>';
        html += '<div class="countdown-next">📅 ' + nextText + '</div></div>';
        html += '<div class="event-timer-footer">' + (timer.isBiweekly ? '🔁 Каждые 2 недели' : '🔁 Еженедельно') + '</div>';
        html += '</article>';
    });
    container.innerHTML = html;
}

function getTimeUntil(targetDate, now = new Date()) {
    const target = targetDate instanceof Date ? targetDate.getTime() : Number(targetDate);
    const current = now instanceof Date ? now.getTime() : Number(now);
    if (!Number.isFinite(target) || !Number.isFinite(current)) return '—';
    const secondsLeft = Math.max(0, Math.ceil((target - current) / 1000));
    const days = Math.floor(secondsLeft / 86400);
    const hours = Math.floor((secondsLeft % 86400) / 3600);
    const minutes = Math.floor((secondsLeft % 3600) / 60);
    const seconds = secondsLeft % 60;
    const time = String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
    return days ? days + 'д ' + time : time;
}

// ============================================================
// ⚙️ АДМИНКА ТАЙМЕРОВ
// ============================================================

async function loadAdminTimers() {
    const scope = beginClientTask_('timers:loadAdminTimers',{});
    await loadTimerSettings();
    if (!clientScopeCurrent_(scope)) return;
    
    const list = document.getElementById('adminTimersList');
    if (!list) return;
    list.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    
    try {
        const r = await apiRequest({ action: 'getEventTimers' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        
        if (res.success && res.timers && res.timers.length > 0) {
            let html = '';
            for (let i = 0; i < res.timers.length; i++) {
                const t = normalizeEventTimer_(res.timers[i]);
                const typeLabel = t.isBiweekly ? '🔁 Каждые 2 недели' : '📅 Еженедельно';
                const statusBadge = t.active !== false
                    ? '<span style="color:var(--success);font-size:8px;">✅ Активен</span>'
                    : '<span style="color:var(--text-dim);font-size:8px;">⚠️ Скрыт</span>';
                
                html += '<div style="background:var(--bg-soft);border:1px solid var(--border);border-left:4px solid var(--accent);padding:8px;border-radius:var(--radius-sm);margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">';
                html += '<div style="flex:1;">';
                html += '<div style="font-family:var(--font-display);font-size:12px;font-weight:700;color:var(--text-main);margin-bottom:3px;">⏰ ' + escapeHtml(t.name) + ' ' + statusBadge + '</div>';
                html += '<div style="font-size:10px;color:var(--text-dim);">';
                html += '🕐 ' + escapeHtml(t.time || '—') + ' | ';
                html += '📅 ' + (DAYS_OF_WEEK[t.dayOfWeek] || '—') + ' | ';
                html += typeLabel;
                if (t.isBiweekly && t.baseDate) {
                    html += ' | 📆 от ' + escapeHtml(t.baseDate);
                }
                html += '</div>';
                html += '<div style="font-size:9px;color:var(--text-dim);margin-top:2px;">👤 ' + escapeHtml(t.createdBy || '—') + ' | 📅 ' + escapeHtml(t.createdAt) + '</div>';
                html += '</div>';
                html += '<div style="display:flex;gap:4px;">';
                html += '<button class="btn-edit" style="width:auto;margin-top:0;padding:3px 6px;" onclick="openEditTimerModal(\'' + escapeForOnclick(t.id) + '\',\'' + escapeForOnclick(t.name) + '\',\'' + escapeForOnclick(t.time || '') + '\',' + t.dayOfWeek + ',' + (t.isBiweekly ? 'true' : 'false') + ',\'' + escapeForOnclick(t.baseDate || '') + '\',' + (t.active !== false) + ')">✎</button>';
                html += '<button class="btn-remove" onclick="deleteEventTimer(\'' + escapeForOnclick(t.id) + '\')">🗑</button>';
                html += '</div>';
                html += '</div>';
            }
            list.innerHTML = html;
        } else {
            list.innerHTML = '<div class="empty-state">Нет таймеров</div>';
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;
        list.innerHTML = '<div class="empty-state">❌ Ошибка</div>';
    }
}

async function createEventTimer() {
    if (timerCreatePending_ && clientScopeCurrent_(timerCreatePending_)) return;
    const scope = beginClientTask_('timers:createEventTimer',{});
    const draft = timerCreateDraft_(), canonical = timerCreateCanonical_(draft);
    const snapshot = canonical;
    const msg = document.getElementById('adminTimersMessage');

    if (!draft.name || !draft.time || !Number.isInteger(draft.dayOfWeek) || draft.dayOfWeek < 0 || draft.dayOfWeek > 6) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Заполните корректные поля таймера'; msg.style.display = 'block'; }
        return;
    }
    if (draft.type === 'biweekly' && !draft.baseDate) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Укажите базовую дату'; msg.style.display = 'block'; }
        return;
    }

    const pending = timerCreatePending_ = captureClientScope_();
    try {
        const user = String(currentUser || '').trim();
        if (!user) throw new Error('Требуется войти в аккаунт');
        const journalKey = timerCreateJournalKey_(user), entries = timerCreateJournal_(journalKey);
        let entry = entries.find(item => item.canonical === canonical);
        if (!entry) {
            if (entries.length && !confirm('Есть неподтверждённый таймер. Сверьте список таймеров перед созданием другого. Продолжить?')) return;
            if (entries.length >= 30) throw new Error('Слишком много неподтверждённых таймеров: требуется сверка');
            entry = {id:timerCreateUuid_(), canonical};
            entries.push(entry);
            localStorage.setItem(journalKey, JSON.stringify(entries));
        }
        const r = await apiRequest({
            action: 'createEventTimer', requestId: entry.id,
            name: draft.name, time: draft.time, dayOfWeek: draft.dayOfWeek,
            isBiweekly: draft.type === 'biweekly', baseDate: draft.type === 'biweekly' ? draft.baseDate : '',
            createdBy: user, role: currentRole
        }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!res.success) throw new Error(res.message || 'Ошибка сервера');
        if (res.requestId !== entry.id || typeof res.id !== 'string' || !res.id.startsWith('TIMER_' + entry.id + '_')) throw new Error('Сервер подтвердил другой ID таймера; проверьте список');

        const remaining = timerCreateJournal_(journalKey).filter(item => item.id !== entry.id);
        if (remaining.length) localStorage.setItem(journalKey, JSON.stringify(remaining));
        else localStorage.removeItem(journalKey);
        const unchanged = timerCreateCanonical_(timerCreateDraft_()) === snapshot;
        if (unchanged) document.getElementById('newTimerName').value = '';
        if (msg) {
            msg.className = 'message success';
            msg.innerText = '✅ ' + (res.message || 'Таймер создан') + (unchanged ? '' : ' Новые изменения в форме ещё не сохранены.');
            msg.style.display = 'block';
        }
        loadAdminTimers();
        loadEventTimers();
    } catch (e) {
        if (!clientScopeCurrent_(scope) || isClientScopeError_(e)) return;
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ ' + (e.message || 'Ошибка') + '; при неизвестном результате повторите исходное намерение с тем же ID.'; msg.style.display = 'block'; }
    } finally {
        if (timerCreatePending_ === pending) timerCreatePending_ = null;
        if (clientScopeCurrent_(scope) && msg) msg.style.display = 'block';
    }
}

function openEditTimerModal(id, name, time, dayOfWeek, isBiweekly, baseDate, active) {
    invalidateClientTask_('timers:saveEditTimer');
    document.getElementById('editTimerId').value = id;
    document.getElementById('editTimerName').value = name;
    document.getElementById('editTimerTime').value = time;
    document.getElementById('editTimerDayOfWeek').value = dayOfWeek;
    document.getElementById('editTimerType').value = isBiweekly ? 'biweekly' : 'weekly';
    document.getElementById('editTimerBaseDate').value = baseDate || '';
    document.getElementById('editTimerActive').checked = active;
    toggleEditTimerBiweekly();
    
    const msg = document.getElementById('editTimerMessage');
    if (msg) { msg.style.display = 'none'; msg.className = 'message'; }
    
    document.getElementById('editTimerModal').classList.remove('hidden');
}

function closeEditTimerModal() {
    invalidateClientTask_('timers:saveEditTimer');
    document.getElementById('editTimerModal').classList.add('hidden');
}

function toggleEditTimerBiweekly() {
    const type = document.getElementById('editTimerType').value;
    const row = document.getElementById('editTimerBiweeklyRow');
    if (row) row.style.display = type === 'biweekly' ? 'flex' : 'none';
}

async function saveEditTimer() {
    const scope = beginClientTask_('timers:saveEditTimer',{});
    if (!isOpenClientModal_('editTimerModal')) return;
    const id = document.getElementById('editTimerId').value;
    const name = document.getElementById('editTimerName').value.trim();
    const time = document.getElementById('editTimerTime').value;
    const dayOfWeek = Number(document.getElementById('editTimerDayOfWeek').value);
    const type = document.getElementById('editTimerType').value;
    const baseDate = document.getElementById('editTimerBaseDate').value;
    const active = document.getElementById('editTimerActive').checked;
    const msg = document.getElementById('editTimerMessage');
    
    if (!name || !time) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Заполните все поля'; msg.style.display = 'block'; }
        return;
    }
    
    try {
        const r = await apiRequest({
                action: 'updateEventTimer',
                id: id,
                name: name,
                time: time,
                dayOfWeek: dayOfWeek,
                isBiweekly: type === 'biweekly',
                baseDate: type === 'biweekly' ? baseDate : '',
                active: active,
                role: currentRole
            }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('editTimerModal')) return;
        
        if (msg) {
            if (res.success) {
                msg.className = 'message success';
                msg.innerText = '✅ ' + res.message;
                msg.style.display = 'block';
                setTimeout(function() { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('editTimerModal')) return;
                    closeEditTimerModal();
                    loadAdminTimers();
                    loadEventTimers();
                }, 1000);
            } else {
                msg.className = 'message error';
                msg.innerText = '❌ ' + res.message;
                msg.style.display = 'block';
            }
        }
    } catch (e) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('editTimerModal')) return;
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; msg.style.display = 'block'; }
    }
}

async function deleteEventTimer(id) {
    const scope = captureClientScope_({});
    if (!confirm('Удалить таймер?')) return;
    try {
        const r = await apiRequest({
                action: 'deleteEventTimer',
                id: id,
                deletedBy: currentUser,
                role: currentRole
            }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) {
            alert('✅ ' + res.message);
            loadAdminTimers();
            loadEventTimers();
        } else {
            alert('❌ ' + res.message);
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;
        alert('❌ Ошибка: ' + e.message);
    }
}

// ============================================================
// 🖱️ ОБРАБОТЧИКИ ФОРМЫ СОЗДАНИЯ
// ============================================================

(function initTimerFormHandlers() {
    function attachHandler() {
        const typeSelect = document.getElementById('newTimerType');
        if (typeSelect) {
            typeSelect.addEventListener('change', function() {
                const group = document.getElementById('newTimerBaseDateGroup');
                if (group) group.style.display = this.value === 'biweekly' ? 'block' : 'none';
            });
        }
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachHandler);
    } else {
        attachHandler();
    }
})();
