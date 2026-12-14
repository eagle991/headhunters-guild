// ============================================================
// 🏰 АДМИНКА ГИЛЬДИИ
// ============================================================

function openGuildAdminTabV18(tab) {
    // Choose the requested section once; a later header response must not
    // move the user back to the members tab.
    switchMainTab('guildAdmin', {target:document.getElementById('tabGuildAdmin')}, {deferLoad:true});
    return loadGuildAdmin(tab);
}

async function loadGuildAdmin(tab = 'members') {
    const uiScope = beginClientTask_('guild-admin.js:loadGuildAdmin', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);
    const guild = window._myGuild;
    const panel = document.getElementById('guildAdminPanel');
    const notice = document.getElementById('guildAdminAccessNotice');
    const canManage = guild && (typeof guildManagerV101_ === 'function' ? guildManagerV101_() : guild.role === 'leader');
    if (panel) panel.classList.toggle('hidden', !canManage);
    if (notice) {
        notice.classList.toggle('hidden', !!canManage);
        notice.textContent = canManage ? '' : guild ? '⛔ Доступ только для лидеров и офицеров' : '⚠️ Вы не состоите в гильдии';
    }
    if (!canManage) {
        document.getElementById('guildAdminName').innerText = '—';
        document.getElementById('guildAdminRole').innerText = '—';
        document.getElementById('guildAdminMembersCount').innerText = '—';
        return;
    }
    document.getElementById('guildAdminName').innerText = guild.name;
    document.getElementById('guildAdminRole').innerText = guild.role === 'leader' ? '👑 Лидер' : '⭐ Офицер';
    document.getElementById('guildAdminMembersCount').innerText = '—';
    if (!['members','dkp','events','pending','settings','gear','invites','freshness','review','planner','audit','history'].includes(tab)) tab = 'members';
    if (typeof canGuildAdminTabV115_ === 'function' && !canGuildAdminTabV115_(tab)) tab=['members','invites','events','dkp','pending','review','planner'].find(canGuildAdminTabV115_) || 'members';
    switchGuildAdminTab(tab, null);
    try {
        const r = await apiRequest({ action: 'getGuildInfo', guildId: guild.id }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (res.success) document.getElementById('guildAdminMembersCount').innerText = res.members.length;
    } catch (e) { if (!uiCurrent()) return;}
}

async function loadGuildAdminMembers() {
    const uiScope = beginClientTask_('guild-admin.js:loadGuildAdminMembers', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const list = document.getElementById('guildAdminMembersList');
    if (!list) return;
    list.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    try {
        const r = await apiRequest({ action: 'getGuildInfo', guildId: window._myGuild.id }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (!res.success) { list.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
        const members = res.members;
        const myRole = window._myGuild.role;
        const isLeader = myRole === 'leader';
        const isOfficer = myRole === 'officer';
        const officersCount = members.filter(m => m.role === 'officer').length;
        let html = '';
        for (const m of members) {
            const roleLabel = m.role === 'leader' ? '👑 Лидер' : m.role === 'officer' ? '⭐ Офицер' : '👤 Участник';
            const roleClass = m.role;
            html += '<div class="guild-member-item"><span class="guild-member-role ' + roleClass + '">' + roleLabel + '</span><span style="flex:1;font-weight:600;font-family:var(--font-display);font-size:11px;cursor:pointer;color:var(--text-main);" onclick="viewPlayerCabinet(\'' + escapeForOnclick(m.name) + '\')">' + escapeHtml(m.name) + '</span><span style="font-size:10px;color:var(--text-dim);">Ур. ' + m.level + '</span><span style="font-size:10px;color:var(--accent);font-weight:700;">' + m.bm.toLocaleString('ru-RU') + ' БМ</span>';
            if (m.name !== currentUser) {
                html += '<div class="member-actions">';
                if (isLeader) {
                    if (m.role === 'member') html += '<button class="member-action-btn" onclick="promoteToOfficer(\'' + escapeForOnclick(window._myGuild.id) + '\', \'' + escapeForOnclick(m.name) + '\')" title="Назначить офицером">⭐</button>';
                    if (m.role === 'officer') html += '<button class="member-action-btn" onclick="editGuildOfficerPermissionsV18(\'' + escapeForOnclick(m.name) + '\')" title="Полномочия">⚙️</button>';
                    if (m.role === 'officer') html += '<button class="member-action-btn danger" onclick="demoteFromOfficer(\'' + escapeForOnclick(window._myGuild.id) + '\', \'' + escapeForOnclick(m.name) + '\')" title="Снять офицера">📉</button>';
                    html += '<button class="member-action-btn" onclick="transferLeadership(\'' + escapeForOnclick(window._myGuild.id) + '\', \'' + escapeForOnclick(m.name) + '\')" title="Передать лидерство">👑</button>';
                }
                if ((isLeader || (isOfficer && m.role === 'member')) && m.role !== 'leader') html += '<button class="member-action-btn danger" onclick="kickFromGuild(\'' + escapeForOnclick(window._myGuild.id) + '\', \'' + escapeForOnclick(m.name) + '\')" title="Исключить">🚫</button>';
                html += '</div>';
            }
            html += '</div>';
        }
        list.innerHTML = html || '<div class="empty-state">Нет участников</div>';
    } catch (e) { if (!uiCurrent()) return; list.innerHTML = '<div class="empty-state">❌ Ошибка</div>'; }
}

async function loadGuildAdminSettings() {
    const uiScope = beginClientTask_('guild-admin.js:loadGuildAdminSettings', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const panel = document.getElementById('guildAdminSettingsPanel');
    if (!panel) return;
    panel.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    try {
        const r = await apiRequest({ action: 'getGuildSettings', guildId: window._myGuild.id }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (!res.success) { panel.innerHTML = '<div class="empty-state">❌ ' + escapeHtml(res.message) + '</div>'; return; }
        const s = res.settings;
        let html = '<div class="guild-settings-grid">';
        html += '<div class="guild-setting-item"><div class="guild-setting-label">💰 DKP за мероприятие</div><div class="guild-setting-value"><input type="number" id="guildSettingDkpPerEvent" value="' + s.dkp_per_event + '" min="0"></div></div>';
        html += '<div class="guild-setting-item"><div class="guild-setting-label">📉 Отрицательный баланс</div><div class="guild-setting-value"><label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="guildSettingAllowNegative"' + (s.allow_negative_balance ? ' checked' : '') + '><span style="font-size:11px;">Разрешить</span></label></div></div>';
        html += '<div class="guild-setting-item"><div class="guild-setting-label">🔨 Аукционы гильдии</div><div class="guild-setting-value"><label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="guildSettingAuctionEnabled"' + (s.guild_auction_enabled ? ' checked' : '') + '><span style="font-size:11px;">Включить</span></label></div></div>';
        html += '<div class="guild-setting-item"><div class="guild-setting-label">📸 Требовать скриншоты</div><div class="guild-setting-value"><label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="guildSettingRequireScreenshots"' + (s.require_screenshots ? ' checked' : '') + '><span style="font-size:11px;">Требовать</span></label></div></div>';
        html += '<div class="guild-setting-item"><label>Коэффициент повторных покупок <input type="checkbox" id="guildRepeatEnabled" '+(s.repeat_purchase_enabled?'checked':'')+'></label></div><div class="guild-setting-item"><label>Множитель <input type="number" id="guildRepeatBase" min="1.1" max="10" step="0.1" value="'+s.repeat_purchase_base+'"></label></div><div class="guild-setting-item"><label>Предел <input type="number" id="guildRepeatMax" min="2" max="20" value="'+s.repeat_purchase_max+'"></label></div>';
        for(const [key,label] of [['guild_auction_notifications_enabled','Уведомления подписчикам торгов'],['guild_auction_auto_extend','Продление торгов (3 минуты, максимум 5 раз)'],['guild_auction_allow_repeat_skill','Повторная покупка навыка']]) html += '<div class="guild-setting-item"><label>'+label+' <input type="checkbox" id="'+key+'" '+(s[key]?'checked':'')+'></label></div>';
        html += '<div class="guild-setting-item"><label>Запрет повторной покупки, дней (0 — нет) <input type="number" id="guildAuctionRepeatBan" min="0" max="365" value="'+s.guild_auction_repeat_ban_days+'"></label></div>';
        html += '<div class="guild-setting-item"><label>При равной ставке <select id="guildAuctionPriorityMode">'+[['bid_only','Только сумма ставки (по умолчанию)'],['attendance','Выше посещаемость'],['enhancement_high','Выше заточка'],['enhancement_low','Ниже заточка'],['armor_high','Выше тир брони'],['armor_low','Ниже тир брони'],['combined_high','40/30/30: сильная экипировка'],['combined_low','40/30/30: слабая экипировка']].map(([v,t])=>'<option value="'+v+'" '+(s.guild_auction_priority_mode===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label><small>Фиксируется для новых лотов. Большая ставка всегда выигрывает.</small></div>';
        html += '<div class="guild-setting-item"><label>Рейтинг гильдии (справочно) <input type="checkbox" id="guildRatingEnabled" '+(s.guild_rating_enabled?'checked':'')+'></label></div>';
        html += '<div class="guild-setting-item"><label>Период посещаемости, дней <input type="number" id="guildRatingDays" min="1" max="365" value="'+s.guild_rating_days+'"></label></div>';
        html += '<div class="guild-setting-item"><label>Разделы брони (через запятую) <input type="text" id="guildRatingArmor" value="'+escapeHtml(s.guild_rating_armor_sections.join(', '))+'"></label></div>';
        for(const [key,label] of [['guild_daily_bonus_enabled','Ежедневные бонусы DKP'],['guild_achievement_rewards_enabled','DKP за достижения'],['guild_cosmetics_enabled','Покупка косметики за DKP']]) html += '<div class="guild-setting-item"><label>'+label+' <input type="checkbox" id="'+key+'" '+(s[key]?'checked':'')+'></label></div>';
        html += '<div class="guild-setting-item"><label>Очередь выдачи <input type="checkbox" id="guildQueueEnabled" '+(s.guild_queue_enabled?'checked':'')+'></label></div>';
        html += '<div class="guild-setting-item"><label>Штрафы за пропуски <input type="checkbox" id="guildPenaltyEnabled" '+(s.penalty_enabled?'checked':'')+'></label></div>';
        html += '<div class="guild-setting-item"><label>Автоматически <input type="checkbox" id="guildPenaltyAuto" '+(s.penalty_automatic?'checked':'')+'></label></div>';
        html += '<div class="guild-setting-item"><label>Период, дней <input type="number" id="guildPenaltyDays" min="1" max="90" value="'+s.penalty_period_days+'"></label></div>';
        html += '<div class="guild-setting-item"><label>Порог пропусков, % <input type="number" id="guildPenaltyMiss" min="0" max="100" value="'+s.penalty_miss_percent+'"></label></div>';
        html += '<div class="guild-setting-item"><label>Способ <select id="guildPenaltyMode"><option value="percent" '+(s.penalty_mode==='percent'?'selected':'')+'>Процент баланса</option><option value="fixed" '+(s.penalty_mode==='fixed'?'selected':'')+'>Фиксированные DKP</option></select></label></div>';
        html += '<div class="guild-setting-item"><label>Штраф, % <input type="number" id="guildPenaltyPercent" min="0" max="100" step="0.01" value="'+s.penalty_percent+'"></label></div>';
        html += '<div class="guild-setting-item"><label>Фиксированные DKP <input type="number" id="guildPenaltyFixed" min="0" max="1000000000" step="0.01" value="'+s.penalty_fixed_amount+'"></label></div>';
        html += '</div>';
        html += '<button id="guildAdminSettingsSaveBtn" class="submit-btn" style="margin-top:12px;" onclick="saveGuildAdminSettings()">💾 Сохранить</button>';
        html += '<div id="guildAdminSettingsMessage" class="message"></div>';
        panel.innerHTML = html;
        const saveButton = document.getElementById('guildAdminSettingsSaveBtn');
        if (saveButton) saveButton.disabled = !!guildSettingsSavePendingV18 && clientScopeCurrent_(guildSettingsSavePendingV18.scope);
        if(window._myGuild.role==='leader'){const preview=document.createElement('div');preview.id='guildPenaltyPreview';const admin=document.createElement('div');admin.id='guildPenaltyAdmin';panel.append(guildAdminBtnV18('Предварительный расчет штрафов',loadGuildPenaltyPreviewV18),preview,guildAdminBtnV18('Индивидуальные штрафы и уважительные причины',()=>loadGuildPenaltyAdminV18()),admin);}
    } catch (e) { if (!uiCurrent()) return; panel.innerHTML = '<div class="empty-state">❌ Ошибка</div>'; }
}

let guildSettingsSavePendingV18 = null;
async function saveGuildAdminSettings() {
    if (guildSettingsSavePendingV18 && clientScopeCurrent_(guildSettingsSavePendingV18.scope)) return;
    const uiScope = beginClientTask_('guild-settings-save', {guild:true});
    const msg = document.getElementById('guildAdminSettingsMessage');
    const uiCurrent = () => clientScopeCurrent_(uiScope) && document.getElementById('guildAdminSettingsMessage') === msg;
    const draft = ['guildSettingDkpPerEvent','guildSettingAllowNegative','guildAuctionPriorityMode','guildRatingEnabled','guildRatingDays','guildRatingArmor','guild_daily_bonus_enabled','guild_achievement_rewards_enabled','guild_cosmetics_enabled','guildQueueEnabled','guildSettingAuctionEnabled','guildSettingRequireScreenshots','guild_auction_notifications_enabled','guild_auction_auto_extend','guild_auction_allow_repeat_skill','guildAuctionRepeatBan','guildRepeatEnabled','guildRepeatBase','guildRepeatMax','guildPenaltyEnabled','guildPenaltyAuto','guildPenaltyDays','guildPenaltyMiss','guildPenaltyMode','guildPenaltyPercent','guildPenaltyFixed'].map(id => {
        const element = document.getElementById(id);
        return {element,value:element?.value,checked:element?.checked};
    });
    const sameDraft = () => draft.length > 0 && draft.every(field => field.element.isConnected !== false && document.getElementById(field.element.id) === field.element && field.element.value === field.value && field.element.checked === field.checked);
    const settings = {
        dkp_per_event: Number(document.getElementById('guildSettingDkpPerEvent').value),
        allow_negative_balance: document.getElementById('guildSettingAllowNegative').checked,
        guild_auction_priority_mode:document.getElementById('guildAuctionPriorityMode').value,
        guild_rating_enabled:document.getElementById('guildRatingEnabled').checked,guild_rating_days:Number(document.getElementById('guildRatingDays').value),guild_rating_armor_sections:document.getElementById('guildRatingArmor').value.split(',').map(v=>v.trim()).filter(Boolean),
        guild_daily_bonus_enabled:document.getElementById('guild_daily_bonus_enabled').checked,
        guild_achievement_rewards_enabled:document.getElementById('guild_achievement_rewards_enabled').checked,
        guild_cosmetics_enabled:document.getElementById('guild_cosmetics_enabled').checked,
        guild_queue_enabled: document.getElementById('guildQueueEnabled').checked,
        guild_auction_enabled: document.getElementById('guildSettingAuctionEnabled').checked,
        require_screenshots: document.getElementById('guildSettingRequireScreenshots').checked,
        guild_auction_notifications_enabled:document.getElementById('guild_auction_notifications_enabled').checked,guild_auction_auto_extend:document.getElementById('guild_auction_auto_extend').checked,guild_auction_allow_repeat_skill:document.getElementById('guild_auction_allow_repeat_skill').checked,guild_auction_repeat_ban_days:Number(document.getElementById('guildAuctionRepeatBan').value),
        repeat_purchase_enabled:document.getElementById('guildRepeatEnabled').checked,repeat_purchase_base:Number(document.getElementById('guildRepeatBase').value),repeat_purchase_max:Number(document.getElementById('guildRepeatMax').value),
        penalty_enabled:document.getElementById('guildPenaltyEnabled').checked,penalty_automatic:document.getElementById('guildPenaltyAuto').checked,penalty_period_days:Number(document.getElementById('guildPenaltyDays').value),penalty_miss_percent:Number(document.getElementById('guildPenaltyMiss').value),penalty_mode:document.getElementById('guildPenaltyMode').value,penalty_percent:Number(document.getElementById('guildPenaltyPercent').value),penalty_fixed_amount:Number(document.getElementById('guildPenaltyFixed').value)
    };
    const pending = {scope:uiScope};
    guildSettingsSavePendingV18 = pending;
    const button = document.getElementById('guildAdminSettingsSaveBtn');
    if (button) button.disabled = true;
    if (msg) { msg.className = 'message'; msg.innerText = '⏳ Сохранение...'; msg.style.display = 'block'; }
    try {
        const r = await apiRequest({ action: 'saveGuildSettings', guildId: uiScope.guildId, requester: uiScope.user, settings: settings }, uiScope);
        const res = await r.json();
        if (!uiCurrent()) return;
        if (msg) {
            if (res.success) { msg.className = 'message success'; msg.innerText = '✅ ' + res.message + (sameDraft() ? '' : '\nОтправленные настройки сохранены. Новые изменения в форме ещё не сохранены.'); }
            else { msg.className = 'message error'; msg.innerText = '❌ ' + res.message; }
            if (sameDraft()) setTimeout(() => { if (uiCurrent() && sameDraft()) msg.style.display = 'none'; }, 2000);
        }
    } catch (e) { if (!uiCurrent()) return; if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; msg.style.display = 'block'; } }
    finally {
        if (guildSettingsSavePendingV18 === pending) {
            guildSettingsSavePendingV18 = null;
            if (clientScopeCurrent_(uiScope)) {
                const currentButton = document.getElementById('guildAdminSettingsSaveBtn');
                if (currentButton) currentButton.disabled = false;
            }
        }
    }
}

async function guildAdminApiV18(action, payload={}, scope) {
    scope = scope || captureClientScope_({guild:true});
    assertClientScope_(scope);
    if (!scope.guildId) throw new Error('Нет гильдии');
    if (payload.guildId && payload.guildId !== scope.guildId) throw clientScopeError_();
    const res = await (await apiRequest({...payload,action,guildId:scope.guildId},scope)).json();
    assertClientScope_(scope);
    if (!res.success) throw new Error(res.message || 'Ошибка сервера');
    return res;
}
function guildAdminBtnV18(label,fn,scope){
    scope=scope||captureClientScope_({guild:true});
    const b=document.createElement('button');
    const active=()=>clientScopeCurrent_(scope)&&b.isConnected!==false&&!(typeof b.closest==='function'&&b.closest('.hidden,[hidden]'));
    b.type='button';b.className='guild-action-btn-mini';b.textContent=label;
    b.onclick=async()=>{
        if(!active()||b.disabled)return;
        b.disabled=true;
        try{await fn();}catch(e){if(active()&&!isClientScopeError_(e))alert(e.message);}
        finally{if(active())b.disabled=false;}
    };
    return b;
}
async function loadGuildEvents(){
    const uiScope = beginClientTask_('guild-admin.js:loadGuildEvents', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const panels=['guildAdminEventsList','guildEventsList'].map(id=>document.getElementById(id)).filter(Boolean);
    const panelCurrent=panel=>document.getElementById(panel.id)===panel&&(panel.id!=='guildEventsList'||!document.getElementById('guildEventModal')?.classList.contains('hidden'));
    try{const {events}=await guildAdminApiV18('getGuildEvents', {}, uiScope);assertClientScope_(uiScope);for(const panel of panels){if(!panelCurrent(panel))continue;panel.replaceChildren();for(const e of events){const div=document.createElement('div');div.className='guild-member-item';const t=document.createElement('span');t.textContent=e.name+' · '+e.dkp+' DKP';div.append(t,guildAdminBtnV18('Изменить',async()=>{const name=prompt('Название',e.name);if(name===null)return;const dkp=prompt('DKP',e.dkp);if(dkp===null||!dkp.trim())return;await guildAdminApiV18('updateGuildEvent',{eventId:e.id,newName:name,newDkp:Number(dkp)}, uiScope);assertClientScope_(uiScope);await loadGuildEvents();}, uiScope),guildAdminBtnV18('Удалить',async()=>{if(confirm('Удалить мероприятие? История заявок сохраняется.')){await guildAdminApiV18('deleteGuildEvent',{eventId:e.id}, uiScope);assertClientScope_(uiScope);await loadGuildEvents();}}, uiScope));panel.append(div);}if(!events.length)panel.textContent='Нет мероприятий';}}catch (e) { if (!uiCurrent() || isClientScopeError_(e)) return;panels.filter(panelCurrent).forEach(x=>x.textContent=e.message);}
}
function showGuildEventModal(){invalidateClientTask_('guild-event-submit');document.getElementById('guildEventModal').classList.remove('hidden');loadGuildEvents();}
function closeGuildEventModal(){invalidateClientTask_('guild-event-submit');invalidateClientTask_('guild-admin.js:loadGuildEvents');document.getElementById('guildEventModal').classList.add('hidden');}
let guildEventCreatePendingV18_ = null;
function guildEventCreateDraftV18_() {
    return JSON.stringify(['newGuildEventName','newGuildEventDkp','newGuildEventDescription'].map(id => document.getElementById(id).value));
}
function guildEventCreateJournalKeyV18_(user,guildId) {
    return 'rf_guild_event_create_v18:' + String(user).trim().toLowerCase() + ':' + String(guildId);
}
function guildEventCreateUuidV18_() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
    const bytes=globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function'
        ? globalThis.crypto.getRandomValues(new Uint8Array(16)) : null;
    if(bytes){bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
        return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');}
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
        const v=Math.floor(Math.random()*16);return (c==='x'?v:(v&3|8)).toString(16);
    });
}
function guildEventCreateJournalV18_(key) {
    const raw=localStorage.getItem(key);if(!raw)return [];
    try{const items=JSON.parse(raw);
        if(Array.isArray(items)&&items.length<=30&&items.every(e=>e&&typeof e.id==='string'&&
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(e.id)&&
            typeof e.canonical==='string'&&e.canonical.length<=6000))return items;
    }catch(_){}
    throw new Error('Повреждён журнал мероприятий гильдии; нужна сверка списка');
}
async function createGuildEvent(){
    if(guildEventCreatePendingV18_ && clientScopeCurrent_(guildEventCreatePendingV18_))return;
    const uiScope=beginClientTask_('guild-event-submit',{guild:true});
    const modal=document.getElementById('guildEventModal');
    const uiCurrent=()=>clientScopeCurrent_(uiScope)&&modal&&!modal.classList.contains('hidden');
    if(!uiCurrent())return;
    const name=document.getElementById('newGuildEventName').value.trim();
    const rawDkp=document.getElementById('newGuildEventDkp').value;
    const dkp=Number(rawDkp);
    const description=document.getElementById('newGuildEventDescription').value;
    const msg=document.getElementById('guildEventMessage');
    if(!name||name.length>200||name.startsWith('=')||!String(rawDkp).trim()||!Number.isFinite(dkp)||dkp<0||dkp>1000000000||description.length>5000){
        if(msg){msg.className='message error';msg.textContent='Некорректное мероприятие гильдии';msg.style.display='block';}
        return;
    }
    const snapshot=guildEventCreateDraftV18_(),pending=guildEventCreatePendingV18_=uiScope;
    try{
        const user=String(currentUser),key=guildEventCreateJournalKeyV18_(user,uiScope.guildId);
        const canonical=JSON.stringify(['createGuildEvent',uiScope.guildId,name,dkp,description]);
        const entries=guildEventCreateJournalV18_(key);
        let entry=entries.find(e=>e.canonical===canonical);
        if(!entry){
            if(entries.length&&!confirm('Есть неподтверждённое мероприятие гильдии. Сверьте список перед другим созданием. Продолжить?'))return;
            if(entries.length>=30)throw new Error('Слишком много неподтверждённых мероприятий гильдии');
            entry={id:guildEventCreateUuidV18_(),canonical};entries.push(entry);
            localStorage.setItem(key,JSON.stringify(entries));
        }
        const res=await guildAdminApiV18('createGuildEvent',{name,dkp,description,requestId:entry.id},uiScope);
        if(!uiCurrent())return;
        if(res.requestId!==entry.id || res.eventId!=='GEVT_'+entry.id)throw new Error('Неверное подтверждение ID мероприятия');
        const rest=guildEventCreateJournalV18_(key).filter(e=>e.id!==entry.id);
        if(rest.length)localStorage.setItem(key,JSON.stringify(rest));else localStorage.removeItem(key);
        const unchanged=guildEventCreateDraftV18_()===snapshot;
        if(msg){msg.className='message success';msg.textContent=(res.message||'Мероприятие создано')+(unchanged?'':' · Новый ввод ещё не сохранён');msg.style.display='block';}
        if(unchanged){document.getElementById('newGuildEventName').value='';document.getElementById('newGuildEventDkp').value='';document.getElementById('newGuildEventDescription').value='';}
        await loadGuildEvents();
    }catch(e){if(!uiCurrent()||isClientScopeError_(e))return;
        if(msg){msg.className='message error';msg.textContent=(e.message||'Ошибка')+'; неизвестный результат проверьте перед повтором';msg.style.display='block';}
    }finally{if(guildEventCreatePendingV18_===pending)guildEventCreatePendingV18_=null;}
}

async function loadGuildPendingDkp(){
    const uiScope = beginClientTask_('guild-admin.js:loadGuildPendingDkp', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const panel=document.getElementById('guildAdminPendingList');if(!panel)return;panel.textContent='Загрузка...';
    try{const {submissions}=await guildAdminApiV18('getGuildPendingDKP', {}, uiScope);assertClientScope_(uiScope);panel.replaceChildren();for(const s of submissions){const div=document.createElement('div');div.className='guild-dkp-panel';const t=document.createElement('p');t.textContent=s.eventName+' · '+s.eventDkp+' DKP · '+s.submitter+' · '+s.nicks.join(', ');div.append(t);for(const src of s.screenshots){if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src))continue;const img=document.createElement('img');img.src=src;img.style.maxWidth='150px';img.onclick=()=>openScreenshotZoom(src);div.append(img);}div.append(guildAdminBtnV18('Подтвердить',async()=>{if(confirm('Начислить DKP участникам?')){await guildAdminApiV18('approveGuildDKP',{submissionId:s.id}, uiScope);assertClientScope_(uiScope);await loadGuildPendingDkp();}}, uiScope),guildAdminBtnV18('Отклонить',async()=>{if(confirm('Отклонить заявку?')){await guildAdminApiV18('rejectGuildDKP',{submissionId:s.id}, uiScope);assertClientScope_(uiScope);await loadGuildPendingDkp();}}, uiScope));panel.append(div);}if(!submissions.length)panel.textContent='Нет ожидающих заявок';}catch (e) { if (!uiCurrent() || isClientScopeError_(e)) return;panel.textContent=e.message;}
}
async function editGuildOfficerPermissionsV18(nick){
    const uiScope = captureClientScope_({guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    try{const r=await guildAdminApiV18('getGuildOfficerPermissions',{targetPlayer:nick}, uiScope);assertClientScope_(uiScope);const labels={dkp:'Ручное DKP',events:'Мероприятия',raid_review:'Проверка рейдов',invitations:'Приглашения',kick:'Исключение участников',auctions:'Аукционы',queue:'Очередь выдачи'};const permissions=[];for(const key of Object.keys(labels)){if(confirm(nick+' — '+labels[key]+'?\nСейчас: '+(r.permissions.includes(key)?'разрешено':'запрещено')+'\nOK = разрешить, Отмена = запретить'))permissions.push(key);}if(confirm('Сохранить выбранные разрешения?'))await guildAdminApiV18('setGuildOfficerPermissions',{targetPlayer:nick,permissions}, uiScope);assertClientScope_(uiScope);}catch (e) { if (!uiCurrent() || isClientScopeError_(e)) return;alert(e.message);}
}

async function loadGuildPenaltyPreviewV18(){
    const uiScope = beginClientTask_('guild-admin.js:loadGuildPenaltyPreviewV18', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const panel=document.getElementById('guildPenaltyPreview');if(!panel)return;panel.textContent='Загрузка...';
    try{const r=await guildAdminApiV18('previewGuildPenalties', {}, uiScope);assertClientScope_(uiScope);panel.replaceChildren();
        if(!r.enabled||!r.results.length){panel.textContent=r.enabled?'Нет необработанных рейдов в завершенном периоде':'Штрафы отключены. Сначала сохраните настройки.';return;}
        for(const row of r.results){const p=document.createElement('p');p.textContent=`${row.nick}: пропуски ${row.missed}/${row.eligible}, штраф ${row.amount} DKP, баланс ${row.balance} → ${row.balance-row.amount}`;panel.append(p);}
        panel.append(guildAdminBtnV18('Подтвердить расчет',async()=>{if(!confirm('Зафиксировать расчет и списать указанные штрафы?'))return;await guildAdminApiV18('applyGuildPenalties',{signature:r.signature}, uiScope);assertClientScope_(uiScope);await loadGuildPenaltyPreviewV18();}, uiScope));
    }catch (e) { if (!uiCurrent() || isClientScopeError_(e)) return;panel.textContent=e.message;}
}

// Leader-only penalty controls. All supplied content is rendered as text.
async function loadGuildPenaltyAdminV18(offset=0,filter=''){
    const uiScope = beginClientTask_('guild-admin.js:loadGuildPenaltyAdminV18', {guild:true});
    const uiCurrent = () => clientScopeCurrent_(uiScope);

    const panel=document.getElementById('guildPenaltyAdmin');if(!panel)return;
    const guildId=window._myGuild?.id;panel.textContent='Загрузка...';
    try{
        const r=await guildAdminApiV18('getGuildPenaltyAdmin',{offset,targetPlayer:filter}, uiScope);assertClientScope_(uiScope);
        if(window._myGuild?.id!==guildId||!panel.isConnected)return;
        panel.replaceChildren();
        const line=(text,tag='p',parent=panel)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
        const group=(label)=>{const el=document.createElement('div');el.className='guild-dkp-panel';panel.append(el);line(label,'h4',el);return el;};
        const refresh=async()=>{const prev=document.getElementById('guildPenaltyPreview');if(prev)prev.textContent='Данные изменены. Обновите предварительный расчет.';await loadGuildPenaltyAdminV18(offset,filter);};
        const reason=()=>{const s=prompt('Причина изменения (1–300 символов)');if(s===null)return null;if(!s.trim()||s.trim().length>300)throw new Error('Введите причину (1–300 символов)');return s.trim();};
        const modeLabels={inherit:'Общие настройки',disabled:'Без штрафов',percent:'Процент баланса',fixed:'Фиксированные DKP'};
        const ruleGroup=group('Индивидуальные правила (текущий состав)');
        const member=document.createElement('select'),mode=document.createElement('select'),amount=document.createElement('input'),threshold=document.createElement('input');
        for(const m of r.members)member.add(new Option(m.nick,m.nick));
        for(const [v,label] of Object.entries(modeLabels))mode.add(new Option(label,v));
        for(const el of [amount,threshold]){el.type='number';el.min='0';el.step='0.01';}
        threshold.max='100';
        function field(parent,label,el){const l=document.createElement('label');l.className='guild-setting-item';l.append(document.createTextNode(label+' '),el);parent.append(l);}
        field(ruleGroup,'Игрок',member);field(ruleGroup,'Правило',mode);field(ruleGroup,'Размер штрафа',amount);field(ruleGroup,'Порог пропусков, %',threshold);
        const toggle=()=>{const disabled=['inherit','disabled'].includes(mode.value);amount.disabled=disabled;threshold.disabled=disabled;amount.max=mode.value==='percent'?'100':'1000000000';};
        const selectRule=()=>{const m=r.members.find(x=>x.nick===member.value);if(!m)return;mode.value=m.rule.mode;amount.value=m.rule.amount;threshold.value=m.rule.threshold;toggle();};member.onchange=selectRule;mode.onchange=toggle;selectRule();
        const save=guildAdminBtnV18('Сохранить индивидуальное правило',async()=>{const disabled=['inherit','disabled'].includes(mode.value);if(!disabled&&(!amount.value.trim()||!threshold.value.trim()||!amount.checkValidity()||!threshold.checkValidity()))throw new Error('Проверьте размер и порог штрафа');const why=reason();if(why===null)return;await guildAdminApiV18('setGuildPenaltyOverride',{targetPlayer:member.value,mode:mode.value,amount:disabled?0:Number(amount.value),threshold:disabled?0:Number(threshold.value),reason:why}, uiScope);assertClientScope_(uiScope);await refresh();}, uiScope);save.disabled=!r.members.length;ruleGroup.append(save);
        line('Общие период и переключатель штрафов действуют для всех. Правило относится к текущему членству; при повторном вступлении нужны новые настройки.','p',ruleGroup);
        const search=document.createElement('input');search.type='text';search.placeholder='Никнейм (точное совпадение)';search.maxLength=256;search.value=filter;field(panel,'Фильтр истории',search);panel.append(guildAdminBtnV18('Найти',()=>loadGuildPenaltyAdminV18(0,search.value.trim()), uiScope));
        const abs=group('Пропуски и уважительные причины');
        if(!r.absences.length)line('Нет записей на этой странице.','p',abs);
        for(const a of r.absences){const row=document.createElement('div');row.className='guild-member-item';line(`${a.nick} · ${a.event} · ${new Date(a.date).toLocaleString('ru-RU')} · ${a.status==='excused'?'уважительная причина':'пропуск'}`,'span',row);row.append(guildAdminBtnV18(a.status==='missed'?'Уважительная причина':'Вернуть пропуск',async()=>{const why=reason();if(why===null)return;await guildAdminApiV18('setGuildAttendanceExcuse',{submissionId:a.submissionId,targetPlayer:a.nick,joined:a.joined,status:a.status==='missed'?'excused':'missed',reason:why}, uiScope);assertClientScope_(uiScope);await refresh();}, uiScope));abs.append(row);}
        line('Изменение посещаемости не пересчитывает уже проведенное списание. При необходимости верните штраф отдельно.','p',abs);
        const penalties=group('Списанные штрафы');
        if(!r.penalties.length)line('Нет списаний на этой странице.','p',penalties);
        for(const p of r.penalties){const row=document.createElement('div');row.className='guild-member-item';line(`${p.nick} · ${p.amount} DKP · ${new Date(p.start).toLocaleDateString('ru-RU')} — ${new Date(p.end).toLocaleDateString('ru-RU')}${p.refunded?' · возвращен':''}`,'span',row);if(!p.refunded)row.append(guildAdminBtnV18('Вернуть DKP',async()=>{if(!confirm(`Вернуть ${p.amount} DKP игроку ${p.nick} в этой гильдии?`))return;const why=reason();if(why===null)return;await guildAdminApiV18('refundGuildPenalty',{runId:p.runId,targetPlayer:p.nick,joined:p.joined,reason:why}, uiScope);assertClientScope_(uiScope);await refresh();}, uiScope));penalties.append(row);}
        const audit=group('Журнал изменений');if(!r.audit.length)line('Нет изменений на этой странице.','p',audit);
        for(const a of r.audit)line(`${new Date(a.date).toLocaleString('ru-RU')} · ${a.actor} · ${a.nick} · ${{attendance:'Посещаемость',refund:'Возврат',rule:'Правило'}[a.action]||a.action} · ${a.previous} → ${a.next} · ${a.reason}`,'p',audit);
        if(offset>0)panel.append(guildAdminBtnV18('Предыдущая страница',()=>loadGuildPenaltyAdminV18(Math.max(0,offset-50),filter), uiScope));
        line(`Страница ${offset/50+1}`);if(r.hasMore)panel.append(guildAdminBtnV18('Следующая страница',()=>loadGuildPenaltyAdminV18(offset+50,filter), uiScope));
    }catch (e) { if (!uiCurrent() || isClientScopeError_(e)) return;panel.textContent=e.message;}
}

// TEST81 — a read-only equipment audit for guild leaders and officers.
let guildGearAuditCacheV18 = null;
async function loadGuildGearAuditV18() {
    const guild = window._myGuild;
    const output = document.getElementById('guildGearAuditList');
    if (!guild || !output) return;
    const tier = Number(document.getElementById('guildGearTierThreshold').value);
    output.innerHTML = '<div class="empty-state">Загрузка экипировки...</div>';
    guildGearAuditCacheV18 = null;
    const scope = beginClientTask_('guildGearAuditV18',{guild:true});
    try {
        const response = await apiRequest({action:'getGuildEquipmentAudit',guildId:guild.id,maxTier:tier},scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'Ошибка получения отчёта');
        guildGearAuditCacheV18 = result;
        const sections = [...new Set(result.players.flatMap(p=>p.items.map(i=>i.section)))].sort((a,b)=>a.localeCompare(b,'ru'));
        const select = document.getElementById('guildGearSectionFilter');
        const oldSections = JSON.parse(select.dataset.sections||'[]');
        const previous = select.value===''?'':oldSections[Number(select.value)];
        select.innerHTML = '<option value="">Все разделы</option>' + sections.map((v,i)=>'<option value="'+i+'">'+escapeHtml(v)+'</option>').join('');
        select.dataset.sections = JSON.stringify(sections);
        const idx = sections.indexOf(previous);
        // Preserve the filter using its section name, not a forged HTML attribute.
        select.value = idx>=0?String(idx):'';
        renderGuildGearAuditV18();
    } catch (e) {
        if (!clientScopeCurrent_(scope)) return;
        output.innerHTML = '<div class="empty-state">Ошибка: '+escapeHtml(e.message||String(e))+'</div>';
    }
}
function renderGuildGearAuditV18() {
    const r = guildGearAuditCacheV18;
    if (!r) return;
    const list = document.getElementById('guildGearAuditList');
    const select = document.getElementById('guildGearSectionFilter');
    const sections = JSON.parse(select.dataset.sections||'[]');
    const section = select.value===''?'':sections[Number(select.value)];
    const showIssues = document.getElementById('guildGearShowIssues').checked;
    const filtered = r.players.map(p=>({...p,items:p.items.filter(i=>!section||i.section===section)}));
    const low = filtered.filter(p=>p.items.length);
    const issues = filtered.filter(p=>p.status!=='approved'||p.issues.length);
    document.getElementById('guildGearAuditSummary').textContent = 'Проверено игроков: '+r.scanned+' · Ниже Т'+r.threshold+': '+low.length+' · Предметов: '+low.reduce((n,p)=>n+p.items.length,0)+' · Требуют проверки: '+issues.length;
    let html = low.map(p=>'<div class="guild-dkp-panel" style="margin:8px 0;padding:10px;"><b>'+escapeHtml(p.nickname)+'</b><div style="font-size:11px;">'+p.items.map(i=>'<div style="padding:3px 0;">'+escapeHtml(i.section)+': <b>'+escapeHtml(i.name)+'</b> — Т'+i.tier+(i.color?' · '+escapeHtml(i.color):'')+' · +'+(Number.isFinite(i.enhancement)?i.enhancement:0)+'</div>').join('')+'</div></div>').join('');
    if (!low.length) html='<div class="empty-state">Подтверждённых предметов ниже выбранного ТИРа не найдено.</div>';
    if (showIssues && issues.length) {
        html += '<div class="panel-title" style="margin:14px 0 6px;">⚠️ Данные требуют проверки</div>';
        html += issues.map(p=>'<div style="padding:6px;border-bottom:1px solid var(--border);">'+escapeHtml(p.nickname)+' — '+escapeHtml(({missing:'Нет записи экипировки',pending:'Ожидает подтверждения',invalid:'Повреждённые данные',ambiguous:'Несколько записей'}[p.status]||p.status))+(p.issues.length?' · некорректных слотов: '+p.issues.map(i=>escapeHtml(i.section)).join(', '):'')+'</div>').join('');
    }
    list.innerHTML=html;
}

// TEST82: read-only audit of profile data freshness for guild leadership.
let guildProfileFreshnessCacheV18 = null;
async function loadGuildProfileFreshnessV18() {
    const guild=window._myGuild, output=document.getElementById('guildFreshnessList');
    if(!guild||!output)return;
    guildProfileFreshnessCacheV18=null;
    output.textContent='Загрузка данных игроков...';
    const scope=beginClientTask_('guildProfileFreshnessV18',{guild:true});
    try {
        const response=await apiRequest({action:'getGuildProfileFreshness',guildId:guild.id},scope);
        const result=await response.json();
        if(!clientScopeCurrent_(scope))return;
        if(!result.success)throw new Error(result.message||'Ошибка отчёта');
        guildProfileFreshnessCacheV18=result;
        renderGuildProfileFreshnessV18();
    }catch(e){if(clientScopeCurrent_(scope))output.textContent='Ошибка: '+String(e.message||e);}
}
function renderGuildProfileFreshnessV18(){
    const r=guildProfileFreshnessCacheV18;
    if(!r)return;
    const threshold=Number(document.getElementById('guildFreshnessDays').value)||0;
    const unknown=document.getElementById('guildFreshnessUnknown').checked;
    const shown=r.players.filter(p=>p.daysSince===null?unknown:threshold===0||p.daysSince>threshold);
    document.getElementById('guildFreshnessSummary').textContent='Всего участников: '+r.scanned+' · Показано: '+shown.length+' · Без даты: '+r.unknown;
    const list=document.getElementById('guildFreshnessList');
    list.replaceChildren();
    if(!shown.length){list.textContent='Игроков, подходящих под фильтр, не найдено.';return;}
    const labels={characteristics:'Характеристики',equipment:'Экипировка',skills:'Навыки'};
    const dt=t=>{if(t===null||t===undefined)return 'Нет данных';const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU'):'Нет данных';};
    for(const p of shown){
        const block=document.createElement('div');block.className='guild-dkp-panel';block.style.margin='8px 0';block.style.padding='10px';
        const head=document.createElement('div');const strong=document.createElement('strong');strong.textContent=p.nickname;head.append(strong);
        const summary=document.createElement('span');summary.textContent=' · '+(p.daysSince===null?'Никогда / дата неизвестна':p.daysSince+' дн. назад')+' · '+dt(p.lastUpdate);head.append(summary);block.append(head);
        for(const [key,label] of Object.entries(labels)){
            const section=p.sections[key]||{};
            const line=document.createElement('div');line.style.fontSize='12px';line.style.marginTop='4px';
            const state=({pending:'ожидает подтверждения',approved:'подтверждено',rejected:'отклонено',missing:'нет записи'})[section.status]||'статус неизвестен';
            line.textContent=label+': '+dt(section.time)+' ('+state+')'+(section.legacyDate?' · дата старой записи, может быть временем подтверждения':'');
            block.append(line);
        }
        list.append(block);
    }
}

// TEST83 — guild-scoped changes review. Server validates every decision.
async function loadGuildProfileReviewV18(){
  const guild=window._myGuild,container=document.getElementById('guildProfileReviewListV18');
  if(!guild||!container)return;
  const scope=beginClientTask_('guildProfileReviewV18',{guild:true});
  container.textContent='Загрузка заявок...';
  try{
    const response=await apiRequest({action:'getGuildPendingProfiles',guildId:guild.id},scope);
    const result=await response.json();
    if(!clientScopeCurrent_(scope))return;
    if(!result.success)throw new Error(result.message||'Ошибка загрузки');
    container.replaceChildren();
    const labels={player:'Характеристики',equipment:'Экипировка',skills:'Навыки'};
    let count=0;
    for(const [kind,label] of Object.entries(labels)){
      const heading=document.createElement('h4');heading.textContent=label;container.append(heading);
      for(const player of result.queues[kind]||[]){
        count++;
        const block=document.createElement('div');block.className='guild-dkp-panel';block.style.margin='8px 0';block.style.padding='10px';
        const name=document.createElement('strong');name.textContent=player.nickname;block.append(name);
        const details=document.createElement('div');details.style.fontSize='12px';details.style.margin='6px 0';
        if(kind==='player')details.textContent='БМ: '+player.bm+' · Уровень: '+player.level+' · Профессия: '+(player.profession||'—');
        else if(kind==='equipment')details.textContent='Выбор экипировки: '+JSON.stringify(player.selections||{});
        else details.textContent='Навыки: '+(Array.isArray(player.skills)?player.skills.join(', '):'—');
        block.append(details);
        for(const [decision,text] of [['approve','✅ Подтвердить'],['reject','✕ Отклонить']]){
          const button=document.createElement('button');button.type='button';button.className='guild-action-btn-mini';button.textContent=text;
          button.onclick=()=>decideGuildProfileV18(kind,player.nickname,decision);
          block.append(button);
        }
        container.append(block);
      }
    }
    if(!count)container.textContent='Ожидающих изменений участников гильдии нет.';
  }catch(e){if(clientScopeCurrent_(scope))container.textContent='Ошибка: '+String(e.message||e);}
}
async function decideGuildProfileV18(kind,nickname,decision){
  const guild=window._myGuild;if(!guild)return;
  if(!confirm((decision==='approve'?'Подтвердить':'Отклонить')+' изменения игрока '+nickname+'?'))return;
  const scope=captureClientScope_({guild:true});
  try{
    const response=await apiRequest({action:'decideGuildProfile',guildId:guild.id,kind,nickname,decision},scope);
    const result=await response.json();if(!clientScopeCurrent_(scope))return;
    if(!result.success)throw new Error(result.message||'Действие отклонено');
    loadGuildProfileReviewV18();
  }catch(e){if(clientScopeCurrent_(scope))alert('Ошибка: '+String(e.message||e));}
}
