(function() {
    const chiaviIsolate = ['driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page', 'driverbutler_ricordami', 'driverbutler_lang'];

    document.addEventListener("DOMContentLoaded", function() {
        const percorsoCorrenteMenu = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];

        const isPaginaPubblica = ['index.html', 'pwreset_drv.html'].includes(percorsoCorrenteMenu) || percorsoCorrenteMenu === '';

        if (isPaginaPubblica) {
            const annoCorrente = new Date().getFullYear();
            const footerHtml = document.createElement('footer');
            footerHtml.className = 'footer';
            footerHtml.innerHTML = `&copy; 2026-${annoCorrente} DriverButler. Tutti i diritti riservati.`;
            document.body.appendChild(footerHtml);
        }
    });

    function getPrefissoApp() {
        return 'drv_';
    }

    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
        if (chiaviIsolate.includes(key)) key = getPrefissoApp() + key;
        originalSetItem.call(this, key, value);
    };

    const originalGetItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function(key) {
        let scopedKey = key;
        if (chiaviIsolate.includes(key)) scopedKey = getPrefissoApp() + key;

        let val = originalGetItem.call(this, scopedKey);
        if (val === null && this === localStorage && chiaviIsolate.includes(key)) {
            val = sessionStorage.getItem(scopedKey);
        }
        return val;
    };

    const originalRemoveItem = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function(key) {
        if (chiaviIsolate.includes(key)) key = getPrefissoApp() + key;
        originalRemoveItem.call(this, key);
    };
})();

let itiProfiloAutista;

if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
}

document.addEventListener("DOMContentLoaded", function() {
    let linkFavicon = document.querySelector("link[rel~='icon']");
    if (!linkFavicon) {
        linkFavicon = document.createElement('link');
        linkFavicon.rel = 'icon';
        linkFavicon.type = 'image/png';
        linkFavicon.href = '../logo/icona-pwa-drv.png';
        document.head.appendChild(linkFavicon);
    }

    if (sessionStorage.getItem('drv_avviso_email_modificata') === 'true') {
        sessionStorage.removeItem('drv_avviso_email_modificata');
        mostraModaleEmailModificata();
    }

    if (localStorage.getItem('driverbutler_ricordami') === 'false' && !sessionStorage.getItem('finestra_attiva')) {
        esciAccount();
        return;
    }
    sessionStorage.setItem('finestra_attiva', 'true');

    localStorage.setItem('driverbutler_lang', 'it');

    const chkRicordami = document.getElementById('ricordami');
    if (chkRicordami) {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        if (isMobile) chkRicordami.checked = true;
    }

    const paginaCorrenteSicurezza = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];

    if (paginaCorrenteSicurezza === 'index.html' || paginaCorrenteSicurezza === '') {
        localStorage.setItem('driverbutler_ruolo', 'autista');
    }

    const blacklistPubblicaAccesso = [
        'index.html',
        'pwreset_drv.html'
    ];

    if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza) && paginaCorrenteSicurezza !== '') {
        localStorage.setItem('driverbutler_last_page', window.location.href);
    }

    if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza) && paginaCorrenteSicurezza !== '' && !localStorage.getItem('driverbutler_auth_token')) {
        window.location.href = 'index.html';
        return;
    } else if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza) && paginaCorrenteSicurezza !== '') {
        rinnovaSessioneSilenziosa();
        setInterval(rinnovaSessioneSilenziosa, 50 * 60 * 1000);

        if ('caches' in window) {
            caches.open('driverbutler-driver-session').then(cache => {
                const usaLocalStorage = localStorage.getItem('driverbutler_ricordami') === 'true';
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }
    }

    if ((paginaCorrenteSicurezza === 'index.html' || paginaCorrenteSicurezza === '') && localStorage.getItem('driverbutler_auth_token')) {
        const ultimaPagina = localStorage.getItem('driverbutler_last_page') || 'dashboard_drv.html';
        window.location.replace(ultimaPagina);
        return;
    }

    inizializzaMenuAutista();

    const inputTelProfilo = document.getElementById('profilo_telefono');
    if (inputTelProfilo && window.intlTelInput) {
        itiProfiloAutista = window.intlTelInput(inputTelProfilo, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    if (document.getElementById('dash_nome_autista') || document.getElementById('profilo_nome') || document.getElementById('btn_modifica_password')) {
        caricaDatiDashboardAutista();
    }

    if (localStorage.getItem('driverbutler_auth_token')) {
        verificaBadgeValutazioni();
    }

    if (document.getElementById('contenitore_valutazioni')) {
        caricaPaginaValutazioni();
    }

    if (document.getElementById('card_miei_servizi')) {
        inizializzaMieiServizi();
    }

    const formProfilo = document.getElementById('formModificaProfilo');
    if (formProfilo) {
        formProfilo.addEventListener('submit', function(event) {
            if (typeof aggiornaProfilo === 'function') {
                aggiornaProfilo(event);
            }
        });
    }

    const formPwdEmail = document.getElementById('form_sicurezza_password_email');
    if (formPwdEmail) formPwdEmail.addEventListener('submit', verificaPasswordPerEmail);

    const btnAnnullaModEmail = document.getElementById('btn_annulla_mod_email');
    if (btnAnnullaModEmail) {
        btnAnnullaModEmail.addEventListener('click', function() {
            document.getElementById('blocco_sicurezza_email_password').classList.add('hidden');
            document.getElementById('formModificaProfilo').classList.remove('hidden');
            document.getElementById('password_attuale_email').value = '';
            nascondiMessaggioBottone('msg_errore_password_email');
        });
    }

    const formOtpEmail = document.getElementById('form_sicurezza_otp_email');
    if (formOtpEmail) formOtpEmail.addEventListener('submit', verificaOtpNuovaEmail);

    const linkRinviaOtpEmail = document.getElementById('link_rinvia_otp_email');
    if (linkRinviaOtpEmail) linkRinviaOtpEmail.addEventListener('click', inviaOtpNuovaEmail);

    const inputOtpNuovaEmail = document.getElementById('otp_code_nuova_email');
    if (inputOtpNuovaEmail) {
        inputOtpNuovaEmail.addEventListener('input', function() {
            nascondiMessaggioBottone('msg_errore_otp_email');
        });
    }

    const btnModificaPassword = document.getElementById('btn_modifica_password');
    if (btnModificaPassword) {
        btnModificaPassword.addEventListener('click', function() {
            if (typeof modificaPassword === 'function') {
                modificaPassword();
            }
        });
    }

    const formCambioPasswordInterno = document.getElementById('formCambioPasswordInterno');
    if (formCambioPasswordInterno) {
        formCambioPasswordInterno.addEventListener('submit', function(e) {
            if (typeof verificaOtpECambiaPassword === 'function') verificaOtpECambiaPassword(e);
        });
    }

    const linkNuovoOtpCambio = document.getElementById('link_invia_nuovo_otp_cambio');
    if (linkNuovoOtpCambio) {
        linkNuovoOtpCambio.addEventListener('click', function(e) {
            if (typeof inviaNuovoOtpCambio === 'function') inviaNuovoOtpCambio(e);
        });
    }

    const inputOtpCambio = document.getElementById('otp_code_cambio');
    if (inputOtpCambio) {
        inputOtpCambio.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp_cambio');
        });
    }

    const puliziaErroriModuli = [
        { selector: '#formLogin', msgId: 'messaggio_errore_server_login' },
        { selector: '#form_sicurezza_password_email', msgId: 'msg_errore_password_email' },
        { selector: '#formModificaProfilo', msgId: 'msg_stato_profilo' },
        { selector: '#formRecuperoPassword', msgId: 'msg_recupero' }
    ];

    puliziaErroriModuli.forEach(({ selector, msgId }) => {
        const formEl = document.querySelector(selector);
        if (formEl) {
            formEl.addEventListener('input', () => nascondiMessaggioBottone(msgId));
            formEl.addEventListener('change', () => nascondiMessaggioBottone(msgId));
        }
    });
});

function mostraMessaggioBottone(elementoId, testo, tipo = 'errore') {
    const el = document.getElementById(elementoId);
    if (!el) return;
    el.textContent = testo;
    if (tipo === 'neutro') {
        el.classList.add('messaggio-neutro');
    } else {
        el.classList.remove('messaggio-neutro');
    }
    el.classList.add('mostra');
}

function nascondiMessaggioBottone(elementoId) {
    const el = document.getElementById(elementoId);
    if (!el) return;
    el.classList.remove('mostra', 'messaggio-neutro');
    el.textContent = '';
}

function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);
    const isPassword = input.type === 'password';

    input.type = isPassword ? 'text' : 'password';

    if (isPassword) {
        button.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
    } else {
        button.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    }
}

async function verificaPermessoAccessoAutista(token) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const checkDipendente = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_stato_dipendente", {
        method: "POST",
        headers: {
            "apikey": chiaveAnon,
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({})
    });

    if (!checkDipendente.ok) {
        throw new Error("Account non autorizzato per questa App.");
    }

    const datiDipendente = await checkDipendente.json();

    if (!datiDipendente || datiDipendente.length === 0) {
        throw new Error("Account non autorizzato per questa App.");
    }

    if (datiDipendente[0].ruolo !== 'AUTISTA') {
        throw new Error("Accesso non consentito. Questo account non appartiene a un Autista.");
    }

    if (datiDipendente[0].stato_attivo !== true) {
        throw new Error("Account sospeso.");
    }

    return true;
}

async function inviaLogin(event) {
    event.preventDefault();

    const btnSubmit = document.querySelector('#formLogin button[type="submit"]');
    btnSubmit.disabled = true;
    mostraMessaggioBottone('messaggio_errore_server_login', "Accesso in corso...", 'neutro');

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    const urlLogin = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/token?grant_type=password";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const risposta = await fetch(urlLogin, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: email, password: password })
        });

        if (!risposta.ok) {
            const erroreDati = await risposta.json();
            const descErrore = (erroreDati.error_description || erroreDati.msg || "").toLowerCase();

            if (descErrore.includes("not confirmed") || descErrore.includes("non confermata")) {
                throw new Error("ACCOUNT_NON_VERIFICATO");
            }

            throw new Error("Email o password non validi.");
        }

        const datiSessione = await risposta.json();
        const userId = datiSessione.user.id;

        await verificaPermessoAccessoAutista(datiSessione.access_token);

        const checkRicordami = document.getElementById('ricordami');
        const usaLocalStorage = (checkRicordami && checkRicordami.checked);
        const storage = usaLocalStorage ? localStorage : sessionStorage;

        if (usaLocalStorage) {
            localStorage.setItem('driverbutler_ricordami', 'true');
        } else {
            localStorage.setItem('driverbutler_ricordami', 'false');
            sessionStorage.setItem('finestra_attiva', 'true');
        }

        if ('caches' in window) {
            caches.open('driverbutler-driver-session').then(cache => {
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }

        storage.setItem('driverbutler_auth_token', datiSessione.access_token);
        storage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);
        localStorage.setItem('driverbutler_last_user', userId);

        nascondiMessaggioBottone('messaggio_errore_server_login');
        storage.setItem('driverbutler_ruolo', 'autista');
        window.location.href = 'dashboard_drv.html';

    } catch (errore) {
        if (errore.message === "ACCOUNT_NON_VERIFICATO") {
            nascondiMessaggioBottone('messaggio_errore_server_login');
            document.getElementById('blocco_dati_login').classList.add('hidden');
            document.getElementById('blocco_verifica_otp_login').classList.remove('hidden');

            setTimeout(() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }, 100);

            btnSubmit.disabled = false;
            return;
        }

        btnSubmit.disabled = false;
        mostraMessaggioBottone('messaggio_errore_server_login', errore.message, 'errore');
    }
}

async function verificaOtpLogin() {
    const email = document.getElementById('email').value.trim();
    const token = document.getElementById('otp_code_login').value.trim();
    const btnVerifica = document.getElementById('btn_verifica_otp_login');

    nascondiMessaggioBottone('messaggio_errore_otp_login');

    if (token.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp_login', "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    btnVerifica.disabled = true;
    mostraMessaggioBottone('messaggio_errore_otp_login', "Verifica in corso...", 'neutro');

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const urlVerify = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/verify";

    try {
        const risposta = await fetch(urlVerify, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                type: "signup",
                email: email,
                token: token
            })
        });

        if (!risposta.ok) {
            throw new Error("Codice errato o scaduto.");
        }

        const datiSessione = await risposta.json();
        const userId = datiSessione.user.id;

        await verificaPermessoAccessoAutista(datiSessione.access_token);

        const checkRicordami = document.getElementById('ricordami');
        const usaLocalStorage = (checkRicordami && checkRicordami.checked);
        const storage = usaLocalStorage ? localStorage : sessionStorage;

        if (usaLocalStorage) {
            localStorage.setItem('driverbutler_ricordami', 'true');
        } else {
            localStorage.setItem('driverbutler_ricordami', 'false');
            sessionStorage.setItem('finestra_attiva', 'true');
        }

        if ('caches' in window) {
            caches.open('driverbutler-driver-session').then(cache => {
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }

        storage.setItem('driverbutler_auth_token', datiSessione.access_token);
        storage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);
        localStorage.setItem('driverbutler_last_user', userId);

        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_otp_login');
        storage.setItem('driverbutler_ruolo', 'autista');
        window.location.href = 'dashboard_drv.html';

    } catch (errore) {
        btnVerifica.disabled = false;
        btnVerifica.blur();
        mostraMessaggioBottone('messaggio_errore_otp_login', errore.message, 'errore');
    }
}

async function inviaNuovoOtpLogin(event) {
    event.preventDefault();
    const email = document.getElementById('email').value.trim();
    const link = document.getElementById('link_invia_nuovo_otp_login');

    const testoOriginale = link.textContent;
    link.textContent = "Invio in corso...";
    link.classList.add('no-click');

    nascondiMessaggioBottone('messaggio_errore_otp_login');

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const urlResend = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/resend";

    try {
        const risposta = await fetch(urlResend, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                type: "signup",
                email: email
            })
        });

        if (!risposta.ok) {
            throw new Error("Errore invio codice");
        }

        mostraMessaggioBottone('messaggio_errore_otp_login', "Nuovo codice inviato!", 'neutro');
        setTimeout(() => {
            nascondiMessaggioBottone('messaggio_errore_otp_login');
        }, 5000);

        link.textContent = testoOriginale;
        link.classList.remove('no-click');

    } catch (errore) {
        link.textContent = testoOriginale;
        link.classList.remove('no-click');
        mostraMessaggioBottone('messaggio_errore_otp_login', "Errore di connessione. Riprova.", 'errore');
    }
}

function validaComplessitaPassword() {
    const pass = document.getElementById('password').value;
    const msgErrore = document.getElementById('errore_password');
    const regexPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

    if (!msgErrore) return true;

    if (pass.length === 0) {
        msgErrore.classList.remove('mostra');
        return false;
    }

    if (!regexPassword.test(pass)) {
        msgErrore.classList.add('mostra');
        return false;
    } else {
        msgErrore.classList.remove('mostra');
        return true;
    }
}

function verificaCoincidenzaPassword() {
    const confPassElement = document.getElementById('confermaPassword');
    if (!confPassElement) return true;
    const pass = document.getElementById('password').value;
    const confermaPass = confPassElement.value;
    const msgErrore = document.getElementById('errore_coincidenza');

    if (!msgErrore) return true;

    if (confermaPass.length === 0) {
        msgErrore.classList.remove('mostra');
        return false;
    }

    if (pass !== confermaPass) {
        msgErrore.classList.add('mostra');
        return false;
    } else {
        msgErrore.classList.remove('mostra');
        return true;
    }
}

