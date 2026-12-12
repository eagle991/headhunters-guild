// Each tab retains the session it loaded or explicitly authenticated. A login
// in another tab must not silently authorize requests from stale account UI.
let activeApiSessionToken = localStorage.getItem('rf_session_token');
// Every operation belongs to the identity that started it, including time spent
// parsing a Response body or preparing an image before the next request.
let clientAccountEpoch_ = 0, clientGuildEpoch_ = 0;
const clientTaskGenerations_ = new Map();
function clientGuildFingerprint_(guild) {
    return JSON.stringify(guild ? [guild.id, guild.role] : [null, null]);
}
// Observe ordinary assignments as well as an in-place ID/role change seen on
// the next read. An A -> B -> A assignment must not revive an old operation.
if (typeof window !== 'undefined') {
    const descriptor = Object.getOwnPropertyDescriptor(window, '_myGuild');
    if (!descriptor || descriptor.configurable) {
        let guild = window._myGuild || null, fingerprint = clientGuildFingerprint_(guild);
        const sync = () => {
            const next = clientGuildFingerprint_(guild);
            if (next !== fingerprint) {
                fingerprint = next; clientGuildEpoch_++;
                if (typeof resetRaidScreenshotsV18 === 'function') resetRaidScreenshotsV18();
            }
        };
        Object.defineProperty(window, '_myGuild', {
            configurable:true, enumerable:true,
            get() { sync(); return guild; },
            set(value) { guild = value; sync(); }
        });
    }
    if (typeof window.addEventListener === 'function') window.addEventListener('storage', event => {
        if (event && (event.key === 'rf_session_token' || event.key === null) && event.oldValue !== event.newValue) clientAccountEpoch_++;
    });
}
function captureClientScope_(options = {}) {
    const guild = options.guild === true && typeof window !== 'undefined' ? window._myGuild : null;
    return {
        accountEpoch:clientAccountEpoch_, user:typeof currentUser === 'undefined' ? null : currentUser,
        role:typeof currentRole === 'undefined' ? null : currentRole,
        token:activeApiSessionToken, sharedToken:localStorage.getItem('rf_session_token'),
        guildBound:options.guild === true, guildEpoch:clientGuildEpoch_, guildId:guild ? guild.id : null,
        guildRole:guild ? guild.role : null
    };
}
function beginClientTask_(key, options = {}) {
    const generation = (clientTaskGenerations_.get(key) || 0) + 1;
    clientTaskGenerations_.set(key, generation);
    return Object.assign(captureClientScope_(options), {taskKey:key, taskGeneration:generation});
}
function invalidateClientTask_(key) {
    clientTaskGenerations_.set(key, (clientTaskGenerations_.get(key) || 0) + 1);
}
function setClientIdentity_(user, role) {
    if (currentUser !== user || currentRole !== role) clientAccountEpoch_++;
    currentUser = user; currentRole = role;
}
function clientScopeCurrent_(scope) {
    if (!scope || scope.accountEpoch !== clientAccountEpoch_ ||
        scope.user !== (typeof currentUser === 'undefined' ? null : currentUser) ||
        scope.role !== (typeof currentRole === 'undefined' ? null : currentRole) ||
        scope.token !== activeApiSessionToken || scope.sharedToken !== localStorage.getItem('rf_session_token') ||
        scope.token !== scope.sharedToken) return false;
    if (scope.taskKey !== undefined && clientTaskGenerations_.get(scope.taskKey) !== scope.taskGeneration) return false;
    if (scope.guildBound) {
        const guild = typeof window === 'undefined' ? null : window._myGuild;
        if (scope.guildEpoch !== clientGuildEpoch_ || scope.guildId !== (guild ? guild.id : null) || scope.guildRole !== (guild ? guild.role : null)) return false;
    }
    return true;
}
function clientScopeError_() {
    const error = new Error('Сессия изменилась или выбран другой контекст. Повторите действие в текущем аккаунте.');
    error.code = 'CLIENT_SCOPE_CHANGED';
    return error;
}
function isClientScopeError_(error) { return !!error && error.code === 'CLIENT_SCOPE_CHANGED'; }
function assertClientScope_(scope) { if (!clientScopeCurrent_(scope)) throw clientScopeError_(); }
function apiResponseError_(action, detail) {
    const readOnly = action === 'sessionInfo' || /^(?:get|list|quote)/.test(action || '');
    const message = readOnly
        ? 'Не удалось получить корректный ответ сервера.'
        : 'Подтверждение записи от сервера не получено. Данные могли сохраниться. Проверьте результат перед повтором.';
    const error = new Error(detail + ' ' + message);
    error.code = 'API_RESPONSE_UNCONFIRMED';
    return error;
}
function guardClientResponse_(response, scope, action) {
    const readJson = response.json.bind(response);
    Object.defineProperty(response, 'json', {configurable:true, value:async function() {
        if (scope) assertClientScope_(scope);
        try {
            // A proxy/server HTTP failure cannot confirm a write even when its
            // body happens to contain a truthy success value.
            if (response.ok === false) throw apiResponseError_(action, 'HTTP ' + response.status + '.');
            const result = await readJson();
            if (scope) assertClientScope_(scope);
            // Keep existing object-only reads without success compatible. Only
            // the response envelope is checked, not arbitrary nested data.
            if (result === null || typeof result !== 'object' || Array.isArray(result) ||
                'success' in result && typeof result.success !== 'boolean') {
                throw apiResponseError_(action, 'Некорректный формат ответа.');
            }
            return result;
        } catch (error) {
            if (scope) assertClientScope_(scope);
            // Native JSON parse errors may quote a private HTML/proxy page.
            // Preserve ordinary network/body errors and native used-body errors.
            if (error && error.name === 'SyntaxError') throw apiResponseError_(action, 'Некорректный JSON ответа.');
            throw error;
        }
    }});
    if (typeof response.clone === 'function') {
        const clone = response.clone.bind(response);
        Object.defineProperty(response, 'clone', {configurable:true, value:function() {
            if (scope) assertClientScope_(scope);
            return guardClientResponse_(clone(), scope, action);
        }});
    }
    return response;
}
function getActiveApiSessionToken_() { return activeApiSessionToken; }
function apiSessionMatches_(token) {
    return activeApiSessionToken === token && localStorage.getItem('rf_session_token') === token;
}
function requireCurrentApiSession_() {
    const token = activeApiSessionToken;
    if (!apiSessionMatches_(token)) throw new Error('Сессия изменилась в другой вкладке. Обновите страницу или войдите заново.');
    return token;
}
function setActiveApiSessionToken_(token) {
    if (typeof token !== 'string' || !token) throw new Error('Сервер не выдал сессию');
    localStorage.setItem('rf_session_token', token);
    activeApiSessionToken = token;
    clientAccountEpoch_++;
}
function clearActiveApiSessionToken_() {
    const token = activeApiSessionToken;
    activeApiSessionToken = null;
    clientAccountEpoch_++;
    // Do not erase a newer login from another tab.
    if (localStorage.getItem('rf_session_token') !== token) return false;
    localStorage.removeItem('rf_session_token');
    localStorage.removeItem('rf_session');
    return true;
}

