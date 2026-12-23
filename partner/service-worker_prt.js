const CACHE_NAME = 'partner-driverbutler-cache';
const urlsToCache = [
    './',
    './index.html',
    './style_prt.css',
    './script_prt.js',
    './bacheca_prt.js',
    './calendario_prt.js',
    './dipendenti_prt.js',
    './flotta_prt.js',
    './imieiservizi_prt.js',
    './planning_prt.js',
    './serviziextra_prt.js',
    './eccedenze_prt.js',
    './turni_prt.js',
    './valutazioni_prt.js',
    './abbonamento_prt.js',
    '../logo/icona-pwa-prt.png',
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
            const cache = await caches.open('driverbutler-partner-session');
            const res = await cache.match('/auth-status');

            if (res) {
                const authStatus = await res.json();
                const tutteLeFinestre = await clients.matchAll({ type: 'window', includeUncontrolled: true });
                const finestrePartner = tutteLeFinestre.filter(c => c.url && c.url.startsWith(self.registration.scope));

                if (authStatus.ricordami === false && finestrePartner.length === 0) {
                    const sub = await self.registration.pushManager.getSubscription();
                    if (sub) await sub.unsubscribe();
                    await cache.delete('/auth-status');
                    return;
                }
            }

            let urlDestinazione = './bacheca_prt.html';
            let payloadDati = {};
            if (event.data) {
                try {
                    payloadDati = event.data.json();
                    if (payloadDati.url_prt) urlDestinazione = payloadDati.url_prt;
                    else if (payloadDati.url) urlDestinazione = payloadDati.url;
                } catch (e) {}
            }

            if (payloadDati.tipo === 'POSIZIONE_PASSEGGERO') {
                await self.registration.showNotification(payloadDati.title || "Partner • Posizione passeggero", {
                    body: payloadDati.body || "Il passeggero ti ha inviato la sua posizione esatta. Tocca per aprire il servizio.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || ('db-prt-pos-' + Date.now()),
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'PROMEMORIA_SERVIZIO') {
                await self.registration.showNotification(payloadDati.title || "Partner • Promemoria servizio", {
                    body: payloadDati.body || "Controlla lo stato del servizio.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || ('db-prt-prm-' + Date.now()),
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'SOLLECITO_SCADENZA') {
                const oraItaliaStr = new Date().toLocaleString('en-US', {
                    timeZone: 'Europe/Rome',
                    hour: 'numeric',
                    hour12: false
                });
                const oraItalia = parseInt(oraItaliaStr, 10);
                const isNotte = (oraItalia >= 22 || oraItalia < 7);

                const opzioniSollecito = {
                    body: payloadDati.body || "Sta scadendo una richiesta di servizio. Apri la bacheca e prendila in carico prima che venga annullata.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || ('db-prt-sol-' + Date.now()),
                    renotify: true,
                    silent: isNotte
                };

                if (!isNotte) {
                    opzioniSollecito.vibrate = [200, 100, 200];
                }

                await self.registration.showNotification(payloadDati.title || "Partner • Richiesta in scadenza", opzioniSollecito);
                return;
            }

            if (payloadDati.tipo === 'SERVIZIO_ANNULLATO') {
                const isSilenziosa = payloadDati.silenziosa === true;
                const opzioniAnnullamento = {
                    body: payloadDati.body || "Un servizio è stato annullato dal passeggero.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || 'db-prt-ann',
                    renotify: !isSilenziosa,
                    silent: isSilenziosa
                };

                if (!isSilenziosa) {
                    opzioniAnnullamento.vibrate = [200, 100, 200];
                }

                await self.registration.showNotification(payloadDati.title || "Partner • Servizio annullato", opzioniAnnullamento);
                return;
            }

            if (payloadDati.tipo === 'ALLERTA_VALUTAZIONE') {
                await self.registration.showNotification(payloadDati.title || "Partner • Aggiornamento valutazioni", {
                    body: payloadDati.body || "Controlla la sezione Valutazioni nel tuo pannello.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || 'db-prt-val',
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'AVVISO_ABBONAMENTO') {
                await self.registration.showNotification(payloadDati.title || "Partner • Abbonamento Pro", {
                    body: payloadDati.body || "Controlla lo stato del tuo Piano Pro nella sezione Abbonamento.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione || './abbonamento_prt.html'
                    },
                    tag: payloadDati.tag || 'db-prt-abb',
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'ECCEDENZA_AGGIORNAMENTO') {
                await self.registration.showNotification(payloadDati.title || "Partner • Aggiornamento eccedenza", {
                    body: payloadDati.body || "Controlla la sezione Eccedenze per i dettagli.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione
                    },
                    tag: payloadDati.tag || ('db-prt-ecc-' + Date.now()),
                    renotify: false,
                    silent: true
                });
                return;
            }

            if (payloadDati.tipo === 'ECCEDENZA_SCADUTA') {
                await self.registration.showNotification(payloadDati.title || "Partner • Eccedenza scaduta", {
                    body: payloadDati.body || "Nessuna azienda ha preso in carico il servizio. L'eccedenza è stata rimossa dalla Bacheca e spostata in \"Scadute\".",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione || './eccedenze_prt.html?tab=scadute'
                    },
                    tag: payloadDati.tag || ('db-prt-ecc-scad-' + Date.now()),
                    renotify: true,
                    vibrate: [200, 100, 200]
                });
                return;
            }

            if (payloadDati.tipo === 'NUOVA_CORSA' || (!payloadDati.tipo && !payloadDati.title)) {
                const tagCorse = payloadDati.tag || 'db-prt-corse';
                const notifiche = await self.registration.getNotifications({ tag: tagCorse });
                let conteggio = 1;

                if (notifiche && notifiche.length > 0) {
                    const vecchia = notifiche[0];
                    if (vecchia.data && vecchia.data.conteggio) {
                        conteggio = vecchia.data.conteggio + 1;
                    }
                }

                const titoloNotifica = conteggio === 1
                    ? "Partner • 1 nuovo servizio disponibile"
                    : `Partner • ${conteggio} nuovi servizi disponibili`;

                if ('setAppBadge' in navigator) {
                    navigator.setAppBadge(conteggio).catch(() => {});
                }

                await self.registration.showNotification(titoloNotifica, {
                    body: payloadDati.body || "Controlla la bacheca per i dettagli.",
                    icon: '../logo/icona-pwa-prt.png',
                    badge: '../logo/badge-bianco.png',
                    data: {
                        url: urlDestinazione,
                        conteggio: conteggio
                    },
                    tag: tagCorse,
                    silent: true
                });
                return;
            }

            await self.registration.showNotification(payloadDati.title || "Partner • Aggiornamento", {
                body: payloadDati.body || "Apri l'app per i dettagli.",
                icon: '../logo/icona-pwa-prt.png',
                badge: '../logo/badge-bianco.png',
                data: {
                    url: urlDestinazione
                },
                tag: payloadDati.tag || ('db-prt-gen-' + Date.now()),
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
        : './bacheca_prt.html';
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