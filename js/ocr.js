// ============================================================
// 📸 OCR СКРИНШОТОВ ПЕРСОНАЖА — GLM-4.6V-Flash
// ============================================================

async function loadCharacterScreenshots() {
    if (!currentUser) return;
    try {
        const r = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'getCharacterScreenshots', nickname: currentUser }), redirect: 'follow' });
        const res = await r.json();
        if (res.success && res.screenshots && res.screenshots.length > 0) {
            for (let i = 0; i < res.screenshots.length; i++) {
                const s = res.screenshots[i];
                const type = s.screenshotType === 'stats1' ? 1 : 2;
                characterScreenshots[type] = s.imageData;
                const block = document.getElementById('screenshotBlock' + type);
                const preview = document.getElementById('screenshotPreview' + type);
                if (block && preview) {
                    preview.innerHTML = '<img src="' + s.imageData + '" onclick="event.stopPropagation(); openScreenshotZoom(\'' + escapeForOnclick(s.imageData) + '\')" style="max-width:100%;max-height:140px;cursor:zoom-in;border-radius:4px;"><button class="remove-screenshot" onclick="event.stopPropagation(); removeCharacterScreenshot(' + type + ')">✕</button>';
                    block.classList.add('has-image');
                }
                if (s.parsedData && Object.keys(s.parsedData).length > 0) {
                    for (const key in s.parsedData) parsedCharacterStats[key] = s.parsedData[key];
                }
            }
            if (Object.keys(parsedCharacterStats).length > 0) showParsedStats();
        }
    } catch (e) { console.error('Ошибка:', e); }
}

async function handleCharacterScreenshot(event, type) {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Выберите изображение'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('Файл > 5 МБ'); return; }
    const block = document.getElementById('screenshotBlock' + type);
    const preview = document.getElementById('screenshotPreview' + type);
    const msg = document.getElementById('charScreenshotMessage');
    const reader = new FileReader();
    reader.onload = async function(e) {
        const base64 = e.target.result;
        characterScreenshots[type] = base64;
        if (preview) preview.innerHTML = '<img src="' + base64 + '" onclick="event.stopPropagation(); openScreenshotZoom(\'' + escapeForOnclick(base64) + '\')" style="max-width:100%;max-height:140px;cursor:zoom-in;border-radius:4px;"><button class="remove-screenshot" onclick="event.stopPropagation(); removeCharacterScreenshot(' + type + ')">✕</button>';
        if (block) block.classList.add('has-image');
        if (msg) { msg.innerText = '🔍 Распознавание GLM...'; msg.className = 'message'; msg.style.display = 'block'; }
        try {
            const result = await recognizeCharacterStatsGlm(base64, type);
            if (result.success && Object.keys(result.stats).length > 0) {
                for (const key in result.stats) parsedCharacterStats[key] = result.stats[key];
                showParsedStats();
                if (msg) {
                    msg.className = 'message success';
                    const labels = { attack: 'Атака', defense: 'Защита', accuracy: 'Меткость', evasion: 'Уклонение', bm: 'БМ', level: 'Уровень' };
                    const recognized = [];
                    for (const key in result.stats) recognized.push((labels[key] || key) + ': ' + result.stats[key]);
                    msg.innerText = '✅ Распознано: ' + recognized.join(', ');
                }
            } else {
                if (msg) { msg.className = 'message error'; msg.innerText = '❌ Не удалось распознать'; }
            }
        } catch (err) {
            if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка: ' + err.message; }
        }
        if (msg) setTimeout(function() { msg.style.display = 'none'; }, 6000);
    };
    reader.readAsDataURL(file);
}

// ============================================================
// GLM-4.6V-Flash распознавание статов
// ============================================================

