'use strict';

/* ==================== Daily Flow Glass Studio — Atomic Offline Service Worker ==================== */
const SW_VERSION = '3.3.2';
const CORE_CACHE = `daily-flow-core-v${SW_VERSION}`;
const RUNTIME_CACHE = `daily-flow-runtime-v${SW_VERSION}`;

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
  /* عدم اجرای خودکار skipWaiting تا پنجره بروزرسانی اتمی در داینامیک آیلند به‌درستی کنترل شود */
  event.waitUntil(precacheAtomicBundle());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== CORE_CACHE && key !== RUNTIME_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve(false);
        })
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event && event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isExternalCacheableOrigin(urlObj) {
  return (
    urlObj.hostname === 'fonts.googleapis.com' ||
    urlObj.hostname === 'fonts.gstatic.com' ||
    urlObj.hostname === 'cdn.tailwindcss.com'
  );
}

async function handleVersionMetadataRequest(request) {
  try {
    const networkRes = await fetch(request, { cache: 'no-store' });
    if (networkRes && networkRes.ok) {
      const runtime = await caches.open(RUNTIME_CACHE);
      runtime.put('./version.json', networkRes.clone()).catch(() => {});
      return networkRes;
    }
  } catch (e) {}

  const fallback = await caches.match('./version.json');
  if (fallback) return fallback;
  return new Response(
    JSON.stringify({ version: SW_VERSION, title: 'Daily Flow Glass Studio', notes: [] }),
    { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
  );
}

async function handleStaleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((res) => {
      if (res && (res.ok || res.type === 'opaque')) {
        cache.put(request, res.clone()).catch(() => {});
      }
      return res;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const fresh = await networkPromise;
  if (fresh) return fresh;
  return new Response('', { status: 504, statusText: 'Offline' });
}

async function handleSameOriginRequest(request) {
  const coreCache = await caches.open(CORE_CACHE);
  const cachedCore = await coreCache.match(request, { ignoreSearch: true });
  if (cachedCore) {
    return cachedCore;
  }

  const runtimeCache = await caches.open(RUNTIME_CACHE);
  const cachedRuntime = await runtimeCache.match(request);
  if (cachedRuntime) {
    return cachedRuntime;
  }

  try {
    const networkRes = await fetch(request);
    if (networkRes && networkRes.ok) {
      runtimeCache.put(request, networkRes.clone()).catch(() => {});
    }
    return networkRes;
  } catch (e) {
    if (request.mode === 'navigate') {
      const appShell = (await coreCache.match('./index.html')) || (await coreCache.match('./'));
      if (appShell) return appShell;
    }
    return new Response('', { status: 503, statusText: 'Offline' });
  }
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

  if (isSameOrigin && url.pathname.endsWith('/version.json')) {
    event.respondWith(handleVersionMetadataRequest(request));
    return;
  }

  if (isSameOrigin) {
    event.respondWith(handleSameOriginRequest(request));
    return;
  }

  if (isExternalCacheableOrigin(url)) {
    event.respondWith(handleStaleWhileRevalidate(request));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (let i = 0; i < allClients.length; i++) {
        const client = allClients[i];
        if ('focus' in client) {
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