async function recuperaContestoUtenteAutista(token, userId) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const dipRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userId}`, {
        headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
    });
    const dipData = await dipRes.json();

    if (dipData && dipData.length > 0) {
        const dip = dipData[0];
        if (dip.ruolo !== 'AUTISTA') {
            return null;
        }

        if (dip.stato_attivo !== true) {
            const checkRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_stato_dipendente", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });
            const checkData = checkRes.ok ? await checkRes.json() : [];
            if (!checkData || checkData.length === 0 || checkData[0].stato_attivo !== true) {
                return null;
            }
        }

        const partnerAziendaRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${dip.id_partner}&select=id_partner,ragione_sociale,nome,cognome,codice_partner`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const partnerAziendaData = partnerAziendaRes.ok ? await partnerAziendaRes.json() : [];
        const partnerAzienda = (partnerAziendaData && partnerAziendaData.length > 0) ? partnerAziendaData[0] : null;

        return {
            dipendente: dip,
            partner: partnerAzienda,
            idPartnerAzienda: dip.id_partner,
            codicePartnerAzienda: dip.codice_partner
        };
    }

    return null;
}

function leggiCacheAutista(chiave) {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return null;
        const raw = localStorage.getItem(`drv_cache_${userId}_${chiave}`);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function salvaCacheAutista(chiave, dati) {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        localStorage.setItem(`drv_cache_${userId}_${chiave}`, JSON.stringify(dati));
    } catch (e) {}
}

function svuotaCacheAutista() {
    try {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith('drv_cache_')) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
}

function applicaDatiContestoUIAutista(contesto, emailAuth) {
    if (!contesto || !contesto.dipendente) return;

    const dip = contesto.dipendente;
    const partnerAzienda = contesto.partner;
    const nomeCompletoAut = `${dip.nome || ''} ${dip.cognome || ''}`.trim();

    if (document.getElementById('dash_nome_autista')) {
        document.getElementById('dash_nome_autista').textContent = nomeCompletoAut || dip.email;
    }
    if (document.getElementById('dash_codice_autista')) {
        document.getElementById('dash_codice_autista').textContent = dip.codice_dipendente || '-';
    }
    if (document.getElementById('dash_azienda_autista')) {
        const nomeTitAzienda = partnerAzienda ? `${partnerAzienda.nome || ''} ${partnerAzienda.cognome || ''}`.trim() : '';
        document.getElementById('dash_azienda_autista').textContent = (partnerAzienda && (partnerAzienda.ragione_sociale || nomeTitAzienda)) ? (partnerAzienda.ragione_sociale || nomeTitAzienda) : '-';
    }
    if (document.getElementById('dash_codice_partner_autista')) {
        document.getElementById('dash_codice_partner_autista').textContent = contesto.codicePartnerAzienda || '-';
    }

    if (document.getElementById('profilo_nome') || document.getElementById('profilo_email')) {
        if (document.getElementById('profilo_nome')) {
            document.getElementById('profilo_nome').value = dip.nome || '';
        }
        if (document.getElementById('profilo_cognome')) {
            document.getElementById('profilo_cognome').value = dip.cognome || '';
        }
        if (document.getElementById('profilo_email')) {
            document.getElementById('profilo_email').value = dip.email || emailAuth || '';
        }
        if (itiProfiloAutista && dip.telefono) {
            itiProfiloAutista.setNumber(dip.telefono);
        } else if (document.getElementById('profilo_telefono') && dip.telefono) {
            document.getElementById('profilo_telefono').value = dip.telefono;
        }
        if (document.getElementById('profilo_numero_ruolo')) {
            document.getElementById('profilo_numero_ruolo').value = dip.numero_ruolo_provincia || '';
        }
        if (document.getElementById('profilo_autocert_patente')) {
            document.getElementById('profilo_autocert_patente').checked = !!dip.autocert_patente;
        }
        if (document.getElementById('profilo_notificaPush')) {
            document.getElementById('profilo_notificaPush').checked = !!dip.notifica_push;
        }
    }

    if (typeof applicaBozze === 'function') applicaBozze();
}

async function caricaDatiDashboardAutista() {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const cacheProfilo = leggiCacheAutista('profilo');
    if (cacheProfilo && cacheProfilo.contesto) {
        applicaDatiContestoUIAutista(cacheProfilo.contesto, cacheProfilo.emailAuth);
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        let token = localStorage.getItem('driverbutler_auth_token');

        let userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });

        if (userRes.status === 401 || !userRes.ok) {
            await rinnovaSessioneSilenziosa();
            token = localStorage.getItem('driverbutler_auth_token');

            userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });

            if (!userRes.ok) throw new Error("Token irrecuperabile");
        }

        const userData = await userRes.json();
        localStorage.setItem('driverbutler_last_user', userData.id);
        const contesto = await recuperaContestoUtenteAutista(token, userData.id);

        if (!contesto) {
            esciAccount();
            return;
        }

        const nuovoPayload = { contesto: contesto, emailAuth: userData.email };
        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cacheProfilo)) {
            salvaCacheAutista('profilo', nuovoPayload);
            if (!moduloSporco) {
                applicaDatiContestoUIAutista(contesto, userData.email);
            }
        }
        aggiornaVisibilitaBottoneNotificheSidebarAutista();

    } catch (error) {
        localStorage.removeItem('driverbutler_auth_token');
        window.location.href = 'index.html';
    }
}

async function aggiornaProfilo(event) {
    event.preventDefault();

    nascondiMessaggioBottone('msg_stato_profilo');

    const btnSubmit = document.querySelector('#formModificaProfilo button[type="submit"]');
    btnSubmit.disabled = true;
    mostraMessaggioBottone('msg_stato_profilo', "Salvataggio in corso...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const userData = await userRes.json();
        const userId = userData.id;
        const contesto = await recuperaContestoUtenteAutista(token, userId);

        if (!contesto) {
            throw new Error("Contesto utente non valido");
        }

        let prefissoTel = itiProfiloAutista ? "+" + itiProfiloAutista.getSelectedCountryData().dialCode : "+39";
        let numeroDigitato = document.getElementById('profilo_telefono').value.trim();
        let telefonoFinale = (numeroDigitato.startsWith('+') ? numeroDigitato : (prefissoTel + numeroDigitato)).replace(/\s+/g, '');
        const nuovaEmail = document.getElementById('profilo_email').value.trim();

        const nomeDip = document.getElementById('profilo_nome').value.trim();
        const cognomeDip = document.getElementById('profilo_cognome').value.trim();
        const numRuoloEl = document.getElementById('profilo_numero_ruolo');
        const patenteEl = document.getElementById('profilo_autocert_patente');
        const pushAttivo = document.getElementById('profilo_notificaPush').checked;

        const corpoDip = {
            nome: nomeDip,
            cognome: cognomeDip,
            telefono: telefonoFinale,
            numero_ruolo_provincia: numRuoloEl ? (numRuoloEl.value.trim() || null) : null,
            autocert_patente: patenteEl ? patenteEl.checked : false,
            notifica_push: pushAttivo,
            notifica_email: false
        };

        if (nuovaEmail === userData.email) {
            corpoDip.email = nuovaEmail;
        }

        const dbRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userId}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify(corpoDip)
        });

        if (!dbRes.ok) {
            throw new Error("Errore database");
        }

        await sincronizzaStatoPushDbAutista(pushAttivo, token, userId);

        const cacheProf = leggiCacheAutista('profilo');
        if (cacheProf && cacheProf.contesto && cacheProf.contesto.dipendente) {
            cacheProf.contesto.dipendente.notifica_push = pushAttivo;
            salvaCacheAutista('profilo', cacheProf);
        }
        aggiornaVisibilitaBottoneNotificheSidebarAutista();

        await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            method: "PUT",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ data: { display_name: `${cognomeDip} ${nomeDip}`.trim(), name: `${nomeDip} ${cognomeDip}`.trim() } })
        });

        if (nuovaEmail !== userData.email) {
            btnSubmit.disabled = false;
            nascondiMessaggioBottone('msg_stato_profilo');

            document.getElementById('formModificaProfilo').classList.add('hidden');
            document.getElementById('blocco_sicurezza_email_password').classList.remove('hidden');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        if (typeof svuotaBozze === 'function') svuotaBozze();

        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_profilo', "Modifiche salvate con successo!", 'neutro');

        setTimeout(() => {
            nascondiMessaggioBottone('msg_stato_profilo');
        }, 5000);

        caricaDatiDashboardAutista();

    } catch (errore) {
        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_profilo', "Errore durante il salvataggio. Riprova.", 'errore');
    }
}

async function verificaPasswordPerEmail(event) {
    event.preventDefault();
    nascondiMessaggioBottone('msg_errore_password_email');

    const btn = document.getElementById('btn_conferma_password_email');
    const pwdInserita = document.getElementById('password_attuale_email').value;

    btn.disabled = true;
    mostraMessaggioBottone('msg_errore_password_email', "Verifica...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const userData = await userRes.json();

        const loginCheck = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/token?grant_type=password", {
            method: "POST",
            headers: { "apikey": chiaveAnon, "Content-Type": "application/json" },
            body: JSON.stringify({ email: userData.email, password: pwdInserita })
        });

        if (!loginCheck.ok) {
            throw new Error("PWD_ERRATA");
        }

        await inviaOtpNuovaEmail(null, true);

    } catch (errore) {
        btn.disabled = false;
        document.getElementById('password_attuale_email').value = '';
        const testoErrore = errore.message === "PWD_ERRATA" ? "Password errata." : "Errore di connessione.";
        mostraMessaggioBottone('msg_errore_password_email', testoErrore, 'errore');
    }
}

async function inviaOtpNuovaEmail(event, daFlussoPrincipale = false) {
    if (event) event.preventDefault();

    const nuovaEmail = document.getElementById('profilo_email').value.trim();
    const btn = document.getElementById('btn_conferma_password_email');
    const link = document.getElementById('link_rinvia_otp_email');

    nascondiMessaggioBottone('msg_errore_otp_email');

    if (!daFlussoPrincipale && link) {
        link.textContent = "Invio in corso...";
        link.classList.add('no-click');
    }

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const updateRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            method: "PUT",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: nuovaEmail })
        });

        if (!updateRes.ok) {
            const errEmail = await updateRes.json();
            const stringaErrore = JSON.stringify(errEmail).toLowerCase();
            if (updateRes.status === 422 || stringaErrore.includes("already") || stringaErrore.includes("exists")) {
                throw new Error("EMAIL_ESISTENTE");
            }
            throw new Error("ERRORE_INVIO");
        }

        if (daFlussoPrincipale) {
            nascondiMessaggioBottone('msg_errore_password_email');
            document.getElementById('blocco_sicurezza_email_password').classList.add('hidden');
            document.getElementById('blocco_sicurezza_email_otp').classList.remove('hidden');
            btn.disabled = false;
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            mostraMessaggioBottone('msg_errore_otp_email', "Nuovo codice inviato!", 'neutro');
            setTimeout(() => {
                nascondiMessaggioBottone('msg_errore_otp_email');
            }, 5000);
            if (link) {
                link.textContent = "Codice scaduto o non ricevuto? Invia di nuovo";
                link.classList.remove('no-click');
            }
        }

    } catch (errore) {
        if (daFlussoPrincipale) {
            btn.disabled = false;
            const testoErrore = errore.message === "EMAIL_ESISTENTE" ? "La mail scelta è già registrata." : "Errore invio OTP.";
            mostraMessaggioBottone('msg_errore_password_email', testoErrore, 'errore');
        } else {
            if (link) {
                link.textContent = "Codice scaduto o non ricevuto? Invia di nuovo";
                link.classList.remove('no-click');
            }
            const testoErrore = errore.message === "EMAIL_ESISTENTE" ? "La mail scelta è già registrata." : "Errore di connessione.";
            mostraMessaggioBottone('msg_errore_otp_email', testoErrore, 'errore');
        }
    }
}

async function verificaOtpNuovaEmail(event) {
    event.preventDefault();
    nascondiMessaggioBottone('msg_errore_otp_email');

    const tokenOtp = document.getElementById('otp_code_nuova_email').value.trim();
    if (tokenOtp.length !== 6) {
        mostraMessaggioBottone('msg_errore_otp_email', "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    const nuovaEmail = document.getElementById('profilo_email').value.trim();
    const btn = document.getElementById('btn_verifica_otp_email');
    btn.disabled = true;
    mostraMessaggioBottone('msg_errore_otp_email', "Verifica...", 'neutro');

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const verifyRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/verify", {
            method: "POST",
            headers: { "apikey": chiaveAnon, "Content-Type": "application/json" },
            body: JSON.stringify({ type: "email_change", email: nuovaEmail, token: tokenOtp })
        });

        if (!verifyRes.ok) throw new Error("OTP_INVALID");

        const sessioneAggiornata = await verifyRes.json();

        localStorage.setItem('driverbutler_auth_token', sessioneAggiornata.access_token);
        localStorage.setItem('driverbutler_refresh_token', sessioneAggiornata.refresh_token);

        if (sessioneAggiornata.user && sessioneAggiornata.user.id && sessioneAggiornata.user.email) {
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${sessioneAggiornata.user.id}`, {
                method: "PATCH",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + sessioneAggiornata.access_token,
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                },
                body: JSON.stringify({ email: sessioneAggiornata.user.email })
            });
        }

        if (typeof svuotaBozze === 'function') svuotaBozze();

        const titoloFeedback = `<h2 class="feedback-titolo feedback-titolo-successo">Richiesta Inviata!</h2>`;
        const msgFeedback = `<p class="feedback-testo">L'indirizzo email è stato aggiornato correttamente.</p>`;
        const btnDashboard = `<a data-href="dashboard_drv.html" class="btn link-cliccabile">Vai al Pannello Utente</a>`;

        mostraSchermataFeedback('successo', '.login-wrapper', titoloFeedback, msgFeedback, btnDashboard);

    } catch (errore) {
        btn.disabled = false;
        mostraMessaggioBottone('msg_errore_otp_email', "Codice errato o scaduto.", 'errore');
    }
}

async function modificaPassword() {
    const btn = document.getElementById('btn_modifica_password');
    if (!btn) return;

    const ruoloSalvato = localStorage.getItem('driverbutler_ruolo');
    if (ruoloSalvato !== 'autista') {
        esciAccount();
        return;
    }

    btn.disabled = true;
    mostraMessaggioBottone('msg_richiesta_cambio', "Invio richiesta...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const urlRecover = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/recover";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");

        const userData = await userRes.json();
        const emailUtente = userData.email;

        const risposta = await fetch(urlRecover, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: emailUtente })
        });

        if (!risposta.ok) {
            throw new Error("Errore invio OTP");
        }

        nascondiMessaggioBottone('msg_richiesta_cambio');
        document.getElementById('blocco_richiesta_cambio').classList.add('hidden');
        document.getElementById('blocco_verifica_cambio').classList.remove('hidden');

        btn.disabled = false;

    } catch (errore) {
        console.error(errore);
        btn.disabled = false;
        mostraMessaggioBottone('msg_richiesta_cambio', "Errore di invio", 'errore');
    }
}

async function verificaOtpECambiaPassword(event) {
    event.preventDefault();

    nascondiMessaggioBottone('messaggio_errore_server_cambio');
    nascondiMessaggioBottone('messaggio_errore_otp_cambio');

    const tokenOtp = document.getElementById('otp_code_cambio').value.trim();
    if (tokenOtp.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp_cambio', "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    if (typeof validaComplessitaPassword === 'function' && !validaComplessitaPassword()) return;
    if (typeof verificaCoincidenzaPassword === 'function' && !verificaCoincidenzaPassword()) return;

    const nuovaPassword = document.getElementById('password').value;
    const btnSubmit = document.getElementById('btn_salva_password_interna');

    btnSubmit.disabled = true;
    mostraMessaggioBottone('messaggio_errore_server_cambio', "Salvataggio in corso...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");

        const userData = await userRes.json();
        const emailUtente = userData.email;

        let sessioneRecupero = (window._sessioneOtpCambio && window._sessioneOtpCambio.otp === tokenOtp) ? window._sessioneOtpCambio.sessione : null;

        if (!sessioneRecupero) {
            const verifyRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/verify", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ type: "recovery", email: emailUtente, token: tokenOtp })
            });

            if (!verifyRes.ok) throw new Error("OTP_INVALID");

            sessioneRecupero = await verifyRes.json();
            window._sessioneOtpCambio = { otp: tokenOtp, sessione: sessioneRecupero };
        }

        const tempToken = sessioneRecupero.access_token;

        const updateRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            method: "PUT",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + tempToken,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ password: nuovaPassword })
        });

        if (!updateRes.ok) {
            const datiErrore = await updateRes.json();
            if (datiErrore.error_code === "same_password") {
                throw new Error("La nuova password digitata è uguale all'attuale, non hai bisogno di reimpostarla.");
            }
            throw new Error("UPDATE_FAILED");
        }

        localStorage.setItem('driverbutler_auth_token', sessioneRecupero.access_token);
        localStorage.setItem('driverbutler_refresh_token', sessioneRecupero.refresh_token);

        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_server_cambio');
        window.location.href = 'dashboard_drv.html';

    } catch (errore) {
        nascondiMessaggioBottone('messaggio_errore_server_cambio');
        btnSubmit.disabled = false;

        if (errore.message === "OTP_INVALID") {
            mostraMessaggioBottone('messaggio_errore_otp_cambio', "Codice errato o scaduto.", 'errore');
        } else {
            const testoErrore = errore.message === "UPDATE_FAILED" ? "Impossibile aggiornare la password." : errore.message;
            mostraMessaggioBottone('messaggio_errore_server_cambio', testoErrore, 'errore');
        }
    }
}