async function recognizeCharacterStatsGlm(base64, type) {
    const progress = document.getElementById('charScreenshotOcrProgress');
    const progressText = document.getElementById('charOcrProgressText');
    const progressBar = document.getElementById('charOcrProgressBar');
    if (progress) progress.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '10%';
    if (progressText) progressText.innerText = 'Отправка в GLM...';

    try {
        const prompt = type === 1
            ? `Ты анализируешь скриншот персонажа из RF Online. Извлеки числовые значения статов. Верни ТОЛЬКО JSON без markdown:
{
  "attack": число или null,
  "defense": число или null,
  "accuracy": число или null,
  "evasion": число или null
}
Ищи значения рядом с словами: Атака/Attack, Защита/Defense, Меткость/Accuracy, Уклонение/Evasion. Игнорируй скорости.`
            : `Ты анализируешь скриншот персонажа из RF Online. Извлеки Боевую Мощь (БМ/BM/Power) и Уровень. Верни ТОЛЬКО JSON без markdown:
{
  "bm": число или null,
  "level": число или null
}
БМ обычно большое число (>10000). Уровень — маленькое число 1-200.`;

        const result = await callGlmVision(base64, prompt);
        if (progressBar) progressBar.style.width = '100%';
        if (progressText) progressText.innerText = 'Готово';
        if (progress) setTimeout(() => progress.classList.add('hidden'), 800);

        if (result.success && result.data) {
            const stats = {};
            if (type === 1) {
                if (result.data.attack) stats.attack = Number(result.data.attack);
                if (result.data.defense) stats.defense = Number(result.data.defense);
                if (result.data.accuracy) stats.accuracy = Number(result.data.accuracy);
                if (result.data.evasion) stats.evasion = Number(result.data.evasion);
            } else {
                if (result.data.bm) stats.bm = Number(result.data.bm);
                if (result.data.level) stats.level = Number(result.data.level);
            }
            return { success: Object.keys(stats).length > 0, stats: stats };
        }
        return { success: false, message: 'Пустой ответ' };
    } catch (e) {
        if (progress) progress.classList.add('hidden');
        return { success: false, message: e.message };
    }
}

// ============================================================
// GLM Vision API с ретраями
// ============================================================

async function callGlmVision(base64, prompt, maxRetries = 3) {
    const imageUrl = base64.startsWith('data:') ? base64 : 'data:image/jpeg;base64,' + base64;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const response = await fetch(GLM_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + GLM_API_KEY
                },
                body: JSON.stringify({
                    model: GLM_MODEL,
                    messages: [{
                        role: 'user',
                        content: [
                            { type: 'image_url', image_url: { url: imageUrl } },
                            { type: 'text', text: prompt }
                        ]
                    }],
                    temperature: 0.1,
                    max_tokens: 512,
                    response_format: { type: 'json_object' }
                })
            });

            if (!response.ok) {
                const errText = await response.text().catch(() => '');
                const errMsg = 'HTTP ' + response.status + (errText ? ': ' + errText.slice(0, 150) : '');
                console.error('[GLM] Attempt ' + attempt + ' failed:', errMsg);
                if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
                    const delay = 1500 * Math.pow(2, attempt - 1) + Math.random() * 500;
                    console.log('[GLM] Retry in ' + Math.round(delay) + 'ms');
                    await sleep(delay);
                    continue;
                }
                throw new Error(errMsg);
            }

            const data = await response.json();
            const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
            if (!content) {
                console.error('[GLM] Empty content in response:', data);
                throw new Error('Пустой ответ от GLM');
            }

            const parsed = parseGlmJson(content);
            if (Object.keys(parsed).length === 0) {
                console.warn('[GLM] Parsed empty object from:', content.slice(0, 200));
            }
            return { success: true, data: parsed };
        } catch (e) {
            console.error('[GLM] Attempt ' + attempt + ' error:', e.message);
            if (attempt === maxRetries) return { success: false, error: e.message };
            await sleep(1500 * attempt);
        }
    }
    return { success: false, error: 'Все попытки исчерпаны' };
}

