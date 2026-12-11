// ============================================================
// 📖 СТРАНИЦА ИНФО
// ============================================================

const DEFAULT_INFO_CONTENT = '# 🌌 RF ONLINE NEXT — Полное руководство\n\nДобро пожаловать в глобальную систему управления гильдией пилотов!\n\n---\n\n## 🏠 ГЛАВНАЯ\nЕдиный рейтинг с 6 вкладками, карусель объявлений, статистика мероприятий.\n\n## 👤 КАБИНЕТ\nПерсональные данные, MMORPG-инвентарь с индивидуальными заточками, навыки с цветами, достижения, уровни, ежедневные бонусы.\n\n## 💰 DKP\nСистема управления очками лута с OCR-распознаванием ников.\n\n## 🔨 АУКЦИОН\n4 типа аукционов с системой приоритетов, кулдаун 5 минут, подписки на уведомления.\n\n## 📦 ОЧЕРЕДЬ\nПрямая выдача предметов администратором.\n\n## 📅 КАЛЕНДАРЬ\nВизуализация посещаемости мероприятий.\n\n## 👥 ИГРОКИ\nРейтинг всех игроков с возможностью сравнения.\n\n## 🏰 ГИЛЬДИИ\nСоздание гильдий (бесплатно), система ролей, казна DKP, приглашения, эмблемы, мероприятия гильдии.\n\n## 📊 АНАЛИТИКА\nДашборд администратора и статистика игрока.\n\n## ⚙ АДМИНКА\nПолный набор инструментов управления.\n\n---\n\n*Версия сайта: 18.0-test75*';

function handleGetInfoContent() {
  const sheet = getSheet('SiteInfo', ['Key', 'Content', 'UpdatedBy', 'UpdatedAt']);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === 'main_content') {
      return createResponse({
        success: true,
        content: values[i][1] || DEFAULT_INFO_CONTENT,
        updatedBy: values[i][2] || 'Система',
        updatedAt: values[i][3] ? new Date(values[i][3]).toLocaleString('ru-RU') : 'Никогда'
      });
    }
  }

  sheet.appendRow(['main_content', DEFAULT_INFO_CONTENT, 'Система', new Date()]);
  return createResponse({
    success: true,
    content: DEFAULT_INFO_CONTENT,
    updatedBy: 'Система',
    updatedAt: new Date().toLocaleString('ru-RU')
  });
}

function handleUpdateInfoContent(data) {
  const content = data.content;
  const adminName = data.adminName;

  if (data.role !== 'Админ') {
    return createResponse({ success: false, message: 'Только администратор может редактировать' });
  }

  if (typeof content!=='string'||!content.trim()||content.length>49000) {
    return createResponse({ success: false, message: 'Содержимое не может быть пустым' });
  }

  const sheet = getSheet('SiteInfo', ['Key', 'Content', 'UpdatedBy', 'UpdatedAt']);
  const values = sheet.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === 'main_content') {
      guildAtomicWrite_([guildCellUpdate_(sheet,i+1,2,[content,adminName||'Админ',new Date().toISOString()])]);
      found = true;
      break;
    }
  }

  if (!found) guildAtomicWrite_([guildAppendRequest_(sheet,['main_content',content,adminName||'Админ',new Date().toISOString()])]);
  return createResponse({ success: true, message: '✅ Страница ИНФО обновлена' });
}

