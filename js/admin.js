// ============================================================
// 👥 ПОЛЬЗОВАТЕЛИ АДМИН
// ============================================================

async function loadPendingPlayers() {
    const scope = beginClientTask_('admin:loadPendingPlayers',{});
    try {
        const r = await apiRequest({ action: 'getPendingPlayers' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const l = document.getElementById('pendingPlayersList');
        if (!l) return;
        if (res.success && res.players.length > 0) {
            let html = '';
            for (let i = 0; i < res.players.length; i++) {
                const p = res.players[i];
                html += '<div class="player-card"><div class="player-card-header"><div class="player-nick">' + escapeHtml(p.nickname) + '</div><div class="action-buttons"><button class="btn-approve" onclick="approvePlayer(\'' + escapeForOnclick(p.nickname) + '\')">✓</button><button class="btn-reject" onclick="rejectPlayer(\'' + escapeForOnclick(p.nickname) + '\')">✕</button></div></div><div class="data-grid"><div class="data-item"><div class="data-label">БМ</div><div class="data-value">' + escapeHtml(String(p.bm)) + '</div></div><div class="data-item"><div class="data-label">Уровень</div><div class="data-value">' + escapeHtml(String(p.level)) + '</div></div><div class="data-item"><div class="data-label">Профессия</div><div class="data-value">' + escapeHtml(p.profession) + '</div></div></div></div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Нет</div>';
    } catch (e) { if (!clientScopeCurrent_(scope)) return; console.error(e); }
}

async function approvePlayer(n) {
    const scope = captureClientScope_({});
    try {
        const r = await apiRequest({ action: 'approvePlayer', nickname: n }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadPendingPlayers(); }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

async function rejectPlayer(n) {
    const scope = captureClientScope_({});
    try {
        const r = await apiRequest({ action: 'rejectPlayer', nickname: n }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadPendingPlayers(); }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

async function loadAllUsers() {
    const scope = beginClientTask_('admin:loadAllUsers',{});
    if (currentRole !== 'Админ' && currentRole !== 'Модератор') return;
    try {
        const r = await apiRequest({ action: 'getAllUsers' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const l = document.getElementById('usersList');
        if (!l) return;
        if (res.success && res.users.length > 0) {
            let html = '';
            for (let i = 0; i < res.users.length; i++) {
                const u = res.users[i];
                const rc = u.role === 'Админ' ? 'admin' : (u.role === 'Модератор' ? 'mod' : (u.role === 'Гость' ? 'guest' : 'player'));
                const isSelf = u.nickname === currentUser;
                const isBanned = u.status === 'banned';
                const isGuest = u.role === 'Гость';
                let rb = '';
                if (currentRole === 'Админ' && !isSelf) {
                    if (u.role !== 'Админ') rb += '<button class="btn-role btn-role-admin" onclick="setUserRole(\'' + escapeForOnclick(u.nickname) + '\',\'Админ\')">⬆ Админ</button>';
                    if (u.role !== 'Модератор' && u.role !== 'Гость') rb += '<button class="btn-role btn-role-mod" onclick="setUserRole(\'' + escapeForOnclick(u.nickname) + '\',\'Модератор\')">⬆ Мод</button>';
                    if (u.role !== 'Игрок' && u.role !== 'Гость') rb += '<button class="btn-role btn-role-player" onclick="setUserRole(\'' + escapeForOnclick(u.nickname) + '\',\'Игрок\')">⬇ Игрок</button>';
                    if (isGuest) rb += '<button class="btn-role btn-role-player" onclick="setUserRole(\'' + escapeForOnclick(u.nickname) + '\',\'Игрок\')">⬆ Игрок</button>';
                }
                let db = '';
                if (!isSelf) {
                    if (currentRole === 'Админ') {
                        if (isBanned) db += '<button class="btn-unban" onclick="unbanUser(\'' + escapeForOnclick(u.nickname) + '\')">✅ Разбан</button>';
                        else if (u.role === 'Игрок' || u.role === 'Гость') db += '<button class="btn-ban" onclick="openBanModal(\'' + escapeForOnclick(u.nickname) + '\')">🚫 Бан</button>';
                        db += '<button class="btn-remove" onclick="deleteUser(\'' + escapeForOnclick(u.nickname) + '\')">🗑</button>';
                    } else if (currentRole === 'Модератор' && u.role === 'Игрок') db = '<button class="btn-remove" onclick="requestUserDeletion(\'' + escapeForOnclick(u.nickname) + '\')">🗑 Запрос</button>';
                } else rb = '<span style="color:var(--text-dim);font-size:9px;font-style:italic;">Вы</span>';
                let statusBadge = '';
                if (isBanned) statusBadge = '<span class="user-status-badge banned">🚫 Забанен</span>';
                else if (isGuest) statusBadge = '<span class="user-status-badge guest">👁 Гость</span>';
                else statusBadge = '<span class="user-status-badge active">✅ Активен</span>';
                const cardClass = isBanned ? 'banned' : (isGuest ? 'guest' : '');
                const ei = u.email ? ' | 📧 ' + escapeHtml(u.email) : '';
                html += '<div class="player-card ' + cardClass + '"><div class="player-card-header"><div><span class="player-nick">' + escapeHtml(u.nickname) + '</span><span class="user-role-tag ' + rc + '">' + escapeHtml(u.role) + '</span>' + statusBadge + '</div><div class="action-buttons">' + rb + db + '</div></div><div style="color:var(--text-dim);font-size:9px;">' + escapeHtml(u.date || '—') + ei + '</div></div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Нет</div>';
        const ds = document.getElementById('deletionRequestsSection');
        if (ds) { if (currentRole === 'Админ') { ds.style.display = 'block'; loadDeletionRequests(); } else ds.style.display = 'none'; }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

async function setUserRole(n, r) {
    const scope = captureClientScope_({});
    if (currentRole !== 'Админ') { alert('Только админ!'); return; }
    if (!confirm('"' + n + '" → "' + r + '"?')) return;
    try {
        const rs = await apiRequest({ action: 'setUserRole', nickname: n, newRole: r }, scope);
        const res = await rs.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadAllUsers(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

async function deleteUser(n) {
    const scope = captureClientScope_({});
    if (!confirm('Удалить "' + n + '"?')) return;
    try {
        const r = await apiRequest({ action: 'deleteUser', nickname: n, requestedBy: currentUser, role: currentRole }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadAllUsers(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

async function requestUserDeletion(n) {
    const scope = captureClientScope_({});
    if (!confirm('Запросить удаление "' + n + '"?')) return;
    try {
        const r = await apiRequest({ action: 'deleteUser', nickname: n, requestedBy: currentUser, role: currentRole }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) alert('✅ ' + res.message);
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

async function loadDeletionRequests() {
    const scope = beginClientTask_('admin:loadDeletionRequests',{});
    try {
        const r = await apiRequest({ action: 'getDeletionRequests' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const l = document.getElementById('deletionRequestsList');
        if (!l) return;
        if (res.success && res.requests.length > 0) {
            let html = '';
            for (let i = 0; i < res.requests.length; i++) {
                const q = res.requests[i];
                html += '<div class="player-card"><div class="player-card-header"><div><div class="player-nick">🗑️ ' + escapeHtml(q.nickname) + '</div><div style="font-size:9px;color:var(--text-dim);margin-top:1px;">От: ' + escapeHtml(q.requestedBy) + ' | ' + escapeHtml(q.date) + '</div></div><div class="action-buttons"><button class="btn-approve" onclick="approveDeletion(\'' + escapeForOnclick(q.id) + '\')">✓</button><button class="btn-reject" onclick="rejectDeletion(\'' + escapeForOnclick(q.id) + '\')">✕</button></div></div></div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Нет заявок</div>';
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

async function approveDeletion(id) {
    const scope = captureClientScope_({});
    if (!confirm('Подтвердить удаление?')) return;
    try {
        const r = await apiRequest({ action: 'approveDeletion', requestId: id, approvedBy: currentUser }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadDeletionRequests(); loadAllUsers(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

async function rejectDeletion(id) {
    const scope = captureClientScope_({});
    if (!confirm('Отклонить?')) return;
    try {
        const r = await apiRequest({ action: 'rejectDeletion', requestId: id }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadDeletionRequests(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

async function loadAuctionDeletionRequests() {
    const scope = beginClientTask_('admin:loadAuctionDeletionRequests',{});
    if (currentRole !== 'Админ') return;
    try {
        const r = await apiRequest({ action: 'getAuctionDeletionRequests' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const s = document.getElementById('auctionDeletionRequestsSection');
        const l = document.getElementById('auctionDeletionRequestsList');
        if (!s || !l) return;
        if (res.success && res.requests && res.requests.length > 0) {
            s.style.display = 'block';
            let html = '';
            for (let i = 0; i < res.requests.length; i++) {
                const q = res.requests[i];
                const info = q.auctionInfo || {};
                html += '<div class="player-card"><div class="player-card-header"><div><div class="player-nick">🗑️ Аукцион #' + (info.number || '?') + ': ' + escapeHtml(info.name || 'Неизвестно') + '</div><div style="font-size:9px;color:var(--text-dim);margin-top:1px;">Победитель: ' + escapeHtml(info.winner || '—') + ' | От: ' + escapeHtml(q.requestedBy) + '</div></div><div class="action-buttons"><button class="btn-approve" onclick="approveAuctionDeletion(\'' + escapeForOnclick(q.id) + '\')">✓</button><button class="btn-reject" onclick="rejectAuctionDeletion(\'' + escapeForOnclick(q.id) + '\')">✕</button></div></div></div>';
            }
            l.innerHTML = html;
        } else {
            if (currentRole === 'Админ') s.style.display = 'block';
            l.innerHTML = '<div class="empty-state">Нет заявок</div>';
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

async function approveAuctionDeletion(id) {
    const scope = captureClientScope_({});
    if (!confirm('Подтвердить удаление?')) return;
    try {
        const r = await apiRequest({ action: 'approveAuctionDeletion', requestId: id }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadAuctionDeletionRequests(); loadCompletedAuctions(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

async function rejectAuctionDeletion(id) {
    const scope = captureClientScope_({});
    if (!confirm('Отклонить?')) return;
    try {
        const r = await apiRequest({ action: 'rejectAuctionDeletion', requestId: id }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadAuctionDeletionRequests(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

function openBanModal(nickname) { invalidateClientTask_('admin:confirmBanUser'); 
    document.getElementById('banNickname').value = nickname;
    document.getElementById('banNicknameDisplay').innerText = nickname;
    document.getElementById('banReason').value = '';
    document.getElementById('banModal').classList.remove('hidden');
}

function closeBanModal() { invalidateClientTask_('admin:confirmBanUser');  document.getElementById('banModal').classList.add('hidden'); }

async function confirmBanUser() {
    const scope = beginClientTask_('admin:confirmBanUser',{});
    if (!isOpenClientModal_('banModal')) return;
    const nickname = document.getElementById('banNickname').value;
    const reason = document.getElementById('banReason').value.trim();
    if (!confirm('Заблокировать ' + nickname + '?')) return;
    try {
        const r = await apiRequest({ action: 'banUser', nickname: nickname, reason: reason || 'Не указана', bannedBy: currentUser, role: currentRole }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('banModal')) return;
        if (res.success) { alert('✅ ' + res.message); closeBanModal(); loadAllUsers(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('banModal')) return; alert('❌ Ошибка'); }
}

async function unbanUser(nickname) {
    const scope = captureClientScope_({});
    if (!confirm('Разблокировать ' + nickname + '?')) return;
    try {
        const r = await apiRequest({ action: 'unbanUser', nickname: nickname, unbannedBy: currentUser, role: currentRole }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadAllUsers(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка'); }
}

// ============================================================
// 🎯 МЕРОПРИЯТИЯ АДМИН
// ============================================================

async function loadAdminEvents() {
    const scope = beginClientTask_('admin:loadAdminEvents',{});
    try {
        const r = await apiRequest({ action: 'getEvents' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const l = document.getElementById('adminEventsList');
        if (!l) return;
        if (res.success && res.events.length > 0) {
            allEvents = res.events;
            let html = '';
            for (let i = 0; i < res.events.length; i++) {
                const e = res.events[i];
                html += '<div class="event-card"><div style="display:flex;align-items:center;gap:8px;flex:1;"><div id="eventIcon_' + escapeHtml(e.id) + '" class="icon-preview" onclick="openIconModal(\'event\',\'' + escapeForOnclick(e.id) + '\',\'' + escapeForOnclick(e.name) + '\')"><span class="icon-placeholder">...</span></div><div class="event-info"><div class="event-name">' + escapeHtml(e.name) + '</div><div class="event-meta">' + escapeHtml(e.createdBy || '—') + ' | ' + escapeHtml(e.date) + ' | <span style="color:var(--dkp);font-weight:700;">💰 ' + e.dkp + ' DKP</span></div></div></div><div class="event-dkp">+' + e.dkp + '</div><div class="action-buttons"><button class="btn-edit" onclick="openEditEventModal(\'' + escapeForOnclick(e.id) + '\',\'' + escapeForOnclick(e.name) + '\',' + e.dkp + ')" style="width:auto;margin-top:0;">✎ Изм.</button><button class="btn-edit" onclick="openIconModal(\'event\',\'' + escapeForOnclick(e.id) + '\',\'' + escapeForOnclick(e.name) + '\')" style="width:auto;margin-top:0;">🖼</button><button class="btn-remove" onclick="openDeleteEventModal(\'' + escapeForOnclick(e.id) + '\',\'' + escapeForOnclick(e.name) + '\')" style="padding:4px 8px;">🗑</button></div></div>';
            }
            l.innerHTML = html;
            for (let i = 0; i < res.events.length; i++) loadEventIcon(res.events[i].id);
        } else l.innerHTML = '<div class="empty-state">Нет мероприятий</div>';
    } catch (e) { if (!clientScopeCurrent_(scope)) return; console.error(e); }
}

async function loadEventIcon(id) {
    const scope = beginClientTask_('admin:eventIcon:'+id,{});
    try {
        const r = await apiRequest({ action: 'getEventIcon', eventId: id }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const c = document.getElementById('eventIcon_' + id);
        if (c && res.success && res.iconData) c.innerHTML = '<img src="' + safeImageAttribute(res.iconData) + '" style="width:100%;height:100%;object-fit:cover;">';
        else if (c) c.innerHTML = '<span class="icon-placeholder">Нет</span>';
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

let adminEventCreatePending_ = null, adminEventEditPending_ = null;

function newEventDraft_() {
    return JSON.stringify([document.getElementById('newEventName').value, document.getElementById('newEventDkp').value]);
}

function eventCreateJournalKey_(user) { return 'rf_event_create_v18:' + String(user).trim().toLowerCase(); }
function eventCreateUuidV18_() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
    const bytes = globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function'
        ? globalThis.crypto.getRandomValues(new Uint8Array(16)) : null;
    if (bytes) {
        bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
        return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const v = Math.floor(Math.random() * 16);
        return (c === 'x' ? v : ((v & 3) | 8)).toString(16);
    });
}
function eventCreateJournal_(key) {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    try {
        const entries = JSON.parse(raw);
        if (Array.isArray(entries) && entries.length <= 30 && entries.every(e =>
            e && typeof e.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(e.id) &&
            typeof e.canonical === 'string' && e.canonical.length <= 1000)) return entries;
    } catch (_) {}
    throw new Error('Повреждён журнал мероприятий. Проверьте список перед повтором.');
}

async function addEvent(e) {
    e.preventDefault();
    if (adminEventCreatePending_ && clientScopeCurrent_(adminEventCreatePending_)) return;
    const scope = beginClientTask_('admin:addEvent');
    const n = document.getElementById('newEventName').value.trim();
    const d = document.getElementById('newEventDkp').value;
    const amount = Number(d);
    const m = document.getElementById('adminEventsMessage');
    if (!n || !String(d).trim() || n.length > 200 || !Number.isFinite(amount) || amount < 0 || amount > 1000000000) {
        if (m) { m.className = 'message error'; m.innerText = 'Введите название и допустимое значение DKP'; m.style.display = 'block'; }
        return;
    }
    const snapshot = newEventDraft_();
    const pending = adminEventCreatePending_ = captureClientScope_();
    let unchanged = false, afterSave;
    try {
        const user = String(currentUser);
        const journalKey = eventCreateJournalKey_(user);
        const canonical = JSON.stringify(['addEvent', n, amount]);
        const entries = eventCreateJournal_(journalKey);
        let entry = entries.find(e => e.canonical === canonical);
        if (!entry) {
            if (entries.length && !confirm('Есть неподтверждённое мероприятие. Сверьте список перед созданием другого. Продолжить?')) return;
            if (entries.length >= 30) throw new Error('Слишком много неподтверждённых мероприятий: нужна сверка');
            entry = {id:eventCreateUuidV18_(),canonical};
            entries.push(entry);
            // Persist before the request; an unknown outcome must retain this ID.
            localStorage.setItem(journalKey, JSON.stringify(entries));
        }
        const r = await apiRequest({action:'addEvent',name:n,dkp:amount,createdBy:user,requestId:entry.id}, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) {
            if (res.requestId !== entry.id || res.eventId !== 'EVT_' + entry.id) {
                throw new Error('Сервер подтвердил другой ID; проверьте список мероприятий');
            }
            // Do not discard other unknown writes from the same account.
            const rest = eventCreateJournal_(journalKey).filter(item => item.id !== entry.id);
            if (rest.length) localStorage.setItem(journalKey, JSON.stringify(rest));
            else localStorage.removeItem(journalKey);
            unchanged = newEventDraft_() === snapshot;
            if (m) { m.className = 'message success'; m.innerText = '✅ ' + (res.message || 'Мероприятие создано') + (unchanged ? '' : ' Новые изменения в форме ещё не сохранены.'); m.style.display = 'block'; }
            if (unchanged) { document.getElementById('newEventName').value = ''; document.getElementById('newEventDkp').value = ''; }
            afterSave = newEventDraft_();
            setTimeout(function() {
                if (!clientScopeCurrent_(scope)) return;
                loadAdminEvents();
                loadEventsForSelect();
                if (m && unchanged && newEventDraft_() === afterSave) m.style.display = 'none';
            }, 800);
        } else if (m) { m.className = 'message error'; m.innerText = '❌ ' + (res.message || 'Запись не подтверждена; проверьте список перед повтором'); m.style.display = 'block'; }
    } catch (err) {
        if (!clientScopeCurrent_(scope)) return;
        if (m) { m.className = 'message error'; m.innerText = '❌ ' + (err.message || 'Ошибка') + '. Если результат неизвестен, проверьте список и повторите без изменения полей.'; m.style.display = 'block'; }
    } finally { if (adminEventCreatePending_ === pending) adminEventCreatePending_ = null; }
}

let currentEditEventId = null;

function openEditEventModal(id, n, d) { invalidateClientTask_('admin:saveEventEdit'); 
    currentEditEventId = id;
    document.getElementById('editEventId').innerText = id;
    document.getElementById('editEventName').value = n;
    document.getElementById('editEventDkp').value = d;
    const m = document.getElementById('editEventMessage');
    if (m) m.style.display = 'none';
    document.getElementById('editEventModal').classList.remove('hidden');
}

function closeEditEventModal() { invalidateClientTask_('admin:saveEventEdit');  document.getElementById('editEventModal').classList.add('hidden'); currentEditEventId = null; }

async function saveEventEdit() {
    if (adminEventEditPending_ && clientScopeCurrent_(adminEventEditPending_)) return;
    const scope = beginClientTask_('admin:saveEventEdit',{});
    if (!isOpenClientModal_('editEventModal')) return;
    if (!currentEditEventId) return;
    const nn = document.getElementById('editEventName').value.trim();
    const nd = document.getElementById('editEventDkp').value;
    const m = document.getElementById('editEventMessage');
    if (!nn) { if (m) { m.className = 'message error'; m.innerText = 'Введите название'; m.style.display = 'block'; } return; }
    const readDraft = () => JSON.stringify([currentEditEventId, document.getElementById('editEventName').value, document.getElementById('editEventDkp').value]);
    const snapshot = readDraft();
    const unchanged = () => {
        if (readDraft() === snapshot) return true;
        if (m) { m.innerText = '✅ Отправленные данные сохранены. Новые изменения в форме ещё не сохранены.'; m.style.display = 'block'; }
        return false;
    };
    const pending = adminEventEditPending_ = captureClientScope_();
    try {
        const r = await apiRequest({ action: 'updateEvent', eventId: currentEditEventId, newName: nn, newDkp: Number(nd) }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('editEventModal')) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ ' + res.message; m.style.display = 'block'; if (unchanged()) setTimeout(function() { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('editEventModal') || !unchanged()) return; closeEditEventModal(); loadAdminEvents(); loadEventsForSelect(); }, 1500); }
            else { m.className = 'message error'; m.innerText = '❌ ' + res.message; m.style.display = 'block'; }
        }
    } catch (e) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('editEventModal')) return; if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка'; m.style.display = 'block'; } }
    finally { if (adminEventEditPending_ === pending) adminEventEditPending_ = null; }
}

let currentDeleteEventId = null, currentDeleteEventName = null;

function openDeleteEventModal(id, n) { invalidateClientTask_('admin:confirmDeleteEvent'); 
    currentDeleteEventId = id;
    currentDeleteEventName = n;
    document.getElementById('deleteEventId').innerText = id;
    document.getElementById('deleteEventName').innerText = n;
    document.getElementById('deleteEventRelated').checked = true;
    document.getElementById('deleteEventRevertDkp').checked = false;
    const rw = document.getElementById('revertWarning');
    if (rw) rw.style.display = 'none';
    document.getElementById('deleteEventModal').classList.remove('hidden');
}

function closeDeleteEventModal() { invalidateClientTask_('admin:confirmDeleteEvent');  document.getElementById('deleteEventModal').classList.add('hidden'); currentDeleteEventId = null; currentDeleteEventName = null; }

async function confirmDeleteEvent() {
    const scope = beginClientTask_('admin:confirmDeleteEvent',{});
    if (!isOpenClientModal_('deleteEventModal')) return;
    if (!currentDeleteEventId) return;
    const dr = document.getElementById('deleteEventRelated').checked;
    const rd = document.getElementById('deleteEventRevertDkp').checked;
    if (!confirm('Удалить "' + currentDeleteEventName + '"?')) return;
    try {
        const r = await apiRequest({ action: 'deleteEventWithHistory', eventId: currentDeleteEventId, deleteRelated: dr, revertDkp: rd }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('deleteEventModal')) return;
        if (res.success) { alert('✅ ' + res.message); closeDeleteEventModal(); loadAdminEvents(); loadEventsForSelect(); loadEventStats(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('deleteEventModal')) return; alert('❌ Ошибка'); }
}

// ============================================================
// 🖼️ ИКОНКИ
// ============================================================

function openIconModal(t, id, n) { invalidateClientTask_('admin:iconPreview'); invalidateClientTask_('admin:handleIconFileSelect'); invalidateClientTask_('admin:deleteCurrentIcon'); 
    currentIconType = t; currentIconId = id; currentIconName = n;
    const m = document.getElementById('iconModal');
    const ti = document.getElementById('iconModalTitle');
    const sh = document.getElementById('iconSizeHint');
    const p = document.getElementById('iconPreview');
    if (t === 'event') { if (ti) ti.innerHTML = '🎯 ' + escapeHtml(n); if (sh) sh.innerText = '300×150 px'; }
    else if (t === 'skill') { if (ti) ti.innerHTML = '🎯 ' + escapeHtml(n); if (sh) sh.innerText = '56×56 px'; }
    else if (t === 'profession') { if (ti) ti.innerHTML = '🎭 ' + escapeHtml(n); if (sh) sh.innerText = '56×56 px'; }
    else { if (ti) ti.innerHTML = '⚔ ' + escapeHtml(n); if (sh) sh.innerText = '56×56 px'; }
    if (p) p.innerHTML = '<div style="color:var(--text-dim);">Загрузка...</div>';
    if (m) m.classList.remove('hidden');
    loadIconPreview(t, currentIconId);
}

function closeIconModal() { invalidateClientTask_('admin:iconPreview'); invalidateClientTask_('admin:handleIconFileSelect'); invalidateClientTask_('admin:deleteCurrentIcon'); 
    const m = document.getElementById('iconModal');
    if (m) m.classList.add('hidden');
    currentIconType = null; currentIconId = null; currentIconName = null;
}

async function loadIconPreview(t, id) {
    const scope = beginClientTask_('admin:iconPreview',{});
    if (!isOpenClientModal_('iconModal')) return;
    const p = document.getElementById('iconPreview');
    if (!p) return;
    try {
        let r;
        if (t === 'event') r = await apiRequest({ action: 'getEventIcon', eventId: id }, scope);
        else if (t === 'skill') r = await apiRequest({ action: 'getSkillIcon', skillName: id }, scope);
        else if (t === 'profession') r = await apiRequest({ action: 'getProfessionIcon', profession: id }, scope);
        else r = await apiRequest({ action: 'getItemIcon', itemId: id }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return;
        if (currentIconType !== t || currentIconId !== id) return;
        if (res.success && res.iconData) {
            const sz = t === 'event' ? '200px' : '70px';
            p.innerHTML = '<img src="' + safeImageAttribute(res.iconData) + '" alt="icon" style="max-width:' + sz + ';border-radius:3px;">';
        } else p.innerHTML = '<div style="color:var(--text-dim);">Нет иконки</div>';
    } catch (e) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return; if (currentIconType === t && currentIconId === id) p.innerHTML = '<div style="color:var(--danger);">Ошибка</div>'; }
}

async function handleIconFileSelect(e) {
    const scope = beginClientTask_('admin:handleIconFileSelect',{});
    if (!isOpenClientModal_('iconModal')) return;
    const f = e.target.files[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { alert('Выберите изображение'); return; }
    const targetType = currentIconType, targetId = currentIconId;
    if (!targetType || !targetId) return;
    const rd = new FileReader();
    rd.onload = async function(ev) {
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return;
        try {
            const b = ev.target.result;
            const sz = targetType === 'event' ? { width: 300, height: 150 } : { width: 56, height: 56 };
            const c = await compressIconImage(b, sz);
            if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return;
            if (currentIconType !== targetType || currentIconId !== targetId) return;
            let r;
            if (targetType === 'event') r = await apiRequest({ action: 'saveEventIcon', eventId: targetId, iconData: c }, scope);
            else if (targetType === 'skill') r = await apiRequest({ action: 'saveSkillIcon', skillName: targetId, iconData: c }, scope);
            else if (targetType === 'profession') r = await apiRequest({ action: 'saveProfessionIcon', profession: targetId, iconData: c }, scope);
            else r = await apiRequest({ action: 'saveItemIcon', itemId: targetId, iconData: c }, scope);
            const res = await r.json();
            if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return;
            if (res.success) {
                alert('Сохранено!');
                if (currentIconType === targetType && currentIconId === targetId) loadIconPreview(targetType, targetId);
                if (targetType === 'event') loadAdminEvents();
                else if (targetType === 'skill') loadAdminSkills();
                else if (targetType === 'profession') { loadProfessionIconsAdmin(); loadAllProfessionIcons(); }
                else loadAdminItems();
            } else alert('Ошибка: ' + res.message);
        } catch (err) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return; alert('Ошибка: ' + err.message); }
    };
    rd.readAsDataURL(f);
    e.target.value = '';
}

function compressIconImage(b, sz) {
    return new Promise(function(resolve) {
        const i = new Image();
        i.onload = function() {
            const c = document.createElement('canvas');
            c.width = sz.width; c.height = sz.height;
            c.getContext('2d').drawImage(i, 0, 0, sz.width, sz.height);
            resolve(c.toDataURL('image/jpeg', 0.85));
        };
        i.onerror = function() { resolve(b); };
        i.src = b;
    });
}

async function deleteCurrentIcon() {
    const scope = beginClientTask_('admin:deleteCurrentIcon',{});
    if (!isOpenClientModal_('iconModal')) return;
    if (!confirm('Удалить иконку?')) return;
    const targetType = currentIconType, targetId = currentIconId;
    if (!targetType || !targetId) return;
    try {
        let r;
        if (targetType === 'event') r = await apiRequest({ action: 'deleteEventIcon', eventId: targetId }, scope);
        else if (targetType === 'skill') r = await apiRequest({ action: 'deleteSkillIcon', skillName: targetId }, scope);
        else if (targetType === 'profession') r = await apiRequest({ action: 'deleteProfessionIcon', profession: targetId }, scope);
        else r = await apiRequest({ action: 'deleteItemIcon', itemId: targetId }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return;
        if (res.success) {
            alert('Удалена!');
            if (currentIconType === targetType && currentIconId === targetId) closeIconModal();
            if (targetType === 'event') loadAdminEvents();
            else if (targetType === 'skill') loadAdminSkills();
            else if (targetType === 'profession') { loadProfessionIconsAdmin(); loadAllProfessionIcons(); }
            else loadAdminItems();
        } else alert('Ошибка: ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope) || !isOpenClientModal_('iconModal')) return; alert('Ошибка: ' + e.message); }
}

async function loadProfessionIconsAdmin() {
    const l = document.getElementById('professionIconsList');
    if (!l) return;
    const ps = ['Демолишер', 'Арбитр', 'Каратель', 'Фантом', 'Дредноут', 'Сайфер', 'Техник', 'Инфорсер'];
    const de = { 'Демолишер': '🔨', 'Арбитр': '⚖', 'Каратель': '⚔', 'Фантом': '👻', 'Дредноут': '🛡', 'Сайфер': '🎯', 'Техник': '🔧', 'Инфорсер': '💥' };
    let html = '';
    for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        const ic = allProfessionIcons[p];
        html += '<div class="admin-skill-item"><div style="display:flex;align-items:center;gap:8px;flex:1;"><div class="icon-preview-small" id="profIcon_' + p.replace(/\s/g, '_') + '" onclick="openIconModal(\'profession\',\'' + escapeForOnclick(p) + '\',\'' + escapeForOnclick(p) + '\')" style="border:2px solid var(--accent);">';
        if (ic) html += '<img src="' + safeImageAttribute(ic) + '" style="width:100%;height:100%;object-fit:cover;">';
        else html += '<span style="font-size:18px;">' + de[p] + '</span>';
        html += '</div><div><span class="admin-skill-name">' + escapeHtml(p) + '</span>';
        if (ic) html += '<span class="admin-skill-tag" style="background:var(--success-soft);color:var(--success);border-color:var(--success);">Есть</span>';
        else html += '<span class="admin-skill-tag">По умолч.</span>';
        html += '</div></div><div style="display:flex;gap:4px;"><button class="btn-edit" onclick="openIconModal(\'profession\',\'' + escapeForOnclick(p) + '\',\'' + escapeForOnclick(p) + '\')" style="width:auto;margin-top:0;">🖼 Изменить</button>';
        if (ic) html += '<button class="btn-remove" onclick="deleteProfessionIcon(\'' + escapeForOnclick(p) + '\')">✕</button>';
        html += '</div></div>';
    }
    l.innerHTML = html;
}

async function deleteProfessionIcon(p) {
    const scope = captureClientScope_({});
    if (!confirm('Удалить иконку "' + p + '"?')) return;
    try {
        const r = await apiRequest({ action: 'deleteProfessionIcon', profession: p }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ Удалена'); loadProfessionIconsAdmin(); loadAllProfessionIcons(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка: ' + e.message); }
}

// ============================================================
// 🖼️ ФОН САЙТА
// ============================================================

async function loadSiteBackgroundSettings() {
    const scope = beginClientTask_('admin:loadSiteBackgroundSettings',{});
    const p = document.getElementById('bgPreview');
    if (!p) return;
    try {
        const r = await apiRequest({ action: 'getSiteBackground' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success && res.backgroundImage) {
            p.style.backgroundImage = 'url(' + res.backgroundImage + ')';
            p.style.borderStyle = 'solid';
            p.style.borderColor = 'var(--success)';
            p.innerText = '';
        } else {
            p.style.backgroundImage = 'none';
            p.style.borderStyle = 'dashed';
            p.innerText = 'Нет фона';
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return;}
}

async function uploadSiteBackground() {
    const scope = beginClientTask_('admin:uploadSiteBackground',{});
    const fi = document.getElementById('bgFileInput');
    const m = document.getElementById('bgSettingsMessage');
    if (!fi || !fi.files[0]) { if (m) { m.className = 'message error'; m.innerText = '❌ Выберите файл'; m.style.display = 'block'; } return; }
    const f = fi.files[0];
    if (!f.type.startsWith('image/')) { if (m) { m.className = 'message error'; m.innerText = '❌ Выберите изображение'; m.style.display = 'block'; } return; }
    if (f.size > 5 * 1024 * 1024) { if (m) { m.className = 'message error'; m.innerText = '❌ Файл > 5 МБ'; m.style.display = 'block'; } return; }
    if (m) { m.innerText = '⏳ Загрузка...'; m.className = 'message'; m.style.display = 'block'; }
    const rd = new FileReader();
    rd.onload = async function(e) {
        if (!clientScopeCurrent_(scope)) return;
        try {
            const compressed = await compressImage(e.target.result, 1920, 0.85);
            if (!clientScopeCurrent_(scope)) return;
            if (!compressed || compressed.length < 100) { if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка обработки'; m.style.display = 'block'; } return; }
            const r = await apiRequest({ action: 'saveSiteBackground', imageData: compressed, role: currentRole }, scope);
            const res = await r.json();
            if (!clientScopeCurrent_(scope)) return;
            if (m) {
                if (res.success) { m.className = 'message success'; m.innerText = '✅ ' + res.message; m.style.display = 'block'; fi.value = ''; loadSiteBackgroundSettings(); loadSiteBackground(); setTimeout(function() { if (!clientScopeCurrent_(scope)) return; m.style.display = 'none'; }, 2000); }
                else { m.className = 'message error'; m.innerText = '❌ ' + res.message; m.style.display = 'block'; }
            }
        } catch (err) { if (!clientScopeCurrent_(scope)) return; if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка: ' + err.message; m.style.display = 'block'; } }
    };
    rd.readAsDataURL(f);
}

async function deleteSiteBackground() {
    const scope = captureClientScope_({});
    if (!confirm('Удалить фон?')) return;
    const m = document.getElementById('bgSettingsMessage');
    try {
        const r = await apiRequest({ action: 'deleteSiteBackground', role: currentRole }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (m) {
            if (res.success) {
                m.className = 'message success'; m.innerText = '✅ ' + res.message; m.style.display = 'block';
                document.body.style.removeProperty('--site-bg-image');
                document.body.classList.remove('has-bg-image');
                loadSiteBackgroundSettings(); loadSiteBackground();
                setTimeout(function() { if (!clientScopeCurrent_(scope)) return; m.style.display = 'none'; }, 2000);
            } else { m.className = 'message error'; m.innerText = '❌ ' + res.message; m.style.display = 'block'; }
        }
    } catch (e) { if (!clientScopeCurrent_(scope)) return; if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка: ' + e.message; m.style.display = 'block'; } }
}

// ============================================================
// 📝 ЛОГ ДЕЙСТВИЙ
// ============================================================

let actionLogShowHistory89 = false;
let actionLogNextOffset89 = 0;
let adminAuditOffset89 = 0;
function toggleActionLogHistory89(){
    actionLogShowHistory89 = !actionLogShowHistory89;
    const btn=document.getElementById('actionLogHistoryToggle89');
    if(btn)btn.textContent=actionLogShowHistory89?'📄 Только новые':'📚 Вся история';
    loadActionLog();
}
async function loadAdminAudit89(offset=0){
    const scope=beginClientTask_('admin:loadAdminAudit89',{});
    try{
        const r=await apiRequest({action:'getAdminAudit89',offset,limit:40},scope),res=await r.json();
        if(!clientScopeCurrent_(scope))return;
        const target=document.getElementById('adminAuditList89');
        if(!target)return;
        if(!res.success){target.textContent=res.message||'Ошибка загрузки журнала';return;}
        const rows=Array.isArray(res.entries)?res.entries:[];
        target.innerHTML=rows.length?rows.map(v=>'<div class="log-item"><span class="log-date">'+escapeHtml(v.at||'')+'</span><div><b>'+escapeHtml(v.action||'')+'</b> — '+escapeHtml(v.actor||'')+' ('+escapeHtml(v.outcome||'')+')</div><div class="log-details">'+escapeHtml(v.target||'')+'</div></div>').join(''):'<div class="empty-state">Записей пока нет</div>';
        adminAuditOffset89=Number.isSafeInteger(res.nextOffset)?res.nextOffset:0;
        const more=document.getElementById('adminAuditMore89');if(more)more.disabled=!adminAuditOffset89;
    }catch(e){if(!clientScopeCurrent_(scope))return;const el=document.getElementById('adminAuditList89');if(el)el.textContent='Ошибка загрузки: '+e.message;}
}

async function loadActionLog(offset=0) {
    const scope = beginClientTask_('admin:loadActionLog',{});
    try {
        const r = await apiRequest({ action: 'getActionLog', limit: 200, offset, includeHistory: actionLogShowHistory89 }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        const l = document.getElementById('actionLogList');
        if (!l) return;
        const older=document.getElementById('actionLogOlder89');
        if(!res.success){l.textContent=res.message||'Ошибка загрузки';if(older)older.disabled=true;return;}
        actionLogNextOffset89=Number.isSafeInteger(res.nextOffset)?res.nextOffset:0;
        if(older)older.disabled=!actionLogNextOffset89;
        if (res.success && res.logs && res.logs.length > 0) {
            let html = '';
            for (let i = 0; i < res.logs.length; i++) {
                const log = res.logs[i];
                html += '<div class="log-item"><span class="log-date">' + escapeHtml(log.date) + '</span><div><span class="log-action">' + escapeHtml(log.action) + '</span> — <span class="log-user">' + escapeHtml(log.user) + '</span></div>';
                if (log.details) html += '<div class="log-details">' + escapeHtml(log.details) + '</div>';
                html += '</div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Лог пуст</div>';
    } catch (e) { if (!clientScopeCurrent_(scope)) return; console.error(e); }
}

async function clearActionLog() {
    const scope = captureClientScope_({});
    if (!confirm('Скрыть старые записи из текущего просмотра? Все записи останутся в истории.')) return;
    try {
        const r = await apiRequest({ action: 'clearActionLog' }, scope);
        const res = await r.json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success) { alert('✅ ' + res.message); loadActionLog(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(scope)) return; alert('❌ Ошибка: ' + e.message); }
}

// ============================================================
// 📋 СПИСКИ "У КОГО НЕТ"
// ============================================================

async function loadMissingItemNames() {
    const scope = beginClientTask_('admin:loadMissingItemNames',{});
    invalidateClientTask_('admin:loadMissingList');
    const ty = document.getElementById('missingItemType').value;
    const ns = document.getElementById('missingItemName');
    if (!ns) return;
    try {
        if (ty === 'skill') {
            const r = await apiRequest({ action: 'getSkills' }, scope);
            const res = await r.json();
            if (!clientScopeCurrent_(scope) || document.getElementById('missingItemType').value !== ty) return;
            if (res.success) {
                let html = '<option value="">— Выберите навык —</option>';
                for (let i = 0; i < res.skills.length; i++) html += '<option value="' + escapeHtml(res.skills[i].name) + '">' + escapeHtml(res.skills[i].name) + '</option>';
                ns.innerHTML = html;
            }
        } else {
            const r = await apiRequest({ action: 'getItems' }, scope);
            const res = await r.json();
            if (!clientScopeCurrent_(scope) || document.getElementById('missingItemType').value !== ty) return;
            if (res.success) {
                let html = '<option value="">— Выберите предмет —</option>';
                for (let i = 0; i < res.items.length; i++) html += '<option value="' + escapeHtml(res.items[i].name) + '">' + escapeHtml(res.items[i].name) + ' (' + escapeHtml(res.items[i].section) + ')</option>';
                ns.innerHTML = html;
            }
        }
    } catch (e) { if (!clientScopeCurrent_(scope) || document.getElementById('missingItemType').value !== ty) return; console.error(e); }
}

async function loadMissingList() {
    const scope = beginClientTask_('admin:loadMissingList',{});
    if (!isFeatureEnabled('missingLists')) return;
    const ty = document.getElementById('missingItemType').value;
    const nm = document.getElementById('missingItemName').value;
    const r = document.getElementById('missingListResult');
    if (!nm) { if (r) r.innerHTML = '<div class="empty-state">Выберите элемент</div>'; return; }
    if (r) r.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    try {
        const res = await (await apiRequest({ action: 'getMissingItems', itemType: ty, itemName: nm }, scope)).json();
        if (!clientScopeCurrent_(scope) || document.getElementById('missingItemType').value !== ty || document.getElementById('missingItemName').value !== nm) return;
        if (res.success) {
            if (res.missing.length === 0) { if (r) r.innerHTML = '<div class="empty-state">✅ У всех есть "' + escapeHtml(nm) + '"</div>'; }
            else {
                let html = '<div style="margin-bottom:8px;font-size:11px;color:var(--text-dim);">У ' + res.missing.length + ' из ' + res.total + ' игроков нет "' + escapeHtml(nm) + '":</div>';
                for (let i = 0; i < res.missing.length; i++) html += '<div class="missing-player"><span class="nick">' + renderPlayerNickWithBioColor(res.missing[i], null, true, true) + '</span></div>';
                if (r) r.innerHTML = html;
            }
        } else if (r) r.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>';
    } catch (e) { if (!clientScopeCurrent_(scope) || document.getElementById('missingItemType').value !== ty || document.getElementById('missingItemName').value !== nm) return; if (r) r.innerHTML = '<div class="empty-state">❌ Ошибка</div>'; }
}

// ============================================================
// 📤 ЭКСПОРТ ДАННЫХ
// ============================================================

async function exportData(ty) {
    const scope = beginClientTask_('admin:export',{});
    if (!isFeatureEnabled('dataExport')) { alert('Функция выключена'); return; }
    const r = document.getElementById('exportResult');
    if (r) r.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Генерация...</div>';
    if (ty === 'guilds') {
        try {
            const res = await (await apiRequest({ action: 'getGuilds' }, scope)).json();
            if (!clientScopeCurrent_(scope)) return;
            if (res.success && res.guilds) {
                let csv = 'ID;Название;Лидер;Описание;Иконка;Создана;Казна DKP;Участников;Общий рейтинг\n';
                for (const g of res.guilds) csv += g.id + ';' + g.name + ';' + g.leader + ';' + (g.description || '').replace(/;/g, ',') + ';' + g.icon + ';' + g.createdAt + ';' + g.dkp + ';' + g.membersCount + ';' + g.totalRating + '\n';
                const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = 'rf_export_guilds_' + new Date().toISOString().split('T')[0] + '.csv';
                document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
                if (r) r.innerHTML = '<div class="message success" style="display:block;">✅ Файл скачан!</div>';
                setTimeout(function() { if (!clientScopeCurrent_(scope)) return; if (r) r.innerHTML = ''; }, 3000);
            } else if (r) r.innerHTML = '<div class="message error" style="display:block;">❌ Нет гильдий</div>';
        } catch (e) { if (!clientScopeCurrent_(scope)) return; if (r) r.innerHTML = '<div class="message error" style="display:block;">❌ Ошибка</div>'; }
        return;
    }
    try {
        const res = await (await apiRequest({ action: 'exportData', type: ty }, scope)).json();
        if (!clientScopeCurrent_(scope)) return;
        if (res.success && res.csv && r) {
            const blob = new Blob(['\uFEFF' + res.csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'rf_export_' + ty + '_' + new Date().toISOString().split('T')[0] + '.csv';
            document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
            r.innerHTML = '<div class="message success" style="display:block;">✅ Файл ' + ty + '.csv скачан!</div>';
            setTimeout(function() { if (!clientScopeCurrent_(scope)) return; r.innerHTML = ''; }, 3000);
        } else if (r) r.innerHTML = '<div class="message error" style="display:block;">❌ ' + escapeHtml(res.message || 'Ошибка') + '</div>';
    } catch (e) { if (!clientScopeCurrent_(scope)) return; if (r) r.innerHTML = '<div class="message error" style="display:block;">❌ Ошибка</div>'; }
}

// ============================================================
// 🖼️ МОДАЛЬНОЕ ОКНО ИЗОБРАЖЕНИЙ
// ============================================================

function openImageModal(u) {
    const img = document.getElementById('modalImage');
    if (img) img.src = u;
    const m = document.getElementById('imageModal');
    if (m) m.classList.remove('hidden');
}

function closeImageModal() {
    const m = document.getElementById('imageModal');
    if (m) m.classList.add('hidden');
}
