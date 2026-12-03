# RF ONLINE NEXT v18 TEST 38 — Apps Script package

В этой папке находятся 70 серверных `.gs`-модулей и `appsscript.json` с Advanced Google Sheets API v4. Пакет предназначен только для НОВОГО отдельного тестового Apps Script проекта и отдельной копии Google Sheets.

## Важно

- Не клонируйте и не перезаписывайте действующий Apps Script проект.
- Не используйте production spreadsheet ID.
- В `Config.gs` замените `REPLACE_WITH_TEST_SPREADSHEET_ID` на ID отдельной тестовой копии. Не коммитьте реальный ID обратно в публичный GitHub.
- В `appsscript.json` указан `Etc/UTC`; если расписание/форматирование должно следовать другому часовому поясу, поменяйте его до создания проекта.
- Включите Advanced Google Sheets API v4 в Apps Script Services и соответствующий Google Sheets API в связанном Google Cloud project.

## Создание нового тестового проекта через clasp

1. Установите Node.js и clasp: `npm install -g @google/clasp`.
2. Включите Apps Script API в настройках Google Account: https://script.google.com/home/usersettings.
3. Создайте отдельную копию Google Sheets и сохраните её ID.
4. В `Config.gs` этой папки замените только placeholder `SHEET_ID` на ID тестовой копии.
5. Выполните `clasp login`.
6. В этой папке выполните `clasp create --type standalone --title "RF ONLINE NEXT v18 TEST 38"`. Это создаст новый проект и `.clasp.json`; не подставляйте ID старого проекта.
7. Выполните `clasp push`.
8. В Apps Script Project Settings → Script properties задайте три независимых случайных секрета:
   - `RF_ADMIN_KEY` — не менее 16 символов;
   - `RF_MOD_KEY` — не менее 16 символов и не равен другим ключам;
   - `RF_PASSWORD_PEPPER` — не менее 32 символов и не равен другим ключам.
9. Включите Advanced Sheets API v4 и убедитесь, что проект авторизован на доступ к тестовой таблице.
10. Выполните только read-only migration audit/preview и следуйте `docs/DEPLOYMENT-RU.md` из корня репозитория. Не запускайте `prepare`/`apply`/`end maintenance`/установку триггеров без проверки свежего preview и отдельного согласования.
11. После успешной миграционной приёмки создайте Web App deployment с исполнением от владельца. Скопируйте URL `/exec` в `js/config.js` (только локально/в тестовой ветке, не в публичный production config).

## Обязательные свойства, которые НЕ задаются заранее

Подтверждения `V18_MAINTENANCE_START_CONFIRM`, `V18_MAINTENANCE_END_CONFIRM`, `V18_LEGACY_DKP_CONFIRM`, `V18_LEGACY_DISPOSITION_CONFIRM`, `V18_RUNTIME_TRIGGERS_CONFIRM` и подобные значения генерируются свежими функциями preview. Не придумывайте и не копируйте их из другого запуска/версии.
