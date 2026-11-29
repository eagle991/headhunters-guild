// ============================================================
// 📸 СКРИНШОТЫ И OCR (v18) — распознавание через z.ai GLM-4V
// ============================================================

let ocrBusy = false;

async function loadCharacterScreenshots() {
    const res = await api({ action: 'getCharacterScreenshots' });
    if (!res.success) return;
    characterScreenshots = { 1: null, 2: null };
    for (const s of (res.screenshots || [])) {
        const idx = s.screenshotType === 'stats2' ? 2 : 1;
        characterScreenshots[idx] = s;
        try { parsedCharacterStats = Object.assign({}, parsedCharacterStats, s.parsedData || {}); } catch (e) {}
    }
    renderScreenshotPreviews();
    if (Object.keys(parsedCharacterStats).length) showParsedStats();
}

function renderScreenshotPreviews() {
    for (let i = 1; i <= 2; i++) {
        const pv = document.getElementById('screenshotPreview' + i);
        if (!pv) continue;
        const shot = characterScreenshots[i];
        if (shot) {
            pv.innerHTML = '<img src="' + shot.imageData + '" style="width:100%;max-height:120px;object-fit:cover;border-radius:var(--radius-sm);cursor:pointer;" onclick="confirmRemoveScreenshot(' + i + ')">';
        } else {
            pv.innerHTML = '<div class="empty-state" style="padding:20px 8px;">Нет скриншота</div>';
        }
    }
}

function confirmRemoveScreenshot(idx) {
    openConfirmModal('Удалить скриншот #' + idx + '?', async function() {
        const res = await api({ action: 'removeCharacterScreenshot', type: idx === 2 ? 'stats2' : 'stats1' });
        if (res.success) {
            characterScreenshots[idx] = null;
            renderScreenshotPreviews();
            showToast(res.message, 'success');
        } else showToast(res.message || 'Ошибка', 'error');
    });
}

async function handleCharacterScreenshot(event, idx) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast('Файл больше 5 МБ', 'error'); return; }

    const msg = document.getElementById('charScreenshotMessage');
    const showMsg = function(t, ok) {
        if (!msg) return;
        msg.innerText = t;
        msg.style.display = 'block';
        msg.className = 'message ' + (ok ? 'success' : 'error');
    };

    // Ресайз до 1600px и сжатие — экономим трафик и лимиты Apps Script
    let dataUrl;
    try { dataUrl = await fileToDataUrl(file, 1600); }
    catch (e) { showMsg('Не удалось прочитать файл', false); return; }

    showMsg('⏳ Распознавание...', true);
    ocrBusy = true;

    const recRes = await api({ action: 'recognizeScreenshot', imageData: dataUrl });
    let parsed = {};
    if (recRes.success && recRes.parsed) {
        parsed = recRes.parsed;
        showMsg('✓ Распознано: ' + summarizeParsed(parsed), true);
    } else {
        showMsg('⚠️ Автозаполнение не удалось: ' + (recRes.message || 'ошибка') + '. Скриншот сохранён, заполните поля вручную.', false);
    }
    ocrBusy = false;

    // Сохраняем скриншот + распознанные значения
    const saveRes = await api({
        action: 'uploadCharacterScreenshot',
        type: idx === 2 ? 'stats2' : 'stats1',
        imageData: dataUrl,
        parsedData: parsed
    });
    if (saveRes.success) {
        characterScreenshots[idx] = { screenshotType: idx === 2 ? 'stats2' : 'stats1', imageData: dataUrl, parsedData: parsed };
        parsedCharacterStats = Object.assign({}, parsedCharacterStats, parsed);
        renderScreenshotPreviews();
        fillFormFromParsed();
        showParsedStats();
    } else {
        showMsg(saveRes.message || 'Ошибка сохранения', false);
    }
    event.target.value = ''; // позволяем выбрать тот же файл повторно
}

function summarizeParsed(p) {
    const parts = [];
    if (p.bm !== null && p.bm !== undefined) parts.push('БМ ' + fmtNum(p.bm));
    if (p.level !== null && p.level !== undefined) parts.push('ур. ' + p.level);
    if (p.attack !== null && p.attack !== undefined) parts.push('АТК ' + fmtNum(p.attack));
    if (p.defense !== null && p.defense !== undefined) parts.push('ЗЩ ' + fmtNum(p.defense));
    return parts.join(', ') || 'значения не найдены';
}

// Подстановка распознанных значений в форму персонажа
function fillFormFromParsed() {
    const apply = function(id, val) {
        const el = document.getElementById(id);
        if (!el || val === null || val === undefined || val === '') return;
        el.value = val;
    };
    apply('bm', parsedCharacterStats.bm);
    apply('level', parsedCharacterStats.level);
    apply('attack', parsedCharacterStats.attack);
    apply('defense', parsedCharacterStats.defense);
    apply('accuracy', parsedCharacterStats.accuracy);
    apply('evasion', parsedCharacterStats.evasion);
    apply('collections', parsedCharacterStats.collections);
    apply('profession', parsedCharacterStats.profession);
    showToast('Проверьте распознанные значения перед отправкой', 'system');
}

function showParsedStats() {
    const v = document.getElementById('parsedStatsView');
    if (!v) return;
    const p = parsedCharacterStats || {};
    const known = Object.keys(p).filter(function(k) { return p[k] !== null && p[k] !== undefined && p[k] !== ''; });
    if (!known.length) { v.classList.add('hidden'); return; }
    v.classList.remove('hidden');
    v.innerHTML = '<div class="info-hint success">🤖 Распознано: ' + escapeHtml(summarizeParsed(p)) + '. Отредактируйте при необходимости.</div>';
}
