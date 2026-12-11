/* The little service worker: it only shows the phone notifications sent by the "notify"
   function, keeps the little red number on the app icon, and opens the apartment when one is tapped.
   It caches no pages: the "badge" cache only holds that number. */
const BADGE = new Request('/__badge')
async function bumpBadge() {
  const cache = await caches.open('badge')
  const old = await cache.match(BADGE)
  const n = (old ? Number(await old.text()) || 0 : 0) + 1
  await cache.put(BADGE, new Response(String(n)))
  if (self.navigator.setAppBadge) await self.navigator.setAppBadge(n).catch(() => {})
}
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let msg = { title: 'Something new at home', body: '', tag: 'home', url: '/' }
  try {
    msg = { ...msg, ...event.data.json() }
  } catch {
    /* keep the default text */
  }
  event.waitUntil(
    Promise.all([
      msg.tag === 'hello' ? null : bumpBadge().catch(() => {}),
      self.registration.showNotification(msg.title, {
        body: msg.body,
        tag: msg.tag,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        data: { url: msg.url },
      }),
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) if ('focus' in w) return w.focus()
      return self.clients.openWindow(url)
    }),
  )
})
