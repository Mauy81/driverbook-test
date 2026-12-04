const SUPABASE_URL = 'https://drpgiwjwkfxztjbdyncm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8';
const VAPID_PUBLIC_KEY = 'BGoIs_sj3qfrDqtmo5qnMb2AOWtUTWTLyjnOKUEDigwGdF5IkwuHV9I76v4tFIbGkLrr01ePEbGdO8R0lehSPts';

const DRV_KEYS = {
    ACCESS_TOKEN: 'drv_access_token',
    REFRESH_TOKEN: 'drv_refresh_token',
    USER_ID: 'drv_user_id',
    USER_EMAIL: 'drv_user_email',
    RICORDAMI: 'drv_ricordami',
    TOKEN_EXP: 'drv_token_exp',
    PROFILO: 'drv_dati_profilo',
    PARTNER: 'drv_dati_partner',
    SERVIZI: 'drv_servizi_cache',
    VALUTAZIONI: 'drv_valutazioni_cache',
    PUSH_ATTIVO: 'drv_push_attivo'
};

let refreshInCorso = null;
let itiTelefonoProfilo = null;
let nuovaEmailInAttesa = '';
let msFiltroCorrente = 'dafare';
let msDataSelezionata = getOggiItaliaIso();
let msServiziLista = [];
let cartelloDatiCorrenti = { nome: '', cognome: '' };

function getStorageAttivo() {
    if (localStorage.getItem(DRV_KEYS.ACCESS_TOKEN)) {
        return localStorage;
    }
    if (sessionStorage.getItem(DRV_KEYS.ACCESS_TOKEN)) {
        return sessionStorage;
    }
    return localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true' ? localStorage : sessionStorage;
}

function getValoreSessione(chiave) {
    return localStorage.getItem(chiave) || sessionStorage.getItem(chiave) || null;
}

function salvaValoreSessione(chiave, valore, persistente) {
    const target = persistente ? localStorage : sessionStorage;
    const altro = persistente ? sessionStorage : localStorage;
    altro.removeItem(chiave);
    if (valore === null || valore === undefined) {
        target.removeItem(chiave);
    } else {
        target.setItem(chiave, valore);
    }
}

function pulisciSessioneLocale() {
    Object.values(DRV_KEYS).forEach(k => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
    });
}

function decodificaExpJwt(token) {
    try {
        const parti = token.split('.');
        if (parti.length !== 3) return 0;
        const base64 = parti[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        const payload = JSON.parse(json);
        return payload.exp ? Number(payload.exp) * 1000 : 0;
    } catch (e) {
        return 0;
    }
}

function salvaSessioneAuth(datiAuth, ricordamiFlag) {
    const persistente = ricordamiFlag !== undefined ? Boolean(ricordamiFlag) : (localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true');
    localStorage.setItem(DRV_KEYS.RICORDAMI, persistente ? 'true' : 'false');
    const expMs = datiAuth.access_token ? decodificaExpJwt(datiAuth.access_token) : 0;
    salvaValoreSessione(DRV_KEYS.ACCESS_TOKEN, datiAuth.access_token || null, persistente);
    salvaValoreSessione(DRV_KEYS.REFRESH_TOKEN, datiAuth.refresh_token || null, persistente);
    salvaValoreSessione(DRV_KEYS.TOKEN_EXP, expMs ? String(expMs) : null, persistente);
    if (datiAuth.user) {
        salvaValoreSessione(DRV_KEYS.USER_ID, datiAuth.user.id || null, persistente);
        salvaValoreSessione(DRV_KEYS.USER_EMAIL, datiAuth.user.email || null, persistente);
    }
    aggiornaStatoCacheSw(persistente);
}

async function aggiornaStatoCacheSw(ricordamiFlag) {
    try {
        if ('caches' in window) {
            const cache = await caches.open('driverbutler-driver-session');
            await cache.put('/auth-status', new Response(JSON.stringify({ ricordami: Boolean(ricordamiFlag) }), {
                headers: { 'Content-Type': 'application/json' }
            }));
        }
    } catch (e) {}
}

async function rinnovaTokenSupabase() {
    if (refreshInCorso) {
        return refreshInCorso;
    }
    refreshInCorso = (async () => {
        const refreshToken = getValoreSessione(DRV_KEYS.REFRESH_TOKEN);
        if (!refreshToken) return false;
        try {
            const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ refresh_token: refreshToken })
            });
            if (!res.ok) return false;
            const data = await res.json();
            if (data && data.access_token) {
                salvaSessioneAuth(data);
                return true;
            }
            return false;
        } catch (e) {
            return false;
        } finally {
            refreshInCorso = null;
        }
    })();
    return refreshInCorso;
}

async function assicuraTokenValido() {
    const token = getValoreSessione(DRV_KEYS.ACCESS_TOKEN);
    if (!token) return null;
    let exp = Number(getValoreSessione(DRV_KEYS.TOKEN_EXP) || 0);
    if (!exp) {
        exp = decodificaExpJwt(token);
        if (exp) {
            const persistente = localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true';
            salvaValoreSessione(DRV_KEYS.TOKEN_EXP, String(exp), persistente);
        }
    }
    if (exp && (exp - Date.now()) < 300000) {
        const rinnovato = await rinnovaTokenSupabase();
        if (!rinnovato && exp <= Date.now()) {
            return null;
        }
    }
    return getValoreSessione(DRV_KEYS.ACCESS_TOKEN);
}

async function fetchSupabase(endpoint, opzioni = {}, ritenta = true) {
    const token = await assicuraTokenValido();
    const headers = Object.assign({
        'apikey': SUPABASE_KEY,
        'Content-Type': 'application/json'
    }, opzioni.headers || {});
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${SUPABASE_URL}${endpoint}`, Object.assign({}, opzioni, { headers }));
    if (res.status === 401 && ritenta && getValoreSessione(DRV_KEYS.REFRESH_TOKEN)) {
        const ok = await rinnovaTokenSupabase();
        if (ok) {
            return fetchSupabase(endpoint, opzioni, false);
        }
    }
    return res;
}

function getNomePaginaCorrente() {
    const path = window.location.pathname;
    const file = path.substring(path.lastIndexOf('/') + 1);
    return file || 'index.html';
}

function isPaginaPubblica(nomePagina) {
    return nomePagina === '' || nomePagina === 'index.html' || nomePagina === 'pwreset_drv.html';
}

function getOggiItaliaIso() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
}

function formattaDataItaliana(dataIso) {
    if (!dataIso) return '-';
    const parti = String(dataIso).split('-');
    if (parti.length === 3) {
        return `${parti[2]}/${parti[1]}/${parti[0]}`;
    }
    return dataIso;
}

function formattaDataEstesaItaliana(dataIso) {
    if (!dataIso) return '';
    const d = new Date(`${dataIso}T12:00:00`);
    if (isNaN(d.getTime())) return formattaDataItaliana(dataIso);
    const giorni = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
    const mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    return `${giorni[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${mesi[d.getMonth()]} ${d.getFullYear()}`;
}

function formattaOra(oraStr) {
    if (!oraStr) return '-';
    return String(oraStr).slice(0, 5);
}

function escapeHtml(testo) {
    if (testo === null || testo === undefined) return '';
    return String(testo)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function mostraMessaggioInline(el, testo, isSuccesso = false) {
    if (!el) return;
    if (!testo) {
        el.textContent = '';
        el.classList.remove('mostra', 'messaggio-neutro');
        return;
    }
    el.textContent = testo;
    el.classList.add('mostra');
    if (isSuccesso) {
        el.classList.add('messaggio-neutro');
    } else {
        el.classList.remove('messaggio-neutro');
    }
}

function mostraModaleConferma({ titolo, testo, testoConferma = 'Conferma', testoAnnulla = 'Annulla', soloOk = false }) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.className = 'modale-overlay';

        const box = document.createElement('div');
        box.className = 'modale-box';

        const h3 = document.createElement('h3');
        h3.className = 'modale-titolo';
        h3.textContent = titolo;

        const p = document.createElement('p');
        p.className = 'modale-testo';
        p.textContent = testo;

        const btnContainer = document.createElement('div');
        btnContainer.className = soloOk ? 'modale-bottoni-container btn-singolo-container' : 'modale-bottoni-container';

        if (!soloOk) {
            const btnAnnulla = document.createElement('button');
            btnAnnulla.type = 'button';
            btnAnnulla.className = 'btn-modale-bianco';
            btnAnnulla.textContent = testoAnnulla;
            btnAnnulla.addEventListener('click', () => {
                overlay.remove();
                resolve(false);
            });
            btnContainer.appendChild(btnAnnulla);
        }

        const btnOk = document.createElement('button');
        btnOk.type = 'button';
        btnOk.className = 'btn-modale-bianco';
        btnOk.textContent = testoConferma;
        btnOk.addEventListener('click', () => {
            overlay.remove();
            resolve(true);
        });
        btnContainer.appendChild(btnOk);

        box.appendChild(h3);
        box.appendChild(p);
        box.appendChild(btnContainer);
        overlay.appendChild(box);
        document.body.appendChild(overlay);
    });
}

function mostraSchermataFeedback(container, { successo = true, titolo, testo, testoBottone = 'Torna al Login', urlBottone = 'index.html' }) {
    if (!container) return;
    const iconaSvg = successo
        ? '<svg class="feedback-icona feedback-icona-successo" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>'
        : '<svg class="feedback-icona feedback-icona-errore" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';

    container.innerHTML = `
        <div class="schermata-feedback">
            ${iconaSvg}
            <div class="feedback-titolo ${successo ? 'feedback-titolo-successo' : 'feedback-titolo-errore'}">${escapeHtml(titolo)}</div>
            <p class="feedback-testo">${escapeHtml(testo)}</p>
            <a href="${escapeHtml(urlBottone)}" class="btn">${escapeHtml(testoBottone)}</a>
        </div>
    `;
}

async function registraServiceWorkerDrv() {
    if (!('serviceWorker' in navigator)) return null;
    try {
        const reg = await navigator.serviceWorker.register('./service-worker_drv.js');
        return reg;
    } catch (e) {
        return null;
    }
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

async function sincronizzaAbbonamentoPushAutista(chiediPermesso = false) {
    try {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
        const uid = getValoreSessione(DRV_KEYS.USER_ID);
        if (!uid) return false;

        let permesso = Notification.permission;
        if (permesso === 'default' && chiediPermesso) {
            permesso = await Notification.requestPermission();
        }
        if (permesso !== 'granted') return false;

        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
            sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
        }
        if (!sub) return false;

        const subJson = sub.toJSON();
        const endpoint = subJson.endpoint;
        if (!endpoint) return false;

        await fetchSupabase(`/rest/v1/abbonamenti_push?user_id=eq.${encodeURIComponent(uid)}&ruolo=eq.autista`, {
            method: 'DELETE'
        });

        const resIns = await fetchSupabase('/rest/v1/abbonamenti_push', {
            method: 'POST',
            headers: { 'Prefer': 'return=minimal' },
            body: JSON.stringify({
                user_id: uid,
                ruolo: 'autista',
                dati_abbonamento: subJson,
                ultimo_accesso: new Date().toISOString()
            })
        });

        if (resIns.ok) {
            localStorage.setItem(DRV_KEYS.PUSH_ATTIVO, 'true');
            return true;
        }
        return false;
    } catch (e) {
        return false;
    }
}

async function rimuoviAbbonamentoPushAutista() {
    try {
        const uid = getValoreSessione(DRV_KEYS.USER_ID);
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration('./service-worker_drv.js');
            if (reg) {
                const sub = await reg.pushManager.getSubscription();
                if (sub) await sub.unsubscribe();
            }
        }
        if (uid) {
            await fetchSupabase(`/rest/v1/abbonamenti_push?user_id=eq.${encodeURIComponent(uid)}&ruolo=eq.autista`, {
                method: 'DELETE'
            });
        }
        localStorage.removeItem(DRV_KEYS.PUSH_ATTIVO);
    } catch (e) {}
}

async function eseguiLogoutCompleto(reindirizza = true) {
    try {
        const token = getValoreSessione(DRV_KEYS.ACCESS_TOKEN);
        if (token) {
            await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${token}`
                }
            }).catch(() => {});
        }
    } finally {
        pulisciSessioneLocale();
        try {
            if ('caches' in window) {
                const cache = await caches.open('driverbutler-driver-session');
                await cache.delete('/auth-status');
            }
        } catch (e) {}
        if (reindirizza) {
            window.location.href = 'index.html';
        }
    }
}

