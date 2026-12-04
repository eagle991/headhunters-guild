## TEST 38 — финансовая конкуренция и триггеры

- `node tests/v18-financial-concurrency-load.cjs`: 50 перекрывающихся ставок, возврат перебитых резервов, точный повтор операции, отмена лота, начисление DKP за рейд, автоматические штрафы, повторные и одновременные возвраты, однократные напоминания и закрытие лота триггером.
- Проверяется взаимное исключение API и фоновых задач через общий ScriptLock.
- Все проверки локальные и используют mocks; не измеряют реальное ожидание ScriptLock, Apps Script quotas, Sheets latency или browser UI. Для live проверки нужна отдельная копия Google Sheets.

---

## TEST 37 — DKP archive index and synthetic load

- `node tests/v18-dkp-history-index.cjs`: indexed lookup, owner/row revalidation, legacy fallback, atomic index update with archive rollover, cross-guild isolation.
- `node tests/v18-dkp-history-index-migration.cjs`: read-only preview, explicit confirmation, one-batch index build, repeat no-op, stale snapshot rejection, conflicting index blocked.
- `node tests/load-dkp-history.cjs`: synthetic 100k history / 5k chunks / 50 index pages; verifies bounded payload reads and no full archive metadata scan. Output includes elapsed local mock time for information only.
- Full suite: `for f in tests/*.cjs; do node "$f" || exit 1; done`.

These tests use mocks and do not measure live Google Sheets quotas, Apps Script latency or browser rendering.

---

## TEST 36

Новый `tests/v18-dkp-history-pagination.cjs`: newest-first страницы и курсоры, метаданные без загрузки всех JSON payload, выборочное чтение фрагментов, UUID/гильдейская изоляция, повреждённые/пропущенные фрагменты, bounded legacy API, кнопка «Загрузить ещё» и защита от запоздалого UI-ответа. См. `TEST-36-RESULTS.txt`. Локальные mock-тесты не подтверждают реальную скорость/квоты Apps Script.

## TEST 35

Новый `tests/v18-dkp-history-archive.cjs`: повторное архивирование длинной истории, атомарность, точный повтор после потери ответа, полное восстановление, чужая гильдия/UUID, перестановка строк, отсутствующие/дублирующиеся/осиротевшие фрагменты, проверка аудита. См. TEST-35-RESULTS.txt. Для реальной приёмки на копии базы проверить длинную историю при рейдах, торгах, штрафах, возвратах, наградах и казне, включая ограничения времени и размера запроса.

## TEST 34

77/77 локальных Node.js-скриптов. Новый `tests/v18-auction-operation-replay.cjs` проверяет атомарность квитанций, повтор после потери ответа, перебитую ставку, отменённый лот, конфликт параметров, миграционный аудит и клиентский повтор без пересчёта цены (mock). См. TEST-34-RESULTS.txt. Реальные Sheets, браузер и OCR не проверялись.

## TEST 33

76/76 локальных Node.js-скриптов. Новый `tests/v18-screenshot-storage.cjs` проверяет атомарное хранение фрагментов, старые записи, чужие/неполные/повторённые фрагменты, повтор сохранения, миграцию заголовков и клиентскую обработку отказа и запоздалого OCR. См. TEST-33-RESULTS.txt. Браузер и реальные Sheets/OCR не проверялись.

## TEST 32

75/75 локальных Node.js-скриптов, 1275 проверок центрального доступа; `tests/v18-guild-treasury.cjs` проверяет права, атомарную выдачу из казны, точный повтор, блокировку выхода и клиентскую форму. См. TEST-32-RESULTS.txt. Браузерный тест не запускался, приёмка Apps Script и OCR остаётся открытой.

## TEST 31

74/74 локальных Node.js-скрипта, включая tests/v18-guild-lifecycle.cjs. Повторная реальная попытка browser-smoke.py: ERR_BLOCKED_BY_ADMINISTRATOR. Приёмка браузера и Apps Script остаётся открытой. См. TEST-31-RESULTS.txt и TEST-31-BROWSER.txt.

# RF ONLINE NEXT v18 — TEST 29

**Статус:** тестовая сборка, не FINAL. Версия frontend/backend: `18.0-test29`. Только копия базы; рабочая база не изменялась.

## TEST 29 — подтверждение актуального плана миграции и защита записи каталога

