// ============================================================
// 💰 DKP ТЕКУЩЕЙ ГИЛЬДИИ
// ============================================================

async function loadMyDkp(options = {}) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const append = options.append === true;
    if (!append) { window._dkpHistoryGeneration = (window._dkpHistoryGeneration || 0) + 1; window._dkpHistoryLoading = false; }
    const generation = window._dkpHistoryGeneration || 0;
    if (append && window._dkpHistoryLoading) return;
    const cursor = append ? window._dkpHistoryCursor : null;
    if (append && cursor == null) return;
    window._dkpHistoryLoading = true;
    try {
        const payload = { action: 'getPlayerDKP', nickname: currentUser, limit: 50 };
        if (cursor != null) payload.cursor = cursor;
        const r = await apiRequest(payload, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (generation !== (window._dkpHistoryGeneration || 0)) return;
        if (res.success) {
            myDkpData = res.data;
            const bal = document.getElementById('myDkpBalance');
            if (bal) bal.innerText = Number(res.data.balance).toLocaleString('ru-RU');
            const badge = document.getElementById('userDkpBadge');
            if (badge) badge.innerText = '💰 ' + Number(res.data.balance).toLocaleString('ru-RU') + ' DKP';
            renderDkpHistory(res.data.history || [], append, res.data.historyHasMore === true);
            window._dkpHistoryCursor = res.data.historyCursor == null ? null : res.data.historyCursor;
            window._dkpHistoryHasMore = res.data.historyHasMore === true;
            loadFrozenDkpInfo();
        } else if (!append) {
            myDkpData={balance:0,history:[]};window._currentDkpHistory=[];window._dkpHistoryCursor=null;window._dkpHistoryHasMore=false;
            for(const id of ['myDkpBalance','userDkpBadge']){const el=document.getElementById(id);if(el)el.textContent='—';}
            const fb=document.getElementById('frozenDkpBlock');if(fb)fb.replaceChildren();
            const h=document.getElementById('myDkpHistory');if(h)h.textContent=res.message||'Нет доступа к DKP';
        } else {
            const more=document.getElementById('loadMoreDkpHistory');
            if(more){more.disabled=false;more.textContent='Не удалось загрузить. Повторить';}
        }
    } catch (e) { if (!uiCurrent()) return;
        console.error(e);
        if (append) { const more=document.getElementById('loadMoreDkpHistory'); if(more){more.disabled=false;more.textContent='Не удалось загрузить. Повторить';} }
    } finally { if (uiCurrent() && generation === (window._dkpHistoryGeneration || 0)) window._dkpHistoryLoading = false; }
}

function loadMoreDkpHistory() {
    const more=document.getElementById('loadMoreDkpHistory');
    if(more){more.disabled=true;more.textContent='Загрузка...';}
    return loadMyDkp({append:true});
}

function renderDkpHistory(h, append = false, hasMore = false) {
    const l = document.getElementById('myDkpHistory');
    if (!l) return;
    const incoming = Array.isArray(h) ? h : [];
    const combined = append ? (window._currentDkpHistory || []).concat(incoming) : incoming.slice();
    if (combined.length === 0) { window._currentDkpHistory=[]; l.innerHTML = '<div class="empty-state">История пуста</div>'; return; }
    const sorted = combined.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });
    const iam = false; // Guild financial history is immutable in this screen.
    let html = '';
    for (let i = 0; i < sorted.length; i++) {
        const x = sorted[i];
        const d = new Date(x.date).toLocaleString('ru-RU');
        const pos = x.amount > 0;
        let tl = '', ic = x.type;
        if (x.type === 'earn') tl = '🏆 ' + (x.event || 'Мероприятие');
        else if (x.type === 'manual_add') tl = '💵 ' + (x.reason || 'Начисление');
        else if (x.type === 'manual_sub') tl = '💸 ' + (x.reason || 'Списание');
        else if (x.type === 'auction_win') tl = '🔨 ' + (x.reason || 'Победа на аукционе');
        else if (x.type === 'penalty') tl = '⚠️ ' + (x.reason || 'Штраф');
        else if (x.type === 'guild_treasury_distribution') tl = '🏰 ' + (x.reason || 'Выдача из казны');
        else if (x.type === 'guild_donation') tl = '🏰 ' + (x.reason || 'Пожертвование');
        else if (x.type === 'guild_disband_refund' || x.type === 'guild_delete_refund') tl = '💰 ' + (x.reason || 'Возврат DKP');
        else if (x.type === 'guild_event_earn') tl = '🎯 ' + (x.event || 'Мероприятие гильдии');
        else if (x.type === 'guild_balance_recovery') tl = 'Восстановленный остаток (не начисление)';
        else if (x.type === 'guild_legacy_opening') tl = 'Перенос начального остатка DKP';
        else if (x.type === 'guild_manual_add') tl = '💵 ' + (x.reason || 'Начисление в гильдии');
        else if (x.type === 'guild_manual_sub') tl = '💸 ' + (x.reason || 'Списание в гильдии');
        else tl = x.reason || x.event || 'Операция';
        let ah = '';
        if (iam) ah = '<div class="history-actions"><button class="history-action-btn" onclick="event.stopPropagation(); openDkpDetailsModal(' + i + ')" title="Детали">📋</button><button class="history-action-btn" onclick="event.stopPropagation(); openEditDkpEntryModal(' + i + ')" title="Ред.">✎</button><button class="history-action-btn danger" onclick="event.stopPropagation(); deleteDkpHistoryEntry(' + i + ')" title="Удалить">🗑</button></div>';
        else ah = '<div class="history-actions"><button class="history-action-btn" onclick="event.stopPropagation(); openDkpDetailsModal(' + i + ')" title="Детали">📋</button></div>';
        html += '<div class="dkp-history-item ' + escapeHtml(ic) + '" onclick="openDkpDetailsModal(' + i + ')"><div class="history-info"><div class="history-event">' + escapeHtml(tl) + '</div><div class="history-date">' + d + '</div></div><div class="history-amount ' + (pos ? 'positive' : 'negative') + '">' + (pos && x.type !== 'guild_balance_recovery' ? '+' : '') + escapeHtml(x.amount) + '</div>' + ah + '</div>';
    }
    if (hasMore) html += '<div style="display:flex;justify-content:center;padding:12px;"><button id="loadMoreDkpHistory" class="btn-back" onclick="loadMoreDkpHistory()">Загрузить ещё</button></div>';
    l.innerHTML = html;
    window._currentDkpHistory = sorted;
}

