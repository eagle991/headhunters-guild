// ============================================================
// 🛠️ УТИЛИТЫ
// ============================================================

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeForOnclick(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '\\"')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '');
}

// ---- Цвета редкости ----

const RARITY_COLORS = {
    'Белый': '#94a3b8',
    'Зеленый': 'var(--success)',
    'Синий': 'var(--accent)',
    'Фиолетовый': '#6b4aa8',
    'Желтый': 'var(--gold)',
    'Красный': 'var(--danger)'
};

function getIconBorderColor(c) { return RARITY_COLORS[c] || 'var(--border)'; }

const RARITY_CLASSES = {
    'Белый': 'color-white', 'Зеленый': 'color-green', 'Синий': 'color-blue',
    'Фиолетовый': 'color-purple', 'Желтый': 'color-yellow', 'Красный': 'color-red'
};

function getColorClass(c) { return RARITY_CLASSES[c] || 'color-white'; }

const COLOR_EMOJIS = {
    'Белый': '⚪', 'Зеленый': '🟢', 'Синий': '🔵',
    'Фиолетовый': '🟣', 'Желтый': '🟡', 'Красный': '🔴'
};

function getColorEmoji(c) { return COLOR_EMOJIS[c] || '⚪'; }

function getRoleBadge(r) {
    if (r === 'Админ') return ' <span style="color:var(--danger);font-size:9px;font-weight:700;">[АДМИН]</span>';
    if (r === 'Модератор') return ' <span style="color:var(--warning);font-size:9px;font-weight:700;">[МОД]</span>';
    if (r === 'Гость') return ' <span style="color:var(--text-dim);font-size:9px;font-weight:700;">[ГОСТЬ]</span>';
    return '';
}

// ---- Форматирование ----

function fmtNum(n) { return Number(n || 0).toLocaleString('ru-RU'); }
function fmtDate(d) { try { return new Date(d).toLocaleString('ru-RU'); } catch (e) { return '—'; } }
function fmtDateOnly(d) { try { return new Date(d).toLocaleDateString('ru-RU'); } catch (e) { return '—'; } }

function getSelectionInfo(selObj, section, fallbackBase) {
    if (!selObj || !selObj[section]) return null;
    const v = selObj[section];
    let id, enh;
    if (typeof v === 'object' && v.id !== undefined) { id = Number(v.id); enh = Number(v.enh) || 0; }
    else { id = Number(v); enh = 0; }
    const item = allItems.find(function(x) { return Number(x.id) === id; });
    return { id: id, enh: enh, name: item ? item.name : (fallbackBase || '—'), item: item };
}

// ---- Toast-уведомления (замена alert) ----

function showToast(message, type) {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.style.cssText = 'position:fixed;top:70px;right:12px;z-index:99999;display:flex;flex-direction:column;gap:6px;max-width:300px;';
        document.body.appendChild(container);
    }
    const t = document.createElement('div');
    const colors = { success: 'var(--success)', error: 'var(--danger)', system: 'var(--accent)' };
    t.style.cssText = 'background:var(--bg-panel);border:1px solid ' + (colors[type] || 'var(--border)') +
        ';border-left:3px solid ' + (colors[type] || 'var(--accent)') + ';border-radius:var(--radius-md);padding:8px 12px;' +
        'font-size:11px;color:var(--text-main);box-shadow:var(--shadow-md);animation:toastIn 0.25s ease;';
    t.innerText = message;
    container.appendChild(t);
    setTimeout(function() {
        t.style.opacity = '0';
        t.style.transition = 'opacity 0.3s';
        setTimeout(function() { t.remove(); }, 300);
    }, 4000);
}

function playNotificationSound(type) {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const freq = type === 'success' ? 660 : type === 'auction' ? 880 : 520;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
}

function showBrowserNotification(n) {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try { new Notification(n.title || 'Уведомление', { body: n.message || '' }); } catch (e) {}
}

// ---- Ленивая загрузка иконок ----

async function loadLazyIcons() {
    const placeholders = document.querySelectorAll('.icon-placeholder');
    if (!placeholders.length) return;
    const map = {};
    allItems.forEach(function(i) { if (i.iconId) map[String(i.id)] = i.iconId; });
    allSkills.forEach(function(s) { if (s.iconId) map['s_' + s.id] = s.iconId; });
    for (const ph of placeholders) {
        const id = ph.getAttribute('data-id');
        if (id && map[id]) {
            ph.outerHTML = '<img src="' + map[id] + '" style="width:100%;height:100%;object-fit:cover;">';
        } else {
            ph.outerHTML = '<span class="icon-placeholder" style="font-size:8px;">✦</span>';
        }
    }
}

// ---- Универсальный парсер изображения в base64 с ресайзом ----

function fileToDataUrl(file, maxSize) {
    return new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                let w = img.width, h = img.height;
                const scale = Math.min(1, (maxSize || 1000) / Math.max(w, h));
                w = Math.round(w * scale); h = Math.round(h * scale);
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', 0.85));
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function debounce(fn, ms) {
    let timer = null;
    return function() {
        const args = arguments, self = this;
        clearTimeout(timer);
        timer = setTimeout(function() { fn.apply(self, args); }, ms);
    };
}