function renderMenuPrincipale() {
    const container = document.getElementById('menu-principale');
    if (!container) return;

    const pagina = getNomePaginaCorrente();
    const isLogged = Boolean(getValoreSessione(DRV_KEYS.ACCESS_TOKEN));
    const linkLogo = isLogged ? 'dashboard_drv.html' : 'index.html';

    let profiloCache = null;
    try {
        const raw = getValoreSessione(DRV_KEYS.PROFILO);
        if (raw) profiloCache = JSON.parse(raw);
    } catch (e) {}

    let serviziCache = [];
    try {
        const rawSrv = getValoreSessione(DRV_KEYS.SERVIZI);
        if (rawSrv) serviziCache = JSON.parse(rawSrv);
    } catch (e) {}

    const daFareCount = Array.isArray(serviziCache)
        ? serviziCache.filter(s => ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(s.stato)).length
        : 0;

    const hasAvvisoQualita = profiloCache && profiloCache.avviso_qualita === true;

    let htmlMenuDestra = '';
    let htmlSidebar = '';

    if (isLogged) {
        htmlMenuDestra = `
            <div class="menu-destra">
                <button type="button" id="btn_apri_menu_laterale" class="user-icon-btn" aria-label="Menu Utente">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="3" y1="12" x2="21" y2="12"></line>
                        <line x1="3" y1="6" x2="21" y2="6"></line>
                        <line x1="3" y1="18" x2="21" y2="18"></line>
                    </svg>
                </button>
            </div>
        `;

        const badgeServiziHtml = daFareCount > 0 ? `<span class="badge-menu-nuove" id="badge_menu_servizi">${daFareCount}</span>` : `<span class="badge-menu-nuove hidden" id="badge_menu_servizi">0</span>`;
        const badgeValutazioniHtml = hasAvvisoQualita ? `<span class="badge-menu-nuove" id="badge_menu_valutazioni">!</span>` : `<span class="badge-menu-nuove hidden" id="badge_menu_valutazioni">!</span>`;

        htmlSidebar = `
            <div id="menu-overlay" class="overlay"></div>
            <aside id="side-panel" class="side-panel">
                <div class="sidebar-sticky-header">
                    <div class="swipe-logout-container">
                        <div class="swipe-logout-track">
                            <span class="swipe-logout-text">SCORRI PER USCIRE</span>
                            <input type="range" id="slider_logout" class="swipe-logout-slider" min="0" max="100" value="0" data-no-dirty="true">
                        </div>
                    </div>
                </div>
                <div class="scrollable-menu">
                    <nav class="menu-items">
                        <a href="dashboard_drv.html" class="menu-item ${pagina === 'dashboard_drv.html' ? 'menu-item-attiva' : ''}">
                            <span>Pannello Utente</span>
                        </a>
                        <a href="imieiservizi_drv.html" class="menu-item menu-item-azione ${pagina === 'imieiservizi_drv.html' ? 'menu-item-attiva' : ''}">
                            <span>I Miei Servizi</span>
                            ${badgeServiziHtml}
                        </a>
                        <a href="valutazioni_drv.html" class="menu-item ${pagina === 'valutazioni_drv.html' ? 'menu-item-attiva' : ''}">
                            <span>Valutazioni</span>
                            ${badgeValutazioniHtml}
                        </a>
                        <a href="modprofilo_drv.html" class="menu-item ${pagina === 'modprofilo_drv.html' ? 'menu-item-attiva' : ''}">
                            <span>Modifica Profilo</span>
                        </a>
                        <a href="pwcambio_drv.html" class="menu-item ${pagina === 'pwcambio_drv.html' ? 'menu-item-attiva' : ''}">
                            <span>Cambio Password</span>
                        </a>
                    </nav>
                </div>
            </aside>
        `;
    } else if (pagina === 'pwreset_drv.html') {
        htmlMenuDestra = `
            <div class="menu-destra">
                <a href="index.html" class="user-icon-btn" aria-label="Torna al Login">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                        <polyline points="10 17 15 12 10 7"></polyline>
                        <line x1="15" y1="12" x2="3" y2="12"></line>
                    </svg>
                </a>
            </div>
        `;
    }

    container.innerHTML = `
        <header class="navbar">
            <a href="${linkLogo}" class="logo-container">
                <img src="../logo/logo.svg" alt="DriverButler" class="logo-icon">
                <img src="../logo/scritta.svg" alt="DriverButler" class="logo-text-img">
            </a>
            ${htmlMenuDestra}
        </header>
        ${htmlSidebar}
    `;

    if (isLogged) {
        inizializzaEventiSidebar();
    }
}

function inizializzaEventiSidebar() {
    const btnApri = document.getElementById('btn_apri_menu_laterale');
    const sidePanel = document.getElementById('side-panel');
    const overlay = document.getElementById('menu-overlay');
    const sliderLogout = document.getElementById('slider_logout');

    const chiudiSidebar = () => {
        if (sidePanel) sidePanel.classList.remove('open');
        if (overlay) overlay.classList.remove('open');
        document.body.classList.remove('no-scroll');
    };

    if (btnApri && sidePanel && overlay) {
        btnApri.addEventListener('click', () => {
            const isOpen = sidePanel.classList.contains('open');
            if (isOpen) {
                chiudiSidebar();
            } else {
                sidePanel.classList.add('open');
                overlay.classList.add('open');
                document.body.classList.add('no-scroll');
            }
        });
        overlay.addEventListener('click', chiudiSidebar);
    }

    if (sliderLogout) {
        const resetSlider = () => {
            if (Number(sliderLogout.value) < 92) {
                sliderLogout.value = '0';
            }
        };
        sliderLogout.addEventListener('input', () => {
            if (Number(sliderLogout.value) >= 92) {
                sliderLogout.disabled = true;
                eseguiLogoutCompleto(true);
            }
        });
        sliderLogout.addEventListener('mouseup', resetSlider);
        sliderLogout.addEventListener('touchend', resetSlider);
        sliderLogout.addEventListener('change', resetSlider);
    }
}

function inizializzaEyeButtons() {
    document.querySelectorAll('.eye-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target-input');
            const input = document.getElementById(targetId);
            if (!input) return;
            input.type = input.type === 'password' ? 'text' : 'password';
        });
    });
}

function mostraPopupIosSeNecessario() {
    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (!isIos || isStandalone || sessionStorage.getItem('drv_ios_popup_chiuso') === 'true') return;

    const popup = document.createElement('div');
    popup.className = 'ios-popup';
    popup.innerHTML = `
        <span class="close-popup" id="btn_chiudi_ios_popup">&times;</span>
        <div>Installa <strong>DB Autisti</strong> su iPhone: tocca Condividi <svg class="icona-inline-ios" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg> e poi <strong>Aggiungi alla schermata Home</strong>.</div>
    `;
    document.body.appendChild(popup);

    const btnChiudi = document.getElementById('btn_chiudi_ios_popup');
    if (btnChiudi) {
        btnChiudi.addEventListener('click', () => {
            sessionStorage.setItem('drv_ios_popup_chiuso', 'true');
            popup.remove();
        });
    }
}

async function verificaAccessoPagina() {
    const pagina = getNomePaginaCorrente();
    const token = await assicuraTokenValido();
    const isPubblica = isPaginaPubblica(pagina);

    if (!token && !isPubblica) {
        pulisciSessioneLocale();
        window.location.href = 'index.html';
        return false;
    }

    if (token && isPubblica) {
        window.location.href = 'dashboard_drv.html';
        return false;
    }

    if (token && !isPubblica) {
        try {
            const resRpc = await fetchSupabase('/rest/v1/rpc/check_stato_dipendente', {
                method: 'POST',
                body: JSON.stringify({})
            });
            if (resRpc.ok) {
                const righe = await resRpc.json();
                const info = Array.isArray(righe) && righe.length > 0 ? righe[0] : null;
                if (!info || info.stato_attivo !== true || (info.ruolo !== 'AUTISTA' && info.ruolo !== 'OPERATIVO')) {
                    await eseguiLogoutCompleto(true);
                    return false;
                }
            }
        } catch (e) {}
    }

    return true;
}