async function openDkpDetailsModal(i) {
    const uiScope = beginClientTask_('dkp.js:openDkpDetailsModal', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope) && !!document.getElementById('dkpDetailsModal') && !document.getElementById('dkpDetailsModal').classList.contains('hidden');
    const h = window._currentDkpHistory;
    if (!h || !h[i]) return;
    const en = h[i];
    const m = document.getElementById('dkpDetailsModal');
    const c = document.getElementById('dkpDetailsContent');
    if (c) c.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    if (m) m.classList.remove('hidden');
    try {
        const r = await apiRequest({ action: 'getDkpHistoryDetails', nickname: currentUser, entryDate: en.date, entryType: en.type, entryAmount: en.amount }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && c) {
            const e = res.entry;
            const p = res.participants;
            let html = '<div style="padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);margin-bottom:8px;"><div style="font-size:10px;color:var(--text-dim);">Тип:</div><div style="font-size:13px;color:var(--accent);font-weight:700;">' + escapeHtml(e.type) + '</div></div>';
            html += '<div style="padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);margin-bottom:8px;"><div style="font-size:10px;color:var(--text-dim);">Сумма:</div><div style="font-size:15px;color:' + (e.amount > 0 ? 'var(--success)' : 'var(--danger)') + ';font-weight:700;">' + (e.amount > 0 ? '+' : '') + e.amount + ' DKP</div></div>';
            html += '<div style="padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);margin-bottom:8px;"><div style="font-size:10px;color:var(--text-dim);">Дата:</div><div style="font-size:11px;">' + new Date(e.date).toLocaleString('ru-RU') + '</div></div>';
            if (e.event) html += '<div style="padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);margin-bottom:8px;"><div style="font-size:10px;color:var(--text-dim);">Мероприятие:</div><div style="font-size:12px;color:var(--dkp);font-weight:700;">' + escapeHtml(e.event) + '</div></div>';
            if (e.reason) html += '<div style="padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);margin-bottom:8px;"><div style="font-size:10px;color:var(--text-dim);">Причина:</div><div style="font-size:11px;">' + escapeHtml(e.reason) + '</div></div>';
            if (p && (p.attended.length > 0 || p.missed.length > 0)) {
                html += '<div style="padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);margin-bottom:8px;"><div style="font-size:10px;color:var(--text-dim);margin-bottom:4px;font-weight:700;">Участники:</div>';
                if (p.attended.length > 0) {
                    html += '<div style="margin-bottom:4px;"><div style="font-size:9px;color:var(--success);font-weight:700;margin-bottom:2px;">✓ Были (' + p.attended.length + '):</div><div style="display:flex;flex-wrap:wrap;gap:2px;">';
                    for (let j = 0; j < p.attended.length; j++) {
                        const a = p.attended[j];
                        html += '<span class="submission-nick-tag" style="background:var(--success-soft);border-color:var(--success);color:var(--success);">' + escapeHtml(a.nickname) + ' (+' + a.dkpEarned + ')</span>';
                    }
                    html += '</div></div>';
                }
                if (p.missed.length > 0) {
                    html += '<div><div style="font-size:9px;color:var(--danger);font-weight:700;margin-bottom:2px;">✕ Пропустили (' + p.missed.length + '):</div><div style="display:flex;flex-wrap:wrap;gap:2px;">';
                    for (let j = 0; j < p.missed.length; j++) html += '<span class="submission-nick-tag" style="background:var(--danger-soft);border-color:var(--danger);color:var(--danger);">' + escapeHtml(p.missed[j]) + '</span>';
                    html += '</div></div>';
                }
                html += '</div>';
            }
            c.innerHTML = html;
        } else if (c) c.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>';
    } catch (e) { if (!uiCurrent()) return; if (c) c.innerHTML = '<div class="empty-state">❌ Ошибка</div>'; }
}

function closeDkpDetailsModal() { invalidateClientTask_('dkp.js:openDkpDetailsModal'); const m = document.getElementById('dkpDetailsModal'); if (m) m.classList.add('hidden'); }

function openEditDkpEntryModal(i) {
    invalidateClientTask_('dkp.js:edit-dkp-entry');
    const h = window._currentDkpHistory;
    if (!h || !h[i]) return;
    currentEditDkpEntry = { idx: i, entry: h[i] };
    const reason = document.getElementById('editDkpEntryReason');
    if (reason) reason.value = h[i].reason || '';
    const msg = document.getElementById('editDkpEntryMessage');
    if (msg) msg.style.display = 'none';
    const m = document.getElementById('editDkpEntryModal');
    if (m) m.classList.remove('hidden');
}

function closeEditDkpEntryModal() { invalidateClientTask_('dkp.js:edit-dkp-entry'); const m = document.getElementById('editDkpEntryModal'); if (m) m.classList.add('hidden'); currentEditDkpEntry = null; }

