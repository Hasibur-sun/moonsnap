// Lets the app open without a connection. Sign-in and Drive always go to the network.
const V = 'moonsnap-1';
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), mine = u.origin === location.origin, font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !mine && !font || u.pathname.startsWith('/auth/')) return;
  const keep = (k, r) => { if (r.ok || r.type === 'opaque'){ const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(k, c))); } return r; };
  if (font || u.pathname.startsWith('/cut/')) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(r => keep(e.request, r))));
  else if (e.request.mode === 'navigate' && u.pathname === '/') e.respondWith(fetch(e.request).then(r => keep('/', r)).catch(() => caches.match('/')));
  else e.respondWith(fetch(e.request).then(r => keep(e.request, r)).catch(() => caches.match(e.request)));
});
