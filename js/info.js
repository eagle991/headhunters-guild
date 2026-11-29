// ============================================================
// ℹ️ СТРАНИЦА ИНФО (ЭТАП 4 — через API.call)
// ============================================================

async function loadInfoContent() {
    const display = document.getElementById('infoContentDisplay');
    const editBtn = document.getElementById('infoEditBtn');
    const updatedBy = document.getElementById('infoUpdatedBy');
    const updatedAt = document.getElementById('infoUpdatedAt');
    if (!display) return;

    if (editBtn) editBtn.style.display = (currentRole === 'Админ') ? 'inline-block' : 'none';
    display.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';

    const res = await API.silent('getInfoContent');

    if (res.success) {
        display.innerHTML = renderMarkdown(res.content);
        if (updatedBy) updatedBy.innerText = '👤 ' + (res.updatedBy || 'Система');
        if (updatedAt) updatedAt.innerText = '📅 ' + (res.updatedAt || 'Никогда');
    } else {
        display.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message || 'Ошибка') + '</div>';
    }
}

/**
 * Простой Markdown → HTML.
 * Сначала экранируем HTML (защита от XSS), потом применяем разметку.
 */
function renderMarkdown(text) {
    if (!text) return '';
    let html = escapeHtml(String(text));

    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    html = html.replace(/^---$/gm, '<hr>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/`(.+?)`/g, '<code>$1</code>');
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, function(match) { return '<ul>' + match + '</ul>'; });
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

    html = html.replace(/\n\n+/g, '</p><p>');
    html = '<p>' + html + '</p>';
    html = html.replace(/\n/g, '<br>');

    html = html.replace(/<p><\/p>/g, '');
    html = html.replace(/<p>(<h[1-3]>)/g, '$1');
    html = html.replace(/(<\/h[1-3]>)<\/p>/g, '$1');
    html = html.replace(/<p>(<hr>)/g, '$1');
    html = html.replace(/<p>(<ul>)/g, '$1');
    html = html.replace(/(<\/ul>)<\/p>/g, '$1');
    html = html.replace(/<p>(<blockquote>)/g, '$1');
    html = html.replace(/(<\/blockquote>)<\/p>/g, '$1');

    return html;
}

async function showEditInfoModal() {
    if (currentRole !== 'Админ') { API.error('⛔ Только администратор'); return; }

    const textarea = document.getElementById('editInfoContent');
    const msg = document.getElementById('editInfoMessage');
    if (msg) { msg.style.display = 'none'; msg.className = 'message'; }

    const res = await API.silent('getInfoContent');
    if (res.success && textarea) textarea.value = res.content || '';

    const modal = document.getElementById('editInfoModal');
    if (modal) modal.classList.remove('hidden');
}

function closeEditInfoModal() {
    const m = document.getElementById('editInfoModal');
    if (m) m.classList.add('hidden');
}

async function saveInfoContent() {
    const content = document.getElementById('editInfoContent').value;
    const msg = document.getElementById('editInfoMessage');

    if (!content || content.trim().length === 0) {
        if (msg) { msg.className = 'message error'; msg.innerText = '❌ Пустое содержимое'; msg.style.display = 'block'; }
        return;
    }

    if (msg) { msg.className = 'message'; msg.innerText = '⏳ Сохранение...'; msg.style.display = 'block'; }

    // ✅ role НЕ передаём — сервер проверит права по requestedBy
    const res = await API.confirm('updateInfoContent', {
        content: content,
        adminName: currentUser
    }, 'Сохранить изменения?');

    if (res.cancelled) { if (msg) msg.style.display = 'none'; return; }

    if (msg) {
        if (res.success) {
            msg.className = 'message success';
            msg.innerText = '✅ ' + res.message;
            setTimeout(function() { closeEditInfoModal(); loadInfoContent(); }, 1200);
        } else {
            msg.className = 'message error';
            msg.innerText = '❌ ' + res.message;
        }
        msg.style.display = 'block';
    }
}

function resetInfoToDefault() {
    if (!confirm('⚠️ Сбросить содержимое к стандартному?')) return;
    document.getElementById('editInfoContent').value =
        '# 🌌 RF ONLINE NEXT — Полное руководство\n\n' +
        'Добро пожаловать!\n\n---\n\n' +
        '## 🏠 ГЛАВНАЯ\nЕдиный рейтинг с 6 вкладками.\n\n' +
        '## 👤 КАБИНЕТ\nПерсональные данные, инвентарь, навыки, достижения.\n\n' +
        '## 💰 DKP\nОчки лута с OCR-распознаванием.\n\n' +
        '## 🔨 АУКЦИОН\n4 типа аукционов с подписками.\n\n' +
        '## 🏰 ГИЛЬДИИ\nСоздание, управление, казна DKP.\n\n' +
        '## 📊 АНАЛИТИКА\nДашборд администратора.\n\n' +
        'Версия: ' + APP_VERSION;
    alert('✅ Стандартное содержимое загружено. Нажмите "💾 Сохранить".');
}
