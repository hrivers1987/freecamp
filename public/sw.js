/* Freecamp service worker: cache the app shell so the app opens without a signal. */

const CACHE_NAME = 'freecamp-shell-v3';
const TILE_CACHE = 'freecamp-tiles-v1';
const TILE_HOSTS = [
  'tile.openstreetmap.org',
  'server.arcgisonline.com',
  'tile.opentopomap.org',
];
const SHELL_FILES = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-32.png',
];

function offlinePage() {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Freecamp — offline</title>
    <style>
      body { margin: 0; padding: 32px 20px; background: #faf7f0; color: #1c2a22; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; line-height: 1.5; }
      main { max-width: 420px; margin: 12vh auto 0; }
      h1 { margin: 0 0 10px; color: #173e2d; font-size: 1.5rem; }
      p { margin: 0 0 10px; }
      a { color: #1f4d3a; font-weight: 700; }
    </style>
  </head>
  <body>
    <main>
      <h1>Freecamp is not ready offline</h1>
      <p>Open Freecamp once with a connection to save the app. After that, it can open without a signal.</p>
      <p>Campsite search needs a connection. Saved sites stay on your device.</p>
      <p><a href="/">Try again</a></p>
    </main>
  </body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

async function cacheUrl(cache, url) {
  const response = await fetch(url, { cache: 'reload' });
  if (!response.ok) throw new Error(`Could not cache ${url}`);
  await cache.put(url, response.clone());
}

async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);

  // Fetch the page first so we can find the hashed script and style files.
  const pageResponse = await fetch('/index.html', { cache: 'reload' });
  if (!pageResponse.ok) throw new Error(`Shell request failed: ${pageResponse.status}`);
  const html = await pageResponse.clone().text();
  await cache.put('/index.html', pageResponse.clone());
  await cache.put('/', pageResponse.clone());

  const assetUrls = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  // Drop old app files from earlier deploys so the offline cache does not keep growing.
  const keepAssets = new Set(assetUrls);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/assets/') && !keepAssets.has(path)) await cache.delete(request);
  }
  await Promise.all(assetUrls.map((url) => cacheUrl(cache, url)));
  await Promise.allSettled(SHELL_FILES.map((url) => cacheUrl(cache, url)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== TILE_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Map tiles: serve downloaded offline tiles first, then use the network.
  if (url.origin !== self.location.origin) {
    if (TILE_HOSTS.includes(url.hostname)) {
      event.respondWith(
        (async () => {
          try {
            const cache = await caches.open(TILE_CACHE);
            const cached = await cache.match(url.href, { ignoreVary: true });
            if (cached) return cached;
          } catch {
            // Fall through to the network.
          }
          return fetch(request);
        })(),
      );
    }
    return;
  }
  // Campsite and place data always need a live connection. Do not cache them.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put('/index.html', response.clone());
              await cache.put('/', response.clone());
            } catch {
              // The page still works even if the cache could not be updated.
            }
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cached = (await cache.match('/index.html')) || (await cache.match('/'));
          return cached || offlinePage();
        }),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const type = response.headers.get('content-type') || '';
          const cacheable =
            url.pathname.startsWith('/assets/') ||
            url.pathname.startsWith('/icons/') ||
            url.pathname === '/manifest.webmanifest' ||
            type.startsWith('image/') ||
            type.startsWith('font/');
          if (cacheable) await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return Response.error();
      }
    })(),
  );
});