Вместо ID таблицы в шести свойствах подтверждения теперь требуется точное поле `confirmation` из свежего предварительного отчёта. Старое подтверждение по ID больше не принимается. Сначала включите режим обслуживания и остановите все триггеры текущего проекта, другие проекты и развёртывания, а также ручное редактирование Sheets. После каждого этапа выполните повторный предварительный просмотр. Не копируйте подтверждение между этапами, версиями или базами.

| Предварительный просмотр | Свойство Script Properties | Применение |
|---|---|---|
| `previewGuildMigrationV18()` | `V18_SCHEMA_PREPARE_CONFIRM` | `prepareGuildMigrationV18()` |
| `previewGuildIdentityV18()` | `V18_UUID_PREPARE_CONFIRM` | `prepareGuildIdentityV18()` |
| `previewGuildAccountReferencesV18()` | `V18_ACCOUNT_REFERENCES_CONFIRM` | `prepareGuildAccountReferencesV18()` |
| `previewGuildCatalogReferencesV18()` | `V18_CATALOG_REFERENCES_CONFIRM` | `prepareGuildCatalogReferencesV18()` |
| `previewGuildHistoryReferencesV18()` | `V18_HISTORY_REFERENCES_CONFIRM` | `prepareGuildHistoryReferencesV18()` |
| `previewGuildLedgerReferencesV18()` | `V18_LEDGER_REFERENCES_CONFIRM` | `prepareGuildLedgerReferencesV18()` |

Для каждого этапа: убедитесь в `canApply=true`, проверьте данные и скопируйте поле `confirmation` целиком в соответствующее свойство. Затем выполните функцию применения. При наличии триггеров или изменении снимка в ходе предварительной проверки подтверждение не выдаётся. Применение повторяет проверки под ScriptLock и потребляет свойство перед пакетной записью. Если данные изменились между предварительным просмотром и применением, повторите просмотр и проверку; не подставляйте ID вручную. Этот порядок заменяет старые инструкции ниже о шести свойствах подтверждения.

- Для пяти этапов UUID учитываются значения и формулы соответствующих исходных листов, идентификаторы листов, версия и план. Для подготовки схемы учитываются структура, размеры, заголовки и формулы заголовков, идентификаторы листов, результат аудита и план добавления листов/столбцов; полное содержимое старых листов не хешируется на этом этапе. Снимки проверяются до и после формирования плана. В отчёт не включаются исходные ячейки. Это защита от устаревшего подтверждения, а не блокировка стороннего редактирования. Большие таблицы могут потребовать дополнительной проверки лимитов времени/памяти Apps Script.
- Новые заявки экипировки и их подтверждение требуют явный UUID предмета после подготовки UUID каталога. Сохранение и удаление иконок также требуют UUID; старые числовые ссылки по-прежнему доступны инструменту миграции. Сохранённая заявка с UUID относится к правильному предмету даже при перестановке строк.
- Кнопки редактирования иконок в каталоге используют идентификатор, сохранённый при отрисовке карточки, а не повторный поиск по номеру строки. Обработка файла фиксирует выбранный предмет; при смене окна до отправки операция отменяется. Запоздалый ответ предварительного просмотра не перезаписывает открытую карточку другого предмета. При удалении иконки обновляется правильный раздел.
- Локально пройдены все 73 Node.js-скрипта, в том числе новый `tests/v18-catalog-write-guards.cjs`, шесть обновлённых тестов миграции. Отчёт `docs/V18-TEST-RESULTS.txt`. Тесты Google Sheets/Apps Script используют имитацию, клиентские проверки — mock DOM. Браузерный сценарий в TEST 29 не запускался; в TEST 28 он был заблокирован политикой Chromium. Реальная приёмка, перенос старых рейдов/ставок/выдач, проверка OCR на игровых скриншотах и решение спорных записей остаются открытыми.

# TEST 28: локальная проверка

В корне проекта выполнить `node tests/v18-runtime-setup.cjs`, `node tests/v18-migration-maintenance.cjs`, `node tests/v18-announcements.cjs` и все остальные `tests/*.cjs`. Для сборки `node tools/build-release.cjs`. Текущие результаты — V18-TEST-RESULTS.txt.

