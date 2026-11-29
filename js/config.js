// ============================================================
// ⚙️ КОНФИГУРАЦИЯ RF ONLINE NEXT v18.0
// ============================================================

const APP_VERSION = '18.0';
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwZ2np1XdgdFSsZfAN4FfIOAooR8pKchjjgWE3Oug22c6UcmasKIBMAikWrbmBefSa8/exec?v=' + APP_VERSION + '&_t=' + Date.now();

const TOKEN_KEY = 'rf_token';          // ключ сессии: localStorage (запомнить) или sessionStorage
const NOTIFICATION_POLL_INTERVAL = 20000;

// ============================================================
// 🌍 ГЛОБАЛЬНОЕ СОСТОЯНИЕ
// ============================================================

let currentUser = null;   // заполняет ТОЛЬКО restoreSession()/handleAuth() после ответа сервера
let currentRole = null;   // приходит с сервера, клиенту не доверяем для решений

// Данные игрока
let myPlayerData = null;
let myPlayerSkills = null;
let myPlayerItems = null;
let myDkpData = null;

// Справочники
let allSkills = [];
let allItems = [];
let equipmentSections = [];
let allEvents = [];

// Экипировка
let currentEquipmentSection = null;
let playerItemSelections = {};
let currentAdminItemSection = null;

// Скриншоты и OCR
let uploadedScreenshots = [];
let recognizedNicks = [];
let allRegisteredNicks = [];
let matchedNicksMap = {};
let characterScreenshots = { 1: null, 2: null };
let parsedCharacterStats = {};
let lastRecognizedText = { 1: '', 2: '' };

// Аукционы
let countdownInterval = null;
let currentAuctionItems = [];
let recentAuctionHistory = [];
let bidCooldownInterval = null;
let auctionEndInterval = null;

// Уведомления
let lastNotificationCount = 0;
let notificationPollingInterval = null;
let knownNotificationIds = new Set();

// Редактирование
let currentEditDkpEntry = null;
let currentEditAuctionId = null;

// Топы
let currentTopType = { publicTopList: 'bm', mainTopList: 'bm' };

// Гильдии
if (typeof window !== 'undefined') {
    window._myGuild = null;
    window._allQueueItems = [];
    window._currentGuildInfo = null;
}

// Проверка роли — единственная функция, которую использует интерфейс.
// Реальные права проверяет сервер на каждом запросе; здесь — только скрытие кнопок.
function isAdmin()    { return currentRole === 'Админ'; }
function isModerator(){ return currentRole === 'Админ' || currentRole === 'Модератор'; }
function isGuest()    { return currentRole === 'Гость'; }
