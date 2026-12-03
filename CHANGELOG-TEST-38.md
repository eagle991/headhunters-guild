# CHANGELOG — RF ONLINE NEXT v18 TEST 38

**База:** `RF-ONLINE-NEXT-v18-TEST-37(1).zip` (TEST 37 сохранён отдельно и не перезаписывался)

## Добавлено
- `gas/` — отдельный безопасный пакет Apps Script: 70 серверных `.gs`-модулей, манифест с Advanced Sheets API и инструкция импорта в новый тестовый проект.
- `tests/version-markers.cjs` — проверка синхронности frontend/backend/HTML/release version markers и безопасного preview-режима.
- `tests/browser-smoke.py` — обновлён для запуска реального Chromium с подменой только тестового API endpoint; live API и внешняя сеть заблокированы.
- Preview banner в `index.html` и fail-closed guard в `js/api.js`: пока `SCRIPT_URL_BASE` — placeholder, запросы не уходят на несуществующий endpoint; интерфейс показывает, что backend не подключён.
- `tests/v18-financial-concurrency-load.cjs` — воспроизводимая локальная проверка 50 перекрывающихся ставок и критических финансовых сценариев.
- `docs/TEST-38-RESULTS.txt` — результаты и ограничения локального concurrency-теста.
- `docs/LIVE-ACCEPTANCE-PLAN-RU.md` — порядок реальной миграции и нагрузки на отдельной Google Sheets.

## Исправлено в подготовке preview
- Подвал сайта и release HTML исправлены с устаревшего `v18.0-test36` на `v18.0-test38`.
- Документация развёртывания исправлена: в backend 70 `.gs`-модулей, а не 52.

## Проверено
- 50 ставок на один аукцион; возврат перебитых резервов; точный повтор; отмена и возврат последнего резерва.
- Начисление DKP за рейд; автоматический штраф; однократный возврат штрафа.
- Защита от пересечения API с `autoCloseGuildAuctions`, `sendGuildAuctionReminders`, `autoApplyGuildPenalties`.
- Повторная безопасность фонового закрытия лотов и напоминаний.
- Полный локальный набор: 85/85 Node.js тестов; browser smoke script подготовлен, но не выполнен в текущей среде из-за блокировки loopback Chromium; 70 backend-модулей, 22 frontend-модуля; release byte parity.

## Версия
- Frontend/backend: `18.0-test38`.
- Функциональная логика backend в TEST 38 не менялась; изменён version marker для синхронной тестовой сборки.

## Ограничения
- Тесты используют локальные mocks. Реальный Google Apps Script, Google Sheets API, квоты, тайминги, миграция, браузер и OCR не проверялись.
- Развёртывать только на отдельной тестовой копии Google Sheets и отдельном Apps Script проекте. Рабочую базу не затрагивать.
