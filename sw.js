'use strict';

/* ==================== Daily Flow Service Worker (Atomic Offline Cache v2.7.7) ==================== */
const APP_VERSION = '2.7.8';
const CACHE_NAME = 'daily-flow-core-v2.7.8-r12';
const RUNTIME_CACHE_NAME = 'daily-flow-runtime-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './lib/vendor/motion.min.js',
  './lib/flow-motion.js',
  './manifest.json',
];

const OPTIONAL_ASSETS = [
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
];

/* پیش‌کش اتمی فایل‌های هسته هنگام نصب نسخه جدید (بدون skipWaiting خودکار برای هماهنگی با پرده بروزرسانی) */
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.all(
        CORE_ASSETS.map(async (assetUrl) => {
          const req = new Request(assetUrl, { cache: 'reload' });
          const res = await fetch(req);
          if (!res || !res.ok) {
            throw new Error(`Failed to precache core asset: ${assetUrl} (${res ? res.status : 'network'})`);
          }
          await cache.put(assetUrl, res);
        })
      );

      await Promise.all(
        OPTIONAL_ASSETS.map(async (assetUrl) => {
          try {
            const req = new Request(assetUrl, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch (e) {}
        })
      );
    })()
  );
});

/* پاک‌سازی کش‌های قدیمی پس از فعال‌سازی نسخه جدید */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== RUNTIME_CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
      await self.clients.claim();
    })()
  );
});

/* دریافت فرمان نصب اتمی از app.js (دکمه نصب در داینامیک آیلند یا تنظیمات) */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* مدیریت درخواست‌ها: Network-Only برای version.json و Cache-First اتمی برای فایل‌های برنامه */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isSameOrigin = url.origin === self.location.origin;

  /* فایل‌های بررسی نسخه و خود Service Worker هرگز نباید از کش قدیمی سرو شوند */
  if (
    isSameOrigin &&
    (url.pathname.endsWith('/version.json') ||
      url.pathname === '/version.json' ||
      url.pathname.endsWith('/sw.js') ||
      url.pathname === '/sw.js')
  ) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(() => new Response('{}', {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }))
    );
    return;
  }

  /* درخواست‌های ناوبری صفحه اصلی */
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedPage =
          (await cache.match('./index.html', { ignoreSearch: true })) ||
          (await cache.match('./', { ignoreSearch: true }));
        if (cachedPage) return cachedPage;
        try {
          const networkRes = await fetch(req);
          if (networkRes && networkRes.ok) {
            cache.put('./index.html', networkRes.clone()).catch(() => {});
          }
          return networkRes;
        } catch (e) {
          return cachedPage || new Response('Offline', { status: 503 });
        }
      })()
    );
    return;
  }

  /* فایل‌های محلی برنامه (index.html, style.css, app.js, lib/vendor/motion.min.js, lib/flow-motion.js و ...) */
  if (isSameOrigin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;

        try {
          const networkRes = await fetch(req);
          if (networkRes && networkRes.ok && networkRes.type === 'basic') {
            cache.put(req, networkRes.clone()).catch(() => {});
          }
          return networkRes;
        } catch (e) {
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  /* منابع خارجی کمکی (فونت Vazirmatn و Tailwind CDN) با استراتژی Stale-While-Revalidate */
  const isExternalFontOrCdn =
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('cdn.tailwindcss.com');

  if (isExternalFontOrCdn) {
    event.respondWith(
      (async () => {
        const runtimeCache = await caches.open(RUNTIME_CACHE_NAME);
        const cached = await runtimeCache.match(req);

        const networkFetch = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              runtimeCache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkFetch);
          return cached;
        }

        const fresh = await networkFetch;
        return fresh || Response.error();
      })()
    );
  }
});

/* باز کردن یا فوکوس روی برنامه هنگام لمس نوتیفیکیشن وب */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./');
      }
      return undefined;
    })
  );
});