function parseGlmJson(text) {
    if (!text) return {};
    let clean = String(text).trim();
    // Убираем markdown
    clean = clean.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
    // Ищем JSON-объект
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) clean = match[0];
    try {
        const parsed = JSON.parse(clean);
        return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
        console.warn('[GLM] JSON parse failed. Raw:', clean.slice(0, 300));
        return {};
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================================
// Распознавание ников через GLM (для DKP и гильдии)
// ============================================================

async function runOcrOnScreenshots() {
    try {
        const ds = uploadedScreenshots.filter(function(s) { return s.status === 'done' && s.base64; });
        if (ds.length === 0) return;
        const pb = document.getElementById('ocrProgressBlock');
        const pt = document.getElementById('ocrProgressText');
        const pbr = document.getElementById('ocrProgressBar');
        const nb = document.getElementById('recognizedNicksBlock');
        const mi = document.getElementById('ocrMatchInfo');
        if (!pb || !pt || !pbr || !nb) return;
        pb.classList.remove('hidden');
        pbr.style.width = '0%';
        recognizedNicks = [];
        matchedNicksMap = {};

        if (pt) pt.innerText = 'GLM распознавание ников...';
        if (pbr) pbr.style.width = '10%';

        const allNicks = [];
        for (let i = 0; i < ds.length; i++) {
            if (pt) pt.innerText = 'Скрин ' + (i + 1) + '/' + ds.length;
            if (pbr) pbr.style.width = (10 + ((i + 1) / ds.length) * 70) + '%';
            try {
                const prompt = `Ты анализируешь скриншот из игры RF Online (рейд/группа). Извлеки все ники игроков. Верни ТОЛЬКО JSON:
{"nicks": ["ник1", "ник2", ...]}
Ники обычно 2-16 символов, латиница/кириллица. Игнорируй UI-текст (Headhunters, Рейдовая группа и т.п.).`;
                const result = await callGlmVision(ds[i].base64, prompt);
                if (result.success && result.data && Array.isArray(result.data.nicks)) {
                    result.data.nicks.forEach(n => { if (n && n.length >= 2 && n.length <= 16) allNicks.push(n); });
                }
            } catch (e) { console.error(e); }
        }

        const unique = [...new Set(allNicks.map(n => n.trim()).filter(Boolean))];
        if (pt) pt.innerText = 'Сверка с базой (' + unique.length + ')...';
        if (pbr) pbr.style.width = '90%';

        try {
            const vr = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'getAllPlayersForValidation' }), redirect: 'follow' });
            const vres = await vr.json();
            if (vres.success) allRegisteredNicks = vres.nicks.map(function(n) { return String(n); });
        } catch (e) {}

        const cn = [];
        const ms = { exact: 0, similar: 0, unknown: 0 };
        for (let i = 0; i < unique.length; i++) {
            const n = unique[i];
            const mr = findBestMatch(n, allRegisteredNicks);
            if (mr.type === 'exact') { cn.push(mr.nickname); ms.exact++; }
            else if (mr.type === 'similar') { cn.push(mr.nickname); matchedNicksMap[n] = mr.nickname; ms.similar++; }
            else { cn.push(n); ms.unknown++; }
        }
        recognizedNicks = [...new Set(cn)];
        if (pbr) pbr.style.width = '100%';
        if (mi) mi.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;font-family:var(--font-display);"><span style="color:var(--success);">✓ Точных: <b>' + ms.exact + '</b></span><span style="color:var(--warning);">≈ Исправлено: <b>' + ms.similar + '</b></span><span style="color:var(--text-dim);">? Не распознано: <b>' + ms.unknown + '</b></span></div>';
        if (pt) pt.innerText = '✅ Готово: ' + recognizedNicks.length + ' ников';
        renderRecognizedNicks();
        renderUnrecognizedNicks();
        nb.classList.remove('hidden');
    } catch (e) { console.error('OCR:', e); }
}

