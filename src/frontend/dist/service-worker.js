const CACHE_VERSION = '6.0';
const CACHE_NAME = `mawalking-radio-v${CACHE_VERSION}`;
const TRACK_CACHE_NAME = 'mawalking-track-state';
const NOW_PLAYING_URL = 'https://www.mawalkingradio.app/api/nowplaying/mawalking_radio';

// Radio stream URL patterns to bypass — never cache or intercept these
const STREAM_URL_PATTERNS = [
  'mawalkingradio.app/listen',
  'mawalkingradio.app/radio',
  '/listen/mawalking_radio',
  '/radio/8000',
];

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/assets/generated/mawalking-icon-192.dim_192x192.png',
  '/assets/generated/mawalking-icon-512.dim_512x512.png',
  '/assets/generated/apple-touch-icon.dim_180x180.png',
  '/assets/generated/nairobi-skyline-background.dim_1920x1080.png'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing version', CACHE_VERSION);
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn('[SW] Failed to cache asset:', asset, err);
          })
        )
      );
    }).then(() => {
      console.log('[SW] Install complete');
    })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating version', CACHE_VERSION);
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== TRACK_CACHE_NAME)
          .map((name) => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      console.log('[SW] Activation complete');
    })
  );
  self.clients.claim();
});

function isStreamRequest(url) {
  return STREAM_URL_PATTERNS.some((pattern) => url.includes(pattern));
}

// Fetch event
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (isStreamRequest(request.url)) {
    event.respondWith(fetch(request));
    return;
  }

  if (url.origin !== location.origin) {
    return;
  }

  if (request.method !== 'GET') {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(request).then((response) => {
            return response || caches.match('/index.html');
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((networkResponse) => {
        if (
          !networkResponse ||
          networkResponse.status !== 200 ||
          networkResponse.type !== 'basic'
        ) {
          return networkResponse;
        }
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseClone);
        });
        return networkResponse;
      }).catch(() => {
        return new Response('', { status: 408, statusText: 'Offline' });
      });
    })
  );
});

// Message handler
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log('[SW] Received SKIP_WAITING message');
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'RESET_CACHE') {
    console.log('[SW] Received RESET_CACHE message');
    caches.keys().then((cacheNames) => {
      return Promise.all(cacheNames.map((name) => caches.delete(name)));
    });
  }
  // Store last known track (sent from app when a track changes)
  if (event.data && event.data.type === 'TRACK_UPDATE') {
    const { title, artist, art } = event.data;
    storeLastTrack(title, artist, art);
  }
});

/**
 * Store the last known track in the track cache.
 */
async function storeLastTrack(title, artist, art) {
  try {
    const cache = await caches.open(TRACK_CACHE_NAME);
    const trackKey = `${title || ''}-${artist || ''}`.toLowerCase().trim();
    await cache.put('/last-track', new Response(
      JSON.stringify({ key: trackKey, title, artist, art, ts: Date.now() }),
      { headers: { 'Content-Type': 'application/json' } }
    ));
  } catch (err) {
    console.warn('[SW] Failed to store track:', err);
  }
}

/**
 * Poll the now-playing API and show a notification if the track changed.
 * This runs via Periodic Background Sync (Android Chrome installed PWA).
 */
async function checkAndNotifyTrackChange() {
  try {
    const response = await fetch(NOW_PLAYING_URL, { cache: 'no-store' });
    if (!response.ok) return;

    const data = await response.json();
    const title = data?.now_playing?.song?.title;
    const artist = data?.now_playing?.song?.artist;
    const art = data?.now_playing?.song?.art;

    if (!title) return;

    const trackKey = `${title}-${artist || ''}`.toLowerCase().trim();

    // Load last known track
    const cache = await caches.open(TRACK_CACHE_NAME);
    const lastResponse = await cache.match('/last-track');
    let lastTrackKey = null;
    if (lastResponse) {
      try {
        const lastData = await lastResponse.json();
        lastTrackKey = lastData.key;
      } catch (_) {
        // ignore parse errors
      }
    }

    // Save current track
    await cache.put('/last-track', new Response(
      JSON.stringify({ key: trackKey, title, artist, art, ts: Date.now() }),
      { headers: { 'Content-Type': 'application/json' } }
    ));

    // Notify if track changed and we have a previous track to compare
    if (lastTrackKey && lastTrackKey !== trackKey) {
      // Notify all clients about the track change
      const openClients = await self.clients.matchAll({ includeUncontrolled: true });
      for (const client of openClients) {
        client.postMessage({ type: 'TRACK_CHANGED', title, artist, art });
      }

      // Check notification permission via the registration
      await self.registration.showNotification('Now Playing on Mawalking Radio', {
        body: `${title}${artist ? ` - ${artist}` : ''}`,
        icon: art || '/assets/generated/mawalking-icon-192.dim_192x192.png',
        badge: '/assets/generated/mawalking-icon-192.dim_192x192.png',
        tag: 'mawalking-track-change',
        requireInteraction: false,
        silent: false,
      });
      console.log('[SW] Track change notification shown:', title);
    }
  } catch (err) {
    console.warn('[SW] Track check failed:', err);
  }
}

// Periodic Background Sync — fires even when app is closed (Android Chrome installed PWA)
self.addEventListener('periodicsync', (event) => {
  console.log('[SW] Periodic sync event:', event.tag);
  if (event.tag === 'check-now-playing') {
    event.waitUntil(checkAndNotifyTrackChange());
  }
});

// Background Sync — fires when connectivity is restored
self.addEventListener('sync', (event) => {
  if (event.tag === 'check-now-playing') {
    event.waitUntil(checkAndNotifyTrackChange());
  }
});

// Push event - display notification when push message received
self.addEventListener('push', (event) => {
  console.log('[SW] Push event received');

  let notificationData = {
    title: 'Mawalking Radio',
    body: 'New update from Mawalking Radio',
    icon: '/assets/generated/mawalking-icon-192.dim_192x192.png',
    badge: '/assets/generated/mawalking-icon-192.dim_192x192.png',
    tag: 'mawalking-radio-notification',
    requireInteraction: false,
  };

  if (event.data) {
    try {
      const data = event.data.json();
      notificationData = {
        ...notificationData,
        title: data.title || notificationData.title,
        body: data.body || notificationData.body,
        icon: data.icon || notificationData.icon,
        tag: data.tag || notificationData.tag,
      };
    } catch (e) {
      const text = event.data.text();
      if (text) {
        notificationData.body = text;
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(notificationData.title, {
      body: notificationData.body,
      icon: notificationData.icon,
      badge: notificationData.badge,
      tag: notificationData.tag,
      requireInteraction: notificationData.requireInteraction,
    })
  );
});

// Notification click event - open or focus app window
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked');

  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === self.registration.scope && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