function inizializzaPaginaLogin() {
    const formLogin = document.getElementById('formLogin');
    if (!formLogin) return;

    const msgErrore = document.getElementById('messaggio_errore_server_login');
    const bloccoLogin = document.getElementById('blocco_dati_login');
    const bloccoOtp = document.getElementById('blocco_verifica_otp_login');
    const btnVerificaOtp = document.getElementById('btn_verifica_otp_login');
    const linkNuovoOtp = document.getElementById('link_invia_nuovo_otp_login');
    const msgOtp = document.getElementById('messaggio_errore_otp_login');

    let emailCorrenteLogin = '';
    let passwordCorrenteLogin = '';

    formLogin.addEventListener('submit', async e => {
        e.preventDefault();
        mostraMessaggioInline(msgErrore, '');

        const email = document.getElementById('email').value.trim().toLowerCase();
        const password = document.getElementById('password').value;
        const ricordami = document.getElementById('ricordami').checked;
        const btnSubmit = formLogin.querySelector('button[type="submit"]');

        emailCorrenteLogin = email;
        passwordCorrenteLogin = password;

        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Accesso in corso...';

        try {
            const resAuth = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            const datiAuth = await resAuth.json();

            if (!resAuth.ok) {
                const errMsg = (datiAuth.error_description || datiAuth.msg || '').toLowerCase();
                if (errMsg.includes('email not confirmed')) {
                    await fetch(`${SUPABASE_URL}/auth/v1/resend`, {
                        method: 'POST',
                        headers: {
                            'apikey': SUPABASE_KEY,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ type: 'signup', email })
                    });
                    bloccoLogin.classList.add('hidden');
                    bloccoOtp.classList.remove('hidden');
                    btnSubmit.disabled = false;
                    btnSubmit.textContent = 'Login';
                    return;
                }
                mostraMessaggioInline(msgErrore, 'Credenziali non valide. Controlla email e password.');
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Login';
                return;
            }

            salvaSessioneAuth(datiAuth, ricordami);

            const resDip = await fetchSupabase(`/rest/v1/dipendenti?id_dipendente=eq.${encodeURIComponent(datiAuth.user.id)}&select=*`);
            const listaDip = resDip.ok ? await resDip.json() : [];

            if (!Array.isArray(listaDip) || listaDip.length === 0) {
                await eseguiLogoutCompleto(false);
                mostraMessaggioInline(msgErrore, 'Account non abilitato all\'app Autisti.');
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Login';
                return;
            }

            const profilo = listaDip[0];
            if (profilo.ruolo !== 'AUTISTA' && !(profilo.ruolo === 'OPERATIVO' && profilo.abilitato_guida === true)) {
                await eseguiLogoutCompleto(false);
                mostraMessaggioInline(msgErrore, 'Questo profilo non è abilitato come autista.');
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Login';
                return;
            }

            const resStato = await fetchSupabase('/rest/v1/rpc/check_stato_dipendente', {
                method: 'POST',
                body: JSON.stringify({})
            });
            const righeStato = resStato.ok ? await resStato.json() : [];
            const statoEffettivo = Array.isArray(righeStato) && righeStato.length > 0 ? righeStato[0].stato_attivo : profilo.stato_attivo;

            if (statoEffettivo !== true) {
                await eseguiLogoutCompleto(false);
                mostraMessaggioInline(msgErrore, 'Il tuo account autista risulta disattivato. Contatta il tuo ufficio.');
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Login';
                return;
            }

            salvaValoreSessione(DRV_KEYS.PROFILO, JSON.stringify(profilo), ricordami);

            if (profilo.notifica_push !== false) {
                await sincronizzaAbbonamentoPushAutista(false);
            }

            window.location.href = 'dashboard_drv.html';
        } catch (err) {
            mostraMessaggioInline(msgErrore, 'Errore di connessione. Riprova tra qualche istante.');
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Login';
        }
    });

    if (btnVerificaOtp) {
        btnVerificaOtp.addEventListener('click', async () => {
            mostraMessaggioInline(msgOtp, '');
            const tokenOtp = document.getElementById('otp_code_login').value.trim();
            if (!/^\d{6}$/.test(tokenOtp)) {
                mostraMessaggioInline(msgOtp, 'Inserisci un codice valido a 6 cifre.');
                return;
            }
            btnVerificaOtp.disabled = true;
            btnVerificaOtp.textContent = 'Verifica in corso...';
            try {
                const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
                    method: 'POST',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        type: 'signup',
                        email: emailCorrenteLogin,
                        token: tokenOtp
                    })
                });
                if (!res.ok) {
                    mostraMessaggioInline(msgOtp, 'Codice non valido o scaduto.');
                    btnVerificaOtp.disabled = false;
                    btnVerificaOtp.textContent = 'Verifica Codice';
                    return;
                }
                bloccoOtp.classList.add('hidden');
                bloccoLogin.classList.remove('hidden');
                if (passwordCorrenteLogin) {
                    formLogin.dispatchEvent(new Event('submit'));
                } else {
                    mostraMessaggioInline(msgErrore, 'Account verificato. Ora puoi effettuare il login.', true);
                }
            } catch (e) {
                mostraMessaggioInline(msgOtp, 'Errore di rete durante la verifica.');
            }
            btnVerificaOtp.disabled = false;
            btnVerificaOtp.textContent = 'Verifica Codice';
        });
    }

    if (linkNuovoOtp) {
        linkNuovoOtp.addEventListener('click', async e => {
            e.preventDefault();
            mostraMessaggioInline(msgOtp, '');
            if (!emailCorrenteLogin) return;
            await fetch(`${SUPABASE_URL}/auth/v1/resend`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ type: 'signup', email: emailCorrenteLogin })
            });
            mostraMessaggioInline(msgOtp, 'Nuovo codice inviato via email.', true);
        });
    }
}

function validaComplessitaPassword(pwd) {
    return pwd.length >= 8 && /[A-Z]/.test(pwd) && /[a-z]/.test(pwd) && /[0-9]/.test(pwd);
}

function inizializzaPaginaResetPassword() {
    const formRecupero = document.getElementById('formRecuperoPassword');
    if (!formRecupero) return;

    const bloccoRichiesta = document.getElementById('blocco_richiesta_reset');
    const bloccoVerifica = document.getElementById('blocco_verifica_reset');
    const msgRecupero = document.getElementById('msg_recupero');
    const testoInvio = document.getElementById('testo_invio_reset_email');
    const formReset = document.getElementById('formResetPassword');
    const linkRinvia = document.getElementById('link_invia_nuovo_otp_reset');
    const msgServer = document.getElementById('messaggio_errore_server');
    const cardContenitore = bloccoRichiesta ? bloccoRichiesta.parentElement : null;

    let emailReset = '';

    formRecupero.addEventListener('submit', async e => {
        e.preventDefault();
        mostraMessaggioInline(msgRecupero, '');
        emailReset = document.getElementById('email_recupero').value.trim().toLowerCase();
        const btnInvia = document.getElementById('btn_invia_recupero');
        btnInvia.disabled = true;
        btnInvia.textContent = 'Invio in corso...';

        try {
            const res = await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: emailReset })
            });

            if (!res.ok) {
                mostraMessaggioInline(msgRecupero, 'Impossibile inviare il codice. Verifica l\'indirizzo email.');
                btnInvia.disabled = false;
                btnInvia.textContent = 'Invia Codice di Recupero';
                return;
            }

            if (testoInvio) {
                testoInvio.textContent = `Abbiamo inviato un codice di sicurezza a 6 cifre all'indirizzo ${emailReset}.`;
            }
            bloccoRichiesta.classList.add('hidden');
            bloccoVerifica.classList.remove('hidden');
        } catch (err) {
            mostraMessaggioInline(msgRecupero, 'Errore di connessione. Riprova.');
        }

        btnInvia.disabled = false;
        btnInvia.textContent = 'Invia Codice di Recupero';
    });

    if (linkRinvia) {
        linkRinvia.addEventListener('click', async e => {
            e.preventDefault();
            mostraMessaggioInline(msgServer, '');
            if (!emailReset) return;
            await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: emailReset })
            });
            mostraMessaggioInline(msgServer, 'Nuovo codice inviato.', true);
        });
    }

    if (formReset) {
        formReset.addEventListener('submit', async e => {
            e.preventDefault();
            mostraMessaggioInline(msgServer, '');
            const errPwd = document.getElementById('errore_password');
            const errCoin = document.getElementById('errore_coincidenza');
            errPwd.classList.add('hidden');
            errCoin.classList.add('hidden');

            const otp = document.getElementById('otp_code_reset').value.trim();
            const nuovaPassword = document.getElementById('password').value;
            const confermaPassword = document.getElementById('confermaPassword').value;
            const btnSalva = document.getElementById('btn_salva_password');

            if (!/^\d{6}$/.test(otp)) {
                mostraMessaggioInline(msgServer, 'Inserisci il codice OTP a 6 cifre.');
                return;
            }
            if (!validaComplessitaPassword(nuovaPassword)) {
                errPwd.classList.remove('hidden');
                return;
            }
            if (nuovaPassword !== confermaPassword) {
                errCoin.classList.remove('hidden');
                return;
            }

            btnSalva.disabled = true;
            btnSalva.textContent = 'Aggiornamento...';

            try {
                const resVerify = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
                    method: 'POST',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        type: 'recovery',
                        email: emailReset,
                        token: otp
                    })
                });

                const datiVerify = await resVerify.json();
                if (!resVerify.ok || !datiVerify.access_token) {
                    mostraMessaggioInline(msgServer, 'Codice di sicurezza non valido o scaduto.');
                    btnSalva.disabled = false;
                    btnSalva.textContent = 'Salva Nuova Password';
                    return;
                }

                const resUpdate = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
                    method: 'PUT',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Authorization': `Bearer ${datiVerify.access_token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ password: nuovaPassword })
                });

                if (!resUpdate.ok) {
                    mostraMessaggioInline(msgServer, 'Errore durante l\'aggiornamento della password.');
                    btnSalva.disabled = false;
                    btnSalva.textContent = 'Salva Nuova Password';
                    return;
                }

                await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
                    method: 'POST',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Authorization': `Bearer ${datiVerify.access_token}`
                    }
                }).catch(() => {});

                mostraSchermataFeedback(cardContenitore, {
                    successo: true,
                    titolo: 'PASSWORD AGGIORNATA',
                    testo: 'La tua nuova password è stata salvata correttamente. Ora puoi accedere con le nuove credenziali.',
                    testoBottone: 'Vai al Login',
                    urlBottone: 'index.html'
                });
            } catch (err) {
                mostraMessaggioInline(msgServer, 'Errore di rete. Riprova.');
                btnSalva.disabled = false;
                btnSalva.textContent = 'Salva Nuova Password';
            }
        });
    }
}

