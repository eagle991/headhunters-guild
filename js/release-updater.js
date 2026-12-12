// ============================================================================
// RF ONLINE NEXT v18 - Admin Release Center (TEST-70)
// The browser only previews signed packages and sends them to the server.
// GitHub credentials never return to the browser and are never stored locally.
// ============================================================================

let releaseUpdaterSelectedBase64_ = null;
let releaseUpdaterSelectedFileName_ = null;
let releaseUpdaterPreview_ = null;
let releaseUpdaterBusy_ = false;
let releaseUpdaterRecoveryPreview_ = null;
let releaseUpdaterSigningReady_ = false;

function releaseUpdaterMessage_(id, message, ok) {
    const node = document.getElementById(id);
    if (!node) return;
    node.className = 'message ' + (ok ? 'success' : 'error');
    node.textContent = message || '';
    node.style.display = message ? 'block' : 'none';
}
function releaseUpdaterSetBusy_(busy) {
    releaseUpdaterBusy_ = !!busy;
    ['releaseGithubOwner','releaseGithubRepo','releaseGithubBranch','releaseGithubSitePrefix','releaseGithubToken','releaseUpdateZip'].forEach(id => {
        const node = document.getElementById(id);
        if (node) node.disabled = releaseUpdaterBusy_;
    });
    const install = document.getElementById('installReleaseUpdateButton');
    if (install) install.disabled = releaseUpdaterBusy_ || !releaseUpdaterSigningReady_;
    const preview = document.getElementById('previewReleaseUpdateButton');
    if (preview) preview.disabled = releaseUpdaterBusy_ || !releaseUpdaterSigningReady_;
    const zipInput = document.getElementById('releaseUpdateZip');
    if (zipInput) zipInput.disabled = releaseUpdaterBusy_ || !releaseUpdaterSigningReady_;
    for (const id of ['inspectReleaseTransactionButton', 'finalizeVerifiedReleaseTransactionButton']) {
        const node = document.getElementById(id);
        if (node) node.disabled = releaseUpdaterBusy_;
    }
}
function releaseUpdaterFileToBase64_(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Не удалось прочитать ZIP-файл.'));
        reader.onload = () => {
            const result = String(reader.result || '');
            const comma = result.indexOf(',');
            if (comma < 0) return reject(new Error('Не удалось преобразовать ZIP в формат передачи.'));
            resolve(result.slice(comma + 1));
        };
        reader.readAsDataURL(file);
    });
}
function releaseUpdaterRenderStatus_(result) {
    const root = document.getElementById('releaseUpdaterStatus');
    if (!root) return;
    const app = result.appsScript || {};
    const gh = result.github || {};
    const signing = result.signing || {};
    releaseUpdaterSigningReady_ = signing.mode === 'keyring' && signing.rotationRequired === false;
    const badge = (ok, yes, no) => '<span class="user-status-badge ' + (ok ? 'active' : 'banned') + '">' + (ok ? '✓ ' + yes : '⚠ ' + no) + '</span>';
    root.innerHTML = '<div class="data-grid">' +
        '<div class="data-item"><div class="data-label">Текущая версия</div><div class="data-value">' + escapeHtml(result.version || '—') + '</div></div>' +
        '<div class="data-item"><div class="data-label">Apps Script API</div><div class="data-value">' + badge(app.ready, 'Подключён', app.error || 'Не подключён') + '</div></div>' +
        '<div class="data-item"><div class="data-label">GitHub Pages</div><div class="data-value">' + badge(gh.configured && gh.canPush, 'Подключён', gh.error || 'Не настроен') + '</div></div>' +
        '<div class="data-item"><div class="data-label">Подпись обновлений</div><div class="data-value">' + badge(releaseUpdaterSigningReady_, 'Доверенный ключ активен', signing.mode === 'legacy' ? 'Нужна ротация ключа' : (signing.error || 'Не настроен')) + '</div></div>' +
        '</div>' +
        (app.ready ? '<div style="font-size:10px;color:var(--text-dim);margin-top:8px;">Deployment: ' + escapeHtml(app.deploymentId || '—') + ' · Execute as: ' + escapeHtml(app.executeAs || '—') + ' · версия сервера: ' + escapeHtml(String(app.currentDeploymentVersion || '—')) + '</div>' : '<div style="font-size:10px;color:var(--danger);margin-top:8px;">' + escapeHtml(app.error || 'Apps Script API недоступен') + '</div>') +
        (gh.configured ? '<div style="font-size:10px;color:var(--text-dim);margin-top:5px;">Репозиторий: ' + escapeHtml(gh.owner + '/' + gh.repo) + ' · ветка: ' + escapeHtml(gh.branch) + '</div>' : '') +
        (signing.activeKeyId ? '<div style="font-size:10px;color:var(--text-dim);margin-top:5px;">Ключ: ' + escapeHtml(signing.activeKeyId) + (signing.fingerprint ? ' · fingerprint ' + escapeHtml(signing.fingerprint.slice(0,16)) + '…' : '') + '</div>' : '') +
        (signing.rotationRequired ? '<div style="font-size:10px;color:var(--warning);margin-top:6px;">Однократная настройка ключа выполняется владельцем в редакторе Apps Script. Закрытый ключ нельзя загружать на сайт или отправлять в чат.</div>' : '') +
        (result.transaction ? '<div style="margin-top:8px;color:var(--warning);font-size:10px;">Транзакция: ' + escapeHtml(result.transaction.status || 'unknown') + (result.transaction.error ? ' · ' + escapeHtml(result.transaction.error) : '') + '</div>' : '') +
        (result.canInstall ? '<div style="margin-top:8px;color:var(--success);font-size:10px;">Готово к установке подписанных обновлений.</div>' : '<div style="margin-top:8px;color:var(--warning);font-size:10px;">Установка заблокирована: проверьте Google Apps Script API, GitHub, активный ключ подписи и отсутствие незавершённой транзакции.</div>');
    const owner = document.getElementById('releaseGithubOwner');
    const repo = document.getElementById('releaseGithubRepo');
    const branch = document.getElementById('releaseGithubBranch');
    const prefix = document.getElementById('releaseGithubSitePrefix');
    if (owner && !owner.value) owner.value = gh.owner || '';
    if (repo && !repo.value) repo.value = gh.repo || '';
    if (branch && (!branch.value || branch.value === 'main')) branch.value = gh.branch || 'main';
    if (prefix && !prefix.value) prefix.value = gh.sitePrefix || '';
    releaseUpdaterRenderHistory_(result.history || []);
    const inspectButton = document.getElementById('inspectReleaseTransactionButton');
    if (inspectButton) inspectButton.style.display = result.transaction &&
      ['installing', 'rolling-back', 'rollback-incomplete', 'reconcile-required', 'unreadable'].includes(result.transaction.status) ? 'block' : 'none';
    // Any status refresh invalidates a prior recovery inspection/confirmation.
    releaseUpdaterRecoveryPreview_ = null;
    const finalize = document.getElementById('finalizeVerifiedReleaseTransactionButton');
    if (finalize) finalize.style.display = 'none';
    releaseUpdaterSetBusy_(false);
}
function releaseUpdaterRenderHistory_(history) {
    const root = document.getElementById('releaseUpdaterHistory');
    const rollback = document.getElementById('rollbackReleaseUpdateButton');
    if (!root) return;
    if (!history.length) {
        root.innerHTML = '<div class="empty-state">История установок пока пуста</div>';
        if (rollback) rollback.style.display = 'none';
        return;
    }
    root.innerHTML = history.map(item => '<div class="player-card"><div class="player-card-header"><div><div class="player-nick">' + escapeHtml(item.toVersion || 'Обновление') + '</div><div style="font-size:9px;color:var(--text-dim);">' + escapeHtml(item.createdAt || '') + ' · backup Apps Script #' + escapeHtml(String(item.backupHeadVersion || '—')) + '</div></div><span class="user-status-badge ' + (item.status === 'installed' ? 'active' : 'guest') + '">' + escapeHtml(item.status || '—') + '</span></div><div style="font-size:9px;color:var(--text-dim);">' + escapeHtml(item.fromVersion || '') + ' → ' + escapeHtml(item.toVersion || '') + (item.appliedCommit ? ' · GitHub commit ' + escapeHtml(String(item.appliedCommit).slice(0,10)) : '') + '</div></div>').join('');
    if (rollback) rollback.style.display = history[0] && history[0].status === 'installed' ? 'block' : 'none';
}
async function loadReleaseUpdaterStatus() {
    if (currentRole !== 'Админ') return;
    const scope = beginClientTask_('admin:releaseUpdaterStatus', {});
    const root = document.getElementById('releaseUpdaterStatus');
    if (root) root.innerHTML = '<div class="empty-state">Проверяю подключения…</div>';
    try {
        const response = await apiRequest({ action: 'getReleaseUpdaterStatus' }, scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'Не удалось получить состояние установщика.');
        releaseUpdaterRenderStatus_(result);
    } catch (error) {
        if (!clientScopeCurrent_(scope)) return;
        if (root) root.innerHTML = '<div class="empty-state">' + escapeHtml(error.message || 'Ошибка проверки') + '</div>';
    }
}
async function inspectReleaseTransaction() {
    if (currentRole !== 'Админ' || releaseUpdaterBusy_) return;
    const scope = beginClientTask_('admin:releaseUpdaterInspect', {});
    releaseUpdaterRecoveryPreview_ = null;
    const finalize = document.getElementById('finalizeVerifiedReleaseTransactionButton');
    if (finalize) finalize.style.display = 'none';
    const root = document.getElementById('releaseUpdaterInspection');
    if (root) root.textContent = 'Сверяю состояние без изменения GitHub и Apps Script…';
    releaseUpdaterSetBusy_(true);
    try {
        const response = await apiRequest({ action: 'inspectReleaseTransaction' }, scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'Сверка не завершена.');
        const i = result.inspection;
        if (root) root.innerHTML = i
            ? '<div class="player-card"><strong>Результаты сверки (только чтение)</strong>' +
              '<div>Транзакция: ' + escapeHtml(i.releaseId || '—') + ' · ' + escapeHtml(i.status || '—') + '</div>' +
              '<div>Apps Script HEAD: ' + escapeHtml(i.backendHead || '—') +
              ' · deployment: ' + escapeHtml(i.deployment || '—') +
              ' · GitHub HEAD: ' + escapeHtml(i.githubHead || '—') + '</div>' +
              (i.errors && i.errors.length ? '<div style="color:var(--danger);">' + i.errors.map(escapeHtml).join('; ') + '</div>' : '') +
              '<div style="color:' + (i.resolution && i.resolution.eligible ? 'var(--success)' : 'var(--warning)') + ';">' +
              escapeHtml(i.resolution && i.resolution.reason || 'Для завершения требуется ручная сверка владельцем.') + '</div>' +
              '<div style="color:var(--text-dim);">Эта проверка не изменяет Google или GitHub.</div></div>'
            : '<div class="empty-state">Незавершённых транзакций нет.</div>';
        if (i && i.resolution && i.resolution.eligible && i.releaseId && i.toVersion) {
            releaseUpdaterRecoveryPreview_ = { releaseId: i.releaseId, toVersion: i.toVersion };
            if (finalize) finalize.style.display = 'block';
        }
    } catch (error) {
        if (clientScopeCurrent_(scope) && root) root.textContent = error.message || 'Ошибка сверки.';
    } finally { releaseUpdaterSetBusy_(false); }
}

