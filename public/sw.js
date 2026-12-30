const cacheName = 'clay-diary-v4'
const shell = ['./','./style.css','./app.js','./art.js','./storage.js','./diary.js',
  './diary.webmanifest','./shelf.svg','./mug.svg','./fonts/dynapuff.woff2','./fonts/nunito.woff2']
self.addEventListener('install', e => e.waitUntil(
  caches.open(cacheName).then(c => c.addAll(shell)).then(() => self.skipWaiting())
))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('clay-diary-') && key !== cacheName) await caches.delete(key)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const url = new URL(e.request.url)
    const saved = await cache.match(url.pathname==='/index.html'?'./':e.request, {ignoreSearch:true})
    return saved || fetch(e.request)
  })())
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({type:'window'})
    if (pages.length) return pages[0].focus()
    return self.clients.openWindow('./')
  })())
})
