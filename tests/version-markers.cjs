const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

(async () => {
  const expected = '18.0-test41';
  const frontend = fs.readFileSync('js/config.js', 'utf8');
  const backend = fs.readFileSync('backend/Config.gs', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  const releaseHtml = fs.readFileSync('release/frontend/index.html', 'utf8');
  const releaseBackend = fs.readFileSync('release/backend/Config.gs', 'utf8');
  const api = fs.readFileSync('js/api.js', 'utf8');
  const app = fs.readFileSync('js/app.js', 'utf8');

  assert.match(frontend, new RegExp("const APP_VERSION = ['\"]" + expected + "['\"]"));
  assert.match(backend, new RegExp("const APP_VERSION = ['\"]" + expected + "['\"]"));
  assert.match(html, new RegExp('v' + expected.replaceAll('.', '\\.')));
  assert.match(releaseHtml, new RegExp('v' + expected.replaceAll('.', '\\.')));
  assert.match(releaseBackend, new RegExp("const APP_VERSION = ['\"]" + expected + "['\"]"));
  assert.match(html, /id="backendPreviewNotice"/);
  assert.match(app, /previewNotice\.hidden =/);

  let networkCalls = 0;
  const context = {
    APP_VERSION: expected,
    SCRIPT_URL_BASE: 'REPLACE_WITH_TEST_APPS_SCRIPT_URL',
    SCRIPT_URL: 'REPLACE_WITH_TEST_APPS_SCRIPT_URL?v=' + expected,
    localStorage: { getItem: () => null },
    fetch: async () => { networkCalls++; throw new Error('network must not be called in preview mode'); },
    Response
  };
  vm.createContext(context);
  vm.runInContext(api, context);
  const versionResponse = await context.apiRequest({ action: 'getVersion' });
  assert.equal((await versionResponse.json()).code, 'BACKEND_NOT_CONFIGURED');
  const dataResponse = await context.apiRequest({ action: 'getAllPlayers' });
  assert.equal((await dataResponse.json()).code, 'BACKEND_NOT_CONFIGURED');
  assert.equal(networkCalls, 0, 'placeholder configuration must fail closed without network requests');

  console.log('Frontend, backend, HTML and release version markers agree; unconfigured preview fails closed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
