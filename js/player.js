// ============================================================
// 👤 КАБИНЕТ ИГРОКА
// ============================================================

const playerProfileFieldsV18 = ['bm','level','attack','defense','accuracy','evasion','collections','profession'];
let playerSaveInFlightV18 = null;
window.rfProfileReadyV112_ = null;
function profileCompleteFromDataV112_(data) {
    if(!data || !['approved','pending'].includes(data.status))return false;
    for (const key of playerProfileFieldsV18.slice(0,6)) {
        const v=data[key];
        if(v===null || v===undefined || String(v).trim()==='' || !Number.isFinite(Number(v)) || Number(v)<0 || Number(v)>Number.MAX_SAFE_INTEGER)return false;
    }
    return String(data.collections??'').trim()!=='' && String(data.profession??'').trim()!=='';
}
function profileCompletionDisplayV112_(ready) {
    window.rfProfileReadyV112_=!!ready;
    const banner=document.getElementById('profileOnboardingBannerV112');
    if(banner)banner.classList.toggle('hidden',ready||!currentUser||currentRole==='Гость');
    const note=document.getElementById('profileOnboardingInlineV112');
    if(note)note.classList.toggle('hidden',ready||!currentUser||currentRole==='Гость');
    if(typeof renderGuildSearchCatalogV18_==='function')renderGuildSearchCatalogV18_();
    if (!ready && currentRole==='Игрок' && window.rfProfileOnboardShownForV112_ !== currentUser) {
        window.rfProfileOnboardShownForV112_=currentUser;
        if (typeof switchMainTab==='function') {
            const button=document.querySelector('#mainTabs [data-tab="cabinet"]');
            switchMainTab('cabinet',{target:button});
        }
    }
}
function profileGuildActionAllowedV112_(){
    if(window.rfProfileReadyV112_===true)return true;
    alert('Сначала заполните все характеристики персонажа и отправьте анкету в разделе «Мой персонаж».');
    const button=document.querySelector('#mainTabs [data-tab="cabinet"]');
    if(typeof switchMainTab==='function')switchMainTab('cabinet',{target:button});
    return false;
}
function profileDraftKeyV112_(){return 'rf-profile-draft-v112:'+String(currentUser||'').trim().toLowerCase();}
function persistProfileDraftV112_(){
    if(!currentUser||currentRole==='Гость')return;
    try{const fields={};for(const key of playerProfileFieldsV18)fields[key]=String(document.getElementById(key)?.value??'');
        localStorage.setItem(profileDraftKeyV112_(),JSON.stringify(fields));}catch(e){}
}
function restoreProfileDraftV112_(){
    try{const raw=localStorage.getItem(profileDraftKeyV112_());if(!raw)return;
        const fields=JSON.parse(raw);if(!fields||typeof fields!=='object')return;
        for(const key of playerProfileFieldsV18){const el=document.getElementById(key);if(el && !String(el.value).trim() && typeof fields[key]==='string')el.value=fields[key];}
    }catch(e){}
}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
    const form=document.getElementById('playerDataForm');
    if(form)form.addEventListener('input',persistProfileDraftV112_);
});
function capturePlayerDraftV18(validate) {
    const fields = {};
    for (const key of playerProfileFieldsV18) fields[key] = String(document.getElementById(key)?.value ?? '');
    if (validate) {
        const form = document.getElementById('playerDataForm');
        if (form && typeof form.checkValidity === 'function' && !form.checkValidity()) {
            if (typeof form.reportValidity === 'function') form.reportValidity();
            throw new Error('Проверьте обязательные поля персонажа.');
        }
        for (const key of playerProfileFieldsV18.slice(0,6)) {
            const value = fields[key];
            if (!value.trim() || value.length > 64 || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > Number.MAX_SAFE_INTEGER) throw new Error('Проверьте числовое поле «' + key + '».');
        }
        if (!fields.collections.trim() || !fields.profession.trim() || fields.collections.length > 5000 || fields.profession.length > 100) throw new Error('Слишком длинное значение коллекций или профессии.');
    }
    return {fields,screenshots:captureCharacterScreenshotDraftV18(!!validate)};
}
function playerDraftCurrentV18(draft, allowServerScreenshots) {
    return playerProfileFieldsV18.every(key => String(document.getElementById(key)?.value ?? '') === draft.fields[key]) && characterScreenshotDraftCurrentV18(draft.screenshots, !!allowServerScreenshots);
}

