// ============================================================
// 📊 АНАЛИТИКА (v18)
// ============================================================

async function loadAnalytics() {
    // Личная аналитика — для всех
    const personalRes = await api({ action: 'getPlayerAnalytics' });
    if (personalRes.success) renderPlayerAnalytics(personalRes.analytics || {});

    // Админ-дашборд — только Модератор+
    const dash = document.getElementById('adminDashboard');
    if (isModerator()) {
        dash.classList.remove('hidden');
        const res = await api({ action: 'getAdminDashboard' });
        if (res.success) renderAdminDashboard(res.dashboard || {});
    } else {
        dash.classList.add('hidden');
    }
}

function renderPlayerAnalytics(a) {
    const el = document.getElementById('playerAnalyticsGrid');
    if (!el) return;
    const rate = a.attendanceRate || 0;
    el.innerHTML =
        '<div class="dashboard-card"><div class="dashboard-value">' + fmtNum(a.balance) + '</div><div class="dashboard-label">Мой баланс DKP</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value dkp">' + fmtNum(a.spentTotal || 0) + '</div><div class="dashboard-label">Потрачено всего</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value">' + (a.wins || 0) + '</div><div class="dashboard-label">Побед на аукционах</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value ' + (rate >= 70 ? 'success' : rate < 40 ? '' : 'dkp') + '" style="color:' + (rate >= 70 ? 'var(--success)' : rate < 40 ? 'var(--danger)' : 'var(--warning)') + ';">' + rate + '%</div><div class="dashboard-label">Посещаемость</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value">' + (a.eventsTotal || 0) + '</div><div class="dashboard-label">Всего мероприятий</div></div>';
}

function renderAdminDashboard(d) {
    const el = document.getElementById('dashboardGrid');
    if (!el) return;
    el.innerHTML =
        '<div class="dashboard-card"><div class="dashboard-value">' + fmtNum(d.totalPlayers) + '</div><div class="dashboard-label">Активных игроков</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value dkp">' + fmtNum(d.totalDKPDistributed) + '</div><div class="dashboard-label">DKP распределено</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value" style="color:var(--danger);">' + fmtNum(d.totalDKPSpent) + '</div><div class="dashboard-label">DKP потрачено</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value success">' + fmtNum(d.totalDKPBalance) + '</div><div class="dashboard-label">Баланс казны</div></div>' +
        '<div class="dashboard-card"><div class="dashboard-value">' + fmtNum(d.totalAuctions) + '</div><div class="dashboard-label">Аукционов завершено</div></div>';

    const pop = document.getElementById('popularItemsList');
    if (pop) {
        const items = d.popularItems || [];
        if (!items.length) pop.innerHTML = '<div class="empty-state">Пока нет данных</div>';
        else {
            let html = '<div class="top-list">';
            for (let i = 0; i < items.length; i++) {
                html += '<div class="top-item"><span class="top-rank">#' + (i + 1) + '</span>' +
                    '<span class="top-name">' + escapeHtml(items[i].name) + '</span>' +
                    '<span class="top-value">' + items[i].count + '</span></div>';
            }
            pop.innerHTML = html + '</div>';
        }
    }
}
