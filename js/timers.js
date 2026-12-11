// ============================================================
// ⏰ ТАЙМЕРЫ МЕРОПРИЯТИЙ — ПОЛНАЯ ВЕРСИЯ
// ============================================================

const DAYS_OF_WEEK = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const DAYS_OF_WEEK_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

let eventTimersData = [];
let eventTimersInterval = null;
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

async function loadEventTimers() {
    const scope = beginClientTask_('timers:loadEventTimers',{});
    const container = document.getElementById('eventTimersContainer');
    if (!container) return;
    
    // Загружаем настройки параллельно
    await loadTimerSettings();
    if (!clientScopeCurrent_(scope)) return;
    
    try {
        const r = await apiRequest({ action: 'getEventTimers' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        
        if (res.success && res.timers && res.timers.length > 0) {
            eventTimersData = res.timers.filter(function(t) { return t.active !== false; });
            renderEventTimers();
            startEventTimersUpdate();
        } else {
            container.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-dim);grid-column:1/-1;">Нет активных таймеров</div>';
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;
        console.error('Ошибка загрузки таймеров:', e);
        container.innerHTML = '<div style="text-align:center;padding:20px;color:var(--danger);grid-column:1/-1;">❌ Ошибка загрузки</div>';
    }
}

function startEventTimersUpdate() {
    const scope = captureClientScope_();
    if (eventTimersInterval) clearInterval(eventTimersInterval);
    eventTimersInterval = setInterval(function() {
        if (!clientScopeCurrent_(scope)) { stopEventTimersUpdate(); return; }
        renderEventTimers();
    }, 1000);
}

function stopEventTimersUpdate() {
    invalidateClientTask_('timers:loadEventTimers');
    if (eventTimersInterval) {
        clearInterval(eventTimersInterval);
        eventTimersInterval = null;
    }
}

// ============================================================
// 🧮 РАСЧЁТ СЛЕДУЮЩЕГО СОБЫТИЯ (ИСПРАВЛЕНО)
// ============================================================

function calculateNextEvent(timer) {
    const now = new Date();
    const timeParts = timer.time.split(':');
    const hours = Number(timeParts[0]);
    const minutes = Number(timeParts[1]);
    const targetDay = timer.dayOfWeek;
    
    if (timer.isBiweekly && timer.baseDate) {
        // 🔁 ДВУХНЕДЕЛЬНЫЕ ТАЙМЕРЫ
        const baseDate = new Date(timer.baseDate + 'T00:00:00');
        
        // Находим первое событие (базовая дата + время)
        let firstEvent = new Date(baseDate);
        firstEvent.setHours(hours, minutes, 0, 0);
        
        // Если базовая дата не совпадает с нужным днём недели — корректируем
        let safety = 0;
        while (firstEvent.getDay() !== targetDay && safety < 8) {
            firstEvent.setDate(firstEvent.getDate() + 1);
            safety++;
        }
        
        // Если первое событие уже прошло — ищем следующее
        if (firstEvent <= now) {
            const msPerTwoWeeks = 14 * 24 * 60 * 60 * 1000;
            const periodsPassed = Math.floor((now - firstEvent) / msPerTwoWeeks);
            let nextEvent = new Date(firstEvent);
            nextEvent.setDate(nextEvent.getDate() + (periodsPassed + 1) * 14);
            nextEvent.setHours(hours, minutes, 0, 0);
            
            // Страховка: если всё ещё в прошлом
            if (nextEvent <= now) {
                nextEvent.setDate(nextEvent.getDate() + 14);
            }
            
            return nextEvent;
        }
        
        return firstEvent;
    } else {
        // 📅 ЕЖЕНЕДЕЛЬНЫЕ ТАЙМЕРЫ
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let daysUntil = targetDay - today.getDay();
        
        if (daysUntil < 0) daysUntil += 7;
        
        const nextDate = new Date(today);
        nextDate.setDate(nextDate.getDate() + daysUntil);
        nextDate.setHours(hours, minutes, 0, 0);
        
        if (nextDate <= now) {
            nextDate.setDate(nextDate.getDate() + 7);
        }
        
        return nextDate;
    }
}

// ============================================================
// 🎯 ОПРЕДЕЛЕНИЕ СТАТУСА ТАЙМЕРА (ИСПРАВЛЕНО)
// ============================================================

function getTimerStatus(timer, now) {
    const nextEvent = calculateNextEvent(timer);
    const eventDurationMs = (timerSettings.eventDurationMinutes || 120) * 60 * 1000;
    
    // 🟢 ПРОВЕРКА: ИДЁТ ЛИ СОБЫТИЕ СЕЙЧАС?
    if (now >= nextEvent && now < new Date(nextEvent.getTime() + eventDurationMs)) {
        return {
            status: 'active',
            nextEvent: nextEvent,
            endsAt: new Date(nextEvent.getTime() + eventDurationMs)
        };
    }
    
    // 🔴 ПРОВЕРКА: БЫЛО ЛИ СОБЫТИЕ СЕГОДНЯ И УЖЕ ПРОШЛО?
    const timeParts = timer.time.split(':');
    const hours = Number(timeParts[0]);
    const minutes = Number(timeParts[1]);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEvent = new Date(today);
    todayEvent.setHours(hours, minutes, 0, 0);
    const todayEventEnd = new Date(todayEvent.getTime() + eventDurationMs);
    
    if (todayEvent.getDay() === timer.dayOfWeek && 
        now >= todayEventEnd && 
        now < new Date(today.getTime() + 24 * 60 * 60 * 1000)) {
        return {
            status: 'passed',
            nextEvent: nextEvent
        };
    }
    
    // 🔵 ИНАЧЕ: ОЖИДАНИЕ
    return {
        status: 'upcoming',
        nextEvent: nextEvent
    };
}

// ============================================================
// 🎨 РЕНДЕРИНГ ТАЙМЕРОВ (С УЧЁТОМ НАСТРОЕК)
// ============================================================

function renderEventTimers() {
    const container = document.getElementById('eventTimersContainer');
    if (!container || eventTimersData.length === 0) return;
    
    const now = new Date();
    let html = '';
    
    // Добавляем статус к каждому таймеру
    const timersWithStatus = eventTimersData.map(function(t) {
        const statusInfo = getTimerStatus(t, now);
        return Object.assign({}, t, statusInfo);
    });
    
    // Фильтрация прошедших (если отключено в настройках)
    let filteredTimers = timersWithStatus;
    if (!timerSettings.showPassedTimers) {
        filteredTimers = timersWithStatus.filter(function(t) { return t.status !== 'passed'; });
    }
    
    // Сортировка
    if (timerSettings.sortActiveFirst) {
        filteredTimers.sort(function(a, b) {
            const statusOrder = { active: 0, upcoming: 1, passed: 2 };
            if (statusOrder[a.status] !== statusOrder[b.status]) {
                return statusOrder[a.status] - statusOrder[b.status];
            }
            return a.nextEvent - b.nextEvent;
        });
    } else {
        filteredTimers.sort(function(a, b) { return a.nextEvent - b.nextEvent; });
    }
    
    for (let idx = 0; idx < filteredTimers.length; idx++) {
        const timer = filteredTimers[idx];
        const statusClass = 'status-' + timer.status;
        const statusLabel = timer.status === 'active' ? '🟢 ИДЁТ' : (timer.status === 'passed' ? '🔴 ПРОШЛО' : '🔵 ОЖИДАНИЕ');
        const statusBadgeClass = timer.status;
        
        const countdown = timer.status === 'active'
            ? getTimeUntil(timer.endsAt, now)
            : getTimeUntil(timer.nextEvent, now);
        
        const countdownLabel = timer.status === 'active' ? 'До окончания:' : 'До начала:';
        
        const nextDateStr = timer.nextEvent.toLocaleDateString('ru-RU', {
            weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
        });
        
        html += '<div class="event-timer-card ' + statusClass + '">';
        html += '<div class="event-timer-header">';
        html += '<div class="event-timer-name">' + escapeHtml(timer.name) + '</div>';
        html += '<div class="event-timer-status-badge ' + statusBadgeClass + '">' + statusLabel + '</div>';
        html += '</div>';
        
        html += '<div class="event-timer-schedule">';
        html += '<span class="schedule-icon">📅</span>';
        html += '<span class="schedule-day">' + DAYS_OF_WEEK[timer.dayOfWeek] + '</span>';
        html += '<span class="schedule-time">' + escapeHtml(timer.time) + '</span>';
        if (timer.isBiweekly) {
            html += '<span class="schedule-biweekly">2 нед.</span>';
        }
        html += '</div>';
        
        html += '<div class="event-timer-countdown">';
        html += '<div class="countdown-label">' + countdownLabel + '</div>';
        html += '<div class="countdown-value">' + countdown + '</div>';
        html += '<div class="countdown-next">📆 ' + nextDateStr + '</div>';
        html += '</div>';
        
        html += '<div class="event-timer-footer">';
        html += '<span>🔁 ' + (timer.isBiweekly ? 'Каждые 2 недели' : 'Еженедельно') + '</span>';
        html += '</div>';
        
        html += '</div>';
    }
    
    container.innerHTML = html;
}

function getTimeUntil(targetDate, now) {
    const diff = targetDate - now;
    if (diff <= 0) return '00:00:00';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    if (hours >= 24) {
        const days = Math.floor(hours / 24);
        const remainHours = hours % 24;
        return days + 'д ' + String(remainHours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
    }
    
    return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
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
                const t = res.timers[i];
                const typeLabel = t.isBiweekly ? '🔁 Каждые 2 недели' : '📅 Еженедельно';
                const statusBadge = t.active !== false
                    ? '<span style="color:var(--success);font-size:8px;">✅ Активен</span>'
                    : '<span style="color:var(--text-dim);font-size:8px;">⚠️ Скрыт</span>';
                
                html += '<div style="background:var(--bg-soft);border:1px solid var(--border);border-left:4px solid var(--accent);padding:8px;border-radius:var(--radius-sm);margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">';
                html += '<div style="flex:1;">';
                html += '<div style="font-family:var(--font-display);font-size:12px;font-weight:700;color:var(--text-main);margin-bottom:3px;">⏰ ' + escapeHtml(t.name) + ' ' + statusBadge + '</div>';
                html += '<div style="font-size:10px;color:var(--text-dim);">';
                html += '🕐 ' + escapeHtml(t.time) + ' | ';
                html += '📅 ' + DAYS_OF_WEEK[t.dayOfWeek] + ' | ';
                html += typeLabel;
                if (t.isBiweekly && t.baseDate) {
                    html += ' | 📆 от ' + escapeHtml(t.baseDate);
                }
                html += '</div>';
                html += '<div style="font-size:9px;color:var(--text-dim);margin-top:2px;">👤 ' + escapeHtml(t.createdBy || '—') + ' | 📅 ' + escapeHtml(t.createdAt) + '</div>';
                html += '</div>';
                html += '<div style="display:flex;gap:4px;">';
                html += '<button class="btn-edit" style="width:auto;margin-top:0;padding:3px 6px;" onclick="openEditTimerModal(\'' + escapeForOnclick(t.id) + '\',\'' + escapeForOnclick(t.name) + '\',\'' + escapeForOnclick(t.time) + '\',' + t.dayOfWeek + ',' + (t.isBiweekly ? 'true' : 'false') + ',\'' + escapeForOnclick(t.baseDate || '') + '\',' + (t.active !== false) + ')">✎</button>';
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
