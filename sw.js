/* Migration from old PWA only; no caching and no API interception. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('rf-online-next-shell-')) await caches.delete(key);
  await self.registration.unregister();
  await self.clients.claim();
})()));
