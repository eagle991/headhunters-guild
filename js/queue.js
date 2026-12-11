// ============================================================
// 📦 ОЧЕРЕДЬ ВЫДАЧИ
// ============================================================

let queueLoadedScopeV18 = null, queueRosterScopeV18 = null, queueCatalogScopeV18 = null;
let queueCanManageV18 = false;

function canManageQueue_() {
    return queueCanManageV18 && clientScopeCurrent_(queueLoadedScopeV18);
}

function updateQueueAccess_(canManage) {
    queueCanManageV18 = canManage === true;
    const tab = document.getElementById('tabQueueAdd');
    if (tab) tab.classList.toggle('hidden', !queueCanManageV18);
    const form = document.getElementById('queueAddContent');
    if (!queueCanManageV18 && form && !form.classList.contains('hidden')) switchQueueTab('list', null, {deferLoad:true});
}

function resetQueueAccess_() {
    queueLoadedScopeV18 = null; queueRosterScopeV18 = null; queueCatalogScopeV18 = null;
    updateQueueAccess_(false);
    switchQueueTab('list', null, {deferLoad:true});
}

async function loadQueueItems() {
    const uiScope = beginClientTask_('queue.js:loadQueueItems', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    queueLoadedScopeV18 = null;

    try {
        const r = await apiRequest({ action: 'getQueueItems' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const l = document.getElementById('queueItemsList');
        if (!l) return;
        if(!res.success){updateQueueAccess_(false);window._queueGuildId=null;l.textContent=res.message||'Очередь недоступна';return;}
        if (window._myGuild && window._myGuild.id !== res.guildId) { updateQueueAccess_(false); window._queueGuildId=null; return; }
        window._queueGuildId=res.guildId;
        queueLoadedScopeV18 = captureClientScope_({guild:true});
        updateQueueAccess_(!!res.canManage && !!res.enabled);
        if (res.items.length > 0) {
            let html = '';
            for (let i = 0; i < res.items.length; i++) {
                const it = res.items[i];
                const sc = it.status === 'given' ? 'given' : 'pending';
                const sb = it.status === 'given' ? '<span class="given-badge given">✅ Выдан</span>' : '<span class="given-badge not-given">⚠️ Ожидает</span>';
                html += '<div class="queue-item-card ' + sc + '"><div class="queue-item-info"><div class="queue-item-name">' + escapeHtml(it.itemName) + '</div><div class="queue-item-meta">' + escapeHtml(it.itemSection) + ' | ' + escapeHtml(it.itemTier) + ' | ' + escapeHtml(it.itemColor);
                if (it.itemEnhancement > 0) html += ' +' + it.itemEnhancement;
                html += '</div><div class="queue-item-meta">Получатель: <span class="queue-item-recipient" onclick="viewPlayerCabinet(\'' + escapeForOnclick(it.recipient) + '\')">' + renderPlayerNickWithBioColor(it.recipient, null, true, true) + '</span>';
                if (it.notes) html += ' | 📝 ' + escapeHtml(it.notes);
                html += '</div></div><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">' + sb;
                if (canManageQueue_()) {
                    html += '<button class="btn-edit" style="width:auto;margin-top:0;font-size:9px;padding:3px 6px;" onclick="markQueueItemGiven(\'' + escapeForOnclick(it.id) + '\',' + (it.status !== 'given') + ')">' + (it.status === 'given' ? '↩ Отменить' : '✓ Выдать') + '</button>';
                    html += '<button class="btn-remove" onclick="deleteQueueItem(\'' + escapeForOnclick(it.id) + '\')">🗑</button>';
                }
                html += '</div></div>';
            }
            l.innerHTML = html;
        } else l.innerHTML = '<div class="empty-state">Очередь пуста</div>';
    } catch (e) { if (!uiCurrent()) return;updateQueueAccess_(false);const l=document.getElementById('queueItemsList');if(l)l.textContent='Ошибка загрузки очереди';window._queueGuildId=null;}
}

async function loadAllItemsForQueueSelect() {
    const uiScope = beginClientTask_('queue.js:loadAllItemsForQueueSelect', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    queueCatalogScopeV18 = null;

    try {
        const r = await apiRequest({ action: 'getItemsWithIcons' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const s = document.getElementById('queueItemSelect');
        if (!s) return;
        if (res.success && res.items && res.items.length > 0) {
            const bs = {};
            for (let i = 0; i < res.items.length; i++) {
                const it = res.items[i];
                if (!bs[it.section]) bs[it.section] = [];
                bs[it.section].push(it);
            }
            let html = '<option value="">— Выберите предмет —</option>';
            const colorEmojis = { 'Белый': '⚪', 'Зеленый': '🟢', 'Синий': '🔵', 'Фиолетовый': '🟣', 'Желтый': '🟡', 'Красный': '🔴' };
            const keys = Object.keys(bs).sort();
            for (let i = 0; i < keys.length; i++) {
                const sec = keys[i];
                html += '<optgroup label="' + escapeHtml(sec) + '">';
                for (let j = 0; j < bs[sec].length; j++) {
                    const it = bs[sec][j];
                    const cEmoji = colorEmojis[it.color] || '⚪';
                    html += '<option value="' + it.id + '">' + cEmoji + ' ' + escapeHtml(it.name) + ' (' + escapeHtml(it.tier || 'т0') + ', ' + escapeHtml(it.color) + ')</option>';
                }
                html += '</optgroup>';
            }
            s.innerHTML = html;
            window._allQueueItems = res.items;
            queueCatalogScopeV18 = captureClientScope_({guild:true});
        } else s.innerHTML = '<option value="">— Нет предметов —</option>';
    } catch (e) { if (!uiCurrent()) return;}
}

function fillQueueItemDetails() {
    if (!clientScopeCurrent_(queueCatalogScopeV18)) return;
    const s = document.getElementById('queueItemSelect');
    const id = s ? s.value : '';
    if (!id || !window._allQueueItems) return;
    const it = window._allQueueItems.find(function(i) { return i.id === parseInt(id); });
    if (!it) return;
    const el1 = document.getElementById('queueItemName'); if (el1) el1.value = it.name;
    const el2 = document.getElementById('queueItemSection'); if (el2) el2.value = it.section;
    const el3 = document.getElementById('queueItemTier'); if (el3) el3.value = it.tier || '';
    const el4 = document.getElementById('queueItemColor'); if (el4) el4.value = it.color || 'Белый';
    const el5 = document.getElementById('queueItemEnhancement'); if (el5) el5.value = it.enhancement || 0;
    const el6 = document.getElementById('queueItemPrime'); if (el6) el6.checked = it.isPrime || false;
    const el7 = document.getElementById('queueItemBoss'); if (el7) el7.checked = it.isBoss || false;
}

async function loadPlayersForQueue() {
    const uiScope = beginClientTask_('queue.js:loadPlayersForQueue', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    queueRosterScopeV18 = null;

    try {
        const r = await apiRequest({ action: 'getMyGuildRoster' }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        const s = document.getElementById('queueRecipient');
        if(s&&!res.success){s.replaceChildren();return;}
        if (res.success && s) {
            if (window._myGuild && window._myGuild.id !== res.guildId) return;
            let html = '<option value="">— Выберите игрока —</option>';
            for (let i = 0; i < res.nicks.length; i++) html += '<option value="' + escapeHtml(res.nicks[i]) + '">' + escapeHtml(res.nicks[i]) + '</option>';
            s.innerHTML = html;
            queueRosterScopeV18 = captureClientScope_({guild:true});
        }
    } catch (e) { if (!uiCurrent()) return;}
}

// Only an authenticated user/guild and the submitted fields bind an unresolved
// create intent. Never put tokens in this journal. Retain failures for manual retry.
function queueCreateJournalKey_(user,guild){return 'rf_queue_create_v18:'+String(user).trim().toLowerCase()+':'+String(guild);}
function queueCreateCanonical_(payload){
    return JSON.stringify(['createQueueItem',payload.guildId,payload.itemName,payload.recipient,payload.itemSection,payload.itemTier,payload.itemColor,payload.itemEnhancement,payload.isPrime,payload.isBoss,payload.notes]);
}
function queueCreateUuid_(){
    if(globalThis.crypto && typeof globalThis.crypto.randomUUID==='function')return globalThis.crypto.randomUUID();
    // The UUID is a deduplication marker, never an authorization credential.
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
        const v=Math.floor(Math.random()*16);return (c==='x'?v:(v&3|8)).toString(16);
    });
}
function queueCreateJournal_(key){
    const raw=localStorage.getItem(key);if(!raw)return [];
    try{
        const value=JSON.parse(raw);
        if(Array.isArray(value)&&value.length<=30&&value.every(e=>typeof e.id==='string'&&typeof e.canonical==='string'))return value;
    }catch(_){}
    throw new Error('Повреждён журнал очереди. Сверьте список перед повтором.');
}
let queueCreationPending = null;
async function createQueueItem() {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (queueCreationPending && clientScopeCurrent_(queueCreationPending)) return;
    if (!window._queueGuildId || !canManageQueue_() || !clientScopeCurrent_(queueRosterScopeV18)) { alert('Обновите очередь и состав перед созданием записи'); return; }
    if (currentRole === 'Гость') { alert('👁 Гости не могут'); return; }
    const iname = document.getElementById('queueItemName').value.trim();
    const rec = document.getElementById('queueRecipient').value;
    const isec = document.getElementById('queueItemSection').value;
    const itier = document.getElementById('queueItemTier').value;
    const icol = document.getElementById('queueItemColor').value;
    const selectedId = document.getElementById('queueItemSelect').value;
    if (selectedId && !clientScopeCurrent_(queueCatalogScopeV18)) { alert('Обновите каталог предметов'); return; }
    const selected = (window._allQueueItems || []).find(item => String(item.id) === selectedId);
    const ienh = document.getElementById('queueItemEnhancement')?.value ?? selected?.enhancement ?? 0;
    const ip = document.getElementById('queueItemPrime')?.checked ?? (selected?.isPrime === true);
    const ib = document.getElementById('queueItemBoss')?.checked ?? (selected?.isBoss === true);
    const n = document.getElementById('queueItemNotes').value.trim();
    if (!iname || !rec) { alert('Заполните название и получателя'); return; }
    const draft = ['queueItemSelect','queueItemName','queueRecipient','queueItemSection','queueItemTier','queueItemColor','queueItemEnhancement','queueItemPrime','queueItemBoss','queueItemNotes'].map(id => {
        const element = document.getElementById(id);
        return {id,element,value:element?.value,checked:element?.checked};
    });
    const sameDraft = () => draft.every(field => document.getElementById(field.id) === field.element && field.element?.value === field.value && field.element?.checked === field.checked);
    const payload={action:'createQueueItem',guildId:window._queueGuildId||undefined,itemName:iname,
        recipient:rec,itemSection:isec,itemTier:itier,itemColor:icol,itemEnhancement:Number(ienh),
        isPrime:ip,isBoss:ib,notes:n,createdBy:currentUser};
    const journalKey=queueCreateJournalKey_(currentUser,payload.guildId);
    queueCreationPending = uiScope;
    try {
        const canonical=queueCreateCanonical_(payload);
        const entries=queueCreateJournal_(journalKey);
        let pending=entries.find(e=>e.canonical===canonical);
        if(!pending){
            if(entries.length && !confirm('Есть неподтверждённое создание очереди. Проверьте список, прежде чем отправить другую запись. Продолжить?'))return;
            if(entries.length>=30)throw new Error('Слишком много неподтверждённых записей; нужна сверка очереди');
            pending={id:queueCreateUuid_(),canonical};entries.push(pending);
            localStorage.setItem(journalKey,JSON.stringify(entries));
        }
        const r=await apiRequest({...payload,requestId:pending.id},uiScope);
        const res=await r.json();
        if(!uiCurrent())return;
        if(res.success){
            if(res.requestId!==undefined && res.requestId!==pending.id)throw new Error('Сервер подтвердил другой ID; проверьте очередь');
            const stored=queueCreateJournal_(journalKey).filter(e=>e.id!==pending.id);
            if(stored.length)localStorage.setItem(journalKey,JSON.stringify(stored));
            else localStorage.removeItem(journalKey);
            const unchanged = sameDraft();
            alert('✅ ' + (res.message || 'Запись добавлена') + '\n' + iname + ' → ' + rec + (unchanged ? '' : '\nНовые изменения в форме ещё не отправлены.'));
            if (!uiCurrent() || !sameDraft()) return;
            document.getElementById('queueItemName').value = '';
            document.getElementById('queueItemNotes').value = '';
            switchQueueTab('list', { target: document.getElementById('tabQueueList') });
        } else alert('❌ ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('❌ Ошибка'); } finally { if (queueCreationPending === uiScope) queueCreationPending = null; }
}

async function markQueueItemGiven(id, g) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    if (!canManageQueue_()) return;

    if (!confirm((g ? 'Выдать' : 'Отменить') + '?')) return;
    try {
        const r = await apiRequest({ action: 'markQueueItemGiven', guildId: window._queueGuildId || undefined, queueId: id, given: g, role: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert(res.message); loadQueueItems(); loadMyUnifiedLootHistory(); }
        else alert('Ошибка: ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('Ошибка: ' + e.message); }
}

async function deleteQueueItem(id) {
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    if (!canManageQueue_()) return;

    if (!confirm('Удалить?')) return;
    try {
        const r = await apiRequest({ action: 'deleteQueueItem', guildId: window._queueGuildId || undefined, queueId: id, role: currentRole }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) { alert(res.message); loadQueueItems(); }
        else alert('Ошибка: ' + res.message);
    } catch (e) { if (!uiCurrent()) return; alert('Ошибка: ' + e.message); }
}

async function loadMyUnifiedLootStats() {
    const uiScope = beginClientTask_('queue.js:loadMyUnifiedLootStats', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!currentUser) return;
    const b = document.getElementById('myUnifiedLootStats');
    if (!b) return;
    try {
        const r = await apiRequest({ action: 'getUnifiedLootStats', nickname: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (!res.success || !res.stats || res.stats.length === 0) {
            b.innerHTML = '<div class="empty-state">Вы ещё ничего не получали</div>';
            return;
        }
        let html = '';
        for (let i = 0; i < res.stats.length; i++) {
            const s = res.stats[i];
            let sh = '';
            for (let j = 0; j < s.sources.length; j++) {
                const x = s.sources[j];
                const bc = x.type === 'auction' ? 'auction' : 'queue';
                const bt = x.type === 'auction' ? '🔨' : '📦';
                sh += '<span class="source-badge ' + bc + '">' + bt + ' ' + escapeHtml(x.source) + '</span>';
            }
            html += '<div class="unified-loot-stat"><div class="unified-loot-header"><div class="unified-loot-name">' + escapeHtml(s.itemName) + '</div><div class="unified-loot-count">×' + s.count + '</div></div><div class="unified-loot-sources">' + sh + '</div></div>';
        }
        b.innerHTML = html;
    } catch (e) { if (!uiCurrent()) return; b.innerHTML = '<div class="empty-state">Ошибка</div>'; }
}

async function loadMyUnifiedLootHistory() {
    const uiScope = beginClientTask_('queue.js:loadMyUnifiedLootHistory', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    if (!currentUser) return;
    const b = document.getElementById('myUnifiedLootHistory');
    if (!b) return;
    try {
        const r = await apiRequest({ action: 'getPlayerUnifiedLootHistory', nickname: currentUser }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (!res.success || !res.history || res.history.length === 0) {
            b.innerHTML = '<div class="empty-state">История пуста</div>';
            return;
        }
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
    } catch (e) { if (!uiCurrent()) return; b.innerHTML = '<div class="empty-state">Ошибка</div>'; }
}
