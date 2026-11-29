// ============================================================
// 🌐 API-СЛОЙ: все запросы идут отсюда
// ============================================================

// Токен кладём в sessionStorage по умолчанию; при «Запомнить меня» — в localStorage.
// Пароль после входа нигде не хранится — только токен сессии.

function getToken() {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
}

function saveToken(token, remember) {
    if (remember) {
        localStorage.setItem(TOKEN_KEY, token);
        sessionStorage.removeItem(TOKEN_KEY);
    } else {
        sessionStorage.setItem(TOKEN_KEY, token);
        localStorage.removeItem(TOKEN_KEY);
    }
}

function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
}

// Единая точка запросов к бэкенду
async function api(payload) {
    payload = payload || {};
    payload.token = getToken(); // сервер сам определяет, кто звонит
    let res;
    try {
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify(payload),
            redirect: 'follow'
        });
        res = await r.json();
    } catch (e) {
        console.error('API error:', e);
        return { success: false, message: 'Нет связи с сервером' };
    }
    // Сессия истекла или отозвана — аккуратно возвращаем на экран входа
    if (res.success === false && /Требуется вход|Недостаточно прав/.test(res.message) && payload.action !== 'login') {
        if (!getToken()) { /* не вошли — просто отдаём ошибку вызывающему */ }
        else if (res.message === 'Требуется вход в систему') {
            clearToken();
            currentUser = null;
            currentRole = null;
            showAuthScreen();
            showToast('Сессия истекла, войдите заново', 'system');
        }
    }
    return res;
}

// Параллельные независимые запросы — экономит квоты Apps Script
async function apiAll(requests) {
    const promises = requests.map(function(r) { return api(r); });
    const results = await Promise.all(promises);
    const out = {};
    for (let i = 0; i < results.length; i++) out[requests[i]._key || ('r' + i)] = results[i];
    return out;
}
