// ============================================================
// 📅 КАЛЕНДАРЬ
// ============================================================

async function loadCalendarPlayers() {
    const task = beginClientTask_('loadCalendarPlayers', {guild:true});
    try {
        const r = await apiRequest({ action: 'getMyGuildRoster' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const s = document.getElementById('calendarPlayerFilter');
        if (!res.success && s) s.innerHTML = '<option value="">Вступите в гильдию</option>';
        if (res.success && s) {
            const cv = s.value;
            let html = '<option value="">Все</option>';
            for (let i = 0; i < res.nicks.length; i++) html += '<option value="' + escapeHtml(res.nicks[i]) + '">' + escapeHtml(res.nicks[i]) + '</option>';
            s.innerHTML = html;
            s.value = cv;
        }
        const t = new Date();
        const ma = new Date();
        ma.setDate(t.getDate() - 30);
        const si = document.getElementById('calendarStartDate');
        const ei = document.getElementById('calendarEndDate');
        if (si && !si.value) si.value = ma.toISOString().split('T')[0];
        if (ei && !ei.value) ei.value = t.toISOString().split('T')[0];
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return;}
}

async function loadCalendar() {
    const task = beginClientTask_('calendar-view', {guild:true});
    const s = document.getElementById('calendarStartDate').value;
    const e = document.getElementById('calendarEndDate').value;
    const p = document.getElementById('calendarPlayerFilter').value;
    if (!s || !e) { alert('Выберите даты'); return; }
    try {
        const r = await apiRequest({ action: 'getAttendance', startDate: s, endDate: e, nickname: p || null }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) renderCalendar(res.records, s, e, p);
        else { renderCalendar([], s, e, p); alert(res.message || 'Данные гильдии недоступны'); }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('Ошибка'); }
}

async function loadMyCalendar() {
    const task = beginClientTask_('calendar-view', {guild:true});
    const s = document.getElementById('calendarStartDate').value;
    const e = document.getElementById('calendarEndDate').value;
    if (!s || !e) { alert('Выберите даты'); return; }
    document.getElementById('calendarPlayerFilter').value = currentUser;
    try {
        const r = await apiRequest({ action: 'getAttendance', startDate: s, endDate: e, nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) renderCalendar(res.records, s, e, currentUser);
        else { renderCalendar([], s, e, currentUser); alert(res.message || 'Данные гильдии недоступны'); }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('Ошибка'); }
}

function renderCalendar(recs, sd, ed, pf) {
    const g = document.getElementById('calendarGrid');
    const s = document.getElementById('calendarStats');
    if (!recs || recs.length === 0) {
        if (g) g.innerHTML = '<div class="empty-state">Нет данных</div>';
        if (s) s.innerHTML = '';
        return;
    }
    const gr = Object.create(null);
    for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        if (!gr[r.date]) gr[r.date] = Object.create(null);
        if (!gr[r.date][r.submissionId]) gr[r.date][r.submissionId] = { name: r.eventName, attended: [], missed: [], excused: [], eventDkp: r.eventDkp };
        if (r.status === 'attended') gr[r.date][r.submissionId].attended.push({ nickname: r.nickname, dkpEarned: r.dkpEarned });
        else if (r.status === 'excused') gr[r.date][r.submissionId].excused.push(r.nickname);
        else if (r.status === 'missed') gr[r.date][r.submissionId].missed.push(r.nickname);
    }
    let ta = 0, tm = 0, tx = 0, td = 0;
    for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        if (r.status === 'attended') { ta++; td += r.dkpEarned; }
        else if (r.status === 'missed') tm++;
        else if (r.status === 'excused') tx++;
    }
    const te = Object.keys(gr).reduce(function(sum, d) { return sum + Object.keys(gr[d]).length; }, 0);
    const ar = ta + tm > 0 ? Math.round((ta / (ta + tm)) * 100) : 0;
    if (s) s.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:4px;margin-bottom:10px;"><div class="data-item"><div class="data-label">Период</div><div class="data-value" style="font-size:9px;">' + sd + ' — ' + ed + '</div></div><div class="data-item"><div class="data-label">Мероприятий</div><div class="data-value">' + te + '</div></div><div class="data-item"><div class="data-label">Посещений</div><div class="data-value" style="color:var(--success);">' + ta + '</div></div><div class="data-item"><div class="data-label">Пропусков</div><div class="data-value" style="color:var(--danger);">' + tm + '</div></div><div class="data-item"><div class="data-label">Уважит.</div><div class="data-value">' + tx + '</div></div><div class="data-item"><div class="data-label">Посещ.</div><div class="data-value" style="color:var(--dkp);">' + ar + '%</div></div><div class="data-item"><div class="data-label">DKP</div><div class="data-value" style="color:var(--dkp);">' + td.toFixed(1) + '</div></div></div>';
    const ds = Object.keys(gr).sort();
    if (g) {
        let html = '';
        for (let i = 0; i < ds.length; i++) {
            const d = ds[i];
            const evs = gr[d];
            let eh = '';
            for (const n in evs) {
                const da = evs[n];
                eh += '<div class="calendar-event"><div class="calendar-event-title">🏆 ' + escapeHtml(da.name) + ' (+' + da.eventDkp + ')</div>';
                if (da.attended.length > 0) {
                    eh += '<div style="margin-bottom:3px;"><div class="calendar-label attended">✓ (' + da.attended.length + '):</div><div class="calendar-players">';
                    for (let j = 0; j < da.attended.length; j++) {
                        const p = da.attended[j];
                        eh += '<span class="calendar-nick-attended">' + escapeHtml(p.nickname) + ' (+' + p.dkpEarned + ')</span>';
                    }
                    eh += '</div></div>';
                }
                if (da.missed.length > 0) {
                    eh += '<div><div class="calendar-label missed">✕ (' + da.missed.length + '):</div><div class="calendar-players">';
                    for (let j = 0; j < da.missed.length; j++) eh += '<span class="calendar-nick-missed">' + escapeHtml(da.missed[j]) + '</span>';
                    eh += '</div></div>';
                }
                if (da.excused.length) eh += '<div class="calendar-label">Уважительная причина (' + da.excused.length + '): ' + da.excused.map(escapeHtml).join(', ') + '</div>';
                eh += '</div>';
            }
            html += '<div class="calendar-day"><div class="calendar-date">📅 ' + d + '</div>' + eh + '</div>';
        }
        g.innerHTML = html;
    }
}

// ============================================================
// 📊 АКТИВНОСТЬ
// ============================================================

async function loadTodayActivity() {
    const task = beginClientTask_('loadTodayActivity', {guild:true});
    try {
        const r = await apiRequest({ action: 'getTodayActivity' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const b = document.getElementById('todayActivityBlock');
        if (!b) return;
        if (res.success && res.events.length > 0) {
            let html = '';
            for (let i = 0; i < res.events.length; i++) {
                const e = res.events[i];
                html += '<div class="player-card" style="margin-bottom:6px;"><div class="player-card-header"><div style="display:flex;align-items:center;gap:8px;flex:1;"><div><div class="player-nick" style="color:var(--dkp);">🏆 ' + escapeHtml(e.name) + '</div><div style="font-size:10px;color:var(--dkp);font-weight:700;">+' + e.eventDkp + ' DKP</div></div></div></div>';
                html += '<div style="margin-bottom:4px;"><div style="font-size:9px;color:var(--success);margin-bottom:2px;font-weight:700;">✓ Были (' + e.attended.length + '):</div><div style="display:flex;flex-wrap:wrap;gap:2px;">';
                for (let j = 0; j < e.attended.length; j++) {
                    const p = e.attended[j];
                    html += '<span class="submission-nick-tag" style="background:var(--success-soft);border-color:var(--success);color:var(--success);">' + renderPlayerNickWithBioColor(p.nickname, null, true, true) + ' (+' + p.dkpEarned + ')</span>';
                }
                html += '</div></div>';
                if (e.missed.length > 0) {
                    html += '<div><div style="font-size:9px;color:var(--danger);margin-bottom:2px;font-weight:700;">✕ Пропустили (' + e.missed.length + '):</div><div style="display:flex;flex-wrap:wrap;gap:2px;">';
                    for (let j = 0; j < e.missed.length; j++) html += '<span class="submission-nick-tag" style="background:var(--danger-soft);border-color:var(--danger);color:var(--danger);">' + renderPlayerNickWithBioColor(e.missed[j], null, true, true) + '</span>';
                    html += '</div></div>';
                }
                if (e.excused && e.excused.length) html += '<div class="calendar-label">Уважительная причина: ' + e.excused.map(escapeHtml).join(', ') + '</div>';
                html += '</div>';
            }
            b.innerHTML = html;
        } else b.innerHTML = '<div class="empty-state">' + (res.success ? 'Сегодня нет мероприятий' : 'Войдите в свою гильдию') + '</div>';
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; const b = document.getElementById('todayActivityBlock'); if (b) b.innerHTML = '<div class="empty-state">Ошибка</div>'; }
}

async function loadWeeklyActivity() {
    const task = beginClientTask_('loadWeeklyActivity', {guild:true});
    try {
        const r = await apiRequest({ action: 'getWeeklyActivity' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const b = document.getElementById('weeklyActivityBlock');
        if (!b) return;
        if (res.success && res.days.length > 0) {
            let html = '';
            for (let i = 0; i < res.days.length; i++) {
                const d = res.days[i];
                let eh = '';
                for (const n in d.events) {
                    const e = d.events[n];
                    eh += '<div style="margin-bottom:4px;padding:6px;background:var(--bg-soft);border-radius:var(--radius-sm);border-left:2px solid var(--dkp);"><div style="font-size:10px;color:var(--dkp);font-weight:700;">🏆 ' + escapeHtml(e.name) + ' (+' + e.eventDkp + ')</div><div style="font-size:9px;color:var(--success);">✓ ' + e.attended.length + ' | ✕ ' + e.missed.length + ' | уважит. ' + (e.excused || []).length + '</div></div>';
                }
                html += '<div style="margin-bottom:10px;"><div style="font-size:11px;color:var(--accent);font-family:var(--font-display);margin-bottom:4px;padding-bottom:3px;border-bottom:1px solid var(--border);font-weight:700;">📅 ' + d.date + '</div>' + eh + '</div>';
            }
            b.innerHTML = html;
        } else b.innerHTML = '<div class="empty-state">' + (res.success ? 'На неделе нет мероприятий' : 'Войдите в свою гильдию') + '</div>';
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; const b = document.getElementById('weeklyActivityBlock'); if (b) b.innerHTML = '<div class="empty-state">Ошибка</div>'; }
}

async function loadEventStats() {
    const task = beginClientTask_('loadEventStats', {guild:true});
    try {
        const r = await apiRequest({ action: 'getEventStats' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        const b = document.getElementById('eventStatsBlock');
        if (!b) return;
        if (res.success && res.stats.length > 0) {
            let html = '<div class="event-stats-grid">';
            for (let i = 0; i < res.stats.length; i++) {
                const s = res.stats[i];
                const mb = Math.max(s.month, s.week, 1);
                const mp = (s.month / mb) * 100;
                const wp = (s.week / mb) * 100;
                html += '<div class="event-stat-card"><div class="event-stat-header"><div style="flex:1;"><div class="event-stat-name">' + escapeHtml(s.name) + '</div><div class="event-stat-total">Всего: ' + s.total + '</div></div></div><div class="progress-row"><div class="progress-label"><span>Месяц</span><span style="color:var(--accent);">' + s.month + '</span></div><div class="progress-track"><div class="progress-fill month" style="width:' + mp + '%;"></div></div></div><div class="progress-row"><div class="progress-label"><span>Неделя</span><span style="color:var(--success);">' + s.week + '</span></div><div class="progress-track"><div class="progress-fill week" style="width:' + wp + '%;"></div></div></div><div class="event-stat-footer"><span class="attended">✓ ' + s.attended + '</span><span class="missed">✕ ' + s.missed + '</span><span>Уважит. ' + (s.excused || 0) + '</span></div></div>';
            }
            html += '</div>';
            b.innerHTML = html;
        } else b.innerHTML = '<div class="empty-state">Статистика недоступна</div>';
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; const b = document.getElementById('eventStatsBlock'); if (b) b.innerHTML = '<div class="empty-state">Ошибка</div>'; }
}

// ============================================================
// 🏆 ПОСЛЕДНИЕ ПОБЕДИТЕЛИ (единственное определение)
// ============================================================

async function loadRecentWinners() {
    const task = beginClientTask_('loadRecentWinners', {guild:true});
    try {
        const r = await apiRequest({ action: 'getAuctionHistory', limit: 10 }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (!res.success) return;
        recentAuctionHistory = res.history || [];
        const hb = document.getElementById('recentWinnersBlock');
        if (hb) {
            if (recentAuctionHistory.length > 0) {
                let html = '';
                for (let i = 0; i < recentAuctionHistory.length; i++) {
                    const h = recentAuctionHistory[i];
                    const bc = getIconBorderColor(h.itemColor);
                    const gb = h.itemGiven ? '<span class="given-badge given" style="font-size:8px;">✅</span>' : '<span class="given-badge not-given" style="font-size:8px;">⚠️</span>';
                    html += '<div class="history-winner-card"><div class="winner-icon" style="border-color:' + bc + ';" id="winnerIcon_' + h.id + '"><span class="icon-placeholder" style="font-size:6px;">...</span></div><div class="winner-info"><div class="winner-nick"><span class="nick-with-color" style="cursor:pointer;" onclick="viewPlayerCabinet(\'' + escapeForOnclick(h.winner) + '\')">' + escapeHtml(h.winner) + '</span><span style="font-size:9px;color:var(--text-dim);margin-left:4px;">— аукцион #' + h.auctionNumber + '</span></div><div class="winner-item">' + escapeHtml(h.itemName) + ' (' + escapeHtml(h.itemSection) + ', ' + escapeHtml(h.itemTier) + ', ' + escapeHtml(h.itemColor) + ')</div><div style="font-size:9px;color:var(--text-dim);margin-top:1px;">' + escapeHtml(h.winDate) + '</div></div><div class="winner-amount">' + h.winAmount + ' DKP</div>' + gb + '</div>';
                }
                hb.innerHTML = html;
                for (let i = 0; i < recentAuctionHistory.length; i++) {
                    const h = recentAuctionHistory[i];
                    loadAuctionItemIcon(h.id, h.itemName, h.itemSection, h.itemColor, 'winnerIcon_' + h.id);
                }
            } else hb.innerHTML = '<div class="empty-state">Пока нет победителей</div>';
        }
        const ab = document.getElementById('auctionRecentWins');
        if (ab) ab.innerHTML = hb ? hb.innerHTML : '';
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return;}
}

// ============================================================
// 🎁 ИСТОРИЯ ЛУТА (единственное определение)
// ============================================================

async function loadMyLootHistory() {
    const task = beginClientTask_('loadMyLootHistory', {guild:true});
    if (!currentUser) return;
    const b = document.getElementById('myLootHistory');
    if (!b) return;
    try {
        const r = await apiRequest({ action: 'getPlayerUnifiedLootHistory', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (!res.success || !res.history || res.history.length === 0) { b.innerHTML = '<div class="empty-state">Вы ещё ничего не получали</div>'; return; }
        let html = '';
        for (let i = 0; i < res.history.length; i++) {
            const h = res.history[i];
            const sb = h.type === 'auction' ? '<span class="source-badge auction">🔨 Аукцион</span>' : '<span class="source-badge queue">📦 Очередь</span>';
            html += '<div class="loot-item ' + (h.itemGiven ? 'given' : 'not-given') + '"><div class="loot-info"><div class="loot-name">' + escapeHtml(h.itemName) + '</div><div class="loot-date">' + escapeHtml(h.itemSection) + ' | ' + escapeHtml(h.itemTier) + ' | ' + escapeHtml(h.itemColor);
            if (h.itemEnhancement > 0) html += ' +' + h.itemEnhancement;
            html += ' | ' + escapeHtml(h.date ? new Date(h.date).toLocaleString('ru-RU') : '') + '</div><div style="margin-top:2px;">' + sb + '</div></div>';
            if (h.type === 'auction') html += '<div class="loot-amount">' + h.amount + ' DKP</div>';
            else html += '<div class="loot-amount" style="color:var(--success);">Бесплатно</div>';
            html += '</div>';
        }
        b.innerHTML = html;
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; b.innerHTML = '<div class="empty-state">Ошибка</div>'; }
}
