// ============================================================
// 🧰 УТИЛИТЫ (v18): экранирование, форматирование, цвета, роли,
//    toast-уведомления, звук, работа с файлами
// ============================================================

// ---------- Экранирование (XSS-защита) ----------

function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Для вставки значения в onclick='...' внутри одинарных кавычек
function escapeForOnclick(str) {
    return String(str === null || str === undefined ? '' : str)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// ---------- Числа и даты ----------

function fmtNum(n) {
    const num = Number(n);
    if (isNaN(num)) return String(n);
    return num.toLocaleString('ru-RU');
}

function fmtDate(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    const p = function(x) { return (x < 10 ? '0' : '') + x; };
    return p(dt.getDate()) + '.' + p(dt.getMonth() + 1) + '.' + dt.getFullYear() +
        ' ' + p(dt.getHours()) + ':' + p(dt.getMinutes());
}

function fmtDateOnly(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    const p = function(x) { return (x < 10 ? '0' : '') + x; };
    return p(dt.getDate()) + '.' + p(dt.getMonth() + 1) + '.' + dt.getFullYear();
}

// ---------- Цвета предметов и навыков ----------

const COLOR_MAP = {
    'Белый':      { emoji: '⚪', cls: 'white',  border: '#94a3b8' },
    'Зелёный':    { emoji: '🟢', cls: 'green',  border: '#10b981' },
    'Синий':      { emoji: '🔵', cls: 'blue',   border: '#4f8ef7' },
    'Фиолетовый': { emoji: '🟣', cls: 'purple', border: '#a78bfa' },
    'Жёлтый':     { emoji: '🟡', cls: 'yellow', border: '#eab308' },
    'Красный':    { emoji: '🔴', cls: 'red',    border: '#ef4444' }
};

function getColorEmoji(color) { return (COLOR_MAP[color] || COLOR_MAP['Белый']).emoji; }
function getColorClass(color) { return (COLOR_MAP[color] || COLOR_MAP['Белый']).cls; }
function getIconBorderColor(color) { return (COLOR_MAP[color] || COLOR_MAP['Белый']).border; }

// ---------- Роли и права ----------

function isModerator() { return currentRole === 'Модератор' || currentRole === 'Админ'; }
function isAdmin() { return currentRole === 'Админ'; }
function isGuest() { return currentRole === 'Гость'; }

function getRoleBadge(role) {
    if (!role) return '';
    const icon = { 'Админ': '👑', 'Модератор': '🛡', 'Игрок': '', 'Гость': '👁' }[role] || '';
    const cls = role === 'Админ' ? 'status-rejected'
              : role === 'Модератор' ? 'status-pending'
              : 'status-approved';
    return ' <span class="status-badge ' + cls + '">' + (icon ? icon + ' ' : '') + escapeHtml(role) + '</span>';
}

// ---------- Toast-уведомления ----------

// Ключевые стили заданы инлайном: toast работает, даже если style.css не подгрузился
function showToast(text, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const colors = {
        success: 'var(--success, #10b981)',
        error: 'var(--danger, #ef4444)',
        auction: 'var(--gold, #eab308)',
        system: 'var(--accent, #4f8ef7)'
    };
    const c = colors[type] || colors.system;
    const t = document.createElement('div');
    t.setAttribute('style',
        'max-width:320px;padding:10px 14px;margin-top:6px;border-radius:8px;font-size:12px;line-height:1.4;' +
        'background:var(--bg-panel,#141926);border:1px solid ' + c + ';color:var(--text-main,#e8ecf4);' +
        'box-shadow:0 4px 16px rgba(0,0,0,0.35);transition:opacity 0.3s;');
    t.innerText = text;
    container.appendChild(t);
    setTimeout(function() {
        t.style.opacity = '0';
        setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 300);
    }, 3500);
}

// ---------- Звуковые сигналы ----------

let _audioCtx = null;

function playNotificationSound(type) {
    try {
        if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const freqs = {
            success: [660, 880],
            error: [330, 220],
            auction: [880, 660],
            system: [520]
        };
        const seq = freqs[type] || freqs.system;
        let t = _audioCtx.currentTime;
        for (const f of seq) {
            const o = _audioCtx.createOscillator();
            const g = _audioCtx.createGain();
            o.type = 'sine';
            o.frequency.value = f;
            g.gain.setValueAtTime(0.08, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
            o.connect(g); g.connect(_audioCtx.destination);
            o.start(t); o.stop(t + 0.15);
            t += 0.12;
        }
    } catch (e) { /* звук не критичен */ }
}

// ---------- Файлы: чтение и сжатие ----------

// Читает изображение, при необходимости уменьшает до maxSize по большей
// стороне и возвращает Promise с dataURL (JPEG 85%)
function fileToDataUrl(file, maxSize) {
    return new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.onerror = function() { reject(new Error('Не удалось прочитать файл')); };
        reader.onload = function() {
            const img = new Image();
            img.onerror = function() { reject(new Error('Не удалось прочитать изображение')); };
            img.onload = function() {
                let w = img.width, h = img.height;
                if (maxSize && (w > maxSize || h > maxSize)) {
                    const scale = maxSize / Math.max(w, h);
                    w = Math.round(w * scale);
                    h = Math.round(h * scale);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', 0.85));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

// ---------- Выбор экипировки ----------

// Возвращает { id, enh, item, name } для слота или null
function getSelectionInfo(selections, section, fallbackLabel) {
    const v = selections && selections[section];
    if (v === null || v === undefined) return null;
    const id = typeof v === 'object' ? v.id : v;
    const enh = typeof v === 'object' ? (Number(v.enh) || 0) : 0;
    const item = allItems.find(function(x) { return Number(x.id) === Number(id); });
    return {
        id: id,
        enh: enh,
        item: item || null,
        name: item ? item.name : (fallbackLabel || ('предмет #' + id))
    };
}
