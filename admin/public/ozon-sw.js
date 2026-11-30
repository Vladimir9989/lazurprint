/* global ozonStorage */
importScripts('assets/ozon-storage.js');

const cacheName = 'lazur-ozon-v2';
const base = self.registration.scope;
const capture = new URL('ozon-capture.php', base).href;
const drafts = new URL('ozon.php', base).pathname;
const logout = new URL('logout.php', base).pathname;
const sharedStyle = new URL('assets/style.css', base).href;
const files = [
    capture,
    'assets/style.css',
    'assets/ozon.css',
    'assets/ozon-storage.js',
    'assets/ozon-offline.js',
].map(path => new URL(path, base).href);

self.addEventListener('install', event => {
    const requests = files.map(url => new Request(url, { cache: 'reload' }));
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith('lazur-ozon-v') && key !== cacheName)
        .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;
    if (files.includes(url.href) && (url.href !== sharedStyle || event.request.referrer === capture)) {
        event.respondWith(caches.open(cacheName).then(cache => cache.match(event.request))
            .then(cached => cached || fetch(event.request)));
    } else if (event.request.mode === 'navigate' && url.pathname === drafts) {
        event.respondWith(fetch(event.request).catch(() =>
            Response.redirect(capture, 302)));
    } else if (event.request.mode === 'navigate' && url.pathname === logout) {
        event.respondWith(ozonStorage.setOwner(null).catch(() => {}).then(() => fetch(event.request)));
    }
});
