/* TradingMiu — service worker do site/PWA: recebe o Web Push dos alertas na nuvem e mostra a notificação */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'TradingMiu', body = d.body || '';
  e.waitUntil(self.registration.showNotification(title, {
    body, icon: '/icon.png', badge: '/icon.png', tag: 'tm-' + (d.t || Date.now()), renotify: true, data: { url: '/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow((e.notification.data && e.notification.data.url) || '/');
  }));
});
