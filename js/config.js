// ============================================================
// ⚙ КОНФИГУРАЦИЯ (v18)
// ============================================================

const APP_VERSION = '18.0';

// ⚠️ ВПИШИТЕ СЮДА URL вашего веб-приложения Apps Script:
// Развернуть → Новое развёртывание → Веб-приложение → скопировать URL
const SCRIPT_URL = 'https://script.google.com/macros/s/ВАШ_DEPLOYMENT_ID/exec';

// Интервал опроса уведомлений (мс)
const NOTIFICATION_POLL_INTERVAL = 60000;

// ---------- Глобальное состояние ----------

let currentUser = null;          // позывной текущего пользователя
let currentRole = null;          // роль: Админ / Модератор / Игрок / Гость

let myDkpData = null;            // { balance, history: [] }
let myPlayerData = null;         // данные кабинета
let myPlayerSkills = null;       // { status, skills: [] }
let myPlayerItems = null;        // { status, selections: {} }

let allItems = [];               // справочник предметов
let allSkills = [];              // справочник навыков
let equipmentSections = [];      // разделы экипировки

let playerItemSelections = {};   // черновик выбора экипировки
let currentEquipmentSection = null;

let currentAuctionItems = [];    // активные аукционы (кэш заморозки)

let eventTimersData = [];        // расписание мероприятий
// timerSettings объявляется в timers.js — здесь НЕ дублируем (иначе SyntaxError)

let characterScreenshots = { 1: null, 2: null };
let parsedCharacterStats = {};

let knownNotificationIds = new Set();
let lastNotificationCount = 0;

let currentTopType = {           // выбранные типы топов
    publicTopList: 'bm',
    mainTopList: 'bm'
};
