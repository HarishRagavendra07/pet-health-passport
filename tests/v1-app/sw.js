// Keeps a copy of the app's files so it opens with no internet.
// It asks the server first, so a changed file is picked up right away,
// and uses the copy only when the server cannot be reached.
const CACHE = 'pet-passport-v1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'records.js', 'vendor/qrcode.js'];
const URLS = FILES.map((file) => new URL(file, self.location).href);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function answer(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && URLS.includes(request.url)) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const copy = await cache.match(request, { ignoreSearch: true });
    if (copy) return copy;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET') event.respondWith(answer(event.request));
});
