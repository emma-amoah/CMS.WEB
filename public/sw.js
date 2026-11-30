// Overseer service worker: it exists only to show push alerts and to open the app when one is tapped.
// It does not cache pages or intercept requests, so it cannot serve stale content.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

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