async function inviaNuovoOtpCambio(event) {
    event.preventDefault();
    const link = document.getElementById('link_invia_nuovo_otp_cambio');

    const testoOriginale = link.textContent;
    link.textContent = "Invio in corso...";
    link.classList.add('no-click');

    nascondiMessaggioBottone('messaggio_errore_otp_cambio');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");

        const userData = await userRes.json();
        const emailUtente = userData.email;

        const risposta = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/recover", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: emailUtente })
        });

        if (!risposta.ok) {
            throw new Error("Errore invio codice");
        }

        mostraMessaggioBottone('messaggio_errore_otp_cambio', "Nuovo codice inviato!", 'neutro');
        setTimeout(() => {
            nascondiMessaggioBottone('messaggio_errore_otp_cambio');
        }, 5000);

        link.textContent = testoOriginale;
        link.classList.remove('no-click');

    } catch (errore) {
        link.textContent = testoOriginale;
        link.classList.remove('no-click');
        mostraMessaggioBottone('messaggio_errore_otp_cambio', "Errore di connessione. Riprova.", 'errore');
    }
}

function mostraModaleEmailModificata() {
    let overlay = document.getElementById('modale_email_modificata');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_email_modificata';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Email di accesso modificata</h3>
                <p class="modale-testo">La tua email di accesso è stata modificata. Accedi con il nuovo indirizzo e verifica che la tua ultima operazione sia andata a buon fine.</p>
                <div class="modale-bottoni-container btn-singolo-container">
                    <button id="btn_ok_email_modificata" class="btn-modale-bianco">OK</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        document.getElementById('btn_ok_email_modificata').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });
    }

    overlay.classList.remove('hidden');
}

const originalFetchDrv = window.fetch.bind(window);
window.fetch = async function(...args) {
    const response = await originalFetchDrv(...args);
    const urlRichiesta = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url ? args[0].url : '');

    if (
        urlRichiesta.includes('drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user') &&
        (response.status === 401 || response.status === 403) &&
        localStorage.getItem('driverbutler_auth_token')
    ) {
        rinnovaSessioneSilenziosa();
    }

    return response;
};

async function esciAccount(sessioneRevocata = false) {
    let endpointCorrente = null;
    let subCorrente = null;

    if ('serviceWorker' in navigator) {
        try {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
                subCorrente = await reg.pushManager.getSubscription();
                if (subCorrente) {
                    endpointCorrente = subCorrente.endpoint;
                }
            }
        } catch (e) {
            console.error("Errore recupero subscription:", e);
        }
    }

    const token = localStorage.getItem('driverbutler_auth_token') || sessionStorage.getItem('driverbutler_auth_token');
    if (token && endpointCorrente) {
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        try {
            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (userRes.ok) {
                const userData = await userRes.json();

                const deviceId = localStorage.getItem('driverbutler_device_id');
                if (deviceId) {
                    await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/abbonamenti_push?user_id=eq.${userData.id}&device_id=eq.${deviceId}`, {
                        method: "DELETE",
                        headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                    });
                }
            }
        } catch (e) {
            console.error("Errore cancellazione DB:", e);
        }
    }

    if (subCorrente) {
        try {
            await subCorrente.unsubscribe();
        } catch (e) {}
    }

    svuotaCacheAutista();
    const chiaviDaCancellare = [
        'driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page'
    ];
    chiaviDaCancellare.forEach(chiave => {
        localStorage.removeItem(chiave);
        sessionStorage.removeItem(chiave);
        sessionStorage.removeItem('drv_' + chiave);
    });
    localStorage.removeItem('driverbutler_ricordami');
    sessionStorage.removeItem('finestra_attiva');
    if ('caches' in window) {
        caches.delete('driverbutler-driver-session');
    }
    if (sessioneRevocata === true) {
        sessionStorage.setItem('drv_avviso_email_modificata', 'true');
        window.location.href = 'index.html';
        return;
    }
    window.location.href = 'index.html';
}

async function richiediResetPassword(event) {
    event.preventDefault();

    const email = document.getElementById('email_recupero').value.trim();
    const btn = document.getElementById('btn_invia_recupero');

    btn.disabled = true;
    mostraMessaggioBottone('msg_recupero', "Elaborazione in corso...", 'neutro');

    const urlRecover = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/recover";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await fetch(urlRecover, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: email })
        });

        nascondiMessaggioBottone('msg_recupero');
        document.getElementById('blocco_richiesta_reset').classList.add('hidden');
        document.getElementById('blocco_verifica_reset').classList.remove('hidden');

        const testoInvio = document.getElementById('testo_invio_reset_email');
        if (testoInvio) {
            testoInvio.innerHTML = `Abbiamo inviato un codice di sicurezza a: <strong>${email}</strong>`;
        }

        btn.disabled = false;

    } catch (errore) {
        btn.disabled = false;
        mostraMessaggioBottone('msg_recupero', "Errore di connessione. Riprova.", 'errore');
    }
}

function tornaARichiestaReset(event) {
    if (event) event.preventDefault();
    document.getElementById('blocco_verifica_reset').classList.add('hidden');
    document.getElementById('blocco_richiesta_reset').classList.remove('hidden');

    const emailInput = document.getElementById('email_recupero');
    if (emailInput) emailInput.value = '';

    const otpInput = document.getElementById('otp_code_reset');
    if (otpInput) otpInput.value = '';

    const passwordInput = document.getElementById('password');
    if (passwordInput) passwordInput.value = '';

    const confPasswordInput = document.getElementById('confermaPassword');
    if (confPasswordInput) confPasswordInput.value = '';

    nascondiMessaggioBottone('messaggio_errore_otp_reset');
    nascondiMessaggioBottone('messaggio_errore_server');
}

async function inviaNuovaPassword(event) {
    event.preventDefault();

    nascondiMessaggioBottone('messaggio_errore_server');
    nascondiMessaggioBottone('messaggio_errore_otp_reset');

    const token = document.getElementById('otp_code_reset').value.trim();
    if (token.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp_reset', "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    if (typeof validaComplessitaPassword === 'function' && !validaComplessitaPassword()) return;
    if (typeof verificaCoincidenzaPassword === 'function' && !verificaCoincidenzaPassword()) return;

    const email = document.getElementById('email_recupero').value.trim();
    const nuovaPassword = document.getElementById('password').value;

    const btnSubmit = document.getElementById('btn_salva_password');
    btnSubmit.disabled = true;
    mostraMessaggioBottone('messaggio_errore_server', "Salvataggio in corso...", 'neutro');

    const urlVerify = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/verify";
    const urlUpdate = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const chiaveOtpReset = `${email}_${token}`;
        let sessioneRecupero = (window._sessioneOtpReset && window._sessioneOtpReset.chiave === chiaveOtpReset) ? window._sessioneOtpReset.sessione : null;

        if (!sessioneRecupero) {
            const verifyRes = await fetch(urlVerify, {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ type: "recovery", email: email, token: token })
            });

            if (!verifyRes.ok) {
                throw new Error("OTP_INVALID");
            }

            sessioneRecupero = await verifyRes.json();
            window._sessioneOtpReset = { chiave: chiaveOtpReset, sessione: sessioneRecupero };
        }

        const tempToken = sessioneRecupero.access_token;

        const updateRes = await fetch(urlUpdate, {
            method: "PUT",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + tempToken,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ password: nuovaPassword })
        });

        if (!updateRes.ok) {
            const datiErrore = await updateRes.json();
            if (datiErrore.error_code === "same_password") {
                throw new Error("La nuova password digitata è uguale all'attuale, non hai bisogno di reimpostarla.");
            }
            throw new Error("UPDATE_FAILED");
        }

        await verificaPermessoAccessoAutista(tempToken);

        const userId = sessioneRecupero.user.id;
        localStorage.setItem('driverbutler_auth_token', sessioneRecupero.access_token);
        localStorage.setItem('driverbutler_refresh_token', sessioneRecupero.refresh_token);
        localStorage.setItem('driverbutler_ruolo', 'autista');
        localStorage.setItem('driverbutler_last_user', userId);

        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_server');
        window.location.href = 'dashboard_drv.html';

    } catch (errore) {
        nascondiMessaggioBottone('messaggio_errore_server');
        btnSubmit.disabled = false;

        if (errore.message === "OTP_INVALID") {
            mostraMessaggioBottone('messaggio_errore_otp_reset', "Codice errato o scaduto.", 'errore');
        } else {
            const testoErrore = errore.message === "UPDATE_FAILED" ? "Impossibile aggiornare la password. Errore server." : errore.message;
            mostraMessaggioBottone('messaggio_errore_server', testoErrore, 'errore');
        }
    }
}

if ('serviceWorker' in navigator) {
    let swPath = window.location.pathname.includes('driverbook-test') ? '/driverbook-test/autisti/service-worker_drv.js' : '/autisti/service-worker_drv.js';
    navigator.serviceWorker.register(swPath)
        .catch(errore => console.log('Registrazione SW fallita: ', errore));
}

let deferredPrompt;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const isMacSafari = /Macintosh/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);

function mostraBottoneInstallazione() {
    const btnDynamic = document.getElementById('btn_installa_app_sidebar');
    if (btnDynamic) btnDynamic.classList.remove('hidden');
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    mostraBottoneInstallazione();
});

document.addEventListener("DOMContentLoaded", () => {
    if (deferredPrompt) mostraBottoneInstallazione();

    if (isIOS || isMacSafari) {
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        if (!isStandalone) mostraBottoneInstallazione();
    }
});

document.addEventListener('click', async (e) => {
    const btnApp = e.target.closest('#btn_installa_app_sidebar');
    if (btnApp) {
        if (isIOS || isMacSafari) {
            mostraPopupInstallazioneApple(isMacSafari);
        } else if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') e.target.classList.add('hidden');
            deferredPrompt = null;
        }
    }
});

function mostraPopupInstallazioneApple(isMac) {
    let popup = document.getElementById('ios_install_popup');

    if (!popup) {
        popup = document.createElement('div');
        popup.id = 'ios_install_popup';
        popup.className = 'ios-popup';
        document.body.appendChild(popup);
    }

    let testoPopup = "";
    if (isMac) {
        testoPopup = "Per ricevere le notifiche push in tempo reale e utilizzare DriverButler al 100% delle sue funzioni, è necessario salvare l'app sul dispositivo.<br><br>Clicca su <strong>File</strong> nella barra in alto di Safari e seleziona <strong>Aggiungi al Dock</strong>.";
    } else {
        testoPopup = "Per ricevere le notifiche push in tempo reale e utilizzare DriverButler al 100% delle sue funzioni, è necessario salvare l'app sul dispositivo.<br><br>Tocca l'icona Condividi <svg class=\"icona-inline-ios\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\"></path><polyline points=\"16 6 12 2 8 6\"></polyline><line x1=\"12\" y1=\"2\" x2=\"12\" y2=\"15\"></line></svg> nella barra del browser e seleziona <strong>Aggiungi alla schermata Home</strong>.";
    }

    popup.innerHTML = `
        <span class="close-popup" id="btn_chiudi_apple_popup">&times;</span>
        <p>${testoPopup}</p>
    `;

    popup.classList.remove('hidden');

    document.getElementById('btn_chiudi_apple_popup').onclick = function() {
        popup.classList.add('hidden');
    };
}

let moduloSporco = false;

document.addEventListener("DOMContentLoaded", function() {
    document.body.addEventListener('input', function(e) {
        if (e.target.id === 'swipe_logout_range' || e.target.id === 'input_data_calendario' || e.target.id === 'input_ms_data_calendario' || e.target.hasAttribute('data-no-dirty') || e.target.closest('#formLogin') || e.target.closest('.hidden')) {
            return;
        }
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
            moduloSporco = true;
        }
    });

    document.body.addEventListener('submit', function() {
        moduloSporco = false;
    });

    document.querySelectorAll('a').forEach(link => {
        const destinazione = link.getAttribute('href');
        if (destinazione && destinazione !== '#' && !destinazione.startsWith('mailto:') && !destinazione.startsWith('tel:') && !destinazione.startsWith('https://')) {
            link.setAttribute('data-href', destinazione);
            link.removeAttribute('href');
            link.classList.add('link-cliccabile');
        }
    });

    document.body.addEventListener('click', async function(e) {
        const link = e.target.closest('a');

        if (!link) return;

        const destinazione = link.getAttribute('data-href') || link.getAttribute('href');

        if (!destinazione || destinazione === '#' || destinazione.startsWith('mailto:') || destinazione.startsWith('tel:') || destinazione.startsWith('https://')) {
            return;
        }

        e.preventDefault();

        const pathAttuale = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];

        if (typeof moduloSporco !== 'undefined' && moduloSporco && pathAttuale !== 'index.html') {
            mostraModaleSalvataggio(destinazione);
            return;
        }

        window.location.href = destinazione;
    }, true);
});

function mostraModaleSalvataggio(destinazione) {
    let overlay = document.getElementById('modale_uscita_dati');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_uscita_dati';
        overlay.className = 'modale-overlay';

        let modal = document.createElement('div');
        modal.className = 'modale-box';

        modal.innerHTML = `
            <h3 class="modale-titolo">Attenzione</h3>
            <p class="modale-testo">Hai delle modifiche non salvate. Sei sicuro di voler abbandonare la pagina?</p>
            <div class="modale-bottoni-container">
                <button id="btn_annulla_uscita" class="btn-modale-bianco">NO</button>
                <button id="btn_conferma_uscita" class="btn-modale-bianco">SI</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        document.getElementById('btn_annulla_uscita').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });
    }

    overlay.classList.remove('hidden');

    document.getElementById('btn_conferma_uscita').onclick = function() {
        if (typeof svuotaBozze === 'function') svuotaBozze();
        moduloSporco = false;
        window.location.href = destinazione;
    };
}

let promessaRinnovoSessione = null;

function isTokenScadutoOInScadenza(token) {
    if (!token) return true;
    try {
        const parti = token.split('.');
        if (parti.length !== 3) return true;
        const base64 = parti[1].replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(atob(base64));
        if (!payload.exp) return true;
        return (payload.exp * 1000) - Date.now() < 120000;
    } catch (e) {
        return true;
    }
}

async function rinnovaSessioneSilenziosa(forza = true) {
    if (promessaRinnovoSessione) {
        return promessaRinnovoSessione;
    }

    const tokenAttuale = localStorage.getItem('driverbutler_auth_token');
    if (!forza && !isTokenScadutoOInScadenza(tokenAttuale)) {
        return;
    }

    const refreshToken = localStorage.getItem('driverbutler_refresh_token');
    if (!refreshToken) return;

    const urlRinnovo = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/token?grant_type=refresh_token";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    promessaRinnovoSessione = (async () => {
        try {
            const risposta = await fetch(urlRinnovo, {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ refresh_token: refreshToken })
            });

            if (risposta.ok) {
                const nuoviDati = await risposta.json();
                localStorage.setItem('driverbutler_auth_token', nuoviDati.access_token);
                localStorage.setItem('driverbutler_refresh_token', nuoviDati.refresh_token);
                if (window._clientSupaRealtime) {
                    window._clientSupaRealtime.realtime.setAuth(nuoviDati.access_token);
                }
            } else {
                esciAccount(false);
            }
        } catch (errore) {
            console.error("Errore di rete durante il rinnovo:", errore);
        } finally {
            promessaRinnovoSessione = null;
        }
    })();

    return promessaRinnovoSessione;
}

