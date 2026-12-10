const CACHE_VERSION = '6.1';
const CACHE_NAME = `mawalking-radio-v${CACHE_VERSION}`;
const TRACK_CACHE_NAME = 'mawalking-track-state';
const NOW_PLAYING_URL = 'https://www.mawalkingradio.app/api/nowplaying/mawalking_radio';

// Backend canister — used to fetch the current track on push (getCurrentTrack).
const BACKEND_CANISTER_ID = 'ymazt-zaaaa-aaaag-auolq-cai';
const BACKEND_HOST = 'https://icp0.io';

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
 * Read the last known track key from the track cache.
 */
async function getLastTrackKey() {
  try {
    const cache = await caches.open(TRACK_CACHE_NAME);
    const lastResponse = await cache.match('/last-track');
    if (!lastResponse) return null;
    const lastData = await lastResponse.json();
    return lastData.key || null;
  } catch (_) {
    return null;
  }
}

/**
 * Poll the now-playing API and show a notification if the track changed.
 * This runs via Periodic Background Sync (Android Chrome installed PWA) and is
 * a FALLBACK — the server is now the primary mechanism (it detects track
 * changes and sends pushes).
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
    const lastTrackKey = await getLastTrackKey();

    // Save current track
    await storeLastTrack(title, artist, art);

    // Notify if track changed and we have a previous track to compare
    if (lastTrackKey && lastTrackKey !== trackKey) {
      // Notify all clients about the track change
      const openClients = await self.clients.matchAll({ includeUncontrolled: true });
      for (const client of openClients) {
        client.postMessage({ type: 'TRACK_CHANGED', title, artist, art });
      }

      await self.registration.showNotification('Mawalking Radio', {
        body: `Now Playing: ${artist || 'Unknown Artist'} — ${title}`,
        icon: art || '/assets/generated/mawalking-icon-192.dim_192x192.png',
        badge: '/assets/generated/mawalking-icon-192.dim_192x192.png',
        tag: 'mawalking-track-change',
        data: { url: '/' },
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

// ---------------------------------------------------------------------------
// Raw Candid query call to the backend canister (getCurrentTrack).
// The service worker is a static file (not bundled by Vite), so it cannot use
// the generated actor. Instead it issues an anonymous query call over the IC
// HTTP interface and decodes the Candid reply.
// ---------------------------------------------------------------------------

/**
 * Decode an ICP principal text (base32, no padding, dash-separated) into its
 * raw bytes, stripping the trailing 4-byte CRC32 checksum.
 */
function principalToBytes(principalText) {
  const clean = principalText.replace(/-/g, '').toLowerCase();
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  let bits = '';
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  // Strip the 4-byte CRC32 checksum appended to the principal text.
  return new Uint8Array(bytes.slice(0, Math.max(0, bytes.length - 4)));
}

/**
 * Minimal CBOR encoder supporting the shapes used by an anonymous IC query
 * call envelope: maps, text strings, byte strings, and unsigned integers.
 */
function cborEncode(value) {
  const chunks = [];

  function head(major, v) {
    if (v < 24) return new Uint8Array([(major << 5) | v]);
    if (v < 256) return new Uint8Array([(major << 5) | 24, v]);
    if (v < 65536) {
      return new Uint8Array([(major << 5) | 25, (v >> 8) & 0xff, v & 0xff]);
    }
    if (v < 4294967296) {
      return new Uint8Array([
        (major << 5) | 26,
        (v >>> 24) & 0xff,
        (v >>> 16) & 0xff,
        (v >>> 8) & 0xff,
        v & 0xff,
      ]);
    }
    const b = new Uint8Array(9);
    b[0] = (major << 5) | 27;
    const big = BigInt(v);
    for (let i = 0; i < 8; i++) {
      b[8 - i] = Number((big >> BigInt(i * 8)) & 0xffn);
    }
    return b;
  }

  function encode(v) {
    if (typeof v === 'string') {
      const bytes = new TextEncoder().encode(v);
      chunks.push(head(3, bytes.length));
      chunks.push(bytes);
    } else if (v instanceof Uint8Array) {
      chunks.push(head(2, v.length));
      chunks.push(v);
    } else if (typeof v === 'bigint') {
      chunks.push(head(0, v));
    } else if (typeof v === 'number' && Number.isInteger(v) && v >= 0) {
      chunks.push(head(0, v));
    } else if (Array.isArray(v)) {
      chunks.push(head(4, v.length));
      for (const item of v) encode(item);
    } else if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      chunks.push(head(5, keys.length));
      for (const key of keys) {
        encode(key);
        encode(v[key]);
      }
    } else {
      throw new Error('Unsupported CBOR value');
    }
  }

  encode(value);
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