function aggiornaDomDashboard(profilo, partner) {
    const elNome = document.getElementById('dash_nome_autista');
    const elCodiceAut = document.getElementById('dash_codice_autista');
    const elAzienda = document.getElementById('dash_azienda_autista');
    const elCodicePrt = document.getElementById('dash_codice_partner_autista');

    if (profilo) {
        if (elNome) elNome.textContent = `${profilo.nome || ''} ${profilo.cognome || ''}`.trim() || 'Autista';
        if (elCodiceAut) elCodiceAut.textContent = profilo.codice_dipendente || '-';
    }
    if (partner) {
        if (elAzienda) elAzienda.textContent = partner.ragione_sociale || '-';
        if (elCodicePrt) elCodicePrt.textContent = partner.codice_partner || '-';
    }
}

async function inizializzaPaginaDashboard() {
    const cardHome = document.getElementById('card_home_azioni');
    if (!cardHome) return;

    const uid = getValoreSessione(DRV_KEYS.USER_ID);
    if (!uid) return;

    const persistente = localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true';
    let profiloCache = null;
    let partnerCache = null;

    try {
        const pRaw = getValoreSessione(DRV_KEYS.PROFILO);
        if (pRaw) profiloCache = JSON.parse(pRaw);
        const aRaw = getValoreSessione(DRV_KEYS.PARTNER);
        if (aRaw) partnerCache = JSON.parse(aRaw);
    } catch (e) {}

    if (profiloCache || partnerCache) {
        aggiornaDomDashboard(profiloCache, partnerCache);
    }

    try {
        const resDip = await fetchSupabase(`/rest/v1/dipendenti?id_dipendente=eq.${encodeURIComponent(uid)}&select=*`);
        if (resDip.ok) {
            const listaDip = await resDip.json();
            if (Array.isArray(listaDip) && listaDip.length > 0) {
                const profiloFresco = listaDip[0];
                salvaValoreSessione(DRV_KEYS.PROFILO, JSON.stringify(profiloFresco), persistente);
                aggiornaDomDashboard(profiloFresco, partnerCache);

                if (profiloFresco.notifica_push !== false) {
                    sincronizzaAbbonamentoPushAutista(false);
                }

                if (profiloFresco.id_partner) {
                    const resPrt = await fetchSupabase(`/rest/v1/partner?id_partner=eq.${encodeURIComponent(profiloFresco.id_partner)}&select=id_partner,ragione_sociale,codice_partner`);
                    if (resPrt.ok) {
                        const listaPrt = await resPrt.json();
                        if (Array.isArray(listaPrt) && listaPrt.length > 0) {
                            const partnerFresco = listaPrt[0];
                            salvaValoreSessione(DRV_KEYS.PARTNER, JSON.stringify(partnerFresco), persistente);
                            aggiornaDomDashboard(profiloFresco, partnerFresco);
                        }
                    }
                }
            }
        }
    } catch (e) {}
}

function getTestoStatoServizio(stato) {
    const mappa = {
        'ASSEGNATO': 'ASSEGNATO',
        'IN_STRADA': 'IN STRADA',
        'SUL_POSTO': 'SUL POSTO',
        'A_BORDO': 'A BORDO',
        'COMPLETATO': 'COMPLETATO',
        'ANNULLATO': 'ANNULLATO'
    };
    return mappa[stato] || stato || '';
}

function getTestoMotivoChiusura(motivo) {
    const mappa = {
        'ANNULLATO_SERVIZIO_NON_AVVIATO': 'Servizio non avviato entro i termini previsti',
        'ANNULLATO_PICKUP_NON_RAGGIUNTO': 'Punto di incontro non raggiunto entro i termini previsti',
        'ANNULLATO_SERVIZIO_NON_CONFERMATO_A_BORDO': 'Passeggero a bordo non confermato entro i termini previsti',
        'ANNULLATO_PASSEGGERO': 'Annullato dal passeggero',
        'NO_SHOW_PASSEGGERO': 'Passeggero non presentato (No-Show)'
    };
    return mappa[motivo] || motivo || 'Chiusura amministrativa';
}

function getConfigurazioneSwipeServizio(stato) {
    if (stato === 'ASSEGNATO') {
        return { prossimoStato: 'IN_STRADA', label: 'SCORRI: IN STRADA' };
    }
    if (stato === 'IN_STRADA') {
        return { prossimoStato: 'SUL_POSTO', label: 'SCORRI: SUL POSTO' };
    }
    if (stato === 'SUL_POSTO') {
        return { prossimoStato: 'A_BORDO', label: 'SCORRI: A BORDO' };
    }
    if (stato === 'A_BORDO') {
        return { prossimoStato: 'COMPLETATO', label: 'SCORRI: COMPLETATO' };
    }
    return null;
}

function creaLinkTelefono(numero) {
    if (!numero) return '-';
    const pulito = String(numero).replace(/\s+/g, '');
    return `<a href="tel:${escapeHtml(pulito)}" class="link-navigatore">${escapeHtml(numero)}</a>`;
}

function creaLinkNavigatore(indirizzo) {
    if (!indirizzo) return '-';
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(indirizzo)}`;
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="link-navigatore">${escapeHtml(indirizzo)}</a>`;
}

function calcolaFontCartello(spanEl, maxWidth, maxFontPx) {
    if (!spanEl) return;
    let size = maxFontPx;
    spanEl.style.fontSize = `${size}px`;
    while (spanEl.scrollWidth > maxWidth && size > 18) {
        size -= 2;
        spanEl.style.fontSize = `${size}px`;
    }
}

function apriCartelloBenvenuto(nomePax, cognomePax) {
    const overlay = document.getElementById('overlay_cartello_benvenuto');
    const elNome = document.getElementById('cartello_testo_nome');
    const elCognome = document.getElementById('cartello_testo_cognome');
    if (!overlay || !elNome || !elCognome) return;

    const nomeClean = (nomePax || '').trim().toUpperCase();
    const cognomeClean = (cognomePax || '').trim().toUpperCase();
    cartelloDatiCorrenti = { nome: nomeClean, cognome: cognomeClean };

    elNome.textContent = nomeClean;
    elCognome.textContent = cognomeClean;

    overlay.classList.remove('hidden');
    document.body.classList.add('no-scroll');

    requestAnimationFrame(() => {
        const larghezzaUtile = Math.max(240, window.innerWidth - 48);
        const maxFont = Math.min(110, Math.floor(window.innerHeight * 0.14));
        calcolaFontCartello(elNome, larghezzaUtile, maxFont);
        calcolaFontCartello(elCognome, larghezzaUtile, maxFont);
    });
}

