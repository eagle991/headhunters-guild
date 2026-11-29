// ============================================================
// ⏰ ТАЙМЕРЫ — НОВАЯ ВЕРСИЯ
// ============================================================

let eventTimersData = [];
let eventTimersInterval = null;

async function loadEventTimers() {
    try {
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'getEventTimers' }),
            redirect: 'follow'
        });
        const res = await r.json();
        if (res.success) {
            eventTimersData = res.timers || [];
            renderEventTimers();
            startEventTimersUpdate();
        }
    } catch (e) {
        console.error('Ошибка загрузки таймеров:', e);
    }
}

function startEventTimersUpdate() {
    if (eventTimersInterval) clearInterval(eventTimersInterval);
    eventTimersInterval = setInterval(renderEventTimers, 1000);
}

function stopEventTimersUpdate() {
    if (eventTimersInterval) {
        clearInterval(eventTimersInterval);
        eventTimersInterval = null;
    }
}

function getNextOccurrence(startDateTime, recurrence) {
    const start = new Date(startDateTime);
    if (isNaN(start.getTime())) return null;
    const now = new Date();
    if (recurrence === 'none' || !recurrence) return start > now ? start : null;

    let next = new Date(start);
    while (next <= now) {
        if (recurrence === 'daily') next.setDate(next.getDate() + 1);
        else if (recurrence === 'weekly') next.setDate(next.getDate() + 7);
        else if (recurrence === 'biweekly') next.setDate(next.getDate() + 14);
        else break;
    }
    return next;
}

function formatCountdown(ms) {
    if (ms <= 0) return 'Сейчас';
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    if (d > 0) return d + 'д ' + h + 'ч';
    if (h > 0) return h + 'ч ' + String(m).padStart(2, '0') + 'м';
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function renderEventTimers() {
    const container = document.getElementById('eventTimersContainer');
    if (!container) return;

    const now = new Date();
    const activeTimers = eventTimersData.filter(t => t.active);

    if (activeTimers.length === 0) {
        container.innerHTML = '<div class="empty-state">Нет активных таймеров</div>';
        return;
    }

    let html = '';
    for (let i = 0; i < activeTimers.length; i++) {
        const t = activeTimers[i];
        const next = getNextOccurrence(t.startDateTime, t.recurrence);
        if (!next) continue;

        const ms = next - now;
        const isNow = ms <= 0 && ms > -3600000;
        const statusClass = isNow ? 'status-active' : 'status-upcoming';
        const recLabel = { daily: 'Каждый день', weekly: 'Каждую неделю', biweekly: 'Каждые 2 недели', none: 'Однократно' }[t.recurrence] || '';

        html += '<div class="event-timer-card ' + statusClass + '">';
        html += '<div class="event-timer-header">';
        html += '<div class="event-timer-name">⏰ ' + escapeHtml(t.name) + '</div>';
        html += '</div>';
        html += '<div class="event-timer-countdown">';
        html += '<div class="countdown-value">' + formatCountdown(ms) + '</div>';
        html += '<div class="countdown-next">' + recLabel + '</div>';
        html += '</div>';
        html += '</div>';
    }

    container.innerHTML = html || '<div class="empty-state">Нет предстоящих событий</div>';
}

async function loadAdminTimers() {
    const list = document.getElementById('adminTimersList');
    if (!list) return;
    list.innerHTML = '<div style="text-align:center;padding:12px;color:var(--accent);">Загрузка...</div>';

    try {
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'getEventTimers' }),
            redirect: 'follow'
        });
        const res = await r.json();
        if (!res.success) { list.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }

        eventTimersData = res.timers || [];
        if (eventTimersData.length === 0) {
            list.innerHTML = '<div class="empty-state">Нет таймеров</div>';
            return;
        }

        let html = '';
        for (let i = 0; i < eventTimersData.length; i++) {
            const t = eventTimersData[i];
            const recLabel = { daily: 'Каждый день', weekly: 'Каждую неделю', biweekly: 'Каждые 2 недели', none: 'Однократно' }[t.recurrence] || t.recurrence;
            const dt = t.startDateTime ? new Date(t.startDateTime).toLocaleString('ru-RU') : '—';
            html += '<div class="player-card">';
            html += '<div class="player-card-header">';
            html += '<div class="player-nick">' + escapeHtml(t.name) + '</div>';
            html += '<div class="action-buttons">';
            html += '<button class="btn-edit" onclick="openEditTimerModal(\'' + escapeForOnclick(t.id) + '\')">✎</button>';
            html += '<button class="btn-remove" onclick="deleteEventTimer(\'' + escapeForOnclick(t.id) + '\')">✕</button>';
            html += '</div></div>';
            html += '<div style="font-size:10px;color:var(--text-dim);">' + dt + ' • ' + recLabel + (t.active ? '' : ' • Выкл') + '</div>';
            html += '</div>';
        }
        list.innerHTML = html;
    } catch (e) {
        list.innerHTML = '<div class="empty-state">Ошибка</div>';
    }
}