// ============================================================
// Вспомогательные функции (остаются)
// ============================================================

function findBestMatch(rn, ns) {
    if (!ns || ns.length === 0) return { type: 'unknown', nickname: rn };
    const rl = rn.toLowerCase().trim();
    for (let i = 0; i < ns.length; i++) {
        if (ns[i].toLowerCase() === rl) return { type: 'exact', nickname: ns[i] };
    }
    let bm = null, bd = Infinity, bs = 0;
    for (let i = 0; i < ns.length; i++) {
        const nl = ns[i].toLowerCase();
        const d = levenshteinDistance(rl, nl);
        const ml = Math.max(rl.length, nl.length);
        const s = 1 - d / ml;
        if (s >= 0.7 && d < bd) { bd = d; bm = ns[i]; bs = s; }
    }
    if (bm) return { type: 'similar', nickname: bm, original: rn, similarity: Math.round(bs * 100) };
    return { type: 'unknown', nickname: rn };
}

function levenshteinDistance(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const m = [];
    for (let i = 0; i <= b.length; i++) m[i] = [i];
    for (let j = 0; j <= a.length; j++) m[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) m[i][j] = m[i - 1][j - 1];
            else m[i][j] = Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
        }
    }
    return m[b.length][a.length];
}

function renderRecognizedNicks() {
    const l = document.getElementById('recognizedNicksList');
    if (!l) return;
    let html = '';
    for (let i = 0; i < recognizedNicks.length; i++) {
        const n = recognizedNicks[i];
        const sn = escapeHtml(n);
        let mb = '';
        let isExact = false;
        let correctedFrom = null;
        let similarity = 0;
        for (let j = 0; j < allRegisteredNicks.length; j++) {
            if (allRegisteredNicks[j].toLowerCase() === n.toLowerCase()) { isExact = true; break; }
        }
        for (const o in matchedNicksMap) {
            const c = matchedNicksMap[o];
            if (c === n && o !== n) { correctedFrom = o; const s = findBestMatch(o, allRegisteredNicks).similarity || 0; similarity = s; break; }
        }
        if (correctedFrom) {
            let bc = 'low';
            if (similarity >= 90) bc = 'high';
            else if (similarity >= 75) bc = 'medium';
            mb = '<span class="match-badge ' + bc + '" title="Распознано как: ' + escapeHtml(correctedFrom) + '">≈ ' + similarity + '%</span><span class="original-nick" title="' + escapeHtml(correctedFrom) + '">' + escapeHtml(correctedFrom) + '</span>';
        }
        let borderColor, bgColor, statusIcon;
        if (isExact) { borderColor = 'var(--success)'; bgColor = 'var(--success-soft)'; statusIcon = '<span style="color:var(--success);font-size:10px;margin-left:4px;font-weight:700;" title="Точно совпадает">✓</span>'; }
        else if (correctedFrom) { borderColor = 'var(--warning)'; bgColor = 'var(--warning-soft)'; statusIcon = '<span style="color:var(--warning);font-size:10px;margin-left:4px;font-weight:700;" title="Исправлено">≈</span>'; }
        else { borderColor = 'var(--border)'; bgColor = 'var(--bg-soft)'; statusIcon = '<span style="color:var(--text-dim);font-size:10px;margin-left:4px;font-weight:700;" title="Не найдено">?</span>'; }
        html += '<div class="nick-item" style="border-color:' + borderColor + ';background:' + bgColor + ';padding:4px 8px;">';
        html += '<input type="text" value="' + sn + '" onchange="updateNick(' + i + ', this.value)" style="background:transparent;border:none;flex:1;">';
        html += statusIcon + mb;
        html += '<button class="remove-nick-btn" onclick="removeNick(' + i + ')">✕</button>';
        html += '</div>';
    }
    l.innerHTML = html;
}