function esportaCartelloPng() {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#00e65c';
    ctx.fillRect(140, 130, 8, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('DRIVERBUTLER', 170, 156);

    ctx.textAlign = 'center';
    const maxW = 1680;

    const disegnaRigaCentrata = (testo, yCenter, startSize) => {
        if (!testo) return;
        let fontSize = startSize;
        ctx.font = `bold ${fontSize}px Segoe UI, Arial, sans-serif`;
        while (ctx.measureText(testo).width > maxW && fontSize > 48) {
            fontSize -= 4;
            ctx.font = `bold ${fontSize}px Segoe UI, Arial, sans-serif`;
        }
        ctx.fillText(testo, canvas.width / 2, yCenter);
    };

    if (cartelloDatiCorrenti.nome && cartelloDatiCorrenti.cognome) {
        disegnaRigaCentrata(cartelloDatiCorrenti.nome, 480, 150);
        disegnaRigaCentrata(cartelloDatiCorrenti.cognome, 690, 165);
    } else {
        disegnaRigaCentrata(cartelloDatiCorrenti.nome || cartelloDatiCorrenti.cognome, 580, 165);
    }

    const link = document.createElement('a');
    const slug = `${cartelloDatiCorrenti.nome}_${cartelloDatiCorrenti.cognome}`.replace(/[^A-Z0-9_]/g, '') || 'PASSEGGERO';
    link.download = `Cartello_${slug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function inizializzaControlliCartello() {
    const overlay = document.getElementById('overlay_cartello_benvenuto');
    const btnChiudi = document.getElementById('btn_chiudi_cartello');
    const btnEsporta = document.getElementById('btn_esporta_cartello_png');

    if (btnChiudi && overlay) {
        btnChiudi.addEventListener('click', () => {
            overlay.classList.add('hidden');
            document.body.classList.remove('no-scroll');
        });
    }

    if (btnEsporta) {
        btnEsporta.addEventListener('click', esportaCartelloPng);
    }
}

async function verificaPermessoGps() {
    const boxGps = document.getElementById('box_permesso_gps_ms');
    const testoGps = document.getElementById('testo_permesso_gps_ms');
    const btnGps = document.getElementById('btn_azione_permesso_gps_ms');
    if (!boxGps || !testoGps || !btnGps) return;

    if (!('geolocation' in navigator)) {
        boxGps.classList.remove('hidden');
        testoGps.textContent = 'Geolocalizzazione non supportata da questo browser.';
        btnGps.classList.add('hidden');
        return;
    }

    if ('permissions' in navigator) {
        try {
            const status = await navigator.permissions.query({ name: 'geolocation' });
            if (status.state === 'denied') {
                boxGps.classList.remove('hidden');
                testoGps.textContent = 'Posizione GPS bloccata nelle impostazioni del browser. Abilita la geolocalizzazione per registrare gli stati del servizio.';
                btnGps.classList.add('hidden');
                return;
            }
            if (status.state === 'prompt') {
                boxGps.classList.remove('hidden');
                testoGps.textContent = 'Consenti l\'accesso alla posizione GPS per confermare l\'avanzamento dei servizi.';
                btnGps.textContent = 'ATTIVA GPS';
                btnGps.classList.remove('hidden');
                btnGps.onclick = () => {
                    navigator.geolocation.getCurrentPosition(
                        () => boxGps.classList.add('hidden'),
                        () => verificaPermessoGps(),
                        { enableHighAccuracy: true, timeout: 8000 }
                    );
                };
                return;
            }
            boxGps.classList.add('hidden');
        } catch (e) {}
    }
}

function rilevaPosizioneRapida() {
    return new Promise(resolve => {
        if (!('geolocation' in navigator)) {
            resolve(null);
            return;
        }
        navigator.geolocation.getCurrentPosition(
            pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 30000 }
        );
    });
}

function renderListaMieiServizi() {
    const listaEl = document.getElementById('lista_miei_servizi');
    const template = document.getElementById('template_miei_servizi_card');
    const boxFiltro = document.getElementById('box_filtro_miei_servizi');
    const voceDaFare = document.getElementById('voce_ms_dafare');
    const voceCompletati = document.getElementById('voce_ms_completati');
    const bottomBar = document.getElementById('bottom_bar_miei_servizi');
    const testoDataSel = document.getElementById('testo_ms_data_selezionata');
    const inputDataCal = document.getElementById('input_ms_data_calendario');

    if (!listaEl || !template) return;

    const statiAttivi = ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'];
    const statiChiusi = ['COMPLETATO', 'ANNULLATO'];

    const listaDaFare = msServiziLista.filter(s => statiAttivi.includes(s.stato));
    const listaCompletatiTutti = msServiziLista.filter(s => statiChiusi.includes(s.stato));

    if (boxFiltro) boxFiltro.classList.remove('hidden');
    if (voceDaFare) {
        voceDaFare.textContent = `Da fare (${listaDaFare.length})`;
        voceDaFare.classList.toggle('attivo', msFiltroCorrente === 'dafare');
    }
    if (voceCompletati) {
        voceCompletati.textContent = `Completati (${listaCompletatiTutti.length})`;
        voceCompletati.classList.toggle('attivo', msFiltroCorrente === 'completati');
    }

    if (bottomBar) {
        if (msFiltroCorrente === 'completati') {
            bottomBar.classList.remove('hidden');
            if (testoDataSel) testoDataSel.textContent = formattaDataEstesaItaliana(msDataSelezionata);
            if (inputDataCal) inputDataCal.value = msDataSelezionata;
        } else {
            bottomBar.classList.add('hidden');
        }
    }

    const elencoFiltrato = msFiltroCorrente === 'dafare'
        ? listaDaFare
        : listaCompletatiTutti.filter(s => s.data_partenza === msDataSelezionata);

    listaEl.innerHTML = '';

    if (elencoFiltrato.length === 0) {
        const msg = msFiltroCorrente === 'dafare'
            ? 'Nessun servizio assegnato da svolgere al momento.'
            : `Nessun servizio completato o chiuso in data ${formattaDataItaliana(msDataSelezionata)}.`;
        listaEl.innerHTML = `<div class="messaggio-stato-bacheca">${escapeHtml(msg)}</div>`;
        return;
    }

    elencoFiltrato.forEach(servizio => {
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');
        const headerTouch = clone.querySelector('[data-bind-action="toggle"]');

        const dataIt = formattaDataItaliana(servizio.data_partenza);
        const oraIt = formattaOra(servizio.ora_partenza);
        const tipoLbl = servizio.tipo_servizio === 'DISPOSIZIONE' ? `DISPOSIZIONE ${servizio.ore || 3}H` : 'TRANSFER';
        const intestazioneEl = clone.querySelector('[data-bind="intestazione_unificata"]');
        if (intestazioneEl) {
            intestazioneEl.textContent = `${dataIt} - ${oraIt} • ${tipoLbl}`;
            if (servizio.stato === 'ANNULLATO') {
                intestazioneEl.classList.remove('bacheca-data-evidenziata');
                intestazioneEl.classList.add('bacheca-data-scadenza');
            }
        }

        const badgeContainer = clone.querySelector('[data-bind-container="badge_ms_container"]');
        const badgeStato = clone.querySelector('[data-bind="badge_ms_stato"]');
        if (badgeContainer && badgeStato) {
            badgeContainer.classList.remove('hidden');
            badgeStato.textContent = getTestoStatoServizio(servizio.stato);
            if (['IN_STRADA', 'SUL_POSTO', 'A_BORDO', 'COMPLETATO'].includes(servizio.stato)) {
                badgeStato.classList.remove('cal-stato-da-assegnare');
                badgeStato.classList.add('cal-stato-assegnato');
            }
        }

        const partSint = clone.querySelector('[data-bind="partenza_sintesi"]');
        if (partSint) partSint.textContent = servizio.partenza || '-';

        const arrSintRiga = clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]');
        const arrSint = clone.querySelector('[data-bind="arrivo_sintesi"]');
        if (servizio.arrivo && arrSintRiga && arrSint) {
            arrSintRiga.classList.remove('hidden');
            arrSint.textContent = servizio.arrivo;
        }

        const nomeCompletoPax = `${servizio.nome_passeggero || ''} ${servizio.cognome_passeggero || ''}`.trim() || '-';
        const paxSint = clone.querySelector('[data-bind="pax_sintesi"]');
        if (paxSint) paxSint.textContent = nomeCompletoPax;

        const elNomePax = clone.querySelector('[data-bind="nome_passeggero"]');
        if (elNomePax) elNomePax.textContent = nomeCompletoPax;

        const elTelPax = clone.querySelector('[data-bind="tel_passeggero"]');
        if (elTelPax) elTelPax.innerHTML = creaLinkTelefono(servizio.tel_passeggero);

        if (servizio.chk_referente && (servizio.nome_referente || servizio.tel_referente)) {
            const refBlock = clone.querySelector('[data-bind-container="referente_block"]');
            if (refBlock) refBlock.classList.remove('hidden');
            const elNomeRef = clone.querySelector('[data-bind="nome_referente"]');
            const elTelRef = clone.querySelector('[data-bind="tel_referente"]');
            if (elNomeRef) elNomeRef.textContent = servizio.nome_referente || '-';
            if (elTelRef) elTelRef.innerHTML = creaLinkTelefono(servizio.tel_referente);
        }

        const elTipoFull = clone.querySelector('[data-bind="tipo_servizio_full"]');
        if (elTipoFull) elTipoFull.textContent = servizio.tipo_servizio === 'DISPOSIZIONE' ? 'Disposizione Oraria' : 'Transfer Point-to-Point';

        if (servizio.tipo_servizio === 'DISPOSIZIONE' && servizio.ore) {
            const durBlock = clone.querySelector('[data-bind-container="durata_block"]');
            const elDurata = clone.querySelector('[data-bind="durata"]');
            if (durBlock) durBlock.classList.remove('hidden');
            if (elDurata) elDurata.textContent = `${servizio.ore} ore`;
        }

        const elVettura = clone.querySelector('[data-bind="vettura_full"]');
        if (elVettura) elVettura.textContent = servizio.vettura_selezionata || '-';

        const elDataOraDett = clone.querySelector('[data-bind="data_ora_dettaglio"]');
        if (elDataOraDett) elDataOraDett.textContent = `${dataIt} alle ${oraIt}`;

        const elPartFull = clone.querySelector('[data-bind="partenza_full"]');
        if (elPartFull) elPartFull.innerHTML = creaLinkNavigatore(servizio.partenza);

        if (servizio.arrivo) {
            const arrFullBlock = clone.querySelector('[data-bind-container="arrivo_full_block"]');
            const elArrFull = clone.querySelector('[data-bind="arrivo_full"]');
            if (arrFullBlock) arrFullBlock.classList.remove('hidden');
            if (elArrFull) elArrFull.innerHTML = creaLinkNavigatore(servizio.arrivo);
        }

        if (servizio.itinerario_previsto) {
            const itinBlock = clone.querySelector('[data-bind-container="itinerario_previsto_block"]');
            const elItin = clone.querySelector('[data-bind="itinerario_previsto"]');
            if (itinBlock) itinBlock.classList.remove('hidden');
            if (elItin) elItin.textContent = servizio.itinerario_previsto;
        }

        if (servizio.info_trasporto) {
            const hubBlock = clone.querySelector('[data-bind-container="hub_block"]');
            const elHub = clone.querySelector('[data-bind="info_trasporto"]');
            if (hubBlock) hubBlock.classList.remove('hidden');
            if (elHub) elHub.textContent = servizio.info_trasporto;
        }

        const elPax = clone.querySelector('[data-bind="pax"]');
        const elGrandi = clone.querySelector('[data-bind="grandi"]');
        const elMano = clone.querySelector('[data-bind="mano"]');
        if (elPax) elPax.textContent = `${servizio.passeggeri || 1} Passeggeri`;
        if (elGrandi) elGrandi.textContent = `${servizio.bagagli_grandi || 0} Bagagli Grandi`;
        if (elMano) elMano.textContent = `${servizio.bagagli_mano || 0}`;

        const elNote = clone.querySelector('[data-bind="note_servizio"]');
        if (elNote) elNote.textContent = servizio.note || 'Nessuna nota';

        if (servizio.stato === 'ANNULLATO' && servizio.motivo_annullamento) {
            const sezChiusura = clone.querySelector('[data-bind-container="sezione_chiusura_ufficio"]');
            const elMotivo = clone.querySelector('[data-bind="motivo_chiusura_ufficio"]');
            if (sezChiusura) sezChiusura.classList.remove('hidden');
            if (elMotivo) elMotivo.textContent = getTestoMotivoChiusura(servizio.motivo_annullamento);
        }

        const elCod = clone.querySelector('[data-bind="codice_prenotazione_dettaglio"]');
        if (elCod) elCod.textContent = servizio.codice_prenotazione || '-';

        const btnCartello = clone.querySelector('[data-bind-action="cartello"]');
        if (btnCartello) {
            if (statiChiusi.includes(servizio.stato)) {
                btnCartello.classList.add('hidden');
            } else {
                btnCartello.addEventListener('click', () => {
                    apriCartelloBenvenuto(servizio.nome_passeggero, servizio.cognome_passeggero);
                });
            }
        }

        const swipeContainer = clone.querySelector('[data-bind-container="swipe_container"]');
        const configSwipe = getConfigurazioneSwipeServizio(servizio.stato);

        if (!configSwipe && swipeContainer) {
            swipeContainer.classList.add('hidden');
        } else if (configSwipe && swipeContainer) {
            const swipeLabel = clone.querySelector('[data-bind="swipe_label"]');
            const swipeInput = clone.querySelector('[data-bind="swipe_input"]');
            const msgSwipe = clone.querySelector('[data-bind="msg_stato_swipe"]');
            const noShowContainer = clone.querySelector('[data-bind-container="noshow_container"]');
            const btnNoShow = clone.querySelector('[data-bind-action="noshow"]');

            if (swipeLabel) swipeLabel.textContent = configSwipe.label;

            if (servizio.stato === 'SUL_POSTO' && noShowContainer && btnNoShow) {
                noShowContainer.classList.remove('hidden');
                btnNoShow.addEventListener('click', async () => {
                    const conferma = await mostraModaleConferma({
                        titolo: 'Conferma No-Show',
                        testo: 'Confermi che il passeggero non si è presentato al punto di incontro dopo il tempo di attesa previsto?',
                        testoConferma: 'Conferma No-Show'
                    });
                    if (!conferma) return;
                    btnNoShow.disabled = true;
                    await aggiornaStatoServizioAutista(servizio, 'COMPLETATO', msgSwipe, { isNoShow: true });
                });
            }

            if (swipeInput) {
                const resetSwipe = () => {
                    if (Number(swipeInput.value) < 92) {
                        swipeInput.value = '0';
                    }
                };
                swipeInput.addEventListener('input', async () => {
                    if (Number(swipeInput.value) >= 92) {
                        swipeInput.disabled = true;
                        const ok = await aggiornaStatoServizioAutista(servizio, configSwipe.prossimoStato, msgSwipe);
                        if (!ok) {
                            swipeInput.disabled = false;
                            swipeInput.value = '0';
                        }
                    }
                });
                swipeInput.addEventListener('mouseup', resetSwipe);
                swipeInput.addEventListener('touchend', resetSwipe);
                swipeInput.addEventListener('change', resetSwipe);
            }
        }

        if (headerTouch && card) {
            headerTouch.addEventListener('click', () => {
                card.classList.toggle('aperta');
            });
        }

        listaEl.appendChild(clone);
    });
}

async function aggiornaStatoServizioAutista(servizio, nuovoStato, msgEl, opzioni = {}) {
    mostraMessaggioInline(msgEl, 'Aggiornamento stato in corso...', true);
    const pos = await rilevaPosizioneRapida();

    const payloadUpdate = {
        stato: nuovoStato
    };

    if (nuovoStato === 'COMPLETATO') {
        payloadUpdate.ts_completato = new Date().toISOString();
    }

    if (opzioni.isNoShow) {
        const notaEsistente = servizio.note ? `${servizio.note} | ` : '';
        payloadUpdate.note = `${notaEsistente}[NO-SHOW SEGNALATO DALL'AUTISTA]`;
    }

    if (pos) {
        payloadUpdate.ultima_lat_autista = pos.lat;
        payloadUpdate.ultima_lng_autista = pos.lng;
    }

    try {
        let res = await fetchSupabase(`/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}`, {
            method: 'PATCH',
            headers: { 'Prefer': 'return=representation' },
            body: JSON.stringify(payloadUpdate)
        });

        if (!res.ok && (payloadUpdate.ultima_lat_autista !== undefined)) {
            delete payloadUpdate.ultima_lat_autista;
            delete payloadUpdate.ultima_lng_autista;
            res = await fetchSupabase(`/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}`, {
                method: 'PATCH',
                headers: { 'Prefer': 'return=representation' },
                body: JSON.stringify(payloadUpdate)
            });
        }

        if (!res.ok) {
            mostraMessaggioInline(msgEl, 'Impossibile aggiornare lo stato. Verifica la connessione.');
            return false;
        }

        const aggiornati = await res.json();
        if (Array.isArray(aggiornati) && aggiornati.length > 0) {
            const idx = msServiziLista.findIndex(s => s.codice_prenotazione === servizio.codice_prenotazione);
            if (idx !== -1) {
                msServiziLista[idx] = aggiornati[0];
            }
            const persistente = localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true';
            salvaValoreSessione(DRV_KEYS.SERVIZI, JSON.stringify(msServiziLista), persistente);
            renderMenuPrincipale();
            renderListaMieiServizi();
            return true;
        }

        mostraMessaggioInline(msgEl, 'Servizio non più modificabile.');
        return false;
    } catch (e) {
        mostraMessaggioInline(msgEl, 'Errore di rete durante l\'aggiornamento.');
        return false;
    }
}

function spostaDataSelezionata(giorniDelta) {
    const d = new Date(`${msDataSelezionata}T12:00:00`);
    if (isNaN(d.getTime())) return;
    d.setDate(d.getDate() + giorniDelta);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    msDataSelezionata = `${yyyy}-${mm}-${dd}`;
    renderListaMieiServizi();
}

async function inizializzaPaginaMieiServizi() {
    const cardMs = document.getElementById('card_miei_servizi');
    if (!cardMs) return;

    const uid = getValoreSessione(DRV_KEYS.USER_ID);
    if (!uid) return;

    inizializzaControlliCartello();
    verificaPermessoGps();

    const params = new URLSearchParams(window.location.search);
    const dataParam = params.get('data');
    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) {
        msDataSelezionata = dataParam;
    }

    const btnFiltro = document.getElementById('btn_filtro_miei_servizi');
    if (btnFiltro) {
        btnFiltro.addEventListener('click', () => {
            msFiltroCorrente = msFiltroCorrente === 'dafare' ? 'completati' : 'dafare';
            renderListaMieiServizi();
        });
    }

    const btnPrec = document.getElementById('btn_ms_giorno_prec');
    const btnSucc = document.getElementById('btn_ms_giorno_succ');
    const inputCal = document.getElementById('input_ms_data_calendario');

    if (btnPrec) btnPrec.addEventListener('click', () => spostaDataSelezionata(-1));
    if (btnSucc) btnSucc.addEventListener('click', () => spostaDataSelezionata(1));
    if (inputCal) {
        inputCal.addEventListener('change', () => {
            if (inputCal.value) {
                msDataSelezionata = inputCal.value;
                renderListaMieiServizi();
            }
        });
    }

    try {
        const cacheRaw = getValoreSessione(DRV_KEYS.SERVIZI);
        if (cacheRaw) {
            msServiziLista = JSON.parse(cacheRaw);
            if (dataParam && Array.isArray(msServiziLista)) {
                const haChiusiInData = msServiziLista.some(s => s.data_partenza === dataParam && ['COMPLETATO', 'ANNULLATO'].includes(s.stato));
                const haAttiviInData = msServiziLista.some(s => s.data_partenza === dataParam && ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(s.stato));
                if (haChiusiInData && !haAttiviInData) {
                    msFiltroCorrente = 'completati';
                }
            }
            renderListaMieiServizi();
        }
    } catch (e) {}

    try {
        const res = await fetchSupabase(`/rest/v1/prenotazioni?id_dipendente=eq.${encodeURIComponent(uid)}&select=*&order=data_partenza.asc,ora_partenza.asc`);
        if (res.ok) {
            const datiFreschi = await res.json();
            if (Array.isArray(datiFreschi)) {
                msServiziLista = datiFreschi;
                if (dataParam) {
                    const haChiusiInData = msServiziLista.some(s => s.data_partenza === dataParam && ['COMPLETATO', 'ANNULLATO'].includes(s.stato));
                    const haAttiviInData = msServiziLista.some(s => s.data_partenza === dataParam && ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(s.stato));
                    if (haChiusiInData && !haAttiviInData) {
                        msFiltroCorrente = 'completati';
                    }
                }
                const persistente = localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true';
                salvaValoreSessione(DRV_KEYS.SERVIZI, JSON.stringify(msServiziLista), persistente);
                renderMenuPrincipale();
                renderListaMieiServizi();
            }
        }
    } catch (e) {
        if (msServiziLista.length === 0) {
            const listaEl = document.getElementById('lista_miei_servizi');
            if (listaEl) {
                listaEl.innerHTML = '<div class="msg-lista-errore">Errore durante il caricamento dei servizi.</div>';
            }
        }
    }
}

