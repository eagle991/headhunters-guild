"""Real headless Chromium against local static site + strictly mocked API.
Run from project root: python tests/browser-smoke.py (Playwright and Chromium required).
No live credentials, Sheets, network requests or OCR models are used.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
import re
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
VERSION = re.search(r"const APP_VERSION = '([^']+)'", (ROOT/'js/config.js').read_text()).group(1)
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), headless=True, args=['--no-sandbox'])
        print('Chromium', browser.version)
        context = browser.new_context(viewport={'width': 1440, 'height': 1000})
        mode = 'inactive'
        requests = []
        errors = []
        dialogs = []
        announcements = [{'id':'fixture-a','title':'Fixture announcement','message':'<img src=x onerror=alert(1)>','type':'info','createdBy':'FixtureAdmin','date':'01.12.2026','active':True}]
        def route(r):
            req=r.request; u=urlparse(req.url)
            if u.netloc!=urlparse(base).netloc:
                r.abort();return
            if req.method=='GET' and u.path=='/js/config.js':
                config=(ROOT/'js/config.js').read_text().replace(
                    "const SCRIPT_URL_BASE = 'REPLACE_WITH_TEST_APPS_SCRIPT_URL';",
                    "const SCRIPT_URL_BASE = '" + base + "/REPLACE_WITH_TEST_APPS_SCRIPT_URL';"
                )
                r.fulfill(status=200,content_type='application/javascript',body=config);return
            if req.method=='GET':r.continue_();return
            assert req.method=='POST' and u.path=='/REPLACE_WITH_TEST_APPS_SCRIPT_URL'
            data=json.loads(req.post_data);requests.append(data)
            assert data['clientVersion']==VERSION
            action=data['action']
            if action=='getVersion':
                assert data['sessionToken'] is None
                if mode=='inactive':res={'success':False,'code':'RUNTIME_NOT_READY','message':'Fixture: site not activated'}
                elif mode=='maintenance':res={'success':False,'code':'MIGRATION_MAINTENANCE','message':'Fixture: maintenance'}
                elif mode=='mismatch':res={'success':True,'version':'17.20'}
                else:res={'success':True,'version':VERSION}
            elif action=='login':
                assert mode=='ready' and data['nickname']=='FixtureAdmin'
                res={'success':True,'role':'Админ','sessionToken':'fixture-session','message':'Fixture login'}
            elif action=='sessionInfo':
                assert mode=='ready' and data['sessionToken']=='fixture-session'
                res={'success':True,'nickname':'FixtureAdmin','role':'Админ'}
            elif action=='getSiteFeatures':res={'success':True,'features':[{'name':'announcements','enabled':True}]}
            elif action in ('getAnnouncements','getAllAnnouncements'):res={'success':True,'announcements':announcements}
            elif action=='createAnnouncement':
                assert data['sessionToken']=='fixture-session';announcements.insert(0,{'id':'fixture-new','title':data['title'],'message':data['message'],'type':data['type'],'createdBy':'FixtureAdmin','date':'03.12.2026','active':True});res={'success':True,'message':'Created'}
            elif action=='editAnnouncement':
                assert data['sessionToken']=='fixture-session';a=next(x for x in announcements if x['id']==data['id']);a.update(title=data['title'],message=data['message'],type=data['type']);res={'success':True,'message':'Edited'}
            elif action=='deleteAnnouncement':
                assert data['sessionToken']=='fixture-session';announcements[:]=[a for a in announcements if a['id']!=data['id']];res={'success':True,'message':'Deleted'}
            elif action=='getMyGuild':res={'success':True,'inGuild':False}
            elif action=='getNotifications':res={'success':True,'notifications':[],'unreadCount':0}
            elif action=='getGuilds':res={'success':True,'guilds':[]}
            elif action=='getAllPlayers':res={'success':True,'players':[]}
            else:res={'success':False,'message':'Fixture: unrelated API not exercised'}
            r.fulfill(json=res)
        context.route('**/*',route)
        page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        def dialog(d):dialogs.append(d.message);d.accept()
        page.on('dialog',dialog)
        page.goto(base+'/index.html');expect(page.locator('#publicScreen')).to_be_visible()
        assert page.evaluate('APP_VERSION')==VERSION
        assert page.evaluate("typeof loadAnnouncements === 'function'")
        # Every local JS module actually loaded, not just syntax-checked.
        expected_scripts=len(list((ROOT/'js').glob('*.js')))
        assert page.evaluate("Array.from(document.scripts).filter(s=>s.getAttribute('src')?.startsWith('js/')).length")==expected_scripts
        page.evaluate("localStorage.setItem('rf_session_token','fixture-session')")
        for state in ('inactive','maintenance','mismatch'):
            mode=state;requests.clear();page.reload();page.wait_for_function("document.readyState === 'complete'")
            page.wait_for_timeout(250)
            expect(page.locator('#publicScreen')).to_be_visible()
            assert page.evaluate("localStorage.getItem('rf_session_token')")=='fixture-session',state
            assert requests and all(x['action']=='getVersion' for x in requests),(state,requests)
            print('PASS startup blocked and session retained:',state)
        mode='ready';page.evaluate("localStorage.removeItem('rf_session_token')");page.reload();expect(page.locator('#publicScreen')).to_be_visible()
        page.locator('.login-link').click();expect(page.locator('#authScreen')).to_be_visible()
        page.locator('#loginNick').fill('FixtureAdmin');page.locator('#loginPass').fill('fixture-password');page.locator('#loginBtn').click();expect(page.locator('#mainScreen')).to_be_visible(timeout=10000)
        expect(page.locator('#playerNick')).to_have_text('FixtureAdmin')
        expect(page.locator('#announcementsBlock')).to_contain_text('Fixture announcement')
        expect(page.locator('#announcementsBlock')).to_contain_text('<img src=x onerror=alert(1)>')
        assert page.locator('#announcementsBlock img').count()==0
        page.locator('#tabAdmin').click();page.locator('#tabAdminAnnouncements').click();expect(page.locator('#adminAnnouncementsContent')).to_be_visible()
        expect(page.locator('#adminAnnouncementsList')).to_contain_text('Fixture announcement')
        page.locator('#newAnnouncementTitle').fill('New fixture');page.locator('#newAnnouncementMessage').fill('Message fixture');page.locator('#newAnnouncementType').select_option('event');page.locator('#adminAnnouncementsContent .submit-btn').click();expect(page.locator('#adminAnnouncementsList')).to_contain_text('New fixture')
        card=page.locator('#adminAnnouncementsList > div').filter(has_text='New fixture');card.locator('.btn-edit').click();expect(page.locator('#editAnnouncementModal')).to_be_visible();page.locator('#editAnnouncementTitle').fill('Edited fixture');page.locator('#editAnnouncementModal .submit-btn').click();expect(page.locator('#editAnnouncementModal')).to_be_hidden(timeout=5000);expect(page.locator('#adminAnnouncementsList')).to_contain_text('Edited fixture')
        page.locator('#adminAnnouncementsList > div').filter(has_text='Edited fixture').locator('.btn-remove').click();expect(page.locator('#adminAnnouncementsList')).not_to_contain_text('Edited fixture')
        page.locator('#mainTabs [data-tab=home]').click();expect(page.locator('#announcementsBlock')).to_contain_text('Fixture announcement')
        print('PASS real DOM login, all local modules, admin announcement create/edit/delete, home carousel, escaped text')
        assert not errors,errors
        assert '1' not in dialogs,dialogs
        print('PASS no unhandled page errors; all nonlocal requests blocked; API responses mocked')
        context.close();browser.close()
finally:
    server.shutdown();server.server_close()
