'use strict';

/* ==================== Daily Flow Glass Studio — Atomic Offline Service Worker (v5.3.0) ==================== */
const SW_VERSION = '5.3.0';
const CORE_CACHE = `daily-flow-core-v${SW_VERSION}`;
const RUNTIME_CACHE = `daily-flow-runtime-v${SW_VERSION}`;
const WALLPAPER_CACHE = 'daily-flow-wallpapers-v3';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icon.svg',
  './lib/vendor/motion.min.js',
  './lib/flow-motion.js',
];

const OPTIONAL_ASSETS = [
  './icon-192.png',
  './icon-512.png',
];

const RUNTIME_ALLOWED_HOSTS = new Set([
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);

async function precacheAtomicBundle() {
  const cache = await caches.open(CORE_CACHE);

  /* دریافت تازه بدون تکیه بر کش HTTP مرورگر تا بسته نسخه جدید کاملاً اتمی و یکدست باشد */
  const coreJobs = CORE_ASSETS.map(async (assetUrl) => {
    const req = new Request(assetUrl, { cache: 'reload' });
    const res = await fetch(req);
    if (!res || (!res.ok && res.type !== 'opaque')) {
      throw new Error(`PRECACHE_FAILED:${assetUrl}`);
    }
    await cache.put(assetUrl, res.clone());
  });
  await Promise.all(coreJobs);

  /* کش اختیاری آیکون‌های PNG بدون شکستن فرآیند نصب در صورت نبودن یکی از آن‌ها */
  await Promise.allSettled(
    OPTIONAL_ASSETS.map(async (assetUrl) => {
      try {
        const res = await fetch(new Request(assetUrl, { cache: 'reload' }));
        if (res && res.ok) {
          await cache.put(assetUrl, res.clone());
        }
      } catch (e) {}
    })
  );
}

self.addEventListener('install', (event) => {
  /* عدم اجرای خودکار skipWaiting تا پنجره بروزرسانی اتمی در داینامیک آیلند کنترل تحویل نسخه را بر عهده بگیرد */
  event.waitUntil(precacheAtomicBundle());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== CORE_CACHE && key !== RUNTIME_CACHE && key !== WALLPAPER_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const payload = event && event.data;
  if (!payload || typeof payload !== 'object') return;

  if (payload.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (payload.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: SW_VERSION });
  }
});

function isBypassCachePath(pathname) {
  return pathname.endsWith('/version.json') || pathname.endsWith('/sw.js');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!request || request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isSameOrigin = url.origin === self.location.origin;

  /* فایل‌های بررسی نسخه و خود Service Worker همیشه مستقیم از شبکه خوانده می‌شوند */
  if (isSameOrigin && isBypassCachePath(url.pathname)) {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' })).catch(() => caches.match(request))
    );
    return;
  }

  /* ناوبری صفحه اصلی: تحویل یکدست از بسته اتمی CORE_CACHE برای جلوگیری از ترکیب فایل‌های دو نسخه متفاوت */
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const coreCache = await caches.open(CORE_CACHE);
        const cachedIndex =
          (await coreCache.match('./index.html')) ||
          (await coreCache.match('./')) ||
          (await coreCache.match(request, { ignoreSearch: true }));
        if (cachedIndex) return cachedIndex;

        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            coreCache.put('./index.html', networkRes.clone()).catch(() => {});
          }
          return networkRes;
        } catch (e) {
          const fallback = await caches.match('./index.html');
          if (fallback) return fallback;
          throw e;
        }
      })()
    );
    return;
  }

  /* والپیپرهای اختصاصی تم‌ها: کش ماندگار On-Demand Cache-First برای کارکرد ۱۰۰٪ آفلاین بدون سنگین کردن نصب اولیه */
  if (isSameOrigin && url.pathname.includes('/wallpapers/')) {
    event.respondWith(
      (async () => {
        const wpCache = await caches.open(WALLPAPER_CACHE);
        const wpHit = await wpCache.match(request, { ignoreSearch: true });
        if (wpHit) return wpHit;

        const networkRes = await fetch(request);
        if (networkRes && networkRes.ok) {
          wpCache.put(request, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      })()
    );
    return;
  }

  /* فایل‌های هم‌دامنه: Cache-First روی بسته اتمی نسخه فعلی، سپس fallback به شبکه و RUNTIME_CACHE */
  if (isSameOrigin) {
    event.respondWith(
      (async () => {
        const coreCache = await caches.open(CORE_CACHE);
        const coreHit = await coreCache.match(request, { ignoreSearch: true });
        if (coreHit) return coreHit;

        const runtimeCache = await caches.open(RUNTIME_CACHE);
        const runtimeHit = await runtimeCache.match(request);
        if (runtimeHit) return runtimeHit;

        const networkRes = await fetch(request);
        if (networkRes && networkRes.ok) {
          runtimeCache.put(request, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      })()
    );
    return;
  }

  /* فونت‌ها و منابع کمکی بیرونی: Stale-While-Revalidate برای سرعت فوری و کارکرد آفلاین */
  if (RUNTIME_ALLOWED_HOSTS.has(url.hostname)) {
    event.respondWith(
      (async () => {
        const runtimeCache = await caches.open(RUNTIME_CACHE);
        const cached = await runtimeCache.match(request);

        const networkPromise = fetch(request)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              runtimeCache.put(request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const fresh = await networkPromise;
        if (fresh) return fresh;
        return new Response('', { status: 504, statusText: 'Offline' });
      })()
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  if (event.notification) {
    event.notification.close();
  }
  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if (client.url && client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./');
      }
      return undefined;
    })()
  );
});