function renderContenutoValutazioni(profilo, votiLista) {
    const contenitore = document.getElementById('contenitore_valutazioni');
    if (!contenitore) return;

    const media = profilo && profilo.media_voti !== null && profilo.media_voti !== undefined
        ? Number(profilo.media_voti).toFixed(2).replace('.', ',')
        : '-';
    const totale = profilo && profilo.totale_corse_valutate ? Number(profilo.totale_corse_valutate) : 0;
    const isBloccatoDef = profilo && profilo.bloccato_definitivo === true;
    const sospesoFino = profilo && profilo.sospeso_fino_a ? new Date(profilo.sospeso_fino_a) : null;
    const isSospesoTemp = sospesoFino && sospesoFino > new Date();
    const hasAvviso = profilo && profilo.avviso_qualita === true;

    let alertHtml = '';
    if (isBloccatoDef) {
        alertHtml = `
            <div class="checkout-style-block">
                <div class="bacheca-sezione-titolo bacheca-sezione-titolo-rosso">PROFILO SOSPESO DEFINITIVAMENTE</div>
                <p class="testo-non-abilitato">Il tuo profilo ha superato il limite massimo di sospensioni per media valutazioni inferiore a 4,00 su 6,00.</p>
            </div>
        `;
    } else if (isSospesoTemp) {
        const dataFine = sospesoFino.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' });
        alertHtml = `
            <div class="checkout-style-block">
                <div class="bacheca-sezione-titolo bacheca-sezione-titolo-rosso">SOSPENSIONE TEMPORANEA ATTIVA</div>
                <p class="testo-non-abilitato">Sei temporaneamente sospeso dalle nuove assegnazioni fino al ${escapeHtml(dataFine)} a causa della media inferiore a 4,00.</p>
            </div>
        `;
    } else if (hasAvviso) {
        alertHtml = `
            <div class="checkout-style-block">
                <div class="bacheca-sezione-titolo bacheca-sezione-titolo-rosso">AVVISO QUALITÀ</div>
                <p class="testo-non-abilitato">La tua media valutazioni è scesa sotto 4,50 su 6,00. Sotto 4,00 scatterà la sospensione temporanea dalle assegnazioni.</p>
            </div>
        `;
    }

    let listaVotiHtml = '';
    if (Array.isArray(votiLista) && votiLista.length > 0) {
        const righe = votiLista.map(v => {
            const dataVoto = v.created_at ? new Date(v.created_at).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' }) : '-';
            const stelle = '★'.repeat(Math.max(1, Math.min(6, Number(v.voto || 5))));
            const tipoVoto = v.voto_automatico ? 'Automatico' : 'Passeggero';
            return `
                <div class="checkout-style-row">
                    <span class="checkout-style-label">${escapeHtml(dataVoto)} • ${escapeHtml(tipoVoto)}</span>
                    <span class="checkout-style-value">${escapeHtml(stelle)} (${escapeHtml(String(v.voto))}/6)</span>
                </div>
            `;
        }).join('');

        listaVotiHtml = `
            <div class="checkout-style-block margine-bacheca-dettaglio">
                <div class="bacheca-sezione-titolo">ULTIME VALUTAZIONI (FINESTRA 30 CORSE)</div>
                ${righe}
            </div>
        `;
    } else {
        listaVotiHtml = '<div class="messaggio-stato-bacheca">Nessuna valutazione ancora registrata.</div>';
    }

    contenitore.innerHTML = `
        ${alertHtml}
        <div class="checkout-style-block">
            <div class="bacheca-sezione-titolo">RIEPILOGO PERSONALE</div>
            <div class="checkout-style-row">
                <span class="checkout-style-label">Media Valutazioni (scala 1 - 6)</span>
                <span class="checkout-style-value">${escapeHtml(media)} / 6,00</span>
            </div>
            <div class="checkout-style-row">
                <span class="checkout-style-label">Corse Valutate nella Finestra Attuale</span>
                <span class="checkout-style-value">${escapeHtml(String(totale))}</span>
            </div>
        </div>
        ${listaVotiHtml}
    `;
}

