// ============================================================
// 📸 OCR СКРИНШОТОВ ПЕРСОНАЖА (12 вариантов обработки)
// ============================================================

const characterScreenshotRevisionV18 = {1:0,2:0};
const characterScreenshotDirtyV18 = {1:false,2:false};
function characterStatKeysV18(type){return Number(type)===1?['attack','defense','accuracy','evasion']:['bm','level'];}
function clearCharacterParsedV18(type){for(const key of characterStatKeysV18(type))delete parsedCharacterStats[key];lastRecognizedText[type]='';}
function resetCharacterScreenshotsV18(){
    for(const type of [1,2]){removeCharacterScreenshot(type);characterScreenshotDirtyV18[type]=false;}
}
async function loadCharacterScreenshots() {
    if (!currentUser) return;
    const owner=currentUser,revision={...characterScreenshotRevisionV18};
    try {
        const r = await apiRequest({ action: 'getCharacterScreenshots', nickname: owner });
        const res = await r.json();
        if(currentUser!==owner)return;
        if (res.success && res.screenshots && res.screenshots.length > 0) {
            for (let i = 0; i < res.screenshots.length; i++) {
                const s = res.screenshots[i];
                const type = s.screenshotType === 'stats1' ? 1 : 2;
                if(!['stats1','stats2'].includes(s.screenshotType)||characterScreenshotDirtyV18[type]||revision[type]!==characterScreenshotRevisionV18[type])continue;
                clearCharacterParsedV18(type);
                characterScreenshots[type] = s.imageData;
                const block = document.getElementById('screenshotBlock' + type);
                const preview = document.getElementById('screenshotPreview' + type);
                if (block && preview) {
                    preview.innerHTML = '<img src="' + safeImageAttribute(s.imageData) + '" onclick="event.stopPropagation(); openScreenshotZoom(\'' + escapeForOnclick(s.imageData) + '\')" style="max-width:100%;max-height:140px;cursor:zoom-in;border-radius:4px;"><button class="remove-screenshot" onclick="event.stopPropagation(); removeCharacterScreenshot(' + type + ')">✕</button>';
                    block.classList.add('has-image');
                }
                if (s.parsedData && Object.keys(s.parsedData).length > 0) {
                    for (const key of characterStatKeysV18(type)) if(Number.isSafeInteger(s.parsedData[key])&&s.parsedData[key]>0) parsedCharacterStats[key] = s.parsedData[key];
                }
            }
            showParsedStats();
        }
    } catch (e) { console.error('Ошибка:', e); }
}

