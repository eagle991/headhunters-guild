# GitHub preview — RF ONLINE NEXT v18 TEST 38

Preview branch: `v18-test38-preview` (separate from `main`).

This branch contains the complete v18 TEST 38 frontend, backend source, local tests, deployment docs and a separate `gas/` import folder. The default branch `main` is not overwritten by the preview.

## Previewing the interface

Enable GitHub Pages for branch `v18-test38-preview`, folder `/ (root)`, in repository Settings → Pages. Then open the Pages URL shown by GitHub. The interface is previewable, but backend calls remain disabled until a dedicated TEST Apps Script deployment URL is configured in `js/config.js`. Do not point this branch at an unverified production `/exec` URL.

## What is not live-verified

- Google Sheets copy and live data schema
- Apps Script Web App deployment and access settings
- live concurrent execution, Apps Script quotas and actual trigger runs
- browser/OCR acceptance on actual devices and game screenshots

Use only a disposable test spreadsheet and a new standalone Apps Script project. See `gas/README-RU.md`, `START-HERE-RU.md`, `docs/DEPLOYMENT-RU.md` and `docs/LIVE-ACCEPTANCE-PLAN-RU.md`.
