// ============================================================
// 📢 ОБЪЯВЛЕНИЯ (v18)
// ============================================================

const ANNOUNCEMENT_STYLES = {
    info:      { icon: 'ℹ️', border: 'var(--accent)',   bg: 'var(--accent-soft)' },
    important: { icon: '⚠️', border: 'var(--warning)',  bg: 'var(--warning-soft)' },
    event:     { icon: '🎉', border: 'var(--secondary)', bg: 'var(--secondary-soft)' },
    success:   { icon: '✅', border: 'var(--success)',   bg: 'var(--success-soft)' }
};

function renderAnnouncements(list) {
    const block = document.getElementById('announcementsBlock');
    if (!block) return;
    if (!list || !list.length) { block.innerHTML = ''; return; }

    let html = '';
    for (const a of list) {
        const st = ANNOUNCEMENT_STYLES[a.type] || ANNOUNCEMENT_STYLES.info;
        html += '<div class="announcement-card" style="border-left:3px solid ' + st.border + ';background:' + st.bg + ';padding:10px 12px;border-radius:var(--radius-md);margin-bottom:8px;">';
        html += '<div style="display:flex;align-items:center;gap:8px;">';
        html += '<span style="font-size:16px;">' + st.icon + '</span>';
        html += '<div style="flex:1;">';
        html += '<div class="announcement-title" style="font-weight:700;font-size:12px;">' + escapeHtml(a.title) + '</div>';
        html += '<div class="announcement-text" style="font-size:11px;margin-top:2px;white-space:pre-wrap;">' + escapeHtml(a.message) + '</div>';
        html += '<div class="history-meta" style="margin-top:4px;">📅 ' + escapeHtml(fmtDate(a.date)) + ' · ' + escapeHtml(a.createdBy || '') + '</div>';
        html += '</div>';
        if (isAdmin()) {
            html += '<button class="btn-remove" onclick="deleteAnnouncementConfirm(\'' + escapeForOnclick(a.id) + '\')">🗑</button>';
        }
        html += '</div></div>';
    }
    block.innerHTML = html;
}

async function loadAnnouncements() {
    const res = await api({ action: 'getAnnouncements' });
    if (res.success) renderAnnouncements(res.announcements || []);
}

function deleteAnnouncementConfirm(id) {
    openConfirmModal('Удалить объявление?', async function() {
        const res = await api({ action: 'deleteAnnouncement', announcementId: id });
        if (res.success) { showToast(res.message, 'success'); loadAnnouncements(); }
        else showToast(res.message || 'Ошибка', 'error');
    });
}