async function saveDkpHistoryEntryEdit() {
    const uiScope = beginClientTask_('dkp.js:edit-dkp-entry', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    if (!currentEditDkpEntry) return;
    const en = currentEditDkpEntry.entry;
    const nr = document.getElementById('editDkpEntryReason').value;
    const m = document.getElementById('editDkpEntryMessage');
    try {
        const r = await apiRequest({ action: 'editDkpHistoryEntry', nickname: currentUser, entryDate: en.date, entryType: en.type, entryAmount: en.amount, newReason: nr, role: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ ' + res.message; m.style.display = 'block'; setTimeout(function() { if (!uiCurrent()) return; closeEditDkpEntryModal(); loadMyDkp(); }, 1500); }
            else { m.className = 'message error'; m.innerText = '❌ ' + res.message; m.style.display = 'block'; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка'; m.style.display = 'block'; } }
}

async function deleteDkpHistoryEntry(i) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const h = window._currentDkpHistory;
    if (!h || !h[i]) return;
    const en = h[i];
    if (!confirm('Удалить запись:\n' + en.type + ' — ' + en.amount + ' DKP\nот ' + new Date(en.date).toLocaleString('ru-RU') + '?')) return;
    try {
        const r = await apiRequest({ action: 'deleteDkpHistoryEntry', nickname: currentUser, entryDate: en.date, entryType: en.type, entryAmount: en.amount, role: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert('✅ ' + res.message); loadMyDkp(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('❌ Ошибка: ' + e.message); }
}

async function loadFrozenDkpInfo() {
    const uiScope = beginClientTask_('dkp.js:loadFrozenDkpInfo', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getPlayerDkpInfo', nickname: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.data) {
            const total = res.data.total;
            const frozen = res.data.frozen;
            const available = res.data.available;
            const activeBids = res.data.activeBids;
            const db = document.getElementById('userDkpBadge');
            if (db) {
                if (frozen > 0) db.innerHTML = '💰 ' + total.toLocaleString('ru-RU') + ' <span style="font-size:8px;color:var(--warning);">(🔒' + frozen + ')</span>';
                else db.innerHTML = '💰 ' + total.toLocaleString('ru-RU') + ' DKP';
            }
            const fb = document.getElementById('frozenDkpBlock');
            if (fb && activeBids && activeBids.length > 0) {
                let html = '<div style="margin-bottom:8px;padding:8px;background:var(--bg-soft);border-radius:var(--radius-sm);border:1px solid var(--warning);"><div style="font-size:11px;color:var(--warning);font-weight:700;margin-bottom:4px;">🔒 ЗАМОРОЖЕНО: ' + frozen + ' DKP</div>';
                html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-bottom:4px;"><div style="text-align:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);"><div style="font-size:8px;color:var(--text-dim);">Всего</div><div style="font-size:12px;color:var(--accent);font-weight:700;">' + total + '</div></div><div style="text-align:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);"><div style="font-size:8px;color:var(--warning);">Замор.</div><div style="font-size:12px;color:var(--warning);font-weight:700;">' + frozen + '</div></div><div style="text-align:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);"><div style="font-size:8px;color:var(--success);">Своб.</div><div style="font-size:12px;color:var(--success);font-weight:700;">' + available + '</div></div></div>';
                for (let i = 0; i < activeBids.length; i++) {
                    const b = activeBids[i];
                    html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px;background:var(--bg-panel);border-radius:var(--radius-sm);margin-bottom:2px;font-size:10px;border-left:2px solid ' + (b.isLeader ? 'var(--success)' : 'var(--warning)') + ';"><div><div style="font-weight:700;">' + (b.isLeader ? '👑 ' : '') + escapeHtml(b.itemName) + '</div><div style="font-size:8px;color:var(--text-dim);">' + escapeHtml(b.itemSection) + '</div></div><div style="color:var(--dkp);font-weight:700;">' + b.bidAmount + ' DKP</div></div>';
                }
                html += '</div>';
                fb.innerHTML = html;
            } else if (fb) fb.innerHTML = '';
        }
    } catch (e) { if (!uiCurrent()) return; console.error(e); }
}

async function loadEventsForSelect() {
    // The global Admin panel writes Events; guild officers write GuildEvents.
    // Offer both sources in DKP, with the server validating the selected ID
    // against the appropriate authoritative sheet before accepting a request.
    const uiScope = beginClientTask_('dkp.js:loadEventsForSelect', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const select = document.getElementById('dkpEventSelect');
    const status = document.getElementById('dkpEventLoadStatus');
    if (!select) return;
    const previousValue = select.value;
    select.innerHTML = '<option value="">Загрузка мероприятий…</option>';
    select.disabled = true;
    if (status) { status.textContent = 'Загружаем мероприятия из админки и гильдии…'; status.className = 'dkp-event-status'; }

    const readEvents = async (action, data) => {
        const response = await apiRequest(Object.assign({action}, data || {}), uiScope);
        const result = await response.json();
        if (result.success !== true || !Array.isArray(result.events)) throw new Error(result.message || 'Ошибка чтения мероприятий');
        return result.events.filter(item => item && typeof item.id === 'string' && item.id &&
            typeof item.name === 'string' && item.name.trim() &&
            item.dkp !== null && item.dkp !== '' && Number.isFinite(Number(item.dkp)) &&
            Number(item.dkp) >= 0 && Number(item.dkp) <= 1000000000);
    };
    // Both requests start together. A missing guild must not hide Admin events.
    const [globalResult, guildResult] = await Promise.allSettled([
        readEvents('getEvents'),
        (async () => {
            const roster = await loadRaidRosterV18(uiScope);
            return readEvents('getGuildEvents', {guildId:roster.guildId});
        })()
    ]);
    if (!uiCurrent()) return;
    const globalEvents = globalResult.status === 'fulfilled' ? globalResult.value : [];
    const guildEvents = guildResult.status === 'fulfilled' ? guildResult.value : [];
    const seen = new Set();
    let html = '<option value="">— Выберите мероприятие —</option>';
    const appendGroup = (label, items) => {
        let content = '';
        for (const event of items) {
            if (seen.has(event.id)) continue;
            seen.add(event.id);
            const amount = Number(event.dkp);
            content += '<option value="' + escapeHtml(event.id) + '" data-dkp="' + amount +
                '" data-name="' + escapeHtml(event.name) + '">' + escapeHtml(event.name) + ' (+' + amount + ' DKP)</option>';
        }
        if (content) html += '<optgroup label="' + escapeHtml(label) + '">' + content + '</optgroup>';
    };
    appendGroup('Общие мероприятия — Админ', globalEvents);
    appendGroup('Мероприятия гильдии', guildEvents);
    select.innerHTML = html;
    select.disabled = seen.size === 0;
    if (previousValue && seen.has(previousValue)) select.value = previousValue;

    if (status) {
        if (globalResult.status === 'rejected' || guildResult.status === 'rejected') {
            status.textContent = seen.size
                ? '⚠ Часть мероприятий недоступна. Проверьте подключение сервера и участие в гильдии.'
                : '⚠ Не удалось загрузить мероприятия. Проверьте сервер и доступ к гильдии.';
            status.className = 'dkp-event-status warning';
        } else {
            status.textContent = seen.size ? 'Доступно мероприятий: ' + seen.size : 'Мероприятий пока нет. Создайте их в разделе «Админ» или «Админка гильдии».';
            status.className = 'dkp-event-status';
        }
    }
}

async function loadDkpRating() {
    const uiScope = beginClientTask_('dkp.js:loadDkpRating', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getAllDKP' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const l = document.getElementById('dkpRatingList');
        if (!l) return;
        if (res.success && res.players.length > 0) {
            let html = '<div class="ranking-list">';
            for (let i = 0; i < res.players.length; i++) {
                const p = res.players[i];
                const rk = i + 1;
                let rc = '';
                if (rk === 1) rc = 'top-1';
                else if (rk === 2) rc = 'top-2';
                else if (rk === 3) rc = 'top-3';
                html += '<div class="ranking-item"><div class="ranking-position ' + rc + '">#' + rk + '</div><div class="ranking-info"><div class="ranking-nick">' + renderPlayerNickWithBioColor(p.nickname, null, true, true) + '</div></div><div class="ranking-bm" style="color:var(--dkp);">' + Number(p.balance).toLocaleString('ru-RU') + ' 💰</div></div>';
            }
            html += '</div>';
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Нет данных</div>';
    } catch (e) { if (!uiCurrent()) return;}
}

// ============================================================
// 💰 ГИЛЬДЕЙСКОЕ DKP
// ============================================================

let guildDkpBalanceGeneration = 0;
let guildDkpRankingGeneration = 0;
let guildDkpHistoryGeneration = 0;
let guildDkpHistoryState = null;

function guildDkpScope_() {
    const guild = window._myGuild, token = getActiveApiSessionToken_();
    if (!currentUser || !guild || !guild.id || !token || !apiSessionMatches_(token)) return null;
    return {user:currentUser, token, guildId:guild.id, context:captureClientScope_({guild:true})};
}

function guildDkpScopeCurrent_(scope) {
    return !!scope && clientScopeCurrent_(scope.context) && currentUser === scope.user && !!window._myGuild &&
        window._myGuild.id === scope.guildId && apiSessionMatches_(scope.token);
}

async function loadGuildDkp() {
    const generation = ++guildDkpBalanceGeneration, scope = guildDkpScope_();
    ++guildDkpRankingGeneration;
    const noGuild = document.getElementById('guildDkpNoGuild');
    const panel = document.getElementById('guildDkpPanel');
    const bal = document.getElementById('guildDkpBalance');
    if (bal) bal.innerText = '—';
    if (!scope) {
        if (noGuild) noGuild.style.display = 'block';
        if (panel) panel.style.display = 'none';
        return;
    }
    if (noGuild) noGuild.style.display = 'none';
    if (panel) panel.style.display = 'block';
    const nameEl = document.getElementById('guildDkpGuildName');
    if (nameEl) nameEl.innerText = window._myGuild.name;
    const adminPanel = document.getElementById('guildDkpAdminPanel');
    if (adminPanel) adminPanel.style.display = (window._myGuild.role === 'leader' || window._myGuild.role === 'officer') ? 'block' : 'none';
    try {
        // This screen only needs the balance; do not download its full history.
        const r = await apiRequest({ action: 'getGuildDKP', nickname: scope.user, guildId: scope.guildId, limit: 1 });
        const res = await r.json();
        if (generation !== guildDkpBalanceGeneration || !guildDkpScopeCurrent_(scope)) return;
        if (res.success && bal) bal.innerText = Number(res.data.balance).toLocaleString('ru-RU');
    } catch (e) {}
    if (generation === guildDkpBalanceGeneration && guildDkpScopeCurrent_(scope)) return loadGuildDkpRanking();
}

async function loadGuildDkpRanking() {
    const generation = ++guildDkpRankingGeneration, scope = guildDkpScope_();
    const list = document.getElementById('guildDkpMembersList');
    const adminList=document.getElementById('guildAdminDkpRanking');
    if (!list || !scope) return;
    list.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    try {
        const r = await apiRequest({ action: 'getGuildDKPHistory', guildId: scope.guildId });
        const res = await r.json();
        if (generation !== guildDkpRankingGeneration || !guildDkpScopeCurrent_(scope)) return;
        if (!res.success) { list.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
        const members = res.members;
        let html = '';
        for (let i = 0; i < members.length; i++) {
            const m = members[i];
            const rk = i + 1;
            const rc = rk <= 3 ? 'top-' + rk : '';
            html += '<div class="guild-dkp-member"><div class="rank ' + rc + '">#' + rk + '</div><div class="nick" style="cursor:pointer;" onclick="viewPlayerCabinet(\'' + escapeForOnclick(m.nickname) + '\')">' + escapeHtml(m.nickname) + '</div><div class="balance">' + m.balance.toLocaleString('ru-RU') + '</div></div>';
        }
        list.innerHTML = html || '<div class="empty-state">Нет данных</div>';
        if(adminList)adminList.innerHTML=list.innerHTML;
    } catch (e) {
        if (generation !== guildDkpRankingGeneration || !guildDkpScopeCurrent_(scope)) return;
        list.innerHTML = '<div class="empty-state">❌ Ошибка</div>'; if(adminList)adminList.textContent='Ошибка';
    }
}

function showAdjustGuildDkpModal() {
    if (!window._myGuild) return;
    const uiScope = beginClientTask_('adjust-guild-dkp-modal', {guild:true});
    window._adjustGuildDkpScope = uiScope;
    const current = () => clientScopeCurrent_(uiScope) && !document.getElementById('adjustGuildDkpModal').classList.contains('hidden');
    const msg = document.getElementById('adjustGuildDkpMessage');
    if (msg) msg.style.display = 'none';
    document.getElementById('adjustGuildDkpPlayer').value = '';
    document.getElementById('adjustGuildDkpAmount').value = '';
    document.getElementById('adjustGuildDkpReason').value = '';
    document.getElementById('adjustGuildDkpModal').classList.remove('hidden');
    const guildId=window._myGuild.id;
    let pending;
    try { pending=getPendingGuildFinancialOperation('adjustGuildDKP'); } catch (e) { if(msg){msg.innerText=e.message;msg.style.display='block';} }
    apiRequest({ action: 'getGuildMembersList', guildId: uiScope.guildId }, uiScope)
        .then(r => r.json())
        .then(res => {
            if (!current()) return;
            const sel = document.getElementById('adjustGuildDkpPlayer');
            if (res.success && sel) {
                let html = '<option value="">— Выберите —</option>';
                for (const m of res.members) html += '<option value="' + escapeHtml(m.name) + '">' + escapeHtml(m.name) + ' (' + m.role + ')</option>';
                sel.innerHTML = html;
                if(pending && pending.payload.guildId===guildId && window._myGuild && window._myGuild.id===guildId){
                    sel.value=pending.payload.targetPlayer;
                    document.getElementById('adjustGuildDkpAmount').value=pending.payload.amount;
                    document.getElementById('adjustGuildDkpReason').value=pending.payload.reason;
                    if(msg){msg.className='message';msg.innerText='Предыдущая операция не подтверждена. Повтор с этими же данными проверит прежний ID.';msg.style.display='block';}
                }
            }
        }).catch(error => { if (current() && !isClientScopeError_(error) && msg) { msg.innerText = 'Не удалось загрузить состав'; msg.style.display = 'block'; } });
}

function closeAdjustGuildDkpModal() { invalidateClientTask_('adjust-guild-dkp-modal'); window._adjustGuildDkpScope = null; document.getElementById('adjustGuildDkpModal').classList.add('hidden'); }

async function executeAdjustGuildDkp() {
    const uiScope = window._adjustGuildDkpScope;
    const uiCurrent = () => clientScopeCurrent_(uiScope) && !document.getElementById('adjustGuildDkpModal').classList.contains('hidden');
    if (!uiCurrent()) return;
    const player = document.getElementById('adjustGuildDkpPlayer').value;
    const amount = document.getElementById('adjustGuildDkpAmount').value;
    const reason = document.getElementById('adjustGuildDkpReason').value;
    const msg = document.getElementById('adjustGuildDkpMessage');
    if (!player || !amount || !Number.isFinite(Number(amount)) || Number(amount)===0 || Math.abs(Number(amount))>1000000000) { if (msg) { msg.className = 'message error'; msg.innerText = '❌ Заполните поля'; msg.style.display = 'block'; } return; }
    try {
        const res = await requestGuildFinancialOperation({ action: 'adjustGuildDKP', guildId: window._myGuild.id, requester: currentUser, targetPlayer: player, amount: Number(amount), reason: reason }, uiScope);
        if (!uiCurrent()) return;
        if (msg) {
            msg.style.display = 'block';
            if (res.success) { msg.className = 'message success'; msg.innerText = '✅ ' + res.message; closeAdjustGuildDkpModal(); loadGuildDkp(); loadMyDkp(); }
            else { msg.className = 'message error'; msg.innerText = '❌ ' + res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (msg) { msg.className = 'message error'; msg.innerText = '❌ ' + e.message + '. Проверьте историю; повтор с теми же данными использует прежний ID.'; msg.style.display = 'block'; } }
}

function showGuildDkpHistoryModal() {
    if (!guildDkpScope_()) return;
    document.getElementById('guildDkpHistoryModal').classList.remove('hidden');
    return loadGuildDkpHistory();
}

function closeGuildDkpHistoryModal() {
    ++guildDkpHistoryGeneration;
    guildDkpHistoryState = null;
    const modal = document.getElementById('guildDkpHistoryModal');
    if (modal) modal.classList.add('hidden');
    const list = document.getElementById('guildDkpHistoryList');
    if (list) list.innerHTML = '';
}

function guildDkpHistoryCurrent_(state) {
    const modal = document.getElementById('guildDkpHistoryModal');
    return !!state && state === guildDkpHistoryState && state.generation === guildDkpHistoryGeneration &&
        guildDkpScopeCurrent_(state.scope) && !!modal && !modal.classList.contains('hidden');
}

function renderGuildDkpHistory_(state) {
    const list = document.getElementById('guildDkpHistoryList');
    if (!list || !guildDkpHistoryCurrent_(state)) return;
    // Pages use append offsets. Sort the accumulated records by date as before;
    // backdated records in unloaded pages become visible when those pages arrive.
    const sorted = state.history.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    let html = sorted.length ? '' : '<div class="empty-state">История пуста</div>';
    for (const h of sorted) {
        const d = new Date(h.date).toLocaleString('ru-RU');
        const pos = h.amount > 0;
        let tl = h.reason || h.event || 'Операция';
        if (h.type === 'guild_event_earn') tl = '🎯 ' + (h.event || 'Мероприятие');
        else if (h.type === 'guild_balance_recovery') tl = 'Восстановленный остаток (не начисление)';
        else if (h.type === 'guild_legacy_opening') tl = 'Перенос начального остатка DKP';
        else if (h.type === 'guild_treasury_distribution') tl = '🏰 ' + (h.reason || 'Выдача из казны');
        else if (h.type === 'guild_manual_add') tl = '💵 ' + (h.reason || 'Начисление');
        else if (h.type === 'guild_manual_sub') tl = '💸 ' + (h.reason || 'Списание');
        html += '<div class="dkp-history-item ' + escapeHtml(h.type) + '"><div class="history-info"><div class="history-event">' + escapeHtml(tl) + '</div><div class="history-date">' + d + '</div></div><div class="history-amount ' + (pos ? 'positive' : 'negative') + '">' + (pos && h.type !== 'guild_balance_recovery' ? '+' : '') + escapeHtml(h.amount) + '</div></div>';
    }
    html += '<div style="text-align:center;padding:8px;color:var(--text-dim);">Показано ' + state.history.length + ' из ' + state.total + '</div>';
    if (state.hasMore) html += '<div style="display:flex;justify-content:center;padding:12px;"><button id="loadMoreGuildDkpHistory" class="btn-back" onclick="loadMoreGuildDkpHistory()">Загрузить ещё</button></div>';
    list.innerHTML = html;
}

function loadMoreGuildDkpHistory() { return loadGuildDkpHistory({append:true}); }

async function loadGuildDkpHistory(options = {}) {
    const list = document.getElementById('guildDkpHistoryList');
    if (!list) return;
    const append = options.append === true;
    let state = guildDkpHistoryState;
    if (!append) {
        state = {generation:++guildDkpHistoryGeneration, scope:guildDkpScope_(), history:[], total:0, cursor:null, hasMore:false, loading:false};
        guildDkpHistoryState = state;
        if (!guildDkpHistoryCurrent_(state)) return;
        list.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    } else if (!guildDkpHistoryCurrent_(state) || state.loading || !state.hasMore || state.cursor == null) return;
    const cursor = append ? state.cursor : null;
    state.loading = true;
    const more = document.getElementById('loadMoreGuildDkpHistory');
    if (more) { more.disabled = true; more.textContent = 'Загрузка...'; }
    try {
        const payload = {action:'getGuildDKP', nickname:state.scope.user, guildId:state.scope.guildId, limit:50};
        if (cursor != null) payload.cursor = cursor;
        const r = await apiRequest(payload), res = await r.json();
        if (!guildDkpHistoryCurrent_(state)) return;
        if (!res.success) throw new Error(res.message || 'Ошибка загрузки истории');
        const data = res.data, total = data && data.historyTotal;
        const next = data && data.historyCursor;
        const validCursor = next === null || typeof next === 'string' && /^[1-9]\d*$/.test(next) && Number.isSafeInteger(Number(next));
        const end = cursor == null ? total : Number(cursor), start = next == null ? 0 : Number(next);
        if (!data || !Array.isArray(data.history) || data.history.some(h => !h || typeof h !== 'object' || Array.isArray(h)) ||
            !Number.isSafeInteger(total) || total < 0 || !validCursor || typeof data.historyHasMore !== 'boolean' ||
            data.historyHasMore !== (next !== null) || end > total || start !== Math.max(0, end - 50) ||
            data.history.length > 50 || data.history.length !== end - start || append && total < state.total) {
            throw new Error('Сервер вернул некорректную страницу истории DKP');
        }
        state.history = append ? state.history.concat(data.history) : data.history.slice();
        // Keep the first page's boundary. New appends are picked up on refresh,
        // so an in-progress cursor chain never claims to include newer records.
        if (!append) state.total = total;
        state.cursor = next;
        state.hasMore = data.historyHasMore;
        renderGuildDkpHistory_(state);
    } catch (e) {
        if (!guildDkpHistoryCurrent_(state)) return;
        if (append) {
            const retry = document.getElementById('loadMoreGuildDkpHistory');
            if (retry) { retry.disabled = false; retry.textContent = 'Не удалось загрузить. Повторить'; }
        } else list.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(e.message || 'Ошибка загрузки истории') + '</div>';
    } finally {
        if (state === guildDkpHistoryState && state.generation === guildDkpHistoryGeneration) state.loading = false;
    }
}

function showGuildSubmitDkpModal() {
    if (!window._myGuild) return;
    const modal=document.getElementById('guildSubmitDkpModal');
    if(!modal)return;
    modal.classList.remove('hidden');
    guild86DkpRequestId_=crypto.randomUUID();
    loadGuildEventsForSubmit();
}

function closeGuildSubmitDkpModal() { resetLegacyGuildDkpDraft_(); document.getElementById('guildSubmitDkpModal').classList.add('hidden'); }

let guild86DkpRequestId_=null;
async function guild86LoadRaidOptions_(){
    const scope=beginClientTask_('guild86:raid-select',{guild:true}),sel=document.getElementById('guild86DkpRaidSelect');
    if(!sel||!scope.guildId)return;
    sel.replaceChildren(new Option('Без привязки к рейду',''));
    try{const response=await apiRequest({action:'guildDevelopmentRead84',kind:'raids',guildId:scope.guildId},scope);
        const body=await response.json();if(!clientScopeCurrent_(scope)||!body.success)return;
        for(const row of body.rows||[])sel.add(new Option(String(row[2])+' — '+String(row[3]),String(row[0])));
    }catch(e){}
}


let legacyGuildDraftRevision_ = 0, legacyGuildDraftScope_ = null;
function resetLegacyGuildDkpDraft_() {
    legacyGuildDraftRevision_++; legacyGuildDraftScope_ = null;
    invalidateClientTask_('legacy-guild-ocr');
    guild86DkpRequestId_=null;guildUploadedScreenshots = []; guildRecognizedNicks = [];
    for (const id of ['guildScreenshotsPreview','guildRecognizedNicksList']) {
        const element = document.getElementById(id); if (element) element.textContent = '';
    }
}

async function loadGuildEventsForSubmit() {
    if(!guild86DkpRequestId_)guild86DkpRequestId_=crypto.randomUUID();
  guild86LoadRaidOptions_();
  const uiScope = beginClientTask_('dkp.js:loadGuildEventsForSubmit', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getGuildEvents', guildId: window._myGuild.id }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const sel = document.getElementById('guildDkpEventSelect');
        if (res.success && sel) {
            let html = '<option value="">— Выберите —</option>';
            for (const e of res.events) html += '<option value="' + escapeHtml(e.id) + '" data-dkp="' + e.dkp + '" data-name="' + escapeHtml(e.name) + '">' + escapeHtml(e.name) + ' (+' + e.dkp + ')</option>';
            sel.innerHTML = html;
        }
    } catch (e) { if (!uiCurrent()) return;}
}

function handleGuildScreenshotSelect(e) {
    const uiScope = captureClientScope_({guild:true});
    if (!clientScopeCurrent_(uiScope) || !uiScope.guildId) return;
    if (legacyGuildDraftScope_ && !clientScopeCurrent_(legacyGuildDraftScope_)) resetLegacyGuildDkpDraft_();
    legacyGuildDraftScope_ = uiScope; legacyGuildDraftRevision_++;
    const files = Array.from(e.target.files);
    for (const f of files) {
        if (!f.type.startsWith('image/')) continue;
        if (f.size > 2 * 1024 * 1024) { alert('Файл "' + f.name + '" > 2 МБ'); continue; }
        const id = 'gss_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const so = {id:id,file:f,base64:'',screenshotId:null,status:'uploading'};
        guildUploadedScreenshots.push(so);
        const active = () => clientScopeCurrent_(uiScope) && guildUploadedScreenshots.includes(so);
        const reader = new FileReader();
        reader.onload = async function(ev) {
            if (!active()) return;
            so.base64 = ev.target.result;
            renderGuildScreenshotsPreview();
            try {
                const compressed = await compressImage(ev.target.result, 1200, 0.8);
                if (!active()) return;
                const receipt=screenshotUploadPendingV18_('saveScreenshot',currentUser,uiScope.guildId||'global',{filename:f.name,imageData:compressed,submissionId:''});
                so.requestId=receipt.requestId; so.uploadReceipt=receipt;
                const r = await apiRequest({ action: 'saveScreenshot', imageData: compressed, filename: f.name, requestId:receipt.requestId }, uiScope);
                if (!r.ok) throw new Error('HTTP ' + r.status);
                const res = await r.json();
                if (!active()) return;
                if (res.success && res.requestId===receipt.requestId && res.screenshotId==='SS_'+receipt.requestId) {
                    screenshotUploadCompleteV18_(receipt); so.uploadReceipt=null; so.screenshotId = res.screenshotId; so.status = 'done';
                } else { so.status = 'error'; so.error = res.message || 'Сервер не подтвердил ID загрузки'; }
            } catch (err) { if (!active()) return; so.status = 'error'; }
            renderGuildScreenshotsPreview();
            if (guildUploadedScreenshots.every(s => s.status !== 'uploading')) runGuildOcr();
        };
        reader.onerror = function() { if (active()) { so.status = 'error'; renderGuildScreenshotsPreview(); } };
        reader.readAsDataURL(f);
    }
    e.target.value = '';
}

function renderGuildScreenshotsPreview() {
    const el = document.getElementById('guildScreenshotsPreview');
    if (!el) return;
    let html = '';
    for (const s of guildUploadedScreenshots) {
        let sh = '';
        if (s.status === 'uploading') sh = '<div class="upload-progress">...</div>';
        else if (s.status === 'error') sh = '<div class="upload-progress" style="color:var(--danger);">✕</div>';
        else if (s.status === 'done') sh = '<div class="upload-progress" style="color:var(--success);">✓</div>';
        html += '<div class="screenshot-thumb"><img src="' + safeImageAttribute(s.base64) + '" onclick="openImageModal(\'' + escapeForOnclick(s.base64) + '\')" style="cursor:pointer;"><button class="remove-btn" onclick="removeGuildScreenshot(\'' + escapeForOnclick(s.id) + '\')">✕</button>' + sh + '</div>';
    }
    el.innerHTML = html;
}

function removeGuildScreenshot(id) {
    legacyGuildDraftRevision_++; invalidateClientTask_('legacy-guild-ocr');
    guildUploadedScreenshots = guildUploadedScreenshots.filter(s => s.id !== id);
    renderGuildScreenshotsPreview();
}

async function runGuildOcr() {
    const task = beginClientTask_('legacy-guild-ocr', {guild:true});
    const revision = legacyGuildDraftRevision_, shots = guildUploadedScreenshots.slice();
    const active = () => clientScopeCurrent_(task) && revision === legacyGuildDraftRevision_;
    const pb = document.getElementById('guildOcrProgressBlock');
    const pt = document.getElementById('guildOcrProgressText');
    const pbr = document.getElementById('guildOcrProgressBar');
    const nb = document.getElementById('guildRecognizedNicksBlock');
    const mi = document.getElementById('guildOcrMatchInfo');
    if (!pb || !pt || !pbr || !nb) return;
    pb.classList.remove('hidden');
    pbr.style.width = '0%';
    guildRecognizedNicks = [];
    if (typeof Tesseract === 'undefined') { pt.innerText = '⚠️ Tesseract не загружен'; nb.classList.remove('hidden'); return; }
    pt.innerText = 'Загрузка OCR...';
    pbr.style.width = '10%';
    let guildMembersList = [];
    try {
        const r = await apiRequest({ action: 'getGuildMembersList', guildId: task.guildId }, task);
        const res = await r.json();
        if (!active()) return;
        if (res.success) guildMembersList = res.members.map(m => m.name);
    } catch (e) { if (!active()) return; }
    const allText = [];
    try {
        await runTesseractWorkerV18(async function(worker) {
            for (let i = 0; i < shots.length; i++) {
                if (!active()) return;
                const s = shots[i];
                if (s.status !== 'done') continue;
                pt.innerText = 'Скрин ' + (i + 1) + '/' + guildUploadedScreenshots.length;
                try {
                    const processed = await preprocessImage(s.base64);
                    if (!active()) return;
                    const result = await worker.recognize(processed);
                    if (!active()) return;
                    if (result && result.data && result.data.text) allText.push(result.data.text);
                } catch (e) {}
            }
        }, function(message) {
            if (!active()) return;
            if (message && message.status === 'recognizing text' && message.progress) {
                pbr.style.width = (10 + Math.round(message.progress * 80)) + '%';
                pt.innerText = 'Распознавание: ' + Math.round(message.progress * 100) + '%';
            }
        });
    } catch (e) { if (!active()) return; pt.innerText = '❌ OCR ошибка: ' + (e.message || 'не удалось запустить распознавание'); nb.classList.remove('hidden'); return; }
    if (!active()) return;
    const fullText = allText.join('\n');
    const recognizedWords = extractNicksFromText(fullText);
    const matched = [];
    for (const word of recognizedWords) {
        const wl = word.toLowerCase();
        for (const member of guildMembersList) {
            if (member.toLowerCase() === wl) { matched.push(member); break; }
        }
    }
    guildRecognizedNicks = [...new Set(matched)];
    pbr.style.width = '100%';
    pt.innerText = '✅ Готово: ' + guildRecognizedNicks.length + ' участников гильдии';
    if (mi) mi.innerHTML = '<div style="font-size:9px;color:var(--success);">🏰 Найдено участников гильдии: <b>' + guildRecognizedNicks.length + '</b></div>';
    renderGuildRecognizedNicks();
    nb.classList.remove('hidden');
}

function renderGuildRecognizedNicks() {
    const l = document.getElementById('guildRecognizedNicksList');
    if (!l) return;
    let html = '';
    for (let i = 0; i < guildRecognizedNicks.length; i++) {
        const n = guildRecognizedNicks[i];
        html += '<div class="nick-item" style="border-color:var(--success);background:var(--success-soft);padding:4px 8px;"><input type="text" value="' + escapeHtml(n) + '" onchange="updateGuildNick(' + i + ', this.value)" style="background:transparent;border:none;flex:1;"><span style="color:var(--success);font-size:10px;margin-left:4px;font-weight:700;">✓</span><button class="remove-nick-btn" onclick="removeGuildNick(' + i + ')">✕</button></div>';
    }
    l.innerHTML = html;
}

function updateGuildNick(i, v) { legacyGuildDraftRevision_++; guildRecognizedNicks[i] = v.trim(); }
function removeGuildNick(i) { legacyGuildDraftRevision_++; guildRecognizedNicks.splice(i, 1); renderGuildRecognizedNicks(); }

async function submitGuildDkpSubmission() {
    const uiScope = captureClientScope_({guild:true});
    const revision = legacyGuildDraftRevision_;
    const uiCurrent = () => clientScopeCurrent_(uiScope) && revision === legacyGuildDraftRevision_;
    if (!uiCurrent() || !uiScope.guildId || legacyGuildDraftScope_ && !clientScopeCurrent_(legacyGuildDraftScope_)) return;
    const s = document.getElementById('guildDkpEventSelect');
    const so = s.options[s.selectedIndex];
    const eid = s.value;
    const en = so ? so.dataset.name : '';
    const ed = so ? so.dataset.dkp : 0;
    const msg = document.getElementById('guildSubmitDkpMessage');
    if (guildUploadedScreenshots.some(s => s.status === 'uploading')) { if (msg) { msg.innerText = 'Дождитесь загрузки скриншотов'; msg.style.display = 'block'; } return; }
    if (!eid) { if (msg) { msg.className = 'message error'; msg.innerText = 'Выберите мероприятие'; msg.style.display = 'block'; } return; }
    if (guildRecognizedNicks.length === 0) { if (msg) { msg.className = 'message error'; msg.innerText = 'Добавьте участника'; msg.style.display = 'block'; } return; }
    const sids = guildUploadedScreenshots.filter(s => s.status === 'done' && s.screenshotId).map(s => s.screenshotId);
    try {
        const r = await apiRequest({ action: 'submitGuildDKP', guildId: window._myGuild.id, submitter: currentUser, eventId: eid, eventName: en, eventDkp: Number(ed), screenshotIds: sids, recognizedNicks: guildRecognizedNicks,
          requestId:guild86DkpRequestId_||(guild86DkpRequestId_=crypto.randomUUID()),raidId:document.getElementById('guild86DkpRaidSelect')?.value||'' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (msg) {
            if (res.success) {
                msg.className = 'message success';
                msg.innerText = '✅ ' + res.message;
                setTimeout(function() { if (!uiCurrent()) return; closeGuildSubmitDkpModal(); guildUploadedScreenshots = []; guildRecognizedNicks = []; }, 1500);
            } else { msg.className = 'message error'; msg.innerText = '❌ ' + res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; msg.style.display = 'block'; } }
}


// ============================================================
// 💰 КОЭФФИЦИЕНТЫ И ШТРАФЫ
// ============================================================

async function loadEventCoefficientSettings() {
    const uiScope = beginClientTask_('dkp.js:loadEventCoefficientSettings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getEventCoefficientSettings' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.settings) {
            const s = res.settings;
            const el1 = document.getElementById('eventCoefEnabled'); if (el1) el1.checked = s.enabled;
            const el2 = document.getElementById('eventCoefMode'); if (el2) el2.value = s.mode;
            const el3 = document.getElementById('eventCoefValue'); if (el3) el3.value = s.value;
            const el4 = document.getElementById('eventCoefList'); if (el4) el4.value = (s.selectiveList || []).join(', ');
            const el5 = document.getElementById('eventCoefListRow'); if (el5) el5.style.display = s.mode === 'selective' ? 'flex' : 'none';
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function saveEventCoefficientSettings() {
    const uiScope = beginClientTask_('dkp.js:saveEventCoefficientSettings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const m = document.getElementById('eventCoefSettingsMessage');
    const ls = document.getElementById('eventCoefList').value;
    const sl = ls ? ls.split(',').map(function(s) { return s.trim(); }).filter(function(s) { return s; }) : [];
    try {
        const r = await apiRequest({ action: 'saveEventCoefficientSettings', enabled: document.getElementById('eventCoefEnabled').checked, mode: document.getElementById('eventCoefMode').value, value: Number(document.getElementById('eventCoefValue').value), selectiveList: sl }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ Сохранено'; }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка'; } }
    if (m) { m.style.display = 'block'; setTimeout(function() { if (!uiCurrent()) return; m.style.display = 'none'; }, 3000); }
}

async function loadPlayersForEventCoefSelect() {
    const uiScope = beginClientTask_('dkp.js:loadPlayersForEventCoefSelect', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getAllPlayersForValidation' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const s = document.getElementById('playerEventCoefSelect');
        if (res.success && s) {
            let html = '<option value="">— Выберите игрока —</option>';
            for (let i = 0; i < res.nicks.length; i++) html += '<option value="' + escapeHtml(res.nicks[i]) + '">' + escapeHtml(res.nicks[i]) + '</option>';
            s.innerHTML = html;
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function loadPlayerEventCoefSettings() {
    const uiScope = beginClientTask_('dkp.js:player-coef-settings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const n = document.getElementById('playerEventCoefSelect').value;
    const f = document.getElementById('playerEventCoefForm');
    if (!n) { if (f) f.style.display = 'none'; return; }
    if (f) f.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getPlayerEventCoefSettings', nickname: n }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.settings) {
            const s = res.settings;
            const el1 = document.getElementById('playerEventCoefEnabled'); if (el1) el1.checked = s.enabled;
            const el2 = document.getElementById('playerEventCoefMode'); if (el2) el2.value = s.mode;
            const el3 = document.getElementById('playerEventCoefValue'); if (el3) el3.value = s.value;
        } else {
            const el1 = document.getElementById('playerEventCoefEnabled'); if (el1) el1.checked = false;
            const el2 = document.getElementById('playerEventCoefMode'); if (el2) el2.value = 'disabled';
            const el3 = document.getElementById('playerEventCoefValue'); if (el3) el3.value = 1;
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function savePlayerEventCoefSettings() {
    const uiScope = beginClientTask_('dkp.js:player-coef-settings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const n = document.getElementById('playerEventCoefSelect').value;
    if (!n) { alert('Выберите игрока'); return; }
    const m = document.getElementById('playerEventCoefMessage');
    try {
        const r = await apiRequest({ action: 'savePlayerEventCoefSettings', nickname: n, enabled: document.getElementById('playerEventCoefEnabled').checked, mode: document.getElementById('playerEventCoefMode').value, value: Number(document.getElementById('playerEventCoefValue').value) }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ Сохранено для ' + n; }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка'; } }
    if (m) { m.style.display = 'block'; setTimeout(function() { if (!uiCurrent()) return; m.style.display = 'none'; }, 3000); }
}

async function loadPenaltySettings() {
    const uiScope = beginClientTask_('dkp.js:loadPenaltySettings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getPenaltySettings' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.settings) {
            const s = res.settings;
            const el1 = document.getElementById('penaltyEnabled'); if (el1) el1.checked = s.enabled;
            const el2 = document.getElementById('penaltyPercent'); if (el2) el2.value = s.penaltyPercent;
            const el3 = document.getElementById('penaltyPeriodType'); if (el3) el3.value = s.periodType;
            const el4 = document.getElementById('penaltyCustomDays'); if (el4) el4.value = s.customDays;
            const el5 = document.getElementById('penaltyMissPercent'); if (el5) el5.value = s.missPercent;
            const el6 = document.getElementById('penaltyCustomDaysRow'); if (el6) el6.style.display = s.periodType === 'custom_days' ? 'flex' : 'none';
            const el7 = document.getElementById('penaltyMissPercentRow'); if (el7) el7.style.display = s.periodType === 'miss_percent' ? 'flex' : 'none';
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function savePenaltySettings() {
    const uiScope = beginClientTask_('dkp.js:savePenaltySettings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const m = document.getElementById('penaltySettingsMessage');
    try {
        const r = await apiRequest({ action: 'savePenaltySettings', enabled: document.getElementById('penaltyEnabled').checked, penaltyPercent: Number(document.getElementById('penaltyPercent').value), periodType: document.getElementById('penaltyPeriodType').value, customDays: Number(document.getElementById('penaltyCustomDays').value), missPercent: Number(document.getElementById('penaltyMissPercent').value) }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ Сохранено'; }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка'; } }
    if (m) { m.style.display = 'block'; setTimeout(function() { if (!uiCurrent()) return; m.style.display = 'none'; }, 3000); }
}

async function applyPenalties() {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    if (!confirm('⚠️ Применить штрафы ко всем?')) return;
    const m = document.getElementById('penaltySettingsMessage');
    if (m) { m.innerText = 'Применение...'; m.className = 'message'; m.style.display = 'block'; }
    try {
        const r = await apiRequest({ action: 'applyPenalties', appliedBy: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = res.message; }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка'; } }
}

async function loadPlayersForPenaltySelect() {
    const uiScope = beginClientTask_('dkp.js:loadPlayersForPenaltySelect', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    try {
        const r = await apiRequest({ action: 'getAllPlayersForValidation' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const s = document.getElementById('playerPenaltySelect');
        if (res.success && s) {
            let html = '<option value="">— Выберите игрока —</option>';
            for (let i = 0; i < res.nicks.length; i++) html += '<option value="' + escapeHtml(res.nicks[i]) + '">' + escapeHtml(res.nicks[i]) + '</option>';
            s.innerHTML = html;
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function loadPlayerPenaltySettings() {
    const uiScope = beginClientTask_('dkp.js:player-penalty-settings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const n = document.getElementById('playerPenaltySelect').value;
    const f = document.getElementById('playerPenaltyForm');
    if (!n) { if (f) f.style.display = 'none'; return; }
    if (f) f.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getPlayerPenaltySettings', nickname: n }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success && res.settings) {
            const s = res.settings;
            const el1 = document.getElementById('playerPenaltyEnabled'); if (el1) el1.checked = s.enabled;
            const el2 = document.getElementById('playerPenaltyPercent'); if (el2) el2.value = s.penaltyPercent;
            const el3 = document.getElementById('playerPenaltyPeriodType'); if (el3) el3.value = s.periodType;
            const el4 = document.getElementById('playerPenaltyCustomDays'); if (el4) el4.value = s.customDays;
            const el5 = document.getElementById('playerPenaltyMissPercent'); if (el5) el5.value = s.missPercent;
            const el6 = document.getElementById('playerCustomDaysRow'); if (el6) el6.style.display = s.periodType === 'custom_days' ? 'flex' : 'none';
            const el7 = document.getElementById('playerMissPercentRow'); if (el7) el7.style.display = s.periodType === 'miss_percent' ? 'flex' : 'none';
        } else {
            const el1 = document.getElementById('playerPenaltyEnabled'); if (el1) el1.checked = false;
            const el2 = document.getElementById('playerPenaltyPercent'); if (el2) el2.value = 10;
            const el3 = document.getElementById('playerPenaltyPeriodType'); if (el3) el3.value = 'week';
            const el4 = document.getElementById('playerPenaltyCustomDays'); if (el4) el4.value = 7;
            const el5 = document.getElementById('playerPenaltyMissPercent'); if (el5) el5.value = 50;
            const el6 = document.getElementById('playerCustomDaysRow'); if (el6) el6.style.display = 'none';
            const el7 = document.getElementById('playerMissPercentRow'); if (el7) el7.style.display = 'none';
        }
    } catch (e) { if (!uiCurrent()) return;}
}

async function savePlayerPenaltySettings() {
    const uiScope = beginClientTask_('dkp.js:player-penalty-settings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const n = document.getElementById('playerPenaltySelect').value;
    if (!n) { alert('Выберите игрока'); return; }
    const m = document.getElementById('playerPenaltyMessage');
    try {
        const r = await apiRequest({ action: 'savePlayerPenaltySettings', nickname: n, enabled: document.getElementById('playerPenaltyEnabled').checked, penaltyPercent: Number(document.getElementById('playerPenaltyPercent').value), periodType: document.getElementById('playerPenaltyPeriodType').value, customDays: Number(document.getElementById('playerPenaltyCustomDays').value), missPercent: Number(document.getElementById('playerPenaltyMissPercent').value) }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ Сохранено для ' + n; }
            else { m.className = 'message error'; m.innerText = res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (m) { m.className = 'message error'; m.innerText = 'Ошибка'; } }
    if (m) { m.style.display = 'block'; setTimeout(function() { if (!uiCurrent()) return; m.style.display = 'none'; }, 3000); }
}

async function loadAllSettings() {
    loadAuctionSettings();
    loadPenaltySettings();
    loadPlayersForPenaltySelect();
    loadEventCoefficientSettings();
    loadPlayersForEventCoefSelect();
}

// ============================================================
// 💾 АРХИВ DKP
// ============================================================

async function archiveDKP() {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    if (!confirm('Создать резервную копию DKP?')) return;
    const msg = document.getElementById('archiveMessage');
    if (msg) { msg.className = 'message'; msg.innerText = '⏳ Создание...'; msg.style.display = 'block'; }
    try {
        const r = await apiRequest({ action: 'archiveDKP' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (msg) {
            if (res.success) { msg.className = 'message success'; msg.innerText = res.message; }
            else { msg.className = 'message error'; msg.innerText = '❌ ' + res.message; }
        }
    } catch (e) { if (!uiCurrent()) return; if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка: ' + e.message; } }
    if (msg) setTimeout(function() { if (!uiCurrent()) return; msg.style.display = 'none'; }, 6000);
}