function mostraSchermataFeedback(tipo, containerId, htmlTitolo, htmlMessaggio, htmlBottone = '') {
    const menuPrincipale = document.getElementById('menu-principale');
    if (menuPrincipale) {
        menuPrincipale.classList.add('hidden');
    }

    let classeColore = tipo === 'errore' ? 'feedback-icona-errore' : 'feedback-icona-successo';
    let icona = tipo === 'errore'
        ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>'
        : '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>';

    let layoutHtml = `
        <div class="login-wrapper">
            <div class="schermata-feedback">
                <svg class="feedback-icona ${classeColore}" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icona}</svg>
                ${htmlTitolo}
                ${htmlMessaggio}
                ${htmlBottone}
            </div>
        </div>
    `;

    if (containerId === 'body') {
        document.body.innerHTML = layoutHtml;
    } else {
        const wrapper = document.querySelector(containerId);
        if (wrapper) {
            wrapper.innerHTML = layoutHtml;
            wrapper.classList.remove('hidden');
        }
    }
}

window.applicaBozze = function() {
    const blacklistPagineAutosave = ['pwreset_drv.html', 'index.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'drv_';

    if (blacklistPagineAutosave.includes(paginaAutosave)) {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith(`${prefix}db_draft_${paginaAutosave}_`)) {
                localStorage.removeItem(k);
            }
        });
        return;
    }

    localStorage.removeItem(prefix + 'db_draft_' + paginaAutosave + '_swipe_logout_range');
    document.querySelectorAll('input:not([type="password"]):not([type="hidden"]):not([type="file"]):not(#swipe_logout_range):not(#input_data_calendario):not(#input_ms_data_calendario), textarea, select').forEach(campo => {
        if (campo.id) {
            const valoreSalvato = localStorage.getItem(`${prefix}db_draft_${paginaAutosave}_${campo.id}`);
            if (valoreSalvato !== null) {
                if (campo.type === 'checkbox' || campo.type === 'radio') {
                    campo.checked = (valoreSalvato === 'true');
                } else {
                    campo.value = valoreSalvato;
                }
                if (typeof moduloSporco !== 'undefined') {
                    moduloSporco = true;
                }

                if (campo.tagName === 'SELECT') {
                    campo.dispatchEvent(new Event('change'));
                }
            }
        }
    });
};

document.addEventListener("DOMContentLoaded", function() {
    const blacklistPagineAutosave = ['pwreset_drv.html', 'index.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'drv_';

    if (!blacklistPagineAutosave.includes(paginaAutosave)) {
        if (typeof applicaBozze === 'function') applicaBozze();

        document.body.addEventListener('input', function(e) {
            const campo = e.target;
            if (campo.tagName && ['INPUT', 'TEXTAREA', 'SELECT'].includes(campo.tagName) && campo.id) {
                if (campo.type !== 'password' && campo.type !== 'hidden' && campo.type !== 'file' && campo.id !== 'swipe_logout_range' && campo.id !== 'input_data_calendario' && campo.id !== 'input_ms_data_calendario') {
                    const valore = (campo.type === 'checkbox' || campo.type === 'radio') ? campo.checked : campo.value;
                    localStorage.setItem(`${prefix}db_draft_${paginaAutosave}_${campo.id}`, valore);
                }
            }
        });
    } else if (typeof applicaBozze === 'function') {
        applicaBozze();
    }
});

window.svuotaBozze = function() {
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'drv_';

    document.querySelectorAll('input, textarea, select').forEach(campo => {
        if (campo.id) {
            localStorage.removeItem(`${prefix}db_draft_${paginaAutosave}_${campo.id}`);
        }
    });
    if (typeof moduloSporco !== 'undefined') {
        moduloSporco = false;
    }
};

function isPushAbilitatoProfiloAutista() {
    const cacheProf = leggiCacheAutista('profilo');
    if (cacheProf && cacheProf.contesto && cacheProf.contesto.dipendente) {
        return cacheProf.contesto.dipendente.notifica_push !== false;
    }
    return true;
}

function aggiornaVisibilitaBottoneNotificheSidebarAutista() {
    const btnMenu = document.getElementById('btn_attiva_notifiche_sidebar');
    if (!btnMenu || !localStorage.getItem('driverbutler_auth_token')) return;

    if (!("Notification" in window)) {
        btnMenu.classList.add('hidden');
        return;
    }

    const pushAbilitatoProfilo = isPushAbilitatoProfiloAutista();
    if (Notification.permission === "granted" && pushAbilitatoProfilo) {
        btnMenu.classList.add('hidden');
    } else {
        btnMenu.classList.remove('hidden');
    }
}

async function sincronizzaStatoPushDbAutista(attivo, token, userId) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!attivo) {
        const deviceId = localStorage.getItem('driverbutler_device_id');
        const filtroDelete = deviceId
            ? `user_id=eq.${userId}&device_id=eq.${encodeURIComponent(deviceId)}`
            : `user_id=eq.${userId}&ruolo=eq.autista`;
        await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/abbonamenti_push?${filtroDelete}`, {
            method: "DELETE",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        }).catch(() => {});
        return;
    }

    if ("Notification" in window) {
        if (Notification.permission === "granted") {
            await attivaAbbonamentoPush();
        } else if (Notification.permission === "default") {
            mostraModaleSoftPrompt(document.getElementById('btn_attiva_notifiche_sidebar'));
        } else if (Notification.permission === "denied") {
            mostraModaleTecnica();
        }
    }
}

async function riattivaNotifichePushRapidoAutista(btnMenu) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token) return;

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) return;
        const userData = await userRes.json();

        await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userData.id}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ notifica_push: true })
        });

        const cacheProf = leggiCacheAutista('profilo');
        if (cacheProf && cacheProf.contesto && cacheProf.contesto.dipendente) {
            cacheProf.contesto.dipendente.notifica_push = true;
            salvaCacheAutista('profilo', cacheProf);
        }

        const chkProfilo = document.getElementById('profilo_notificaPush');
        if (chkProfilo) chkProfilo.checked = true;

        if (btnMenu) btnMenu.classList.add('hidden');
        await attivaAbbonamentoPush();
        inviaNotificaDiProva();
        mostraModaleConfermaNotifiche();
    } catch (e) {
        console.error(e);
    }
}

function mostraModaleConfermaDisattivazionePushAutista(chkPush) {
    let overlay = document.getElementById('modale_conferma_disattiva_push');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_disattiva_push';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Disattivare le Notifiche Push?</h3>
                <p class="modale-testo">In questo modo non verrai più aggiornato in tempo reale sui servizi.</p>
                <div class="modale-bottoni-container">
                    <button type="button" id="btn_disattiva_push_no" class="btn-modale-bianco">NO</button>
                    <button type="button" id="btn_disattiva_push_si" class="btn-modale-bianco">SI</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    overlay.classList.remove('hidden');

    document.getElementById('btn_disattiva_push_no').onclick = function() {
        chkPush.checked = true;
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_disattiva_push_si').onclick = function() {
        chkPush.checked = false;
        overlay.classList.add('hidden');
    };
}

function mostraModalePushDisabilitateAutista() {
    let overlay = document.getElementById('modale_push_disabilitate');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_push_disabilitate';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Notifiche Disabilitate</h3>
                <p class="modale-testo">Le notifiche push sono disabilitate. Attivale qui sopra e salva le modifiche.</p>
                <div class="modale-bottoni-container btn-singolo-container">
                    <button type="button" id="btn_ok_push_disabilitate" class="btn-modale-bianco">OK</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        document.getElementById('btn_ok_push_disabilitate').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });
    }

    overlay.classList.remove('hidden');
}

function gestisciModaleNotifiche() {
    const btnMenu = document.getElementById('btn_attiva_notifiche_sidebar');
    const btnTest = document.getElementById('btn_test_notifiche_profilo');
    const chkPush = document.getElementById('profilo_notificaPush');

    if (chkPush && !chkPush.dataset.pushConfirmAttached) {
        chkPush.dataset.pushConfirmAttached = 'true';
        chkPush.addEventListener('change', function() {
            if (!this.checked) {
                mostraModaleConfermaDisattivazionePushAutista(this);
            }
        });
    }

    const chiudiMenuLaterale = () => {
        const sidePanel = document.getElementById('side_panel');
        const overlay = document.getElementById('menu_overlay');
        if (sidePanel) {
            sidePanel.classList.remove('open');
            sidePanel.classList.add('no-click', 'invisibile');
        }
        if (overlay) {
            overlay.classList.remove('open');
            overlay.classList.add('no-click');
        }
        document.body.classList.remove('no-scroll');
    };

    if (btnTest && localStorage.getItem('driverbutler_auth_token')) {
        btnTest.addEventListener('click', (e) => {
            e.preventDefault();

            if (chkPush && !chkPush.checked) {
                mostraModalePushDisabilitateAutista();
                return;
            }

            const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
            if (!("Notification" in window) || ((isIOS || isMacSafari) && !isStandalone)) {
                mostraPopupInstallazioneApple(isMacSafari);
                return;
            }

            if (Notification.permission === "granted") {
                if (typeof attivaAbbonamentoPush === 'function') attivaAbbonamentoPush();
                inviaNotificaDiProva();
                mostraModaleConfermaNotifiche();
            } else if (Notification.permission === "default") {
                mostraModaleSoftPrompt(btnMenu);
            } else if (Notification.permission === "denied") {
                mostraModaleTecnica();
            }
        });
    }

    if (!("Notification" in window)) return;
    if (!btnMenu) return;

    const pushAbilitatoProfilo = isPushAbilitatoProfiloAutista();

    if (Notification.permission === "granted" && pushAbilitatoProfilo) {
        btnMenu.classList.add('hidden');
        attivaAbbonamentoPush();
        return;
    }

    if (localStorage.getItem('driverbutler_auth_token')) {
        btnMenu.classList.remove('hidden');

        btnMenu.addEventListener('click', async (e) => {
            e.preventDefault();
            chiudiMenuLaterale();

            if (Notification.permission === "granted") {
                await riattivaNotifichePushRapidoAutista(btnMenu);
            } else if (Notification.permission === "default") {
                mostraModaleSoftPrompt(btnMenu);
            } else if (Notification.permission === "denied") {
                mostraModaleTecnica();
            }
        });
    }
}

function mostraModaleSoftPrompt(btnMenu) {
    let overlay = document.getElementById('modale_soft_prompt_notifiche');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_soft_prompt_notifiche';
        overlay.className = 'modale-overlay';

        let modal = document.createElement('div');
        modal.className = 'modale-box';

        modal.innerHTML = `
            <h3 class="modale-titolo">Rimani Aggiornato</h3>
            <p class="modale-testo">Ricevi aggiornamenti in tempo reale sui servizi. Clicca su 'Consenti' alla prossima schermata.</p>
            <div class="modale-bottoni-container">
                <button id="btn_notifiche_no" class="btn-modale-bianco">NON ORA</button>
                <button id="btn_notifiche_si" class="btn-modale-bianco">ATTIVA</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        document.getElementById('btn_notifiche_no').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });

        document.getElementById('btn_notifiche_si').addEventListener('click', function() {
            overlay.classList.add('hidden');
            Notification.requestPermission().then(async permission => {
                if (permission === "granted") {
                    await riattivaNotifichePushRapidoAutista(btnMenu);
                }
            });
        });
    }

    overlay.classList.remove('hidden');
}

function inviaNotificaDiProva() {
    if ("Notification" in window && Notification.permission === "granted") {
        try {
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then(function(registration) {
                    registration.showNotification("Notifiche attive", {
                        body: "Perfetto! Riceverai qui gli aggiornamenti in tempo reale da DriverButler.",
                        icon: "../logo/icona-pwa-drv.png",
                        badge: "../logo/badge-bianco.png",
                        vibrate: [200, 100, 200]
                    });
                });
            } else {
                new Notification("Notifiche attive", {
                    body: "Perfetto! Riceverai qui gli aggiornamenti in tempo reale da DriverButler.",
                    icon: "../logo/icona-pwa-drv.png",
                    badge: "../logo/badge-bianco.png"
                });
            }
        } catch(e) {
            console.error(e);
        }
    }
}

function mostraModaleConfermaNotifiche() {
    let overlay = document.getElementById('modale_conferma_notifiche');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_notifiche';
        overlay.className = 'modale-overlay';

        let modal = document.createElement('div');
        modal.className = 'modale-box';

        modal.innerHTML = `
            <h3 class="modale-titolo">Notifiche Attivate</h3>
            <p class="modale-testo">Ti abbiamo appena inviato una notifica di prova. Se non l'hai vista comparire, controlla nelle impostazioni del dispositivo che le notifiche siano abilitate sia per DriverButler sia per i browser, e che non sia attiva la modalità Non disturbare.</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button id="btn_conferma_notifiche_ok" class="btn-modale-bianco">HO CAPITO</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        document.getElementById('btn_conferma_notifiche_ok').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });
    }

    overlay.classList.remove('hidden');
}

function mostraModaleTecnica() {
    let overlay = document.getElementById('modale_tecnica_notifiche');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_tecnica_notifiche';
        overlay.className = 'modale-overlay';

        let modal = document.createElement('div');
        modal.className = 'modale-box';

        modal.innerHTML = `
            <h3 class="modale-titolo">Notifiche Bloccate</h3>
            <p class="modale-testo">Per ricevere gli aggiornamenti sui servizi in tempo reale, DriverButler ha bisogno di poterti avvisare. Attualmente le notifiche risultano bloccate dal sistema.<br><br>Per riattivarle, vai nelle impostazioni, cerca l'app DriverButler e consenti le notifiche. Inoltre, assicurati di consentirle anche sui tuoi browser.</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button id="btn_notifiche_ok" class="btn-modale-bianco">HO CAPITO</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        document.getElementById('btn_notifiche_ok').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });
    }

    overlay.classList.remove('hidden');
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

async function attivaAbbonamentoPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    try {
        const registrazione = await navigator.serviceWorker.ready;
        const chiavePubblicaVapid = "BGoIs_sj3qfrDqtmo5qnMb2AOWtUTWTLyjnOKUEDigwGdF5IkwuHV9I76v4tFIbGkLrr01ePEbGdO8R0lehSPts";
        const chiaveConvertita = urlBase64ToUint8Array(chiavePubblicaVapid);

        const abbonamento = await registrazione.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: chiaveConvertita
        });

        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        let deviceId = localStorage.getItem('driverbutler_device_id');
        if (!deviceId) {
            deviceId = 'dev_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
            localStorage.setItem('driverbutler_device_id', deviceId);
        }

        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });

        if (!userRes.ok) return;
        const userData = await userRes.json();
        const userId = userData.id;

        const contesto = await recuperaContestoUtenteAutista(token, userId);
        const codiceUtente = contesto && contesto.dipendente ? (contesto.dipendente.codice_dipendente || null) : null;

        const payloadAbbonamento = {
            codice_utente: codiceUtente,
            ruolo: "autista",
            user_id: userId,
            device_id: deviceId,
            ultimo_accesso: new Date().toISOString(),
            dati_abbonamento: JSON.parse(JSON.stringify(abbonamento))
        };

        await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/abbonamenti_push?on_conflict=user_id,device_id", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            },
            body: JSON.stringify(payloadAbbonamento)
        });

    } catch (errore) {
        console.error(errore);
    }
}

let timerDebounceAutista = null;

async function inizializzaSupabaseRealtimeGlobale() {
    if (!localStorage.getItem('driverbutler_auth_token')) return;
    await rinnovaSessioneSilenziosa(false);
    const token = localStorage.getItem('driverbutler_auth_token');
    if (!token) return;

    if (typeof supabase === 'undefined') {
        const scriptSupa = document.createElement('script');
        scriptSupa.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        scriptSupa.onload = () => {
            avviaConnessioneRealtime(token);
        };
        document.head.appendChild(scriptSupa);
    } else {
        avviaConnessioneRealtime(token);
    }
}

