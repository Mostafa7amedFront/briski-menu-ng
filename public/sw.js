/* بريسكي — service worker بسيط: بيخلي الموقع يفتح من غير نت بعد أول زيارة */
const CACHE = 'briski-v5';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/manifest-admin.webmanifest', '/img/app-192.png', '/img/app-512.png', '/img/admin-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // السوبابيز والخطوط بتعدي عادي

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('/index.html', copy));
        return res;
      }).catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  // ملفات الكود بتتغيّر مع كل نشر: بنجيبها من الشبكة الأول وبنقع على الكاش لو مفيش نت
  if (/\.(js|css)$/.test(url.pathname)) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

/* ---------- إشعارات Web Push ---------- */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'بريسكي';
  const body = d.body || 'في حاجة جديدة على لوحة التحكم';
  const opts = {
    body,
    dir: 'rtl',
    lang: 'ar',
    icon: '/img/app-192.png',
    badge: '/img/app-192.png',
    tag: d.tag || 'briski',
    renotify: true,
    data: { url: d.url || '/admin/orders' },
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/admin/orders';
  // كل دور بيفتح على شاشته: /admin أو /cashier أو /courier
  const base = url.split('?')[0];
  const section = base.startsWith('/cashier') ? '/cashier' : base.startsWith('/courier') ? '/courier' : '/admin';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.includes(section)) {
        try { await c.focus(); } catch (_) {}
        if ('navigate' in c) { try { await c.navigate(url); } catch (_) {} }
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
