// ============================================================
// ⚙️ КОНФИГУРАЦИЯ RF ONLINE NEXT v17.20 (ЭТАП 2 — БЕЗ КЛЮЧЕЙ)
// ============================================================

const APP_VERSION = '17.20';
const SCRIPT_URL_BASE = 'https://script.google.com/macros/s/AKfycbwZ2np1XdgdFSsZfAN4FfIOAooR8pKchjjgWE3Oug22c6UcmasKIBMAikWrbmBefSa8/exec';
const SCRIPT_URL = SCRIPT_URL_BASE + '?v=' + APP_VERSION + '&_t=' + Date.now();
const NOTIFICATION_POLL_INTERVAL = 20000;

// ❌ ADMIN_KEY и MOD_KEY БОЛЬШЕ НЕТ НА КЛИЕНТЕ!
// Они хранятся в защищённом хранилище Google Apps Script (PropertiesService).
// Получить ключи можно только через функцию showSecretKeys() в редакторе Apps Script.

// ============================================================
// 🌍 ГЛОБАЛЬНОЕ СОСТОЯНИЕ
// ============================================================
let currentUser = null;
let currentRole = null;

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

// Иконки
let currentIconType = null;
let currentIconId = null;
let currentIconName = null;
let allProfessionIcons = {};
let allPlayersBioColors = {};

// Уведомления
let lastNotificationCount = 0;
let notificationPollingInterval = null;
let knownNotificationIds = new Set();

// Редактирование
let currentEditDkpEntry = null;
let currentEditAuctionId = null;

// Функции сайта
let siteFeatures = {};

// Топы
let currentTopType = { 'publicTopList': 'bm', 'mainTopList': 'bm' };

// Гильдии
if (typeof window !== 'undefined') {
    window._playerGuilds = {};
    window._myGuild = null;
    window._allQueueItems = [];
    window._currentDkpHistory = [];
    window.currentEditDkp = null;
    window.toastTimeout = null;
}

let guildEmblemBase64 = null;
let currentDkpMode = 'global';
let guildUploadedScreenshots = [];
let guildRecognizedNicks = [];

// Зум
let currentZoomLevel = 1;

console.log('%c🌌 RF ONLINE NEXT v' + APP_VERSION + ' (SECURE MODE — ЭТАП 2)', 'color: #10b981; font-size: 16px; font-weight: bold;');
console.log('%c✅ Конфигурация загружена (без секретных ключей)', 'color: #10b981; font-size: 12px;');
