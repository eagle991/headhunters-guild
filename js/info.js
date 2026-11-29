// ============================================================
// ℹ️ ИНФО-БЛОК (v18)
// ============================================================

async function loadInfoContent() {
    const res = await api({ action: 'getInfoContent' });
    if (!res.success) { showToast(res.message || 'Ошибка', 'error'); return; }

    const display = document.getElementById('infoContentDisplay');
    const editBtn = document.getElementById('infoEditBtn');
    const form = document.getElementById('infoEditForm');
    const meta = document.getElementById('infoMeta');

    if (display) display.innerHTML = renderSimpleMarkdown(res.content || '');
    if (editBtn) editBtn.classList.toggle('hidden', !isAdmin());
    if (form) {
        form.classList.add('hidden');
        const ta = document.getElementById('infoEditTextarea');
        if (ta) ta.value = res.content || '';
    }
    const by = document.getElementById('infoUpdatedBy');
    const at = document.getElementById('infoUpdatedAt');
    if (by) by.innerText = '✎ ' + (res.updatedBy || '—');
    if (at) at.innerText = '· ' + fmtDate(res.updatedAt);
}

// Простейший рендер markdown: заголовки #, ##, ###, жирный **, списки -, код `
function renderSimpleMarkdown(text) {
    const lines = String(text).split('\n');
    let html = '';
    let inList = false;
    for (let line of lines) {
        line = escapeHtml(line);
        if (/^###\s/.test(line)) { if (inList) { html += '</ul>'; inList = false; } html += '<h4>' + line.slice(4) + '</h4>'; }
        else if (/^##\s/.test(line)) { if (inList) { html += '</ul>'; inList = false; } html += '<h3 style="font-family:var(--font-display);margin:10px 0 4px 0;">' + line.slice(3) + '</h3>'; }
        else if (/^#\s/.test(line)) { if (inList) { html += '</ul>'; inList = false; } html += '<h3 style="font-family:var(--font-display);font-size:16px;margin:12px 0 6px 0;">' + line.slice(2) + '</h3>'; }
        else if (/^-\s/.test(line)) {
            if (!inList) { html += '<ul style="margin:4px 0 4px 18px;">'; inList = true; }
            html += '<li style="margin:2px 0;">' + line.slice(2) + '</li>';
        }
        else if (line.trim() === '') { if (inList) { html += '</ul>'; inList = false; } }
        else {
            if (inList) { html += '</ul>'; inList = false; }
            html += '<p style="margin:6px 0;">' + line.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code style="background:var(--bg-soft);padding:1px 4px;border-radius:3px;">$1</code>') + '</p>';
        }
    }
    if (inList) html += '</ul>';
    return html;
}

function startInfoEdit() {
    const display = document.getElementById('infoContentDisplay');
    const form = document.getElementById('infoEditForm');
    if (display) display.classList.add('hidden');
    if (form) form.classList.remove('hidden');
}

function cancelInfoEdit() {
    const display = document.getElementById('infoContentDisplay');
    const form = document.getElementById('infoEditForm');
    if (display) display.classList.remove('hidden');
    if (form) form.classList.add('hidden');
}

async function saveInfoContent() {
    const content = document.getElementById('infoEditTextarea').value;
    const res = await api({ action: 'saveInfoContent', content: content });
    if (res.success) { showToast(res.message, 'success'); loadInfoContent(); }
    else showToast(res.message || 'Ошибка', 'error');
}