async function finalizeVerifiedReleaseTransaction() {
    if (currentRole !== 'Админ' || releaseUpdaterBusy_ || !releaseUpdaterRecoveryPreview_) return;
    const expected = releaseUpdaterRecoveryPreview_;
    if (!confirm('Подтвердить установленный релиз ' + expected.toVersion + '?\n\nСервер ещё раз проверит Apps Script HEAD, immutable version, deployment и GitHub HEAD. Сам код сайта повторно загружен не будет.')) return;
    const scope = beginClientTask_('admin:releaseUpdaterFinalize', {});
    releaseUpdaterSetBusy_(true);
    releaseUpdaterMessage_('releaseUpdaterInstallMessage', 'Проверяю состояние и восстанавливаю историю установки…', true);
    try {
        const response = await apiRequest({action:'finalizeVerifiedReleaseTransaction',releaseId:expected.releaseId,toVersion:expected.toVersion},scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'Релиз не подтверждён.');
        releaseUpdaterRecoveryPreview_ = null;
        const finalize = document.getElementById('finalizeVerifiedReleaseTransactionButton');
        if (finalize) finalize.style.display = 'none';
        const inspection = document.getElementById('releaseUpdaterInspection');
        if (inspection) inspection.textContent = result.message || 'Транзакция подтверждена.';
        releaseUpdaterMessage_('releaseUpdaterInstallMessage', result.message || 'История установки восстановлена.', true);
        await loadReleaseUpdaterStatus();
    } catch (error) {
        if (clientScopeCurrent_(scope)) releaseUpdaterMessage_('releaseUpdaterInstallMessage', error.message || 'Состояние не подтвердилось. Блокировка сохранена.', false);
        releaseUpdaterRecoveryPreview_ = null;
        const finalize = document.getElementById('finalizeVerifiedReleaseTransactionButton');
        if (finalize) finalize.style.display = 'none';
    } finally { releaseUpdaterSetBusy_(false); }
}

