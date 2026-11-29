// ============================================================
// 🔔 УВЕДОМЛЕНИЯ И 📨 ПОЧТА (v18)
// ============================================================

let notificationPollingInterval = null;
let unreadMailCount = 0;

// ---------- Опрос ----------

function startNotificationPolling() {
    if (notificationPollingInterval) clearInterval(notificationPollingInterval);
    notificationPollingInterval = setInterval(loadNotifications, NOTIFICATION_POLL_INTERVAL);
    loadNotifications();
}

async function loadNotifications() {
    const res = await api({ action: 'getNotifications' });
    if (!res.success) return;

    // Бейдж уведомлений
    const badge = document.getElementById('notificationBadge');
    const count = res.unreadCount || 0;
    if (badge) {
        if (count > 0) { badge.classList.remove('hidden'); badge.innerText = count > 99 ? '99+' : count; }
        else badge.classList.add('hidden');
    }

    // Новые записи с прошлого опроса — toast + браузерное уведомление + звук
    if (res.notifications) {
        for (const n of res.notifications) {
            if (!knownNotificationIds.has(n.id) && !n.isRead) {
                knownNotificationIds.add(n.id);
                // при первом опросе после входа не шумим: knownNotificationIds пуст,
                // поэтому добавляем сразу и звук не играем для «старых» непрочитанных
                if (lastNotificationCount === 0 && count === res.notifications.filter(function(x) { return !x.isRead; }).length) continue;
                showToast(n.title + ': ' + n.message, n.type === 'success' ? 'success' : 'system');
                playNotificationSound(n.type);
                showBrowserNotification(n);
            } else {
                knownNotificationIds.add(n.id);
            }
        }
        lastNotificationCount = count;
    }

    // Непрочитанная почта (сервер мог прислать письмо)
    await refreshMailBadge();
}

async function refreshMailBadge() {
    const res = await api({ action: 'getMail' });
    if (!res.success) return;
    const unread = (res.mail || []).filter(function(m) { return !m.isRead; }).length;
    const badge = document.getElementById('mailBadge');
    if (badge) {
        if (unread > 0) { badge.classList.remove('hidden'); badge.innerText = unread; }
        else badge.classList.add('hidden');
    }
}

// ---------- Модалка уведомлений ----------

function openNotificationsModal() {
    openModal('notificationsModal');
    renderNotificationsList();
}

async function renderNotificationsList() {
    const l = document.getElementById('notificationsList');
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getNotifications' });
    if (!res.success) { l.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }
    const list = res.notifications || [];
    if (!list.length) { l.innerHTML = '<div class="empty-state">Уведомлений нет</div>'; return; }

    const icons = { dkp: '💰', auction: '🔨', guild: '🏰', queue: '📦', mail: '📨', system: '⚙', success: '✅' };
    let html = '';
    for (const n of list) {
        html += '<div class="notification-item' + (n.isRead ? '' : ' unread') + '" onclick="handleNotificationClick(\'' +
            escapeForOnclick(n.id) + '\')">';
        html += '<span class="notification-icon">' + (icons[n.type] || '🔔') + '</span>';
        html += '<div style="flex:1;">';
        html += '<div class="notification-title">' + escapeHtml(n.title) + '</div>';
        html += '<div class="notification-text">' + escapeHtml(n.message) + '</div>';
        html += '<div class="history-meta">' + escapeHtml(fmtDate(n.createdAt)) + '</div>';
        html += '</div>';
        if (!n.isRead) html += '<span class="unread-dot">●</span>';
        html += '</div>';
    }
    l.innerHTML = html;
}

async function handleNotificationClick(id) {
    const res = await api({ action: 'markNotificationRead', notificationId: id });
    if (res.success) renderNotificationsList();
}

async function markAllNotificationsRead() {
    const res = await api({ action: 'markAllRead' });
    if (res.success) { showToast('Все уведомления прочитаны', 'success'); renderNotificationsList(); loadNotifications(); }
    else showToast(res.message || 'Ошибка', 'error');
}

// ---------- Модалка почты ----------

function openMailModal() {
    openModal('mailModal');
    renderMailList();
}

async function renderMailList() {
    const l = document.getElementById('mailList');
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Загрузка...</div>';
    const res = await api({ action: 'getMail' });
    if (!res.success) { l.innerHTML = '<div class="empty-state">Ошибка</div>'; return; }
    const list = res.mail || [];
    if (!list.length) { l.innerHTML = '<div class="empty-state">Писем нет</div>'; return; }

    let html = '';
    for (const m of list) {
        html += '<div class="notification-item' + (m.isRead ? '' : ' unread') + '" onclick="openMailDetail(\'' + escapeForOnclick(m.id) + '\')">';
        html += '<span class="notification-icon">📨</span>';
        html += '<div style="flex:1;">';
        html += '<div class="notification-title">' + escapeHtml(m.subject) + '</div>';
        html += '<div class="notification-text">От ' + escapeHtml(m.from) + '</div>';
        html += '<div class="history-meta">' + escapeHtml(fmtDate(m.createdAt)) + '</div>';
        html += '</div>';
        if (!m.isRead) html += '<span class="unread-dot">●</span>';
        html += '</div>';
    }
    l.innerHTML = html;
}

async function openMailDetail(mailId) {
    const res = await api({ action: 'getMail' });
    if (!res.success) return;
    const m = (res.mail || []).find(function(x) { return x.id === mailId; });
    if (!m) return;
    if (!m.isRead) await api({ action: 'markMailRead', mailId: mailId });
    openGenericModal('📨 ' + escapeHtml(m.subject),
        '<div class="info-hint">От: ' + escapeHtml(m.from) + ' · ' + escapeHtml(fmtDate(m.createdAt)) + '</div>' +
        '<div style="white-space:pre-wrap;font-size:12px;line-height:1.5;">' + escapeHtml(m.body) + '</div>' +
        '<div class="form-actions"><button class="btn btn-primary" onclick="closeModal(\'genericModal\');openMailModal();openMailCompose(\'' +
        escapeForOnclick(m.from) + '\')">↩ Ответить</button></div>');
    renderMailList();
    refreshMailBadge();
}

function openMailCompose(to) {
    openGenericModal('✉ Новое письмо',
        '<div class="form-group"><label>Кому (позывной)</label><input type="text" id="mailTo" maxlength="20" value="' + escapeHtml(to || '') + '"></div>' +
        '<div class="form-group"><label>Тема</label><input type="text" id="mailSubject" maxlength="100"></div>' +
        '<div class="form-group"><label>Сообщение</label><textarea id="mailBody" rows="6" maxlength="2000"></textarea></div>' +
        '<div class="form-actions"><button class="btn btn-primary" onclick="handleSendMail()">📨 Отправить</button></div>');
}

async function handleSendMail() {
    const to = document.getElementById('mailTo').value.trim();
    const subject = document.getElementById('mailSubject').value.trim();
    const body = document.getElementById('mailBody').value.trim();
    if (!to || !subject || !body) { showToast('Заполните все поля', 'error'); return; }
    const res = await api({ action: 'sendMail', to: to, subject: subject, body: body });
    if (res.success) { showToast(res.message, 'success'); closeModal('genericModal'); }
    else showToast(res.message || 'Ошибка', 'error');
}
