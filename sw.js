'use strict';

const CACHE_NAME = 'daily-flow-offline-v104';

/**
 * فایل‌های حیاتی هسته برنامه:
 * دریافت و کش شدن موفق تمام این فایل‌ها برای تکمیل نصب Service Worker الزامی است
 * تا در صورت قطع اینترنت حین بروزرسانی، نصب متوقف شده و کش سالم نسخه قبلی حفظ شود.
 */
const CRITICAL_CORE_ASSETS = [
  './index.html',
  './style.css',
  './app.js',
  './manifest.json'
];

/**
 * فایل‌های تکمیلی هسته برنامه:
 * در صورت در دسترس بودن در کش ذخیره می‌شوند، اما خطای تکی آن‌ها مانع نصب هسته اصلی نمی‌شود.
 */
const OPTIONAL_CORE_ASSETS = [
  './',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

/**
 * دریافت نسخه تازه از شبکه (بدون کش مرورگر) و ذخیره در Cache Storage
 * @param {Cache} cache
 * @param {string} assetUrl
 */
async function fetchAndCacheAsset(cache, assetUrl) {
  const freshReq = new Request(assetUrl, { cache: 'no-store' });
  const response = await fetch(freshReq);
  if (!response || !response.ok) {
    throw new Error(`Failed to precache asset: ${assetUrl} (status: ${response ? response.status : 'network_error'})`);
  }
  await cache.put(assetUrl, response);
}

/**
 * ساخت پاسخ معتبر آفلاین برای جلوگیری از خطای TypeError هنگام بازگشت undefined در respondWith
 * @param {boolean} isHtml
 * @returns {Response}
 */
function createOfflineFallbackResponse(isHtml) {
  if (isHtml) {
    return new Response(
      '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><title>آفلاین</title></head><body style="background:#0b1012;color:#f4f7f7;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:16px;"><div><h2>اتصال اینترنت برقرار نیست</h2><p>فایل‌های آفلاین در حافظه یافت نشدند. پس از اتصال مجدد صفحه را بازنشانی کنید.</p></div></body></html>',
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      }
    );
  }
  return new Response('', {
    status: 503,
    statusText: 'Offline'
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        // تضمین دانلود کامل و بدون خطای فایل‌های حیاتی هسته
        await Promise.all(
          CRITICAL_CORE_ASSETS.map((assetUrl) => fetchAndCacheAsset(cache, assetUrl))
        );

        // کش کردن فایل‌های تکمیلی بدون شکست کل فرآیند نصب در صورت نبود یکی از آیکون‌ها
        await Promise.allSettled(
          OPTIONAL_CORE_ASSETS.map((assetUrl) => fetchAndCacheAsset(cache, assetUrl))
        );

        // در اولین نصب (زمانی که کارگر فعالی وجود ندارد)، بلافاصله فعال شود
        if (!self.registration.active) {
          await self.skipWaiting();
        }
      } catch (err) {
        // پاک‌سازی کش ناقص جدید تا در صورت شکست نصب، هیچ کش نیمه‌کاره‌ای باقی نماند
        await caches.delete(CACHE_NAME).catch(() => {});
        throw err;
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  // نادیده گرفتن پروتکل‌های غیر وب (مثل chrome-extension، blob، data و ...)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // فایل نسخه همیشه به‌صورت تازه از شبکه خوانده می‌شود
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(
      fetch(new Request(request.url, { cache: 'no-store' })).catch(
        () =>
          new Response('{}', {
            status: 200,
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
          })
      )
    );
    return;
  }

  // درخواست‌های ناوبری صفحه (HTML)
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const currentCache = await caches.open(CACHE_NAME);
        const cachedPage =
          (await currentCache.match('./index.html')) || (await caches.match('./index.html'));
        if (cachedPage) {
          return cachedPage;
        }

        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok) {
            await currentCache.put('./index.html', networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch (err) {
          const fallbackPage =
            (await currentCache.match('./index.html')) || (await caches.match('./index.html'));
          return fallbackPage || createOfflineFallbackResponse(true);
        }
      })()
    );
    return;
  }

  // سایر درخواست‌های GET (استایل، اسکریپت، فونت، آیکون و منابع کمکی)
  event.respondWith(
    (async () => {
      const currentCache = await caches.open(CACHE_NAME);
      const cachedResponse =
        (await currentCache.match(request)) || (await caches.match(request));
      if (cachedResponse) {
        return cachedResponse;
      }

      try {
        const networkResponse = await fetch(request);
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          await currentCache.put(request, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      } catch (err) {
        return createOfflineFallbackResponse(false);
      }
    })()
  );
});
