// Qasr PWA service worker — cache-first for the app shell & photos, network-first for HTML so updates land.
const V = 'qasr-v40';
const SHELL = ['./', './index.html', './admin.html', './config.js', './data.js', './manifest.json', './admin.webmanifest', './img/mark.webp', './img/mark-sm.webp', './img/mark_white.webp', './img/banner.webp', './img/gallery1.webp', './img/gallery2.webp', './img/gallery3.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/supabase\.co$|openstreetmap\.org$|cybersource\.com$/.test(u.hostname)) return; // live data / map tiles / payments: never cached
  if (u.origin !== location.origin) { e.respondWith(caches.open(V).then(async c => { const h = await c.match(e.request); const f = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => h); return h || f; })); return; }
  if (e.request.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('.js')) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { caches.open(V).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request).then(h => h || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok) caches.open(V).then(c => c.put(e.request, r.clone())); return r; })));
});

// ---- Staff push notifications (new orders) ----
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Qasr Al Halaweyat', { body: d.body || '', icon: './img/admin-icon-192.png', badge: './img/admin-icon-192.png', tag: d.tag || 'order', renotify: true, requireInteraction: true, silent: false, vibrate: [400, 150, 400, 150, 400, 150, 800], data: { url: d.url || './admin.html' } }),
    // wake any open panel (even in the background) so it starts ringing immediately
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.forEach(c => { if (/\/admin(\.html)?(\?|#|$)/.test(c.url)) c.postMessage({ type: 'push', tag: d.tag || 'order' }); }))
  ]));
});
// Browser rotated/expired the push token: ask the open panel (if any) to re-register; the panel also re-syncs on every open.
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.forEach(c => c.postMessage({ type: 'push-resync' }))));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL((e.notification.data && e.notification.data.url) || './admin.html', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => { const w = list.find(c => /\/admin(\.html)?(\?|#|$)/.test(c.url)); if (w) { w.focus(); return; } return clients.openWindow(url); }));
});
