const CACHE_NAME = 'cookonce-shell-v3';

function getShellUrls() {
  const scope = self.registration.scope;
  return [
    new URL('./', scope).href,
    new URL('./manifest.webmanifest', scope).href,
    new URL('./icon.svg', scope).href,
    new URL('./favicon.ico', scope).href,
    new URL('./favicon-32x32.png', scope).href,
  ];
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(getShellUrls()))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never cache Supabase API / realtime requests
  if (url.origin !== self.location.origin) return;

  const appRoot = new URL('./', self.registration.scope).href;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(appRoot, copy));
          }
          return response;
        })
        .catch(() => caches.match(appRoot)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
