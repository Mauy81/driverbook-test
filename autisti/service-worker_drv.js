const CACHE_NAME = 'driver-driverbutler-cache';
const urlsToCache = [
    './',
    './index.html',
    './style_drv.css',
    './script_drv.js',
    '../logo/icona-pwa-drv.png',
    '../logo/badge-bianco.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    const cacheConsentite = [CACHE_NAME, 'driverbutler-driver-session'];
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
            const cache = await caches.open('driverbutler-driver-session');
            const res = await cache.match('/auth-status');

            if (res) {
                const authStatus = await res.json();
                const tutteLeFinestre = await clients.matchAll({ type: 'window', includeUncontrolled: true });
                const finestreAutisti = tutteLeFinestre.filter(c => c.url.includes('/autisti/'));

                if (authStatus.ricordami === false && finestreAutisti.length === 0) {
                    const sub = await self.registration.pushManager.getSubscription();
                    if (sub) await sub.unsubscribe();
                    await cache.delete('/auth-status');
                    return;
                }
            }

            let urlDestinazione = './imieiservizi_drv.html';
            let payloadDati = {};
            if (event.data) {
                try {
                    payloadDati = event.data.json();
                    if (payloadDati.url_drv) urlDestinazione = payloadDati.url_drv;
                    else if (payloadDati.url) urlDestinazione = payloadDati.url;
                } catch (e) {}
            }

            if (payloadDati.tipo === 'PROMEMORIA_SERVIZIO') {
                await self.registration.showNotification(payloadDati.title || "Promemoria Servizio", {
                    body: payloadDati.body || "Controlla lo stato del servizio.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: 'driverbutler-promemoria-servizio-drv',
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'SERVIZIO_ANNULLATO') {
                const isSilenziosa = payloadDati.silenziosa !== false;
                const opzioniAnnullamento = {
                    body: payloadDati.body || "Un servizio assegnato è stato annullato.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || 'driverbutler-annullamento-drv',
                    renotify: !isSilenziosa,
                    silent: isSilenziosa
                };

                if (!isSilenziosa) {
                    opzioniAnnullamento.vibrate = [200, 100, 200];
                }

                await self.registration.showNotification(payloadDati.title || "Servizio Annullato", opzioniAnnullamento);
                return;
            }

            if (payloadDati.tipo === 'ALLERTA_VALUTAZIONE') {
                await self.registration.showNotification(payloadDati.title || "Aggiornamento Valutazioni", {
                    body: payloadDati.body || "Controlla la sezione Valutazioni nel tuo pannello.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: 'driverbutler-valutazioni-drv',
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            const isSilenziosa = payloadDati.silenziosa !== false;
            const opzioni = {
                body: payloadDati.body || "Controlla la sezione I Miei Servizi per i dettagli.",
                icon: '../logo/icona-pwa-drv.png',
                badge: '../logo/badge-bianco.png',
                data: {
                    url: urlDestinazione
                },
                tag: payloadDati.tag || 'driverbutler-assegnazione-drv',
                renotify: !isSilenziosa,
                silent: isSilenziosa
            };

            if (!isSilenziosa) {
                opzioni.vibrate = [200, 100, 200];
            }

            await self.registration.showNotification(payloadDati.title || "Nuovo servizio assegnato", opzioni);

        } catch (e) {
            console.error(e);
        }
    })());
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    const urlDestinazione = (event.notification.data && event.notification.data.url) ? event.notification.data.url : './imieiservizi_drv.html';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(finestre => {
            for (let i = 0; i < finestre.length; i++) {
                const client = finestre[i];
                if (client.url.includes('/autisti/') && 'focus' in client) {
                    client.navigate(urlDestinazione);
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(urlDestinazione);
            }
        })
    );
});