async function createEventTimer() {
    const name = document.getElementById('newTimerName').value.trim();
    const startDateTime = document.getElementById('newTimerStart').value;
    const recurrence = document.getElementById('newTimerRecurrence').value;
    const msg = document.getElementById('adminTimersMessage');

    if (!name || !startDateTime) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Заполните название и дату'; msg.style.display = 'block'; }
        return;
    }

    try {
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'createEventTimer',
                name: name,
                startDateTime: new Date(startDateTime).toISOString(),
                recurrence: recurrence,
                createdBy: currentUser,
                role: currentRole
            }),
            redirect: 'follow'
        });
        const res = await r.json();
        if (msg) {
            if (res.success) {
                msg.className = 'message success';
                msg.innerText = '✅ ' + res.message;
                document.getElementById('newTimerName').value = '';
                loadAdminTimers();
                loadEventTimers();
            } else {
                msg.className = 'message error';
                msg.innerText = '❌ ' + res.message;
            }
            msg.style.display = 'block';
            setTimeout(() => { msg.style.display = 'none'; }, 3000);
        }
    } catch (e) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; msg.style.display = 'block'; }
    }
}

function openEditTimerModal(id) {
    const t = eventTimersData.find(x => x.id === id);
    if (!t) return;

    document.getElementById('editTimerId').value = id;
    document.getElementById('editTimerName').value = t.name;
    if (t.startDateTime) {
        const d = new Date(t.startDateTime);
        document.getElementById('editTimerStart').value = d.toISOString().slice(0, 16);
    }
    document.getElementById('editTimerRecurrence').value = t.recurrence || 'none';
    document.getElementById('editTimerActive').checked = t.active;

    const msg = document.getElementById('editTimerMessage');
    if (msg) msg.style.display = 'none';
    document.getElementById('editTimerModal').classList.remove('hidden');
}

function closeEditTimerModal() {
    document.getElementById('editTimerModal').classList.add('hidden');
}

async function saveEditTimer() {
    const id = document.getElementById('editTimerId').value;
    const name = document.getElementById('editTimerName').value.trim();
    const startDateTime = document.getElementById('editTimerStart').value;
    const recurrence = document.getElementById('editTimerRecurrence').value;
    const active = document.getElementById('editTimerActive').checked;
    const msg = document.getElementById('editTimerMessage');

    if (!name || !startDateTime) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Заполните поля'; msg.style.display = 'block'; }
        return;
    }

    try {
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'updateEventTimer',
                id: id,
                name: name,
                startDateTime: new Date(startDateTime).toISOString(),
                recurrence: recurrence,
                active: active,
                role: currentRole
            }),
            redirect: 'follow'
        });
        const res = await r.json();
        if (msg) {
            if (res.success) {
                msg.className = 'message success';
                msg.innerText = '✅ ' + res.message;
                msg.style.display = 'block';
                setTimeout(() => { closeEditTimerModal(); loadAdminTimers(); loadEventTimers(); }, 1000);
            } else {
                msg.className = 'message error';
                msg.innerText = '❌ ' + res.message;
                msg.style.display = 'block';
            }
        }
    } catch (e) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; msg.style.display = 'block'; }
    }
}

async function deleteEventTimer(id) {
    if (!confirm('Удалить таймер?')) return;
    try {
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'deleteEventTimer', id: id, role: currentRole }),
            redirect: 'follow'
        });
        const res = await r.json();
        if (res.success) {
            loadAdminTimers();
            loadEventTimers();
        } else alert('❌ ' + res.message);
    } catch (e) {
        alert('❌ Ошибка');
    }
}
