## TEST 37 — индекс истории DKP

Добавлен `backend/GuildDkpHistoryIndex.gs`. Схема `GuildDkpHistoryArchiveIndex` содержит компактные страницы до 100 указателей, ключ аккаунта `GuildID|AccountUUID`, диапазон offset и JSON-список `[offset,rowNumber,count]`. `GuildDkpHistory.gs` сначала ищет страницы через `TextFinder`, затем проверяет владельца/offset выбранных строк архива и читает только нужные payload. Если у старого аккаунта индекс ещё не построен, используется совместимый legacy fallback.

Архивные фрагменты и индексные указатели добавляются/обновляются вместе с балансом в одном `batchUpdate`. Миграция существующего индекса выполняется отдельно через `previewGuildDkpArchiveIndexV18` / `prepareGuildDkpArchiveIndexV18` под режимом обслуживания.

---

## TEST 36 — постраничный DKP

`GuildDkpHistory.gs` предоставляет `guildDkpHistoryPageRead_`; `GuildLegacyBridge.gs` возвращает страницу личной истории с серверным курсором; `js/dkp.js` добавляет кнопку «Загрузить ещё» и защищает экран от устаревших ответов. Схема архива не изменилась. Чтение метаданных пока O(число архивных фрагментов), а операции, требующие полной истории, остаются полными.

# RF ONLINE NEXT v17.20 FINAL MODULAR

Сервер RC43 разделён на 47 файлов, 304 функции сохранены. Единственное изменение исполняемого текста — удалён стартовый console.log, чтобы не зависеть от порядка инициализации файлов. Клиентская часть не изменена. Старый монолит не включён.

## Установка
1. Создайте копию таблицы и отдельный проект Apps Script с V8.
2. Создайте в нём все 47 файлов из backend/ (или release/backend/), по одному экземпляру. Замените содержимое стандартного Code.gs новым коротким Code.gs. Не добавляйте старый монолит. Не создавайте отдельные проекты для модулей.
3. Укажите ID тестовой таблицы в Config.gs. Настройте свойства и расширенный сервис Sheets согласно DEPLOYMENT-RU.md.
4. Разверните одно веб-приложение, укажите URL в js/config.js клиентского комплекта и опубликуйте только frontend.
5. Выполните TESTING-RU.md. Не заменяйте рабочую версию до приёмки.

40 локальных наборов тестов, включая загрузку модулей в трёх порядках. Разделение не является измеренным ускорением. Реальная среда Apps Script и браузер не проверены. Ограничения RC43 остаются в силе.

## Файлы сервера
- `Accounts.gs` — 136 строк
- `Achievements.gs` — 333 строк
- `ActionLog.gs` — 34 строк
- `Analytics.gs` — 183 строк
- `Announcements.gs` — 94 строк
- `Attendance.gs` — 148 строк
- `AuctionBids.gs` — 204 строк
- `AuctionCompletion.gs` — 273 строк
- `AuctionEditApi.gs` — 39 строк
- `AuctionEditJournal.gs` — 106 строк
- `AuctionHistory.gs` — 201 строк
- `AuctionPriceEdit.gs` — 78 строк
- `AuctionPriorities.gs` — 266 строк
- `AuctionRecovery.gs` — 101 строк
- `AuctionSettings.gs` — 40 строк
- `AuctionSubscriptions.gs` — 61 строк
- `AuctionWinnerEdit.gs` — 82 строк
- `Auctions.gs` — 306 строк
- `Auth.gs` — 148 строк
- `Background.gs` — 59 строк
- `Code.gs` — 12 строк
- `Config.gs` — 46 строк
- `DkpBalances.gs` — 195 строк
- `DkpRequests.gs` — 342 строк
- `Equipment.gs` — 200 строк
- `EventCoefficients.gs` — 75 строк
- `Events.gs` — 130 строк
- `GuildEconomy.gs` — 484 строк
- `GuildInvitations.gs` — 329 строк
- `GuildMaintenance.gs` — 460 строк
- `GuildRoles.gs` — 175 строк
- `Guilds.gs` — 500 строк
- `Icons.gs` — 243 строк
- `Info.gs` — 60 строк
- `Maintenance.gs` — 20 строк
- `Notifications.gs` — 129 строк
- `Penalties.gs` — 222 строк
- `Players.gs` — 171 строк
- `Queue.gs` — 258 строк
- `Reports.gs` — 306 строк
- `Router.gs` — 264 строк
- `Screenshots.gs` — 59 строк
- `Security.gs` — 169 строк
- `Skills.gs` — 154 строк
- `Social.gs` — 268 строк
- `Timers.gs` — 174 строк
- `Utils.gs` — 348 строк
