# Публикация RF ONLINE NEXT v18 TEST 38 в GitHub

Полная локальная сборка подготовлена, но текущий GitHub-коннектор не умеет импортировать готовый ZIP как дерево репозитория. Чтобы не создавать в GitHub неполную или сломанную копию, в архив включён скрипт `tools/publish-github-preview.ps1`, который загружает все исходники одним коммитом в отдельную ветку.

## Один запуск на Windows

1. Распакуйте `RF-ONLINE-NEXT-v18-TEST-38-PREVIEW.zip` в отдельную папку.
2. Установите Git for Windows и войдите в GitHub через Git Credential Manager.
3. Откройте PowerShell в папке `rf18_work`.
4. Выполните:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\tools\publish-github-preview.ps1
```

Скрипт клонирует текущий `main` в новую временную папку, создаёт `v18-test38-preview`, копирует `index.html`, `css`, `js`, `backend`, `gas`, `docs`, `tests`, `tools` и документацию, создаёт коммит и отправляет только эту ветку. Ветка `main` не изменяется и не сливается.

Если ветка `v18-test38-preview` уже существует, скрипт остановится и не будет её перезаписывать.

## Как посмотреть сайт через GitHub Pages

После отправки ветки откройте GitHub → Settings → Pages → Build and deployment:

- Source: Deploy from a branch
- Branch: `v18-test38-preview`
- Folder: `/ (root)`

Сохраните настройки и откройте URL Pages, который покажет GitHub.

## Что будет видно в preview

Полный интерфейс v18 TEST 38, стили и клиентские модули. Пока `SCRIPT_URL_BASE` оставлен placeholder, интерфейс показывает предупреждение о предпросмотре и API-запросы завершаются локально с `BACKEND_NOT_CONFIGURED`. Это намеренно: предоставленный `/exec` не привязан автоматически, пока не подтверждено, что это отдельный тестовый сервер с отдельной копией таблицы.

Для включения функций сначала разверните пакет `gas/` в новом Apps Script проекте, привязанном к отдельной копии Google Sheets, затем укажите тестовый URL `/exec` в `js/config.js` и повторно опубликуйте ветку. Не вставляйте URL production-сервера в публичную preview-ветку.
