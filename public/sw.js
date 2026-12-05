// Overseer service worker. Two jobs:
//  1. Show push alerts and open the app when one is tapped (unchanged from before).
//  2. Cache the app shell (the built JS/CSS, icons, manifest) so the app still opens offline.
// API calls (/api/*) are deliberately never intercepted here, even to serve a cached copy: offline
// handling of app DATA is Dexie's job (src/offline/), not the service worker's — a silently stale GET
// response would be a correctness bug, not a convenience. Only static, build-output assets are cached.

const SHELL_CACHE = 'overseer-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Drop any previous shell cache version so nothing stale lingers across deploys.
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('overseer-shell-') && n !== SHELL_CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

function isShellRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith('/api/')) return false;
  return request.mode === 'navigate' || /\.(js|css|woff2?|png|svg|webmanifest|ico)$/.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!isShellRequest(request)) return; // let the browser handle it normally (API calls, cross-origin, etc.)

  event.respondWith(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);

      // Navigations (loading the app itself): network first, so a new deploy is picked up immediately;
      // fall back to whatever shell we last cached only when there's no connection at all.
      if (request.mode === 'navigate') {
        try {
          const fresh = await fetch(request);
          void cache.put('/index.html', fresh.clone());
          return fresh;
        } catch {
          return (await cache.match('/index.html')) ?? Response.error();
        }
      }

      // Everything else (hashed JS/CSS bundles, icons): cache-first. A hashed filename never changes
      // meaning, so serving a cached copy is never "stale" the way an API response would be.
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const fresh = await fetch(request);
        if (fresh.ok) void cache.put(request, fresh.clone());
        return fresh;
      } catch {
        return cached ?? Response.error();
      }
    })()
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Overseer', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { link: typeof data.link === 'string' ? data.link : '/' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const wanted = new URL((event.notification.data && event.notification.data.link) || '/', self.location.origin);
  // Only ever open pages of this app, whatever a message says
  const url = wanted.origin === self.location.origin ? wanted.href : self.location.origin + '/';

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin) {
          await w.focus();
          if ('navigate' in w) {
            try {
              await w.navigate(url);
            } catch (e) {
              /* the page stays where it is */
            }
          }
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
