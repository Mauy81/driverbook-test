const CACHE_NAME = 'driverbutler-pax-cache';
const urlsToCache = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './traduzioni.js',
    './checkout.js',
    './prenotazione.js',
    './viaggiprogrammati.js',
    './viaggistorico.js',
    '../logo/icona-pwa.png',
    '../logo/badge-bianco.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    const cacheConsentite = [
        'driverbutler-pax-cache',
        'driverbutler-pax-session',
        'partner-driverbutler-cache',
        'driverbutler-partner-session',
        'driver-driverbutler-cache',
        'driverbutler-driver-session'
    ];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (!cacheConsentite.includes(cacheName)) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
        return;
    }
    event.respondWith(
        fetch(new Request(event.request, { cache: 'no-store' }))
        .then(response => {
            if (response && response.status === 200 && response.type === 'basic') {
                const responseToCache = response.clone();
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, responseToCache);
                });
            }
            return response;
        })
        .catch(() => {
            return caches.match(event.request);
        })
    );
});

self.addEventListener('push', event => {
    event.waitUntil((async () => {
        try {
            const cache = await caches.open('driverbutler-pax-session');
            const res = await cache.match('/auth-status');

            if (res) {
                const authStatus = await res.json();
                const tutteLeFinestre = await clients.matchAll({ type: 'window', includeUncontrolled: true });
                const finestrePax = tutteLeFinestre.filter(c => c.url && c.url.startsWith(self.registration.scope));

                if (authStatus.ricordami === false && finestrePax.length === 0) {
                    const sub = await self.registration.pushManager.getSubscription();
                    if (sub) await sub.unsubscribe();
                    await cache.delete('/auth-status');
                    return;
                }
            }

            let urlDestinazione = './viaggiprogrammati.html';
            let titoloNotifica = "Aggiornamento Viaggio";
            let corpoNotifica = "Controlla i tuoi viaggi in programma per i dettagli.";
            let tagNotifica = 'db-pax-' + Date.now();

            if (event.data) {
                try {
                    const payload = event.data.json();
                    if (payload.url) urlDestinazione = payload.url;
                    if (payload.title) titoloNotifica = payload.title;
                    if (payload.body) corpoNotifica = payload.body;
                    if (payload.tag) tagNotifica = payload.tag;
                } catch (e) {}
            }

            if ('setAppBadge' in navigator) {
                navigator.setAppBadge(1).catch(() => {});
            }

            await self.registration.showNotification(titoloNotifica, {
                body: corpoNotifica,
                icon: '../logo/icona-pwa.png',
                badge: '../logo/badge-bianco.png',
                data: {
                    url: urlDestinazione
                },
                tag: tagNotifica,
                renotify: true,
                vibrate: [200, 100, 200]
            });

        } catch (e) {
            console.error(e);
        }
    })());
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    const urlRelativo = (event.notification.data && event.notification.data.url)
        ? event.notification.data.url
        : './viaggiprogrammati.html';
    const scopeApp = self.registration.scope;
    const urlAssoluto = new URL(urlRelativo, scopeApp).href;

    event.waitUntil((async () => {
        if ('clearAppBadge' in navigator) {
            navigator.clearAppBadge().catch(() => {});
        }

        const finestre = await clients.matchAll({ type: 'window', includeUncontrolled: true });
        const finestreApp = finestre.filter(c => c.url && c.url.startsWith(scopeApp));

        for (const client of finestreApp) {
            try {
                if ('focus' in client) {
                    await client.focus();
                }
                if ('navigate' in client) {
                    await client.navigate(urlAssoluto);
                }
                return;
            } catch (e) {}
        }

        if (clients.openWindow) {
            await clients.openWindow(urlAssoluto);
        }
    })());
});