// Shared transport. Coalesce only concurrent identical catalog requests.
const pendingCatalogRequests = new Map();
const coalescedCatalogActions = new Set(['getSkills','getSkillsWithRarity','getItems','getItemsWithIcons','getEquipmentSections','getEquipmentSectionsList','getEventIcon','getItemIcon','getSkillIcon','getProfessionIcon','getAllProfessionIcons']);
// Before using a configured endpoint, verify that it serves the matching release.
// A successful probe is cached for 60 seconds; newer v18 servers also reject
// mismatched versions on every operation. A failed probe never permits a write.
let releaseProbe = null, releaseVerifiedUntil = 0;
// A build fingerprint is diagnostic, not an authorization credential. When the
// semantic API version matches, use the backend-advertised fingerprint in
// requests for compatibility with the previously published strict router.
// This does not bypass login, roles, DKP invariants or idempotency guards.
let releaseBackendBuildV101_ = null;
let lastCompatibilityWarningV101_ = null;
// Only these narrowly scoped commands may bypass the client version probe.
// Server-side identity checks and admin authorization ALWAYS remain mandatory.
const releaseRecoveryActionsV101_ = new Set([
    'login', 'sessionInfo', 'logoutSession',
    'getReleaseUpdaterStatus', 'configureReleaseUpdater',
    'previewReleaseUpdate', 'installReleaseUpdate',
    'inspectReleaseTransaction', 'finalizeVerifiedReleaseTransaction',
    'rollbackLastReleaseUpdate'
]);
function rawApiRequest(payload, sessionToken) {
    const remoteBuild = payload.action === 'getVersion' ? RELEASE_BUILD_ID : (releaseBackendBuildV101_ || RELEASE_BUILD_ID);
    const body = JSON.stringify(Object.assign({}, payload, {sessionToken,clientVersion:APP_VERSION,
        clientBuildId:remoteBuild,clientSiteBuildId:RELEASE_BUILD_ID}));
    const send = () => fetch(SCRIPT_URL, {method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body,redirect:'follow'});
    if (!coalescedCatalogActions.has(payload.action)) return send();
    let pending = pendingCatalogRequests.get(body);
    if (!pending) {
        pending = send().finally(() => pendingCatalogRequests.delete(body));
        pendingCatalogRequests.set(body,pending);
    }
    return pending.then(response => response.clone());
}
function releaseMismatch(serverVersion) {
    const backend = typeof serverVersion === 'string' && /^18\.0-(?:test[0-9]+|final)$/.test(serverVersion)
        ? serverVersion : 'неизвестна';
    // Derive the release label from the running frontend, never a hard-coded old test.
    const release = /^18\.0-test[0-9]+$/.test(APP_VERSION)
        ? APP_VERSION.replace('18.0-', '').toUpperCase() : APP_VERSION;
    return {success:false,code:'CLIENT_VERSION_MISMATCH',clientVersion:APP_VERSION,serverVersion:backend,
        message:'Версии сайта и сервера различаются: сайт ' + APP_VERSION + ', сервер ' + backend +
            '. Запись DKP и аукционов временно заблокирована. Главному администратору: откройте Центр обновлений и установите один подписанный UPDATE ' + release +
            ' для сайта и Apps Script вместе. Если установщик ещё не настроен, сначала однократно обновите действующее развёртывание /exec и настройте доступы.'};
}
// If GitHub Pages has the new client but an installed PWA/browser still runs an
// older cached shell, recover once without prompting users to clear all data.
// This never bypasses the backend version gate and never downgrades the client.
function releaseTryRefreshCachedSiteV101_(serverVersion) {
    if (typeof window === 'undefined' || !window.location ||
        typeof sessionStorage === 'undefined' || typeof fetch !== 'function') return;
    const old = /^18\.0-test([0-9]+)$/.exec(APP_VERSION);
    const latest = /^18\.0-test([0-9]+)$/.exec(String(serverVersion || ''));
    if (!old || !latest || Number(latest[1]) <= Number(old[1])) return;
    const marker = 'rf_pwa_reload_attempt_v101';
    try {
        if (sessionStorage.getItem(marker) === serverVersion) return;
        const candidate = new URL('js/config.js?rf_latest=' + encodeURIComponent(serverVersion) + '&t=' + Date.now(),window.location.href);
        fetch(candidate.toString(),{cache:'no-store'}).then(r => r.ok ? r.text() : '').then(source => {
            // Avoid reloading if GitHub Pages is still publishing the new build.
            if (!source.includes("const APP_VERSION = '" + serverVersion + "'")) return;
            sessionStorage.setItem(marker,serverVersion);
            const url = new URL(window.location.href);
            url.searchParams.set('rf_latest',serverVersion);
            window.location.replace(url.toString());
        }).catch(() => {});
    } catch (_) { /* no storage permission or offline: leave strict mismatch warning */ }
}
// The user-visible version stays constant; this build fingerprint MUST match.
// A same-number deployment containing old files is not compatible.
function releaseBuildCompatibilityNoticeV101_(serverBuild) {
    const received = typeof serverBuild === 'string' && /^sync-[0-9a-f]{16}$/.test(serverBuild)
        ? serverBuild : 'не предоставлен';
    return {success:true,code:'BUILD_DIFFERENCE_INFORMATIONAL',clientVersion:APP_VERSION,
        clientBuildId:RELEASE_BUILD_ID,serverBuildId:received,
        message:'Версия сайта и сервера совпадает (' + APP_VERSION + '), однако коды сборок различаются: сайт ' +
            RELEASE_BUILD_ID + ', сервер ' + received + '. Это диагностическое предупреждение: само по себе ' +
            'различие buildId больше не блокирует DKP и аукционы. Сервер по-прежнему проверяет ' +
            'авторизацию, роли, баланс и повторные операции. Для полной синхронизации установите оба компонента из одного архива.'};
}
function releaseTryRefreshCachedBuildV101_(serverBuild) {
    if (typeof serverBuild !== 'string' || !/^[a-z0-9-]{8,64}$/.test(serverBuild) ||
        typeof window === 'undefined' || !window.location ||
        typeof sessionStorage === 'undefined' || typeof fetch !== 'function') return;
    try {
        const marker = 'rf_pwa_reload_attempt_build_v101';
        if (sessionStorage.getItem(marker) === serverBuild) return;
        const probeUrl = new URL('js/config.js?rf_build=' + encodeURIComponent(serverBuild) + '&t=' + Date.now(), window.location.href);
        fetch(probeUrl.toString(), {cache:'no-store'}).then(response => response.ok ? response.text() : '').then(source => {
            // Reload only if live Pages already carries the server's signed build.
            if (!source.includes("const RELEASE_BUILD_ID = '" + serverBuild + "'")) return;
            sessionStorage.setItem(marker,serverBuild);
            const address = new URL(window.location.href);
            address.searchParams.set('rf_build',serverBuild);
            window.location.replace(address.toString());
        }).catch(() => {});
    } catch (_) { /* no storage/network: leave fail-closed warning */ }
}
function snapshotApiPayload_(payload) {
    // Transport accepts JSON data. Detach nested form objects before a release
    // probe or a Web Lock can yield to another edit of the caller's draft.
    return JSON.parse(JSON.stringify(payload));
}
function verifyApiRelease() {
    if (typeof SCRIPT_URL_BASE === 'string' && SCRIPT_URL_BASE === 'REPLACE_WITH_TEST_APPS_SCRIPT_URL') return Promise.resolve({success:false,code:'BACKEND_NOT_CONFIGURED',message:'Адрес Apps Script не задан. Укажите актуальный /exec в js/config.js и опубликуйте сервер из этой же сборки.'});
    if (Date.now() < releaseVerifiedUntil) return Promise.resolve(null);
    if (!releaseProbe) {
        releaseProbe = (async () => {
            const response = guardClientResponse_(await rawApiRequest({action:'getVersion'},null), null, 'getVersion');
            const result = await response.json();
            if (result.success === false && ['MIGRATION_MAINTENANCE','DATABASE_NOT_CONFIGURED','SERVER_BUSY','RUNTIME_NOT_READY'].includes(result.code)) return result;
            if (result.success !== true) return {success:false,code:'SERVER_VERSION_UNAVAILABLE',
                message:'Сервер не подтвердил версию. Проверьте опубликованное развертывание Apps Script и доступ к /exec. Запись заблокирована.'};
            if (result.version !== APP_VERSION) {
                releaseTryRefreshCachedSiteV101_(result.version);
                return releaseMismatch(result.version);
            }
            // Same semantic version => allow the existing API to decide each
            // operation on its own merits. The build ID is NOT an auth check.
            // Legacy strict routers demand their own ID; the getVersion probe
            // tells us what to send without guessing, downgrading, or retrying
            // financial writes after an uncertain network response.
            releaseBackendBuildV101_ = typeof result.buildId === 'string' &&
                /^sync-[0-9a-f]{16}$/.test(result.buildId) ? result.buildId : null;
            if (result.buildId !== RELEASE_BUILD_ID) {
                const key = String(result.buildId || 'missing');
                if (lastCompatibilityWarningV101_ !== key && typeof console !== 'undefined') {
                    lastCompatibilityWarningV101_ = key;
                    console.warn(releaseBuildCompatibilityNoticeV101_(result.buildId).message);
                }
                releaseTryRefreshCachedBuildV101_(result.buildId);
            }
            releaseVerifiedUntil = Date.now()+60000;
            return null;
        })().finally(() => { releaseProbe = null; });
    }
    return releaseProbe;
}
async function apiRequest(payload, operationScope) {
    payload = snapshotApiPayload_(payload);
    if (payload.action === 'getVersion') {
        if (typeof SCRIPT_URL_BASE === 'string' && SCRIPT_URL_BASE === 'REPLACE_WITH_TEST_APPS_SCRIPT_URL') return new Response(JSON.stringify({success:false,code:'BACKEND_NOT_CONFIGURED',message:'Адрес Apps Script не задан. Укажите актуальный /exec в js/config.js.'}),{headers:{'Content-Type':'application/json'}});
        return guardClientResponse_(await rawApiRequest(payload,null), null, payload.action);
    }
    if (payload.action === 'logoutSession') {
        // Capture/send before logout clears local state. Revocation is the only
        // request allowed to use this tab's old token after another tab logs in.
        const token = activeApiSessionToken;
        if (!token) return new Response(JSON.stringify({success:true}),{headers:{'Content-Type':'application/json'}});
        return guardClientResponse_(await rawApiRequest({action:'logoutSession'}, token), null, payload.action);
    }
    const signingIn = ['login','register','registerGuest','recoveryStartEmailReset','recoveryFinishEmailReset','recoveryResetWithPhrase','recoveryStartPhone','recoveryPhoneStatus','recoveryFinishPhone'].includes(payload.action);
    const scope = signingIn ? null : operationScope || captureClientScope_();
    if (scope) assertClientScope_(scope);
    const token = signingIn ? localStorage.getItem('rf_session_token') : requireCurrentApiSession_();
    if (!signingIn && releaseRecoveryActionsV101_.has(payload.action) && !token)
        throw new Error('Для восстановления версий войдите в аккаунт главного администратора.');
    let blocked;
    // A stranded release must not make its own repair screen inaccessible.
    // Login and release management are the only exceptions; normal writes
    // keep the strict fail-closed version check.
    try { blocked = releaseRecoveryActionsV101_.has(payload.action) ? null : await verifyApiRelease(); }
    catch (error) { if (scope) assertClientScope_(scope); throw error; }
    if (scope) assertClientScope_(scope);
    if (blocked) {
        const response = new Response(JSON.stringify(blocked),{headers:{'Content-Type':'application/json'}});
        return guardClientResponse_(response, scope, payload.action);
    }
    if (localStorage.getItem('rf_session_token') !== token || !signingIn && !apiSessionMatches_(token)) throw new Error('Сессия изменилась во время запроса. Повторите действие после проверки аккаунта.');
    let response;
    try { response = await rawApiRequest(payload, signingIn ? null : token); }
    catch (error) { if (scope) assertClientScope_(scope); throw error; }
    if (scope) assertClientScope_(scope);
    if (!signingIn && !apiSessionMatches_(token)) throw new Error('Сессия изменилась во время запроса. Повторите действие после проверки аккаунта.');
    return guardClientResponse_(response, scope, payload.action);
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
function guildFinancialPayloadEqual_(left, right, actor) {
    const actorKey = typeof actor === 'string' ? actor.toLowerCase() : '';
    const fields = {donateToGuild:'playerName',adjustGuildDKP:'requester',distributeGuildTreasury:'requester'};
    const canonical = payload => {
        const actorField = fields[payload && payload.action];
        const visit = (value, top) => {
            if (Array.isArray(value)) return ['array', value.map(item => visit(item, false))];
            if (value !== null && typeof value === 'object') return ['object', Object.keys(value).sort().map(key => {
                let next = value[key];
                // Only known actor aliases may differ by case, and only when
                // both still identify the authenticated caller. All intent
                // values (including target, reason and array order) stay exact.
                if (top && key === actorField && actorKey && typeof next === 'string' && next.toLowerCase() === actorKey) next = actorKey;
                return [key, visit(next, false)];
            })];
            return ['value', value];
        };
        return JSON.stringify(visit(payload, true));
    };
    return canonical(left) === canonical(right);
}
async function requestGuildFinancialOperation(payload, operationScope) {
    const scope = operationScope || captureClientScope_({guild:true});
    assertClientScope_(scope);
    payload = snapshotApiPayload_(payload);
    const key = guildFinancialStorageKey(payload.action);
    if (guildFinancialInFlight.has(key)) throw new Error('Операция уже отправляется');
    const token = requireCurrentApiSession_();
    if (!token || !currentUser) throw new Error('Войдите в аккаунт перед финансовой операцией');
    const locks = globalThis.navigator && globalThis.navigator.locks;
    if (!locks || typeof locks.request !== 'function') throw new Error('Для безопасных финансовых операций требуется браузер с поддержкой Web Locks (HTTPS).');
    guildFinancialInFlight.add(key);
    try {
        return await locks.request(key, {mode:'exclusive',ifAvailable:true}, async lock => {
        assertClientScope_(scope);
        if (!lock) throw new Error('Финансовая операция уже выполняется в другой вкладке');
        if (guildFinancialStorageKey(payload.action) !== key || !apiSessionMatches_(token)) throw new Error('Аккаунт или сессия изменились');
        let pending = getPendingGuildFinancialOperation(payload.action);
        if (pending && !guildFinancialPayloadEqual_(pending.payload, payload, scope.user)) {
            if (!confirm('Есть предыдущая операция без подтверждённого результата. Проверьте историю DKP. Создать другую операцию вместо неё?')) throw new Error('Предыдущая операция сохранена для повтора');
            pending = null;
        }
        assertClientScope_(scope);
        if (pending) payload = snapshotApiPayload_(pending.payload);
        if (!pending) {
            if (!globalThis.crypto || typeof globalThis.crypto.randomUUID !== 'function') throw new Error('Для финансовых операций требуется HTTPS и современный браузер');
            pending = {id:globalThis.crypto.randomUUID(),payload};
            localStorage.setItem(key,JSON.stringify(pending));
        }
        const response = await apiRequest({...payload,operationId:pending.id}, scope);
        const result = await response.json();
        assertClientScope_(scope);
        if (guildFinancialStorageKey(payload.action) !== key || !apiSessionMatches_(token)) throw new Error('Сессия изменилась во время финансовой операции. Проверьте историю после входа.');
        if (result.success) {
            if (result.operationId !== pending.id) throw new Error('Сервер не подтвердил идентификатор операции. Проверьте версию сервера и историю DKP.');
            // Never remove a different intent written by another client version.
            const stored = JSON.parse(localStorage.getItem(key) || 'null');
            if (stored && stored.id === pending.id) localStorage.removeItem(key);
        }
        return result;
        });
    } finally { guildFinancialInFlight.delete(key); }
}