/**
 * Minimal CBOR decoder supporting maps, text, byte strings, arrays, and
 * unsigned integers — enough to parse the IC query response envelope.
 */
function cborDecode(bytes) {
  let pos = 0;

  function readHead() {
    const initial = bytes[pos++];
    const major = initial >> 5;
    const info = initial & 0x1f;
    let value;
    if (info < 24) value = info;
    else if (info === 24) value = bytes[pos++];
    else if (info === 25) {
      value = (bytes[pos] << 8) | bytes[pos + 1];
      pos += 2;
    } else if (info === 26) {
      value =
        ((bytes[pos] << 24) >>> 0) +
        (bytes[pos + 1] << 16) +
        (bytes[pos + 2] << 8) +
        bytes[pos + 3];
      pos += 4;
    } else if (info === 27) {
      let v = 0n;
      for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(bytes[pos + i]);
      pos += 8;
      value = v;
    } else {
      throw new Error('Unsupported CBOR head');
    }
    return { major, value };
  }

  function read() {
    const { major, value } = readHead();
    if (major === 0) return typeof value === 'bigint' ? value : value;
    if (major === 1) return typeof value === 'bigint' ? -1n - value : -1 - value;
    if (major === 2) {
      const len = Number(value);
      const b = bytes.slice(pos, pos + len);
      pos += len;
      return b;
    }
    if (major === 3) {
      const len = Number(value);
      const s = new TextDecoder().decode(bytes.slice(pos, pos + len));
      pos += len;
      return s;
    }
    if (major === 4) {
      const len = Number(value);
      const arr = [];
      for (let i = 0; i < len; i++) arr.push(read());
      return arr;
    }
    if (major === 5) {
      const len = Number(value);
      const obj = {};
      for (let i = 0; i < len; i++) {
        const k = read();
        obj[k] = read();
      }
      return obj;
    }
    throw new Error('Unsupported CBOR type');
  }

  return read();
}

/**
 * Decode a Candid reply of shape `opt record { id: text; artist: text;
 * title: text; albumArt: opt text }` into a plain object, or null for None.
 */
function decodeTrackInfo(candid) {
  if (
    candid[0] !== 0x44 ||
    candid[1] !== 0x49 ||
    candid[2] !== 0x44 ||
    candid[3] !== 0x4c
  ) {
    throw new Error('Not a Candid payload');
  }
  let pos = 4;

  function readLeb() {
    let result = 0;
    let shift = 0;
    while (true) {
      const byte = candid[pos++];
      result |= (byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) break;
      shift += 7;
    }
    return result;
  }

  function readText() {
    const len = readLeb();
    const s = new TextDecoder().decode(candid.slice(pos, pos + len));
    pos += len;
    return s;
  }

  // Parse the type table into descriptors so field types can be resolved by
  // their structure rather than by hardcoded indices.
  const typeCount = readLeb();
  const types = [];
  for (let t = 0; t < typeCount; t++) {
    const opcode = candid[pos++];
    if (opcode === 0x14) {
      // record
      const fieldCount = readLeb();
      const fields = [];
      for (let f = 0; f < fieldCount; f++) {
        const name = readText();
        const typeIdx = readLeb();
        fields.push({ name, typeIdx });
      }
      types.push({ kind: 'record', fields });
    } else if (opcode === 0x12) {
      // opt
      const inner = readLeb();
      types.push({ kind: 'opt', inner });
    } else if (opcode === 0x0f) {
      // text
      types.push({ kind: 'text' });
    } else {
      throw new Error('Unsupported Candid type opcode ' + opcode);
    }
  }

  function isText(idx) {
    return types[idx] && types[idx].kind === 'text';
  }
  function isOptText(idx) {
    const t = types[idx];
    return t && t.kind === 'opt' && types[t.inner] && types[t.inner].kind === 'text';
  }

  // Value: opt record
  const optByte = candid[pos++];
  if (optByte === 0x00) return null; // None
  if (optByte !== 0x01) throw new Error('Bad opt value');

  const recordType = types.find((t) => t.kind === 'record');
  if (!recordType) throw new Error('No record type in reply');

  const result = {};
  for (const field of recordType.fields) {
    if (isText(field.typeIdx)) {
      result[field.name] = readText();
    } else if (isOptText(field.typeIdx)) {
      const b = candid[pos++];
      result[field.name] = b === 0x01 ? readText() : null;
    } else {
      throw new Error('Unexpected field type ' + field.typeIdx);
    }
  }
  return result;
}

