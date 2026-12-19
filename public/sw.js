// STECHAD service worker: makes the customer app installable and keeps its shell available on a flaky
// connection. It never caches API calls or other origins, so data always comes from the server.
// The host serves this file with Cache-Control: no-cache (scripts/htaccess.mjs), so a new release
// replaces it at the next visit. Registered by apps/customer/src/pwa/registerServiceWorker.ts.
const CACHE = 'stechad-shell-v1';
const MAX_ENTRIES = 120;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

// Oldest entries go first: cache keys keep insertion order.
async function trim(cache) {
  const keys = await cache.keys();
  for (const request of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) await cache.delete(request);
}

async function store(request, response) {
  if (!response || !response.ok || response.type !== 'basic') return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  await trim(cache);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;

  // Pages: always ask the network first so a release shows at once; fall back to the last copy offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        event.waitUntil(store(request, response.clone()));
        return response;
      } catch (error) {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  // Hashed build assets, icons and fonts never change under the same name: serve them from the cache.
  if (/^\/(assets|icons|fonts)\//.test(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      event.waitUntil(store(request, response.clone()));
      return response;
    })());
  }
});