async function handleCharacterScreenshot(event, type) {
    const file = event.target.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { alert('Выберите JPEG, PNG или WebP'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('Файл > 5 МБ'); return; }
    const block = document.getElementById('screenshotBlock' + type);
    const preview = document.getElementById('screenshotPreview' + type);
    const msg = document.getElementById('charScreenshotMessage');
    const owner=currentUser,revision=++characterScreenshotRevisionV18[type];
    const active=()=>currentUser===owner&&characterScreenshotRevisionV18[type]===revision;
    characterScreenshotDirtyV18[type]=true;
    clearCharacterParsedV18(type);showParsedStats();
    characterScreenshots[type]=null;
    const reader = new FileReader();
    reader.onload = async function(e) {
        if(!active())return;
        const base64 = e.target.result;
        characterScreenshots[type] = base64;
        if (preview) preview.innerHTML = '<img src="' + safeImageAttribute(base64) + '" onclick="event.stopPropagation(); openScreenshotZoom(\'' + escapeForOnclick(base64) + '\')" style="max-width:100%;max-height:140px;cursor:zoom-in;border-radius:4px;"><button class="remove-screenshot" onclick="event.stopPropagation(); removeCharacterScreenshot(' + type + ')">✕</button>';
        if (block) block.classList.add('has-image');
        if (msg) { msg.innerText = '🔍 Распознавание...'; msg.className = 'message'; msg.style.display = 'block'; }
        try {
            const result = await recognizeCharacterStats(base64, type);
            if(!active())return;
            lastRecognizedText[type]=result.text||'';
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
            if(!active())return;
            if (msg) { msg.className = 'message error'; msg.innerText = '❌ Ошибка: ' + err.message; }
        }
        if (msg) setTimeout(function() { if(active())msg.style.display = 'none'; }, 6000);
    };
    reader.onerror=()=>{if(active()&&msg){msg.className='message error';msg.innerText='Ошибка чтения файла';msg.style.display='block';}};
    reader.readAsDataURL(file);
}

async function recognizeCharacterStats(base64, type) {
    const progress = document.getElementById('charScreenshotOcrProgress');
    const progressText = document.getElementById('charOcrProgressText');
    const progressBar = document.getElementById('charOcrProgressBar');
    if (progress) progress.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '5%';
    if (progressText) progressText.innerText = 'Инициализация Tesseract...';
    if (typeof Tesseract === 'undefined') {
        if (progress) progress.classList.add('hidden');
        return { success: false, message: 'Tesseract не загружен' };
    }
    try {
        const worker = await Tesseract.createWorker('rus+eng', 1, {
            logger: function(m) {
                if (m.status === 'recognizing text' && m.progress) {
                    const percent = Math.round(m.progress * 100);
                    if (progressBar) progressBar.style.width = (5 + percent * 0.7) + '%';
                    if (progressText) progressText.innerText = percent + '%';
                }
            }
        });
        if (progressBar) progressBar.style.width = '15%';
        if (progressText) progressText.innerText = 'Подготовка вариантов...';
        const variants = [
            { name: 'original', image: base64 },
            { name: 'grayscale_3x', image: await convertToGrayscale(base64, 3) },
            { name: 'grayscale_5x', image: await convertToGrayscale(base64, 5) },
            { name: 'inverted_3x', image: await invertImage(base64, 3) },
            { name: 'inverted_5x', image: await invertImage(base64, 5) },
            { name: 'contrast_100', image: await highContrastImage(base64, 100, 3) },
            { name: 'contrast_128', image: await highContrastImage(base64, 128, 3) },
            { name: 'contrast_160', image: await highContrastImage(base64, 160, 3) },
            { name: 'contrast_200', image: await highContrastImage(base64, 200, 3) },
            { name: 'sharpened_4x', image: await sharpenImage(base64, 4) },
            { name: 'gamma_0.5_3x', image: await applyGamma(base64, 0.5, 3) },
            { name: 'gamma_1.5_3x', image: await applyGamma(base64, 1.5, 3) }
        ];
        let bestText = '', bestScore = 0, bestName = '';
        for (let i = 0; i < variants.length; i++) {
            if (progressText) progressText.innerText = 'Вариант ' + (i + 1) + '/' + variants.length;
            if (progressBar) progressBar.style.width = (15 + (i / variants.length) * 70) + '%';
            try {
                const result = await worker.recognize(variants[i].image);
                const text = result.data.text || '';
                const digitCount = (text.match(/\d/g) || []).length;
                const conf = result.data.confidence || 0;
                const kw = /(?:мощь|атака|защита|метк|уклонение|опыт|уровень|level|lv|боев)/i.test(text);
                const score = Object.keys(parseCharacterStatsV18(text,type)).length * 1000 + conf;
                if (score > bestScore) { bestScore = score; bestText = text; bestName = variants[i].name; }
            } catch (e) {}
        }
        await worker.terminate();
        if (progressBar) progressBar.style.width = '90%';
        if (progressText) progressText.innerText = 'Анализ...';
        const stats = parseCharacterStatsV18(bestText,type);
        if (progress) progress.classList.add('hidden');
        return { success: Object.keys(stats).length > 0, stats: stats, text:bestText };
    } catch (e) {
        if (progress) progress.classList.add('hidden');
        return { success: false, message: e.message };
    }
}

function parseNumber(str) { if (!str) return 0; const cleaned = String(str).replace(/[\s.,]/g, ''); const num = parseInt(cleaned); return isNaN(num) ? 0 : num; }
function extractAllNumbers(text) { if (!text) return []; const matches = text.match(/\d[\d\s.,]{0,10}\d|\d/g) || []; return matches.map(parseNumber).filter(function(n) { return n > 0; }); }

async function convertToGrayscale(base64, scale) {
    if (!scale) scale = 2;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale; canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                const avg = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
                data[i] = data[i + 1] = data[i + 2] = avg;
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function invertImage(base64, scale) {

    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale; canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                data[i] = 255 - data[i];
                data[i + 1] = 255 - data[i + 1];
                data[i + 2] = 255 - data[i + 2];
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function highContrastImage(base64, threshold, scale) {
    if (!threshold) threshold = 140;
    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale; canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
                const val = avg > threshold ? 255 : 0;
                data[i] = data[i + 1] = data[i + 2] = val;
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function sharpenImage(base64, scale) {
    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale; canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            const width = canvas.width;
            const height = canvas.height;
            const copy = new Uint8ClampedArray(data);
            const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
            for (let y = 1; y < height - 1; y++) {
                for (let x = 1; x < width - 1; x++) {
                    for (let c = 0; c < 3; c++) {
                        let sum = 0;
                        for (let ky = -1; ky <= 1; ky++) {
                            for (let kx = -1; kx <= 1; kx++) {
                                const idx = ((y + ky) * width + (x + kx)) * 4 + c;
                                sum += copy[idx] * kernel[(ky + 1) * 3 + (kx + 1)];
                            }
                        }
                        const idx = (y * width + x) * 4 + c;
                        data[idx] = Math.min(255, Math.max(0, sum));
                    }
                }
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function applyGamma(base64, gamma, scale) {
    if (!gamma) gamma = 1.0;
    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale; canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            const gammaCorrection = 1 / gamma;
            for (let i = 0; i < data.length; i += 4) {
                data[i] = 255 * Math.pow(data[i] / 255, gammaCorrection);
                data[i + 1] = 255 * Math.pow(data[i + 1] / 255, gammaCorrection);
                data[i + 2] = 255 * Math.pow(data[i + 2] / 255, gammaCorrection);
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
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
    block.style.display = html?'block':'none';
}

function applyParsedStats() {
    for (const key in parsedCharacterStats) {
        const input = document.getElementById('parsed_' + key);
        if (input) {
            const value = input.value;
            if(!value.trim()||!Number.isFinite(Number(value))||Number(value)<=0)continue;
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
    ++characterScreenshotRevisionV18[type];characterScreenshotDirtyV18[type]=true;
    characterScreenshots[type] = null;
    lastRecognizedText[type] = '';
    const block = document.getElementById('screenshotBlock' + type);
    const preview = document.getElementById('screenshotPreview' + type);
    const input = document.getElementById('charScreenshot' + type);
    if (block) block.classList.remove('has-image');
    if (preview) preview.innerHTML = 'Нажмите или перетащите';
    if (input) input.value = '';
    if (type === 1) {
        delete parsedCharacterStats.attack;
        delete parsedCharacterStats.defense;
        delete parsedCharacterStats.accuracy;
        delete parsedCharacterStats.evasion;
    } else {
        delete parsedCharacterStats.bm;
        delete parsedCharacterStats.level;
    }
    if (Object.keys(parsedCharacterStats).length === 0) {
        const block = document.getElementById('parsedStatsBlock');
        if (block) block.style.display = 'none';
    } else showParsedStats();
}

async function saveCharacterScreenshots() {
    if (!currentUser) throw new Error('Требуется вход');
    const owner=currentUser,revision={...characterScreenshotRevisionV18};
    const active=type=>currentUser===owner&&revision[type]===characterScreenshotRevisionV18[type];
    for (const type of [1,2]) {
        let imageData=characterScreenshots[type];if(!imageData)continue;
        const parsed={};
        for(const key of characterStatKeysV18(type)){
            const input=document.getElementById('parsed_'+key);
            if(!input||!input.value.trim())continue;
            const value=Number(input.value);
            if(!Number.isSafeInteger(value)||value<=0||value>(key==='level'?200:1000000000))throw new Error('Проверьте распознанное значение '+key);
            parsed[key]=value;
        }
        if(imageData.length>1000000)imageData=await compressImage(imageData,1920,0.85);
        if(imageData.length>1000000)imageData=await compressImage(imageData,1200,0.75);
        if(!active(type))throw new Error('Скриншот или аккаунт изменился. Повторите отправку.');
        if(imageData.length>1000000)throw new Error('Скриншот слишком большой для хранения. Выберите изображение меньшего размера.');
        const response=await apiRequest({action:'saveCharacterScreenshot',nickname:owner,screenshotType:type===1?'stats1':'stats2',imageData,parsedData:parsed});
        const result=await response.json();
        if(!result.success)throw new Error(result.message||'Скриншот не сохранён');
        if(!active(type))throw new Error('Скриншот или аккаунт изменился. Повторите отправку.');
    }
    if(![1,2].every(active))throw new Error('Скриншоты или аккаунт изменились. Повторите отправку.');
}

// ============================================================
// 🔍 ЗУМ СКРИНШОТОВ
// ============================================================

function openScreenshotZoom(base64) {
    const modal = document.getElementById('screenshotZoomModal');
    const img = document.getElementById('zoomedImage');
    if (!modal || !img) return;
    img.src = base64;
    currentZoomLevel = 1;
    img.style.transform = 'scale(' + currentZoomLevel + ')';
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeScreenshotZoom() {
    const modal = document.getElementById('screenshotZoomModal');
    if (modal) { modal.classList.add('hidden'); document.body.style.overflow = ''; }
}

function zoomImage(delta) {
    const img = document.getElementById('zoomedImage');
    if (!img) return;
    if (delta === 0) currentZoomLevel = 1;
    else currentZoomLevel = Math.max(0.3, Math.min(8, currentZoomLevel + delta));
    img.style.transform = 'scale(' + currentZoomLevel + ')';
    img.style.transition = 'transform 0.2s ease';
}

// ============================================================
// 📸 OCR СКРИНШОТОВ DKP
// ============================================================

function handleScreenshotSelect(e) {
    addScreenshots(Array.from(e.target.files));
    e.target.value = '';
}

function addScreenshots(files) {
    const rem = 5 - uploadedScreenshots.length;
    if (rem <= 0) { showDkpSubmitMessage('Макс. 5', 'error'); return; }
    const MF = 2 * 1024 * 1024;
    const MT = 8 * 1024 * 1024;
    let es = uploadedScreenshots.reduce(function(s, x) { return s + (x.file ? x.file.size : 0); }, 0);
    const ta = []; let tn = 0;
    for (let i = 0; i < Math.min(files.length, rem); i++) {
        const f = files[i];
        if (!f.type.startsWith('image/')) continue;
        if (f.size > MF) { showDkpSubmitMessage('"' + f.name + '" > 2 МБ', 'error'); continue; }
        if (es + tn + f.size > MT) { showDkpSubmitMessage('Общий > 8 МБ', 'error'); continue; }
        ta.push(f); tn += f.size;
    }
    if (ta.length === 0) return;
    for (let i = 0; i < ta.length; i++) {
        (function(f) {
            const id = 'ss_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
            const rd = new FileReader();
            const so = { id: id, file: f, base64: null, screenshotId: null, status: 'uploading', error: null };
            uploadedScreenshots.push(so);
            renderScreenshotsPreview();
            rd.onload = async function(e) {
                try {
                    so.base64 = e.target.result;
                    const c = await compressImage(e.target.result, 1200, 0.8);
                    so.base64 = c;
                    const r = await apiRequest({ action: 'saveGuildScreenshot', guildId: (await loadRaidRosterV18()).guildId, imageData: c, filename: f.name });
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
        if (s.base64) html += '<img src="' + safeImageAttribute(s.base64) + '" alt="screenshot" onclick="openImageModal(\'' + escapeForOnclick(s.base64) + '\')" style="cursor:pointer;">';
        html += '<button class="remove-btn" onclick="removeScreenshot(\'' + escapeForOnclick(s.id) + '\')">✕</button>' + sh + '</div>';
    }
    el.innerHTML = html;
}

function removeScreenshot(id) {
    uploadedScreenshots = uploadedScreenshots.filter(function(s) { return s.id !== id; });
    renderScreenshotsPreview();
}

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
        matchedNicksMap = {};
        if (typeof Tesseract === 'undefined') {
            if (pt) pt.innerText = '⚠️ Tesseract не загружен';
            nb.classList.remove('hidden');
            renderRecognizedNicks();
            return;
        }
        if (pt) pt.innerText = 'Загрузка OCR...';
        if (pbr) pbr.style.width = '10%';
        let w;
        try {
            w = await Tesseract.createWorker('rus+eng', 1, {
                logger: function(m) {
                    if (m.status === 'recognizing text' && m.progress) {
                        if (pbr) pbr.style.width = (10 + Math.round(m.progress * 100) * 0.85) + '%';
                        if (pt) pt.innerText = Math.round(m.progress * 100) + '%';
                    }
                }
            });
        } catch (e) {
            if (pt) pt.innerText = '❌ OCR ошибка';
            nb.classList.remove('hidden');
            renderRecognizedNicks();
            return;
        }
        const an = new Set();
        for (let i = 0; i < ds.length; i++) {
            try {
                if (pt) pt.innerText = 'Скрин ' + (i + 1) + '/' + ds.length;
                const pi = await preprocessImage(ds[i].base64);
                const r = await w.recognize(pi);
                const t = r && r.data && r.data.text ? r.data.text : '';
                extractNicksFromText(t).forEach(function(n) { an.add(n); });
                if (pbr) pbr.style.width = (10 + ((i + 1) / ds.length) * 85) + '%';
            } catch (e) {}
        }
        try { await w.terminate(); } catch (e) {}
        const rn = Array.from(an).filter(function(n) { return n && n.length >= 2 && n.length <= 16; });
        if (pt) pt.innerText = '🔍 Сверка с базой (' + rn.length + ')...';
        if (pbr) pbr.style.width = '97%';
        try {
            await loadRaidRosterV18();
        } catch (e) { allRegisteredNicks=[]; recognizedNicks=[]; renderRecognizedNicks(); renderUnrecognizedNicks(); pt.innerText=e.message; return; }
        const cn = recognizedNicks.filter(n=>allRegisteredNicks.includes(n));
        const seen = new Set(cn);
        const ms = { exact: 0, similar: 0, unknown: 0 };
        for (let i = 0; i < rn.length; i++) {
            const n = rn[i];
            const mr = findBestMatch(n, allRegisteredNicks);
            if (mr.type === 'exact') { if(!seen.has(mr.nickname) && !raidOcrExcludedV18.has(mr.nickname)) {cn.push(mr.nickname);seen.add(mr.nickname);} ms.exact++; }
            else if (mr.type === 'similar') { ms.similar++; }
            else { ms.unknown++; }
        }
        recognizedNicks = cn;
        if (pbr) pbr.style.width = '100%';
        if (mi) mi.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;font-family:var(--font-display);"><span style="color:var(--success);">✓ Точных: <b>' + ms.exact + '</b></span><span style="color:var(--warning);">≈ Требуют выбора из состава: <b>' + ms.similar + '</b></span><span style="color:var(--text-dim);">? Не распознано: <b>' + ms.unknown + '</b></span></div>';
        if (pt) pt.innerText = '✅ Готово: ' + cn.length + ' ников';
        renderRecognizedNicks();
        renderUnrecognizedNicks();
        nb.classList.remove('hidden');
    } catch (e) { console.error('OCR:', e); }
}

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
    const list=document.getElementById('recognizedNicksList'); if(!list)return;
    list.replaceChildren();
    recognizedNicks.forEach((nick,i)=>{
        const row=document.createElement('div');row.className='recognized-nick-item';
        const select=document.createElement('select');
        const placeholder=new Option('Выберите участника','');select.add(placeholder);
        allRegisteredNicks.filter(n=>n===nick||!recognizedNicks.includes(n)).forEach(n=>select.add(new Option(n,n)));
        select.value=nick;select.onchange=()=>updateNick(i,select.value);
        const btn=document.createElement('button');btn.type='button';btn.textContent='✕';btn.onclick=()=>removeNick(i);
        row.append(select,btn);list.append(row);
    });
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
    if(!allRegisteredNicks.includes(n))return;
    raidOcrExcludedV18.delete(n);
    recognizedNicks.push(n);
    renderRecognizedNicks();
    renderUnrecognizedNicks();
    setTimeout(function() {
        const l = document.getElementById('recognizedNicksList');
        if (l && l.lastElementChild) l.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
}

function extractNicksFromText(t) {
    try {
        if (!t || typeof t !== 'string') return [];
        const sw = new Set(['headhunters','неа','управление','группой','рейдовая','группа','проверить','готовность','пригласить','набор','настройки','команда','команда1','команда2','команда3','команда4','команда5','команда6','команда7','команда8','команда9','команда10','guild','clan','alliance','raid','party','team','squad','group','management','control','hh','rf','online','next','head','hunters','headhunter','1','2','3','4','5','6','7','8','9','10','иии','ллл','ннн','ааа','ооо','еее']);
        const ls = t.split(/\n|\r/);
        const aw = [];
        const wf = {};
        for (let i = 0; i < ls.length; i++) {
            const cl = ls[i].trim();
            if (!cl) continue;
            const tokens = cl.split(/[\s\t\|\/\\:\+\=\[\]\(\)]+/);
            for (let j = 0; j < tokens.length; j++) {
                let c = tokens[j].trim().replace(/^["'`\[\(\{]+|["'`\]\)\}]+$/g, '').replace(/[^\w\u0400-\u04FF\-_]/g, '');
                if (c.length >= 2 && c.length <= 16) {
                    aw.push(c);
                    const lo = c.toLowerCase();
                    wf[lo] = (wf[lo] || 0) + 1;
                }
            }
        }
        const ns = [];
        const sn = new Set();
        for (let i = 0; i < aw.length; i++) {
            const w = aw[i];
            const lw = w.toLowerCase();
            if (sn.has(lw) || sw.has(lw) || wf[lw] > 3 || /^\d+$/.test(w) || !/[A-Za-z\u0410-\u044F\u0400-\u04FF]/.test(w) || /^(.)\1{2,}$/.test(w) || (w.length === 2 && !/[A-Z\u0410-\u042F]/.test(w))) continue;
            sn.add(lw);
            ns.push(w);
        }
        return ns;
    } catch (e) { return []; }
}

const raidOcrExcludedV18=new Set();
let raidOcrGuildV18=null;
async function loadRaidRosterV18() {
    const res=await (await apiRequest({action:'getMyGuildRoster'})).json();
    if(!res.success || !Array.isArray(res.nicks)) throw new Error(res.message||'Нет доступа к составу');
    if(raidOcrGuildV18!==res.guildId){recognizedNicks=[];raidOcrExcludedV18.clear();raidOcrGuildV18=res.guildId;}
    allRegisteredNicks=res.nicks;return res;
}
function updateNick(i,v) { if(v && (!allRegisteredNicks.includes(v)||recognizedNicks.some((n,j)=>j!==i&&n===v)))return; if(recognizedNicks[i])raidOcrExcludedV18.add(recognizedNicks[i]);if(v)raidOcrExcludedV18.delete(v);recognizedNicks[i]=v;renderRecognizedNicks();renderUnrecognizedNicks(); }
function removeNick(i) { if(recognizedNicks[i])raidOcrExcludedV18.add(recognizedNicks[i]);recognizedNicks.splice(i,1);renderRecognizedNicks();renderUnrecognizedNicks(); }
async function addEmptyNickField() {try{await loadRaidRosterV18();recognizedNicks.push('');renderRecognizedNicks();renderUnrecognizedNicks();}catch(e){showDkpSubmitMessage(e.message,'error');}}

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
        const roster = await loadRaidRosterV18();
        const asn = roster.nicks.map(n=>n.toLowerCase());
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
        const r = await apiRequest({
                action: 'submitGuildDKP',
                guildId: roster.guildId,
                eventId: eid,
                eventName: en,
                eventDkp: Number(ed),
                screenshotIds: sids,
                recognizedNicks: vnl
            });
        const res = await r.json();
        if (res.success) {
            showDkpSubmitMessage(res.message + ' (' + vnl.length + ')', 'success');
            uploadedScreenshots = [];
            recognizedNicks = [];
            raidOcrExcludedV18.clear();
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

function preprocessImage(b) {
    return new Promise(function(resolve) {
        const i = new Image();
        i.onload = function() {
            const c = document.createElement('canvas');
            const sc = 3;
            c.width = i.width * sc;
            c.height = i.height * sc;
            const ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(i, 0, 0, c.width, c.height);
            const id = ctx.getImageData(0, 0, c.width, c.height);
            const d = id.data;
            for (let j = 0; j < d.length; j += 4) {
                let R = 255 - d[j];
                let G = 255 - d[j + 1];
                let B = 255 - d[j + 2];
                R = Math.min(255, R + 20);
                G = Math.min(255, G + 20);
                B = Math.min(255, B + 20);
                R = Math.min(255, Math.max(0, (R - 128) * 1.5 + 128));
                G = Math.min(255, Math.max(0, (G - 128) * 1.5 + 128));
                B = Math.min(255, Math.max(0, (B - 128) * 1.5 + 128));
                d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = 255;
            }
            ctx.putImageData(new ImageData(new Uint8ClampedArray(d), c.width, c.height), 0, 0);
            resolve(c.toDataURL('image/png'));
        };
        i.onerror = function() { resolve(b); };
        i.src = b;
    });
}

function parseCharacterStatsV18(text,type){
    const rules=type===2?{bm:/^(?:боевая мощь|боев\.? мощь|бм|combat power|bm|cp)\s*[:=]?\s*(\d[\d ,.]*)$/i,level:/^(?:уровень|ур\.?|level|lv\.?)\s*[:=]?\s*(\d{1,3})$/i}:type===1?{attack:/^(?:атака|attack|atk)\s*[:=]?\s*(\d[\d ,.]*)$/i,defense:/^(?:защита|defense|defence|def)\s*[:=]?\s*(\d[\d ,.]*)$/i,evasion:/^(?:уклонение|evasion|eva)\s*[:=]?\s*(\d[\d ,.]*)$/i,accuracy:/^(?:меткость|accuracy|acc)\s*[:=]?\s*(\d[\d ,.]*)$/i}:{};
    const result={};const lines=String(text).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    for(const [key,re] of Object.entries(rules)){
        const found=new Set();
        for(let i=0;i<lines.length;i++){
            let m=lines[i].match(re);if(!m&&i+1<lines.length&&/^\d[\d ,.]*$/.test(lines[i+1]))m=(lines[i]+' '+lines[i+1]).match(re);
            if(m){const n=Number(m[1].replace(/[ ,.]/g,''));if(Number.isSafeInteger(n)&&n>0&&n<=(key==='level'?200:1000000000))found.add(n);}
        }
        if(found.size===1)result[key]=[...found][0];
    }
    return result;
}
