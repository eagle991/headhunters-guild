# RF ONLINE NEXT v18 — TEST 38

**Статус:** тестовая сборка, не FINAL. Версия frontend/backend: `18.0-test38`.

TEST 38 сохраняет индекс архивной истории DKP из TEST 37 и добавляет локальную регрессию финансовой конкуренции: 50 ставок, выдачу DKP за рейд, удержания и возвраты, штрафы и фоновые триггеры. Runtime-финансовая логика в этом проходе не менялась; добавлен воспроизводимый тест на mocks.

- 70 серверных GS-модулей.
- 22 клиентских JS-модуля.
- 85 локальных Node.js тестов; browser smoke script подготовлен, но в текущей среде не запущен из-за блокировки loopback Chromium.
- Готовый импортируемый пакет Apps Script: `gas/` (70 `.gs` файлов + `appsscript.json`).
- При незаполненном `SCRIPT_URL_BASE` сайт работает как безопасный предпросмотр интерфейса и не отправляет API-запросы.
- Полный порядок установки и миграции: `START-HERE-RU.md` и `docs/DEPLOYMENT-RU.md`.
- Журнал изменений: `CHANGELOG-TEST-38.md`.
- Результаты TEST 38: `docs/TEST-38-RESULTS.txt`.
- Инструкция предпросмотра GitHub Pages: `docs/GITHUB-PREVIEW-RU.md`.
- Публикация полного исходного дерева в отдельную GitHub-ветку: `docs/GITHUB-PUBLISH-RU.md` и `tools/publish-github-preview.ps1`.
- План реальной приёмки на отдельной Google Sheets: `docs/LIVE-ACCEPTANCE-PLAN-RU.md`.
- Незавершённые задачи: `docs/REMAINING-RU.md`.

**Важно:** все тесты используют локальные mock Google Sheets/DOM. Синтетические тесты истории и конкуренции не измеряют квоты и задержки реального Google Apps Script. Рабочая база не изменялась. Развёртывать только на отдельной копии Google Sheets.
