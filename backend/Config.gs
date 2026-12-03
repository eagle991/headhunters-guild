// ===================================================================
// 🌌 RF ONLINE NEXT v18.0-test38 — ПОЛНЫЙ BACKEND
// ===================================================================

const SHEET_ID = 'REPLACE_WITH_TEST_SPREADSHEET_ID';
const GUEST_ROLE = 'Гость';
const APP_VERSION = '18.0-test38';
const GUILD_INACTIVE_DAYS = 30;

const DEFAULT_SKILLS = ['Акт.нав.IV','Акт.нав.V','Акт.нав III','Пос.нав.III','Акт.нав.VI','Пас.нав.I','Толерант. к боли','Ясный разум','Мастер оружия','Несокрушимость','Мастер на все руки','Кровавая ярость','Троица'];
const DEFAULT_EQUIPMENT_SECTIONS = ['Оружие','Шея','Грудь','Штаны','Колени','Венец','Серьга','Ожерелье','Браслет','Кольцо','Привод','Звездочет','Руки','Биокостюм','Ровер','Материал'];

const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'Первая кровь', desc: 'Выиграть первый аукцион', icon: '🩸', reward: 100 },
  { id: 'collector', name: 'Коллекционер', desc: 'Собрать 10 разных предметов', icon: '📦', reward: 500 },
  { id: 'veteran', name: 'Ветеран', desc: '30 дней в игре', icon: '🎖️', reward: 1000 },
  { id: 'rich', name: 'Богач', desc: 'Накопить 10000 DKP', icon: '💰', reward: 500 },
  { id: 'master_equip', name: 'Мастер экипировки', desc: 'Заполнить все 15 слотов', icon: '⚔️', reward: 2000 },
  { id: 'win_streak', name: 'Серия побед', desc: 'Выиграть 5 аукционов подряд', icon: '🔥', reward: 1500 },
  { id: 'social', name: 'Душа компании', desc: 'Добавить 10 друзей', icon: '👥', reward: 300 },
  { id: 'daily_7', name: 'Недельная серия', desc: 'Заходить 7 дней подряд', icon: '📅', reward: 700 },
  { id: 'daily_30', name: 'Месячная серия', desc: 'Заходить 30 дней подряд', icon: '🗓️', reward: 3000 },
  { id: 'top_10', name: 'В десятке', desc: 'Попасть в топ-10 по БМ', icon: '🏆', reward: 1000 },
  { id: 'top_3', name: 'Призёр', desc: 'Попасть в топ-3 по БМ', icon: '🥉', reward: 2000 },
  { id: 'top_1', name: 'Чемпион', desc: 'Стать №1 по БМ', icon: '🥇', reward: 5000 },
  { id: 'event_10', name: 'Активист', desc: 'Посетить 10 мероприятий', icon: '🎯', reward: 500 },
  { id: 'event_50', name: 'Завсегдатай', desc: 'Посетить 50 мероприятий', icon: '🎪', reward: 2000 },
  { id: 'shopper', name: 'Шопоголик', desc: 'Купить 5 предметов', icon: '🛍️', reward: 800 },
  { id: 'guild_founder', name: 'Основатель', desc: 'Создать гильдию', icon: '🏰', reward: 2000 },
  { id: 'guild_member', name: 'Братство', desc: 'Вступить в гильдию', icon: '🤝', reward: 500 }
];

const COSMETICS = [
  { id: 'frame_fire', name: 'Рамка "Огонь"', price: 500, type: 'frame', icon: '🔥' },
  { id: 'frame_ice', name: 'Рамка "Лёд"', price: 500, type: 'frame', icon: '❄️' },
  { id: 'frame_gold', name: 'Рамка "Золото"', price: 1500, type: 'frame', icon: '👑' },
  { id: 'frame_rainbow', name: 'Рамка "Радуга"', price: 3000, type: 'frame', icon: '🌈' },
  { id: 'nick_glow', name: 'Сияние ника', price: 2000, type: 'effect', icon: '✨' },
  { id: 'title_conqueror', name: 'Титул "Покоритель"', price: 3000, type: 'title', icon: '⚔️' },
  { id: 'title_legend', name: 'Титул "Легенда"', price: 10000, type: 'title', icon: '🌟' },
  { id: 'title_rich', name: 'Титул "Богач"', price: 5000, type: 'title', icon: '💎' },
  { id: 'avatar_custom', name: 'Свой аватар', price: 1000, type: 'avatar', icon: '🎭' }
];

const AUCTIONS_HEADERS = ['ID','ItemName','ItemSection','ItemTier','ItemColor','ItemEnhancement','IsPrime','IsBoss','StartPrice','CurrentBid','CurrentBidder','StartTime','EndTime','Status','CreatedBy','AllowedPlayers','MinAttendance','PriorityOnly','DateCreated','ItemKey','AuctionNumber','ItemGiven','ExtensionsCount','AuctionType','CraftItems','TargetSkill'];