Браузерный сценарий: `python tests/browser-smoke.py`, требуется установленный Playwright и Chromium (`CHROMIUM_PATH` при необходимости). Тест открывает локальную статическую страницу и использует имитацию API. Он должен проверить блокировку запуска, сохранение сессии, вход администратора, карусель, создание/изменение/удаление объявления. В текущей среде старт Chromium успешен, навигация заблокирована политикой браузера. Тест не засчитан как пройденный. Не использовать рабочие данные. Отдельно выполнить реальную приёмку GAS, Sheets, всех экранов и OCR.

---

# Тестовый стенд и приёмка RF ONLINE NEXT

## Развёртывание (только тест)
1. Сделайте резервную копию исходной таблицы и отдельную тестовую Google Sheets. Ограничьте доступ к обеим. Для стенда предпочтительны вымышленные аккаунты и данные; не публикуйте реальные пароли.
2. Создайте отдельный Apps Script, добавьте все .gs из backend/, в Config.gs замените SHEET_ID на ID тестовой таблицы. В свойствах скрипта задайте RF_ADMIN_KEY, RF_MOD_KEY, RF_PASSWORD_PEPPER (независимые случайные секреты, последний не менее 32 символов). Сохраните секреты защищённо.
3. Разверните тестовое веб-приложение с выполнением от владельца. Если нужен анонимный доступ для GitHub Pages, учитывайте, что API становится публично достижимым; используйте только синтетические данные. Скопируйте URL /exec в SCRIPT_URL_BASE в js/config.js.
4. В отдельном репозитории опубликуйте только index.html, css/ и js/. Не публикуйте backend, таблицу, секреты и резервные копии. Проверьте в инструментах браузера, что запросы идут исключительно к тестовому URL.
5. Локально из корня проекта: `for f in tests/*.cjs; do node "$f" || exit 1; done` (Node 18+).

## Матрица ручной приёмки
Все пункты ниже НЕ выполнены в реальном браузере. Сравнивайте с исходной версией на отдельной копии данных; фиксируйте ожидаемый и фактический результат, роль, браузер и состояние таблицы до/после.

| Раздел | Сценарий | Критерий |
|---|---|---|
| Публичный экран | Без входа, рейтинги, темы | Нет закрытых данных; внешний вид совпадает |
| Аккаунты | Старый текстовый и числовой пароль, регистрация, выход | Вход работает; миграция один раз; старый токен отозван |
| Роли | Гость, игрок, модератор, админ | Разрешённые действия работают, запрещённые отклоняет сервер |
| Персонаж | Создание, изменение, одобрение | Данные и рейтинг совпадают |
| Навыки и экипировка | Выбор, усиление, редактирование, одобрение | Сохранение и расчёты совпадают |
| OCR | Валидный скриншот, большой файл, ошибка | Распознавание и ручная корректировка работают |
| DKP | Заявка, одобрение, отказ, ручное изменение, история | Баланс и история согласованы; повторное одобрение отклонено |
| Аукцион | Ставка, кулдаун, отмена, завершение, удаление | Нет повторного списания; коэффициенты совпадают |
| Гильдии | Создание, приглашение, выход, офицер, лидер | Права и членство проверены, чужие действия отклонены |
| Гильдейские DKP | Заявка, ручное начисление, история | ID гильдии не меняется, баланс корректен |
| Очередь | Создание, выдача, удаление | Нет дублей при двойном клике |
| Бонусы | Получение, повтор, отсутствие баланса | Награда один раз, серия корректна |
| Таймеры и календарь | Истечение, повтор, посещаемость | Нет лишних интервалов, даты совпадают |
| Уведомления | Чтение, удаление, смена аккаунта | Нет чужих уведомлений |
| Администрирование | Настройки, блокировка, справочники | Проверка прав на сервере |
| Аналитика и инфо | Загрузка, сравнение, редактирование | Данные и отображение совпадают |
| Сеть | Обрыв при записи, два браузера одновременно | Нет ложного успеха; проверить частичные записи вручную |

## Откат
На стенде отключите новую публикацию, верните прежние frontend/backend и восстановите исходную копию таблицы. Не подключайте старый сервер к таблице с мигрировавшими паролями. В рабочей среде восстановление снимка уничтожит изменения после снимка; требуется окно обслуживания и отдельный план сверки/переноса этих изменений. Не выполняйте автоматический откат рабочей базы. До публикации обязательны полный аудит прав, защита от перебора паролей, проверка частичных записей и реальные браузерные тесты.

