(function() {
    const chiaviIsolate = ['driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page', 'driverbutler_ricordami', 'driverbutler_lang', 'driverbutler_device_id'];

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
        recuperaStatoAbbonamentoAutista(true);
    }

    if (document.getElementById('contenitore_valutazioni')) {
        caricaPaginaValutazioni();
    }

    if (document.getElementById('card_miei_servizi')) {
        inizializzaMieiServizi();
    }

    if (document.getElementById('card_turni_drv') && typeof inizializzaTurniAutista === 'function') {
        inizializzaTurniAutista();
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
            if (outcome === 'accepted') btnApp.classList.add('hidden');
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
    const blacklistPagineAutosave = ['pwreset_drv.html', 'index.html', 'pwcambio_drv.html', 'imieiservizi_drv.html', 'turni_drv.html'];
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
    document.querySelectorAll('input:not([type="password"]):not([type="hidden"]):not([type="file"]):not([data-no-dirty]):not(#swipe_logout_range):not(#input_data_calendario):not(#input_ms_data_calendario), textarea:not([data-no-dirty]), select:not([data-no-dirty])').forEach(campo => {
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
    const blacklistPagineAutosave = ['pwreset_drv.html', 'index.html', 'pwcambio_drv.html', 'imieiservizi_drv.html', 'turni_drv.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'drv_';

    if (!blacklistPagineAutosave.includes(paginaAutosave)) {
        if (typeof applicaBozze === 'function') applicaBozze();

        document.body.addEventListener('input', function(e) {
            const campo = e.target;
            if (campo.tagName && ['INPUT', 'TEXTAREA', 'SELECT'].includes(campo.tagName) && campo.id) {
                if (campo.type !== 'password' && campo.type !== 'hidden' && campo.type !== 'file' && !campo.hasAttribute('data-no-dirty') && campo.id !== 'swipe_logout_range' && campo.id !== 'input_data_calendario' && campo.id !== 'input_ms_data_calendario') {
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
            } else if (document.getElementById('card_turni_drv') && typeof caricaDatiTurniAutista === 'function') {
                caricaDatiTurniAutista(true);
            } else if (document.getElementById('dash_nome_autista')) {
                caricaDatiDashboardAutista();
            }

            if (document.getElementById('contenitore_valutazioni')) {
                caricaPaginaValutazioni(true);
            } else if (typeof verificaBadgeValutazioni === 'function') {
                verificaBadgeValutazioni();
            }

            recuperaStatoAbbonamentoAutista(true);
        }, 400);
    };

    clientSupa.channel('autista-globale')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'prenotazioni' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'dipendenti' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'partner' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'valutazioni_servizi' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pianificazioni_turni' }, aggiornaVistaAttivaAutista)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'eccezioni_turni' }, aggiornaVistaAttivaAutista)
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
            registration.getNotifications().then(notifiche => {
                notifiche.forEach(notifica => {
                    if (notifica.tag && (notifica.tag === 'db-drv-ass' || notifica.tag.startsWith('db-drv-prm') || notifica.tag.startsWith('db-drv-pos') || notifica.tag === 'driverbutler-assegnazione-drv' || notifica.tag.startsWith('driverbutler-promemoria-drv'))) {
                        notifica.close();
                    }
                });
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
            } else if (document.getElementById('card_turni_drv') && typeof caricaDatiTurniAutista === 'function') {
                caricaDatiTurniAutista(true);
            } else if (document.getElementById('contenitore_valutazioni')) {
                caricaPaginaValutazioni(true);
            } else {
                if (typeof verificaBadgeValutazioni === 'function') verificaBadgeValutazioni();
            }
            recuperaStatoAbbonamentoAutista(true);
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
                <a id="link_menu_turni" class="menu-item">Turni e Riposi</a>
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
        'link_menu_turni': 'turni_drv.html',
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

        if (document.getElementById('formLogin') && event.persisted) {
            if (localStorage.getItem('driverbutler_auth_token')) {
                const ultimaPagina = localStorage.getItem('driverbutler_last_page') || 'dashboard_drv.html';
                window.location.replace(ultimaPagina);
            } else {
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

function formattaOraPosizioneItalia(tsIso) {
    if (!tsIso) return '';
    const dt = new Date(tsIso);
    if (isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('it-IT', {
        timeZone: 'Europe/Rome',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function apriNavigatoreCoordinate(lat, lng) {
    if (lat === null || lat === undefined || lng === null || lng === undefined) return;
    const coords = `${Number(lat)},${Number(lng)}`;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile) {
        window.location.href = `geo:0,0?q=${coords}`;
    } else {
        window.open(`https://www.google.com/maps/search/?api=1&query=${coords}`, '_blank');
    }
}

async function verificaStatoPermessoGpsAutista() {
    if (!('geolocation' in navigator)) return 'unsupported';
    if (navigator.permissions && navigator.permissions.query) {
        try {
            const res = await navigator.permissions.query({ name: 'geolocation' });
            return res.state;
        } catch (e) {
            return 'prompt';
        }
    }
    return 'prompt';
}

function mostraModaleGpsBloccataAutista() {
    let overlay = document.getElementById('modale_tecnica_gps_drv');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_tecnica_gps_drv';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Posizione Bloccata</h3>
                <p class="modale-testo">Per inviare la tua posizione esatta al momento del pickup, DriverButler ha bisogno di accedere al GPS del dispositivo. Attualmente la posizione risulta bloccata dal sistema.<br><br>Per riattivarla, vai nelle impostazioni, cerca l'app DriverButler e consenti l'accesso alla posizione. Inoltre, assicurati di consentirla anche sui tuoi browser.</p>
                <div class="modale-bottoni-container btn-singolo-container">
                    <button type="button" id="btn_gps_bloccata_drv_ok" class="btn-modale-bianco">HO CAPITO</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        document.getElementById('btn_gps_bloccata_drv_ok').addEventListener('click', function() {
            overlay.classList.add('hidden');
        });
    }

    overlay.classList.remove('hidden');
}

function mostraModaleSoftPromptGpsAutista(onAttiva, onRifiuta) {
    let overlay = document.getElementById('modale_soft_prompt_gps_drv');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_soft_prompt_gps_drv';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Posizione Dispositivo</h3>
                <p class="modale-testo">Attiva l'accesso alla posizione per facilitare la ricerca degli indirizzi e inviare il punto esatto al momento del pickup. Clicca su 'Consenti' alla prossima schermata.</p>
                <div class="modale-bottoni-container">
                    <button type="button" id="btn_gps_drv_no" class="btn-modale-bianco">NON ORA</button>
                    <button type="button" id="btn_gps_drv_si" class="btn-modale-bianco">ATTIVA</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    overlay.classList.remove('hidden');

    document.getElementById('btn_gps_drv_no').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onRifiuta === 'function') onRifiuta();
    };

    document.getElementById('btn_gps_drv_si').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onAttiva === 'function') {
            onAttiva();
        } else if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(function() {}, function(err) {
                if (err && err.code === 1) {
                    mostraModaleGpsBloccataAutista();
                }
            }, {
                enableHighAccuracy: false,
                timeout: 5000,
                maximumAge: 300000
            });
        }
    };
}

function leggiCoordinateGpsSingoleAutista() {
    return new Promise(resolve => {
        if (!('geolocation' in navigator)) {
            resolve({ stato: 'bloccato' });
            return;
        }

        const leggi = (altaPrecisione, timeoutMs, maxAgeMs) => {
            return new Promise((resOk, resErr) => {
                navigator.geolocation.getCurrentPosition(
                    pos => resOk({
                        stato: 'ok',
                        lat: Number(pos.coords.latitude.toFixed(6)),
                        lng: Number(pos.coords.longitude.toFixed(6))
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

        leggi(true, 6000, 15000)
            .then(dati => resolve(dati))
            .catch(err => {
                if (err && err.code === 1) {
                    mostraModaleGpsBloccataAutista();
                    resolve({ stato: 'bloccato' });
                    return;
                }
                leggi(false, 6000, 60000)
                    .then(datiRete => resolve(datiRete))
                    .catch(errRete => {
                        if (errRete && errRete.code === 1) {
                            mostraModaleGpsBloccataAutista();
                            resolve({ stato: 'bloccato' });
                            return;
                        }
                        resolve({ stato: 'errore' });
                    });
            });
    });
}

async function rilevaPosizioneStaticaAutista() {
    const statoPermesso = await verificaStatoPermessoGpsAutista();

    if (statoPermesso === 'unsupported' || statoPermesso === 'denied') {
        mostraModaleGpsBloccataAutista();
        return { stato: 'bloccato' };
    }

    if (statoPermesso === 'prompt') {
        return new Promise(resolve => {
            mostraModaleSoftPromptGpsAutista(
                async () => {
                    const esito = await leggiCoordinateGpsSingoleAutista();
                    resolve(esito);
                },
                () => {
                    resolve({ stato: 'annullato' });
                }
            );
        });
    }

    return await leggiCoordinateGpsSingoleAutista();
}

window._statoAbbonamentoAutistaCache = null;
window._promessaAbbonamentoAutista = null;

async function recuperaStatoAbbonamentoAutista(forzaRefresh = false) {
    if (!localStorage.getItem('driverbutler_auth_token')) return null;

    if (!forzaRefresh && window._statoAbbonamentoAutistaCache) {
        return window._statoAbbonamentoAutistaCache;
    }

    if (!forzaRefresh && window._promessaAbbonamentoAutista) {
        return window._promessaAbbonamentoAutista;
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    window._promessaAbbonamentoAutista = (async () => {
        try {
            await rinnovaSessioneSilenziosa(false);
            const token = localStorage.getItem('driverbutler_auth_token');
            if (!token) return null;

            const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_stato_abbonamento", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });

            if (!res.ok) {
                const fallback = leggiCacheAutista('abbonamento');
                if (fallback) window._statoAbbonamentoAutistaCache = fallback;
                return fallback;
            }

            const dati = await res.json();
            if (dati) {
                window._statoAbbonamentoAutistaCache = dati;
                salvaCacheAutista('abbonamento', dati);
            }
            return dati;
        } catch (e) {
            const fallback = leggiCacheAutista('abbonamento');
            if (fallback) window._statoAbbonamentoAutistaCache = fallback;
            return fallback;
        } finally {
            window._promessaAbbonamentoAutista = null;
        }
    })();

    return window._promessaAbbonamentoAutista;
}

function costruisciHtmlBloccoProAutista(titolo, messaggio) {
    const titoloFinale = titolo || 'Turni e Riposi non disponibili';
    const testoFinale = messaggio || 'La sezione Turni e Riposi è temporaneamente sospesa perché il Piano Pro aziendale è scaduto. Contatta la tua azienda per informazioni.';

    return `
        <div class="schermata-feedback">
            <svg class="feedback-icona feedback-icona-errore" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <h2 class="feedback-titolo">${titoloFinale}</h2>
            <p class="feedback-testo">${testoFinale}</p>
        </div>
    `;
}