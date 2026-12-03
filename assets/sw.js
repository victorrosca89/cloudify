// sw.js — afișează notificările de sistem Cloudify și deschide aplicația la click.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '';
  e.waitUntil((async () => {
    const base = self.registration.scope.replace(/assets\/$/, '');
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.startsWith(base) && 'focus' in c) { await c.focus(); c.postMessage({ type: 'cloudify-open', link }); return; }
    }
    await self.clients.openWindow(base + link);
  })());
});
