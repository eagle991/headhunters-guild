// ============================================================
// 🔒 БЕЗОПАСНЫЙ API-WRAPPER (ЭТАП 4)
// ============================================================
// 1. НИКОГДА не отправляет role на сервер (сервер сам проверяет роль)
// 2. roleKey разрешён ТОЛЬКО для регистрации
// 3. Всегда подставляет requestedBy = currentUser (автор запроса)
// 4. Перехватывает ВСЕ fetch к SCRIPT_URL — защищает даже старый код
// 5. Debounce от двойных кликов + централизованные ошибки
// ============================================================

const API = {
    _activeRequests: 0,
    _lastCallTime: {},
    _debounceMs: 600,

    // Действия, где roleKey разрешён (первичная регистрация админа/мода)
    _roleKeyAllowed: ['register'],

    /**
     * Универсальный вызов API.
     * @param {string} action  — имя действия ('banUser', 'placeBid', ...)
     * @param {object} payload — данные БЕЗ role/roleKey
     * @param {object} options — { debounce, silent, loading }
     */
    async call(action, payload, options) {
        payload = payload || {};
        const opts = Object.assign({ debounce: false, silent: false, loading: false }, options || {});

        // 1. Защита от двойных кликов
        if (opts.debounce) {
            const key = action + ':' + JSON.stringify(payload);
            const now = Date.now();
            if (now - (this._lastCallTime[key] || 0) < this._debounceMs) {
                console.warn('[API] Debounce:', action);
                return { success: false, message: 'Подождите...', debounced: true };
            }
            this._lastCallTime[key] = now;
        }

        // 2. Индикатор загрузки
        if (opts.loading) {
            this._activeRequests++;
            this._showLoading(true);
        }

        // 3. Безопасный payload
        const safePayload = this.sanitize(action, payload);

        // 4. Запрос
        try {
            const response = await fetch(SCRIPT_URL, {
                method: 'POST',
                body: JSON.stringify(safePayload),
                redirect: 'follow'
            });
            const result = await response.json();

            // 5. Сервер вернул актуальную роль — обновляем
            if (result && result.role && typeof currentRole !== 'undefined' && result.role !== currentRole) {
                currentRole = result.role;
                if (typeof currentUser !== 'undefined' && currentUser) {
                    localStorage.setItem('rf_session', JSON.stringify({
                        user: currentUser, role: currentRole, timestamp: Date.now()
                    }));
                }
            }

            // 6. Ошибки
            if (result && !result.success && !opts.silent && !result.debounced) {
                console.error('[API Error: ' + action + ']', result.message);
                this.error(result.message || 'Ошибка сервера');
            }
            return result;

        } catch (error) {
            console.error('[API Network Error: ' + action + ']', error);
            if (!opts.silent) this.error('⚠️ Нет соединения с сервером');
            return { success: false, message: 'Ошибка сети' };
        } finally {
            if (opts.loading) {
                this._activeRequests--;
                if (this._activeRequests <= 0) {
                    this._activeRequests = 0;
                    this._showLoading(false);
                }
            }
        }
    },

    /**
     * Чистит payload: убирает role/roleKey, добавляет requestedBy и nickname.
     */
    sanitize(action, payload) {
        const safe = Object.assign({}, payload);
        safe.action = action;

        // Роль НИКОГДА не уходит на сервер
        delete safe.role;

        // roleKey — только для регистрации
        if (this._roleKeyAllowed.indexOf(action) === -1) {
            delete safe.roleKey;
        }

        const user = (typeof currentUser !== 'undefined') ? currentUser : null;

        // Автор запроса (сервер проверяет права по нему)
        if (user && !safe.requestedBy) safe.requestedBy = user;

        // nickname подставляем только если его нет (может быть целью!)
        if (user && !safe.nickname) safe.nickname = user;

        // Убираем undefined, чтобы не мусорить
        Object.keys(safe).forEach(function(k) {
            if (safe[k] === undefined) delete safe[k];
        });

        return safe;
    },

    /** Вызов с подтверждением + debounce */
    async confirm(action, payload, confirmMessage) {
        if (!confirm(confirmMessage)) return { success: false, message: 'Отменено', cancelled: true };
        return await this.call(action, payload, { debounce: true });
    },

    /** Тихий вызов (фоновые загрузки, без тостов) */
    async silent(action, payload) {
        return await this.call(action, payload, { silent: true });
    },

    /** Вызов с индикатором загрузки */
    async withLoading(action, payload) {
        return await this.call(action, payload, { loading: true });
    },

    /** Показ ошибки: использует существующую систему тостов, иначе alert */
    error(message) {
        try {
            if (typeof showToast === 'function') {
                showToast({ type: 'error', message: '❌ ' + message });
                return;
            }
        } catch (e) {}
        alert('❌ ' + message);
    },

    /** Показ успеха */
    success(message) {
        try {
            if (typeof showToast === 'function') {
                showToast({ type: 'purchase', message: '✅ ' + message });
                return;
            }
        } catch (e) {}
        alert('✅ ' + message);
    },

    _showLoading(show) {
        const loader = document.getElementById('globalLoader');
        if (loader) loader.style.display = show ? 'block' : 'none';
    }
};

// ============================================================
// 🛡️ ГЛОБАЛЬНЫЙ ПЕРЕХВАТЧИК FETCH
// ============================================================
// Защищает ВСЕ запросы к SCRIPT_URL, включая старый код в модулях,
// которые ещё не переписаны на API.call.
// thanks: role больше никогда не покинет браузер.
// ============================================================
(function installFetchGuard() {
    if (typeof window === 'undefined' || !window.fetch) return;
    if (window.__apiFetchGuardInstalled) return;
    window.__apiFetchGuardInstalled = true;

    const originalFetch = window.fetch.bind(window);

    window.fetch = function(input, init) {
        try {
            const url = (typeof input === 'string') ? input : (input && input.url) || '';
            const isOurApi = url.indexOf('script.google.com/macros') !== -1;

            if (isOurApi && init && typeof init.body === 'string') {
                const data = JSON.parse(init.body);
                if (data && data.action) {
                    const cleaned = API.sanitize(data.action, data);
                    init = Object.assign({}, init, { body: JSON.stringify(cleaned) });
                }
            }
        } catch (e) {
            // Если тело не JSON — пропускаем как есть
        }
        return originalFetch(input, init);
    };

    console.log('%c🛡️ Fetch Guard активен: role/roleKey не уходят на сервер', 'color: #10b981; font-size: 11px;');
})();

console.log('%c✅ API wrapper загружен (ЭТАП 4)', 'color: #10b981; font-size: 12px;');
