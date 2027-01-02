const CACHE_PREFIX = 'queerz-player-v';
const CACHE_NAME = CACHE_PREFIX + '2.2.0-r17';
const urlsToCache = [
  './',
  './index.html',
  './action-centre.js',
  './character-lock.js',
  './corrections.js',
  './creator.js',
  './downtime.js',
  './journey.js',
  './rest-sync.js',
  './reward-picker.js',
  './upgrades.js',
  './creator.html',
  './creator.css',
  './creator-licenses.txt',
  './shared/notebook.js',
  './shared/actions.js',
  './shared/burnout.js',
  './shared/downtime.js',
  './shared/evolution.js',
  './shared/jump.js',
  './shared/move-rewards.js',
  './shared/online.css',
  './shared/progression.js',

  './app.js',
  './juice.js',
  './styles.css',
  './table-session.js',
  './firebase-config.js',
  './firebase-broadcast.js',
  './sound.js',
  './stage.js',
  './blank-character-v2.json',
  './manifest.json'
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache');
        // Install matching HTML and modules even with a warm HTTP cache.
        return cache.addAll(urlsToCache.map(path =>
          new Request(new URL(path, self.registration.scope), { cache: 'reload' })));
      })
  );
  // Force the waiting service worker to become the active service worker
  self.skipWaiting();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(cache => cache.match(event.request))
      .then((response) => {
        // Cache hit - return response
        if (response) {
          return response;
        }

        // Clone the request
        const fetchRequest = event.request.clone();

        return fetch(fetchRequest).then((response) => {
          // Check if valid response
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }

          // Clone the response
          const responseToCache = response.clone();

          // Cache the fetched resource
          caches.open(CACHE_NAME)
            .then((cache) => {
              // Don't cache Firebase requests or external URLs
              if (!event.request.url.includes('firebase') &&
                  !event.request.url.includes('firebaseio') &&
                  event.request.url.startsWith(self.location.origin)) {
                cache.put(event.request, responseToCache);
              }
            });

          return response;
        }).catch(() => {
          // Network request failed, try to return cached version
          if (event.request.mode === 'navigate') return caches.match('./index.html', { cacheName: CACHE_NAME });
          return Response.error();
        });
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Background sync for offline changes (optional enhancement)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-character-data') {
    event.waitUntil(syncCharacterData());
  }
});

async function syncCharacterData() {
  // Placeholder for syncing character data when back online
  console.log('Syncing character data...');
}

// Push notification support (for future enhancements)
self.addEventListener('push', (event) => {
  const data = event.data.json();
  const options = {
    body: data.body,
    icon: 'icons/icon-192x192.png',
    badge: 'icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    }
  };
  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});
