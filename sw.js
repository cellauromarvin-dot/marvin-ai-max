const CACHE = 'marvin-ai-max-v44';
const CACHE_PREFIX = 'marvin-ai-max-';
const CORE = ['./', './index.html', './manifest.webmanifest', './lib/brain.js', './lib/reasoning.js', './lib/swarm.js', './lib/lab.js', './lib/memory-v2.js', './lib/learning.js', './lib/evolution.js', './lib/code-workshop.js', './lib/code-review.js', './lib/auto-evolution.js'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key))
  )));
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(async response => {
      if (response.ok) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        } catch (error) {
          console.warn('MARVIN cache update failed:', error);
        }
      }
      return response;
    }).catch(async () => {
      const cache = await caches.open(CACHE);
      return await cache.match(event.request) || await cache.match('./index.html') || Response.error();
    }));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(event.request)).then(cached => cached || fetch(event.request).then(async response => {
    if (response.ok && new URL(event.request.url).origin === self.location.origin) {
      try {
        const cache = await caches.open(CACHE);
        await cache.put(event.request, response.clone());
      } catch (error) {
        console.warn('MARVIN asset cache update failed:', error);
      }
    }
    return response;
  })));
});