async function inizializzaPaginaValutazioni() {
    const contenitore = document.getElementById('contenitore_valutazioni');
    if (!contenitore) return;

    const uid = getValoreSessione(DRV_KEYS.USER_ID);
    if (!uid) return;

    const persistente = localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true';
    let profiloCache = null;
    let votiCache = [];

    try {
        const pRaw = getValoreSessione(DRV_KEYS.PROFILO);
        if (pRaw) profiloCache = JSON.parse(pRaw);
        const vRaw = getValoreSessione(DRV_KEYS.VALUTAZIONI);
        if (vRaw) votiCache = JSON.parse(vRaw);
    } catch (e) {}

    if (profiloCache) {
        renderContenutoValutazioni(profiloCache, votiCache);
    }

    try {
        const [resDip, resVoti] = await Promise.all([
            fetchSupabase(`/rest/v1/dipendenti?id_dipendente=eq.${encodeURIComponent(uid)}&select=*`),
            fetchSupabase(`/rest/v1/valutazioni_servizi?id_dipendente=eq.${encodeURIComponent(uid)}&select=voto,voto_automatico,created_at&order=created_at.desc&limit=30`)
        ]);

        if (resDip.ok) {
            const listaDip = await resDip.json();
            if (Array.isArray(listaDip) && listaDip.length > 0) {
                profiloCache = listaDip[0];
                salvaValoreSessione(DRV_KEYS.PROFILO, JSON.stringify(profiloCache), persistente);
            }
        }

        if (resVoti.ok) {
            const listaVoti = await resVoti.json();
            if (Array.isArray(listaVoti)) {
                votiCache = listaVoti;
                salvaValoreSessione(DRV_KEYS.VALUTAZIONI, JSON.stringify(votiCache), persistente);
            }
        }

        renderMenuPrincipale();
        renderContenutoValutazioni(profiloCache, votiCache);
    } catch (e) {
        if (!profiloCache) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Errore durante il caricamento delle valutazioni.</div>';
        }
    }
}

function popolaFormProfiloAutista(profilo) {
    if (!profilo) return;
    const elNome = document.getElementById('profilo_nome');
    const elCognome = document.getElementById('profilo_cognome');
    const elEmail = document.getElementById('profilo_email');
    const elTel = document.getElementById('profilo_telefono');
    const elRuoloNum = document.getElementById('profilo_numero_ruolo');
    const elAutocert = document.getElementById('profilo_autocert_patente');
    const elPush = document.getElementById('profilo_notificaPush');

    if (elNome) elNome.value = profilo.nome || '';
    if (elCognome) elCognome.value = profilo.cognome || '';
    if (elEmail) elEmail.value = profilo.email || getValoreSessione(DRV_KEYS.USER_EMAIL) || '';
    if (elRuoloNum) elRuoloNum.value = profilo.numero_ruolo || '';
    if (elAutocert) elAutocert.checked = Boolean(profilo.autocertificazione_patente);
    if (elPush) elPush.checked = profilo.notifica_push !== false;

    if (elTel) {
        if (itiTelefonoProfilo && profilo.telefono) {
            itiTelefonoProfilo.setNumber(profilo.telefono);
        } else {
            elTel.value = profilo.telefono || '';
        }
    }
}

async function inizializzaPaginaModProfilo() {
    const formProfilo = document.getElementById('formModificaProfilo');
    if (!formProfilo) return;

    const uid = getValoreSessione(DRV_KEYS.USER_ID);
    if (!uid) return;

    const persistente = localStorage.getItem(DRV_KEYS.RICORDAMI) === 'true';
    const elTel = document.getElementById('profilo_telefono');
    const msgStato = document.getElementById('msg_stato_profilo');
    const btnTestPush = document.getElementById('btn_test_notifiche_profilo');
    const chkPush = document.getElementById('profilo_notificaPush');

    if (elTel && window.intlTelInput) {
        itiTelefonoProfilo = window.intlTelInput(elTel, {
            initialCountry: 'it',
            preferredCountries: ['it', 'ch', 'fr', 'de', 'gb', 'us'],
            separateDialCode: true,
            utilsScript: 'https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js'
        });
    }

    let profiloCorrente = null;
    try {
        const pRaw = getValoreSessione(DRV_KEYS.PROFILO);
        if (pRaw) {
            profiloCorrente = JSON.parse(pRaw);
            popolaFormProfiloAutista(profiloCorrente);
        }
    } catch (e) {}

    try {
        const resDip = await fetchSupabase(`/rest/v1/dipendenti?id_dipendente=eq.${encodeURIComponent(uid)}&select=*`);
        if (resDip.ok) {
            const lista = await resDip.json();
            if (Array.isArray(lista) && lista.length > 0) {
                profiloCorrente = lista[0];
                salvaValoreSessione(DRV_KEYS.PROFILO, JSON.stringify(profiloCorrente), persistente);
                popolaFormProfiloAutista(profiloCorrente);
            }
        }
    } catch (e) {}

    if (chkPush) {
        chkPush.addEventListener('change', async () => {
            if (chkPush.checked) {
                const ok = await sincronizzaAbbonamentoPushAutista(true);
                if (!ok) {
                    chkPush.checked = false;
                    mostraMessaggioInline(msgStato, 'Permesso notifiche push negato dal browser.');
                } else {
                    mostraMessaggioInline(msgStato, 'Notifiche push attivate.', true);
                }
            } else {
                await rimuoviAbbonamentoPushAutista();
                mostraMessaggioInline(msgStato, 'Notifiche push disattivate.', true);
            }
        });
    }

    if (btnTestPush) {
        btnTestPush.addEventListener('click', async () => {
            mostraMessaggioInline(msgStato, '');
            const ok = await sincronizzaAbbonamentoPushAutista(true);
            if (!ok) {
                mostraMessaggioInline(msgStato, 'Abilita prima il permesso notifiche sul dispositivo.');
                return;
            }
            if ('serviceWorker' in navigator) {
                const reg = await navigator.serviceWorker.ready;
                await reg.showNotification('DB Autisti - Test Notifica', {
                    body: 'Le notifiche push risultano configurate correttamente su questo dispositivo.',
                    icon: '../logo/icona-pwa-drv.png',
                    badge: '../logo/badge-bianco.png',
                    tag: 'driverbutler-test-drv'
                });
                mostraMessaggioInline(msgStato, 'Notifica di controllo inviata.', true);
            }
        });
    }

    const bloccoPwdEmail = document.getElementById('blocco_sicurezza_email_password');
    const bloccoOtpEmail = document.getElementById('blocco_sicurezza_email_otp');
    const formPwdEmail = document.getElementById('form_sicurezza_password_email');
    const formOtpEmail = document.getElementById('form_sicurezza_otp_email');
    const btnAnnullaEmail = document.getElementById('btn_annulla_mod_email');
    const linkRinviaOtpEmail = document.getElementById('link_rinvia_otp_email');

    formProfilo.addEventListener('submit', async e => {
        e.preventDefault();
        mostraMessaggioInline(msgStato, '');

        const nome = document.getElementById('profilo_nome').value.trim();
        const cognome = document.getElementById('profilo_cognome').value.trim();
        const emailNuova = document.getElementById('profilo_email').value.trim().toLowerCase();
        const numeroRuolo = document.getElementById('profilo_numero_ruolo').value.trim();
        const autocertPatente = document.getElementById('profilo_autocert_patente').checked;
        const notificaPush = chkPush ? chkPush.checked : true;
        const telefono = itiTelefonoProfilo ? itiTelefonoProfilo.getNumber() : elTel.value.trim();

        const btnSalva = document.getElementById('btn_salva_profilo');
        btnSalva.disabled = true;
        btnSalva.textContent = 'Salvataggio...';

        try {
            const resPatch = await fetchSupabase(`/rest/v1/dipendenti?id_dipendente=eq.${encodeURIComponent(uid)}`, {
                method: 'PATCH',
                headers: { 'Prefer': 'return=representation' },
                body: JSON.stringify({
                    nome,
                    cognome,
                    telefono,
                    numero_ruolo: numeroRuolo,
                    autocertificazione_patente: autocertPatente,
                    notifica_push: notificaPush
                })
            });

            if (!resPatch.ok) {
                mostraMessaggioInline(msgStato, 'Errore durante il salvataggio dei dati.');
                btnSalva.disabled = false;
                btnSalva.textContent = 'Salva Modifiche Profilo';
                return;
            }

            const aggiornati = await resPatch.json();
            if (Array.isArray(aggiornati) && aggiornati.length > 0) {
                profiloCorrente = aggiornati[0];
                salvaValoreSessione(DRV_KEYS.PROFILO, JSON.stringify(profiloCorrente), persistente);
            }

            const emailAttuale = (profiloCorrente && profiloCorrente.email ? profiloCorrente.email : getValoreSessione(DRV_KEYS.USER_EMAIL) || '').toLowerCase();

            if (emailNuova && emailNuova !== emailAttuale) {
                const resCheck = await fetchSupabase('/rest/v1/rpc/check_email_esistente', {
                    method: 'POST',
                    body: JSON.stringify({ email_check: emailNuova })
                });
                const esisteGia = resCheck.ok ? await resCheck.json() : false;
                if (esisteGia === true) {
                    mostraMessaggioInline(msgStato, 'Questo indirizzo email è già registrato su un altro account.');
                    btnSalva.disabled = false;
                    btnSalva.textContent = 'Salva Modifiche Profilo';
                    return;
                }

                nuovaEmailInAttesa = emailNuova;
                formProfilo.classList.add('hidden');
                bloccoPwdEmail.classList.remove('hidden');
                btnSalva.disabled = false;
                btnSalva.textContent = 'Salva Modifiche Profilo';
                return;
            }

            mostraMessaggioInline(msgStato, 'Profilo aggiornato con successo.', true);
        } catch (err) {
            mostraMessaggioInline(msgStato, 'Errore di connessione. Riprova.');
        }

        btnSalva.disabled = false;
        btnSalva.textContent = 'Salva Modifiche Profilo';
    });

    if (btnAnnullaEmail) {
        btnAnnullaEmail.addEventListener('click', () => {
            nuovaEmailInAttesa = '';
            bloccoPwdEmail.classList.add('hidden');
            formProfilo.classList.remove('hidden');
            if (profiloCorrente) {
                document.getElementById('profilo_email').value = profiloCorrente.email || '';
            }
        });
    }

    if (formPwdEmail) {
        formPwdEmail.addEventListener('submit', async e => {
            e.preventDefault();
            const msgErrPwd = document.getElementById('msg_errore_password_email');
            mostraMessaggioInline(msgErrPwd, '');

            const pwdAttuale = document.getElementById('password_attuale_email').value;
            const emailAttuale = getValoreSessione(DRV_KEYS.USER_EMAIL);
            const btnConf = document.getElementById('btn_conferma_password_email');

            btnConf.disabled = true;
            btnConf.textContent = 'Verifica...';

            try {
                const resLogin = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
                    method: 'POST',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email: emailAttuale, password: pwdAttuale })
                });

                if (!resLogin.ok) {
                    mostraMessaggioInline(msgErrPwd, 'Password attuale non corretta.');
                    btnConf.disabled = false;
                    btnConf.textContent = 'Procedi';
                    return;
                }

                const datiAuth = await resLogin.json();
                salvaSessioneAuth(datiAuth, persistente);

                const resUser = await fetchSupabase('/auth/v1/user', {
                    method: 'PUT',
                    body: JSON.stringify({ email: nuovaEmailInAttesa })
                });

                if (!resUser.ok) {
                    mostraMessaggioInline(msgErrPwd, 'Impossibile avviare il cambio email.');
                    btnConf.disabled = false;
                    btnConf.textContent = 'Procedi';
                    return;
                }

                bloccoPwdEmail.classList.add('hidden');
                bloccoOtpEmail.classList.remove('hidden');
            } catch (err) {
                mostraMessaggioInline(msgErrPwd, 'Errore di rete. Riprova.');
            }

            btnConf.disabled = false;
            btnConf.textContent = 'Procedi';
        });
    }

    if (linkRinviaOtpEmail) {
        linkRinviaOtpEmail.addEventListener('click', async e => {
            e.preventDefault();
            const msgErrOtp = document.getElementById('msg_errore_otp_email');
            if (!nuovaEmailInAttesa) return;
            await fetchSupabase('/auth/v1/user', {
                method: 'PUT',
                body: JSON.stringify({ email: nuovaEmailInAttesa })
            });
            mostraMessaggioInline(msgErrOtp, 'Nuovo codice inviato alla nuova email.', true);
        });
    }

    if (formOtpEmail) {
        formOtpEmail.addEventListener('submit', async e => {
            e.preventDefault();
            const msgErrOtp = document.getElementById('msg_errore_otp_email');
            mostraMessaggioInline(msgErrOtp, '');

            const otp = document.getElementById('otp_code_nuova_email').value.trim();
            const btnVer = document.getElementById('btn_verifica_otp_email');

            if (!/^\d{6}$/.test(otp)) {
                mostraMessaggioInline(msgErrOtp, 'Inserisci il codice a 6 cifre.');
                return;
            }

            btnVer.disabled = true;
            btnVer.textContent = 'Verifica...';

            try {
                const resVerify = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
                    method: 'POST',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        type: 'email_change',
                        email: nuovaEmailInAttesa,
                        token: otp
                    })
                });

                const datiVer = await resVerify.json();
                if (!resVerify.ok) {
                    mostraMessaggioInline(msgErrOtp, 'Codice non valido o scaduto.');
                    btnVer.disabled = false;
                    btnVer.textContent = 'Verifica Codice';
                    return;
                }

                if (datiVer.access_token) {
                    salvaSessioneAuth(datiVer, persistente);
                }

                salvaValoreSessione(DRV_KEYS.USER_EMAIL, nuovaEmailInAttesa, persistente);
                if (profiloCorrente) {
                    profiloCorrente.email = nuovaEmailInAttesa;
                    salvaValoreSessione(DRV_KEYS.PROFILO, JSON.stringify(profiloCorrente), persistente);
                }

                bloccoOtpEmail.classList.add('hidden');
                formProfilo.classList.remove('hidden');
                mostraMessaggioInline(msgStato, 'Indirizzo email aggiornato e verificato con successo.', true);
            } catch (err) {
                mostraMessaggioInline(msgErrOtp, 'Errore di rete. Riprova.');
            }

            btnVer.disabled = false;
            btnVer.textContent = 'Verifica Codice';
        });
    }
}

