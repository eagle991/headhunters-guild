// Shared transport. Coalesce only concurrent identical catalog requests.
const pendingCatalogRequests = new Map();
const coalescedCatalogActions = new Set(['getSkills','getSkillsWithRarity','getItems','getItemsWithIcons','getEquipmentSections','getEquipmentSectionsList','getEventIcon','getItemIcon','getSkillIcon','getProfessionIcon','getAllProfessionIcons']);
// Before using a configured endpoint, verify that it serves the matching release.
// A successful probe is cached for 60 seconds; newer v18 servers also reject
// mismatched versions on every operation. A failed probe never permits a write.
let releaseProbe = null, releaseVerifiedUntil = 0;
function rawApiRequest(payload, sessionToken) {
    const body = JSON.stringify(Object.assign({}, payload, {sessionToken,clientVersion:APP_VERSION}));
    const send = () => fetch(SCRIPT_URL, {method:'POST',body,redirect:'follow'});
    if (!coalescedCatalogActions.has(payload.action)) return send();
    let pending = pendingCatalogRequests.get(body);
    if (!pending) {
        pending = send().finally(() => pendingCatalogRequests.delete(body));
        pendingCatalogRequests.set(body,pending);
    }
    return pending.then(response => response.clone());
}
function releaseMismatch() {
    return {success:false,code:'CLIENT_VERSION_MISMATCH',message:'Версии сайта и сервера различаются. Установите frontend и backend одной сборки.'};
}
function verifyApiRelease() {
    if (typeof SCRIPT_URL_BASE === 'string' && SCRIPT_URL_BASE === 'REPLACE_WITH_TEST_APPS_SCRIPT_URL') return Promise.resolve({success:false,code:'BACKEND_NOT_CONFIGURED',message:'Сервер TEST 38 ещё не подключён. Используется только предпросмотр интерфейса.'});
    if (Date.now() < releaseVerifiedUntil) return Promise.resolve(null);
    if (!releaseProbe) {
        releaseProbe = (async () => {
            const response = await rawApiRequest({action:'getVersion'},null);
            const result = await response.json();
            if (!result.success && ['MIGRATION_MAINTENANCE','RUNTIME_NOT_READY'].includes(result.code)) return result;
            if (!result.success || result.version !== APP_VERSION) return releaseMismatch();
            releaseVerifiedUntil = Date.now()+60000;
            return null;
        })().finally(() => { releaseProbe = null; });
    }
    return releaseProbe;
}
async function apiRequest(payload) {
    if (payload.action === 'getVersion') {
        if (typeof SCRIPT_URL_BASE === 'string' && SCRIPT_URL_BASE === 'REPLACE_WITH_TEST_APPS_SCRIPT_URL') return new Response(JSON.stringify({success:false,code:'BACKEND_NOT_CONFIGURED',message:'Сервер TEST 38 ещё не подключён.'}),{headers:{'Content-Type':'application/json'}});
        return rawApiRequest(payload,null);
    }
    const token = localStorage.getItem('rf_session_token');
    const blocked = await verifyApiRelease();
    if (blocked) return new Response(JSON.stringify(blocked),{headers:{'Content-Type':'application/json'}});
    return rawApiRequest(payload,token);
}

// Persist unresolved financial intents before sending. A retry reuses the same ID.
// No session token is stored in this journal; it is local to this browser/account.
const guildFinancialInFlight = new Set();
function guildFinancialStorageKey(action) { return 'rf_pending_financial_v18:' + String(currentUser).toLowerCase() + ':' + action; }
function getPendingGuildFinancialOperation(action) {
    const raw = localStorage.getItem(guildFinancialStorageKey(action));
    if (!raw) return null;
    try { const r = JSON.parse(raw); if (r && typeof r.id === 'string' && r.payload && r.payload.action === action) return r; } catch (_) {}
    throw new Error('Повреждена локальная запись операции. Проверьте историю DKP перед повтором.');
}
async function requestGuildFinancialOperation(payload) {
    const key = guildFinancialStorageKey(payload.action);
    if (guildFinancialInFlight.has(key)) throw new Error('Операция уже отправляется');
    guildFinancialInFlight.add(key);
    try {
        let pending = getPendingGuildFinancialOperation(payload.action);
        if (pending && JSON.stringify(pending.payload) !== JSON.stringify(payload)) {
            if (!confirm('Есть предыдущая операция без подтверждённого результата. Проверьте историю DKP. Создать другую операцию вместо неё?')) throw new Error('Предыдущая операция сохранена для повтора');
            pending = null;
        }
        if (!pending) {
            if (!globalThis.crypto || typeof globalThis.crypto.randomUUID !== 'function') throw new Error('Для финансовых операций требуется HTTPS и современный браузер');
            pending = {id:globalThis.crypto.randomUUID(),payload};
            localStorage.setItem(key,JSON.stringify(pending));
        }
        const response = await apiRequest({...payload,operationId:pending.id});
        const result = await response.json();
        if (result.success) {
            if (result.operationId !== pending.id) throw new Error('Сервер не подтвердил идентификатор операции. Проверьте версию сервера и историю DKP.');
            localStorage.removeItem(key);
        }
        return result;
    } finally { guildFinancialInFlight.delete(key); }
}