async function avviaConnessioneRealtime(token) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const refreshToken = localStorage.getItem('driverbutler_refresh_token') || '';
    const memoriaSessione = {};

    const clientSupa = supabase.createClient("https://drpgiwjwkfxztjbdyncm.supabase.co", chiaveAnon, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
            storage: {
                getItem: (k) => memoriaSessione[k] || null,
                setItem: (k, v) => { memoriaSessione[k] = v; },
                removeItem: (k) => { delete memoriaSessione[k]; }
            }
        }
    });
    if (token && refreshToken) {
        await clientSupa.auth.setSession({ access_token: token, refresh_token: refreshToken });
    }
    clientSupa.realtime.setAuth(token);
    window._clientSupaRealtime = clientSupa;

    const aggiornaVistaAttivaAutista = () => {
        clearTimeout(timerDebounceAutista);
        timerDebounceAutista = setTimeout(() => {
            if (document.getElementById('card_miei_servizi')) {
                caricaMieiServizi(true);
            } else if (document.getElementById('dash_nome_autista')) {
                caricaDatiDashboardAutista();
            }

            if (document.getElementById('contenitore_valutazioni')) {
                caricaPaginaValutazioni(true);
            } else if (typeof verificaBadgeValutazioni === 'function') {
                verificaBadgeValutazioni();
            }
        }, 400);
    };

    clientSupa.channel('autista-globale')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'prenotazioni' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'dipendenti' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'partner' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'valutazioni_servizi' }, aggiornaVistaAttivaAutista)
        .subscribe();
}

document.addEventListener("DOMContentLoaded", function() {
    setTimeout(inizializzaSupabaseRealtimeGlobale, 1500);
});

function azzeraNotifichePWA() {
    if ('clearAppBadge' in navigator) {
        navigator.clearAppBadge().catch(() => {});
    }
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(registration => {
            registration.getNotifications({ tag: 'driverbutler-assegnazione-drv' }).then(notifiche => {
                notifiche.forEach(notifica => notifica.close());
            });
            registration.getNotifications({ tag: 'driverbutler-annullamento-drv' }).then(notifiche => {
                notifiche.forEach(notifica => notifica.close());
            });
            registration.getNotifications({ tag: 'driverbutler-promemoria-servizio-drv' }).then(notifiche => {
                notifiche.forEach(notifica => notifica.close());
            });
        });
    }
}

document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible') {
        azzeraNotifichePWA();

        if (localStorage.getItem('driverbutler_auth_token')) {
            await rinnovaSessioneSilenziosa();

            if (document.getElementById('card_miei_servizi')) {
                caricaMieiServizi(true);
            } else if (document.getElementById('contenitore_valutazioni')) {
                caricaPaginaValutazioni(true);
            } else {
                if (typeof verificaBadgeValutazioni === 'function') verificaBadgeValutazioni();
            }
        }
    }
});

window.addEventListener('focus', azzeraNotifichePWA);
window.addEventListener('load', azzeraNotifichePWA);

document.addEventListener('DOMContentLoaded', () => {
    const eyeButtons = document.querySelectorAll('.eye-btn[data-target-input]');
    eyeButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const inputId = this.getAttribute('data-target-input');
            if (typeof togglePassword === 'function') {
                togglePassword(inputId, this);
            }
        });
    });
});

document.addEventListener('DOMContentLoaded', () => {
    const formLogin = document.getElementById('formLogin');
    if (formLogin) {
        formLogin.addEventListener('submit', function(event) {
            if (typeof inviaLogin === 'function') {
                inviaLogin(event);
            }
        });
    }

    const btnVerificaOtpLogin = document.getElementById('btn_verifica_otp_login');
    if (btnVerificaOtpLogin) {
        btnVerificaOtpLogin.addEventListener('click', verificaOtpLogin);
    }

    const linkNuovoOtpLogin = document.getElementById('link_invia_nuovo_otp_login');
    if (linkNuovoOtpLogin) {
        linkNuovoOtpLogin.addEventListener('click', inviaNuovoOtpLogin);
    }

    const inputOtpLogin = document.getElementById('otp_code_login');
    if (inputOtpLogin) {
        inputOtpLogin.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp_login');
        });
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const formRecupero = document.getElementById('formRecuperoPassword');
    if (formRecupero) {
        formRecupero.addEventListener('submit', function(event) {
            if (typeof richiediResetPassword === 'function') {
                richiediResetPassword(event);
            }
        });
    }

    const formResetPassword = document.getElementById('formResetPassword');
    if (formResetPassword) {
        formResetPassword.addEventListener('submit', function(event) {
            if (typeof inviaNuovaPassword === 'function') {
                inviaNuovaPassword(event);
            }
        });
    }

    const linkNuovoOtpReset = document.getElementById('link_invia_nuovo_otp_reset');
    if (linkNuovoOtpReset) {
        linkNuovoOtpReset.addEventListener('click', tornaARichiestaReset);
    }

    const inputOtpReset = document.getElementById('otp_code_reset');
    if (inputOtpReset) {
        inputOtpReset.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp_reset');
        });
    }

    const inputPass = document.getElementById('password');
    const inputConfPass = document.getElementById('confermaPassword');
    if (inputPass) {
        inputPass.addEventListener('input', () => {
            nascondiMessaggioBottone('messaggio_errore_server');
            nascondiMessaggioBottone('messaggio_errore_server_cambio');
            if (typeof validaComplessitaPassword === 'function') validaComplessitaPassword();
            if (inputConfPass && typeof verificaCoincidenzaPassword === 'function') verificaCoincidenzaPassword();
        });
    }
    if (inputConfPass) {
        inputConfPass.addEventListener('input', () => {
            nascondiMessaggioBottone('messaggio_errore_server');
            nascondiMessaggioBottone('messaggio_errore_server_cambio');
            if (typeof verificaCoincidenzaPassword === 'function') verificaCoincidenzaPassword();
        });
    }
});

let menuAutistaInizializzato = false;

function inizializzaMenuAutista() {
    if (menuAutistaInizializzato) return;
    const contenitoreMenu = document.getElementById("menu-principale");
    if (!contenitoreMenu) return;
    menuAutistaInizializzato = true;

    const isIndex = window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/');
    let linkLogo = "index.html";
    if (localStorage.getItem('driverbutler_auth_token') && !isIndex) {
        linkLogo = "dashboard_drv.html";
    }

    const paginaCorrente = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const bloccaClickLogo = (linkLogo === paginaCorrente);

    const iconaUtente = `
        <button id="btn_apri_menu" class="user-icon-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
            </svg>
        </button>`;

    contenitoreMenu.innerHTML = `
    <nav class="navbar">
        <a href="${linkLogo}" class="logo-container ${bloccaClickLogo ? 'no-click' : ''}">
            <img src="../logo/logo.svg" alt="Logo DriverButler" class="logo-icon">
            <img src="../logo/scritta.svg" alt="DriverButler" class="logo-text-img">
        </a>
        <div class="menu-destra menu-destra-compatta">
            ${iconaUtente}
        </div>
    </nav>`;

    const blacklistPubblica = ['index.html', 'pwreset_drv.html'];
    const isPaginaPubblica = blacklistPubblica.includes(paginaCorrente) || paginaCorrente === '';

    if (!document.getElementById('side_panel')) {
        const blocchiLogoutHtml = isPaginaPubblica ? '' : `
            <div class="swipe-logout-container">
                <div class="swipe-logout-track">
                    <span class="swipe-logout-text"><span>SCORRI PER USCIRE DALL'ACCOUNT</span><svg class="icona-inline-destra" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg></span>
                    <input type="range" id="swipe_logout_range" class="swipe-logout-slider" min="0" max="100" value="0">
                </div>
            </div>`;

        document.body.insertAdjacentHTML('beforeend', `
            <div id="menu_overlay" class="overlay"></div>
            <div id="side_panel" class="side-panel">
                <div class="sidebar-sticky-header">
                    ${blocchiLogoutHtml}
                </div>
                <div class="menu-items scrollable-menu"></div>
            </div>`);
    }

    const overlay = document.getElementById('menu_overlay');
    const sidePanel = document.getElementById('side_panel');

    if (sidePanel && !sidePanel.classList.contains('open')) {
        sidePanel.classList.add('no-click', 'invisibile');
    }

    function apriMenu(e) {
        if (e) e.stopPropagation();
        if (sidePanel) {
            sidePanel.classList.remove('invisibile', 'no-click');
            sidePanel.classList.add('open');
        }
        if (overlay) {
            overlay.classList.remove('no-click');
            overlay.classList.add('open');
        }
        document.body.classList.add('no-scroll');
    }

    function chiudiMenu(e) {
        if (e) e.stopPropagation();
        if (sidePanel) {
            sidePanel.classList.remove('open');
            sidePanel.classList.add('no-click', 'invisibile');
        }
        if (overlay) {
            overlay.classList.remove('open');
            overlay.classList.add('no-click');
        }
        document.body.classList.remove('no-scroll');
    }

    if (overlay) overlay.addEventListener('click', chiudiMenu);

    document.addEventListener('click', function(e) {
        const btnMenu = document.getElementById('btn_apri_menu');
        if (btnMenu && (e.target === btnMenu || btnMenu.contains(e.target))) {
            apriMenu(e);
            return;
        }
        if (sidePanel && sidePanel.classList.contains('open')) {
            if (!sidePanel.contains(e.target)) {
                chiudiMenu(e);
            }
        }
    });

    const contenitoreMenuLaterale = document.querySelector('.scrollable-menu');
    if (contenitoreMenuLaterale) {
        if (isPaginaPubblica) {
            contenitoreMenuLaterale.innerHTML = `
                <a id="link_menu_pub_login" class="menu-item">Accesso</a>
                <a id="link_menu_pub_reset" class="menu-item">Reset Password</a>
            `;
        } else if (localStorage.getItem('driverbutler_auth_token')) {
            contenitoreMenuLaterale.innerHTML = `
                <a id="link_menu_home" class="menu-item">Pannello Utente</a>
                <a id="link_menu_miei_servizi" class="menu-item">I Miei Servizi</a>
                <a id="link_menu_valutazioni" class="menu-item">Valutazioni</a>
                <a id="link_menu_profilo" class="menu-item">Modifica Profilo</a>
                <a id="link_menu_sicurezza" class="menu-item">Cambio Password</a>
            `;
        }

        if (contenitoreMenuLaterale.innerHTML.trim() !== '') {
            const btnInstallSidebar = `<a id="btn_installa_app_sidebar" class="menu-item menu-item-azione hidden"><span>Installa App</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg></a>`;
            const btnNotificheSidebar = localStorage.getItem('driverbutler_auth_token') ? `<a id="btn_attiva_notifiche_sidebar" class="menu-item menu-item-azione hidden"><span>Attiva Notifiche</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg></a>` : '';
            contenitoreMenuLaterale.innerHTML = btnInstallSidebar + btnNotificheSidebar + contenitoreMenuLaterale.innerHTML;
        }
    }

    const mappaPagine = {
        'link_menu_home': 'dashboard_drv.html',
        'link_menu_miei_servizi': 'imieiservizi_drv.html',
        'link_menu_valutazioni': 'valutazioni_drv.html',
        'link_menu_profilo': 'modprofilo_drv.html',
        'link_menu_sicurezza': 'pwcambio_drv.html',
        'link_menu_pub_login': 'index.html',
        'link_menu_pub_reset': 'pwreset_drv.html'
    };

    document.querySelectorAll('.menu-item').forEach(link => {
        const urlDestinazione = mappaPagine[link.id] || link.getAttribute('href');

        if (urlDestinazione) {
            const destinazioneBase = urlDestinazione.split('?')[0].split('#')[0];
            if (destinazioneBase === paginaCorrente) {
                link.classList.add('menu-item-attiva', 'no-click');
            }
        }

        link.addEventListener('click', async function(e) {
            if (urlDestinazione && urlDestinazione !== '#') {
                e.preventDefault();

                if (sidePanel) {
                    sidePanel.classList.add('no-transition');
                    sidePanel.classList.remove('open');
                }
                if (overlay) {
                    overlay.classList.add('no-transition');
                    overlay.classList.remove('open');
                }
                document.body.classList.remove('no-scroll');

                if (typeof moduloSporco !== 'undefined' && moduloSporco) {
                    mostraModaleSalvataggio(urlDestinazione);
                    return;
                }

                window.location.href = urlDestinazione;
            }
        });
    });

    window.addEventListener('pageshow', function(event) {
        if (sidePanel) sidePanel.classList.remove('no-transition');
        if (overlay) overlay.classList.remove('no-transition');

        if (document.getElementById('formLogin')) {
            localStorage.removeItem('driverbutler_auth_token');
            if (event.persisted) {
                window.location.reload();
            }
        }
    });

    const swipeRange = document.getElementById('swipe_logout_range');
    if (swipeRange) {
        const resetSlider = () => { if (swipeRange.value < 95) swipeRange.value = 0; };
        swipeRange.addEventListener('input', function() {
            if (this.value >= 95) {
                this.value = 100;
                if (typeof esciAccount === 'function') esciAccount();
            }
        });
        swipeRange.addEventListener('change', resetSlider);
        swipeRange.addEventListener('touchend', resetSlider);
        swipeRange.addEventListener('mouseup', resetSlider);
    }

    if (deferredPrompt) mostraBottoneInstallazione();
    if (isIOS || isMacSafari) {
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        if (!isStandalone) mostraBottoneInstallazione();
    }
    if (localStorage.getItem('driverbutler_auth_token')) {
        gestisciModaleNotifiche();
    }
}

inizializzaMenuAutista();

let validazioneNativaRitardata = false;
let attesaTastieraValidazione = false;

document.addEventListener('invalid', function(e) {
    if (validazioneNativaRitardata) return;
    e.preventDefault();

    if (!attesaTastieraValidazione) {
        attesaTastieraValidazione = true;
        const primoCampo = e.target;
        primoCampo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        primoCampo.focus({ preventScroll: true });

        setTimeout(() => {
            validazioneNativaRitardata = true;
            primoCampo.reportValidity();
            validazioneNativaRitardata = false;
            attesaTastieraValidazione = false;
        }, 350);
    }
}, true);

let dataMieiServiziAttuale = new Date();
let filtroMieiServiziCompletati = false;
let statoPermessoGpsMieiServizi = 'checking';
let listenerPermessoGpsRegistrato = false;

const CONFIG_SWIPE_SERVIZIO = {
    ASSEGNATO: {
        etichetta: 'AUTISTA IN STRADA',
        prossimoStato: 'IN_STRADA',
        campoTs: 'ts_in_strada',
        campoLat: 'lat_in_strada',
        campoLng: 'lng_in_strada',
        campoAcc: 'acc_in_strada'
    },
    IN_STRADA: {
        etichetta: 'AUTISTA SUL POSTO',
        prossimoStato: 'SUL_POSTO',
        campoTs: 'ts_sul_posto',
        campoLat: 'lat_sul_posto',
        campoLng: 'lng_sul_posto',
        campoAcc: 'acc_sul_posto'
    },
    SUL_POSTO: {
        etichetta: 'PASSEGGERO A BORDO',
        prossimoStato: 'A_BORDO',
        campoTs: 'ts_a_bordo',
        campoLat: 'lat_a_bordo',
        campoLng: 'lng_a_bordo',
        campoAcc: 'acc_a_bordo'
    },
    A_BORDO: {
        etichetta: 'SERVIZIO COMPLETATO',
        prossimoStato: 'COMPLETATO',
        campoTs: 'ts_completato',
        campoLat: 'lat_completato',
        campoLng: 'lng_completato',
        campoAcc: 'acc_completato'
    }
};

