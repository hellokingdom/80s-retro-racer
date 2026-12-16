/* Beat Racer service worker. The build (pwa/vitePlugin.ts) fills in the version and the
 * file list and writes this out as dist/sw.js.
 *
 * - Every file the game needs is cached on install, so it starts fast and works offline.
 * - A new deploy changes this file, so the browser installs the new version in the background.
 *   It waits (the running game isn't swapped mid-race) until the page sends SKIP_WAITING, which
 *   happens when the player taps RELOAD on the update banner (src/pwa.ts).
 * - Only same-origin GETs are handled; Spotify and other APIs go straight to the network.
 */
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const CACHE = `beat-racer-${VERSION}`;
const SHELL = new URL('./index.html', self.registration.scope).href;
const PRECACHED = new Set(PRECACHE.map((path) => new URL(path, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((path) => new Request(path, { cache: 'reload' })))),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('beat-racer-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

/** Audio elements ask for byte ranges (Safari insists): answer from the cached file */
async function rangeResponse(request, cached) {
  const bytes = await cached.arrayBuffer();
  const match = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  const size = bytes.byteLength;
  let start = match && match[1] ? Number(match[1]) : 0;
  let end = match && match[2] ? Number(match[2]) : size - 1;
  if (match && !match[1] && match[2]) {
    // "bytes=-500": the last 500 bytes
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  }
  end = Math.min(end, size - 1);
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Opening the game (any query string, e.g. the Spotify sign-in coming back): the cached page
  const scope = self.registration.scope;
  const isGamePage = request.mode === 'navigate' && (url.href.split(/[?#]/)[0] === scope || url.href.split(/[?#]/)[0] === SHELL);
  const key = isGamePage ? SHELL : url.href.split('#')[0];
  if (!isGamePage && !PRECACHED.has(key)) return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(key, { cacheName: CACHE, ignoreSearch: isGamePage });
      if (!cached) return fetch(request);
      if (request.headers.has('range')) return rangeResponse(request, cached);
      return cached;
    })(),
  );
});