async function saveReleaseUpdaterConfig() {
    if (currentRole !== 'Админ' || releaseUpdaterBusy_) return;
    const owner = document.getElementById('releaseGithubOwner').value.trim();
    const repo = document.getElementById('releaseGithubRepo').value.trim();
    const branch = document.getElementById('releaseGithubBranch').value.trim() || 'main';
    const sitePrefix = document.getElementById('releaseGithubSitePrefix').value.trim();
    const tokenInput = document.getElementById('releaseGithubToken');
    const token = tokenInput.value.trim();
    if (!owner || !repo) {
        releaseUpdaterMessage_('releaseUpdaterConfigMessage', 'Укажи владельца и репозиторий. GitHub token можно оставить пустым, если он уже был сохранён ранее.', false);
        return;
    }
    const scope = beginClientTask_('admin:releaseUpdaterConfigure', {});
    releaseUpdaterSetBusy_(true);
    releaseUpdaterMessage_('releaseUpdaterConfigMessage', 'Проверяю права GitHub и сохраняю конфигурацию…', true);
    try {
        const response = await apiRequest({ action: 'configureReleaseUpdater', owner, repo, branch, sitePrefix, token }, scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'GitHub не подключён.');
        tokenInput.value = '';
        releaseUpdaterMessage_('releaseUpdaterConfigMessage', result.message || 'GitHub подключён.', true);
        await loadReleaseUpdaterStatus();
    } catch (error) {
        if (clientScopeCurrent_(scope)) releaseUpdaterMessage_('releaseUpdaterConfigMessage', error.message || 'Ошибка подключения GitHub.', false);
    } finally { releaseUpdaterSetBusy_(false); }
}
async function previewReleaseUpdateFile() {
    if (currentRole !== 'Админ' || releaseUpdaterBusy_) return;
    const input = document.getElementById('releaseUpdateZip');
    const file = input && input.files && input.files[0];
    if (!file) { releaseUpdaterMessage_('releaseUpdaterInstallMessage', 'Сначала выбери ZIP UPDATE.', false); return; }
    if (file.size > 4 * 1024 * 1024) { releaseUpdaterMessage_('releaseUpdaterInstallMessage', 'Размер ZIP не должен превышать 4 МБ.', false); return; }
    const scope = beginClientTask_('admin:releaseUpdaterPreview', {});
    releaseUpdaterSetBusy_(true);
    releaseUpdaterSelectedBase64_ = null;
    releaseUpdaterPreview_ = null;
    const previewRoot = document.getElementById('releaseUpdatePreview');
    if (previewRoot) previewRoot.innerHTML = '<div class="empty-state">Читаю архив и проверяю цифровую подпись…</div>';
    const installButton = document.getElementById('installReleaseUpdateButton');
    if (installButton) installButton.style.display = 'none';
    releaseUpdaterMessage_('releaseUpdaterInstallMessage', '', true);
    try {
        const base64 = await releaseUpdaterFileToBase64_(file);
        if (!clientScopeCurrent_(scope)) return;
        const response = await apiRequest({ action: 'previewReleaseUpdate', zipBase64: base64 }, scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success || !result.preview) throw new Error(result.message || 'Пакет не прошёл проверку.');
        releaseUpdaterSelectedBase64_ = base64;
        releaseUpdaterSelectedFileName_ = file.name;
        releaseUpdaterPreview_ = result.preview;
        const p = result.preview;
        if (previewRoot) previewRoot.innerHTML = '<div class="player-card"><div class="player-nick">' + escapeHtml(p.fromVersion) + ' → ' + escapeHtml(p.toVersion) + '</div><div style="font-size:10px;color:var(--success);margin:6px 0;">✓ Цифровая подпись и SHA-256 подтверждены</div><div style="font-size:10px;color:var(--text-dim);">Файлов: ' + p.files.length + ' · Apps Script: ' + p.gasFiles + ' · сайт: ' + p.siteFiles + ' · удалений: ' + p.deletions + '</div><div style="font-size:10px;margin-top:8px;white-space:pre-wrap;">' + escapeHtml(p.releaseNotes || 'Описание не указано.') + '</div><details style="margin-top:8px;"><summary style="cursor:pointer;font-size:10px;">Показать файлы обновления</summary><div style="font-size:9px;max-height:180px;overflow:auto;margin-top:6px;">' + p.files.map(item => escapeHtml(item.path)).join('<br>') + '</div></details><div style="font-size:10px;color:var(--warning);margin-top:8px;">Перед установкой будет создана резервная версия Apps Script и сохранён предыдущий commit GitHub.</div></div>';
        if (installButton) installButton.style.display = 'block';
    } catch (error) {
        if (!clientScopeCurrent_(scope)) return;
        releaseUpdaterSelectedBase64_ = null;
        releaseUpdaterPreview_ = null;
        if (previewRoot) previewRoot.innerHTML = '<div class="empty-state">' + escapeHtml(error.message || 'Проверка не пройдена.') + '</div>';
        releaseUpdaterMessage_('releaseUpdaterInstallMessage', error.message || 'Проверка не пройдена.', false);
    } finally { releaseUpdaterSetBusy_(false); }
}
// Backend is published before the GitHub commit. Refresh only after a no-cache
// request confirms that the public website now serves the same APP_VERSION.
function releaseUpdaterReloadWhenReadyV101_(toVersion,attempt) {
    if (typeof window === 'undefined' || !window.location || typeof fetch !== 'function') return;
    const retry=Number.isInteger(attempt)?attempt:0;
    const url=new URL('js/config.js?rf_published=' + encodeURIComponent(toVersion) + '&t=' + Date.now(),window.location.href);
    fetch(url.toString(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(source=>{
        if (source.includes("const APP_VERSION = '" + toVersion + "'")) {
            const page=new URL(window.location.href);
            page.searchParams.set('rf_updated',toVersion);
            window.location.replace(page.toString());
        } else if (retry<24) {
            window.setTimeout(()=>releaseUpdaterReloadWhenReadyV101_(toVersion,retry+1),5000);
        } else {
            releaseUpdaterMessage_('releaseUpdaterInstallMessage',
                'Сервер обновлён, но GitHub Pages ещё не подтвердил новую версию. Не отправляйте пакет повторно: проверьте состояние публикации GitHub.',false);
        }
    }).catch(()=>{
        if(retry<24)window.setTimeout(()=>releaseUpdaterReloadWhenReadyV101_(toVersion,retry+1),5000);
    });
}
async function installReleaseUpdate() {
    if (currentRole !== 'Админ' || releaseUpdaterBusy_ || !releaseUpdaterSelectedBase64_ || !releaseUpdaterPreview_) return;
    const p = releaseUpdaterPreview_;
    if (!confirm('Установить ' + p.toVersion + '?\n\nСервер и сайт будут обновлены. Перед установкой создаётся резервная версия. На время переключения сайт может быть недоступен несколько минут.')) return;
    const scope = beginClientTask_('admin:releaseUpdaterInstall', {});
    releaseUpdaterSetBusy_(true);
    releaseUpdaterMessage_('releaseUpdaterInstallMessage', 'Создаю backup и устанавливаю обновление. Не закрывай страницу…', true);
    const previewRoot = document.getElementById('releaseUpdatePreview');
    if (previewRoot) previewRoot.insertAdjacentHTML('beforeend', '<div class="empty-state" id="releaseUpdaterProgress">Установка backend → deployment → GitHub Pages…</div>');
    try {
        const response = await apiRequest({ action: 'installReleaseUpdate', zipBase64: releaseUpdaterSelectedBase64_, releaseId: p.releaseId }, scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'Установка не подтверждена.');
        releaseUpdaterSelectedBase64_ = null;
        releaseUpdaterPreview_ = null;
        releaseUpdaterMessage_('releaseUpdaterInstallMessage', result.message + ' Проверяю появление новой версии сайта. Повторно нажимать установку не нужно.', true);
        const progress = document.getElementById('releaseUpdaterProgress');
        if (progress) progress.textContent = '✓ Сервер обновлён. Commit сайта: ' + (result.siteCommit || 'не требовался') + '. Ожидается публикация Pages.';
        if (response) releaseUpdaterReloadWhenReadyV101_(p.toVersion,0);
    } catch (error) {
        if (!clientScopeCurrent_(scope)) return;
        // Uncertain remote writes must never be resubmitted by an old preview.
        releaseUpdaterSelectedBase64_ = null;
        releaseUpdaterPreview_ = null;
        const installButton = document.getElementById('installReleaseUpdateButton');
        if (installButton) installButton.style.display = 'none';
        releaseUpdaterMessage_('releaseUpdaterInstallMessage', (error.message || 'Установка не подтверждена.') + ' Проверь статус и сверку транзакции перед новым запросом.', false);
        await loadReleaseUpdaterStatus();
    } finally { releaseUpdaterSetBusy_(false); }
}
async function rollbackLastReleaseUpdate() {
    if (currentRole !== 'Админ' || releaseUpdaterBusy_) return;
    if (!confirm('Откатить последнее обновление? Будет восстановлена предыдущая версия backend и GitHub Pages.')) return;
    const scope = beginClientTask_('admin:releaseUpdaterRollback', {});
    releaseUpdaterSetBusy_(true);
    releaseUpdaterMessage_('releaseUpdaterInstallMessage', 'Выполняю откат…', true);
    try {
        const response = await apiRequest({ action: 'rollbackLastReleaseUpdate' }, scope);
        const result = await response.json();
        if (!clientScopeCurrent_(scope)) return;
        if (!result.success) throw new Error(result.message || 'Откат не подтверждён.');
        releaseUpdaterMessage_('releaseUpdaterInstallMessage', result.message || 'Откат завершён.', true);
        window.setTimeout(() => window.location.reload(), 30000);
    } catch (error) {
        if (clientScopeCurrent_(scope)) releaseUpdaterMessage_('releaseUpdaterInstallMessage', error.message || 'Откат не завершён.', false);
    } finally { releaseUpdaterSetBusy_(false); }
}