function renderUnrecognizedNicks() {
    const l = document.getElementById('unrecognizedNicksList');
    const b = document.getElementById('unrecognizedNicksBlock');
    if (!l || !b) return;
    const rs = new Set(recognizedNicks.map(function(n) { return n.toLowerCase().trim(); }));
    const un = allRegisteredNicks.filter(function(n) { return !rs.has(n.toLowerCase().trim()); });
    if (un.length === 0) { b.style.display = 'none'; return; }
    b.style.display = 'block';
    let html = '<div style="font-size:9px;color:var(--text-dim);margin-bottom:4px;">📋 Ещё есть в базе, но не распознаны:</div>';
    for (let i = 0; i < un.length; i++) {
        html += '<button type="button" class="unrecognized-nick-btn" onclick="addNickFromList(this, \'' + escapeForOnclick(un[i]) + '\')">' + escapeHtml(un[i]) + '</button>';
    }
    l.innerHTML = html;
}

function addNickFromList(btn, n) {
    if (recognizedNicks.some(function(x) { return x.toLowerCase() === n.toLowerCase(); })) {
        btn.classList.add('added');
        btn.innerText = '✓ ' + n;
        return;
    }
    recognizedNicks.push(n);
    renderRecognizedNicks();
    renderUnrecognizedNicks();
    setTimeout(function() {
        const l = document.getElementById('recognizedNicksList');
        if (l && l.lastElementChild) l.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
}

function updateNick(i, v) { recognizedNicks[i] = v.trim(); renderUnrecognizedNicks(); }
function removeNick(i) { recognizedNicks.splice(i, 1); renderRecognizedNicks(); renderUnrecognizedNicks(); }
function addEmptyNickField() { recognizedNicks.push(''); renderRecognizedNicks(); renderUnrecognizedNicks(); setTimeout(function() { const is = document.querySelectorAll('#recognizedNicksList input'); if (is.length > 0) is[is.length - 1].focus(); }, 100); }

// ============================================================
// Discord уведомления
// ============================================================

async function sendDiscordNotification(title, description, color = 0x2563eb, imageUrl = null) {
    if (!DISCORD_WEBHOOK_URL) {
        console.warn('[Discord] Webhook URL not configured');
        return;
    }
    try {
        const embed = {
            title: title,
            description: description,
            color: color,
            timestamp: new Date().toISOString()
        };
        if (imageUrl) embed.image = { url: imageUrl };
        const response = await fetch(DISCORD_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ embeds: [embed] })
        });
        if (!response.ok) {
            const err = await response.text().catch(() => '');
            console.error('[Discord] Webhook failed:', response.status, err.slice(0, 150));
        } else {
            console.log('[Discord] Notification sent:', title);
        }
    } catch (e) {
        console.error('[Discord] Webhook error:', e.message);
    }
}

// Остальные функции загрузки скриншотов (без изменений логики)
async function addScreenshots(files) {
    const ta = Array.from(files).slice(0, 5 - uploadedScreenshots.length);
    for (let i = 0; i < ta.length; i++) {
        (function(f) {
            const so = { id: 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), file: f, base64: null, screenshotId: null, status: 'uploading' };
            uploadedScreenshots.push(so);
            renderScreenshotsPreview();
            const rd = new FileReader();
            rd.onload = async function(e) {
                try {
                    const c = await compressImage(e.target.result, 1200, 0.8);
                    so.base64 = c;
                    const r = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'saveScreenshot', imageData: c, filename: f.name }), redirect: 'follow' });
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    const res = await r.json();
                    if (res.success) { so.screenshotId = res.screenshotId; so.status = 'done'; }
                    else { so.status = 'error'; so.error = res.message; }
                } catch (e) { so.status = 'error'; so.error = e.message; }
                renderScreenshotsPreview();
                if (uploadedScreenshots.every(function(s) { return s.status !== 'uploading'; })) runOcrOnScreenshots();
            };
            rd.onerror = function() { so.status = 'error'; so.error = 'Ошибка чтения'; renderScreenshotsPreview(); };
            rd.readAsDataURL(f);
        })(ta[i]);
    }
}