async function loadPlayerData(expectedDraft) {
    const task = beginClientTask_('loadPlayerData');
    try {
        const draft = expectedDraft || capturePlayerDraftV18(false);
        if (!playerDraftCurrentV18(draft, !expectedDraft)) return;
        const r = await apiRequest({ action: 'getPlayerData', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task) || !playerDraftCurrentV18(draft, !expectedDraft)) return;
        const f = document.getElementById('playerDataForm');
        const am = document.getElementById('approvedMessage');
        const ce = document.getElementById('cabinetEmpty');
        const ag = document.getElementById('approvedDataGrid');
        const ss = document.getElementById('playerStatus');
        const csb = document.getElementById('characterScreenshotsBlock');
        if (res.success) {
            const d = res.data;
            myPlayerData = d;
            profileCompletionDisplayV112_(d.profileComplete === true || profileCompleteFromDataV112_(d));
            const bm = document.getElementById('bm'); if (bm) bm.value = d.bm ?? '';
            const lv = document.getElementById('level'); if (lv) lv.value = d.level ?? '';
            const at = document.getElementById('attack'); if (at) at.value = d.attack ?? '';
            const df = document.getElementById('defense'); if (df) df.value = d.defense ?? '';
            const ac = document.getElementById('accuracy'); if (ac) ac.value = d.accuracy ?? '';
            const ev = document.getElementById('evasion'); if (ev) ev.value = d.evasion ?? '';
            const co = document.getElementById('collections'); if (co) co.value = d.collections ?? '';
            const pr = document.getElementById('profession'); if (pr) pr.value = d.profession ?? '';
            if (d.status === 'approved' && profileCompleteFromDataV112_(d)) {
                if (ss) ss.innerHTML = '<span class="status-badge status-approved">Подтверждено</span>' + (d.pendingChanges ? ' <span class="status-badge status-pending">Изменения на проверке</span>' : '');
                if (ag) ag.classList.add('hidden');
                if (f) f.classList.add('hidden');
                if (am) am.classList.remove('hidden');
                if (ce) ce.classList.add('hidden');
                if (csb) csb.classList.add('hidden');
            } else if (d.status === 'approved') {
                if (ss) ss.innerHTML = '<span class="status-badge status-pending">' + (d.profileComplete ? 'Новые данные на проверке' : 'Нужно дополнить анкету') + '</span>';
                if (ce) ce.classList.remove('hidden');
                if (ag) ag.classList.add('hidden');
                if (am) am.classList.add('hidden');
                if (f) f.classList.remove('hidden');
                if (csb) csb.classList.remove('hidden');
            } else if (d.status === 'pending') {
                if (ss) ss.innerHTML = '<span class="status-badge status-pending">На проверке</span>';
                if (ce) ce.classList.remove('hidden');
                if (ag) ag.classList.add('hidden');
                if (am) am.classList.add('hidden');
                if (f) f.classList.remove('hidden');
                if (csb) csb.classList.remove('hidden');
            } else {
                if (ss) ss.innerHTML = '<span class="status-badge status-rejected">Отклонено</span>';
                if (ce) ce.classList.remove('hidden');
                if (ag) ag.classList.add('hidden');
                if (am) am.classList.add('hidden');
                if (f) f.classList.remove('hidden');
                if (csb) csb.classList.remove('hidden');
            }
        } else {
            myPlayerData = null;
            restoreProfileDraftV112_();
            profileCompletionDisplayV112_(false);
            if (ce) ce.classList.remove('hidden');
            if (ag) ag.classList.add('hidden');
            if (am) am.classList.add('hidden');
            if (f) f.classList.remove('hidden');
            if (csb) csb.classList.remove('hidden');
        }
        renderMmorpgInventory();
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function savePlayerData(e) {
    e.preventDefault();
    if (playerSaveInFlightV18 && clientScopeCurrent_(playerSaveInFlightV18.scope)) return;
    const task = beginClientTask_('savePlayerData');
    const attempt = {scope:task};
    playerSaveInFlightV18 = attempt;
    const b = document.getElementById('saveDataBtn');
    const m = document.getElementById('playerMessage');
    if (b) { b.disabled = true; b.innerHTML = '<span class="loader"></span> ...'; }
    const owner=currentUser;
    try {
        // Freeze both evidence slots and all form values before preparing or
        // sending anything. The user may continue editing a different draft.
        const draft = capturePlayerDraftV18(true);
        const payload = {action:'savePlayerData',nickname:owner,...draft.fields};
        invalidateClientTask_('loadPlayerData');
        await saveCharacterScreenshots(task, draft.screenshots, {markSaved:false});
        if (!clientScopeCurrent_(task)) return;
        if(currentUser!==owner)throw new Error('Аккаунт изменился');
        const r = await apiRequest(payload, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            markCharacterScreenshotDraftSavedV18(draft.screenshots);
            profileCompletionDisplayV112_(true);
            try{localStorage.removeItem(profileDraftKeyV112_());}catch(e){}
            const unchanged = playerDraftCurrentV18(draft);
            if (m) { m.className = 'message success'; m.innerText = unchanged ? res.message : 'Отправленный вариант сохранён. Новые изменения ещё не отправлены.'; }
            if (unchanged) setTimeout(function() { if (clientScopeCurrent_(task) && playerDraftCurrentV18(draft)) loadPlayerData(draft); }, 1000);
        } else if (m) {
            m.className = 'message error'; m.innerText = res.message;
        }
    } catch (err) { if (!clientScopeCurrent_(task) || isClientScopeError_(err)) return; if (m) { m.className = 'message error'; m.innerText = err.message || 'Ошибка.'; } }
    finally { if (playerSaveInFlightV18 === attempt) playerSaveInFlightV18 = null; if (!clientScopeCurrent_(task)) return; if (b) { b.disabled = false; b.innerText = 'Отправить'; } if (m) m.style.display = 'block'; }
}

async function loadUserEmail() {
    const task = beginClientTask_('loadUserEmail');
    if (!currentUser) return;
    const i = document.getElementById('userEmail');
    if (!i) return;
    try {
        const r = await apiRequest({ action: 'getUserEmail', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) i.value = res.email || '';
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return;}
}

async function saveUserEmail() {
    const task = beginClientTask_('saveUserEmail');
    const i = document.getElementById('userEmail');
    const m = document.getElementById('emailMessage');
    if (!i) return;
    const em = i.value.trim();
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        if (m) { m.className = 'message error'; m.innerText = '❌ Некорректный email'; m.style.display = 'block'; }
        return;
    }
    try {
        const r = await apiRequest({ action: 'saveUserEmail', nickname: currentUser, email: em }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (m) {
            if (res.success) { m.className = 'message success'; m.innerText = '✅ Email сохранён'; }
            else { m.className = 'message error'; m.innerText = '❌ ' + res.message; }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; if (m) { m.className = 'message error'; m.innerText = '❌ Ошибка'; } }
    if (m) { m.style.display = 'block'; setTimeout(function() { if (!clientScopeCurrent_(task)) return; m.style.display = 'none'; }, 3000); }
}

// ============================================================
// 👥 ДРУЗЬЯ
// ============================================================

async function loadFriends() {
    const task = beginClientTask_('loadFriends');
    if (!isFeatureEnabled('friends')) { const s = document.getElementById('friendsSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('friendsSection');
    if (s) s.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getFriends', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            const fr = res.friends || [];
            const c = document.getElementById('friendsCounter');
            if (c) c.innerText = '(' + fr.length + '/50)';
            const l = document.getElementById('friendsList');
            if (l) {
                if (fr.length === 0) l.innerHTML = '<div class="empty-state">У вас пока нет друзей</div>';
                else {
                    let html = '';
                    for (let i = 0; i < fr.length; i++) {
                        const f = fr[i];
                        html += '<div class="friend-card"><div class="friend-nick">' + renderPlayerNickWithBioColor(f.nickname, null, true, true) + '</div><div class="friend-date">📅 ' + escapeHtml(f.addedDate) + '</div><button class="btn-remove" onclick="removeFriend(\'' + escapeForOnclick(f.nickname) + '\')">✕</button></div>';
                    }
                    l.innerHTML = html;
                }
            }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function addFriend() {
    const task = beginClientTask_('addFriend');
    const i = document.getElementById('addFriendInput');
    const f = i.value.trim();
    if (!f) { alert('Введите ник друга'); return; }
    try {
        const r = await apiRequest({ action: 'addFriend', nickname: currentUser, friend: f }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ ' + res.message); i.value = ''; loadFriends(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); }
}

async function removeFriend(f) {
    const task = beginClientTask_('removeFriend');
    if (!confirm('Удалить ' + f + ' из друзей?')) return;
    try {
        const r = await apiRequest({ action: 'removeFriend', nickname: currentUser, friend: f }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ Удалён'); loadFriends(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); }
}

// ============================================================
// 🛍️ КОСМЕТИКА
// ============================================================

async function loadCosmeticsShop() {
    const task = beginClientTask_('loadCosmeticsShop', {guild:true});
    if (!isFeatureEnabled('cosmeticsShop')) { const s = document.getElementById('cosmeticsSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('cosmeticsSection');
    if (s) s.style.display = 'block';
    try {
        const sr = await apiRequest({ action: 'getCosmeticsShop' }, task);
        const sres = await sr.json();
        if (!clientScopeCurrent_(task)) return;
        const pr = await apiRequest({ action: 'getPlayerCosmetics', nickname: currentUser }, task);
        const pres = await pr.json();
        if (!clientScopeCurrent_(task)) return;
        if (sres.success && pres.success) {
            const ownedIds = (pres.owned || []).map(function(o) { return o.id; });
            const equipped = pres.equipped || {};
            const l = document.getElementById('cosmeticsShopList');
            if (l) {
                let html = '';
                for (let i = 0; i < sres.items.length; i++) {
                    const it = sres.items[i];
                    const owned = ownedIds.indexOf(it.id) !== -1;
                    const equipped2 = Object.values(equipped).indexOf(it.id) !== -1;
                    html += '<div class="cosmetic-item ' + (owned ? 'owned' : '') + '"><div class="cosmetic-icon">' + it.icon + '</div><div class="cosmetic-info"><div class="cosmetic-name">' + escapeHtml(it.name) + '</div><div class="cosmetic-type">' + escapeHtml(it.type) + '</div></div>';
                    if (owned) {
                        if (equipped2) html += '<button class="btn-reject" onclick="unequipCosmetic(\'' + escapeForOnclick(it.type) + '\')">Снять</button>';
                        else html += '<button class="btn-approve" onclick="equipCosmetic(\'' + escapeForOnclick(it.type) + '\', \'' + escapeForOnclick(it.id) + '\')">Надеть</button>';
                    } else if(sres.canBuy) {
                        html += '<button class="btn-edit" style="width:auto;margin-top:0;" onclick="buyCosmetic(\'' + escapeForOnclick(it.id) + '\', ' + it.price + ')">💰 ' + it.price + '</button>';
                    }
                    html += '</div>';
                }
                l.innerHTML = (sres.canBuy?'':'<div class="empty-state">Покупки за DKP отключены в вашей гильдии. Уже купленные предметы доступны.</div>')+html;
            }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function buyCosmetic(id, price) {
    const task = beginClientTask_('buyCosmetic', {guild:true});
    if (!confirm('Купить за ' + price + ' DKP?')) return;
    try {
        const r = await apiRequest({ action: 'buyCosmetic', nickname: currentUser, itemId: id }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ ' + res.message); loadCosmeticsShop(); loadMyDkp(); loadAchievements(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); }
}

async function equipCosmetic(slot, id) {
    const task = beginClientTask_('equipCosmetic', {guild:true});
    try {
        const r = await apiRequest({ action: 'equipCosmetic', nickname: currentUser, slot: slot, itemId: id }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ Экипировано'); loadCosmeticsShop(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); }
}

async function unequipCosmetic(slot) {
    const task = beginClientTask_('unequipCosmetic', {guild:true});
    try {
        const r = await apiRequest({ action: 'equipCosmetic', nickname: currentUser, slot: slot, itemId: '' }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('✅ Снято'); loadCosmeticsShop(); }
        else alert('❌ ' + res.message);
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); }
}

// ============================================================
// 🔗 ТВИНКИ
// ============================================================

async function loadTwinksInfo() {
    const task = beginClientTask_('loadTwinksInfo');
    if (!isFeatureEnabled('twinks')) { const s = document.getElementById('twinksSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('twinksSection');
    if (s) s.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getMainAccount', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            const i = document.getElementById('twinksInfo');
            if (i) {
                if (res.isTwink) i.innerHTML = '<div class="twink-card"><div>🔗 Привязан к: <b style="color:var(--accent);">' + escapeHtml(res.main) + '</b></div></div>';
                else if (res.twinks && res.twinks.length > 0) {
                    let html = '<div style="margin-bottom:6px;font-size:10px;color:var(--text-dim);">Ваши твинки:</div>';
                    for (let j = 0; j < res.twinks.length; j++) html += '<div class="twink-card"><div class="twink-main">' + escapeHtml(currentUser) + '</div><div class="twink-arrow">→</div><div class="twink-name">' + escapeHtml(res.twinks[j]) + '</div></div>';
                    i.innerHTML = html;
                } else i.innerHTML = '<div class="empty-state">Нет привязанных твинков</div>';
            }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function linkTwinkAdmin() {
    const task = beginClientTask_('linkTwinkAdmin');
    const m = document.getElementById('twinkMainNick').value.trim();
    const t = document.getElementById('twinkTwinkNick').value.trim();
    const msg = document.getElementById('twinksMessage');
    if (!m || !t) { if (msg) { msg.className = 'message error'; msg.innerText = '❌ Заполните поля'; msg.style.display = 'block'; } return; }
    try {
        const r = await apiRequest({ action: 'linkTwink', mainNick: m, twinkNick: t }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (msg) {
            if (res.success) { msg.className = 'message success'; msg.innerText = '✅ ' + res.message; document.getElementById('twinkMainNick').value = ''; document.getElementById('twinkTwinkNick').value = ''; }
            else { msg.className = 'message error'; msg.innerText = '❌ ' + res.message; }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка'; } }
    if (msg) { msg.style.display = 'block'; setTimeout(function() { if (!clientScopeCurrent_(task)) return; msg.style.display = 'none'; }, 3000); }
}

async function loadAdminTwinksList() {
    const l = document.getElementById('adminTwinksList');
    if (!l) return;
    l.innerHTML = '<div class="empty-state">Используйте форму выше для привязки твинков</div>';
}

// ============================================================
// 🏆 ДОСТИЖЕНИЯ, УРОВНИ, БОНУСЫ
// ============================================================

async function loadAchievements() {
    const task = beginClientTask_('loadAchievements');
    if (!isFeatureEnabled('achievements')) { const s = document.getElementById('achievementsSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('achievementsSection');
    if (s) s.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getAchievements', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            const unlockedIds = (res.unlocked || []).map(function(a) { return a.id; });
            const c = document.getElementById('achievementsCounter');
            if (c) c.innerText = '(' + unlockedIds.length + '/' + res.total + ')';
            const l = document.getElementById('achievementsList');
            if (l) {
                let html = '';
                for (let i = 0; i < res.achievements.length; i++) {
                    const a = res.achievements[i];
                    const u = unlockedIds.indexOf(a.id) !== -1;
                    html += '<div class="achievement-card ' + (u ? 'unlocked' : 'locked') + '"><div class="achievement-icon">' + a.icon + '</div><div class="achievement-info"><div class="achievement-name">' + escapeHtml(a.name) + ' ' + (u ? '✅' : '🔒') + '</div><div class="achievement-desc">' + escapeHtml(a.desc) + '</div></div><div class="achievement-reward">💰 ' + a.reward + '</div></div>';
                }
                l.innerHTML = html;
            }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function loadPlayerLevel() {
    const task = beginClientTask_('loadPlayerLevel');
    if (!isFeatureEnabled('levels')) { const s = document.getElementById('levelSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('levelSection');
    if (s) s.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getPlayerLevel', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            const d = document.getElementById('levelDisplay');
            if (d) d.innerHTML = '<div class="level-display"><div class="level-title">' + escapeHtml(res.title) + '</div><div class="level-number">Ур. ' + res.level + '</div><div class="xp-bar"><div class="xp-bar-fill" style="width:' + res.progress + '%;"></div></div><div class="xp-text">Опыт: ' + res.xp + ' / ' + res.xpForNext + ' XP (' + res.progress.toFixed(1) + '%)</div></div>';
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function loadDailyBonus() {
    const task = beginClientTask_('loadDailyBonus', {guild:true});
    if (!isFeatureEnabled('dailyBonus')) { const s = document.getElementById('dailyBonusSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('dailyBonusSection');
    if (s) s.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getDailyBonusStatus', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) {
            if(!res.enabled){const d=document.getElementById('dailyBonusDisplay');if(d)d.innerText='Ежедневный бонус не включен в вашей гильдии';return;}
            const rewards = [50, 75, 100, 150, 200, 300, 500];
            const streak = res.streak || 0;
            const today = streak + (res.claimed ? 0 : 1);
            const d = document.getElementById('dailyBonusDisplay');
            if (d) {
                let daysHtml = '';
                for (let i = 0; i < rewards.length; i++) {
                    const rw = rewards[i];
                    const dn = i + 1;
                    let cls = '';
                    if (dn <= streak) cls = 'claimed';
                    else if (dn === today && !res.claimed) cls = 'today';
                    daysHtml += '<div class="daily-reward-day ' + cls + '"><div class="day-num">День ' + dn + '</div><div class="day-reward">' + rw + '</div></div>';
                }
                const btnText = res.claimed ? '✅ Получено сегодня' : '🎁 Забрать бонус';
                const btnDisabled = res.claimed ? 'disabled style="opacity:0.5;"' : '';
                d.innerHTML = '<div class="daily-bonus-card"><div class="daily-bonus-title">🎁 Ежедневный бонус</div><div class="streak-info">🔥 Серия: ' + streak + ' ' + (streak === 1 ? 'день' : (streak >= 2 && streak <= 4 ? 'дня' : 'дней')) + '</div><div class="daily-rewards">' + daysHtml + '</div><button class="submit-btn dkp-btn" onclick="claimDailyBonus()" ' + btnDisabled + '>' + btnText + '</button></div>';
            }
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

async function claimDailyBonus() {
    const task = beginClientTask_('claimDailyBonus', {guild:true});
    const btn = event.target;
    btn.disabled = true;
    btn.innerHTML = '<span class="loader"></span> ...';
    try {
        const r = await apiRequest({ action: 'claimDailyBonus', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success) { alert('🎁 ' + res.message + '\n\nСледующий бонус: ' + res.nextReward + ' DKP'); loadDailyBonus(); loadMyDkp(); loadPlayerLevel(); }
        else { alert('❌ ' + res.message); btn.disabled = false; btn.innerHTML = '🎁 Забрать бонус'; }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; alert('❌ Ошибка'); btn.disabled = false; btn.innerHTML = '🎁 Забрать бонус'; }
}

async function loadPersonalStats() {
    const task = beginClientTask_('loadPersonalStats', {guild:true});
    if (!isFeatureEnabled('personalStats')) { const s = document.getElementById('personalStatsSection'); if (s) s.style.display = 'none'; return; }
    const s = document.getElementById('personalStatsSection');
    if (s) s.style.display = 'block';
    try {
        const r = await apiRequest({ action: 'getPersonalStats', nickname: currentUser }, task);
        const res = await r.json();
        if (!clientScopeCurrent_(task)) return;
        if (res.success && res.stats) {
            const st = res.stats;
            const d = document.getElementById('personalStatsDisplay');
            if (d) d.innerHTML = '<div class="personal-stats-grid"><div class="personal-stat-card"><div class="personal-stat-label">🏆 Побед</div><div class="personal-stat-value">' + (st.auctionWins || 0) + '</div></div><div class="personal-stat-card"><div class="personal-stat-label">💰 Баланс</div><div class="personal-stat-value dkp">' + Number(st.balance || 0).toLocaleString('ru-RU') + '</div></div><div class="personal-stat-card"><div class="personal-stat-label">💸 Потрачено</div><div class="personal-stat-value">' + Number(st.totalSpent || 0).toLocaleString('ru-RU') + '</div></div><div class="personal-stat-card"><div class="personal-stat-label">💵 Заработано</div><div class="personal-stat-value success">' + Number(st.totalEarned || 0).toLocaleString('ru-RU') + '</div></div><div class="personal-stat-card"><div class="personal-stat-label">📊 Посещ.</div><div class="personal-stat-value">' + (st.attendanceRate || 0) + '%</div></div><div class="personal-stat-card"><div class="personal-stat-label">🎯 Мероприятий</div><div class="personal-stat-value">' + ((st.eventsAttended || 0) + (st.eventsMissed || 0)) + '</div></div><div class="personal-stat-card"><div class="personal-stat-label">🏅 Рейтинг</div><div class="personal-stat-value">#' + (st.rank || '-') + ' / ' + (st.totalPlayers || 0) + '</div></div></div>';
        }
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; console.error(e); }
}

// ============================================================
// 👤 ПРОСМОТР КАБИНЕТА ДРУГОГО ИГРОКА
// ============================================================

async function viewPlayerCabinet(nickname) {
    const task = beginClientTask_('viewPlayerCabinet');
    const modal = document.getElementById('viewPlayerModal');
    const content = document.getElementById('viewPlayerContent');
    const nickSpan = document.getElementById('viewPlayerNick');
    if (!modal || !content || !nickSpan) return;
    nickSpan.innerText = nickname;
    content.innerHTML = '<div style="text-align:center;padding:16px;color:var(--accent);">Загрузка...</div>';
    modal.classList.remove('hidden');
    try {
        const [dataRes, skillsRes] = await Promise.all([
            apiRequest({ action: 'getPlayerData', nickname: nickname }, task).then(r => r.json()),
            apiRequest({ action: 'getPlayerSkills', nickname: nickname }, task).then(r => r.json())
        ]);
        if (!clientScopeCurrent_(task) || document.getElementById('viewPlayerContent') !== content || content.isConnected === false) return;
        let html = '';
        const colorMap = { 'Белый': '#94a3b8', 'Зеленый': 'var(--success)', 'Синий': 'var(--accent)', 'Фиолетовый': '#6b4aa8', 'Желтый': 'var(--gold)', 'Красный': 'var(--danger)' };
        if (dataRes.success && dataRes.data) {
            const d = dataRes.data;
            const statusBadge = d.status === 'approved' ? '<span class="status-badge status-approved">✓ Подтверждено</span>' : d.status === 'pending' ? '<span class="status-badge status-pending">⏳ На проверке</span>' : '<span class="status-badge status-rejected">✕ Отклонено</span>';
            html += '<div style="margin-bottom:10px;">' + statusBadge + '</div>';
            html += '<div class="data-grid"><div class="data-item"><div class="data-label">БМ</div><div class="data-value">' + (d.bm ? Number(d.bm).toLocaleString('ru-RU') : '—') + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Уровень</div><div class="data-value">' + escapeHtml(String(d.level || '—')) + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Атака</div><div class="data-value">' + escapeHtml(String(d.attack || '—')) + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Защита</div><div class="data-value">' + escapeHtml(String(d.defense || '—')) + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Меткость</div><div class="data-value">' + escapeHtml(String(d.accuracy || '—')) + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Уклонение</div><div class="data-value">' + escapeHtml(String(d.evasion || '—')) + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Профессия</div><div class="data-value" style="font-size:12px;">' + (d.profession ? escapeHtml(d.profession) + ' ' + getProfessionIconHtml(d.profession) : '—') + '</div></div>';
            html += '<div class="data-item"><div class="data-label">Коллекции</div><div class="data-value" style="font-size:10px;">' + (d.collections ? escapeHtml(d.collections) : '—') + '</div></div></div>';
        } else html += '<div class="empty-state">Данные не найдены</div>';
        if (window._playerGuilds && window._playerGuilds[nickname]) {
            const g = window._playerGuilds[nickname];
            html += '<div style="margin-top:10px;padding:8px;background:var(--warning-soft);border:1px solid var(--warning);border-radius:var(--radius-sm);font-size:11px;"><b>🏰 Гильдия:</b> ' + (g.emblemData ? '<img src="' + safeImageAttribute(g.emblemData) + '" class="guild-emblem-badge">' : escapeHtml(g.guildIcon)) + ' ' + escapeHtml(g.guildName) + '</div>';
        }
        if (skillsRes.success && skillsRes.data && skillsRes.data.skills && skillsRes.data.skills.length > 0) {
            html += '<div style="margin-top:12px;"><div class="panel-title" style="font-size:11px;">🎯 Навыки (' + skillsRes.data.skills.length + ')</div><div class="approved-skills">';
            for (let i = 0; i < skillsRes.data.skills.length; i++) {
                const skillName = skillsRes.data.skills[i];
                const skillObj = allSkills.find(function(s) { return s.name === skillName; });
                const s = skillObj || { name: skillName, color: 'Белый' };
                const color = safeSkillColor_(s.color);
                const borderColor = colorMap[color] || 'var(--border)';
                html += '<div class="approved-skill-badge" style="border-color:' + borderColor + ';">✓ ' + escapeHtml(s.name) + '<span class="skill-color-badge skill-color-' + color + '">' + color + '</span></div>';
            }
            html += '</div></div>';
        }
        content.innerHTML = html;
    } catch (e) { if (!clientScopeCurrent_(task) || isClientScopeError_(e)) return; content.innerHTML = '<div class="empty-state">❌ Ошибка: ' + escapeHtml(e.message) + '</div>'; }
}

function closeViewPlayerModal() {
    invalidateClientTask_('viewPlayerCabinet');
    const modal = document.getElementById('viewPlayerModal');
    if (modal) modal.classList.add('hidden');
}