function inizializzaMieiServizi() {
    const parametriUrl = new URLSearchParams(window.location.search);
    const dataParam = parametriUrl.get('data');
    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) {
        const partiData = dataParam.split('-');
        dataMieiServiziAttuale = new Date(parseInt(partiData[0], 10), parseInt(partiData[1], 10) - 1, parseInt(partiData[2], 10));
    }

    aggiornaUISelezioneDataMieiServizi();

    const btnPrec = document.getElementById('btn_ms_giorno_prec');
    const btnSucc = document.getElementById('btn_ms_giorno_succ');
    const inputData = document.getElementById('input_ms_data_calendario');

    if (btnPrec) {
        btnPrec.addEventListener('click', () => {
            dataMieiServiziAttuale.setDate(dataMieiServiziAttuale.getDate() - 1);
            aggiornaUISelezioneDataMieiServizi();
            caricaMieiServizi();
        });
    }

    if (btnSucc) {
        btnSucc.addEventListener('click', () => {
            dataMieiServiziAttuale.setDate(dataMieiServiziAttuale.getDate() + 1);
            aggiornaUISelezioneDataMieiServizi();
            caricaMieiServizi();
        });
    }

    if (inputData) {
        inputData.addEventListener('change', (e) => {
            if (e.target.value) {
                const parti = e.target.value.split('-');
                dataMieiServiziAttuale = new Date(parseInt(parti[0], 10), parseInt(parti[1], 10) - 1, parseInt(parti[2], 10));
                aggiornaUISelezioneDataMieiServizi();
                caricaMieiServizi();
            }
        });

        const contenitoreData = inputData.closest('.data-selezionata-container');
        if (contenitoreData) {
            contenitoreData.addEventListener('click', () => {
                if (typeof inputData.showPicker === 'function') {
                    inputData.showPicker();
                } else {
                    inputData.click();
                }
            });
        }
    }

    verificaPermessoGpsMieiServizi(false).then(() => {
        caricaMieiServizi();
    });
}

async function verificaPermessoGpsMieiServizi(forzaRichiestaNativa = false) {
    if (!('geolocation' in navigator)) {
        statoPermessoGpsMieiServizi = 'denied';
        aggiornaBoxPermessoGpsMieiServizi();
        return statoPermessoGpsMieiServizi;
    }

    if (forzaRichiestaNativa) {
        await new Promise(resolve => {
            navigator.geolocation.getCurrentPosition(
                () => {
                    statoPermessoGpsMieiServizi = 'granted';
                    resolve();
                },
                (err) => {
                    if (err && err.code === 1) {
                        statoPermessoGpsMieiServizi = 'denied';
                    }
                    resolve();
                },
                { enableHighAccuracy: false, timeout: 4500, maximumAge: 180000 }
            );
        });
        aggiornaBoxPermessoGpsMieiServizi();
        return statoPermessoGpsMieiServizi;
    }

    if (navigator.permissions && navigator.permissions.query) {
        try {
            const status = await navigator.permissions.query({ name: 'geolocation' });
            statoPermessoGpsMieiServizi = status.state;
            if (!listenerPermessoGpsRegistrato) {
                listenerPermessoGpsRegistrato = true;
                status.onchange = () => {
                    statoPermessoGpsMieiServizi = status.state;
                    aggiornaBoxPermessoGpsMieiServizi();
                    caricaMieiServizi(true);
                };
            }
        } catch (e) {
            if (statoPermessoGpsMieiServizi === 'checking') {
                statoPermessoGpsMieiServizi = 'prompt';
            }
        }
    } else if (statoPermessoGpsMieiServizi === 'checking') {
        statoPermessoGpsMieiServizi = 'prompt';
    }

    aggiornaBoxPermessoGpsMieiServizi();
    return statoPermessoGpsMieiServizi;
}

function aggiornaBoxPermessoGpsMieiServizi() {
    const boxGps = document.getElementById('box_permesso_gps_ms');
    const testoGps = document.getElementById('testo_permesso_gps_ms');
    const btnGps = document.getElementById('btn_azione_permesso_gps_ms');
    if (!boxGps || !testoGps || !btnGps) return;

    if (statoPermessoGpsMieiServizi === 'granted') {
        boxGps.classList.add('hidden');
        return;
    }

    boxGps.classList.remove('hidden');

    if (statoPermessoGpsMieiServizi === 'denied') {
        testoGps.textContent = "Accesso alla posizione disattivato. Abilita i permessi di posizione nelle impostazioni del telefono, dei browser e dell'app per poter comunicare al passeggero lo stato del servizio. Senza questa autorizzazione i comandi per gestire i servizi rimarranno bloccati.";
        btnGps.textContent = 'HO FATTO';
        btnGps.onclick = async function() {
            btnGps.disabled = true;
            await verificaPermessoGpsMieiServizi(true);
            btnGps.disabled = false;
            caricaMieiServizi(true);
        };
    } else {
        testoGps.textContent = "Attiva l'accesso alla posizione per poter comunicare al passeggero lo stato del servizio. Senza questa autorizzazione i comandi per gestire i servizi rimarranno bloccati.";
        btnGps.textContent = 'ATTIVA POSIZIONE';
        btnGps.onclick = async function() {
            btnGps.disabled = true;
            await verificaPermessoGpsMieiServizi(true);
            btnGps.disabled = false;
            caricaMieiServizi(true);
        };
    }
}

function isServizioSbloccato12Ore(dataPartenza, oraPartenza) {
    if (!dataPartenza || !oraPartenza) return false;
    const oraPulita = oraPartenza.length === 5 ? `${oraPartenza}:00` : oraPartenza;
    const adessoRomaStr = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).replace(' ', 'T');
    const adessoRomaMs = new Date(`${adessoRomaStr}Z`).getTime();
    const partenzaRomaMs = new Date(`${dataPartenza}T${oraPulita}Z`).getTime();
    const oreMancanti = (partenzaRomaMs - adessoRomaMs) / (1000 * 60 * 60);
    return oreMancanti <= 12;
}

function rilevaPosizioneSingolaPerSwipe() {
    return new Promise(resolve => {
        if (!('geolocation' in navigator)) {
            resolve({ lat: null, lng: null, acc: null });
            return;
        }

        const leggiPosizione = (altaPrecisione, timeoutMs, maxAgeMs) => {
            return new Promise((resOk, resErr) => {
                navigator.geolocation.getCurrentPosition(
                    pos => resOk({
                        lat: Number(pos.coords.latitude.toFixed(6)),
                        lng: Number(pos.coords.longitude.toFixed(6)),
                        acc: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null
                    }),
                    err => resErr(err),
                    {
                        enableHighAccuracy: altaPrecisione,
                        timeout: timeoutMs,
                        maximumAge: maxAgeMs
                    }
                );
            });
        };

        leggiPosizione(true, 2200, 120000)
            .then(dati => resolve(dati))
            .catch(err => {
                if (err && err.code === 1) {
                    statoPermessoGpsMieiServizi = 'denied';
                    aggiornaBoxPermessoGpsMieiServizi();
                    resolve({ lat: null, lng: null, acc: null });
                    return;
                }
                leggiPosizione(false, 4500, 180000)
                    .then(datiRete => resolve(datiRete))
                    .catch(() => resolve({ lat: null, lng: null, acc: null }));
            });
    });
}

function completaCoordinateStepSilenzioso(codicePrenotazione, campoLat, campoLng, campoAcc) {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
        async pos => {
            const token = localStorage.getItem('driverbutler_auth_token');
            if (!token) return;
            const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codicePrenotazione)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    [campoLat]: Number(pos.coords.latitude.toFixed(6)),
                    [campoLng]: Number(pos.coords.longitude.toFixed(6)),
                    [campoAcc]: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null
                })
            }).catch(() => {});
        },
        () => {},
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 180000 }
    );
}

async function avanzaStatoServizioSwipe(servizio, configStep, sliderEl, trackEl, msgId, dataQuery) {
    sliderEl.disabled = true;
    trackEl.classList.add('card-dipendente-corrente', 'no-click');
    mostraMessaggioBottone(msgId, 'Aggiornamento stato in corso...', 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const coords = await rilevaPosizioneSingolaPerSwipe();
        const adessoIso = new Date().toISOString();

        const payloadPatch = {
            stato: configStep.prossimoStato,
            [configStep.campoTs]: adessoIso,
            [configStep.campoLat]: coords.lat,
            [configStep.campoLng]: coords.lng,
            [configStep.campoAcc]: coords.acc
        };

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}&stato=eq.${encodeURIComponent(servizio.stato)}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(payloadPatch)
        });

        if (!res.ok) throw new Error('Errore aggiornamento stato');

        const righeAggiornate = await res.json();
        nascondiMessaggioBottone(msgId);

        if (!righeAggiornate || righeAggiornate.length === 0) {
            caricaMieiServizi(true);
            return;
        }

        if (coords.lat === null && statoPermessoGpsMieiServizi === 'granted') {
            completaCoordinateStepSilenzioso(servizio.codice_prenotazione, configStep.campoLat, configStep.campoLng, configStep.campoAcc);
        }

        const cacheMs = leggiCacheAutista(`ms_${dataQuery}`);
        if (cacheMs && Array.isArray(cacheMs.servizi)) {
            const listaAggiornata = cacheMs.servizi
                .map(s => s.codice_prenotazione === servizio.codice_prenotazione ? { ...s, ...payloadPatch } : s);
            salvaCacheAutista(`ms_${dataQuery}`, { servizi: listaAggiornata });
            const contenitore = document.getElementById('lista_miei_servizi');
            if (contenitore) renderizzaElencoMieiServizi(contenitore, listaAggiornata, dataQuery);
        } else {
            caricaMieiServizi(true);
        }

        if (payloadPatch.stato === 'COMPLETATO' || payloadPatch.stato === 'NO_SHOW') {
            const checkFineTurno = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_stato_dipendente", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });
            if (checkFineTurno.ok) {
                const datiFineTurno = await checkFineTurno.json();
                if (Array.isArray(datiFineTurno) && datiFineTurno.length > 0 && datiFineTurno[0].stato_attivo !== true) {
                    esciAccount();
                    return;
                }
            }
        }
    } catch (e) {
        sliderEl.value = 0;
        sliderEl.disabled = false;
        trackEl.classList.remove('card-dipendente-corrente', 'no-click');
        mostraMessaggioBottone(msgId, 'Errore di connessione. Riprova.', 'errore');
    }
}

function apriModaleConfermaNoShow(servizio, btnNoShow, sliderEl, trackEl, msgId, dataQuery) {
    let overlay = document.getElementById('modale_conferma_noshow');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_noshow';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">Conferma No-Show</h3>
            <p class="modale-testo">Confermi che il passeggero non si è presentato al punto di incontro?</p>
            <div class="modale-bottoni-container">
                <button type="button" id="btn_noshow_no" class="btn-modale-bianco">NO</button>
                <button type="button" id="btn_noshow_si" class="btn-modale-bianco">SI</button>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    document.getElementById('btn_noshow_no').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_noshow_si').onclick = function() {
        overlay.classList.add('hidden');
        eseguiNoShowServizio(servizio, btnNoShow, sliderEl, trackEl, msgId, dataQuery);
    };
}

async function eseguiNoShowServizio(servizio, btnNoShow, sliderEl, trackEl, msgId, dataQuery) {
    if (btnNoShow) btnNoShow.disabled = true;
    if (sliderEl) sliderEl.disabled = true;
    if (trackEl) trackEl.classList.add('card-dipendente-corrente', 'no-click');
    mostraMessaggioBottone(msgId, 'Registrazione No-Show in corso...', 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const coords = await rilevaPosizioneSingolaPerSwipe();
        const adessoIso = new Date().toISOString();

        const payloadPatch = {
            stato: 'NO_SHOW',
            ts_no_show: adessoIso,
            lat_no_show: coords.lat,
            lng_no_show: coords.lng,
            acc_no_show: coords.acc,
            motivo_annullamento: 'NO_SHOW_PASSEGGERO'
        };

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}&stato=eq.SUL_POSTO`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(payloadPatch)
        });

        if (!res.ok) throw new Error('Errore registrazione No-Show');

        const righeAggiornate = await res.json();
        nascondiMessaggioBottone(msgId);

        if (!righeAggiornate || righeAggiornate.length === 0) {
            caricaMieiServizi(true);
            return;
        }

        if (coords.lat === null && statoPermessoGpsMieiServizi === 'granted') {
            completaCoordinateStepSilenzioso(servizio.codice_prenotazione, 'lat_no_show', 'lng_no_show', 'acc_no_show');
        }

        const cacheMs = leggiCacheAutista(`ms_${dataQuery}`);
        if (cacheMs && Array.isArray(cacheMs.servizi)) {
            const listaAggiornata = cacheMs.servizi
                .map(s => s.codice_prenotazione === servizio.codice_prenotazione ? { ...s, ...payloadPatch } : s);
            salvaCacheAutista(`ms_${dataQuery}`, { servizi: listaAggiornata });
            const contenitore = document.getElementById('lista_miei_servizi');
            if (contenitore) renderizzaElencoMieiServizi(contenitore, listaAggiornata, dataQuery);
        } else {
            caricaMieiServizi(true);
        }

        if (payloadPatch.stato === 'COMPLETATO' || payloadPatch.stato === 'NO_SHOW') {
            const checkFineTurno = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_stato_dipendente", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });
            if (checkFineTurno.ok) {
                const datiFineTurno = await checkFineTurno.json();
                if (Array.isArray(datiFineTurno) && datiFineTurno.length > 0 && datiFineTurno[0].stato_attivo !== true) {
                    esciAccount();
                    return;
                }
            }
        }
    } catch (e) {
        if (btnNoShow) btnNoShow.disabled = false;
        if (sliderEl) sliderEl.disabled = false;
        if (trackEl) trackEl.classList.remove('card-dipendente-corrente', 'no-click');
        mostraMessaggioBottone(msgId, 'Errore di connessione. Riprova.', 'errore');
    }
}

function aggiornaUISelezioneDataMieiServizi() {
    const testoData = document.getElementById('testo_ms_data_selezionata');
    const inputData = document.getElementById('input_ms_data_calendario');
    if (!testoData || !inputData) return;

    const anno = dataMieiServiziAttuale.getFullYear();
    const mese = String(dataMieiServiziAttuale.getMonth() + 1).padStart(2, '0');
    const giorno = String(dataMieiServiziAttuale.getDate()).padStart(2, '0');

    inputData.value = `${anno}-${mese}-${giorno}`;
    const opzioni = { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' };
    testoData.textContent = dataMieiServiziAttuale.toLocaleDateString('it-IT', opzioni);
}

function apriModaleContattoCliente(telefono, titoloModale = 'Contatta Passeggero') {
    const telPulito = telefono.replace(/\s+/g, '');
    const waNumero = telPulito.replace(/[^0-9]/g, '');

    let overlay = document.getElementById('modale_contatto_cliente_drv');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_contatto_cliente_drv';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">${titoloModale}</h3>
            <p class="modale-testo">Scegli come vuoi contattare il numero:</p>
            <div class="modale-bottoni-container">
                <a href="tel:${telPulito}" id="btn_chiama_cli_modale" class="btn-modale-bianco btn-modale-link">Chiama</a>
                <a href="https://wa.me/${waNumero}" target="_blank" rel="noopener noreferrer" id="btn_wa_cli_modale" class="btn-modale-bianco btn-modale-link">WhatsApp</a>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    overlay.onclick = function(e) {
        if (e.target === overlay) {
            overlay.classList.add('hidden');
        }
    };

    document.getElementById('btn_chiama_cli_modale').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_wa_cli_modale').onclick = function() {
        overlay.classList.add('hidden');
    };
}

function calcolaDimensioneTestoProporzionale(ctx, testo, maxWidth, maxFont = 340, minFont = 22) {
    if (!testo) return 0;
    let fontSize = maxFont;
    while (fontSize > minFont) {
        ctx.font = `700 ${fontSize}px "Segoe UI", Tahoma, Geneva, Verdana, sans-serif`;
        const larghezzaStimata = ctx.measureText(testo).width + (testo.length * 1.1);
        if (larghezzaStimata <= maxWidth) {
            break;
        }
        fontSize -= 2;
    }
    return fontSize;
}

function misuraAltezzaMaiuscolaReale(ctx, testo, fontSize) {
    if (!fontSize) return 0;
    const campione = ((testo || 'M').trim() || 'M').toUpperCase();
    ctx.font = `700 ${fontSize}px "Segoe UI", Tahoma, Geneva, Verdana, sans-serif`;
    const metrics = ctx.measureText(campione);
    if (metrics && typeof metrics.actualBoundingBoxAscent === 'number' && metrics.actualBoundingBoxAscent > 0) {
        return Math.round(metrics.actualBoundingBoxAscent);
    }
    return Math.round(fontSize * 0.72);
}

function calcolaMisureBrandCartello(altezzaMaiuscolaPx, maxWidth, ratioLogo = 1, ratioScritta = 7.7) {
    let logoH = Math.max(24, Math.round(altezzaMaiuscolaPx));
    let scrittaH = Math.max(10, Math.round(logoH * 0.391));
    let gapBrand = Math.max(8, Math.round(logoH * 0.28));

    let logoW = logoH * ratioLogo;
    let scrittaW = scrittaH * ratioScritta;
    const totaleW = logoW + gapBrand + scrittaW;

    if (totaleW > maxWidth && totaleW > 0) {
        const fattoreScala = maxWidth / totaleW;
        logoH = Math.round(logoH * fattoreScala);
        scrittaH = Math.round(scrittaH * fattoreScala);
        gapBrand = Math.round(gapBrand * fattoreScala);
        logoW = logoH * ratioLogo;
        scrittaW = scrittaH * ratioScritta;
    }

    return { logoH, scrittaH, gapBrand, logoW, scrittaW };
}

function aggiornaLayoutCartelloSchermo(nomePax, cognomePax) {
    const overlay = document.getElementById('overlay_cartello_benvenuto');
    if (!overlay || overlay.classList.contains('hidden')) return;

    const spanNome = document.getElementById('cartello_testo_nome');
    const spanCognome = document.getElementById('cartello_testo_cognome');
    const brandBox = overlay.querySelector('.cartello-terzo-brand');
    const logoIcon = overlay.querySelector('.cartello-logo-icon');
    const logoText = overlay.querySelector('.cartello-logo-text');

    const nomePulito = (nomePax || '').trim();
    const cognomePulito = (cognomePax || '').trim();

    if (spanNome) spanNome.textContent = nomePulito;
    if (spanCognome) spanCognome.textContent = cognomePulito;

    const canvasMisura = document.createElement('canvas');
    const ctx = canvasMisura.getContext('2d');
    const maxWidth = Math.max(220, window.innerWidth - 48);
    const maxFontSchermo = Math.min(220, Math.round(window.innerHeight * 0.20));

    const fontNome = calcolaDimensioneTestoProporzionale(ctx, nomePulito, maxWidth, maxFontSchermo, 22);
    const fontCognome = calcolaDimensioneTestoProporzionale(ctx, cognomePulito, maxWidth, maxFontSchermo, 22);

    if (spanNome && fontNome) spanNome.style.fontSize = `${fontNome}px`;
    if (spanCognome && fontCognome) spanCognome.style.fontSize = `${fontCognome}px`;

    const testoRiferimento = fontNome ? nomePulito : cognomePulito;
    const fontRiferimento = fontNome || fontCognome || 64;
    const altezzaMaiuscola = misuraAltezzaMaiuscolaReale(ctx, testoRiferimento, fontRiferimento);

    const ratioLogo = (logoIcon && logoIcon.naturalWidth && logoIcon.naturalHeight)
        ? (logoIcon.naturalWidth / logoIcon.naturalHeight)
        : 1;
    const ratioScritta = (logoText && logoText.naturalWidth && logoText.naturalHeight)
        ? (logoText.naturalWidth / logoText.naturalHeight)
        : 7.7;

    const misureBrand = calcolaMisureBrandCartello(altezzaMaiuscola, maxWidth, ratioLogo, ratioScritta);

    if (logoIcon) logoIcon.style.height = `${misureBrand.logoH}px`;
    if (logoText) logoText.style.height = `${misureBrand.scrittaH}px`;
    if (brandBox) brandBox.style.gap = `${misureBrand.gapBrand}px`;
}

function caricaImmagineSvg(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

function disegnaRigaCanvas(ctx, testo, fontSize, centerX, centerY) {
    if (!testo || !fontSize) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${fontSize}px "Segoe UI", Tahoma, Geneva, Verdana, sans-serif`;
    ctx.fillText(testo, centerX, centerY);
}

