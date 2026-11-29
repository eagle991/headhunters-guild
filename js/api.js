// ============================================================
// 🌐 API (v18): единая точка запросов к Apps Script
// ============================================================

const TOKEN_KEY = 'rf_token';

function getToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
}

// remember=true — хранить в localStorage (переживает закрытие браузера),
// иначе — в sessionStorage (только вкладка)
function saveToken(token, remember) {
    try {
        if (remember) {
            localStorage.setItem(TOKEN_KEY, token);
            sessionStorage.removeItem(TOKEN_KEY);
        } else {
            sessionStorage.setItem(TOKEN_KEY, token);
            localStorage.removeItem(TOKEN_KEY);
        }
    } catch (e) { /* приватный режим — сессия только на текущую вкладку */ }
}

function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
}

// Все запросы идут POST'ом на SCRIPT_URL, токен подмешивается в тело.
// Возвращает всегда объект { success, message, ... } — исключения перехватываются,
// чтобы ни один обработчик не остался без ответа.
async function api(payload) {
    if (!SCRIPT_URL || SCRIPT_URL.indexOf('ВАШ_') !== -1) {
        return { success: false, message: 'Не настроен SCRIPT_URL в config.js' };
    }
    try {
        const body = Object.assign({}, payload, { token: getToken() || '' });
        const resp = await fetch(SCRIPT_URL, {
            method: 'POST',
            // text/plain — чтобы Apps Script не требовал предварительный CORS-запрос
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(body),
            redirect: 'follow'
        });
        const text = await resp.text();
        let data;
        try { data = JSON.parse(text); }
        catch (e) {
            return { success: false, message: 'Сервер вернул не JSON. Проверьте развёртывание Apps Script.' };
        }
        return data;
    } catch (e) {
        return { success: false, message: 'Нет связи с сервером: ' + e.message };
    }
}

// Параллельные запросы: [{ action: '...', ...зависимые поля, _key: 'имя' }, ...]
// Возвращает { имя: результат, ... }
async function apiAll(requests) {
    const results = {};
    await Promise.all(requests.map(async function(r) {
        const key = r._key;
        const p = Object.assign({}, r);
        delete p._key;
        results[key] = await api(p);
    }));
    return results;
}