function renderScreenshotsPreview() {
    const el = document.getElementById('screenshotsPreview');
    if (!el) return;
    let html = '';
    for (let i = 0; i < uploadedScreenshots.length; i++) {
        const s = uploadedScreenshots[i];
        const si = s.file ? ' <span style="font-size:8px;color:var(--text-dim);">(' + (s.file.size / 1024).toFixed(0) + ' КБ)</span>' : '';
        let sh = '';
        if (s.status === 'uploading') sh = '<div class="upload-progress">...</div>';
        else if (s.status === 'error') sh = '<div class="upload-progress" style="color:var(--danger);">✕</div>';
        else if (s.status === 'done') sh = '<div class="upload-progress" style="color:var(--success);">✓' + si + '</div>';
        html += '<div class="screenshot-thumb">';
        if (s.base64) html += '<img src="' + s.base64 + '" alt="screenshot" onclick="openImageModal(\'' + escapeForOnclick(s.base64) + '\')" style="cursor:pointer;">';
        html += '<button class="remove-btn" onclick="removeScreenshot(\'' + escapeForOnclick(s.id) + '\')">✕</button>' + sh + '</div>';
    }
    el.innerHTML = html;
}

function removeScreenshot(id) {
    uploadedScreenshots = uploadedScreenshots.filter(function(s) { return s.id !== id; });
    renderScreenshotsPreview();
}