async function esportaCartelloBenvenutoPNG(nomePax, cognomePax) {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    const ctx = canvas.getContext('2d');

    const margine = 55;
    const gapBrandTesto = 65;
    const gapNomeCognome = 18;
    const maxWidthTesto = canvas.width - (margine * 2);

    const nomePulito = (nomePax || '').trim();
    const cognomePulito = (cognomePax || '').trim();

    const fontNome = calcolaDimensioneTestoProporzionale(ctx, nomePulito, maxWidthTesto, 340, 36);
    const fontCognome = calcolaDimensioneTestoProporzionale(ctx, cognomePulito, maxWidthTesto, 340, 36);

    const testoRiferimentoPax = fontNome ? nomePulito : cognomePulito;
    const fontRiferimentoPax = fontNome || fontCognome || 140;
    const altezzaMaiuscolaPax = misuraAltezzaMaiuscolaReale(ctx, testoRiferimentoPax, fontRiferimentoPax);

    let logoImg = null;
    let scrittaImg = null;
    try {
        [logoImg, scrittaImg] = await Promise.all([
            caricaImmagineSvg('../logo/logo.svg'),
            caricaImmagineSvg('../logo/scritta.svg')
        ]);
    } catch (e) {
        logoImg = null;
        scrittaImg = null;
    }

    const ratioLogo = (logoImg && logoImg.naturalWidth && logoImg.naturalHeight)
        ? (logoImg.naturalWidth / logoImg.naturalHeight)
        : 1;
    const ratioScritta = (scrittaImg && scrittaImg.naturalWidth && scrittaImg.naturalHeight)
        ? (scrittaImg.naturalWidth / scrittaImg.naturalHeight)
        : 7.7;

    const misureBrand = calcolaMisureBrandCartello(altezzaMaiuscolaPax, maxWidthTesto, ratioLogo, ratioScritta);

    const altezzaBloccoBrand = misureBrand.logoH;
    const altezzaNome = fontNome ? Math.round(fontNome * 1.28) : 0;
    const altezzaCognome = fontCognome ? Math.round(fontCognome * 1.28) : 0;
    const gapEffettivoRighe = (altezzaNome && altezzaCognome) ? gapNomeCognome : 0;

    canvas.height = Math.round(margine + altezzaBloccoBrand + gapBrandTesto + altezzaNome + gapEffettivoRighe + altezzaCognome + margine);

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const centerYBrand = margine + (altezzaBloccoBrand / 2);

    if (logoImg && scrittaImg) {
        const totaleW = misureBrand.logoW + misureBrand.gapBrand + misureBrand.scrittaW;
        const startX = (canvas.width - totaleW) / 2;

        ctx.drawImage(logoImg, startX, centerYBrand - (misureBrand.logoH / 2), misureBrand.logoW, misureBrand.logoH);
        ctx.drawImage(scrittaImg, startX + misureBrand.logoW + misureBrand.gapBrand, centerYBrand - (misureBrand.scrittaH / 2), misureBrand.scrittaW, misureBrand.scrittaH);
    } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${misureBrand.scrittaH}px "Segoe UI", Tahoma, Geneva, Verdana, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('DRIVERBUTLER', canvas.width / 2, centerYBrand);
    }

    let cursoreY = margine + altezzaBloccoBrand + gapBrandTesto;
    if (altezzaNome) {
        disegnaRigaCanvas(ctx, nomePulito, fontNome, canvas.width / 2, cursoreY + (altezzaNome / 2));
        cursoreY += altezzaNome + gapEffettivoRighe;
    }
    if (altezzaCognome) {
        disegnaRigaCanvas(ctx, cognomePulito, fontCognome, canvas.width / 2, cursoreY + (altezzaCognome / 2));
    }

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return;

    const nomeFilePulito = `${nomePax || 'Passeggero'}_${cognomePax || ''}`.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Cartello_${nomeFilePulito}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({
                files: [file],
                title: 'Cartello di Benvenuto DriverButler'
            });
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }

    const urlDownload = URL.createObjectURL(blob);
    const linkDownload = document.createElement('a');
    linkDownload.href = urlDownload;
    linkDownload.download = fileName;
    document.body.appendChild(linkDownload);
    linkDownload.click();
    linkDownload.remove();
    setTimeout(() => URL.revokeObjectURL(urlDownload), 5000);
}

let handlerResizeCartello = null;

function apriCartelloBenvenuto(nomePax, cognomePax) {
    const overlay = document.getElementById('overlay_cartello_benvenuto');
    if (!overlay) return;

    const btnEsporta = document.getElementById('btn_esporta_cartello_png');
    const btnChiudi = document.getElementById('btn_chiudi_cartello');

    overlay.classList.remove('hidden');
    document.body.classList.add('no-scroll');

    aggiornaLayoutCartelloSchermo(nomePax, cognomePax);
    requestAnimationFrame(() => aggiornaLayoutCartelloSchermo(nomePax, cognomePax));

    if (handlerResizeCartello) {
        window.removeEventListener('resize', handlerResizeCartello);
    }
    handlerResizeCartello = () => aggiornaLayoutCartelloSchermo(nomePax, cognomePax);
    window.addEventListener('resize', handlerResizeCartello);

    if (btnChiudi) {
        btnChiudi.onclick = function() {
            overlay.classList.add('hidden');
            document.body.classList.remove('no-scroll');
            if (handlerResizeCartello) {
                window.removeEventListener('resize', handlerResizeCartello);
                handlerResizeCartello = null;
            }
        };
    }

    if (btnEsporta) {
        btnEsporta.onclick = async function() {
            btnEsporta.disabled = true;
            const testoOrig = btnEsporta.textContent;
            btnEsporta.textContent = 'GENERAZIONE...';
            try {
                await esportaCartelloBenvenutoPNG(nomePax, cognomePax);
            } finally {
                btnEsporta.disabled = false;
                btnEsporta.textContent = testoOrig;
            }
        };
    }
}

const MOTIVI_CHIUSURA_UFFICIO_AUTISTA = {
    ANNULLATO_SERVIZIO_NON_AVVIATO: 'Servizio mai avviato',
    ANNULLATO_PICKUP_NON_RAGGIUNTO: 'Pickup non raggiunto',
    ANNULLATO_SERVIZIO_NON_CONFERMATO_A_BORDO: 'Passeggero a bordo non confermato'
};

function isChiusuraUfficioAutista(servizio) {
    return servizio && servizio.stato === 'ANNULLATO' && !!MOTIVI_CHIUSURA_UFFICIO_AUTISTA[servizio.motivo_annullamento];
}

