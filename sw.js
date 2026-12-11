// App-shell caching only. Never intercept or cache API, authorization, DKP or auction responses.
// Network-first prevents an old cached frontend replacing a newly published release.
const CACHE_NAME = 'rf-online-next-shell-test75-session-restore-v6';
const SHELL = ['./', './index.html', './css/style.css', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './js/mobile.js'];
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
