const CACHE_NAME = 'driver-driverbutler-cache';
const urlsToCache = [
    './',
    './index.html',
    './style_drv.css',
    './script_drv.js',
    './imieiservizi_drv.js',
    './turni_drv.js',
    './valutazioni_drv.js',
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
            const cache = await caches.open('driverbutler-driver-session');
            const res = await cache.match('/auth-status');

            if (res) {
                const authStatus = await res.json();
                const tutteLeFinestre = await clients.matchAll({ type: 'window', includeUncontrolled: true });
                const finestreAutisti = tutteLeFinestre.filter(c => c.url && c.url.startsWith(self.registration.scope));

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

            if (payloadDati.tipo === 'POSIZIONE_PASSEGGERO') {
                await self.registration.showNotification(payloadDati.title || "Autista • Posizione passeggero", {
                    body: payloadDati.body || "Il passeggero ti ha inviato la sua posizione esatta. Tocca per aprire il servizio.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || ('db-drv-pos-' + Date.now()),
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'PROMEMORIA_SERVIZIO') {
                await self.registration.showNotification(payloadDati.title || "Autista • Promemoria servizio", {
                    body: payloadDati.body || "Controlla lo stato del servizio.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || ('db-drv-prm-' + Date.now()),
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'ALLERTA_VALUTAZIONE') {
                await self.registration.showNotification(payloadDati.title || "Autista • Aggiornamento valutazioni", {
                    body: payloadDati.body || "Controlla la sezione Valutazioni nel tuo pannello.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || 'db-drv-val',
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'NUOVA_ASSEGNAZIONE' || (!payloadDati.tipo && !payloadDati.title)) {
                const tagAss = payloadDati.tag || 'db-drv-ass';
                const notifiche = await self.registration.getNotifications({ tag: tagAss });
                let conteggio = 1;

                if (notifiche && notifiche.length > 0) {
                    const vecchia = notifiche[0];
                    if (vecchia.data && vecchia.data.conteggio) {
                        conteggio = vecchia.data.conteggio + 1;
                    }
                }

                const titoloNotifica = conteggio === 1
                    ? "Autista • 1 nuovo servizio assegnato"
                    : `Autista • ${conteggio} nuovi servizi assegnati`;

                if ('setAppBadge' in navigator) {
                    navigator.setAppBadge(conteggio).catch(() => {});
                }

                await self.registration.showNotification(titoloNotifica, {
                    body: payloadDati.body || "Controlla la sezione I Miei Servizi per i dettagli.",
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione,
                        conteggio: conteggio
                    },
                    tag: tagAss,
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            await self.registration.showNotification(payloadDati.title || "Autista • Aggiornamento", {
                body: payloadDati.body || "Apri l'app per i dettagli.",
                icon: '../logo/icona-pwa-drv.png',
                badge: '../logo/badge-bianco.png',
                data: {
                    url: urlDestinazione
                },
                tag: payloadDati.tag || ('db-drv-gen-' + Date.now()),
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
        : './imieiservizi_drv.html';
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