function renderizzaElencoMieiServizi(contenitore, serviziTotali, dataQuery) {
    const listaTotali = Array.isArray(serviziTotali) ? serviziTotali : [];
    const serviziDaFare = listaTotali.filter(s => ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(s.stato));
    const serviziCompletati = listaTotali.filter(s => ['COMPLETATO', 'NO_SHOW'].includes(s.stato) || isChiusuraUfficioAutista(s));

    const boxFiltroMs = document.getElementById('box_filtro_miei_servizi');
    const btnFiltroMs = document.getElementById('btn_filtro_miei_servizi');
    const voceDaFare = document.getElementById('voce_ms_dafare');
    const voceCompletati = document.getElementById('voce_ms_completati');

    if (boxFiltroMs && btnFiltroMs) {
        boxFiltroMs.classList.remove('hidden');
        if (voceDaFare) {
            voceDaFare.textContent = `Da fare (${serviziDaFare.length})`;
            voceDaFare.classList.toggle('attivo', !filtroMieiServiziCompletati);
        }
        if (voceCompletati) {
            voceCompletati.textContent = `Completati (${serviziCompletati.length})`;
            voceCompletati.classList.toggle('attivo', filtroMieiServiziCompletati);
        }
        btnFiltroMs.onclick = function() {
            this.blur();
            filtroMieiServiziCompletati = !filtroMieiServiziCompletati;
            renderizzaElencoMieiServizi(contenitore, listaTotali, dataQuery);
        };
    }

    let codiciAperti = [];
    contenitore.querySelectorAll('.card-bacheca-minimal.aperta').forEach(card => {
        const spanCodice = card.querySelector('[data-bind="codice_prenotazione_dettaglio"]');
        if (spanCodice) codiciAperti.push(spanCodice.textContent);
    });

    contenitore.innerHTML = '';

    const servizi = filtroMieiServiziCompletati ? serviziCompletati : serviziDaFare;

    if (servizi.length === 0) {
        const msgVuoto = filtroMieiServiziCompletati
            ? 'Nessun servizio completato in questa data.'
            : 'Nessun servizio da fare in questa data.';
        contenitore.innerHTML = `<div class="msg-caricamento">${msgVuoto}</div>`;
        return;
    }

    const template = document.getElementById('template_miei_servizi_card');
    if (!template) return;

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const apriNavigatore = (indirizzo) => {
        if (isMobile) {
            window.location.href = `geo:0,0?q=${encodeURIComponent(indirizzo)}`;
        } else {
            window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(indirizzo)}`, '_blank');
        }
    };

    const permessoGpsAttivo = statoPermessoGpsMieiServizi === 'granted';

    servizi.forEach(servizio => {
        const isNoShow = servizio.stato === 'NO_SHOW';
        const isCompletato = servizio.stato === 'COMPLETATO';
        const isChiusoUfficioAut = isChiusuraUfficioAutista(servizio);
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');

        if (codiciAperti.includes(servizio.codice_prenotazione)) {
            card.classList.add('aperta');
        }

        clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
            card.classList.toggle('aperta');
        };

        const tipoServizioStr = servizio.tipo_servizio === 'TRANSFER' ? 'TRANSFER' : 'DISPOSIZIONE';
        const vetturaPulita = servizio.vettura_selezionata || '';
        const spanIntestazione = clone.querySelector('[data-bind="intestazione_unificata"]');
        spanIntestazione.textContent = `${servizio.ora_partenza} - ${tipoServizioStr} - ${vetturaPulita}`;

        if (isNoShow || isChiusoUfficioAut) {
            spanIntestazione.classList.remove('bacheca-data-evidenziata');
            spanIntestazione.classList.add('bacheca-data-scadenza');
        }

        const badgeMsContainer = clone.querySelector('[data-bind-container="badge_ms_container"]');
        const badgeMsStato = clone.querySelector('[data-bind="badge_ms_stato"]');
        if ((isCompletato || isNoShow || isChiusoUfficioAut) && badgeMsContainer && badgeMsStato) {
            badgeMsStato.textContent = isNoShow ? 'NO-SHOW' : (isChiusoUfficioAut ? 'NON ESEGUITO' : 'COMPLETATO');
            badgeMsContainer.classList.remove('hidden');
        }

        const sezChiusuraUfficio = clone.querySelector('[data-bind-container="sezione_chiusura_ufficio"]');
        const elMotivoChiusura = clone.querySelector('[data-bind="motivo_chiusura_ufficio"]');
        if (isChiusoUfficioAut && sezChiusuraUfficio && elMotivoChiusura) {
            elMotivoChiusura.textContent = MOTIVI_CHIUSURA_UFFICIO_AUTISTA[servizio.motivo_annullamento];
            sezChiusuraUfficio.classList.remove('hidden');
        }

        const stringaPartenza = (servizio.partenza_citta && servizio.partenza_via) ? `${servizio.partenza_citta}, ${servizio.partenza_via}` : (servizio.partenza || '-');
        clone.querySelector('[data-bind="partenza_sintesi"]').textContent = stringaPartenza;

        if (servizio.tipo_servizio === 'TRANSFER') {
            const stringaArrivo = (servizio.arrivo_citta && servizio.arrivo_via) ? `${servizio.arrivo_citta}, ${servizio.arrivo_via}` : (servizio.arrivo || '-');
            clone.querySelector('[data-bind="arrivo_sintesi"]').textContent = stringaArrivo;
            clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]').classList.remove('hidden');
        }

        const nomeCompletoPax = `${servizio.nome_passeggero || ''} ${servizio.cognome_passeggero || ''}`.trim();
        clone.querySelector('[data-bind="pax_sintesi"]').textContent = nomeCompletoPax || '-';
        clone.querySelector('[data-bind="nome_passeggero"]').textContent = nomeCompletoPax || '-';

        const spanTelPax = clone.querySelector('[data-bind="tel_passeggero"]');
        if (servizio.tel_passeggero) {
            let telPaxFormattato = servizio.tel_passeggero;
            if (window.intlTelInputUtils) {
                telPaxFormattato = window.intlTelInputUtils.formatNumber(servizio.tel_passeggero, null, window.intlTelInputUtils.numberFormat.INTERNATIONAL);
            }
            spanTelPax.textContent = telPaxFormattato;
            spanTelPax.classList.add('link-navigatore');
            spanTelPax.onclick = function(e) {
                e.stopPropagation();
                apriModaleContattoCliente(servizio.tel_passeggero, 'Contatta Passeggero');
            };
        } else {
            spanTelPax.textContent = '-';
        }

        if (servizio.chk_referente && (servizio.nome_referente || servizio.tel_referente)) {
            clone.querySelector('[data-bind-container="referente_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="nome_referente"]').textContent = servizio.nome_referente || '-';

            const spanTelRef = clone.querySelector('[data-bind="tel_referente"]');
            if (servizio.tel_referente) {
                let telRefFormattato = servizio.tel_referente;
                if (window.intlTelInputUtils) {
                    telRefFormattato = window.intlTelInputUtils.formatNumber(servizio.tel_referente, null, window.intlTelInputUtils.numberFormat.INTERNATIONAL);
                }
                spanTelRef.textContent = telRefFormattato;
                spanTelRef.classList.add('link-navigatore');
                spanTelRef.onclick = function(e) {
                    e.stopPropagation();
                    apriModaleContattoCliente(servizio.tel_referente, 'Contatta Referente');
                };
            } else {
                spanTelRef.textContent = '-';
            }
        }

        clone.querySelector('[data-bind="tipo_servizio_full"]').textContent = tipoServizioStr;
        if (servizio.tipo_servizio === 'DISPOSIZIONE') {
            clone.querySelector('[data-bind-container="durata_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="durata"]').textContent = servizio.ore ? `${servizio.ore} Ore` : '-';
        }
        clone.querySelector('[data-bind="vettura_full"]').textContent = vetturaPulita;

        const blockVeicoloAss = clone.querySelector('[data-bind-container="veicolo_assegnato_block"]');
        const spanVeicoloAss = clone.querySelector('[data-bind="veicolo_assegnato_full"]');
        if (servizio.targa_assegnata && blockVeicoloAss && spanVeicoloAss) {
            const modAss = servizio.modello_veicolo_assegnato || vetturaPulita;
            spanVeicoloAss.textContent = modAss ? `${modAss} - ${servizio.targa_assegnata}` : servizio.targa_assegnata;
            blockVeicoloAss.classList.remove('hidden');
        }

        let dataEstesa = dataQuery;
        if (servizio.data_partenza) {
            const parti = servizio.data_partenza.split('-');
            if (parti.length === 3) {
                dataEstesa = `${parti[2]}/${parti[1]}/${parti[0]}`;
            }
        }
        clone.querySelector('[data-bind="data_ora_dettaglio"]').textContent = `${dataEstesa} alle ore ${servizio.ora_partenza}`;

        const spanPartenza = clone.querySelector('[data-bind="partenza_full"]');
        if (servizio.partenza) {
            spanPartenza.textContent = servizio.partenza;
            spanPartenza.classList.add('link-navigatore');
            spanPartenza.onclick = function(e) {
                e.stopPropagation();
                apriNavigatore(servizio.partenza);
            };
        } else {
            spanPartenza.textContent = '-';
        }

        if (servizio.tipo_servizio === 'TRANSFER') {
            clone.querySelector('[data-bind-container="arrivo_full_block"]').classList.remove('hidden');
            const spanArrivo = clone.querySelector('[data-bind="arrivo_full"]');
            if (servizio.arrivo) {
                spanArrivo.textContent = servizio.arrivo;
                spanArrivo.classList.add('link-navigatore');
                spanArrivo.onclick = function(e) {
                    e.stopPropagation();
                    apriNavigatore(servizio.arrivo);
                };
            } else {
                spanArrivo.textContent = '-';
            }
        } else {
            clone.querySelector('[data-bind-container="itinerario_previsto_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="itinerario_previsto"]').textContent = servizio.itinerario_previsto || '-';
        }

        if (servizio.chk_hub && servizio.info_trasporto) {
            clone.querySelector('[data-bind-container="hub_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="info_trasporto"]').textContent = servizio.info_trasporto;
        }

        const numPax = servizio.passeggeri || 1;
        clone.querySelector('[data-bind="pax"]').textContent = numPax + (numPax === 1 ? ' Passeggero' : ' Passeggeri');
        const numGrandi = servizio.bagagli_grandi || 0;
        clone.querySelector('[data-bind="grandi"]').textContent = numGrandi + (numGrandi === 1 ? ' Valigia Grande' : ' Valigie Grandi');
        clone.querySelector('[data-bind="mano"]').textContent = servizio.bagagli_mano || 0;

        clone.querySelector('[data-bind="note_servizio"]').textContent = servizio.note_servizio || 'Nessuna nota';
        clone.querySelector('[data-bind="codice_prenotazione_dettaglio"]').textContent = servizio.codice_prenotazione;

        const btnCartello = clone.querySelector('[data-bind-action="cartello"]');
        if (btnCartello) {
            btnCartello.onclick = function(e) {
                e.stopPropagation();
                apriCartelloBenvenuto(servizio.nome_passeggero || '', servizio.cognome_passeggero || '');
            };
        }

        const configStep = CONFIG_SWIPE_SERVIZIO[servizio.stato];
        const swipeWrapper = clone.querySelector('[data-bind-container="swipe_container"]');
        const swipeTrack = clone.querySelector('[data-bind="swipe_track"]');
        const swipeLabel = clone.querySelector('[data-bind="swipe_label"]');
        const swipeInput = clone.querySelector('[data-bind="swipe_input"]');
        const msgSwipe = clone.querySelector('[data-bind="msg_stato_swipe"]');
        const noShowContainer = clone.querySelector('[data-bind-container="noshow_container"]');
        const btnNoShow = clone.querySelector('[data-bind-action="noshow"]');

        if (configStep && swipeWrapper && swipeTrack && swipeLabel && swipeInput) {
            const msgId = `msg_swipe_${servizio.codice_prenotazione}`;
            if (msgSwipe) msgSwipe.id = msgId;

            swipeLabel.textContent = configStep.etichetta;

            const sbloccato12Ore = servizio.stato !== 'ASSEGNATO' || isServizioSbloccato12Ore(servizio.data_partenza, servizio.ora_partenza);
            const comandoAbilitato = permessoGpsAttivo && sbloccato12Ore;

            swipeInput.disabled = !comandoAbilitato;
            swipeTrack.classList.toggle('card-dipendente-corrente', !comandoAbilitato);
            swipeTrack.classList.toggle('no-click', !comandoAbilitato);

            if (comandoAbilitato) {
                const resetSlider = () => {
                    if (!swipeInput.disabled && parseInt(swipeInput.value, 10) < 95) {
                        swipeInput.value = 0;
                    }
                };
                swipeInput.addEventListener('input', function() {
                    if (parseInt(this.value, 10) >= 95) {
                        this.value = 100;
                        avanzaStatoServizioSwipe(servizio, configStep, swipeInput, swipeTrack, msgId, dataQuery);
                    }
                });
                swipeInput.addEventListener('change', resetSlider);
                swipeInput.addEventListener('touchend', resetSlider);
                swipeInput.addEventListener('mouseup', resetSlider);
            }

            if (servizio.stato === 'SUL_POSTO' && noShowContainer && btnNoShow) {
                noShowContainer.classList.remove('hidden');
                btnNoShow.disabled = !comandoAbilitato;
                btnNoShow.onclick = function(e) {
                    e.stopPropagation();
                    apriModaleConfermaNoShow(servizio, btnNoShow, swipeInput, swipeTrack, msgId, dataQuery);
                };
            }
        } else if (swipeWrapper) {
            swipeWrapper.classList.add('hidden');
        }

        contenitore.appendChild(clone);
    });
}

async function caricaMieiServizi(silenzioso = false) {
    const contenitore = document.getElementById('lista_miei_servizi');
    const boxFiltroMs = document.getElementById('box_filtro_miei_servizi');
    const bottomBarMs = document.getElementById('bottom_bar_miei_servizi');
    if (!contenitore) return;

    await verificaPermessoGpsMieiServizi(false);

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const anno = dataMieiServiziAttuale.getFullYear();
    const mese = String(dataMieiServiziAttuale.getMonth() + 1).padStart(2, '0');
    const giorno = String(dataMieiServiziAttuale.getDate()).padStart(2, '0');
    const dataQuery = `${anno}-${mese}-${giorno}`;

    const cacheMs = leggiCacheAutista(`ms_${dataQuery}`);
    if (!silenzioso) {
        if (cacheMs && Array.isArray(cacheMs.servizi)) {
            if (bottomBarMs) bottomBarMs.classList.remove('hidden');
            aggiornaBoxPermessoGpsMieiServizi();
            renderizzaElencoMieiServizi(contenitore, cacheMs.servizi, dataQuery);
        } else {
            if (boxFiltroMs) boxFiltroMs.classList.add('hidden');
            contenitore.innerHTML = '<div class="msg-caricamento">Caricamento in corso...</div>';
        }
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Errore sessione");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtenteAutista(token, userData.id);
        if (!contesto || !contesto.dipendente) throw new Error("Utente non autorizzato");

        if (bottomBarMs) bottomBarMs.classList.remove('hidden');
        aggiornaBoxPermessoGpsMieiServizi();

        const codiceConducente = contesto.dipendente.codice_dipendente;

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_autista_assegnato=eq.${encodeURIComponent(codiceConducente)}&data_partenza=eq.${dataQuery}&stato=in.(ASSEGNATO,IN_STRADA,SUL_POSTO,A_BORDO,COMPLETATO,NO_SHOW,ANNULLATO)&order=ora_partenza.asc`, {
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        });

        if (!res.ok) throw new Error("Errore recupero servizi");
        const servizi = await res.json();

        salvaCacheAutista(`ms_${dataQuery}`, { servizi: servizi });
        renderizzaElencoMieiServizi(contenitore, servizi, dataQuery);
    } catch (errore) {
        if (!cacheMs) {
            contenitore.innerHTML = '<div class="msg-errore-viaggi">Impossibile caricare i servizi. Riprova.</div>';
        }
    }
}

function aggiornaBadgeValutazioniMenu(attivo) {
    const linkVal = document.getElementById('link_menu_valutazioni');
    if (!linkVal) return;
    if (attivo) {
        linkVal.innerHTML = '<span>Valutazioni</span> <span class="badge-menu-nuove">AVVISO</span>';
    } else {
        linkVal.innerHTML = '<span>Valutazioni</span>';
    }
}

function isAllertaQualitaAttivaAutista(dip) {
    if (!dip) return false;
    if (dip.bloccato_definitivo === true) return true;
    if (dip.sospeso_fino_a && new Date(dip.sospeso_fino_a) > new Date()) return true;
    const corse = dip.totale_corse_valutate || 0;
    if (corse >= 5 && dip.avviso_qualita === true) return true;
    return false;
}

async function verificaBadgeValutazioni() {
    if (!localStorage.getItem('driverbutler_auth_token')) return;
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) return;
        const userData = await userRes.json();

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userData.id}&select=totale_corse_valutate,avviso_qualita,sospeso_fino_a,bloccato_definitivo`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (res.ok) {
            const rows = await res.json();
            const dip = rows && rows.length > 0 ? rows[0] : null;
            aggiornaBadgeValutazioniMenu(isAllertaQualitaAttivaAutista(dip));
        }
    } catch (e) {}
}

function formattaDataOraRomaValutazione(isoStr) {
    if (!isoStr) return '-';
    const dt = new Date(isoStr);
    if (isNaN(dt.getTime())) return '-';
    return dt.toLocaleString('it-IT', {
        timeZone: 'Europe/Rome',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function costruisciMessaggioAllertaQualitaAutista(record, sogliaAttiva) {
    const isBloccoDef = record.bloccato_definitivo === true;
    const isSospTemp = record.sospeso_fino_a && new Date(record.sospeso_fino_a) > new Date();

    if (isBloccoDef) {
        return 'Sospeso definitivamente: non più abilitato alle assegnazioni.';
    }

    if (isSospTemp) {
        const fineStr = formattaDataOraRomaValutazione(record.sospeso_fino_a);
        return `Sospeso dalle assegnazioni fino al ${fineStr}.`;
    }

    if (sogliaAttiva && record.avviso_qualita === true) {
        return "Avviso qualità: media sotto 4,5. Sotto 4,0 l'account autista verrà sospeso.";
    }

    return null;
}

function costruisciRigaValutazioneHTML(etichetta, mediaVoti, testoAllerta) {
    const haMedia = mediaVoti !== null && mediaVoti !== undefined;
    const mediaStr = haMedia
        ? `${Number(mediaVoti).toFixed(2).replace('.', ',')} / 6`
        : 'N/D';

    const classeBarra = testoAllerta ? 'bacheca-data-scadenza' : 'bacheca-data-evidenziata';
    const classeVoto = testoAllerta
        ? 'cal-badge-stato error-message mostra'
        : (haMedia ? 'cal-badge-stato cal-stato-assegnato' : 'cal-badge-stato cal-stato-da-assegnare');

    return `
        <div class="card-bacheca-minimal">
            <div class="bacheca-header-touch no-click">
                <div class="bacheca-info-sintesi">
                    <div class="bacheca-riga-intestazione">
                        <div class="bacheca-dati-servizio">
                            <span class="${classeBarra}">${etichetta}</span>
                        </div>
                        <div class="bacheca-prezzo-sintesi">
                            <span class="${classeVoto}">${mediaStr}</span>
                        </div>
                    </div>
                    ${testoAllerta ? `<div class="error-message mostra">${testoAllerta}</div>` : ''}
                </div>
            </div>
        </div>
    `;
}

function renderizzaPaginaValutazioni(contenitore, dipendente) {
    if (!contenitore || !dipendente) return;

    const corseC = dipendente.totale_corse_valutate || 0;
    const sogliaAttivaC = corseC >= 5;
    const testoAllertaC = costruisciMessaggioAllertaQualitaAutista(dipendente, sogliaAttivaC);
    const nomeCompleto = `${dipendente.cognome || ''} ${dipendente.nome || ''}`.trim().toUpperCase() || 'MEDIA AUTISTA';

    contenitore.innerHTML = costruisciRigaValutazioneHTML(nomeCompleto, dipendente.media_voti, testoAllertaC);
}

async function caricaPaginaValutazioni(silenzioso = false) {
    const contenitore = document.getElementById('contenitore_valutazioni');
    if (!contenitore) return;

    const cacheVal = leggiCacheAutista('valutazioni');
    if (!silenzioso && cacheVal && cacheVal.dipendente) {
        renderizzaPaginaValutazioni(contenitore, cacheVal.dipendente);
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");
        const userData = await userRes.json();

        const dipRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userData.id}&select=id_dipendente,codice_dipendente,nome,cognome,media_voti,totale_corse_valutate,avviso_qualita,episodi_sospensione,sospeso_fino_a,bloccato_definitivo`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });

        if (!dipRes.ok) throw new Error("Errore lettura dati valutazioni");

        const dipData = await dipRes.json();
        const dipendente = dipData && dipData.length > 0 ? dipData[0] : null;

        if (!dipendente) throw new Error("Autista non trovato");

        salvaCacheAutista('valutazioni', { dipendente: dipendente });
        renderizzaPaginaValutazioni(contenitore, dipendente);
        aggiornaBadgeValutazioniMenu(isAllertaQualitaAttivaAutista(dipendente));
    } catch (e) {
        if (!cacheVal) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le valutazioni. Riprova.</div>';
        }
    }
}