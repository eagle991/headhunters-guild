// App-shell caching only. Never intercept or cache API, authorization, DKP or auction responses.
// Network-first prevents an old cached frontend replacing a newly published release.
const CACHE_NAME = 'rf-online-next-shell-test101-sync-71408a4f1c3233e7';
const SHELL = ['./', './index.html', './css/style.css', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './js/mobile.js', './js/ui-health-102.js'];
self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)));
    self.skipWaiting();
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('rf-online-next-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)))));
    self.clients.claim();
});
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    const isAppPage = request.mode === 'navigate';
    const isStatic = /\/(?:js\/[^/]+\.js|css\/[^/]+\.css|icons\/[^/]+\.png|manifest\.webmanifest)$/.test(url.pathname);
    if (!isAppPage && !isStatic) return;
    event.respondWith(fetch(request).then(response => {
        if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
        }
        return response;
    }).catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (isAppPage) return (await caches.match('./index.html')) || Response.error();
        return Response.error();
    }));
});

// Local reminder notifications (only with a user's explicit permission).
self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil((async () => {
        const url = new URL('./', self.registration.scope).href;
        const pages = await clients.matchAll({type:'window',includeUncontrolled:true});
        const existing = pages.find(page => page.url.startsWith(url));
        if (existing) { await existing.focus(); return; }
        if (clients.openWindow) await clients.openWindow(url);
    })());
});
