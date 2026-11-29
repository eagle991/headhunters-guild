// ============================================================
// ⚙️ КОНФИГУРАЦИЯ RF ONLINE NEXT v17.20
// ============================================================

const APP_VERSION = '17.20';
const SCRIPT_URL_BASE = 'https://script.google.com/macros/s/AKfycbwZ2np1XdgdFSsZfAN4FfIOAooR8pKchjjgWE3Oug22c6UcmasKIBMAikWrbmBefSa8/exec';
const SCRIPT_URL = SCRIPT_URL_BASE + '?v=' + APP_VERSION + '&_t=' + Date.now();
const ADMIN_KEY = 'ADMIN_SECRET_2026';
const MOD_KEY = 'MOD_SECRET_2026';
const NOTIFICATION_POLL_INTERVAL = 20000;

// GLM-4.6V-Flash (z.ai)
const GLM_API_KEY = '11a9288d6e4d460ab18fa6ae5949aa11.CX0RrXFoRZb7fkWb';
const GLM_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const GLM_MODEL = 'glm-4.6v-flash';

// Discord
const DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/1576542828203343903/dQEPY1-kc9-fSFvw5PJK7NpMZiXQ-r5OO_0QT3-sBPZVGNroIygnxGxTzUmQmNiXc4bC';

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

console.log('%c🌌 RF ONLINE NEXT v' + APP_VERSION, 'color: #2563eb; font-size: 16px; font-weight: bold;');
console.log('%c✅ Конфигурация загружена', 'color: #10b981; font-size: 12px;');
