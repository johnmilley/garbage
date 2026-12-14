// Offline support: serve the saved copy right away, and refresh it in the background
// so a republished schedule shows up the next time the app is opened.
const CACHE_NAME = 'garbage-day-2';  // bump to drop old cached files
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

async function saveFiles() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(FILES);
}

async function removeOldCaches() {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name)));
  await self.clients.claim();
}

async function answer(event) {
  const request = event.request;
  const cacheKey = request.mode === 'navigate' ? './' : request;
  const cache = await caches.open(CACHE_NAME);
  const savedCopy = await cache.match(cacheKey, { ignoreSearch: true });
  const freshCopy = fetch(request, { cache: 'no-cache' })
    .then(response => { if (response.ok) cache.put(cacheKey, response.clone()); return response; })
    .catch(() => savedCopy);
  if (!savedCopy) return freshCopy;
  event.waitUntil(freshCopy);  // keep running until the new copy is saved
  return savedCopy;
}

self.addEventListener('install', event => {
  event.waitUntil(saveFiles());
  self.skipWaiting();
});
self.addEventListener('activate', event => event.waitUntil(removeOldCaches()));
self.addEventListener('fetch', event => {
  const isOurs = new URL(event.request.url).origin === location.origin;
  if (event.request.method === 'GET' && isOurs) event.respondWith(answer(event));
});