function inizializzaPaginaCambioPassword() {
    const btnRichiedi = document.getElementById('btn_modifica_password');
    if (!btnRichiedi) return;

    const bloccoRichiesta = document.getElementById('blocco_richiesta_cambio');
    const bloccoVerifica = document.getElementById('blocco_verifica_cambio');
    const msgRichiesta = document.getElementById('msg_richiesta_cambio');
    const formCambio = document.getElementById('formCambioPasswordInterno');
    const linkRinvia = document.getElementById('link_invia_nuovo_otp_cambio');
    const msgServer = document.getElementById('messaggio_errore_server_cambio');
    const cardSicurezza = document.getElementById('card_sicurezza');

    const emailUtente = getValoreSessione(DRV_KEYS.USER_EMAIL);

    btnRichiedi.addEventListener('click', async () => {
        mostraMessaggioInline(msgRichiesta, '');
        if (!emailUtente) {
            mostraMessaggioInline(msgRichiesta, 'Sessione non valida. Effettua nuovamente il login.');
            return;
        }
        btnRichiedi.disabled = true;
        btnRichiedi.textContent = 'Invio codice...';

        try {
            const res = await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: emailUtente })
            });

            if (!res.ok) {
                mostraMessaggioInline(msgRichiesta, 'Impossibile inviare il codice di sicurezza.');
                btnRichiedi.disabled = false;
                btnRichiedi.textContent = 'Invia Codice di Sicurezza';
                return;
            }

            bloccoRichiesta.classList.add('hidden');
            bloccoVerifica.classList.remove('hidden');
        } catch (e) {
            mostraMessaggioInline(msgRichiesta, 'Errore di connessione. Riprova.');
            btnRichiedi.disabled = false;
            btnRichiedi.textContent = 'Invia Codice di Sicurezza';
        }
    });

    if (linkRinvia) {
        linkRinvia.addEventListener('click', async e => {
            e.preventDefault();
            if (!emailUtente) return;
            await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: emailUtente })
            });
            mostraMessaggioInline(msgServer, 'Nuovo codice inviato via email.', true);
        });
    }

    if (formCambio) {
        formCambio.addEventListener('submit', async e => {
            e.preventDefault();
            mostraMessaggioInline(msgServer, '');
            const errPwd = document.getElementById('errore_password');
            const errCoin = document.getElementById('errore_coincidenza');
            errPwd.classList.add('hidden');
            errCoin.classList.add('hidden');

            const otp = document.getElementById('otp_code_cambio').value.trim();
            const nuovaPassword = document.getElementById('password').value;
            const confermaPassword = document.getElementById('confermaPassword').value;
            const btnSalva = document.getElementById('btn_salva_password_interna');

            if (!/^\d{6}$/.test(otp)) {
                mostraMessaggioInline(msgServer, 'Inserisci il codice OTP a 6 cifre.');
                return;
            }
            if (!validaComplessitaPassword(nuovaPassword)) {
                errPwd.classList.remove('hidden');
                return;
            }
            if (nuovaPassword !== confermaPassword) {
                errCoin.classList.remove('hidden');
                return;
            }

            btnSalva.disabled = true;
            btnSalva.textContent = 'Aggiornamento...';

            try {
                const resVerify = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
                    method: 'POST',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        type: 'recovery',
                        email: emailUtente,
                        token: otp
                    })
                });

                const datiVer = await resVerify.json();
                if (!resVerify.ok || !datiVer.access_token) {
                    mostraMessaggioInline(msgServer, 'Codice di sicurezza non valido o scaduto.');
                    btnSalva.disabled = false;
                    btnSalva.textContent = 'Salva Nuova Password';
                    return;
                }

                const resUpd = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
                    method: 'PUT',
                    headers: {
                        'apikey': SUPABASE_KEY,
                        'Authorization': `Bearer ${datiVer.access_token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ password: nuovaPassword })
                });

                if (!resUpd.ok) {
                    mostraMessaggioInline(msgServer, 'Errore durante il salvataggio della nuova password.');
                    btnSalva.disabled = false;
                    btnSalva.textContent = 'Salva Nuova Password';
                    return;
                }

                salvaSessioneAuth(datiVer);

                mostraSchermataFeedback(cardSicurezza, {
                    successo: true,
                    titolo: 'PASSWORD MODIFICATA',
                    testo: 'La tua password è stata aggiornata correttamente.',
                    testoBottone: 'Torna al Pannello',
                    urlBottone: 'dashboard_drv.html'
                });
            } catch (err) {
                mostraMessaggioInline(msgServer, 'Errore di rete. Riprova.');
                btnSalva.disabled = false;
                btnSalva.textContent = 'Salva Nuova Password';
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    registraServiceWorkerDrv();
    renderMenuPrincipale();
    inizializzaEyeButtons();
    mostraPopupIosSeNecessario();

    const accessoOk = await verificaAccessoPagina();
    if (!accessoOk) return;

    const pagina = getNomePaginaCorrente();
    if (pagina === '' || pagina === 'index.html') {
        inizializzaPaginaLogin();
    } else if (pagina === 'pwreset_drv.html') {
        inizializzaPaginaResetPassword();
    } else if (pagina === 'dashboard_drv.html') {
        inizializzaPaginaDashboard();
    } else if (pagina === 'imieiservizi_drv.html') {
        inizializzaPaginaMieiServizi();
    } else if (pagina === 'valutazioni_drv.html') {
        inizializzaPaginaValutazioni();
    } else if (pagina === 'modprofilo_drv.html') {
        inizializzaPaginaModProfilo();
    } else if (pagina === 'pwcambio_drv.html') {
        inizializzaPaginaCambioPassword();
    }
});