/* بريسكي — service worker: الملفات الثابتة من الكاش، وصفحات HTML من الشبكة دايمًا.
   مهم: مش بنحفظ صفحات HTML في الكاش، عشان نشر جديد (أو رجوع لنسخة قديمة)
   ما يعلّقش المتصفح على قشرة قديمة بتشاور على ملفات مش موجودة. */
const CACHE = 'briski-v7';
const SHELL = ['/img/app-192.png', '/img/app-512.png', '/img/admin-192.png', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const OFFLINE = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>بريسكي</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#fdf7ee;font-family:system-ui,sans-serif;text-align:center">
<div><div style="font-weight:900;color:#630716;font-size:18px">مفيش نت دلوقتي</div>
<p style="color:#7a6a5c;font-size:13px">افتح الصفحة تاني أول ما الشبكة ترجع.</p></div></body></html>`;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // أي صفحة: من الشبكة على طول، ومفيش تخزين للـ HTML خالص
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(
        () =>
          new Response(OFFLINE, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          })
      )
    );
    return;
  }

  // ملفات الكود: الشبكة الأول، والكاش لو مفيش نت
  if (/\.(js|css)$/.test(url.pathname)) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // صور ومانيفست: من الكاش وبنحدّثها في الخلفية
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});

/* ---------- إشعارات Web Push ---------- */
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (_) {
    d = { body: e.data ? e.data.text() : '' };
  }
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

/* الضغط على الإشعار بيفتح الطلب في الشاشة الصح */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/admin/orders';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.indexOf(location.origin) === 0 && 'focus' in c) {
          if ('navigate' in c) c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