/**
 * Fetch the current track from the backend canister via getCurrentTrack.
 * Returns a TrackInfo-like object or null on failure.
 */
async function fetchCurrentTrack() {
  try {
    const canisterBytes = principalToBytes(BACKEND_CANISTER_ID);
    const ingressExpiry = BigInt(Date.now()) * 1000000n + 300000000000n;
    const envelope = {
      content: {
        request_type: 'query',
        canister_id: canisterBytes,
        method_name: 'getCurrentTrack',
        arg: new Uint8Array(0),
        sender: new Uint8Array(0),
        ingress_expiry: ingressExpiry,
      },
      sender_pubkey: new Uint8Array(0),
      sender_sig: new Uint8Array(0),
    };

    const body = cborEncode(envelope);
    const url = `${BACKEND_HOST}/api/v2/canister/${BACKEND_CANISTER_ID}/query`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/cbor' },
      body,
    });
    if (!response.ok) return null;

    const respBytes = new Uint8Array(await response.arrayBuffer());
    const decoded = cborDecode(respBytes);
    if (decoded.status !== 'replied') return null;

    const arg = decoded.reply && decoded.reply.arg;
    if (!arg) return null;

    return decodeTrackInfo(arg);
  } catch (err) {
    console.warn('[SW] Failed to fetch current track from backend:', err);
    return null;
  }
}

// Push event - display notification when push message received
self.addEventListener('push', (event) => {
  console.log('[SW] Push event received');
  event.waitUntil(handlePush(event));
});

async function handlePush(event) {
  // Primary: fetch the current track from the backend and render the OS
  // notification with the now-playing details.
  const track = await fetchCurrentTrack();
  if (track && track.title) {
    const trackKey = `${track.artist || ''}-${track.title}`.toLowerCase().trim();
    const lastKey = await getLastTrackKey();

    // Deduplicate — skip if we already notified for this exact track.
    if (lastKey === trackKey) {
      console.log('[SW] Duplicate track push, skipping notification');
      return;
    }

    await storeLastTrack(track.artist, track.title, track.albumArt);

    const body = `Now Playing: ${track.artist || 'Unknown Artist'} — ${track.title}`;
    await self.registration.showNotification('Mawalking Radio', {
      body,
      icon: track.albumArt || '/assets/generated/mawalking-icon-192.dim_192x192.png',
      badge: '/assets/generated/mawalking-icon-192.dim_192x192.png',
      tag: 'mawalking-track-change',
      data: { url: '/' },
      requireInteraction: false,
      silent: false,
    });

    // Notify open clients so the in-app banner can surface too.
    const openClients = await self.clients.matchAll({ includeUncontrolled: true });
    for (const client of openClients) {
      client.postMessage({
        type: 'TRACK_CHANGED',
        title: track.title,
        artist: track.artist,
        art: track.albumArt,
      });
    }
    console.log('[SW] Track change notification shown:', track.title);
    return;
  }

  // Fallback: if the backend fetch failed, use the push payload if present.
  let notificationData = {
    title: 'Mawalking Radio',
    body: 'New update from Mawalking Radio',
    icon: '/assets/generated/mawalking-icon-192.dim_192x192.png',
    badge: '/assets/generated/mawalking-icon-192.dim_192x192.png',
    tag: 'mawalking-radio-notification',
    data: { url: '/' },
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

  await self.registration.showNotification(notificationData.title, {
    body: notificationData.body,
    icon: notificationData.icon,
    badge: notificationData.badge,
    tag: notificationData.tag,
    data: notificationData.data,
    requireInteraction: notificationData.requireInteraction,
  });
}

// Notification click event - open or focus app window
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked');

  event.notification.close();

  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