### Stage 20
Check auction settings at limits (days 1/365, repeat coefficient 1.1/10, count 2/20), event coefficient 0.1/10, invalid modes and lists. Verify a malformed active frozen bid blocks balance calculation rather than silently reducing the reservation. Check existing stored settings manually before deployment. No live Sheets test performed.

### Stage 21
Run `node tests/auction-debit.cjs`. In a disposable deployment simulate failure after the DKP write; verify retry does not debit again. Reconcile AuctionWins, AuctionHistory, AuctionBids and Auctions manually before reopening service. Never delete the debit marker merely to retry.

## Stage 22
Run `node tests/reconciliation.cjs`. In a test spreadsheet, run `auditAuctionReconciliation` in the Apps Script debugger and inspect the return value. No writes are performed. Repair remains manual.

### Stage 23
Run `node tests/reconciliation.cjs` from project root. Covers amount mismatch, winner mismatch, case-insensitive names and orphan references. Real Apps Script validation remains pending.

### Stage 24
Run `planAuctionRecovery()` in the Apps Script editor on a test copy. Verify proposals for missing records, and verify that damaged DKP history or conflicting winners suppress proposals. No writes are expected. The plan is a snapshot, not authorization to execute repairs.

### Stage 25
On a disposable copy, verify explicit confirmation, missing win restoration, repeated execution, unchanged DKP and rejection of active auctions. Review delivery history manually. Do not run on production before backup and acceptance testing.

## Stage 27
Run `node tests/auction-edit.cjs`. Verify unchanged completed auction succeeds, winner/amount changes and active auction edits fail without writes.

Stage 28: test previewAuctionEdit on a backup using explicit arguments; verify actual debit, both balances and final amount. No writes expected.

## Stage 29
Run node tests/auction-edit-journal.cjs. On a test deployment, prepare an intent twice, then try a conflicting amount. Verify only Script Properties change. Do not use as a financial execution mechanism.

Stage 30: validate a prepared intent, change a balance on a test copy, verify stale intent rejection; cancel with explicit confirmation and prepare again. No financial writes.

## Stage 32
On a test copy, simulate a successful batchUpdate followed by failure to save completed status. Run reconcileAuctionPriceEdit with the auction ID. Verify status completed and unchanged balances. Missing/conflicting markers must fail. Never retry an uncertain financial write automatically.

Stage 33: run auction-winner-execute.cjs. On a test copy verify both balances, unique auction_win, archived original debit, bid statuses and winner records. Do not retry an executing transfer after an uncertain API result. Manual reconciliation required.

Stage 34: on a test copy, simulate a successful winner transfer with journal left executing, then call reconcileAuctionWinnerEdit(id). Verify completed status and unchanged balances. Conflicting markers or bids must reject.

## Stage 35 acceptance
On a test copy enable Advanced Sheets; verify price edit, undelivered winner transfer, unauthorized request, uncertain response and reconciliation. Verify repeat corrections are blocked pending journal review.

## Этап 36
Проверить две последовательные корректировки одного аукциона на тестовой копии. Проверить архив RF_AUCTION_ARCHIVE_<operationId>, отказ при конфликте архива и при исчерпании квоты Script Properties.

## Этап 38
- Сравнение с оригиналом: 226 маршрутов и 541 статический ID сохранены, CSS идентичен. См. PARITY-REPORT.json.
- Проверить русские сообщения редактирования аукциона, отсутствие внутренних деталей при неожиданном сбое и предупреждение не повторять операцию.
- 34 локальных набора тестов пройдены. Реальные сценарии в браузере и Google Sheets не проверены.

### Stage 40
Run `node tests/session-revocation.cjs`. On a test database verify that old tokens remain invalid after ban/unban and deletion/re-registration, and that processed deletion requests cannot be replayed. Pending legacy deletion requests must be reviewed before deployment.

Stage 41: deletion-binding.cjs covers missing accounts, changed registration date, promoted target, legacy request and replay. Verify actual Sheets date roundtrip before deployment.

Stage 42: node tests/image-attributes.cjs; manually verify icons, guild emblems and screenshots in browser.

## Этап 43
Проверить отображение прежних изображений: HTTPS и растровые Base64 разрешены в 23 шаблонах; HTTP, SVG и относительные адреса отклоняются. Проверить остальные пути загрузки отдельно.
