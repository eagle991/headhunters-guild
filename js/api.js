// ============================================================
// 🔒 БЕЗОПАСНЫЙ API-WRAPPER (ЭТАП 4)
// ============================================================
// Этот файл заменяет все прямые вызовы fetch в проекте.
// Главные фишки:
//   1. НИКОГДА не отправляет role/roleKey на сервер
//   2. Автоматически подставляет nickname из currentUser
//   3. Централизованная обработка ошибок
//   4. Защита от двойных кликов (debounce)
//   5. Красивые уведомления вместо alert()
// ============================================================

const API = {
    // Счётчик активных запросов (для индикатора загрузки)
    _activeRequests: 0,
    
    // Кэш последних запросов (для debounce)
    _lastCallTime: {},
    _debounceMs: 500,
    
    /**
     * Универсальный вызов API.
     * 
     * @param {string} action - Имя действия (например, 'banUser', 'placeBid')
     * @param {object} payload - Дополнительные данные (без nickname и role!)
     * @param {object} options - Опции:
     *   - debounce: true/false (защита от двойных кликов)
     *   - silent: true/false (не показывать ошибки)
     *   - loading: true/false (показывать индикатор)
     * @returns {Promise<object>} - Ответ сервера
     * 
     * @example
     * const res = await API.call('banUser', { targetNick: 'EAGLE991' }, { debounce: true });
     * if (res.success) { ... }
     */
    async call(action, payload = {}, options = {}) {
        const opts = Object.assign({ debounce: false, silent: false, loading: false }, options);
        
        // 1. Защита от двойных кликов
        if (opts.debounce) {
            const now = Date.now();
            const lastTime = this._lastCallTime[action] || 0;
            if (now - lastTime < this._debounceMs) {
                console.warn('[API] Debounce: ' + action);
                return { success: false, message: 'Подождите...' };
            }
            this._lastCallTime[action] = now;
        }
        
        // 2. Индикатор загрузки
        if (opts.loading) {
            this._activeRequests++;
            this._showLoading(true);
        }
        
        // 3. Формируем БЕЗОПАСНЫЙ payload
        // ⚠️ ВАЖНО: НИКОГДА не отправляем role или roleKey!
        // Сервер сам определяет роль по nickname через getUserRole()
        const safePayload = Object.assign({}, payload);
        
        // Автоматически добавляем nickname, если он не указан
        if (!safePayload.nickname && currentUser) {
            safePayload.nickname = currentUser;
        }
        
        // Принудительно удаляем role/roleKey, если кто-то случайно их добавил
        delete safePayload.role;
        delete safePayload.roleKey;
        
        // Добавляем action
        safePayload.action = action;
        
        // 4. Отправляем запрос
        try {
            const response = await fetch(SCRIPT_URL, {
                method: 'POST',
                body: JSON.stringify(safePayload),
                redirect: 'follow'
            });
            
            const result = await response.json();
            
            // 5. Если сервер вернул обновлённую роль — обновляем локально
            if (result.role && result.role !== currentRole) {
                currentRole = result.role;
                // Обновляем сессию в localStorage
                if (currentUser) {
                    localStorage.setItem('rf_session', JSON.stringify({
                        user: currentUser,
                        role: currentRole,
                        timestamp: Date.now()
                    }));
                }
                // Обновляем UI (если есть функция)
                if (typeof updateHeaderUI === 'function') {
                    updateHeaderUI();
                }
            }
            
            // 6. Обработка ошибок
            if (!result.success && !opts.silent) {
                console.error('[API Error: ' + action + ']', result.message);
                this._showError(result.message || 'Ошибка сервера');
            }
            
            return result;
            
        } catch (error) {
            console.error('[API Network Error: ' + action + ']', error);
            if (!opts.silent) {
                this._showError('⚠️ Нет соединения с сервером');
            }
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
     * Показывает красивое уведомление об ошибке.
     * Заменяет alert() на тост.
     */
    _showError(message) {
        // Если есть система тостов — используем её
        if (typeof showToast === 'function') {
            showToast({ type: 'error', message: '❌ ' + message });
        } else {
            // Fallback: используем alert (но это нежелательно)
            // В будущем можно заменить на свою модалку
            console.warn('[API] Alert fallback:', message);
            alert('❌ ' + message);
        }
    },
    
    /**
     * Показывает/скрывает индикатор загрузки.
     */
    _showLoading(show) {
        // Если есть глобальный спиннер — используем его
        const loader = document.getElementById('globalLoader');
        if (loader) {
            loader.style.display = show ? 'block' : 'none';
        }
    }
};

// ============================================================
// 🎯 УДОБНЫЕ ШОРТКАТЫ ДЛЯ ЧАСТЫХ ДЕЙСТВИЙ
// ============================================================

/**
 * Безопасное действие с подтверждением.
 * Сначала показывает модалку подтверждения, потом выполняет действие.
 * 
 * @example
 * await API.confirm('banUser', { targetNick: 'EAGLE991' }, 'Забанить EAGLE991?');
 */
API.confirm = async function(action, payload, confirmMessage) {
    if (!confirm(confirmMessage)) {
        return { success: false, message: 'Отменено' };
    }
    return await this.call(action, payload, { debounce: true });
};

/**
 * Загрузка данных без обработки ошибок (для фоновых запросов).
 */
API.silent = async function(action, payload = {}) {
    return await this.call(action, payload, { silent: true });
};

/**
 * Загрузка данных с индикатором.
 */
API.withLoading = async function(action, payload = {}) {
    return await this.call(action, payload, { loading: true });
};

// ============================================================
// 🎉 ГОТОВО
// ============================================================
console.log('%c✅ API wrapper загружен (ЭТАП 4)', 'color: #10b981; font-size: 12px;');