function compressImage(b, ms, q) {
    return new Promise(function(resolve) {
        const i = new Image();
        i.onload = function() {
            let w = i.width, h = i.height;
            const tm = Math.min(ms, 1920);
            const tq = Math.min(q, 0.85);
            if (w > h && w > tm) { h = Math.round((h * tm) / w); w = tm; }
            else if (h > tm) { w = Math.round((w * tm) / h); h = tm; }
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(i, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', tq));
        };
        i.onerror = function() { resolve(b); };
        i.src = b;
    });
}

function showParsedStats() {
    const block = document.getElementById('parsedStatsBlock');
    const grid = document.getElementById('parsedStatsGrid');
    if (!block || !grid) return;
    const labels = { attack: '⚔️ Атака', defense: '🛡️ Защита', accuracy: '🎯 Меткость', evasion: '💨 Уклонение', bm: '🏋️ БМ', level: '⭐ Уровень' };
    const order = ['attack','defense','accuracy','evasion','bm','level'];
    let html = '';
    for (let i = 0; i < order.length; i++) {
        const key = order[i];
        if (parsedCharacterStats[key] !== undefined) html += '<div class="parsed-stat-item"><label>' + labels[key] + '</label><input type="number" id="parsed_' + key + '" value="' + parsedCharacterStats[key] + '" min="0"></div>';
    }
    grid.innerHTML = html;
    block.style.display = 'block';
}

function applyParsedStats() {
    for (const key in parsedCharacterStats) {
        const input = document.getElementById('parsed_' + key);
        if (input) {
            const value = input.value;
            const formInput = document.getElementById(key);
            if (formInput) formInput.value = value;
        }
    }
    const block = document.getElementById('parsedStatsBlock');
    if (block) block.style.display = 'none';
    const msg = document.getElementById('charScreenshotMessage');
    if (msg) { msg.className = 'message success'; msg.innerText = '✅ Значения применены'; msg.style.display = 'block'; setTimeout(function() { msg.style.display = 'none'; }, 3000); }
}

function removeCharacterScreenshot(type) {
    characterScreenshots[type] = null;
    const block = document.getElementById('screenshotBlock' + type);
    const preview = document.getElementById('screenshotPreview' + type);
    if (block) block.classList.remove('has-image');
    if (preview) preview.innerHTML = type === 1 ? 'Нажмите или перетащите<br><span style="font-size:9px;margin-top:3px;display:block;">Атака / Защита / Меткость / Уклонение</span>' : 'Нажмите или перетащите<br><span style="font-size:9px;margin-top:3px;display:block;">Боевая мощь + Уровень</span>';
    const input = document.getElementById('charScreenshot' + type);
    if (input) input.value = '';
}

async function saveCharacterScreenshots() {
    // Сохранение уже происходит через бэкенд при необходимости
}

async function submitDkpSubmission() {
    if (currentRole === 'Гость') { showDkpSubmitMessage('👁 Гости не могут', 'error'); return; }
    const s = document.getElementById('dkpEventSelect');
    const so = s.options[s.selectedIndex];
    const eid = s.value;
    const en = so ? so.dataset.name : '';
    const ed = so ? so.dataset.dkp : 0;
    if (!eid) { showDkpSubmitMessage('Выберите мероприятие', 'error'); return; }
    const vn = recognizedNicks.filter(function(n) { return n && n.trim().length > 0; });
    if (vn.length === 0) { showDkpSubmitMessage('Добавьте игрока', 'error'); return; }
    const b = document.getElementById('submitDkpBtn');
    if (b) { b.disabled = true; b.innerHTML = '<span class="loader"></span> Проверка...'; }
    try {
        const vr = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'getAllPlayersForValidation' }), redirect: 'follow' });
        const vres = await vr.json();
        if (!vres.success) throw new Error('Ошибка списка');
        const asn = vres.nicks.map(function(n) { return String(n).toLowerCase(); });
        const inv = [];
        const vnl = [];
        for (let i = 0; i < vn.length; i++) {
            const nl = vn[i].toLowerCase().trim();
            if (asn.indexOf(nl) !== -1) vnl.push(vn[i]);
            else inv.push(vn[i]);
        }
        if (inv.length > 0) {
            showDkpSubmitMessage('Не найдены:\n\n' + inv.join('\n'), 'error');
            if (b) { b.disabled = false; b.innerHTML = '📤 Отправить'; }
            return;
        }
        if (b) b.innerHTML = '<span class="loader"></span> Отправка...';
        const sids = uploadedScreenshots.filter(function(s) { return s.status === 'done' && s.screenshotId; }).map(function(s) { return s.screenshotId; });
        const r = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'submitDKP',
                nickname: currentUser,
                eventId: eid,
                eventName: en,
                eventDkp: Number(ed),
                screenshotIds: sids,
                recognizedNicks: vnl
            }),
            redirect: 'follow'
        });
        const res = await r.json();
        if (res.success) {
            showDkpSubmitMessage(res.message + ' (' + vnl.length + ')', 'success');
            sendDiscordNotification(
                '📸 Новая заявка DKP',
                '**' + currentUser + '** отправил заявку на **' + en + '** (+' + ed + ' DKP)\nУчастников: ' + vnl.length,
                0x10b981
            );
            uploadedScreenshots = [];
            recognizedNicks = [];
            matchedNicksMap = {};
            renderScreenshotsPreview();
            const rb = document.getElementById('recognizedNicksBlock');
            if (rb) rb.classList.add('hidden');
            const pb = document.getElementById('ocrProgressBlock');
            if (pb) pb.classList.add('hidden');
            s.value = '';
        } else showDkpSubmitMessage(res.message, 'error');
    } catch (e) {
        showDkpSubmitMessage('Ошибка: ' + e.message, 'error');
    } finally {
        if (b) { b.disabled = false; b.innerHTML = '📤 Отправить'; }
    }
}

function showDkpSubmitMessage(t, ty) {
    const m = document.getElementById('dkpSubmitMessage');
    if (!m) return;
    m.className = 'message ' + ty;
    m.innerText = t;
    m.style.display = 'block';
    setTimeout(function() { m.style.display = 'none'; }, 8000);
}
