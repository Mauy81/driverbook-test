(function() {
    const chiaviIsolate = ['driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page', 'driverbutler_ricordami', 'driverbutler_lang', 'driverbutler_device_id'];
    
    document.addEventListener("DOMContentLoaded", function() {
        const percorsoCorrenteMenu = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
        
        const isPaginaPubblica = ['login_prt.html', 'registrazione_prt.html', 'pwreset_prt.html', 'assistenza_prt.html'].includes(percorsoCorrenteMenu) || percorsoCorrenteMenu === 'index.html' || percorsoCorrenteMenu === '';

        if (isPaginaPubblica) {
            const annoCorrente = new Date().getFullYear();
            const footerHtml = document.createElement('footer');
            footerHtml.className = 'footer';
            footerHtml.innerHTML = `&copy; 2026-${annoCorrente} DriverButler. Tutti i diritti riservati.`;
            document.body.appendChild(footerHtml);
        }
    });
    
    function getPrefissoApp() {
        return 'prt_';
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

let phoneInput;
let itiProfiloPartner;
let itiDipendente;
let latLngZonaOperativa = null;
let latLngProfiloZonaOperativa = null;

if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
}

document.addEventListener("DOMContentLoaded", function() {
    let linkFavicon = document.querySelector("link[rel~='icon']");
    if (!linkFavicon) {
        linkFavicon = document.createElement('link');
        linkFavicon.rel = 'icon';
        linkFavicon.type = 'image/png';
        linkFavicon.href = '../logo/icona-pwa-prt.png';
        document.head.appendChild(linkFavicon);
    }

    if (sessionStorage.getItem('prt_avviso_email_modificata') === 'true') {
        sessionStorage.removeItem('prt_avviso_email_modificata');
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

    if (paginaCorrenteSicurezza === 'index.html') {
        localStorage.setItem('driverbutler_ruolo', 'partner');
    }

    const blacklistPubblicaAccesso = [
        'index.html',
        'login_prt.html',
        'registrazione_prt.html',
        'pwreset_prt.html',
        'assistenza_prt.html'
    ];

    if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza)) {
        localStorage.setItem('driverbutler_last_page', window.location.href);
    }

    if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza) && !localStorage.getItem('driverbutler_auth_token')) {
        window.location.href = 'login_prt.html';
        return;
    } else if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza)) {
        rinnovaSessioneSilenziosa(); 
        setInterval(rinnovaSessioneSilenziosa, 50 * 60 * 1000); 
        
        if ('caches' in window) {
            caches.open('driverbutler-partner-session').then(cache => {
                const usaLocalStorage = localStorage.getItem('driverbutler_ricordami') === 'true';
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }
    }
    
    if (paginaCorrenteSicurezza === 'index.html' && localStorage.getItem('driverbutler_auth_token')) {
        const ultimaPagina = localStorage.getItem('driverbutler_last_page') || 'dashboard_prt.html';
        window.location.replace(ultimaPagina);
        return;
    }

    inizializzaMenuPartner();

    const phoneInputField = document.querySelector("#telefono");
    if (phoneInputField && window.intlTelInput) {
        phoneInput = window.intlTelInput(phoneInputField, {
            initialCountry: "it",
            preferredCountries: ["it"],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputTelProfilo = document.getElementById('profilo_telefono');
    if (inputTelProfilo && window.intlTelInput) {
        itiProfiloPartner = window.intlTelInput(inputTelProfilo, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputTelDipendente = document.getElementById('dip_telefono');
    if (inputTelDipendente && window.intlTelInput) {
        itiDipendente = window.intlTelInput(inputTelDipendente, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputZonaOperativa = document.getElementById('zonaOperativa');
    const inputProfiloZonaOperativa = document.getElementById('profilo_zonaOperativa');
    
    if (typeof google !== 'undefined' && google.maps && google.maps.places) {
        const confiniArea = new google.maps.LatLngBounds(
            new google.maps.LatLng(36.0, -2.0),
            new google.maps.LatLng(52.0, 18.0)
        );
        
        let acZona, acProfZona;

        if (inputZonaOperativa) {
            acZona = new google.maps.places.Autocomplete(inputZonaOperativa, { bounds: confiniArea, strictBounds: true });
            acZona.addListener('place_changed', function() {
                const place = acZona.getPlace();
                if (place && place.geometry) {
                    latLngZonaOperativa = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                }
            });
        }
        if (inputProfiloZonaOperativa) {
            acProfZona = new google.maps.places.Autocomplete(inputProfiloZonaOperativa, { bounds: confiniArea, strictBounds: true });
            acProfZona.addListener('place_changed', function() {
                const place = acProfZona.getPlace();
                if (place && place.geometry) {
                    latLngProfiloZonaOperativa = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                }
            });
        }

        inizializzaSoftPromptGpsPartner([inputZonaOperativa, inputProfiloZonaOperativa]);
    }

    if (document.getElementById('dash_nome_partner') || document.getElementById('profilo_nome') || document.getElementById('btn_modifica_password') || document.getElementById('form_assistenza_interna')) {
        caricaDatiDashboardPartner();
    }
    if (localStorage.getItem('driverbutler_auth_token')) {
        verificaBadgeBacheca();
        verificaBadgeValutazioni();
    }

    if (document.getElementById('contenitore_valutazioni')) {
        caricaPaginaValutazioni();
    }

    if (document.getElementById('contenitore_bacheca')) {
        caricaBachecaRichieste();
    }

    if (document.getElementById('bottom_bar_calendario')) {
        inizializzaCalendario();
    }

    if (document.getElementById('card_planning')) {
        inizializzaPlanning();
    }

    if (document.getElementById('card_turni')) {
        inizializzaTurni();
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

    const btnLogout = document.getElementById('btn_logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', function() {
            if (typeof esciAccount === 'function') {
                esciAccount();
            }
        });
    }

    const formAssistenzaInterna = document.getElementById('form_assistenza_interna');
    if (formAssistenzaInterna) {
        formAssistenzaInterna.addEventListener('submit', function(event) {
            if (typeof inviaAssistenzaInterna === 'function') {
                inviaAssistenzaInterna(event);
            }
        });
    }

    const formAssistenzaPubblica = document.getElementById('form_assistenza');
    if (formAssistenzaPubblica) {
        formAssistenzaPubblica.addEventListener('submit', function(event) {
            if (typeof inviaAssistenza === 'function') {
                inviaAssistenza(event);
            }
        });
    }

    const puliziaErroriModuli = [
        { selector: '#formLogin', msgId: 'messaggio_errore_server_login' },
        { selector: '#form_sicurezza_password_email', msgId: 'msg_errore_password_email' },
        { selector: '#formModificaProfilo', msgId: 'msg_stato_profilo' },
        { selector: '#formRecuperoPassword', msgId: 'msg_recupero' },
        { selector: '#formRegistrazione', msgId: 'messaggio_errore_server' },
        { selector: '#form_assistenza', msgId: 'msg_stato_assistenza' },
        { selector: '#form_assistenza_interna', msgId: 'msg_stato_assistenza_interna' },
        { selector: '#formGestioneDipendente', msgId: 'msg_stato_dipendente' }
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
        
        let ruoloAssegnato = null;

        const checkPartner = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userId}&select=id_partner`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + datiSessione.access_token }
        });
        const datiPartner = await checkPartner.json();

        if (datiPartner && datiPartner.length > 0) {
            ruoloAssegnato = 'partner';
        } else {
            const checkDipendente = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_stato_dipendente", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + datiSessione.access_token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });
            const datiDipendente = await checkDipendente.json();

            if (!datiDipendente || datiDipendente.length === 0) {
                throw new Error("Account non autorizzato per questa App.");
            }

            if (datiDipendente[0].ruolo === 'AUTISTA') {
                throw new Error("Accesso non consentito. Sei registrato come Autista, scarica e utilizza l'App Autisti dedicata.");
            }

            if (datiDipendente[0].stato_attivo !== true) {
                throw new Error("Account sospeso.");
            }

            ruoloAssegnato = 'operativo';
        }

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
            caches.open('driverbutler-partner-session').then(cache => {
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }

        storage.setItem('driverbutler_auth_token', datiSessione.access_token);
        storage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);
        localStorage.setItem('driverbutler_last_user', userId);
        
        nascondiMessaggioBottone('messaggio_errore_server_login');
        storage.setItem('driverbutler_ruolo', ruoloAssegnato);
        window.location.href = 'dashboard_prt.html';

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
        let ruoloAssegnato = null;

        const checkPartner = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userId}&select=id_partner`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + datiSessione.access_token }
        });
        const datiPartner = await checkPartner.json();

        if (datiPartner && datiPartner.length > 0) {
            ruoloAssegnato = 'partner';
        } else {
            const checkDipendente = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_stato_dipendente", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + datiSessione.access_token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });
            const datiDipendente = await checkDipendente.json();

            if (!datiDipendente || datiDipendente.length === 0) {
                throw new Error("Account non autorizzato per questa App.");
            }
            if (datiDipendente[0].ruolo === 'AUTISTA') {
                throw new Error("Accesso non consentito. Sei registrato come Autista, scarica e utilizza l'App Autisti dedicata.");
            }
            if (datiDipendente[0].stato_attivo !== true) {
                throw new Error("Account sospeso.");
            }
            ruoloAssegnato = 'operativo';
        }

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
            caches.open('driverbutler-partner-session').then(cache => {
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }

        storage.setItem('driverbutler_auth_token', datiSessione.access_token);
        storage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);
        localStorage.setItem('driverbutler_last_user', userId);
        
        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_otp_login');
        storage.setItem('driverbutler_ruolo', ruoloAssegnato);
        window.location.href = 'dashboard_prt.html';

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

async function inviaRegistrazione(event) {
    event.preventDefault();

    nascondiMessaggioBottone('messaggio_errore_server');

    if (!validaComplessitaPassword() || !verificaCoincidenzaPassword()) {
        return;
    }

    const btnSubmit = document.getElementById('btn_invia_registrazione') || event.target.querySelector('button[type="submit"]');
    if (btnSubmit) {
        btnSubmit.disabled = true;
    }
    mostraMessaggioBottone('messaggio_errore_server', "Elaborazione...", 'neutro');

    const urlAuth = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/signup";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const email = document.getElementById('email').value.trim();

    try {
        const checkEmail = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/check_email_esistente", {
            method: "POST",
            headers: { 
                "apikey": chiaveAnon, 
                "Authorization": "Bearer " + chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email_check: email })
        });
        
        const emailEsiste = await checkEmail.json();
        if (emailEsiste === true) throw new Error("EMAIL_ESISTENTE");

        const password = document.getElementById('password').value;

        let prefissoTel = phoneInput ? "+" + phoneInput.getSelectedCountryData().dialCode : "+39";
        let numeroDigitato = document.getElementById('telefono').value.trim();
        let telefonoFinale = (numeroDigitato.startsWith('+') ? numeroDigitato : (prefissoTel + numeroDigitato)).replace(/\s+/g, '');

        const nomeReg = document.getElementById('nome').value.trim();
        const cognomeReg = document.getElementById('cognome').value.trim();

        const corpoDati = {
            display_name: `${nomeReg} ${cognomeReg}`.trim(),
            nome: nomeReg,
            cognome: cognomeReg,
            tel_partner: telefonoFinale,
            ragione_sociale: document.getElementById('ragioneSociale').value,
            piva: document.getElementById('piva').value,
            codice_sdi: document.getElementById('codice_sdi').value || null,
            pec: document.getElementById('pec').value || null,
            indirizzo_via: document.getElementById('indirizzo_via').value,
            indirizzo_cap: document.getElementById('indirizzo_cap').value,
            indirizzo_citta: document.getElementById('indirizzo_citta').value,
            indirizzo_provincia: document.getElementById('indirizzo_provincia').value,
            iban: document.getElementById('iban').value,
            intestatario_conto: document.getElementById('intestatario_conto').value,
            ruolo_conducenti: document.getElementById('ruoloConducenti').value,
            autocertificazione_kb: document.getElementById('autocertificazioneKb').checked,
            zona_operativa: document.getElementById('zonaOperativa').value,
            zona_operativa_lat: latLngZonaOperativa ? latLngZonaOperativa.lat : null,
            zona_operativa_lng: latLngZonaOperativa ? latLngZonaOperativa.lng : null,
            notifica_push: true,
            notifica_email: false,
            linguaggio: 'it'
        };

        const authResponse = await fetch(urlAuth, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ 
                email: email, 
                password: password,
                data: corpoDati
            })
        });

        if (!authResponse.ok) {
            const authError = await authResponse.json();
            throw new Error(authError.msg || authError.message || "Errore nella registrazione delle credenziali");
        }

        nascondiMessaggioBottone('messaggio_errore_server');
        if (btnSubmit) btnSubmit.disabled = false;
        document.getElementById('blocco_dati_registrazione').classList.add('hidden');
        document.getElementById('blocco_verifica_otp').classList.remove('hidden');
        
        setTimeout(() => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        }, 100);

    } catch (errore) {
        nascondiMessaggioBottone('messaggio_errore_server');
        if (btnSubmit) {
            btnSubmit.disabled = false;
        }

        let testoErrore = "Non è stato possibile completare la registrazione: " + errore.message;
        
        if (errore.message === "EMAIL_ESISTENTE" || errore.message.toLowerCase().includes("user already registered") || errore.message.toLowerCase().includes("already")) {
            testoErrore = "Questa email risulta già registrata a sistema. Usa un indirizzo diverso oppure vai alla pagina di accesso.";
        } else if (errore.message.toLowerCase().includes("sending confirmation email") || errore.message.toLowerCase().includes("rate limit")) {
            testoErrore = "Errore del server durante l'invio dell'email di conferma. Riprova più tardi.";
        }
        
        const overlay = document.getElementById('modale_errore_registrazione');
        if (overlay) {
            document.getElementById('testo_errore_registrazione').innerHTML = testoErrore;
            overlay.classList.remove('hidden');
            
            document.getElementById('btn_chiudi_errore_reg').onclick = function() {
                overlay.classList.add('hidden');
            };
        } else {
            mostraMessaggioBottone('messaggio_errore_server', testoErrore, 'errore');
        }
    }
}

async function verificaOtpRegistrazione() {
    const email = document.getElementById('email').value.trim();
    const token = document.getElementById('otp_code').value.trim();
    const btnVerifica = document.getElementById('btn_verifica_otp');

    nascondiMessaggioBottone('messaggio_errore_otp');

    if (token.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp', "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    btnVerifica.disabled = true;
    mostraMessaggioBottone('messaggio_errore_otp', "Verifica in corso...", 'neutro');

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
        
        localStorage.setItem('driverbutler_auth_token', datiSessione.access_token);
        localStorage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);
        localStorage.setItem('driverbutler_ruolo', 'partner');
        
        const userId = datiSessione.user.id;
        localStorage.setItem('driverbutler_last_user', userId);

        if (typeof svuotaBozze === 'function') svuotaBozze();
        
        nascondiMessaggioBottone('messaggio_errore_otp');
        window.location.href = 'dashboard_prt.html';

    } catch (errore) {
        btnVerifica.disabled = false;
        btnVerifica.blur();
        mostraMessaggioBottone('messaggio_errore_otp', "Codice errato o scaduto.", 'errore');
    }
}

async function inviaNuovoOtpRegistrazione(event) {
    event.preventDefault();
    const email = document.getElementById('email').value.trim();
    const link = document.getElementById('link_invia_nuovo_otp');

    const testoOriginale = link.textContent;
    link.textContent = "Invio in corso...";
    link.classList.add('no-click');

    nascondiMessaggioBottone('messaggio_errore_otp');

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

        mostraMessaggioBottone('messaggio_errore_otp', "Nuovo codice inviato!", 'neutro');
        setTimeout(() => {
            nascondiMessaggioBottone('messaggio_errore_otp');
        }, 5000);

        link.textContent = testoOriginale;
        link.classList.remove('no-click');

    } catch (errore) {
        link.textContent = testoOriginale;
        link.classList.remove('no-click');
        mostraMessaggioBottone('messaggio_errore_otp', "Errore di connessione. Riprova.", 'errore');
    }
}

function aggiornaCampiGuidaProfiloOperativo() {
    const selectRuolo = document.getElementById('profilo_dip_ruolo');
    const gruppoSpunta = document.getElementById('gruppo_spunta_guida_profilo');
    const chkGuida = document.getElementById('profilo_dip_abilitato_guida');
    const sezioneGuida = document.getElementById('sezione_dati_guida_profilo');
    const inputNumRuolo = document.getElementById('profilo_dip_numero_ruolo');
    const chkPatente = document.getElementById('profilo_dip_autocert_patente');

    if (!selectRuolo || !gruppoSpunta || !chkGuida || !sezioneGuida) return;

    const ruolo = selectRuolo.value;
    const isGuida = (ruolo === 'AUTISTA') || (ruolo === 'OPERATIVO' && chkGuida.checked);

    if (ruolo === 'OPERATIVO') {
        gruppoSpunta.classList.remove('hidden');
    } else {
        gruppoSpunta.classList.add('hidden');
        chkGuida.checked = false;
    }

    if (isGuida) {
        sezioneGuida.classList.remove('hidden');
        if (inputNumRuolo) inputNumRuolo.required = true;
        if (chkPatente) chkPatente.required = true;
    } else {
        sezioneGuida.classList.add('hidden');
        if (inputNumRuolo) {
            inputNumRuolo.required = false;
            inputNumRuolo.value = '';
        }
        if (chkPatente) {
            chkPatente.required = false;
            chkPatente.checked = false;
        }
    }
}

async function recuperaContestoUtentePartner(token, userId) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const partnerRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userId}`, {
        headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
    });
    const partnerData = await partnerRes.json();

    if (partnerData && partnerData.length > 0) {
        return {
            tipoUtente: 'partner',
            partner: partnerData[0],
            dipendente: null,
            idPartnerAzienda: partnerData[0].id_partner,
            codicePartnerAzienda: partnerData[0].codice_partner
        };
    }

    const dipRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userId}`, {
        headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
    });
    const dipData = await dipRes.json();

    if (dipData && dipData.length > 0) {
        const dip = dipData[0];
        if (dip.ruolo === 'AUTISTA') {
            return null;
        }

        if (dip.stato_attivo !== true) {
            if (dip.abilitato_guida !== true) {
                return null;
            }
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

        const partnerAziendaRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${dip.id_partner}`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const partnerAziendaData = await partnerAziendaRes.json();
        const partnerAzienda = (partnerAziendaData && partnerAziendaData.length > 0) ? partnerAziendaData[0] : null;

        return {
            tipoUtente: 'operativo',
            partner: partnerAzienda,
            dipendente: dip,
            idPartnerAzienda: dip.id_partner,
            codicePartnerAzienda: dip.codice_partner
        };
    }

    return null;
}

function leggiCachePartner(chiave) {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return null;
        const raw = localStorage.getItem(`prt_cache_${userId}_${chiave}`);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function salvaCachePartner(chiave, dati) {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        localStorage.setItem(`prt_cache_${userId}_${chiave}`, JSON.stringify(dati));
    } catch (e) {}
}

function svuotaCachePartner() {
    try {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith('prt_cache_')) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
}

function applicaDatiContestoUI(contesto, emailAuth) {
    if (!contesto) return;

    if (contesto.tipoUtente === 'partner') {
        const partner = contesto.partner;
        const nomeCompletoPrt = `${partner.nome || ''} ${partner.cognome || ''}`.trim();

        const lblCodPrinc = document.getElementById('lbl_codice_principale');
        if (lblCodPrinc) lblCodPrinc.textContent = 'Codice Partner:';

        if (document.getElementById('dash_nome_partner')) {
            document.getElementById('dash_nome_partner').textContent = nomeCompletoPrt;
        }
        if (document.getElementById('dash_codice_partner')) {
            document.getElementById('dash_codice_partner').textContent = partner.codice_partner;
        }
        const bloccoOpDash = document.getElementById('blocco_dati_operativo_dash');
        if (bloccoOpDash) bloccoOpDash.classList.add('hidden');

        if (document.getElementById('profilo_nome')) {
            const bloccoPrt = document.getElementById('blocco_campi_partner_profilo');
            const bloccoOp = document.getElementById('blocco_campi_operativo_profilo');
            const bloccoRuoloOp = document.getElementById('blocco_ruolo_operativo_profilo');
            const bloccoSoc = document.getElementById('blocco_dati_societari_partner');

            if (bloccoPrt) bloccoPrt.classList.remove('hidden');
            if (bloccoOp) bloccoOp.classList.add('hidden');
            if (bloccoRuoloOp) bloccoRuoloOp.classList.add('hidden');
            if (bloccoSoc) bloccoSoc.classList.remove('hidden');

            document.getElementById('profilo_nome').required = true;
            if (document.getElementById('profilo_cognome')) document.getElementById('profilo_cognome').required = true;
            ['profilo_dip_nome', 'profilo_dip_cognome', 'profilo_dip_numero_ruolo'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.required = false;
            });
            ['profilo_ragioneSociale', 'profilo_piva', 'profilo_codice_sdi', 'profilo_pec', 'profilo_indirizzo_via', 'profilo_indirizzo_cap', 'profilo_indirizzo_citta', 'profilo_indirizzo_provincia', 'profilo_iban', 'profilo_intestatario_conto', 'profilo_ruoloConducenti', 'profilo_zonaOperativa'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.required = true;
            });
            const chkKb = document.getElementById('profilo_autocertificazioneKb');
            if (chkKb) chkKb.required = true;

            document.getElementById('profilo_nome').value = partner.nome || '';
            if (document.getElementById('profilo_cognome')) document.getElementById('profilo_cognome').value = partner.cognome || '';
            document.getElementById('profilo_email').value = partner.email || emailAuth || '';
            if (itiProfiloPartner && partner.tel_partner) {
                itiProfiloPartner.setNumber(partner.tel_partner);
            }
            
            if (document.getElementById('profilo_ragioneSociale')) document.getElementById('profilo_ragioneSociale').value = partner.ragione_sociale || '';
            if (document.getElementById('profilo_piva')) document.getElementById('profilo_piva').value = partner.piva || '';
            if (document.getElementById('profilo_codice_sdi')) document.getElementById('profilo_codice_sdi').value = partner.codice_sdi || '';
            if (document.getElementById('profilo_pec')) document.getElementById('profilo_pec').value = partner.pec || '';
            if (document.getElementById('profilo_indirizzo_via')) document.getElementById('profilo_indirizzo_via').value = partner.indirizzo_via || '';
            if (document.getElementById('profilo_indirizzo_cap')) document.getElementById('profilo_indirizzo_cap').value = partner.indirizzo_cap || '';
            if (document.getElementById('profilo_indirizzo_citta')) document.getElementById('profilo_indirizzo_citta').value = partner.indirizzo_citta || '';
            if (document.getElementById('profilo_indirizzo_provincia')) document.getElementById('profilo_indirizzo_provincia').value = partner.indirizzo_provincia || '';
            
            if (document.getElementById('profilo_iban')) document.getElementById('profilo_iban').value = partner.iban || '';
            if (document.getElementById('profilo_intestatario_conto')) document.getElementById('profilo_intestatario_conto').value = partner.intestatario_conto || '';
            if (document.getElementById('profilo_ruoloConducenti')) document.getElementById('profilo_ruoloConducenti').value = partner.ruolo_conducenti || '';
            if (document.getElementById('profilo_autocertificazioneKb')) document.getElementById('profilo_autocertificazioneKb').checked = partner.autocertificazione_kb;
            if (document.getElementById('profilo_abilitato_guida')) document.getElementById('profilo_abilitato_guida').checked = partner.abilitato_guida !== false;
            if (document.getElementById('profilo_zonaOperativa')) document.getElementById('profilo_zonaOperativa').value = partner.zona_operativa || '';

            if (document.getElementById('profilo_notificaPush')) document.getElementById('profilo_notificaPush').checked = partner.notifica_push;
        }
    } else {
        const dip = contesto.dipendente;
        const partnerAzienda = contesto.partner;
        const nomeCompletoOp = `${dip.nome || ''} ${dip.cognome || ''}`.trim();

        const lblCodPrinc = document.getElementById('lbl_codice_principale');
        if (lblCodPrinc) lblCodPrinc.textContent = 'Codice Dipendente:';

        if (document.getElementById('dash_nome_partner')) {
            document.getElementById('dash_nome_partner').textContent = nomeCompletoOp || dip.email;
        }
        if (document.getElementById('dash_codice_partner')) {
            document.getElementById('dash_codice_partner').textContent = dip.codice_dipendente || '-';
        }
        const bloccoOpDash = document.getElementById('blocco_dati_operativo_dash');
        if (bloccoOpDash) {
            bloccoOpDash.classList.remove('hidden');
            const elAzienda = document.getElementById('dash_azienda_operativo');
            const elCodDip = document.getElementById('dash_codice_dipendente');
            const nomeTitAzienda = partnerAzienda ? `${partnerAzienda.nome || ''} ${partnerAzienda.cognome || ''}`.trim() : '';
            if (elAzienda) elAzienda.textContent = (partnerAzienda && (partnerAzienda.ragione_sociale || nomeTitAzienda)) ? (partnerAzienda.ragione_sociale || nomeTitAzienda) : '-';
            if (elCodDip) elCodDip.textContent = contesto.codicePartnerAzienda || '-';
        }

        if (document.getElementById('profilo_dip_nome') || document.getElementById('profilo_email')) {
            const bloccoPrt = document.getElementById('blocco_campi_partner_profilo');
            const bloccoOp = document.getElementById('blocco_campi_operativo_profilo');
            const bloccoRuoloOp = document.getElementById('blocco_ruolo_operativo_profilo');
            const bloccoSoc = document.getElementById('blocco_dati_societari_partner');

            if (bloccoPrt) bloccoPrt.classList.add('hidden');
            if (bloccoOp) bloccoOp.classList.remove('hidden');
            if (bloccoRuoloOp) bloccoRuoloOp.classList.remove('hidden');
            if (bloccoSoc) bloccoSoc.classList.add('hidden');

            const inputNomePrt = document.getElementById('profilo_nome');
            if (inputNomePrt) inputNomePrt.required = false;
            const inputCognomePrt = document.getElementById('profilo_cognome');
            if (inputCognomePrt) inputCognomePrt.required = false;

            ['profilo_ragioneSociale', 'profilo_piva', 'profilo_codice_sdi', 'profilo_pec', 'profilo_indirizzo_via', 'profilo_indirizzo_cap', 'profilo_indirizzo_citta', 'profilo_indirizzo_provincia', 'profilo_iban', 'profilo_intestatario_conto', 'profilo_ruoloConducenti', 'profilo_zonaOperativa'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.required = false;
            });
            const chkKb = document.getElementById('profilo_autocertificazioneKb');
            if (chkKb) chkKb.required = false;

            if (document.getElementById('profilo_dip_nome')) {
                document.getElementById('profilo_dip_nome').value = dip.nome || '';
                document.getElementById('profilo_dip_nome').required = true;
            }
            if (document.getElementById('profilo_dip_cognome')) {
                document.getElementById('profilo_dip_cognome').value = dip.cognome || '';
                document.getElementById('profilo_dip_cognome').required = true;
            }
            if (document.getElementById('profilo_email')) {
                document.getElementById('profilo_email').value = dip.email || emailAuth || '';
            }
            if (itiProfiloPartner && dip.telefono) {
                itiProfiloPartner.setNumber(dip.telefono);
            }
            if (document.getElementById('profilo_dip_ruolo')) {
                document.getElementById('profilo_dip_ruolo').value = dip.ruolo || 'OPERATIVO';
            }
            if (document.getElementById('profilo_dip_abilitato_guida')) {
                document.getElementById('profilo_dip_abilitato_guida').checked = !!dip.abilitato_guida;
            }
            if (document.getElementById('profilo_dip_numero_ruolo')) {
                document.getElementById('profilo_dip_numero_ruolo').value = dip.numero_ruolo_provincia || '';
            }
            if (document.getElementById('profilo_dip_autocert_patente')) {
                document.getElementById('profilo_dip_autocert_patente').checked = !!dip.autocert_patente;
            }
            if (document.getElementById('profilo_notificaPush')) {
                document.getElementById('profilo_notificaPush').checked = !!dip.notifica_push;
            }

            const selRuolo = document.getElementById('profilo_dip_ruolo');
            const chkGuida = document.getElementById('profilo_dip_abilitato_guida');
            if (selRuolo && !selRuolo.dataset.listenerAttached) {
                selRuolo.addEventListener('change', aggiornaCampiGuidaProfiloOperativo);
                selRuolo.dataset.listenerAttached = 'true';
            }
            if (chkGuida && !chkGuida.dataset.listenerAttached) {
                chkGuida.addEventListener('change', aggiornaCampiGuidaProfiloOperativo);
                chkGuida.dataset.listenerAttached = 'true';
            }

            aggiornaCampiGuidaProfiloOperativo();
        }
    }

    if (typeof applicaBozze === 'function') applicaBozze();
}

async function caricaDatiDashboardPartner() {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const cacheProfilo = leggiCachePartner('profilo');
    if (cacheProfilo && cacheProfilo.contesto) {
        applicaDatiContestoUI(cacheProfilo.contesto, cacheProfilo.emailAuth);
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
        const contesto = await recuperaContestoUtentePartner(token, userData.id);

        if (!contesto) {
            esciAccount();
            return;
        }

        const nuovoPayload = { contesto: contesto, emailAuth: userData.email };
        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cacheProfilo)) {
            salvaCachePartner('profilo', nuovoPayload);
            if (!moduloSporco) {
                applicaDatiContestoUI(contesto, userData.email);
            }
        }
        aggiornaVisibilitaBottoneNotificheSidebarPartner();

    } catch (error) {
        localStorage.removeItem('driverbutler_auth_token');
        window.location.href = 'login_prt.html';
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
        const contesto = await recuperaContestoUtentePartner(token, userId);

        if (!contesto) {
            throw new Error("Contesto utente non valido");
        }

        let prefissoTel = "+" + itiProfiloPartner.getSelectedCountryData().dialCode;
        let numeroDigitato = document.getElementById('profilo_telefono').value.trim();
        let telefonoFinale = (numeroDigitato.startsWith('+') ? numeroDigitato : (prefissoTel + numeroDigitato)).replace(/\s+/g, '');
        const nuovaEmail = document.getElementById('profilo_email').value.trim();
        const pushAttivo = document.getElementById('profilo_notificaPush').checked;

        if (contesto.tipoUtente === 'partner') {
            const nomeProf = document.getElementById('profilo_nome').value.trim();
            const cognomeProf = document.getElementById('profilo_cognome').value.trim();
            const nomeCompletoProf = `${nomeProf} ${cognomeProf}`.trim();
            const urlPatch = `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userId}`;
            const corpoDati = {
                nome: nomeProf,
                cognome: cognomeProf,
                tel_partner: telefonoFinale,
                ragione_sociale: document.getElementById('profilo_ragioneSociale').value,
                piva: document.getElementById('profilo_piva').value,
                codice_sdi: document.getElementById('profilo_codice_sdi').value || null,
                pec: document.getElementById('profilo_pec').value || null,
                indirizzo_via: document.getElementById('profilo_indirizzo_via').value,
                indirizzo_cap: document.getElementById('profilo_indirizzo_cap').value,
                indirizzo_citta: document.getElementById('profilo_indirizzo_citta').value,
                indirizzo_provincia: document.getElementById('profilo_indirizzo_provincia').value,
                iban: document.getElementById('profilo_iban').value,
                intestatario_conto: document.getElementById('profilo_intestatario_conto').value,
                ruolo_conducenti: document.getElementById('profilo_ruoloConducenti').value,
                autocertificazione_kb: document.getElementById('profilo_autocertificazioneKb').checked,
                abilitato_guida: document.getElementById('profilo_abilitato_guida') ? document.getElementById('profilo_abilitato_guida').checked : true,
                zona_operativa: document.getElementById('profilo_zonaOperativa').value,
                notifica_push: pushAttivo,
                notifica_email: false
            };
            if (latLngProfiloZonaOperativa) {
                corpoDati.zona_operativa_lat = latLngProfiloZonaOperativa.lat;
                corpoDati.zona_operativa_lng = latLngProfiloZonaOperativa.lng;
            }

            const dbRes = await fetch(urlPatch, {
                method: "PATCH",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                },
                body: JSON.stringify(corpoDati)
            });

            if (!dbRes.ok) {
                throw new Error("Errore database");
            }

            await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                method: "PUT",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ data: { display_name: nomeCompletoProf, name: nomeCompletoProf } })
            });
        } else {
            const nomeDip = document.getElementById('profilo_dip_nome').value.trim();
            const cognomeDip = document.getElementById('profilo_dip_cognome').value.trim();
            const ruoloScelto = document.getElementById('profilo_dip_ruolo').value;
            const chkGuida = document.getElementById('profilo_dip_abilitato_guida');
            const abilitatoGuida = ruoloScelto === 'AUTISTA' ? true : (chkGuida ? chkGuida.checked : false);
            const numRuoloEl = document.getElementById('profilo_dip_numero_ruolo');
            const patenteEl = document.getElementById('profilo_dip_autocert_patente');

            const corpoDip = {
                nome: nomeDip,
                cognome: cognomeDip,
                telefono: telefonoFinale,
                ruolo: ruoloScelto,
                abilitato_guida: abilitatoGuida,
                numero_ruolo_provincia: abilitatoGuida && numRuoloEl ? (numRuoloEl.value.trim() || null) : null,
                autocert_patente: abilitatoGuida && patenteEl ? patenteEl.checked : false,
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

            await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                method: "PUT",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ data: { display_name: `${cognomeDip} ${nomeDip}`.trim(), name: `${nomeDip} ${cognomeDip}`.trim() } })
            });
        }

        await sincronizzaStatoPushDbPartner(pushAttivo, token, userId);

        const cacheProf = leggiCachePartner('profilo');
        if (cacheProf && cacheProf.contesto) {
            if (cacheProf.contesto.tipoUtente === 'partner' && cacheProf.contesto.partner) {
                cacheProf.contesto.partner.notifica_push = pushAttivo;
            } else if (cacheProf.contesto.dipendente) {
                cacheProf.contesto.dipendente.notifica_push = pushAttivo;
            }
            salvaCachePartner('profilo', cacheProf);
        }
        aggiornaVisibilitaBottoneNotificheSidebarPartner();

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
        
        caricaDatiDashboardPartner();
        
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
        const btnDashboard = `<a data-href="dashboard_prt.html" class="btn link-cliccabile">Vai al Pannello Utente</a>`;
        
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
    if (ruoloSalvato !== 'partner' && ruoloSalvato !== 'operativo') {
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
        window.location.href = 'dashboard_prt.html';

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

function toggleAssistenza() {
    const form = document.getElementById('form_assistenza');
    if (form.classList.contains('hidden')) {
        form.classList.remove('hidden');
    } else {
        form.classList.add('hidden');
    }
}

async function inviaAssistenza(event) {
    event.preventDefault();
    
    const honeypot = document.getElementById('azienda_hp').value;
    if (honeypot) return;

    const emailUtente = document.getElementById('assistenza_email').value.trim();
    const messaggioUtente = document.getElementById('testo_assistenza').value.trim();
    const btnSubmit = document.querySelector('#form_assistenza button[type="submit"]');

    btnSubmit.disabled = true;
    mostraMessaggioBottone('msg_stato_assistenza', "Invio in corso...", 'neutro');

    const urlSupabase = "https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/richieste_assistenza";
    const urlGoogleApp = "https://script.google.com/macros/s/AKfycbxS7_NOyZXPwhO9m3VDH1aD98a1emWtuDRDNi6VnnqStZtieZUE_ILt_lcvu_HU88In/exec";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const resSupa = await fetch(urlSupabase, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + chiaveAnon,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: emailUtente, messaggio: messaggioUtente })
        });

        if (!resSupa.ok) throw new Error("Errore salvataggio database");

        fetch(urlGoogleApp, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailUtente, messaggio: messaggioUtente })
        });

        if (typeof svuotaBozze === 'function') svuotaBozze();
        mostraUiAssistenzaOk('.login-wrapper');

    } catch (errore) {
        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_assistenza', "Errore durante l'invio. Riprova più tardi.", 'errore');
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

const originalFetchPrt = window.fetch.bind(window);
window.fetch = async function(...args) {
    const response = await originalFetchPrt(...args);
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

    svuotaCachePartner();
    const chiaviDaCancellare = [
        'driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page'
    ];
    chiaviDaCancellare.forEach(chiave => {
        localStorage.removeItem(chiave);
        sessionStorage.removeItem(chiave);
        sessionStorage.removeItem('prt_' + chiave);
    });
    localStorage.removeItem('driverbutler_ricordami');
    sessionStorage.removeItem('finestra_attiva');
	if ('caches' in window) {
        caches.delete('driverbutler-partner-session');
    }
    if (sessioneRevocata === true) {
        sessionStorage.setItem('prt_avviso_email_modificata', 'true');
        window.location.href = 'login_prt.html';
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

        const userId = sessioneRecupero.user.id;
        let ruoloAssegnato = 'partner';

        const checkPartner = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userId}&select=id_partner`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + tempToken }
        });
        const datiPartner = await checkPartner.json();

        if (!datiPartner || datiPartner.length === 0) {
            ruoloAssegnato = 'operativo';
        }

        localStorage.setItem('driverbutler_auth_token', sessioneRecupero.access_token);
        localStorage.setItem('driverbutler_refresh_token', sessioneRecupero.refresh_token);
        localStorage.setItem('driverbutler_ruolo', ruoloAssegnato);
        localStorage.setItem('driverbutler_last_user', userId);
        
        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_server');
        window.location.href = 'dashboard_prt.html';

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
    let swPath = window.location.pathname.includes('driverbook-test') ? '/driverbook-test/partner/service-worker_prt.js' : '/partner/service-worker_prt.js';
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

async function inviaAssistenzaInterna(event) {
    event.preventDefault();
    
    const honeypot = document.getElementById('azienda_hp_interna').value;
    if (honeypot) return;

    const messaggioUtente = document.getElementById('testo_assistenza_interna').value.trim();
    const btnSubmit = document.querySelector('#form_assistenza_interna button[type="submit"]');

    btnSubmit.disabled = true;
    mostraMessaggioBottone('msg_stato_assistenza_interna', "Invio in corso...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const urlSupabase = "https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/richieste_assistenza";
    const urlGoogleApp = "https://script.google.com/macros/s/AKfycbxS7_NOyZXPwhO9m3VDH1aD98a1emWtuDRDNi6VnnqStZtieZUE_ILt_lcvu_HU88In/exec";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");
        const userData = await userRes.json();
        const emailUtente = userData.email;
        const userId = userData.id;

        let nomeUtente = "N/A";
        let codiceCliente = "N/A";
        let infoAziendaOp = "";

        const checkPartner = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userId}&select=nome,cognome,codice_partner`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const datiPartner = await checkPartner.json();
        if (datiPartner && datiPartner.length > 0) {
            nomeUtente = `${datiPartner[0].nome || ''} ${datiPartner[0].cognome || ''}`.trim() || "N/A";
            codiceCliente = datiPartner[0].codice_partner || "N/A";
        } else {
            const checkDip = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userId}&select=nome,cognome,codice_dipendente,codice_partner,id_partner`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            const datiDip = await checkDip.json();
            if (datiDip && datiDip.length > 0) {
                const dip = datiDip[0];
                nomeUtente = `${dip.nome || ''} ${dip.cognome || ''}`.trim() || "N/A";
                codiceCliente = dip.codice_dipendente || "N/A";
                let nomeAzienda = "N/A";
                if (dip.id_partner) {
                    const pRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${dip.id_partner}&select=ragione_sociale,nome,cognome,codice_partner`, {
                        headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                    });
                    const pData = await pRes.json();
                    if (pData && pData.length > 0) {
                        const nomeTit = `${pData[0].nome || ''} ${pData[0].cognome || ''}`.trim();
                        nomeAzienda = pData[0].ragione_sociale || nomeTit || "N/A";
                    }
                }
                infoAziendaOp = `\nRuolo: OPERATIVO\nAzienda Partner: ${nomeAzienda} (${dip.codice_partner || 'N/A'})`;
            }
        }

        const etichettaCodice = infoAziendaOp ? "Codice Dipendente" : "Codice Partner";
        const messaggioArricchito = `${etichettaCodice}: ${codiceCliente}\nNome: ${nomeUtente}${infoAziendaOp}\n\nRichiesta:\n${messaggioUtente}`;

        const resSupa = await fetch(urlSupabase, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: emailUtente, messaggio: messaggioArricchito })
        });

        if (!resSupa.ok) throw new Error("Errore salvataggio database");

        fetch(urlGoogleApp, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailUtente, messaggio: messaggioArricchito })
        });

        if (typeof svuotaBozze === 'function') svuotaBozze();
        const titolo = `<h2 class="feedback-titolo feedback-titolo-successo">Richiesta Inviata</h2>`;
        const messaggio = `<p class="feedback-testo">Abbiamo ricevuto il tuo messaggio. Il nostro team ti risponderà al più presto al tuo indirizzo email.</p>`;
        const bottone = `<a data-href="dashboard_prt.html" class="btn">Vai al Pannello Utente</a>`;
        
        mostraSchermataFeedback('successo', '.login-wrapper', titolo, messaggio, bottone);

    } catch (errore) {
        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_assistenza_interna', "Errore durante l'invio. Riprova più tardi.", 'errore');
    }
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

    document.body.addEventListener('submit', function(e) {
        if (e.target && e.target.id === 'formRegistrazione') return;
        moduloSporco = false;
    });

    document.querySelectorAll('a').forEach(link => {
        const destinazione = link.getAttribute('href');
        if (destinazione && destinazione !== '#' && !destinazione.startsWith('mailto:')) {
            link.setAttribute('data-href', destinazione);
            link.removeAttribute('href');
            link.classList.add('link-cliccabile');
        }
    });

    document.body.addEventListener('click', async function(e) {
        const link = e.target.closest('a');
        
        if (!link) return;
        
        const destinazione = link.getAttribute('data-href') || link.getAttribute('href');

        if (!destinazione || destinazione === '#' || destinazione.startsWith('mailto:')) {
            return;
        }

        e.preventDefault();

        const pathAttuale = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];

        if (typeof moduloSporco !== 'undefined' && moduloSporco && pathAttuale !== 'login_prt.html' && pathAttuale !== 'turni_prt.html') {
            mostraModaleSalvataggio(destinazione);
            return;
        }

        if (pathAttuale === 'bacheca_prt.html' && typeof segnaBachecaComeLetta === 'function') {
            const barraLette = document.getElementById('bottom_bar_bacheca');
            if (barraLette && !barraLette.classList.contains('hidden')) {
                await segnaBachecaComeLetta(true);
            }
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

function mostraUiAssistenzaOk(containerId) {
    const titolo = `<h2 class="feedback-titolo feedback-titolo-successo">Richiesta Inviata</h2>`;
    const messaggio = `<p class="feedback-testo">Abbiamo ricevuto il tuo messaggio. Il nostro team ti risponderà al più presto all'indirizzo email che ci hai fornito.</p>`;
    const bottone = `<a data-href="index.html" class="btn">Torna alla Home</a>`;
    mostraSchermataFeedback('successo', containerId, titolo, messaggio, bottone);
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

document.addEventListener("DOMContentLoaded", function() {
    const btnApri = document.getElementById('bottom_bar_flotta');
    if (!btnApri) return;

    const btnAnnulla = document.getElementById('btn_annulla_veicolo');
    const formContainer = document.getElementById('form_container_veicolo');
    const elencoVeicoli = document.getElementById('sezione_elenco_veicoli');
    const selectModello = document.getElementById('veicolo_modello');
    const gruppoPostiV = document.getElementById('gruppo_posti_v');
    const selectPosti = document.getElementById('veicolo_posti');
    const titoloForm = document.getElementById('titolo_form_veicolo');
    const formGestione = document.getElementById('formGestioneVeicolo');

    caricaFlotta();

    function apriForm() {
        formContainer.classList.remove('hidden');
        btnApri.classList.add('hidden');
        elencoVeicoli.classList.add('hidden');
        document.querySelector('.login-wrapper').classList.add('padding-bottom-extra');
        window.scrollTo(0, 0);
    }

    function chiudiForm() {
        formContainer.classList.add('hidden');
        btnApri.classList.remove('hidden');
        elencoVeicoli.classList.remove('hidden');
        document.querySelector('.login-wrapper').classList.remove('padding-bottom-extra');
        window.scrollTo(0, 0);
        formGestione.reset();
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    }

    btnApri.addEventListener('click', () => {
        formGestione.reset();
        titoloForm.textContent = 'Nuovo Veicolo';
        gruppoPostiV.classList.add('hidden');
        selectPosti.required = false;
        apriForm();
    });

    btnAnnulla.addEventListener('click', () => {
        chiudiForm();
    });

    selectModello.addEventListener('change', function() {
        if (this.value === 'CLASSE V') {
            gruppoPostiV.classList.remove('hidden');
            selectPosti.required = true;
        } else {
            gruppoPostiV.classList.add('hidden');
            selectPosti.value = "";
            selectPosti.required = false;
        }
    });

    formGestione.addEventListener('submit', async function(e) {
        e.preventDefault();
        const btnSalva = document.getElementById('btn_salva_veicolo');
        btnSalva.disabled = true;
        mostraMessaggioBottone('msg_stato_veicolo', "Salvataggio in corso...", 'neutro');

        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        
        try {
            let targaPulita = document.getElementById('veicolo_targa').value.toUpperCase().replace(/\s+/g, '');
            const regexTarga = /^[A-Z]{2}[0-9]{3}[A-Z]{2}$/;
            
            if (!regexTarga.test(targaPulita)) {
                throw new Error("FORMATO_TARGA_ERRATO");
            }
            
            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            const userData = await userRes.json();
            const contesto = await recuperaContestoUtentePartner(token, userData.id);
            const idPartnerTarget = contesto ? contesto.idPartnerAzienda : userData.id;
            
            let targaValue = targaPulita.substring(0, 2) + ' ' + targaPulita.substring(2, 5) + ' ' + targaPulita.substring(5, 7);

            const corpoDati = {
                id_partner: idPartnerTarget,
                modello: selectModello.value,
                posti: selectModello.value === 'CLASSE V' ? parseInt(selectPosti.value) : null,
                targa: targaValue,
                autocert_destinazione: document.getElementById('autocert_destinazione').checked,
                autocert_assicurazione: document.getElementById('autocert_assicurazione').checked,
                autocert_autorizzazione: document.getElementById('autocert_autorizzazione').checked
            };

            const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(corpoDati)
            });

            if (!res.ok) {
                const err = await res.json();
                if (JSON.stringify(err).includes("unique") || JSON.stringify(err).includes("targa")) {
                    throw new Error("TARGA_ESISTENTE");
                }
                throw new Error("ERRORE_SALVATAGGIO");
            }

            nascondiMessaggioBottone('msg_stato_veicolo');
            chiudiForm();
            caricaFlotta();
            
        } catch (errore) {
            nascondiMessaggioBottone('msg_stato_veicolo');
            let testoErrore = "Si è verificato un errore durante il salvataggio.";
            if (errore.message === "TARGA_ESISTENTE") {
                testoErrore = "Questa targa è già presente nel sistema.";
            } else if (errore.message === "FORMATO_TARGA_ERRATO") {
                testoErrore = "Formato targa non valido.<br><span class='testo-nota-grigia'>Inserisci 2 lettere, 3 numeri e 2 lettere (es. AB 123 CD).</span>";
            }
            
            let overlay = document.getElementById('modale_errore_veicolo');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'modale_errore_veicolo';
                overlay.className = 'modale-overlay';
                overlay.innerHTML = `
                    <div class="modale-box">
                        <h3 class="modale-titolo">Attenzione</h3>
                        <p class="modale-testo" id="testo_errore_veicolo"></p>
                    </div>
                `;
                document.body.appendChild(overlay);
            }
            document.getElementById('testo_errore_veicolo').innerHTML = testoErrore;
            overlay.classList.remove('hidden');
            
            setTimeout(() => {
                overlay.classList.add('hidden');
            }, 5000);

            btnSalva.disabled = false;
            return;
        }
        
        btnSalva.disabled = false;
    });

    if (sessionStorage.getItem('prt_apri_nuovo_veicolo') === 'true') {
        sessionStorage.removeItem('prt_apri_nuovo_veicolo');
        btnApri.click();
    }
});

let elencoVeicoliFlottaCorrente = [];
let elencoConducentiFlottaCorrente = [];

function mostraModaleConfermaFlotta(testo, onConferma) {
    let overlay = document.getElementById('modale_conferma_flotta');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_flotta';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Attenzione</h3>
                <p class="modale-testo" id="testo_conferma_flotta"></p>
                <div class="modale-bottoni-container">
                    <button type="button" id="btn_flotta_conf_no" class="btn-modale-bianco">NO</button>
                    <button type="button" id="btn_flotta_conf_si" class="btn-modale-bianco">SI</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    document.getElementById('testo_conferma_flotta').textContent = testo;
    overlay.classList.remove('hidden');

    document.getElementById('btn_flotta_conf_no').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_flotta_conf_si').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onConferma === 'function') onConferma();
    };
}

function renderizzaElencoFlotta(contenitore, veicoli, conducenti = elencoConducentiFlottaCorrente) {
    elencoVeicoliFlottaCorrente = Array.isArray(veicoli) ? veicoli : [];
    elencoConducentiFlottaCorrente = Array.isArray(conducenti) ? conducenti : [];

    const targheAperte = new Set();
    contenitore.querySelectorAll('.card-bacheca-minimal.aperta').forEach(el => {
        const t = el.getAttribute('data-targa');
        if (t) targheAperte.add(t);
    });

    contenitore.innerHTML = '';
    if (elencoVeicoliFlottaCorrente.length === 0) {
        contenitore.innerHTML = '<div class="msg-lista-info">Nessun veicolo presente nella flotta.</div>';
        return;
    }

    const ordinati = [...elencoVeicoliFlottaCorrente].sort((a, b) => {
        const ordineModello = { 'CLASSE V': 1, 'CLASSE E': 2, 'CLASSE S': 3 };
        if (ordineModello[a.modello] !== ordineModello[b.modello]) {
            return ordineModello[a.modello] - ordineModello[b.modello];
        }
        if (a.modello === 'CLASSE V' && a.posti !== b.posti) {
            return b.posti - a.posti;
        }
        return a.targa.localeCompare(b.targa);
    });

    ordinati.forEach(v => {
        const codiciOccupatiAltrove = new Set(
            elencoVeicoliFlottaCorrente
                .filter(altro => altro.targa !== v.targa && altro.codice_conducente_fisso)
                .map(altro => altro.codice_conducente_fisso)
        );
        const conducentiDisponibiliPerVeicolo = elencoConducentiFlottaCorrente.filter(
            c => c.codice === v.codice_conducente_fisso || !codiciOccupatiAltrove.has(c.codice)
        );
        generaCardVeicolo(v, conducentiDisponibiliPerVeicolo, targheAperte.has(v.targa));
    });
}

async function caricaFlotta() {
    const contenitore = document.getElementById('sezione_elenco_veicoli');
    if (!contenitore) return;

    const cacheFlotta = leggiCachePartner('flotta');
    if (cacheFlotta !== null) {
        if (Array.isArray(cacheFlotta)) {
            renderizzaElencoFlotta(contenitore, cacheFlotta, []);
        } else if (Array.isArray(cacheFlotta.veicoli)) {
            renderizzaElencoFlotta(contenitore, cacheFlotta.veicoli, cacheFlotta.conducenti || []);
        }
    } else {
        contenitore.innerHTML = '<div class="msg-lista-info">Caricamento flotta in corso...</div>';
    }
    
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    
    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const userData = await userRes.json();
        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        const idPartnerTarget = contesto ? contesto.idPartnerAzienda : userData.id;

        const [res, conducenti] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            recuperaConducentiAbilitatiAzienda(token, idPartnerTarget)
        ]);
        
        if (!res.ok) throw new Error("Errore lettura flotta");
        
        const veicoli = await res.json();
        const nuovoPayloadFlotta = { veicoli, conducenti };
        if (JSON.stringify(nuovoPayloadFlotta) !== JSON.stringify(cacheFlotta)) {
            salvaCachePartner('flotta', nuovoPayloadFlotta);
            renderizzaElencoFlotta(contenitore, veicoli, conducenti);
        }
        
    } catch (errore) {
        if (cacheFlotta === null) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare la flotta. Riprova più tardi.</div>';
        }
    }
}

async function aggiornaConducenteFissoVeicolo(targa, conducenteScelto, selectEl) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    selectEl.disabled = true;

    const codiceFisso = conducenteScelto ? conducenteScelto.codice : null;
    const idFisso = conducenteScelto ? conducenteScelto.id_dipendente : null;

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?targa=eq.${encodeURIComponent(targa)}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({
                codice_conducente_fisso: codiceFisso,
                id_conducente_fisso: idFisso
            })
        });

        if (!res.ok) throw new Error("Errore aggiornamento conducente fisso");

        const veicoliAggiornati = elencoVeicoliFlottaCorrente.map(v =>
            v.targa === targa
                ? { ...v, codice_conducente_fisso: codiceFisso, id_conducente_fisso: idFisso }
                : v
        );
        salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente });
        const contenitore = document.getElementById('sezione_elenco_veicoli');
        if (contenitore) {
            renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente);
        }
    } catch (err) {
        console.error(err);
        const contenitore = document.getElementById('sezione_elenco_veicoli');
        if (contenitore) {
            renderizzaElencoFlotta(contenitore, elencoVeicoliFlottaCorrente, elencoConducentiFlottaCorrente);
        }
    }
}

async function aggiornaDisponibilitaVeicolo(targa, nuovoStatoDisponibile, btnDisp) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    btnDisp.disabled = true;
    btnDisp.textContent = "...";

    const payloadPatch = nuovoStatoDisponibile
        ? { disponibile: true }
        : { disponibile: false, codice_conducente_fisso: null, id_conducente_fisso: null };

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?targa=eq.${encodeURIComponent(targa)}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify(payloadPatch)
        });

        if (!res.ok) throw new Error("Errore aggiornamento disponibilità");

        const veicoliAggiornati = elencoVeicoliFlottaCorrente.map(v =>
            v.targa === targa ? { ...v, ...payloadPatch } : v
        );
        salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente });
        const contenitore = document.getElementById('sezione_elenco_veicoli');
        if (contenitore) {
            renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente);
        }
    } catch (err) {
        console.error(err);
        btnDisp.disabled = false;
        btnDisp.textContent = nuovoStatoDisponibile ? "ATTIVA" : "FUORI SERVIZIO";
    }
}

async function eliminaVeicoloFlotta(targa, btnElimina) {
    if (btnElimina) {
        btnElimina.disabled = true;
        btnElimina.textContent = "...";
    }

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?targa=eq.${encodeURIComponent(targa)}`, {
            method: "DELETE",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        });

        if (res.ok) {
            const veicoliAggiornati = elencoVeicoliFlottaCorrente.filter(v => v.targa !== targa);
            salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente });
            const contenitore = document.getElementById('sezione_elenco_veicoli');
            if (contenitore) {
                renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente);
            }
            return;
        }
    } catch (err) {
        console.error(err);
    }

    if (btnElimina) {
        btnElimina.disabled = false;
        btnElimina.textContent = "ELIMINA VEICOLO";
    }
}

function generaCardVeicolo(veicolo, conducentiDisponibili, isAperta = false) {
    const contenitore = document.getElementById('sezione_elenco_veicoli');
    const template = document.getElementById('template_card_veicolo');
    if (!contenitore || !template) return;

    const { modello, posti, targa } = veicolo;
    const isDisponibile = veicolo.disponibile !== false;
    const codiceFisso = veicolo.codice_conducente_fisso || '';

    const clone = template.content.cloneNode(true);
    const card = clone.querySelector('.card-bacheca-minimal');
    if (isAperta) card.classList.add('aperta');

    card.setAttribute('data-targa', targa);

    const spanModello = clone.querySelector('[data-bind="modello"]');
    spanModello.textContent = modello;
    if (!isDisponibile) {
        spanModello.classList.remove('bacheca-data-evidenziata');
        spanModello.classList.add('bacheca-data-scadenza');
    }

    clone.querySelector('[data-bind="targa"]').textContent = targa;

    const spanPosti = clone.querySelector('[data-bind="posti"]');
    if (modello === 'CLASSE V' && posti) {
        spanPosti.textContent = `${posti} PASSEGGERI`;
        spanPosti.classList.remove('hidden');
    }

    const badgeStato = clone.querySelector('[data-bind="badge_stato_veicolo"]');
    if (badgeStato) {
        badgeStato.textContent = isDisponibile ? 'DISPONIBILE' : 'NON DISPONIBILE';
    }

    const conducenteTrovato = codiceFisso
        ? elencoConducentiFlottaCorrente.find(c => c.codice === codiceFisso)
        : null;
    const testoConducente = codiceFisso
        ? `FISSO (${(conducenteTrovato ? conducenteTrovato.label : codiceFisso).toUpperCase()})`
        : 'LIBERO (TURNAZIONE)';

    const spanConducenteSintesi = clone.querySelector('[data-bind="conducente_sintesi"]');
    if (spanConducenteSintesi) {
        spanConducenteSintesi.textContent = testoConducente;
    }

    clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
        card.classList.toggle('aperta');
    };

    const selectConducente = clone.querySelector('[data-bind="select_conducente"]');
    if (selectConducente) {
        const optLibero = document.createElement('option');
        optLibero.value = '';
        optLibero.textContent = 'Libero (Turnazione)';
        if (!codiceFisso) optLibero.selected = true;
        selectConducente.appendChild(optLibero);

        conducentiDisponibili.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.codice;
            opt.textContent = `Fisso (${c.label})`;
            if (codiceFisso === c.codice) opt.selected = true;
            selectConducente.appendChild(opt);
        });

        if (codiceFisso && !conducentiDisponibili.some(c => c.codice === codiceFisso)) {
            const optExtra = document.createElement('option');
            optExtra.value = codiceFisso;
            optExtra.textContent = `Fisso (${conducenteTrovato ? conducenteTrovato.label : codiceFisso})`;
            optExtra.selected = true;
            selectConducente.appendChild(optExtra);
        }

        selectConducente.disabled = !isDisponibile;

        selectConducente.addEventListener('change', function() {
            const codiceScelto = this.value;
            const conducenteObj = codiceScelto
                ? elencoConducentiFlottaCorrente.find(c => c.codice === codiceScelto) || null
                : null;
            aggiornaConducenteFissoVeicolo(targa, conducenteObj, selectConducente);
        });
    }

    const btnDisp = clone.querySelector('[data-bind-action="toggle_disponibilita"]');
    if (btnDisp) {
        btnDisp.textContent = isDisponibile ? 'FUORI SERVIZIO' : 'ATTIVA';
        btnDisp.onclick = function() {
            const messaggio = isDisponibile
                ? 'Vuoi davvero mettere fuori servizio questo veicolo?'
                : 'Vuoi davvero riattivare questo veicolo?';
            mostraModaleConfermaFlotta(messaggio, () => {
                aggiornaDisponibilitaVeicolo(targa, !isDisponibile, btnDisp);
            });
        };
    }

    const btnElimina = clone.querySelector('[data-bind-action="elimina_veicolo"]');
    if (btnElimina) {
        btnElimina.onclick = function() {
            mostraModaleConfermaFlotta('Vuoi davvero eliminare questo veicolo dalla flotta?', () => {
                eliminaVeicoloFlotta(targa, btnElimina);
            });
        };
    }

    contenitore.appendChild(clone);
}

window.applicaBozze = function() {
    const blacklistPagineAutosave = ['login_prt.html', 'pwreset_prt.html', 'index.html', 'dipendenti_prt.html', 'flotta_prt.html', 'turni_prt.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'prt_';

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
    const blacklistPagineAutosave = ['login_prt.html', 'pwreset_prt.html', 'index.html', 'dipendenti_prt.html', 'flotta_prt.html', 'turni_prt.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'prt_';

    if (!blacklistPagineAutosave.includes(paginaAutosave)) {
        if (typeof applicaBozze === 'function') applicaBozze();

        document.body.addEventListener('input', function(e) {
            const campo = e.target;
            if (campo.tagName && ['INPUT', 'TEXTAREA', 'SELECT'].includes(campo.tagName) && campo.id) {
                if (campo.type !== 'password' && campo.type !== 'hidden' && campo.type !== 'file' && campo.id !== 'swipe_logout_range' && campo.id !== 'input_data_calendario') {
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
    const prefix = 'prt_';

    document.querySelectorAll('input, textarea, select').forEach(campo => {
        if (campo.id) {
            localStorage.removeItem(`${prefix}db_draft_${paginaAutosave}_${campo.id}`);
        }
    });
    if (typeof moduloSporco !== 'undefined') {
        moduloSporco = false;
    }
};

let modoFiltroBacheca = 'tutte';
let dataBachecaAttuale = new Date();
let ultimoSnapshotBacheca = null;
let timerDebounceBacheca = null;

function inizializzaControlliDataBacheca() {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const dataParam = params.get('data');
    if (tabParam === 'data') {
        modoFiltroBacheca = 'data';
    }
    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) {
        const parti = dataParam.split('-');
        dataBachecaAttuale = new Date(parseInt(parti[0], 10), parseInt(parti[1], 10) - 1, parseInt(parti[2], 10));
    }

    const btnPrec = document.getElementById('btn_bac_giorno_prec');
    const btnSucc = document.getElementById('btn_bac_giorno_succ');
    const inputData = document.getElementById('input_data_bacheca');
    const btnCal = document.getElementById('btn_bac_vai_calendario');
    const btnPlan = document.getElementById('btn_bac_vai_planning');

    if (btnPrec && !btnPrec.dataset.bound) {
        btnPrec.dataset.bound = 'true';
        btnPrec.addEventListener('click', () => {
            dataBachecaAttuale.setDate(dataBachecaAttuale.getDate() - 1);
            caricaBachecaRichieste(true);
        });
    }
    if (btnSucc && !btnSucc.dataset.bound) {
        btnSucc.dataset.bound = 'true';
        btnSucc.addEventListener('click', () => {
            dataBachecaAttuale.setDate(dataBachecaAttuale.getDate() + 1);
            caricaBachecaRichieste(true);
        });
    }
    if (inputData && !inputData.dataset.bound) {
        inputData.dataset.bound = 'true';
        inputData.addEventListener('change', (e) => {
            if (e.target.value) {
                const parti = e.target.value.split('-');
                dataBachecaAttuale = new Date(parseInt(parti[0], 10), parseInt(parti[1], 10) - 1, parseInt(parti[2], 10));
                caricaBachecaRichieste(true);
            }
        });
        const boxData = inputData.closest('.data-selezionata-container');
        if (boxData) {
            boxData.addEventListener('click', () => {
                if (typeof inputData.showPicker === 'function') inputData.showPicker();
                else inputData.click();
            });
        }
    }
    if (btnCal && !btnCal.dataset.bound) {
        btnCal.dataset.bound = 'true';
        btnCal.addEventListener('click', () => {
            window.location.href = `calendario_prt.html?data=${encodeURIComponent(formattaDataIsoLocale(dataBachecaAttuale))}`;
        });
    }
    if (btnPlan && !btnPlan.dataset.bound) {
        btnPlan.dataset.bound = 'true';
        btnPlan.addEventListener('click', () => {
            window.location.href = `planning_prt.html?data=${encodeURIComponent(formattaDataIsoLocale(dataBachecaAttuale))}`;
        });
    }
}

async function caricaBachecaRichieste(silenzioso = false) {
    const contenitore = document.getElementById('contenitore_bacheca');
    if (!contenitore) return;

    const listaCard = document.getElementById('lista_card_bacheca');
    const msgLoading = document.getElementById('msg_bacheca_loading');
    const msgNoZona = document.getElementById('msg_bacheca_no_zona');
    const msgNoVeicoli = document.getElementById('msg_bacheca_no_veicoli');
    const msgVuota = document.getElementById('msg_bacheca_vuota');
    const msgErroreRete = document.getElementById('msg_bacheca_errore_rete');
    const boxFiltroScadenza = document.getElementById('box_filtro_scadenza');
    const btnFiltroScadenza = document.getElementById('btn_filtro_scadenza');
    const voceTutte = document.getElementById('voce_tutte');
    const voceScadenza = document.getElementById('voce_scadenza');

    const modaleFlotta = document.getElementById('modale_flotta_vuota');

    if (!silenzioso) {
        const cacheBacheca = leggiCachePartner('bacheca');
        if (cacheBacheca && Array.isArray(cacheBacheca.richieste)) {
            msgLoading.classList.add('hidden');
            popolaUIBacheca(cacheBacheca.richieste, cacheBacheca.ultimoAccesso || 0);
            silenzioso = true;
        } else {
            ultimoSnapshotBacheca = null;
            msgLoading.classList.remove('hidden');
            msgNoZona.classList.add('hidden');
            msgNoVeicoli.classList.add('hidden');
            msgVuota.classList.add('hidden');
            msgErroreRete.classList.add('hidden');
            if (boxFiltroScadenza) boxFiltroScadenza.classList.add('hidden');
            if (modaleFlotta) modaleFlotta.classList.add('hidden');
            listaCard.innerHTML = '';
        }
    }
    
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Utente non loggato");
        const userData = await userRes.json();
        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");
        const idPartnerTarget = contesto.idPartnerAzienda;

        const partnerRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}&select=zona_operativa_lat,zona_operativa_lng,ultimo_accesso_bacheca,sospeso_fino_a,bloccato_definitivo,media_voti`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!partnerRes.ok) throw new Error("Errore recupero zona partner");
        const partnerData = await partnerRes.json();
        
        if (!partnerData || partnerData.length === 0 || !partnerData[0].zona_operativa_lat || !partnerData[0].zona_operativa_lng) {
            msgLoading.classList.add('hidden');
            listaCard.innerHTML = '';
            if (boxFiltroScadenza) boxFiltroScadenza.classList.add('hidden');
            msgNoZona.classList.remove('hidden');
            return;
        }

        const msgBachecaSospesa = document.getElementById('msg_bacheca_sospesa');
        const prtInfo = partnerData[0];
        const isBloccatoDef = prtInfo.bloccato_definitivo === true;
        const isSospesoTemp = prtInfo.sospeso_fino_a && new Date(prtInfo.sospeso_fino_a) > new Date();

        if (isBloccatoDef || isSospesoTemp) {
            msgLoading.classList.add('hidden');
            listaCard.innerHTML = '';
            if (boxFiltroScadenza) boxFiltroScadenza.classList.add('hidden');
            if (msgBachecaSospesa) {
                if (isBloccatoDef) {
                    msgBachecaSospesa.innerHTML = '<strong>Bacheca bloccata definitivamente</strong><br>La media qualità della tua azienda è scesa nuovamente sotto 4,0. Non è più possibile acquisire nuovi servizi.';
                } else {
                    const dtFine = new Date(prtInfo.sospeso_fino_a);
                    const strFine = dtFine.toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                    msgBachecaSospesa.innerHTML = `<strong>Bacheca temporaneamente sospesa</strong><br>La media qualità è scesa sotto 4,0. Potrai tornare ad acquisire nuovi servizi dal <strong>${strFine}</strong>. I servizi già accettati restano regolarmente attivi in Calendario.`;
                }
                msgBachecaSospesa.classList.remove('hidden');
            }
            return;
        } else if (msgBachecaSospesa) {
            msgBachecaSospesa.classList.add('hidden');
        }

        const ultimoAccesso = new Date(partnerData[0].ultimo_accesso_bacheca || 0);

        const [prenotazioniRes, flottaRes] = await Promise.all([
            fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_corse_disponibili", {
                method: "POST",
                headers: { 
                    "apikey": chiaveAnon, 
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ p_id_partner: idPartnerTarget })
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}&select=targa`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);
        
        if (!flottaRes.ok) throw new Error("Errore recupero flotta");
        const flottaData = await flottaRes.json();
        
        if (!flottaData || flottaData.length === 0) {
            msgLoading.classList.add('hidden');
            listaCard.innerHTML = '';
            if (boxFiltroScadenza) boxFiltroScadenza.classList.add('hidden');
            if (modaleFlotta) {
                modaleFlotta.classList.remove('hidden');
                
                document.getElementById('btn_chiudi_modale_flotta').onclick = function() {
                    modaleFlotta.classList.add('hidden');
                    msgNoVeicoli.classList.remove('hidden');
                };
                
                const btnVaiFlotta = document.getElementById('btn_vai_flotta_nuovo');
                if (btnVaiFlotta) {
                    btnVaiFlotta.onclick = function() {
                        sessionStorage.setItem('prt_apri_nuovo_veicolo', 'true');
                        window.location.href = 'flotta_prt.html';
                    };
                }
            } else {
                msgNoVeicoli.classList.remove('hidden');
            }
            return;
        }

        if (!prenotazioniRes.ok) throw new Error("Errore recupero prenotazioni");
        const richiesteFiltrate = await prenotazioniRes.json();

        salvaCachePartner('bacheca', {
            richieste: richiesteFiltrate,
            ultimoAccesso: ultimoAccesso.getTime()
        });

        popolaUIBacheca(richiesteFiltrate, ultimoAccesso.getTime(), silenzioso);

    } catch (errore) {
        console.error(errore);
        if (!silenzioso) {
            msgLoading.classList.add('hidden');
            msgErroreRete.classList.remove('hidden');
        }
    }
}

function popolaUIBacheca(richiesteFiltrate, ultimoAccessoMs, verificaSnapshot = false) {
    const listaCard = document.getElementById('lista_card_bacheca');
    const msgLoading = document.getElementById('msg_bacheca_loading');
    const msgNoZona = document.getElementById('msg_bacheca_no_zona');
    const msgNoVeicoli = document.getElementById('msg_bacheca_no_veicoli');
    const msgVuota = document.getElementById('msg_bacheca_vuota');
    const msgErroreRete = document.getElementById('msg_bacheca_errore_rete');
    const boxFiltroScadenza = document.getElementById('box_filtro_scadenza');
    const voceTutte = document.getElementById('voce_tutte');
    const voceScadenza = document.getElementById('voce_scadenza');
    const vocePerData = document.getElementById('voce_per_data');
    if (!listaCard) return;

    if (!window._bachecaControlliInit) {
        window._bachecaControlliInit = true;
        inizializzaControlliDataBacheca();
    }

    const dataBachecaIso = formattaDataIsoLocale(dataBachecaAttuale);
    const ultimoAccesso = new Date(ultimoAccessoMs || 0);
    const adessoMs = Date.now();
    const isCorsaInScadenza = (v) => {
        if (!v.scadenza_sollecito) return false;
        return new Date(v.scadenza_sollecito).getTime() <= adessoMs;
    };

    const richiesteUrgenti = richiesteFiltrate.filter(isCorsaInScadenza);
    const richiesteDelGiorno = richiesteFiltrate.filter(v => v.data_partenza === dataBachecaIso);

    const snapshotCorrente = JSON.stringify({
        filtro: modoFiltroBacheca,
        dataGiorno: dataBachecaIso,
        accesso: ultimoAccesso.getTime(),
        corse: richiesteFiltrate.map(v => ({
            c: v.codice_prenotazione,
            d: v.data_partenza,
            o: v.ora_partenza,
            p: v.prezzo_totale,
            v: v.vettura_selezionata,
            u: isCorsaInScadenza(v),
            sa: v.scadenza_attesa || null
        }))
    });

    if (verificaSnapshot && snapshotCorrente === ultimoSnapshotBacheca) {
        return;
    }
    ultimoSnapshotBacheca = snapshotCorrente;

    let codiciAperti = [];
    const cardAperte = listaCard.querySelectorAll('.card-bacheca-minimal.aperta');
    cardAperte.forEach(card => {
        const spanCodice = card.querySelector('[data-bind="codice_prenotazione_dettaglio"]');
        if (spanCodice) {
            codiciAperti.push(spanCodice.textContent);
        }
    });

    msgLoading.classList.add('hidden');
    msgNoZona.classList.add('hidden');
    msgNoVeicoli.classList.add('hidden');
    msgVuota.classList.add('hidden');
    msgErroreRete.classList.add('hidden');
    listaCard.innerHTML = '';

    if (boxFiltroScadenza) {
        boxFiltroScadenza.classList.remove('hidden');
        if (voceTutte) {
            voceTutte.textContent = `Tutte (${richiesteFiltrate.length})`;
            voceTutte.classList.toggle('attivo', modoFiltroBacheca === 'tutte');
            voceTutte.onclick = function() {
                modoFiltroBacheca = 'tutte';
                popolaUIBacheca(richiesteFiltrate, ultimoAccessoMs, false);
            };
        }
        if (voceScadenza) {
            voceScadenza.textContent = `In scadenza (${richiesteUrgenti.length})`;
            voceScadenza.classList.toggle('attivo', modoFiltroBacheca === 'scadenza');
            voceScadenza.onclick = function() {
                modoFiltroBacheca = 'scadenza';
                popolaUIBacheca(richiesteFiltrate, ultimoAccessoMs, false);
            };
        }
        if (vocePerData) {
            vocePerData.textContent = `Per data (${richiesteDelGiorno.length})`;
            vocePerData.classList.toggle('attivo', modoFiltroBacheca === 'data');
            vocePerData.onclick = function() {
                modoFiltroBacheca = 'data';
                popolaUIBacheca(richiesteFiltrate, ultimoAccessoMs, false);
            };
        }
    }

    let richiesteNuove = [];
    let richiesteVecchie = [];
    richiesteFiltrate.forEach(p => {
        if (p.created_at && new Date(p.created_at) > ultimoAccesso) {
            richiesteNuove.push(p);
        } else {
            richiesteVecchie.push(p);
        }
    });

    aggiornaBadgeMenu(richiesteNuove.length);

    const barraLette = document.getElementById('bottom_bar_bacheca');
    const btnLette = document.getElementById('btn_segna_lette');
    const navDataBac = document.getElementById('nav_data_bacheca_container');
    const switchVisteBac = document.getElementById('switch_viste_bacheca_container');
    const testoDataBac = document.getElementById('testo_bac_data_selezionata');
    const inputDataBac = document.getElementById('input_data_bacheca');

    if (testoDataBac && inputDataBac) {
        inputDataBac.value = dataBachecaIso;
        testoDataBac.textContent = dataBachecaAttuale.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    }

    if (barraLette) {
        const mostraBtnLette = richiesteNuove.length > 0 && modoFiltroBacheca !== 'data';
        const mostraNavData = modoFiltroBacheca === 'data';

        if (btnLette) {
            btnLette.classList.toggle('hidden', !mostraBtnLette);
            if (mostraBtnLette) btnLette.onclick = () => segnaBachecaComeLetta(false);
        }
        if (navDataBac) navDataBac.classList.toggle('hidden', !mostraNavData);
        if (switchVisteBac) switchVisteBac.classList.toggle('hidden', !mostraNavData);

        if (mostraBtnLette || mostraNavData) {
            barraLette.classList.remove('hidden');
            document.body.classList.add('bacheca-barra-attiva');
        } else {
            barraLette.classList.add('hidden');
            document.body.classList.remove('bacheca-barra-attiva');
        }
    }

    if (richiesteFiltrate.length === 0 && modoFiltroBacheca !== 'data') {
        if (modoFiltroBacheca === 'scadenza') {
            listaCard.innerHTML = '<div class="messaggio-stato-bacheca">Nessuna richiesta in scadenza.</div>';
        } else {
            msgVuota.classList.remove('hidden');
        }
        if (typeof segnaBachecaComeLetta === 'function') {
            segnaBachecaComeLetta(true);
        }
        return;
    }

    const template = document.getElementById('template_bacheca_card');
    if (!template) return;

    const renderizzaCard = (viaggio, isNuova) => {
        let dataCompatta = viaggio.data_partenza;
        let dataEstesa = viaggio.data_partenza;
        
        if (viaggio.data_partenza) {
            const parti = viaggio.data_partenza.split('-');
            if (parti.length === 3) {
                dataEstesa = `${parti[2]}/${parti[1]}/${parti[0]}`;
                dataCompatta = `${parti[2]}/${parti[1]}/${parti[0].substring(2)}`;
            }
        }

        let tipoServizioLeggibile = viaggio.tipo_servizio === 'TRANSFER' ? 'TRANSFER' : 'DISPOSIZIONE';
        let vetturaPulita = (viaggio.vettura_selezionata || '');
        
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');
        
        if (isNuova) {
            card.classList.add('card-nuova-evidenza');
        }

        if (codiciAperti.includes(viaggio.codice_prenotazione)) {
            card.classList.add('aperta');
        }
        
        clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
            card.classList.toggle('aperta');
        };

        const spanDataOra = clone.querySelector('[data-bind="data_ora"]');
        spanDataOra.innerHTML = `<span class="link-data-planning" title="Apri Planning di questa data">${dataCompatta}</span> - ${viaggio.ora_partenza}`;
        const linkDataPlan = spanDataOra.querySelector('.link-data-planning');
        if (linkDataPlan && viaggio.data_partenza) {
            linkDataPlan.onclick = function(e) {
                e.stopPropagation();
                window.location.href = `planning_prt.html?data=${encodeURIComponent(viaggio.data_partenza)}`;
            };
        }
        if (isCorsaInScadenza(viaggio)) {
            spanDataOra.classList.remove('bacheca-data-evidenziata');
            spanDataOra.classList.add('bacheca-data-scadenza');
        }

        clone.querySelector('[data-bind="prezzo"]').textContent = `${viaggio.prezzo_totale.toFixed(2).replace('.', ',')} €`;
        clone.querySelector('[data-bind="tipo_vettura"]').textContent = `${tipoServizioLeggibile} - ${vetturaPulita}`;

        let stringaPartenza = (viaggio.partenza_citta && viaggio.partenza_via) ? `${viaggio.partenza_citta}, ${viaggio.partenza_via}` : viaggio.partenza;
        clone.querySelector('[data-bind="partenza_sintesi"]').textContent = stringaPartenza;
        
        if (viaggio.tipo_servizio === 'TRANSFER') {
            let stringaArrivo = (viaggio.arrivo_citta && viaggio.arrivo_via) ? `${viaggio.arrivo_citta}, ${viaggio.arrivo_via}` : (viaggio.arrivo || '-');
            clone.querySelector('[data-bind="arrivo_sintesi"]').textContent = stringaArrivo;
            clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]').classList.remove('hidden');
        }

        const nomeCompletoPax = `${viaggio.nome_passeggero || ''} ${viaggio.cognome_passeggero || ''}`.trim();
        clone.querySelector('[data-bind="nome_passeggero"]').textContent = nomeCompletoPax || '-';
        
        let telPaxFormattato = viaggio.tel_passeggero || '-';
        if (viaggio.tel_passeggero && window.intlTelInputUtils) {
            telPaxFormattato = window.intlTelInputUtils.formatNumber(viaggio.tel_passeggero, null, window.intlTelInputUtils.numberFormat.INTERNATIONAL);
        }
        clone.querySelector('[data-bind="tel_passeggero"]').textContent = telPaxFormattato;

        if (viaggio.chk_referente && (viaggio.nome_referente || viaggio.tel_referente)) {
            clone.querySelector('[data-bind-container="referente_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="nome_referente"]').textContent = viaggio.nome_referente || '-';
            
            let telRefFormattato = viaggio.tel_referente || '-';
            if (viaggio.tel_referente && window.intlTelInputUtils) {
                telRefFormattato = window.intlTelInputUtils.formatNumber(viaggio.tel_referente, null, window.intlTelInputUtils.numberFormat.INTERNATIONAL);
            }
            clone.querySelector('[data-bind="tel_referente"]').textContent = telRefFormattato;
        }

        clone.querySelector('[data-bind="tipo_servizio_full"]').textContent = tipoServizioLeggibile;
        if (viaggio.tipo_servizio === 'DISPOSIZIONE') {
            clone.querySelector('[data-bind-container="durata_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="durata"]').textContent = viaggio.ore ? `${viaggio.ore} Ore` : '-';
        }
        clone.querySelector('[data-bind="vettura_full"]').textContent = vetturaPulita;
        clone.querySelector('[data-bind="data_ora_dettaglio"]').textContent = `${dataEstesa} alle ore ${viaggio.ora_partenza}`;

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        const apriNavigatore = (indirizzo) => {
            if (isMobile) {
                window.location.href = `geo:0,0?q=${encodeURIComponent(indirizzo)}`;
            } else {
                window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(indirizzo)}`, '_blank');
            }
        };

        const spanPartenza = clone.querySelector('[data-bind="partenza_full"]');
        if (viaggio.partenza) {
            spanPartenza.textContent = viaggio.partenza;
            spanPartenza.classList.add('link-navigatore');
            spanPartenza.onclick = function(e) {
                e.stopPropagation();
                apriNavigatore(viaggio.partenza);
            };
        } else {
            spanPartenza.textContent = '-';
        }

        if (viaggio.tipo_servizio === 'TRANSFER') {
            clone.querySelector('[data-bind-container="arrivo_full_block"]').classList.remove('hidden');
            const spanArrivo = clone.querySelector('[data-bind="arrivo_full"]');
            if (viaggio.arrivo) {
                spanArrivo.textContent = viaggio.arrivo;
                spanArrivo.classList.add('link-navigatore');
                spanArrivo.onclick = function(e) {
                    e.stopPropagation();
                    apriNavigatore(viaggio.arrivo);
                };
            } else {
                spanArrivo.textContent = '-';
            }
        } else {
            clone.querySelector('[data-bind-container="itinerario_previsto_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="itinerario_previsto"]').textContent = viaggio.itinerario_previsto || '-';
        }

        if (viaggio.chk_hub && viaggio.info_trasporto) {
            clone.querySelector('[data-bind-container="hub_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="info_trasporto"]').textContent = viaggio.info_trasporto;
        }

        const numPax = viaggio.passeggeri || 1;
        clone.querySelector('[data-bind="pax"]').textContent = numPax + (numPax === 1 ? ' Passeggero' : ' Passeggeri');
        
        const numGrandi = viaggio.bagagli_grandi || 0;
        clone.querySelector('[data-bind="grandi"]').textContent = numGrandi + (numGrandi === 1 ? ' Valigia Grande' : ' Valigie Grandi');
        
        clone.querySelector('[data-bind="mano"]').textContent = viaggio.bagagli_mano || 0;
        clone.querySelector('[data-bind="note_servizio"]').textContent = viaggio.note_servizio || 'Nessuna nota';

        clone.querySelector('[data-bind="codice_prenotazione_dettaglio"]').textContent = viaggio.codice_prenotazione;
        clone.querySelector('[data-bind="prezzo_dettaglio"]').textContent = `${viaggio.prezzo_totale.toFixed(2).replace('.', ',')} €`;

        const msgStatoCorsa = clone.querySelector('[data-bind="msg_stato_corsa"]');
        if (msgStatoCorsa) {
            msgStatoCorsa.id = `msg_corsa_${viaggio.codice_prenotazione}`;
        }

        const btnAccetta = clone.querySelector('[data-bind-action="accetta"]');
        btnAccetta.onclick = function(e) { accettaCorsa(viaggio.codice_prenotazione, e.currentTarget); };

        listaCard.appendChild(clone);
    };

    if (modoFiltroBacheca === 'scadenza') {
        if (richiesteUrgenti.length === 0) {
            listaCard.innerHTML = '<div class="messaggio-stato-bacheca">Nessuna richiesta in scadenza.</div>';
            return;
        }
        const urgentiOrdinate = [...richiesteUrgenti].sort((a, b) => {
            const scadA = a.scadenza_attesa ? new Date(a.scadenza_attesa).getTime() : Number.MAX_SAFE_INTEGER;
            const scadB = b.scadenza_attesa ? new Date(b.scadenza_attesa).getTime() : Number.MAX_SAFE_INTEGER;
            return scadA - scadB;
        });
        urgentiOrdinate.forEach(v => {
            const isNuova = !!(v.created_at && new Date(v.created_at) > ultimoAccesso);
            renderizzaCard(v, isNuova);
        });
        return;
    }

    if (modoFiltroBacheca === 'data') {
        if (richiesteDelGiorno.length === 0) {
            listaCard.innerHTML = '<div class="messaggio-stato-bacheca">Nessuna richiesta aperta per questa data.</div>';
            return;
        }
        richiesteDelGiorno.forEach(v => {
            const isNuova = !!(v.created_at && new Date(v.created_at) > ultimoAccesso);
            renderizzaCard(v, isNuova);
        });
        return;
    }

    if (richiesteNuove.length > 0) {
        richiesteNuove.forEach(v => renderizzaCard(v, true));
        if (richiesteVecchie.length > 0) {
            const separatore = document.createElement('div');
            separatore.className = 'separatore-bacheca';
            separatore.innerHTML = '<span>Richieste già viste</span>';
            listaCard.appendChild(separatore);
        }
    }
    
    richiesteVecchie.forEach(v => renderizzaCard(v, false));
}

async function segnaBachecaComeLetta(skipReload = false) {
    const token = localStorage.getItem('driverbutler_auth_token');
    if (!token) return;
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    
    const barraLette = document.getElementById('bottom_bar_bacheca');
    if (barraLette) {
        barraLette.classList.add('hidden');
        document.body.classList.remove('bacheca-barra-attiva');
    }

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const userData = await userRes.json();
        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        const idPartnerTarget = contesto ? contesto.idPartnerAzienda : userData.id;

        await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ ultimo_accesso_bacheca: new Date().toISOString() })
        });

        if (!skipReload) {
            caricaBachecaRichieste();
        }
    } catch (e) {
        console.error("Errore salvataggio data accesso:", e);
    }
}

function aggiornaBadgeMenu(numero) {
    const linkBacheca = document.getElementById('link_menu_bacheca');
    if (linkBacheca) {
        const testoBase = 'Bacheca Richieste';
        if (numero > 0) {
            linkBacheca.innerHTML = `<span>${testoBase}</span> <span class="badge-menu-nuove">NUOVE</span>`;
        } else {
            linkBacheca.innerHTML = `<span>${testoBase}</span>`;
        }
        linkBacheca.classList.remove('hidden');
    }
}

function mostraModaleEsito(titolo, messaggio) {
    let overlay = document.getElementById('modale_esito_corsa');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_esito_corsa';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">${titolo}</h3>
            <p class="modale-testo">${messaggio}</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button id="btn_ok_esito" class="btn-modale-bianco">OK</button>
            </div>
        </div>
    `;
    
    overlay.classList.remove('hidden');
    
    document.getElementById('btn_ok_esito').onclick = function() {
        overlay.classList.add('hidden');
    };
}

async function recuperaConducentiAbilitatiAzienda(token, idPartnerAzienda) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const [partnerRes, dipRes] = await Promise.all([
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerAzienda}&select=id_partner,codice_partner,nome,cognome,abilitato_guida,sospeso_fino_a,bloccato_definitivo`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        }),
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerAzienda}&stato_attivo=eq.true&email_verificata=eq.true&select=id_dipendente,codice_dipendente,nome,cognome,ruolo,abilitato_guida,sospeso_fino_a,bloccato_definitivo`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        })
    ]);

    const partnerData = partnerRes.ok ? await partnerRes.json() : [];
    const dipData = dipRes.ok ? await dipRes.json() : [];
    const partner = partnerData.length > 0 ? partnerData[0] : null;

    const isConducenteSospeso = (rec) => {
        if (!rec) return false;
        if (rec.bloccato_definitivo === true) return true;
        if (rec.sospeso_fino_a && new Date(rec.sospeso_fino_a) > new Date()) return true;
        return false;
    };

    const conducenti = dipData
        .filter(d => (d.ruolo === 'AUTISTA' || (d.ruolo === 'OPERATIVO' && d.abilitato_guida === true)) && !isConducenteSospeso(d))
        .map(d => ({
            tipo: 'dipendente',
            codice: d.codice_dipendente,
            id_dipendente: d.id_dipendente,
            nome: d.nome || '',
            cognome: d.cognome || '',
            label: `${d.cognome || ''} ${d.nome || ''}`.trim()
        }));

    if (partner && partner.abilitato_guida !== false && !isConducenteSospeso(partner)) {
        const labelPrt = `${partner.cognome || ''} ${partner.nome || ''}`.trim();
        conducenti.push({
            tipo: 'partner',
            codice: partner.codice_partner,
            id_dipendente: null,
            nome: partner.nome || '',
            cognome: partner.cognome || '',
            label: labelPrt || partner.codice_partner
        });
    }

    conducenti.sort((a, b) => {
        const cmpCognome = (a.cognome || '').localeCompare(b.cognome || '', 'it', { sensitivity: 'base' });
        if (cmpCognome !== 0) return cmpCognome;
        return (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' });
    });

    return conducenti;
}

async function accettaCorsa(codice, bottone) {
    const idMsgCorsa = `msg_corsa_${codice}`;
    if (bottone) {
        bottone.disabled = true;
    }
    mostraMessaggioBottone(idMsgCorsa, "Verifica in corso...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Errore sessione utente");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Errore recupero codice partner");
        const codicePartner = contesto.codicePartnerAzienda;
        const idPartnerTarget = contesto.idPartnerAzienda;

        const [conducentiAbilitati, flottaRes, corsaRes] = await Promise.all([
            recuperaConducentiAbilitatiAzienda(token, idPartnerTarget),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codice)}&select=vettura_selezionata,passeggeri`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);

        const tuttiVeicoli = flottaRes.ok ? await flottaRes.json() : [];
        const corsaInfoArr = corsaRes.ok ? await corsaRes.json() : [];
        const corsaInfo = corsaInfoArr.length > 0 ? corsaInfoArr[0] : null;

        const veicoliCompatibili = corsaInfo
            ? tuttiVeicoli.filter(v => isVeicoloCompatibileServizio(v, corsaInfo))
            : [];

        let veicoloAuto = null;
        let conducenteAuto = null;

        if (veicoliCompatibili.length === 1) {
            const vUnico = veicoliCompatibili[0];
            if (vUnico.codice_conducente_fisso) {
                const condFisso = conducentiAbilitati.find(c => c.codice === vUnico.codice_conducente_fisso);
                if (condFisso) {
                    veicoloAuto = vUnico;
                    conducenteAuto = condFisso;
                }
            } else if (conducentiAbilitati.length === 1) {
                veicoloAuto = vUnico;
                conducenteAuto = conducentiAbilitati[0];
            }
        }

        const payloadAccettazione = (veicoloAuto && conducenteAuto)
            ? {
                stato: "ASSEGNATO",
                codice_partner_assegnato: codicePartner,
                id_partner: idPartnerTarget,
                targa_assegnata: veicoloAuto.targa,
                modello_veicolo_assegnato: veicoloAuto.modello,
                codice_autista_assegnato: conducenteAuto.codice,
                id_dipendente: conducenteAuto.id_dipendente
            }
            : {
                stato: "CONFERMATO",
                codice_partner_assegnato: codicePartner,
                id_partner: idPartnerTarget,
                targa_assegnata: null,
                modello_veicolo_assegnato: null,
                codice_autista_assegnato: null,
                id_dipendente: null
            };

        const updateRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codice)}&stato=eq.IN_ATTESA`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            },
            body: JSON.stringify(payloadAccettazione)
        });

        if (!updateRes.ok) throw new Error("Errore aggiornamento database");
        
        const datiAggiornati = await updateRes.json();
        
        nascondiMessaggioBottone(idMsgCorsa);

        if (datiAggiornati.length === 0) {
            mostraModaleEsito("Spiacenti", "Il servizio non è più disponibile.");
            if (bottone) {
                bottone.disabled = false;
            }
            caricaBachecaRichieste();
            return;
        }

        if (window._canaleBachecaRealtime) {
            window._canaleBachecaRealtime.send({
                type: 'broadcast',
                event: 'corsa_acquisita',
                payload: { codice: codice }
            }).catch(() => {});
        }

        mostraModaleEsito("Servizio acquisito", "Ti è stato assegnato con successo, lo trovi nel calendario servizi.");
        
        if (document.getElementById('contenitore_bacheca')) {
            caricaBachecaRichieste();
        }

    } catch (errore) {
        console.error(errore);
        nascondiMessaggioBottone(idMsgCorsa);
        mostraModaleEsito("Errore", "Si è verificato un errore di connessione. Riprova.");
        if (bottone) {
            bottone.disabled = false;
        }
    }
}

function isPushAbilitatoProfiloPartner() {
    const cacheProf = leggiCachePartner('profilo');
    if (cacheProf && cacheProf.contesto) {
        if (cacheProf.contesto.tipoUtente === 'partner' && cacheProf.contesto.partner) {
            return cacheProf.contesto.partner.notifica_push !== false;
        }
        if (cacheProf.contesto.dipendente) {
            return cacheProf.contesto.dipendente.notifica_push !== false;
        }
    }
    return true;
}

function aggiornaVisibilitaBottoneNotificheSidebarPartner() {
    const btnMenu = document.getElementById('btn_attiva_notifiche_sidebar');
    if (!btnMenu || !localStorage.getItem('driverbutler_auth_token')) return;

    if (!("Notification" in window)) {
        btnMenu.classList.add('hidden');
        return;
    }

    const pushAbilitatoProfilo = isPushAbilitatoProfiloPartner();
    if (Notification.permission === "granted" && pushAbilitatoProfilo) {
        btnMenu.classList.add('hidden');
    } else {
        btnMenu.classList.remove('hidden');
    }
}

async function sincronizzaStatoPushDbPartner(attivo, token, userId) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!attivo) {
        const deviceId = localStorage.getItem('driverbutler_device_id');
        const filtroDelete = deviceId
            ? `user_id=eq.${userId}&device_id=eq.${encodeURIComponent(deviceId)}`
            : `user_id=eq.${userId}&ruolo=eq.partner`;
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

async function riattivaNotifichePushRapidoPartner(btnMenu) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token) return;

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) return;
        const userData = await userRes.json();
        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) return;

        const endpointTabella = contesto.tipoUtente === 'partner'
            ? `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${userData.id}`
            : `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${userData.id}`;

        await fetch(endpointTabella, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ notifica_push: true })
        });

        const cacheProf = leggiCachePartner('profilo');
        if (cacheProf && cacheProf.contesto) {
            if (cacheProf.contesto.tipoUtente === 'partner' && cacheProf.contesto.partner) {
                cacheProf.contesto.partner.notifica_push = true;
            } else if (cacheProf.contesto.dipendente) {
                cacheProf.contesto.dipendente.notifica_push = true;
            }
            salvaCachePartner('profilo', cacheProf);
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

function mostraModaleConfermaDisattivazionePushPartner(chkPush) {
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

function mostraModalePushDisabilitatePartner() {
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
                mostraModaleConfermaDisattivazionePushPartner(this);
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
                mostraModalePushDisabilitatePartner();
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

    const pushAbilitatoProfilo = isPushAbilitatoProfiloPartner();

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
                await riattivaNotifichePushRapidoPartner(btnMenu);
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
                    await riattivaNotifichePushRapidoPartner(btnMenu);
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
                        icon: "../logo/icona-pwa-prt.png",
                        badge: "../logo/badge-bianco.png",
                        vibrate: [200, 100, 200]
                    });
                });
            } else {
                new Notification("Notifiche attive", {
                    body: "Perfetto! Riceverai qui gli aggiornamenti in tempo reale da DriverButler.",
                    icon: "../logo/icona-pwa-prt.png",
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
            <p class="modale-testo">Per ricevere le nuove richieste in tempo reale, DriverButler ha bisogno di poterti avvisare. Attualmente le notifiche risultano bloccate dal sistema.<br><br>Per riattivarle, vai nelle impostazioni, cerca l'app DriverButler e consenti le notifiche. Inoltre, assicurati di consentirle anche sui tuoi browser.</p>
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

        const contesto = await recuperaContestoUtentePartner(token, userId);
        let codiceUtente = null;
        if (contesto) {
            codiceUtente = contesto.tipoUtente === 'operativo' && contesto.dipendente
                ? (contesto.dipendente.codice_dipendente || contesto.codicePartnerAzienda)
                : contesto.codicePartnerAzienda;
        }

        const payloadAbbonamento = {
            codice_utente: codiceUtente,
            ruolo: "partner",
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

function innescaNotificaNativa() {
    if ("Notification" in window && Notification.permission === "granted") {
        try {
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then(function(registration) {
                    registration.showNotification("Nuova Corsa Disponibile!", {
                        body: "Controlla la bacheca per i dettagli.",
                        icon: "../logo/icona-pwa-prt.png",
                        vibrate: [200, 100, 200]
                    });
                });
            } else {
                new Notification("Nuova Corsa Disponibile!", {
                    body: "Controlla la bacheca per i dettagli.",
                    icon: "../logo/icona-pwa-prt.png"
                });
            }
        } catch(e) {
            console.error("Errore notifica nativa:", e);
        }
    }
}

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

    let timerRetryBadgeBacheca = null;

    const aggiornaVistaAttivaPartner = () => {
        clearTimeout(timerDebounceBacheca);
        clearTimeout(timerRetryBadgeBacheca);
        timerDebounceBacheca = setTimeout(() => {
            if (document.getElementById('contenitore_bacheca')) {
                caricaBachecaRichieste(true);
            } else {
                if (typeof verificaBadgeBacheca === 'function') verificaBadgeBacheca();
                if (document.getElementById('lista_servizi_calendario')) {
                    caricaServiziCalendario(true);
                } else if (document.getElementById('card_planning')) {
                    caricaDatiPlanning(true, true);
                } else if (document.getElementById('card_turni')) {
                    caricaDatiTurniDb(true);
                } else if (document.getElementById('card_miei_servizi')) {
                    caricaMieiServizi(true);
                } else if (document.getElementById('lista_dipendenti')) {
                    caricaDipendenti();
                } else if (document.getElementById('sezione_elenco_veicoli')) {
                    caricaFlotta();
                }
            }

            if (document.getElementById('contenitore_valutazioni')) {
                caricaPaginaValutazioni(true);
            } else if (typeof verificaBadgeValutazioni === 'function') {
                verificaBadgeValutazioni();
            }

            timerRetryBadgeBacheca = setTimeout(() => {
                if (document.getElementById('contenitore_bacheca')) {
                    caricaBachecaRichieste(true);
                } else if (typeof verificaBadgeBacheca === 'function') {
                    verificaBadgeBacheca();
                }
            }, 1500);
        }, 400);
    };

    const canaleBacheca = clientSupa.channel('bacheca-globale')
        .on('broadcast', { event: 'corsa_acquisita' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'prenotazioni' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'dipendenti' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'partner' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'veicoli_flotta' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'valutazioni_servizi' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pianificazioni_turni' }, aggiornaVistaAttivaPartner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'eccezioni_turni' }, aggiornaVistaAttivaPartner)
        .subscribe();

    window._canaleBachecaRealtime = canaleBacheca;
}

document.addEventListener("DOMContentLoaded", function() {
    setTimeout(inizializzaSupabaseRealtimeGlobale, 1500);
});

async function verificaBadgeBacheca() {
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

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) return;
        const idPartnerTarget = contesto.idPartnerAzienda;

        const partnerRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}&select=ultimo_accesso_bacheca`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        let ultimoAccesso = 0;
        if (partnerRes.ok) {
            const partnerData = await partnerRes.json();
            if (partnerData && partnerData.length > 0) {
                ultimoAccesso = new Date(partnerData[0].ultimo_accesso_bacheca || 0);
            }
        }

        const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_corse_disponibili", {
            method: "POST",
            headers: { 
                "apikey": chiaveAnon, 
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ p_id_partner: idPartnerTarget })
        });
        
        if (res.ok) {
            const viaggiAttesa = await res.json();
            if (viaggiAttesa && viaggiAttesa.length > 0) {
                const nuove = viaggiAttesa.filter(v => new Date(v.created_at) > ultimoAccesso);
                aggiornaBadgeMenu(nuove.length);
            } else {
                aggiornaBadgeMenu(0);
            }
        }
    } catch (e) {
        console.error("Errore lettura stato bacheca:", e);
    }
}

function azzeraNotifichePWA() {
    if ('clearAppBadge' in navigator) {
        navigator.clearAppBadge().catch(() => {});
    }
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(registration => {
            registration.getNotifications().then(notifiche => {
                notifiche.forEach(notifica => {
                    if (notifica.tag && (notifica.tag === 'driverbutler-notifiche' || notifica.tag.startsWith('driverbutler-sollecito') || notifica.tag.startsWith('driverbutler-promemoria'))) {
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
            
            if (document.getElementById('contenitore_bacheca')) {
                caricaBachecaRichieste(true);
            } else if (document.getElementById('lista_servizi_calendario')) {
                caricaServiziCalendario(true);
            } else if (document.getElementById('card_miei_servizi')) {
                caricaMieiServizi(true);
            } else if (document.getElementById('contenitore_valutazioni')) {
                caricaPaginaValutazioni(true);
            } else {
                if (typeof verificaBadgeBacheca === 'function') verificaBadgeBacheca();
                if (typeof verificaBadgeValutazioni === 'function') verificaBadgeValutazioni();
            }
        }
    }
});

window.addEventListener('focus', azzeraNotifichePWA);
window.addEventListener('load', azzeraNotifichePWA);

const MINUTI_CUSCINETTO_OPERATIVO = 30;
let dataCalendarioAttuale = new Date();
let schedaCalendarioAttiva = 'attivi';
let codiceCorsaTargetCalendario = null;

function oraInMinutiOperativi(oraStr) {
    if (!oraStr) return 0;
    const parti = String(oraStr).split(':').map(Number);
    return ((parti[0] || 0) * 60) + (parti[1] || 0);
}

function minutiInOraOperativi(minutiTotali) {
    const mod = ((Math.round(minutiTotali) % 1440) + 1440) % 1440;
    const h = String(Math.floor(mod / 60)).padStart(2, '0');
    const m = String(mod % 60).padStart(2, '0');
    return `${h}:${m}`;
}

function getOraFineServizio(servizio) {
    if (servizio && servizio.ora_fine_stimata) {
        const raw = String(servizio.ora_fine_stimata).slice(0, 5);
        return raw === '24:00' ? '00:00' : raw;
    }
    const minInizio = oraInMinutiOperativi(servizio ? servizio.ora_partenza : '00:00');
    const durata = servizio && servizio.durata_stimata_minuti
        ? Number(servizio.durata_stimata_minuti)
        : (servizio && servizio.tipo_servizio === 'DISPOSIZIONE' ? (Number(servizio.ore || 3) * 60) : 60);
    return minutiInOraOperativi(minInizio + durata);
}

function getMinutiFineContinuo(oraInizioStr, oraFineStr) {
    const minInizio = oraInMinutiOperativi(oraInizioStr);
    let minFine = oraInMinutiOperativi(oraFineStr);
    if (minFine <= minInizio) {
        minFine += 1440;
    }
    return minFine;
}

function verificaConflittoServizioOperativo(servizioTarget, listaServiziGiorno, codiceAutistaTest, targaTest) {
    const inizioA = oraInMinutiOperativi(servizioTarget.ora_partenza);
    const fineA = getMinutiFineContinuo(servizioTarget.ora_partenza, getOraFineServizio(servizioTarget)) + MINUTI_CUSCINETTO_OPERATIVO;

    for (const s of (listaServiziGiorno || [])) {
        if (s.codice_prenotazione === servizioTarget.codice_prenotazione) continue;
        if (['ANNULLATO', 'NO_SHOW'].includes(s.stato)) continue;
        if (!s.codice_autista_assegnato || !s.targa_assegnata) continue;

        const matchAutista = codiceAutistaTest && s.codice_autista_assegnato === codiceAutistaTest;
        const matchVeicolo = targaTest && s.targa_assegnata === targaTest;
        if (!matchAutista && !matchVeicolo) continue;

        const inizioB = oraInMinutiOperativi(s.ora_partenza);
        const fineB = getMinutiFineContinuo(s.ora_partenza, getOraFineServizio(s)) + MINUTI_CUSCINETTO_OPERATIVO;

        if (inizioA < fineB && fineA > inizioB) {
            return {
                conflitto: true,
                servizio: s,
                motivo: matchAutista && matchVeicolo ? 'entrambi' : (matchAutista ? 'autista' : 'veicolo')
            };
        }
    }
    return { conflitto: false };
}

function apriModaleConflittoOperativo(testo, onConferma, onAnnulla) {
    let overlay = document.getElementById('modale_conflitto_orario');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conflitto_orario';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Attenzione: Conflitto Orario</h3>
                <p class="modale-testo" id="testo_modale_conflitto_orario"></p>
                <div class="modale-bottoni-container">
                    <button type="button" id="btn_conflitto_orario_no" class="btn-modale-bianco">NO</button>
                    <button type="button" id="btn_conflitto_orario_si" class="btn-modale-bianco">SI</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    document.getElementById('testo_modale_conflitto_orario').textContent = testo;
    overlay.classList.remove('hidden');

    document.getElementById('btn_conflitto_orario_no').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onAnnulla === 'function') onAnnulla();
    };

    document.getElementById('btn_conflitto_orario_si').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onConferma === 'function') onConferma();
    };
}

function formattaDataIsoLocale(dt) {
    const anno = dt.getFullYear();
    const mese = String(dt.getMonth() + 1).padStart(2, '0');
    const giorno = String(dt.getDate()).padStart(2, '0');
    return `${anno}-${mese}-${giorno}`;
}

async function aggiornaContatoreBachecaPerData(dataIso, badgeId) {
    const badgeEl = document.getElementById(badgeId);
    if (!badgeEl) return;
    const token = localStorage.getItem('driverbutler_auth_token');
    if (!token) return;
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) return;
        const userData = await userRes.json();
        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) return;

        const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_corse_disponibili", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ p_id_partner: contesto.idPartnerAzienda })
        });
        if (!res.ok) return;
        const corse = await res.json();
        const countGiorno = (corse || []).filter(c => c.data_partenza === dataIso).length;
        if (countGiorno > 0) {
            badgeEl.textContent = String(countGiorno);
            badgeEl.classList.remove('hidden');
        } else {
            badgeEl.classList.add('hidden');
        }
    } catch (e) {}
}

function inizializzaCalendario() {
    const parametriUrl = new URLSearchParams(window.location.search);
    const dataParam = parametriUrl.get('data');
    const tabParam = parametriUrl.get('tab');
    const codiceParam = parametriUrl.get('codice');

    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) {
        const partiData = dataParam.split('-');
        dataCalendarioAttuale = new Date(parseInt(partiData[0], 10), parseInt(partiData[1], 10) - 1, parseInt(partiData[2], 10));
    }
    if (tabParam === 'annullati' || tabParam === 'completati') {
        schedaCalendarioAttiva = tabParam;
    }
    if (codiceParam) {
        codiceCorsaTargetCalendario = codiceParam;
    }

    aggiornaUISelezioneData();

    const btnPrec = document.getElementById('btn_giorno_prec');
    const btnSucc = document.getElementById('btn_giorno_succ');
    const inputData = document.getElementById('input_data_calendario');
    const btnVaiPlanning = document.getElementById('btn_cal_vai_planning');
    const btnVaiBacheca = document.getElementById('btn_cal_vai_bacheca');

    if (btnPrec) {
        btnPrec.addEventListener('click', () => {
            dataCalendarioAttuale.setDate(dataCalendarioAttuale.getDate() - 1);
            aggiornaUISelezioneData();
            caricaServiziCalendario();
        });
    }

    if (btnSucc) {
        btnSucc.addEventListener('click', () => {
            dataCalendarioAttuale.setDate(dataCalendarioAttuale.getDate() + 1);
            aggiornaUISelezioneData();
            caricaServiziCalendario();
        });
    }

    if (inputData) {
        inputData.addEventListener('change', (e) => {
            if (e.target.value) {
                const parti = e.target.value.split('-');
                dataCalendarioAttuale = new Date(parseInt(parti[0], 10), parseInt(parti[1], 10) - 1, parseInt(parti[2], 10));
                aggiornaUISelezioneData();
                caricaServiziCalendario();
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

    if (btnVaiPlanning) {
        btnVaiPlanning.addEventListener('click', () => {
            const dataIso = formattaDataIsoLocale(dataCalendarioAttuale);
            window.location.href = `planning_prt.html?data=${encodeURIComponent(dataIso)}`;
        });
    }

    if (btnVaiBacheca) {
        btnVaiBacheca.addEventListener('click', () => {
            const dataIso = formattaDataIsoLocale(dataCalendarioAttuale);
            window.location.href = `bacheca_prt.html?tab=data&data=${encodeURIComponent(dataIso)}`;
        });
    }

    caricaServiziCalendario();
}

function aggiornaUISelezioneData() {
    const testoData = document.getElementById('testo_data_selezionata');
    const inputData = document.getElementById('input_data_calendario');

    if (!testoData || !inputData) return;

    const dataIso = formattaDataIsoLocale(dataCalendarioAttuale);
    inputData.value = dataIso;

    const opzioni = { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' };
    testoData.textContent = dataCalendarioAttuale.toLocaleDateString('it-IT', opzioni);

    aggiornaContatoreBachecaPerData(dataIso, 'badge_cal_bacheca_data');
}

function isVeicoloCompatibileServizio(veicolo, servizio) {
    if (!veicolo || veicolo.disponibile === false) return false;
    if (veicolo.modello !== servizio.vettura_selezionata) return false;
    if (veicolo.modello === 'CLASSE V' && (veicolo.posti || 0) < (servizio.passeggeri || 1)) {
        return false;
    }
    return true;
}

function renderizzaElencoCalendario(contenitore, serviziTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti = {}, veicoliFlotta = []) {
    const listaTotali = Array.isArray(serviziTotali) ? serviziTotali : [];
    const listaVeicoli = Array.isArray(veicoliFlotta) ? veicoliFlotta : [];
    const serviziAttivi = listaTotali.filter(s => !['COMPLETATO', 'NO_SHOW', 'ANNULLATO'].includes(s.stato));
    const serviziCompletati = listaTotali.filter(s => ['COMPLETATO', 'NO_SHOW'].includes(s.stato));
    const serviziAnnullati = listaTotali.filter(s => s.stato === 'ANNULLATO');

    const boxFiltroCal = document.getElementById('box_filtro_calendario');
    const btnCalAttivi = document.getElementById('btn_cal_attivi');
    const btnCalCompletati = document.getElementById('btn_cal_completati');
    const btnCalAnnullati = document.getElementById('btn_cal_annullati');
    const voceCalAttivi = document.getElementById('voce_cal_attivi');
    const voceCalCompletati = document.getElementById('voce_cal_completati');
    const voceCalAnnullati = document.getElementById('voce_cal_annullati');

    if (boxFiltroCal) {
        boxFiltroCal.classList.remove('hidden');
        if (voceCalAttivi) {
            voceCalAttivi.textContent = `Attivi (${serviziAttivi.length})`;
            voceCalAttivi.classList.toggle('attivo', schedaCalendarioAttiva === 'attivi');
        }
        if (voceCalCompletati) {
            voceCalCompletati.textContent = `Completati (${serviziCompletati.length})`;
            voceCalCompletati.classList.toggle('attivo', schedaCalendarioAttiva === 'completati');
        }
        if (voceCalAnnullati) {
            voceCalAnnullati.textContent = `Annullati (${serviziAnnullati.length})`;
            voceCalAnnullati.classList.toggle('attivo', schedaCalendarioAttiva === 'annullati');
        }
        if (btnCalAttivi) {
            btnCalAttivi.onclick = function() {
                this.blur();
                schedaCalendarioAttiva = 'attivi';
                renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli);
            };
        }
        if (btnCalCompletati) {
            btnCalCompletati.onclick = function() {
                this.blur();
                schedaCalendarioAttiva = 'completati';
                renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli);
            };
        }
        if (btnCalAnnullati) {
            btnCalAnnullati.onclick = function() {
                this.blur();
                schedaCalendarioAttiva = 'annullati';
                renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli);
            };
        }
    }

    let codiciAperti = [];
    contenitore.querySelectorAll('.card-bacheca-minimal.aperta').forEach(card => {
        const spanCodice = card.querySelector('[data-bind="codice_prenotazione_dettaglio"]');
        if (spanCodice) codiciAperti.push(spanCodice.textContent);
    });

    if (codiceCorsaTargetCalendario && !codiciAperti.includes(codiceCorsaTargetCalendario)) {
        codiciAperti.push(codiceCorsaTargetCalendario);
    }

    contenitore.innerHTML = '';

    let servizi = serviziAttivi;
    let msgVuotoCal = 'Nessun servizio attivo in questa data.';
    if (schedaCalendarioAttiva === 'completati') {
        servizi = serviziCompletati;
        msgVuotoCal = 'Nessun servizio completato in questa data.';
    } else if (schedaCalendarioAttiva === 'annullati') {
        servizi = serviziAnnullati;
        msgVuotoCal = 'Nessun servizio annullato in questa data.';
    }

    if (servizi.length === 0) {
        contenitore.innerHTML = `<div class="msg-caricamento">${msgVuotoCal}</div>`;
        return;
    }

    const template = document.getElementById('template_calendario_card');
    if (!template) return;

    const oggiItalia = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    const targheImpegnateDaSospesiOggi = new Set();
    if (dataQuery === oggiItalia) {
        const codiciAttiviSet = new Set(conducentiDisponibili.map(c => c.codice));
        serviziAttivi.forEach(s => {
            if (s.targa_assegnata && s.codice_autista_assegnato && !codiciAttiviSet.has(s.codice_autista_assegnato)) {
                targheImpegnateDaSospesiOggi.add(s.targa_assegnata);
            }
        });
    }

    const mappaVeicoloPerAutistaFisso = {};
    listaVeicoli.forEach(v => {
        if (v.codice_conducente_fisso) {
            mappaVeicoloPerAutistaFisso[v.codice_conducente_fisso] = v;
        }
    });

    const statiOperativiCal = {
        ASSEGNATO: 'ASSEGNATO',
        IN_STRADA: 'IN STRADA',
        SUL_POSTO: 'SUL POSTO',
        A_BORDO: 'A BORDO',
        COMPLETATO: 'COMPLETATO',
        NO_SHOW: 'NO-SHOW'
    };

    let elementoScrollTarget = null;

    servizi.forEach(servizio => {
        const isAnnullato = servizio.stato === 'ANNULLATO';
        const isNoShow = servizio.stato === 'NO_SHOW';
        const isAssegnato = !!statiOperativiCal[servizio.stato] && !!servizio.codice_autista_assegnato && !!servizio.targa_assegnata;
        const oraFineCorrente = getOraFineServizio(servizio);
        
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');
        card.id = `cal_card_${servizio.codice_prenotazione}`;

        if (codiciAperti.includes(servizio.codice_prenotazione)) {
            card.classList.add('aperta');
        }
        if (codiceCorsaTargetCalendario === servizio.codice_prenotazione) {
            elementoScrollTarget = card;
        }

        clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
            card.classList.toggle('aperta');
        };

        const tipoServizioStr = servizio.tipo_servizio === 'TRANSFER' ? 'TRANSFER' : 'DISPOSIZIONE';
        const vetturaPulita = servizio.vettura_selezionata || '';
        const spanIntestazione = clone.querySelector('[data-bind="intestazione_unificata"]');
        spanIntestazione.textContent = `${servizio.ora_partenza} (fine ${oraFineCorrente}) - ${tipoServizioStr} - ${vetturaPulita}`;

        if (isAnnullato || isNoShow) {
            spanIntestazione.classList.remove('bacheca-data-evidenziata');
            spanIntestazione.classList.add('bacheca-data-scadenza');
        }

        const badgeStato = clone.querySelector('[data-bind="badge_stato"]');
        if (isAnnullato) {
            badgeStato.textContent = 'ANNULLATO';
            badgeStato.classList.add('cal-stato-da-assegnare');
        } else if (isNoShow) {
            badgeStato.textContent = 'NO-SHOW';
            badgeStato.classList.add('cal-stato-da-assegnare');
        } else if (servizio.stato === 'COMPLETATO') {
            badgeStato.textContent = 'COMPLETATO';
            badgeStato.classList.add('cal-stato-da-assegnare');
        } else if (isAssegnato) {
            badgeStato.textContent = statiOperativiCal[servizio.stato];
            badgeStato.classList.add('cal-stato-assegnare');
        } else {
            badgeStato.textContent = 'DA ASSEGNARE';
            badgeStato.classList.add('cal-stato-da-assegnare');
        }

        let stringaPartenza = (servizio.partenza_citta && servizio.partenza_via) ? `${servizio.partenza_citta}, ${servizio.partenza_via}` : (servizio.partenza || '-');
        clone.querySelector('[data-bind="partenza_sintesi"]').textContent = stringaPartenza;

        if (servizio.tipo_servizio === 'TRANSFER') {
            let stringaArrivo = (servizio.arrivo_citta && servizio.arrivo_via) ? `${servizio.arrivo_citta}, ${servizio.arrivo_via}` : (servizio.arrivo || '-');
            clone.querySelector('[data-bind="arrivo_sintesi"]').textContent = stringaArrivo;
            clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]').classList.remove('hidden');
        }

        const nomeCompletoPaxCal = `${servizio.nome_passeggero || ''} ${servizio.cognome_passeggero || ''}`.trim();
        clone.querySelector('[data-bind="pax_sintesi"]').textContent = nomeCompletoPaxCal || '-';

        clone.querySelector('[data-bind="nome_passeggero"]').textContent = nomeCompletoPaxCal || '-';
        clone.querySelector('[data-bind="tel_passeggero"]').textContent = servizio.tel_passeggero || '-';
        
        if (servizio.chk_referente && (servizio.nome_referente || servizio.tel_referente)) {
            clone.querySelector('[data-bind-container="referente_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="nome_referente"]').textContent = servizio.nome_referente || '-';
            clone.querySelector('[data-bind="tel_referente"]').textContent = servizio.tel_referente || '-';
        }

        clone.querySelector('[data-bind="tipo_servizio_full"]').textContent = tipoServizioStr;
        if (servizio.tipo_servizio === 'DISPOSIZIONE') {
            clone.querySelector('[data-bind-container="durata_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="durata"]').textContent = servizio.ore ? `${servizio.ore} Ore` : '-';
        }
        clone.querySelector('[data-bind="vettura_full"]').textContent = vetturaPulita;
        
        let dataEstesa = dataQuery;
        if (servizio.data_partenza) {
            const parti = servizio.data_partenza.split('-');
            if (parti.length === 3) {
                dataEstesa = `${parti[2]}/${parti[1]}/${parti[0]}`;
            }
        }
        clone.querySelector('[data-bind="data_ora_dettaglio"]').textContent = `${dataEstesa} alle ore ${servizio.ora_partenza}`;

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        const apriNavigatore = (indirizzo) => {
            if (isMobile) {
                window.location.href = `geo:0,0?q=${encodeURIComponent(indirizzo)}`;
            } else {
                window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(indirizzo)}`, '_blank');
            }
        };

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
            
            const importoFormattato = servizio.prezzo_totale ? servizio.prezzo_totale.toFixed(2).replace('.', ',') : '0,00';

            if (isAnnullato) {
                const bloccoAnnullamento = clone.querySelector('[data-bind-container="dettagli_annullamento_block"]');
                if (bloccoAnnullamento) bloccoAnnullamento.classList.remove('hidden');

                const elMotivoCal = clone.querySelector('[data-bind="motivo_annullamento_cal"]');
                if (elMotivoCal) {
                    const mappaMotiviCal = {
                        SCADENZA_AUTOMATICA: 'Scadenza automatica senza presa in carico',
                        ANNULLATO_AUTISTA_NON_ASSEGNATO: 'Annullato per autista non assegnato (rimborso integrale emesso)',
                        ANNULLATO_SERVIZIO_NON_AVVIATO: 'Annullato per servizio non avviato (rimborso integrale emesso)',
                        ANNULLATO_PICKUP_NON_RAGGIUNTO: 'Annullato per pickup non raggiunto (rimborso integrale emesso)',
                        ANNULLATO_SERVIZIO_NON_CONFERMATO_A_BORDO: 'Annullato per servizio non confermato a bordo (rimborso integrale emesso)'
                    };
                    elMotivoCal.textContent = mappaMotiviCal[servizio.motivo_annullamento] || 'Annullato dal passeggero';
                }

                let testoDataCanc = '-';
                if (servizio.data_ora_cancellazione) {
                    const dtCanc = new Date(servizio.data_ora_cancellazione);
                    if (!isNaN(dtCanc.getTime())) {
                        const dataStr = dtCanc.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' });
                        const oraStr = dtCanc.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
                        testoDataCanc = `${dataStr} alle ore ${oraStr}`;
                    }
                }
                const elDataCanc = clone.querySelector('[data-bind="data_ora_cancellazione"]');
                if (elDataCanc) elDataCanc.textContent = testoDataCanc;

                const percPenale = parseInt(servizio.penale_percentuale, 10) || 0;
                const impPenale = servizio.importo_penale ? parseFloat(servizio.importo_penale) : 0;
                const impPenaleFormattato = impPenale.toFixed(2).replace('.', ',');

                const elPenale = clone.querySelector('[data-bind="penale_annullamento"]');
                if (elPenale) {
                    elPenale.textContent = percPenale > 0
                        ? `${percPenale}% (su ${importoFormattato} €)`
                        : `Nessuna penale (importo servizio ${importoFormattato} €)`;
                }

                clone.querySelector('[data-bind="prezzo_dettaglio"]').textContent = `${impPenaleFormattato} €`;
            } else {
                if (isNoShow) {
                    const bloccoNoShow = clone.querySelector('[data-bind-container="dettagli_noshow_block"]');
                    if (bloccoNoShow) bloccoNoShow.classList.remove('hidden');

                    let testoDataNoShowCal = '-';
                    if (servizio.ts_no_show) {
                        const dtNsCal = new Date(servizio.ts_no_show);
                        if (!isNaN(dtNsCal.getTime())) {
                            const dataNsStr = dtNsCal.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' });
                            const oraNsStr = dtNsCal.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
                            testoDataNoShowCal = `${dataNsStr} alle ore ${oraNsStr}`;
                        }
                    }
                    const elDataNsCal = clone.querySelector('[data-bind="data_ora_noshow_cal"]');
                    if (elDataNsCal) elDataNsCal.textContent = testoDataNoShowCal;

                    const elAddNsCal = clone.querySelector('[data-bind="addebito_noshow_cal"]');
                    if (elAddNsCal) elAddNsCal.textContent = `100% (su ${importoFormattato} €)`;
                }
                clone.querySelector('[data-bind="prezzo_dettaglio"]').textContent = `${importoFormattato} €`;
            }

        const servizioBloccato = ['ANNULLATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO', 'COMPLETATO', 'NO_SHOW'].includes(servizio.stato);

        const btnFineMeno = clone.querySelector('[data-bind-action="fine_meno_15"]');
        const btnFinePiu = clone.querySelector('[data-bind-action="fine_piu_15"]');
        const inputOraFine = clone.querySelector('[data-bind="input_ora_fine"]');
        const notaCuscinetto = clone.querySelector('[data-bind="nota_cuscinetto"]');

        const aggiornaTestoCuscinetto = (oraFineVal) => {
            if (!notaCuscinetto) return;
            const minInizio = oraInMinutiOperativi(servizio.ora_partenza);
            const minFineCont = getMinutiFineContinuo(servizio.ora_partenza, oraFineVal);
            const minMargineCont = minFineCont + MINUTI_CUSCINETTO_OPERATIVO;
            const fineConMargine = minutiInOraOperativi(minMargineCont);
            const suffissoGiornoSucc = minMargineCont >= 1440 ? ' (giorno succ.)' : '';
            notaCuscinetto.textContent = `Impegno nel Planning: ${servizio.ora_partenza} – ${fineConMargine}${suffissoGiornoSucc} (inclusi 30 min cuscinetto)`;
        };

        if (inputOraFine) {
            inputOraFine.value = oraFineCorrente;
            inputOraFine.disabled = servizioBloccato;
            aggiornaTestoCuscinetto(oraFineCorrente);

            const eseguiSalvataggioDurataMinuti = async (durataClamped, oraFinePulita) => {
                if (btnFineMeno) btnFineMeno.disabled = true;
                if (btnFinePiu) btnFinePiu.disabled = true;
                inputOraFine.disabled = true;

                try {
                    const patchRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}`, {
                        method: 'PATCH',
                        headers: {
                            'apikey': chiaveAnon,
                            'Authorization': 'Bearer ' + token,
                            'Content-Type': 'application/json',
                            'Prefer': 'return=minimal'
                        },
                        body: JSON.stringify({
                            ora_fine_stimata: oraFinePulita,
                            durata_stimata_minuti: durataClamped
                        })
                    });
                    if (!patchRes.ok) throw new Error('Errore aggiornamento ora fine');

                    servizio.ora_fine_stimata = oraFinePulita;
                    servizio.durata_stimata_minuti = durataClamped;
                    inputOraFine.value = oraFinePulita;
                    spanIntestazione.textContent = `${servizio.ora_partenza} (fine ${oraFinePulita}) - ${tipoServizioStr} - ${vetturaPulita}`;
                    aggiornaTestoCuscinetto(oraFinePulita);
                    salvaCachePartner(`cal_${dataQuery}`, {
                        servizi: listaTotali,
                        conducenti: conducentiDisponibili,
                        storico: mappaStoricoConducenti,
                        veicoli: listaVeicoli
                    });
                } catch (e) {
                    inputOraFine.value = getOraFineServizio(servizio);
                } finally {
                    if (btnFineMeno) btnFineMeno.disabled = servizioBloccato;
                    if (btnFinePiu) btnFinePiu.disabled = servizioBloccato;
                    inputOraFine.disabled = servizioBloccato;
                }
            };

            const salvaNuovaDurataMinuti = async (nuovaDurataMin) => {
                const minInizio = oraInMinutiOperativi(servizio.ora_partenza);
                const durataClamped = Math.max(15, Math.min(1440, Math.round(nuovaDurataMin)));
                const oraFinePulita = minutiInOraOperativi(minInizio + durataClamped);
                const oraFinePrec = getOraFineServizio(servizio);

                if (servizio.codice_autista_assegnato || servizio.targa_assegnata) {
                    const servizioSimulato = {
                        ...servizio,
                        ora_fine_stimata: oraFinePulita,
                        durata_stimata_minuti: durataClamped
                    };
                    const esitoConf = verificaConflittoServizioOperativo(
                        servizioSimulato,
                        serviziAttivi,
                        servizio.codice_autista_assegnato,
                        servizio.targa_assegnata
                    );
                    if (esitoConf.conflitto) {
                        const condObj = conducentiDisponibili.find(c => c.codice === servizio.codice_autista_assegnato);
                        const nomeAutistaCorr = condObj ? condObj.label : (mappaStoricoConducenti[servizio.codice_autista_assegnato] || servizio.codice_autista_assegnato);
                        const soggettoCorr = `${nomeAutistaCorr} (${servizio.targa_assegnata})`;
                        const fineConMargineMod = minutiInOraOperativi(getMinutiFineContinuo(servizio.ora_partenza, oraFinePulita) + MINUTI_CUSCINETTO_OPERATIVO);

                        const condConfObj = conducentiDisponibili.find(c => c.codice === esitoConf.servizio.codice_autista_assegnato);
                        const nomeAutistaConf = condConfObj ? condConfObj.label : (mappaStoricoConducenti[esitoConf.servizio.codice_autista_assegnato] || esitoConf.servizio.codice_autista_assegnato);
                        const targaConf = esitoConf.servizio.targa_assegnata;
                        const cambioMezzoTag = (esitoConf.servizio.codice_autista_assegnato === servizio.codice_autista_assegnato && targaConf !== servizio.targa_assegnata) ? ' (cambio mezzo)' : '';

                        apriModaleConflittoOperativo(
                            `Modificando l'orario di fine alle ${oraFinePulita} (cuscinetto fino alle ${fineConMargineMod}), ${soggettoCorr} si sovrappone al servizio delle ${esitoConf.servizio.ora_partenza} assegnato a ${nomeAutistaConf} (${targaConf})${cambioMezzoTag}. Vuoi salvare comunque?`,
                            () => eseguiSalvataggioDurataMinuti(durataClamped, oraFinePulita),
                            () => { inputOraFine.value = oraFinePrec; }
                        );
                        return;
                    }
                }

                await eseguiSalvataggioDurataMinuti(durataClamped, oraFinePulita);
            };

            if (btnFineMeno) {
                btnFineMeno.disabled = servizioBloccato;
                btnFineMeno.onclick = function(e) {
                    e.stopPropagation();
                    const minInizio = oraInMinutiOperativi(servizio.ora_partenza);
                    const minFineCont = getMinutiFineContinuo(servizio.ora_partenza, inputOraFine.value);
                    salvaNuovaDurataMinuti((minFineCont - minInizio) - 15);
                };
            }

            if (btnFinePiu) {
                btnFinePiu.disabled = servizioBloccato;
                btnFinePiu.onclick = function(e) {
                    e.stopPropagation();
                    const minInizio = oraInMinutiOperativi(servizio.ora_partenza);
                    const minFineCont = getMinutiFineContinuo(servizio.ora_partenza, inputOraFine.value);
                    salvaNuovaDurataMinuti((minFineCont - minInizio) + 15);
                };
            }

            inputOraFine.addEventListener('click', function() {
                if (!this.disabled && typeof this.showPicker === 'function') {
                    this.showPicker();
                }
            });

            inputOraFine.addEventListener('keydown', function(e) {
                if (e.key !== 'Tab' && e.key !== 'Escape') {
                    e.preventDefault();
                }
            });

            inputOraFine.addEventListener('change', function() {
                if (!this.value) return;
                const minInizio = oraInMinutiOperativi(servizio.ora_partenza);
                const minFineCont = getMinutiFineContinuo(servizio.ora_partenza, this.value);
                salvaNuovaDurataMinuti(minFineCont - minInizio);
            });
        }

        const selectVeicolo = clone.querySelector('[data-bind="select_veicolo"]');
        const selectAutista = clone.querySelector('[data-bind="select_autista"]');
        const msgAssegnazione = clone.querySelector('[data-bind="msg_assegnazione"]');

        if (selectVeicolo && selectAutista) {
            const veicoliCompatibili = listaVeicoli.filter(v => {
                if (!isVeicoloCompatibileServizio(v, servizio)) return false;
                if (targheImpegnateDaSospesiOggi.has(v.targa) && servizio.targa_assegnata !== v.targa) return false;
                return true;
            });

            const conducentiCompatibili = conducentiDisponibili.filter(c => {
                const vFisso = mappaVeicoloPerAutistaFisso[c.codice];
                if (!vFisso) return true;
                if (!isVeicoloCompatibileServizio(vFisso, servizio)) return false;
                if (targheImpegnateDaSospesiOggi.has(vFisso.targa) && servizio.targa_assegnata !== vFisso.targa) return false;
                return true;
            });

            const popolaOpzioniVeicolo = (valCorrente = selectVeicolo.value) => {
                selectVeicolo.innerHTML = '';
                const optDefV = document.createElement('option');
                optDefV.value = '';
                optDefV.textContent = 'Seleziona veicolo...';
                if (!valCorrente) optDefV.selected = true;
                selectVeicolo.appendChild(optDefV);

                veicoliCompatibili.forEach(v => {
                    const opt = document.createElement('option');
                    opt.value = v.targa;
                    const condFisso = v.codice_conducente_fisso ? conducentiDisponibili.find(c => c.codice === v.codice_conducente_fisso) : null;
                    const infoFisso = v.codice_conducente_fisso ? ` (Fisso: ${condFisso ? condFisso.label : v.codice_conducente_fisso})` : '';
                    const checkConf = verificaConflittoServizioOperativo(servizio, serviziAttivi, condFisso ? condFisso.codice : null, v.targa);
                    const tagOccupato = checkConf.conflitto ? ` • Occupato ${checkConf.servizio.ora_partenza}-${getOraFineServizio(checkConf.servizio)}` : '';
                    opt.textContent = `${v.modello} - ${v.targa}${infoFisso}${tagOccupato}`;
                    if (valCorrente === v.targa) opt.selected = true;
                    selectVeicolo.appendChild(opt);
                });

                if (valCorrente && !Array.from(selectVeicolo.options).some(o => o.value === valCorrente)) {
                    const vStorico = listaVeicoli.find(v => v.targa === valCorrente);
                    const optStor = document.createElement('option');
                    optStor.value = valCorrente;
                    optStor.textContent = vStorico ? `${vStorico.modello} - ${vStorico.targa}` : `${servizio.modello_veicolo_assegnato || servizio.vettura_selezionata || ''} - ${valCorrente}`.trim();
                    optStor.selected = true;
                    selectVeicolo.appendChild(optStor);
                }
            };

            const popolaOpzioniAutista = (valCorrente = selectAutista.value) => {
                selectAutista.innerHTML = '';
                const optDefA = document.createElement('option');
                optDefA.value = '';
                optDefA.textContent = 'Seleziona autista...';
                if (!valCorrente) optDefA.selected = true;
                selectAutista.appendChild(optDefA);

                conducentiCompatibili.forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c.codice;
                    const vFisso = mappaVeicoloPerAutistaFisso[c.codice];
                    const infoFisso = vFisso ? ` (Fisso: ${vFisso.modello} - ${vFisso.targa})` : '';
                    const checkConf = verificaConflittoServizioOperativo(servizio, serviziAttivi, c.codice, vFisso ? vFisso.targa : null);
                    const tagOccupato = checkConf.conflitto ? ` • Occupato ${checkConf.servizio.ora_partenza}-${getOraFineServizio(checkConf.servizio)}` : '';
                    opt.textContent = `${c.label}${infoFisso}${tagOccupato}`;
                    if (valCorrente === c.codice) opt.selected = true;
                    selectAutista.appendChild(opt);
                });

                if (valCorrente && !Array.from(selectAutista.options).some(o => o.value === valCorrente)) {
                    const optStorA = document.createElement('option');
                    optStorA.value = valCorrente;
                    optStorA.textContent = mappaStoricoConducenti[valCorrente] || valCorrente;
                    optStorA.selected = true;
                    selectAutista.appendChild(optStorA);
                }
            };

            popolaOpzioniVeicolo(servizio.targa_assegnata || '');
            popolaOpzioniAutista(servizio.codice_autista_assegnato || '');

            if (servizio.targa_assegnata) selectVeicolo.value = servizio.targa_assegnata;
            if (servizio.codice_autista_assegnato) selectAutista.value = servizio.codice_autista_assegnato;

            selectVeicolo.disabled = servizioBloccato;
            selectAutista.disabled = servizioBloccato;

            let prevTarga = servizio.targa_assegnata || '';
            let prevAutista = servizio.codice_autista_assegnato || '';

            const salvaAssegnazioneCompleta = async (nuovaTarga, nuovoModello, nuovoCodiceAutista, nuovoIdDipendente) => {
                if (!nuovaTarga || !nuovoCodiceAutista) {
                    if (msgAssegnazione) {
                        msgAssegnazione.textContent = nuovaTarga
                            ? 'Seleziona ora anche l\'autista per completare l\'assegnazione.'
                            : 'Seleziona ora anche il veicolo per completare l\'assegnazione.';
                        msgAssegnazione.classList.add('messaggio-neutro', 'mostra');
                    }
                    return;
                }

                selectVeicolo.disabled = true;
                selectAutista.disabled = true;
                if (msgAssegnazione) {
                    msgAssegnazione.textContent = 'Aggiornamento in corso...';
                    msgAssegnazione.classList.add('messaggio-neutro', 'mostra');
                }
                try {
                    const patchRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}`, {
                        method: 'PATCH',
                        headers: {
                            'apikey': chiaveAnon,
                            'Authorization': 'Bearer ' + token,
                            'Content-Type': 'application/json',
                            'Prefer': 'return=minimal'
                        },
                        body: JSON.stringify({
                            stato: 'ASSEGNATO',
                            targa_assegnata: nuovaTarga,
                            modello_veicolo_assegnato: nuovoModello,
                            codice_autista_assegnato: nuovoCodiceAutista,
                            id_dipendente: nuovoIdDipendente || null
                        })
                    });
                    if (!patchRes.ok) throw new Error('Errore assegnazione');

                    prevTarga = nuovaTarga;
                    prevAutista = nuovoCodiceAutista;
                    servizio.stato = 'ASSEGNATO';
                    servizio.targa_assegnata = nuovaTarga;
                    servizio.modello_veicolo_assegnato = nuovoModello;
                    servizio.codice_autista_assegnato = nuovoCodiceAutista;
                    servizio.id_dipendente = nuovoIdDipendente || null;

                    salvaCachePartner(`cal_${dataQuery}`, {
                        servizi: listaTotali,
                        conducenti: conducentiDisponibili,
                        storico: mappaStoricoConducenti,
                        veicoli: listaVeicoli
                    });
                    renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli);
                } catch (err) {
                    selectVeicolo.value = prevTarga;
                    selectAutista.value = prevAutista;
                    if (msgAssegnazione) {
                        msgAssegnazione.classList.remove('messaggio-neutro');
                        msgAssegnazione.textContent = "Errore durante l'assegnazione. Riprova.";
                        msgAssegnazione.classList.add('mostra');
                    }
                    selectVeicolo.disabled = servizioBloccato;
                    selectAutista.disabled = servizioBloccato;
                }
            };

            const eseguiConControlloConflitto = (nuovaTarga, nuovoModello, nuovoCodiceAutista, nuovoIdDipendente, rollbackFn) => {
                if (nuovaTarga && nuovoCodiceAutista) {
                    const esitoConf = verificaConflittoServizioOperativo(servizio, serviziAttivi, nuovoCodiceAutista, nuovaTarga);
                    if (esitoConf.conflitto) {
                        const condObj = conducentiDisponibili.find(c => c.codice === nuovoCodiceAutista);
                        const nomeNuovoAutista = condObj ? condObj.label : (mappaStoricoConducenti[nuovoCodiceAutista] || nuovoCodiceAutista);
                        const fineConf = getOraFineServizio(esitoConf.servizio);
                        const fineConMargine = minutiInOraOperativi(getMinutiFineContinuo(esitoConf.servizio.ora_partenza, fineConf) + MINUTI_CUSCINETTO_OPERATIVO);

                        const condConfObj = conducentiDisponibili.find(c => c.codice === esitoConf.servizio.codice_autista_assegnato);
                        const nomeAutistaConf = condConfObj ? condConfObj.label : (mappaStoricoConducenti[esitoConf.servizio.codice_autista_assegnato] || esitoConf.servizio.codice_autista_assegnato);
                        const targaConf = esitoConf.servizio.targa_assegnata;

                        let testoAvviso = '';
                        if (esitoConf.servizio.codice_autista_assegnato === nuovoCodiceAutista) {
                            const cambioMezzoTag = targaConf !== nuovaTarga ? ' (cambio mezzo)' : '';
                            testoAvviso = `${nomeNuovoAutista} (${nuovaTarga}) ha già un servizio alle ${esitoConf.servizio.ora_partenza} con ${targaConf}${cambioMezzoTag}, fine stimata alle ${fineConf} (cuscinetto fino alle ${fineConMargine}). Vuoi assegnarlo comunque?`;
                        } else {
                            testoAvviso = `Il veicolo ${nuovaTarga} è già impegnato da ${nomeAutistaConf} nel servizio delle ${esitoConf.servizio.ora_partenza}, fine stimata alle ${fineConf} (cuscinetto fino alle ${fineConMargine}). Vuoi assegnarlo comunque?`;
                        }

                        apriModaleConflittoOperativo(
                            testoAvviso,
                            () => salvaAssegnazioneCompleta(nuovaTarga, nuovoModello, nuovoCodiceAutista, nuovoIdDipendente),
                            rollbackFn
                        );
                        return;
                    }
                }
                salvaAssegnazioneCompleta(nuovaTarga, nuovoModello, nuovoCodiceAutista, nuovoIdDipendente);
            };

            const rimuoviAssegnazioneCompleta = async () => {
                selectVeicolo.value = '';
                selectAutista.value = '';

                if (!servizio.targa_assegnata && !servizio.codice_autista_assegnato && servizio.stato !== 'ASSEGNATO') {
                    if (msgAssegnazione) {
                        msgAssegnazione.classList.remove('mostra', 'messaggio-neutro');
                        msgAssegnazione.textContent = '';
                    }
                    return;
                }

                selectVeicolo.disabled = true;
                selectAutista.disabled = true;
                if (msgAssegnazione) {
                    msgAssegnazione.textContent = 'Rimozione assegnazione...';
                    msgAssegnazione.classList.add('messaggio-neutro', 'mostra');
                }

                try {
                    const patchRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}`, {
                        method: 'PATCH',
                        headers: {
                            'apikey': chiaveAnon,
                            'Authorization': 'Bearer ' + token,
                            'Content-Type': 'application/json',
                            'Prefer': 'return=minimal'
                        },
                        body: JSON.stringify({
                            stato: 'CONFERMATO',
                            targa_assegnata: null,
                            modello_veicolo_assegnato: null,
                            codice_autista_assegnato: null,
                            id_dipendente: null
                        })
                    });
                    if (!patchRes.ok) throw new Error('Errore rimozione assegnazione');

                    prevTarga = '';
                    prevAutista = '';
                    servizio.stato = 'CONFERMATO';
                    servizio.targa_assegnata = null;
                    servizio.modello_veicolo_assegnato = null;
                    servizio.codice_autista_assegnato = null;
                    servizio.id_dipendente = null;

                    salvaCachePartner(`cal_${dataQuery}`, {
                        servizi: listaTotali,
                        conducenti: conducentiDisponibili,
                        storico: mappaStoricoConducenti,
                        veicoli: listaVeicoli
                    });
                    renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli);
                } catch (err) {
                    selectVeicolo.value = prevTarga;
                    selectAutista.value = prevAutista;
                    if (msgAssegnazione) {
                        msgAssegnazione.classList.remove('messaggio-neutro');
                        msgAssegnazione.textContent = "Errore durante la rimozione. Riprova.";
                        msgAssegnazione.classList.add('mostra');
                    }
                    selectVeicolo.disabled = servizioBloccato;
                    selectAutista.disabled = servizioBloccato;
                }
            };

            selectVeicolo.addEventListener('change', function() {
                if (!this.value) {
                    rimuoviAssegnazioneCompleta();
                    return;
                }
                const veicoloScelto = listaVeicoli.find(v => v.targa === this.value);
                if (!veicoloScelto) return;
                const rollback = () => {
                    selectVeicolo.value = prevTarga;
                    selectAutista.value = prevAutista;
                };

                if (veicoloScelto.codice_conducente_fisso) {
                    const condFisso = conducentiDisponibili.find(c => c.codice === veicoloScelto.codice_conducente_fisso);
                    if (!condFisso) return;
                    selectAutista.value = condFisso.codice;
                    eseguiConControlloConflitto(veicoloScelto.targa, veicoloScelto.modello, condFisso.codice, condFisso.id_dipendente, rollback);
                } else {
                    const autistaAttuale = conducentiDisponibili.find(c => c.codice === selectAutista.value && !mappaVeicoloPerAutistaFisso[c.codice]);
                    if (!autistaAttuale) selectAutista.value = '';
                    eseguiConControlloConflitto(
                        veicoloScelto.targa,
                        veicoloScelto.modello,
                        autistaAttuale ? autistaAttuale.codice : null,
                        autistaAttuale ? autistaAttuale.id_dipendente : null,
                        rollback
                    );
                }
            });

            selectAutista.addEventListener('change', function() {
                if (!this.value) {
                    rimuoviAssegnazioneCompleta();
                    return;
                }
                const conducenteScelto = conducentiDisponibili.find(c => c.codice === this.value);
                if (!conducenteScelto) return;
                const rollback = () => {
                    selectVeicolo.value = prevTarga;
                    selectAutista.value = prevAutista;
                };

                const veicoloFisso = mappaVeicoloPerAutistaFisso[conducenteScelto.codice];
                if (veicoloFisso) {
                    selectVeicolo.value = veicoloFisso.targa;
                    eseguiConControlloConflitto(veicoloFisso.targa, veicoloFisso.modello, conducenteScelto.codice, conducenteScelto.id_dipendente, rollback);
                } else {
                    const veicoloAttuale = veicoliCompatibili.find(v => v.targa === selectVeicolo.value && !v.codice_conducente_fisso);
                    if (!veicoloAttuale) selectVeicolo.value = '';
                    eseguiConControlloConflitto(
                        veicoloAttuale ? veicoloAttuale.targa : null,
                        veicoloAttuale ? veicoloAttuale.modello : null,
                        conducenteScelto.codice,
                        conducenteScelto.id_dipendente,
                        rollback
                    );
                }
            });
        }

        contenitore.appendChild(clone);
    });

    if (elementoScrollTarget) {
        codiceCorsaTargetCalendario = null;
        setTimeout(() => {
            elementoScrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
    }
}

async function caricaServiziCalendario(silenzioso = false) {
    const contenitore = document.getElementById('lista_servizi_calendario');
    if (!contenitore) return;

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const anno = dataCalendarioAttuale.getFullYear();
    const mese = String(dataCalendarioAttuale.getMonth() + 1).padStart(2, '0');
    const giorno = String(dataCalendarioAttuale.getDate()).padStart(2, '0');
    const dataQuery = `${anno}-${mese}-${giorno}`;

    const cacheCal = leggiCachePartner(`cal_${dataQuery}`);
    if (!silenzioso) {
        if (cacheCal && Array.isArray(cacheCal.servizi)) {
            renderizzaElencoCalendario(contenitore, cacheCal.servizi, cacheCal.conducenti || [], dataQuery, localStorage.getItem('driverbutler_auth_token'), chiaveAnon, cacheCal.storico || {}, cacheCal.veicoli || []);
        } else {
            const boxFiltroCal = document.getElementById('box_filtro_calendario');
            if (boxFiltroCal) boxFiltroCal.classList.add('hidden');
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

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Errore partner");
        const codicePartner = contesto.codicePartnerAzienda;

        const [res, conducentiDisponibili, tuttiDipRes, prtStoricoRes, flottaRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_partner_assegnato=eq.${codicePartner}&data_partenza=eq.${dataQuery}&order=ora_partenza.asc`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            recuperaConducentiAbilitatiAzienda(token, contesto.idPartnerAzienda),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${contesto.idPartnerAzienda}&select=codice_dipendente,nome,cognome,stato_attivo,sospeso_fino_a,bloccato_definitivo`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${contesto.idPartnerAzienda}&select=codice_partner,nome,cognome,sospeso_fino_a,bloccato_definitivo`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${contesto.idPartnerAzienda}`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            })
        ]);
        
        if (!res.ok) throw new Error("Errore recupero prenotazioni");
        const servizi = await res.json();
        const tuttiDip = tuttiDipRes.ok ? await tuttiDipRes.json() : [];
        const prtStorico = prtStoricoRes.ok ? await prtStoricoRes.json() : [];
        const veicoliFlotta = flottaRes.ok ? await flottaRes.json() : [];

        const mappaStoricoConducenti = {};
        tuttiDip.forEach(d => {
            mappaStoricoConducenti[d.codice_dipendente] = `${d.cognome || ''} ${d.nome || ''}`.trim() || d.codice_dipendente;
        });
        if (prtStorico.length > 0) {
            const p = prtStorico[0];
            mappaStoricoConducenti[p.codice_partner] = `${p.cognome || ''} ${p.nome || ''}`.trim() || p.codice_partner;
        }

        const nuovoPayloadCal = {
            servizi: servizi,
            conducenti: conducentiDisponibili,
            storico: mappaStoricoConducenti,
            veicoli: veicoliFlotta
        };

        if (JSON.stringify(nuovoPayloadCal) !== JSON.stringify(cacheCal)) {
            salvaCachePartner(`cal_${dataQuery}`, nuovoPayloadCal);
            renderizzaElencoCalendario(contenitore, servizi, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, veicoliFlotta);
        }
        
    } catch (errore) {
        if (!cacheCal) {
            contenitore.innerHTML = '<div class="msg-errore-viaggi">Impossibile caricare i servizi. Riprova.</div>';
        }
    }
}

let idDipendenteInModifica = null;
let emailOriginaleDipendenteInModifica = null;
let funzioneApriModificaDipendente = null;

document.addEventListener("DOMContentLoaded", function() {
    const btnApriDip = document.getElementById('bottom_bar_dipendenti');
    if (!btnApriDip) return;

    const btnAnnullaDip = document.getElementById('btn_annulla_dipendente');
    const formContainerDip = document.getElementById('form_container_dipendente');
    const elencoDipendenti = document.getElementById('sezione_elenco_dipendenti');
    const titoloFormDip = document.getElementById('titolo_form_dipendente');
    const formGestioneDip = document.getElementById('formGestioneDipendente');

    const selectRuolo = document.getElementById('dip_ruolo');
    const gruppoSpuntaGuida = document.getElementById('gruppo_spunta_guida');
    const checkAbilitatoGuida = document.getElementById('dip_abilitato_guida');
    const sezioneDatiGuida = document.getElementById('sezione_dati_guida');
    const checkAutocertPatente = document.getElementById('dip_autocert_patente');

    const bloccoPasswordDip = document.getElementById('blocco_password_dipendente');
    const inputEmailDip = document.getElementById('dip_email');
    const inputPassDip = document.getElementById('dip_password');
    const inputConfPassDip = document.getElementById('dip_conferma_password');
    const errPassDip = document.getElementById('errore_password_dip');
    const errConfPassDip = document.getElementById('errore_coincidenza_dip');

    function validaPasswordDipendente() {
        const pass = inputPassDip.value;
        const regexPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
        if (pass.length === 0) {
            errPassDip.classList.remove('mostra');
            return false;
        }
        if (!regexPassword.test(pass)) {
            errPassDip.classList.add('mostra');
            return false;
        }
        errPassDip.classList.remove('mostra');
        return true;
    }

    function validaCoincidenzaDipendente() {
        const pass = inputPassDip.value;
        const confPass = inputConfPassDip.value;
        if (confPass.length === 0) {
            errConfPassDip.classList.remove('mostra');
            return false;
        }
        if (pass !== confPass) {
            errConfPassDip.classList.add('mostra');
            return false;
        }
        errConfPassDip.classList.remove('mostra');
        return true;
    }

    if (inputPassDip && inputConfPassDip) {
        inputPassDip.addEventListener('input', () => {
            validaPasswordDipendente();
            if (inputConfPassDip.value.length > 0) validaCoincidenzaDipendente();
        });
        inputConfPassDip.addEventListener('input', validaCoincidenzaDipendente);
    }

    function aggiornaCampiGuida() {
        const ruolo = selectRuolo.value;
        const isGuida = (ruolo === 'AUTISTA') || (ruolo === 'OPERATIVO' && checkAbilitatoGuida.checked);

        if (ruolo === 'OPERATIVO') {
            gruppoSpuntaGuida.classList.remove('hidden');
        } else {
            gruppoSpuntaGuida.classList.add('hidden');
            checkAbilitatoGuida.checked = false;
        }

        if (isGuida) {
            sezioneDatiGuida.classList.remove('hidden');
            document.getElementById('dip_numero_ruolo').required = true;
            checkAutocertPatente.required = true;
        } else {
            sezioneDatiGuida.classList.add('hidden');
            document.getElementById('dip_numero_ruolo').required = false;
            document.getElementById('dip_numero_ruolo').value = '';
            checkAutocertPatente.required = false;
            checkAutocertPatente.checked = false;
        }
    }

    function apriFormDipendente(isModifica = false) {
        if (isModifica) {
            if (bloccoPasswordDip) bloccoPasswordDip.classList.add('hidden');
            if (inputPassDip) {
                inputPassDip.required = false;
                inputPassDip.value = '';
            }
            if (inputConfPassDip) {
                inputConfPassDip.required = false;
                inputConfPassDip.value = '';
            }
            if (inputEmailDip) inputEmailDip.disabled = false;
        } else {
            idDipendenteInModifica = null;
            emailOriginaleDipendenteInModifica = null;
            if (bloccoPasswordDip) bloccoPasswordDip.classList.remove('hidden');
            if (inputPassDip) inputPassDip.required = true;
            if (inputConfPassDip) inputConfPassDip.required = true;
            if (inputEmailDip) inputEmailDip.disabled = false;
        }

        formContainerDip.classList.remove('hidden');
        btnApriDip.classList.add('hidden');
        elencoDipendenti.classList.add('hidden');
        document.querySelector('.login-wrapper').classList.add('padding-bottom-extra');
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
        window.scrollTo(0, 0);
    }

    function chiudiFormDipendente() {
        idDipendenteInModifica = null;
        emailOriginaleDipendenteInModifica = null;
        formContainerDip.classList.add('hidden');
        btnApriDip.classList.remove('hidden');
        elencoDipendenti.classList.remove('hidden');
        document.querySelector('.login-wrapper').classList.remove('padding-bottom-extra');
        window.scrollTo(0, 0);
        formGestioneDip.reset();
        if (bloccoPasswordDip) bloccoPasswordDip.classList.remove('hidden');
        if (inputPassDip) inputPassDip.required = true;
        if (inputConfPassDip) inputConfPassDip.required = true;
        if (inputEmailDip) inputEmailDip.disabled = false;
        if (errPassDip) errPassDip.classList.remove('mostra');
        if (errConfPassDip) errConfPassDip.classList.remove('mostra');
        nascondiMessaggioBottone('msg_stato_dipendente');
        aggiornaCampiGuida();
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    }

    funzioneApriModificaDipendente = function(dip) {
        formGestioneDip.reset();
        if (errPassDip) errPassDip.classList.remove('mostra');
        if (errConfPassDip) errConfPassDip.classList.remove('mostra');
        nascondiMessaggioBottone('msg_stato_dipendente');

        idDipendenteInModifica = dip.id_dipendente;
        emailOriginaleDipendenteInModifica = (dip.email || '').trim().toLowerCase();
        titoloFormDip.textContent = 'Modifica Dipendente';

        document.getElementById('dip_nome').value = dip.nome || '';
        document.getElementById('dip_cognome').value = dip.cognome || '';
        if (inputEmailDip) inputEmailDip.value = dip.email || '';
        if (itiDipendente && dip.telefono) {
            itiDipendente.setNumber(dip.telefono);
        } else {
            document.getElementById('dip_telefono').value = dip.telefono || '';
        }

        selectRuolo.value = dip.ruolo || '';
        checkAbilitatoGuida.checked = !!dip.abilitato_guida;
        document.getElementById('dip_numero_ruolo').value = dip.numero_ruolo_provincia || '';
        checkAutocertPatente.checked = !!dip.autocert_patente;

        aggiornaCampiGuida();
        if (typeof svuotaBozze === 'function') svuotaBozze();
        apriFormDipendente(true);
    };

    btnApriDip.addEventListener('click', () => {
        formGestioneDip.reset();
        titoloFormDip.textContent = 'Nuovo Dipendente';
        aggiornaCampiGuida();
        apriFormDipendente(false);
    });

    btnAnnullaDip.addEventListener('click', () => {
        chiudiFormDipendente();
    });

    selectRuolo.addEventListener('change', aggiornaCampiGuida);
    checkAbilitatoGuida.addEventListener('change', aggiornaCampiGuida);

    caricaDipendenti();

    formGestioneDip.addEventListener('submit', async function(e) {
        e.preventDefault();

        const isModifica = idDipendenteInModifica !== null;

        if (!isModifica) {
            if (!validaPasswordDipendente() || !validaCoincidenzaDipendente()) {
                return;
            }
        }

        const btnSalva = document.getElementById('btn_salva_dipendente');
        btnSalva.disabled = true;
        mostraMessaggioBottone('msg_stato_dipendente', "Salvataggio in corso...", 'neutro');

        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

        try {
            let prefissoTel = itiDipendente ? "+" + itiDipendente.getSelectedCountryData().dialCode : "+39";
            let numeroDigitato = document.getElementById('dip_telefono').value.trim();
            let telefonoFinale = (numeroDigitato.startsWith('+') ? numeroDigitato : (prefissoTel + numeroDigitato)).replace(/\s+/g, '');

            const nomeDip = document.getElementById('dip_nome').value.trim();
            const cognomeDip = document.getElementById('dip_cognome').value.trim();
            const ruoloScelto = selectRuolo.value;
            const abilitatoGuida = ruoloScelto === 'AUTISTA' ? true : checkAbilitatoGuida.checked;

            if (isModifica) {
                const idTarget = idDipendenteInModifica;
                const emailModificata = inputEmailDip ? inputEmailDip.value.trim().toLowerCase() : '';

                if (!emailModificata) {
                    throw new Error("Inserisci un indirizzo email valido.");
                }

                if (emailModificata !== emailOriginaleDipendenteInModifica) {
                    const edgeRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/functions/v1/gestione-email-dipendente", {
                        method: "POST",
                        headers: {
                            "apikey": chiaveAnon,
                            "Authorization": "Bearer " + token,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            azione: "cambia_email",
                            id_dipendente: idTarget,
                            nuova_email: emailModificata
                        })
                    });

                    const edgeData = await edgeRes.json().catch(() => ({}));
                    if (!edgeRes.ok) {
                        if (edgeData.error === "EMAIL_ESISTENTE") {
                            throw new Error("EMAIL_ESISTENTE");
                        }
                        throw new Error(edgeData.error || "Errore durante l'aggiornamento dell'email.");
                    }
                }

                const corpoModifica = {
                    nome: nomeDip,
                    cognome: cognomeDip,
                    telefono: telefonoFinale,
                    ruolo: ruoloScelto,
                    abilitato_guida: abilitatoGuida,
                    numero_ruolo_provincia: abilitatoGuida ? (document.getElementById('dip_numero_ruolo').value.trim() || null) : null,
                    autocert_patente: abilitatoGuida ? checkAutocertPatente.checked : false
                };

                const updateRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${idTarget}`, {
                    method: "PATCH",
                    headers: {
                        "apikey": chiaveAnon,
                        "Authorization": "Bearer " + token,
                        "Content-Type": "application/json",
                        "Prefer": "return=minimal"
                    },
                    body: JSON.stringify(corpoModifica)
                });

                if (!updateRes.ok) {
                    throw new Error("Errore durante il salvataggio delle modifiche.");
                }

                const userResCheck = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                });
                if (userResCheck.ok) {
                    const userDataCheck = await userResCheck.json();
                    if (userDataCheck.id === idTarget && ruoloScelto === 'AUTISTA') {
                        esciAccount();
                        return;
                    }
                }

                if (typeof svuotaBozze === 'function') svuotaBozze();
                nascondiMessaggioBottone('msg_stato_dipendente');
                chiudiFormDipendente();
                caricaDipendenti();
                btnSalva.disabled = false;
                return;
            }

            const emailDip = document.getElementById('dip_email').value.trim();

            const checkPartner = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?email=eq.${encodeURIComponent(emailDip)}&select=id_partner`, { headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token } });
            const dataPartner = await checkPartner.json();
            if (dataPartner && dataPartner.length > 0) throw new Error("EMAIL_ESISTENTE");

            const checkPax = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?email=eq.${encodeURIComponent(emailDip)}&select=id_passeggero`, { headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token } });
            const dataPax = await checkPax.json();
            if (dataPax && dataPax.length > 0) throw new Error("EMAIL_ESISTENTE");

            const checkDip = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?email=eq.${encodeURIComponent(emailDip)}&select=id_dipendente`, { headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token } });
            const dataDip = await checkDip.json();
            if (dataDip && dataDip.length > 0) throw new Error("EMAIL_ESISTENTE");

            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            const userData = await userRes.json();
            const currentUserId = userData.id;

            let idPartnerEffettivo = currentUserId;
            let codicePartnerEffettivo = "";

            const checkPartnerCorrente = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${currentUserId}&select=id_partner,codice_partner`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            const dataPartnerCorrente = await checkPartnerCorrente.json();

            if (dataPartnerCorrente && dataPartnerCorrente.length > 0) {
                idPartnerEffettivo = dataPartnerCorrente[0].id_partner;
                codicePartnerEffettivo = dataPartnerCorrente[0].codice_partner;
            } else {
                const checkDipCorrente = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${currentUserId}&select=id_partner,codice_partner`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                });
                const dataDipCorrente = await checkDipCorrente.json();
                if (dataDipCorrente && dataDipCorrente.length > 0) {
                    idPartnerEffettivo = dataDipCorrente[0].id_partner;
                    codicePartnerEffettivo = dataDipCorrente[0].codice_partner;
                } else {
                    throw new Error("Permessi aziendali non validi per l'inserimento.");
                }
            }

            const passwordDip = inputPassDip.value;

            const signupRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/signup", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: emailDip,
                    password: passwordDip,
                    data: {
                        is_dipendente: true,
                        ruolo: ruoloScelto,
                        nome_cognome: nomeDip + ' ' + cognomeDip,
                        display_name: cognomeDip + ' ' + nomeDip
                    }
                })
            });

            if (!signupRes.ok) {
                const err = await signupRes.json();
                if (JSON.stringify(err).toLowerCase().includes("already registered")) {
                    throw new Error("EMAIL_ESISTENTE");
                }
                throw new Error("Errore account: " + (err.msg || err.message));
            }

            const signupData = await signupRes.json();
            const newUserId = signupData.user ? signupData.user.id : signupData.id;

            if (!newUserId) throw new Error("ID Utente non generato dal server.");

            const corpoDipendente = {
                id_dipendente: newUserId,
                id_partner: idPartnerEffettivo,
                codice_partner: codicePartnerEffettivo,
                nome: nomeDip,
                cognome: cognomeDip,
                email: emailDip,
                telefono: telefonoFinale,
                ruolo: ruoloScelto,
                abilitato_guida: abilitatoGuida,
                numero_ruolo_provincia: abilitatoGuida ? (document.getElementById('dip_numero_ruolo').value.trim() || null) : null,
                autocert_patente: abilitatoGuida ? checkAutocertPatente.checked : false,
                notifica_push: true,
                notifica_email: false,
                stato_attivo: true,
                linguaggio: 'it'
            };

            const insertRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(corpoDipendente)
            });

            if (!insertRes.ok) {
                throw new Error("Errore durante il salvataggio dell'anagrafica.");
            }

            if (typeof svuotaBozze === 'function') svuotaBozze();
            nascondiMessaggioBottone('msg_stato_dipendente');
            chiudiFormDipendente();
            caricaDipendenti();

        } catch (errore) {
            nascondiMessaggioBottone('msg_stato_dipendente');
            let msg = "Si è verificato un errore.";
            if (errore.message === "EMAIL_ESISTENTE") {
                msg = "Questa email risulta già registrata a sistema. Usa un indirizzo diverso.";
            } else {
                msg = errore.message;
            }
            
            const overlay = document.getElementById('modale_errore_dipendente');
            if (overlay) {
                document.getElementById('testo_errore_dipendente').innerHTML = msg;
                overlay.classList.remove('hidden');
                
                document.getElementById('btn_chiudi_errore_dip').onclick = function() {
                    overlay.classList.add('hidden');
                };
            } else {
                alert(msg);
            }
        }

        btnSalva.disabled = false;
    });
});

function renderizzaElencoDipendenti(contenitore, dipendenti, currentUserId) {
    contenitore.innerHTML = '';

    if (!dipendenti || dipendenti.length === 0) {
        contenitore.innerHTML = '<div class="messaggio-vuoto">Nessun dipendente registrato nella tua azienda.</div>';
        return;
    }

    const template = document.getElementById('template_dipendente_card');
    if (!template) return;

    const ordinaPerCognome = (a, b) => {
        const cmpCognome = (a.cognome || '').localeCompare(b.cognome || '', 'it', { sensitivity: 'base' });
        if (cmpCognome !== 0) return cmpCognome;
        return (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' });
    };

    const dipendentiAttivi = dipendenti.filter(d => d.stato_attivo === true).sort(ordinaPerCognome);
    const dipendentiSospesi = dipendenti.filter(d => d.stato_attivo !== true).sort(ordinaPerCognome);

    const renderizzaDipendente = (dip) => {
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');
        const isUtenteCorrente = currentUserId && dip.id_dipendente === currentUserId;

        if (isUtenteCorrente) {
            card.classList.add('card-dipendente-corrente', 'no-click');
            const iconaTendina = clone.querySelector('.icona-tendina-mini');
            if (iconaTendina) iconaTendina.classList.add('hidden');
        } else {
            clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
                card.classList.toggle('aperta');
            };
        }

        clone.querySelector('[data-bind="nome_cognome_sintesi"]').textContent = dip.cognome + ' ' + dip.nome;

        const isVerificato = dip.email_verificata === true;
        const badge = clone.querySelector('[data-bind="badge_stato"]');
        if (!dip.stato_attivo) {
            badge.textContent = "SOSPESO";
        } else if (!isVerificato) {
            badge.textContent = "DA VERIFICARE";
        } else {
            badge.textContent = "ATTIVO";
        }

        clone.querySelector('[data-bind="ruolo_sintesi"]').textContent = dip.ruolo;

        const emailLink = clone.querySelector('[data-bind="email_link"]');
        emailLink.textContent = dip.email;
        emailLink.href = 'mailto:' + dip.email;

        const telLink = clone.querySelector('[data-bind="tel_link"]');
        telLink.textContent = dip.telefono;
        telLink.href = 'tel:' + dip.telefono;

        if (dip.ruolo === 'AUTISTA' || dip.abilitato_guida) {
            clone.querySelector('[data-bind-container="dati_guida_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="ruolo_provincia"]').textContent = dip.numero_ruolo_provincia || '-';
        }

        const btnModifica = clone.querySelector('[data-bind-action="modifica"]');
        btnModifica.onclick = function() {
            if (typeof funzioneApriModificaDipendente === 'function') {
                funzioneApriModificaDipendente(dip);
            }
        };

        const btnSospendi = clone.querySelector('[data-bind-action="sospendi"]');
        const msgCard = clone.querySelector('[data-bind="msg_card_dipendente"]');

        if (dip.stato_attivo && !isVerificato) {
            btnSospendi.textContent = "REINVIA VERIFICA";
            btnSospendi.onclick = function() {
                reinviaVerificaDipendente(dip.id_dipendente, btnSospendi, msgCard);
            };
        } else {
            btnSospendi.textContent = dip.stato_attivo ? "SOSPENDI" : "ATTIVA";
            btnSospendi.onclick = function() {
                cambiaStatoDipendente(dip.id_dipendente, !dip.stato_attivo, btnSospendi);
            };
        }

        contenitore.appendChild(clone);
    };

    dipendentiAttivi.forEach(renderizzaDipendente);

    if (dipendentiSospesi.length > 0) {
        const separatore = document.createElement('div');
        separatore.className = 'separatore-bacheca';
        separatore.innerHTML = '<span>Dipendenti sospesi</span>';
        contenitore.appendChild(separatore);

        dipendentiSospesi.forEach(renderizzaDipendente);
    }
}

async function caricaDipendenti() {
    const contenitore = document.getElementById('lista_dipendenti');
    if (!contenitore) return;

    const cacheDip = leggiCachePartner('dipendenti');
    if (cacheDip && Array.isArray(cacheDip.dipendenti)) {
        renderizzaElencoDipendenti(contenitore, cacheDip.dipendenti, cacheDip.currentUserId);
    } else {
        contenitore.innerHTML = '<div class="msg-lista-info">Caricamento dipendenti...</div>';
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        let currentUserId = localStorage.getItem('driverbutler_last_user') || null;
        const [userRes, res] = await Promise.all([
            fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?order=cognome.asc,nome.asc", {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            })
        ]);

        if (userRes.ok) {
            const userData = await userRes.json();
            currentUserId = userData.id;
        }

        if (!res.ok) throw new Error("Errore caricamento");
        const dipendenti = await res.json();

        const nuovoPayloadDip = {
            dipendenti: dipendenti,
            currentUserId: currentUserId
        };

        if (JSON.stringify(nuovoPayloadDip) !== JSON.stringify(cacheDip)) {
            salvaCachePartner('dipendenti', nuovoPayloadDip);
            renderizzaElencoDipendenti(contenitore, dipendenti, currentUserId);
        }
        
    } catch (e) {
        if (!cacheDip) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Errore di caricamento.</div>';
        }
    }
}

async function reinviaVerificaDipendente(id_dipendente, btn, msgEl) {
    btn.disabled = true;
    const testoOriginale = btn.textContent;
    btn.textContent = "INVIO...";

    if (msgEl) {
        msgEl.classList.remove('mostra', 'messaggio-neutro');
        msgEl.textContent = '';
    }

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/functions/v1/gestione-email-dipendente", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                azione: "reinvia_verifica",
                id_dipendente: id_dipendente
            })
        });

        if (!res.ok) {
            throw new Error("Errore invio email");
        }

        if (msgEl) {
            msgEl.textContent = "Email di verifica reinviata!";
            msgEl.classList.add('messaggio-neutro', 'mostra');
            setTimeout(() => {
                msgEl.classList.remove('mostra', 'messaggio-neutro');
                msgEl.textContent = '';
            }, 5000);
        }
    } catch (e) {
        if (msgEl) {
            msgEl.classList.remove('messaggio-neutro');
            msgEl.textContent = "Errore durante l'invio. Riprova.";
            msgEl.classList.add('mostra');
        }
    } finally {
        btn.disabled = false;
        btn.textContent = testoOriginale;
    }
}

async function cambiaStatoDipendente(id_dipendente, nuovoStato, btn) {
    btn.disabled = true;
    btn.textContent = "...";
    
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_dipendente=eq.${id_dipendente}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ stato_attivo: nuovoStato })
        });
        
        if (res.ok) {
            try {
                const userIdCache = localStorage.getItem('driverbutler_last_user');
                if (userIdCache) localStorage.removeItem(`prt_cache_${userIdCache}_turni`);
            } catch (errCache) {}
            caricaDipendenti();
        } else {
            btn.disabled = false;
            btn.textContent = "ERRORE";
        }
    } catch(e) {
        btn.disabled = false;
        btn.textContent = "ERRORE";
    }
}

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
});

document.addEventListener('DOMContentLoaded', () => {
    const formRegistrazione = document.getElementById('formRegistrazione');
    if (formRegistrazione) {
        formRegistrazione.addEventListener('submit', function(event) {
            if (typeof inviaRegistrazione === 'function') {
                inviaRegistrazione(event);
            }
        });
    }

    const btnVerificaOtp = document.getElementById('btn_verifica_otp');
    if (btnVerificaOtp) {
        btnVerificaOtp.addEventListener('click', verificaOtpRegistrazione);
    }

    const linkNuovoOtp = document.getElementById('link_invia_nuovo_otp');
    if (linkNuovoOtp) {
        linkNuovoOtp.addEventListener('click', inviaNuovoOtpRegistrazione);
    }

    const inputOtp = document.getElementById('otp_code');
    if (inputOtp) {
        inputOtp.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp');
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

let menuPartnerInizializzato = false;

function inizializzaMenuPartner() {
    if (menuPartnerInizializzato) return;
    const contenitoreMenu = document.getElementById("menu-principale");
    if (!contenitoreMenu) return;
    menuPartnerInizializzato = true;

    const isIndex = window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/');
    let linkLogo = "index.html";
    if (localStorage.getItem('driverbutler_auth_token') && !isIndex) {
        linkLogo = "dashboard_prt.html";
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

    const blacklistPubblica = ['login_prt.html', 'registrazione_prt.html', 'pwreset_prt.html', 'assistenza_prt.html'];
    const isPaginaPubblica = blacklistPubblica.includes(paginaCorrente) || paginaCorrente === 'index.html' || paginaCorrente === '';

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
                <a id="link_menu_pub_reg" class="menu-item">Registrazione</a>
                <a id="link_menu_pub_assist" class="menu-item">Assistenza</a>
            `;
        } else if (localStorage.getItem('driverbutler_auth_token')) {
            contenitoreMenuLaterale.innerHTML = `
                <a id="link_menu_home" class="menu-item">Pannello Utente</a>
                <a id="link_menu_bacheca" class="menu-item">Bacheca Richieste</a>
                <a id="link_menu_calendario" class="menu-item">Calendario Servizi</a>
                <a id="link_menu_planning" class="menu-item">Planning Giornaliero</a>
                <a id="link_menu_turni" class="menu-item">Gestione Turni</a>
                <a id="link_menu_dipendenti" class="menu-item">Gestione Dipendenti</a>
                <a id="link_menu_flotta" class="menu-item">Gestione Flotta</a>
                <a id="link_menu_valutazioni" class="menu-item">Valutazioni</a>
                <a id="link_menu_miei_servizi" class="menu-item">I Miei Servizi</a>
                <a id="link_menu_profilo" class="menu-item">Modifica Profilo</a>
                <a id="link_menu_sicurezza" class="menu-item">Cambio Password</a>
                <a id="link_menu_assistenza" class="menu-item">Assistenza</a>
            `;
        }

        if (contenitoreMenuLaterale.innerHTML.trim() !== '') {
            const btnInstallSidebar = `<a id="btn_installa_app_sidebar" class="menu-item menu-item-azione hidden"><span>Installa App</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg></a>`;
            const btnNotificheSidebar = localStorage.getItem('driverbutler_auth_token') ? `<a id="btn_attiva_notifiche_sidebar" class="menu-item menu-item-azione hidden"><span>Attiva Notifiche</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg></a>` : '';
            contenitoreMenuLaterale.innerHTML = btnInstallSidebar + btnNotificheSidebar + contenitoreMenuLaterale.innerHTML;
        }
    }

    const mappaPagine = {
        'link_menu_home': 'dashboard_prt.html',
        'link_menu_bacheca': 'bacheca_prt.html',
        'link_menu_calendario': 'calendario_prt.html',
        'link_menu_planning': 'planning_prt.html',
        'link_menu_turni': 'turni_prt.html',
        'link_menu_dipendenti': 'dipendenti_prt.html',
        'link_menu_flotta': 'flotta_prt.html',
        'link_menu_valutazioni': 'valutazioni_prt.html',
        'link_menu_miei_servizi': 'imieiservizi_prt.html',
        'link_menu_profilo': 'modprofilo_prt.html',
        'link_menu_sicurezza': 'pwcambio_prt.html',
        'link_menu_assistenza': 'assistenzalog_prt.html',
        'link_menu_pub_login': 'login_prt.html',
        'link_menu_pub_reset': 'pwreset_prt.html',
        'link_menu_pub_reg': 'registrazione_prt.html',
        'link_menu_pub_assist': 'assistenza_prt.html'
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

                if (typeof moduloSporco !== 'undefined' && moduloSporco && paginaCorrente !== 'turni_prt.html') {
                    mostraModaleSalvataggio(urlDestinazione);
                    return;
                }

                if (paginaCorrente === 'bacheca_prt.html' && typeof segnaBachecaComeLetta === 'function') {
                    const barraLette = document.getElementById('bottom_bar_bacheca');
                    if (barraLette && !barraLette.classList.contains('hidden')) {
                        await segnaBachecaComeLetta(true);
                    }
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

inizializzaMenuPartner();

function allineaTendinaGoogleMaps() {
    const campoAttivo = document.activeElement;
    if (!campoAttivo || !campoAttivo.classList.contains('pac-target-input')) return;
    const rettangolo = campoAttivo.getBoundingClientRect();
    document.querySelectorAll('.pac-container').forEach(tendina => {
        if (tendina.style.display !== 'none') {
            tendina.style.setProperty('width', rettangolo.width + 'px', 'important');
            tendina.style.setProperty('left', (rettangolo.left + window.scrollX) + 'px', 'important');
        }
    });
}

const osservatoreGoogleMaps = new MutationObserver(() => {
    allineaTendinaGoogleMaps();
});

document.addEventListener('DOMContentLoaded', () => {
    osservatoreGoogleMaps.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class']
    });
    window.addEventListener('resize', allineaTendinaGoogleMaps);
    document.addEventListener('input', allineaTendinaGoogleMaps);
});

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

let promptGpsPartnerMostrato = false;

function inizializzaSoftPromptGpsPartner(campiTarget) {
    if (!('geolocation' in navigator)) return;
    const campiValidi = (campiTarget || []).filter(Boolean);
    if (campiValidi.length === 0) return;

    const gestisciFocusZona = async () => {
        if (promptGpsPartnerMostrato) return;
        let statoPermesso = 'prompt';
        if (navigator.permissions && navigator.permissions.query) {
            try {
                const resPerm = await navigator.permissions.query({ name: 'geolocation' });
                statoPermesso = resPerm.state;
            } catch (e) {}
        }
        if (statoPermesso !== 'prompt') return;
        promptGpsPartnerMostrato = true;

        let overlay = document.getElementById('modale_soft_prompt_gps_prt');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'modale_soft_prompt_gps_prt';
            overlay.className = 'modale-overlay';
            overlay.innerHTML = `
                <div class="modale-box">
                    <h3 class="modale-titolo">Posizione Dispositivo</h3>
                    <p class="modale-testo">Attiva l'accesso alla posizione per facilitare la ricerca e l'impostazione della tua zona operativa.</p>
                    <div class="modale-bottoni-container">
                        <button type="button" id="btn_gps_prt_no" class="btn-modale-bianco">NON ORA</button>
                        <button type="button" id="btn_gps_prt_si" class="btn-modale-bianco">ATTIVA</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        }

        overlay.classList.remove('hidden');

        document.getElementById('btn_gps_prt_no').onclick = function() {
            overlay.classList.add('hidden');
        };

        document.getElementById('btn_gps_prt_si').onclick = function() {
            overlay.classList.add('hidden');
            navigator.geolocation.getCurrentPosition(function() {}, function() {}, {
                enableHighAccuracy: false,
                timeout: 5000,
                maximumAge: 300000
            });
        };
    };

    campiValidi.forEach(campo => {
        campo.addEventListener('focus', gestisciFocusZona, { once: true });
    });
}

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
    const boxNonAbilitato = document.getElementById('box_non_abilitato_guida');
    if (!boxGps || !testoGps || !btnGps) return;

    if (boxNonAbilitato && !boxNonAbilitato.classList.contains('hidden')) {
        boxGps.classList.add('hidden');
        return;
    }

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

        const cacheMs = leggiCachePartner(`ms_${dataQuery}`);
        if (cacheMs && Array.isArray(cacheMs.servizi)) {
            const listaAggiornata = cacheMs.servizi
                .map(s => s.codice_prenotazione === servizio.codice_prenotazione ? { ...s, ...payloadPatch } : s);
            salvaCachePartner(`ms_${dataQuery}`, { abilitatoGuida: true, servizi: listaAggiornata });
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

        const cacheMs = leggiCachePartner(`ms_${dataQuery}`);
        if (cacheMs && Array.isArray(cacheMs.servizi)) {
            const listaAggiornata = cacheMs.servizi
                .map(s => s.codice_prenotazione === servizio.codice_prenotazione ? { ...s, ...payloadPatch } : s);
            salvaCachePartner(`ms_${dataQuery}`, { abilitatoGuida: true, servizi: listaAggiornata });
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

    let overlay = document.getElementById('modale_contatto_cliente_prt');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_contatto_cliente_prt';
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
    const boxNonAbilitato = document.getElementById('box_non_abilitato_guida');
    const boxGps = document.getElementById('box_permesso_gps_ms');
    const boxFiltroMs = document.getElementById('box_filtro_miei_servizi');
    const bottomBarMs = document.getElementById('bottom_bar_miei_servizi');
    if (!contenitore) return;

    await verificaPermessoGpsMieiServizi(false);

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const anno = dataMieiServiziAttuale.getFullYear();
    const mese = String(dataMieiServiziAttuale.getMonth() + 1).padStart(2, '0');
    const giorno = String(dataMieiServiziAttuale.getDate()).padStart(2, '0');
    const dataQuery = `${anno}-${mese}-${giorno}`;

    const cacheMs = leggiCachePartner(`ms_${dataQuery}`);
    if (!silenzioso) {
        if (cacheMs) {
            if (cacheMs.abilitatoGuida === false) {
                if (boxNonAbilitato) boxNonAbilitato.classList.remove('hidden');
                if (boxGps) boxGps.classList.add('hidden');
                if (boxFiltroMs) boxFiltroMs.classList.add('hidden');
                if (bottomBarMs) bottomBarMs.classList.add('hidden');
                contenitore.innerHTML = '';
            } else if (Array.isArray(cacheMs.servizi)) {
                if (boxNonAbilitato) boxNonAbilitato.classList.add('hidden');
                if (bottomBarMs) bottomBarMs.classList.remove('hidden');
                aggiornaBoxPermessoGpsMieiServizi();
                renderizzaElencoMieiServizi(contenitore, cacheMs.servizi, dataQuery);
            }
        } else {
            if (boxNonAbilitato) boxNonAbilitato.classList.add('hidden');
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

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");

        const abilitatoGuida = contesto.tipoUtente === 'partner'
            ? (contesto.partner && contesto.partner.abilitato_guida !== false)
            : (contesto.dipendente && contesto.dipendente.abilitato_guida === true);

        if (!abilitatoGuida) {
            salvaCachePartner(`ms_${dataQuery}`, { abilitatoGuida: false, servizi: [] });
            if (boxNonAbilitato) boxNonAbilitato.classList.remove('hidden');
            if (boxGps) boxGps.classList.add('hidden');
            if (boxFiltroMs) boxFiltroMs.classList.add('hidden');
            if (bottomBarMs) bottomBarMs.classList.add('hidden');
            contenitore.innerHTML = '';
            return;
        }

        if (boxNonAbilitato) boxNonAbilitato.classList.add('hidden');
        if (bottomBarMs) bottomBarMs.classList.remove('hidden');
        aggiornaBoxPermessoGpsMieiServizi();

        const codiceConducente = contesto.tipoUtente === 'partner'
            ? contesto.codicePartnerAzienda
            : contesto.dipendente.codice_dipendente;

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_autista_assegnato=eq.${encodeURIComponent(codiceConducente)}&data_partenza=eq.${dataQuery}&stato=in.(ASSEGNATO,IN_STRADA,SUL_POSTO,A_BORDO,COMPLETATO,NO_SHOW,ANNULLATO)&order=ora_partenza.asc`, {
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        });

        if (!res.ok) throw new Error("Errore recupero servizi");
        const servizi = await res.json();

        const nuovoPayloadMs = {
            abilitatoGuida: true,
            servizi: servizi
        };

        salvaCachePartner(`ms_${dataQuery}`, nuovoPayloadMs);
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

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) return;

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${contesto.idPartnerAzienda}&select=notifica_valutazione_da_leggere`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (res.ok) {
            const rows = await res.json();
            const hasAlert = rows && rows.length > 0 && rows[0].notifica_valutazione_da_leggere === true;
            aggiornaBadgeValutazioniMenu(hasAlert);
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

function costruisciMessaggioAllertaQualita(record, sogliaAttiva, isAzienda) {
    const isBloccoDef = record.bloccato_definitivo === true;
    const isSospTemp = record.sospeso_fino_a && new Date(record.sospeso_fino_a) > new Date();

    if (isBloccoDef) {
        return isAzienda
            ? 'Sospeso definitivamente: la Bacheca è bloccata definitivamente.'
            : 'Sospeso definitivamente: non più abilitato alle assegnazioni.';
    }

    if (isSospTemp) {
        const fineStr = formattaDataOraRomaValutazione(record.sospeso_fino_a);
        return isAzienda
            ? `Bacheca sospesa fino al ${fineStr}.`
            : `Sospeso dalle assegnazioni fino al ${fineStr}.`;
    }

    if (sogliaAttiva && record.avviso_qualita === true) {
        return isAzienda
            ? "Avviso qualità: media sotto 4,5. Sotto 4,0 l'account aziendale verrà sospeso."
            : "Avviso qualità: media sotto 4,5. Sotto 4,0 l'account autista verrà sospeso.";
    }

    return null;
}

function costruisciRigaValutazioneHTML(etichetta, mediaVoti, testoAllerta, isPartner = false) {
    const haMedia = mediaVoti !== null && mediaVoti !== undefined;
    const mediaStr = haMedia
        ? `${Number(mediaVoti).toFixed(2).replace('.', ',')} / 6`
        : 'N/D';

    const classeCard = isPartner ? 'card-bacheca-minimal margine-inferiore-25' : 'card-bacheca-minimal';
    const classeBarra = testoAllerta ? 'bacheca-data-scadenza' : 'bacheca-data-evidenziata';
    const classeVoto = testoAllerta
        ? 'cal-badge-stato error-message mostra'
        : (haMedia ? 'cal-badge-stato cal-stato-assegnato' : 'cal-badge-stato cal-stato-da-assegnare');

    return `
        <div class="${classeCard}">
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

function renderizzaPaginaValutazioni(contenitore, partner, conducentiGuida) {
    if (!contenitore || !partner) return;

    const numConducenti = conducentiGuida.length;
    const isSingoloConducente = numConducenti <= 1;
    const minCorseAz = isSingoloConducente ? 5 : 7;

    const corseAz = partner.totale_corse_valutate || 0;
    const sogliaAttivaAz = corseAz >= minCorseAz;
    const testoAllertaAz = costruisciMessaggioAllertaQualita(partner, sogliaAttivaAz, true);
    const nomeAzienda = (partner.ragione_sociale || '').trim().toUpperCase();
    const etichettaPartner = nomeAzienda ? `MEDIA ${nomeAzienda}` : 'MEDIA PARTNER';

    let html = costruisciRigaValutazioneHTML(etichettaPartner, partner.media_voti, testoAllertaAz, true);

    if (numConducenti === 0) {
        html += '<div class="msg-lista-info">Nessun conducente abilitato alla guida.</div>';
        contenitore.innerHTML = html;
        return;
    }

    conducentiGuida.forEach(c => {
        const corseC = c.totale_corse_valutate || 0;
        const sogliaAttivaC = corseC >= 5;
        const testoAllertaC = costruisciMessaggioAllertaQualita(c, sogliaAttivaC, false);
        const nomeCompleto = `${c.cognome || ''} ${c.nome || ''}`.trim().toUpperCase();

        html += costruisciRigaValutazioneHTML(nomeCompleto, c.media_voti, testoAllertaC, false);
    });

    contenitore.innerHTML = html;
}

async function caricaPaginaValutazioni(silenzioso = false) {
    const contenitore = document.getElementById('contenitore_valutazioni');
    if (!contenitore) return;

    const cacheVal = leggiCachePartner('valutazioni');
    if (!silenzioso && cacheVal && cacheVal.partner) {
        renderizzaPaginaValutazioni(contenitore, cacheVal.partner, cacheVal.conducenti || []);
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

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");
        const idPartnerTarget = contesto.idPartnerAzienda;

        const [prtRes, dipRes, valRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}&select=id_partner,codice_partner,nome,cognome,ragione_sociale,abilitato_guida,media_voti,totale_corse_valutate,avviso_qualita,episodi_sospensione,sospeso_fino_a,bloccato_definitivo,notifica_valutazione_da_leggere`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerTarget}&stato_attivo=eq.true&select=id_dipendente,codice_dipendente,nome,cognome,ruolo,abilitato_guida,media_voti,totale_corse_valutate,avviso_qualita,episodi_sospensione,sospeso_fino_a,bloccato_definitivo`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/valutazioni_servizi?id_partner=eq.${idPartnerTarget}&select=codice_autista,voto,created_at&order=created_at.desc`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);

        if (!prtRes.ok || !dipRes.ok) throw new Error("Errore lettura dati valutazioni");

        const prtData = await prtRes.json();
        const dipData = await dipRes.json();
        const valData = valRes.ok ? await valRes.json() : [];
        const partner = prtData[0];

        const conducentiGuida = [];
        if (partner && partner.abilitato_guida !== false) {
            const votiTitolare = valData.filter(v => v.codice_autista === partner.codice_partner).slice(0, 30);
            const countTit = votiTitolare.length;
            const mediaTit = countTit > 0
                ? Number((votiTitolare.reduce((acc, v) => acc + v.voto, 0) / countTit).toFixed(2))
                : null;

            conducentiGuida.push({
                nome: partner.nome || '',
                cognome: partner.cognome || '',
                media_voti: mediaTit,
                totale_corse_valutate: countTit,
                avviso_qualita: mediaTit !== null && countTit >= 5 && mediaTit < 4.5,
                episodi_sospensione: partner.episodi_sospensione,
                sospeso_fino_a: partner.sospeso_fino_a,
                bloccato_definitivo: partner.bloccato_definitivo
            });
        }

        (dipData || [])
            .filter(d => d.ruolo === 'AUTISTA' || (d.ruolo === 'OPERATIVO' && d.abilitato_guida === true))
            .forEach(d => {
                conducentiGuida.push({
                    nome: d.nome || '',
                    cognome: d.cognome || '',
                    media_voti: d.media_voti,
                    totale_corse_valutate: d.totale_corse_valutate,
                    avviso_qualita: d.avviso_qualita,
                    episodi_sospensione: d.episodi_sospensione,
                    sospeso_fino_a: d.sospeso_fino_a,
                    bloccato_definitivo: d.bloccato_definitivo
                });
            });

        conducentiGuida.sort((a, b) => {
            const cmp = (a.cognome || '').localeCompare(b.cognome || '', 'it', { sensitivity: 'base' });
            return cmp !== 0 ? cmp : (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' });
        });

        salvaCachePartner('valutazioni', { partner: partner, conducenti: conducentiGuida });
        renderizzaPaginaValutazioni(contenitore, partner, conducentiGuida);

        if (partner && partner.notifica_valutazione_da_leggere === true) {
            aggiornaBadgeValutazioniMenu(false);
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}`, {
                method: "PATCH",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                },
                body: JSON.stringify({ notifica_valutazione_da_leggere: false })
            }).catch(() => {});
        }
    } catch (e) {
        if (!cacheVal) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le valutazioni. Riprova.</div>';
        }
    }
}

let dataPlanningAttuale = new Date();

function inizializzaPlanning() {
    const params = new URLSearchParams(window.location.search);
    const dataParam = params.get('data');
    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) {
        const parti = dataParam.split('-');
        dataPlanningAttuale = new Date(parseInt(parti[0], 10), parseInt(parti[1], 10) - 1, parseInt(parti[2], 10));
    }

    aggiornaUISelezioneDataPlanning();

    const btnPrec = document.getElementById('btn_plan_giorno_prec');
    const btnSucc = document.getElementById('btn_plan_giorno_succ');
    const inputData = document.getElementById('input_data_planning');
    const btnCal = document.getElementById('btn_plan_vai_calendario');
    const btnBac = document.getElementById('btn_plan_vai_bacheca');
    const btnFull = document.getElementById('btn_apri_fullscreen_planning');
    const btnChiudiFull = document.getElementById('btn_chiudi_fullscreen_planning');
    const btnStampa = document.getElementById('btn_stampa_planning');

    if (btnPrec) {
        btnPrec.addEventListener('click', () => {
            dataPlanningAttuale.setDate(dataPlanningAttuale.getDate() - 1);
            aggiornaUISelezioneDataPlanning();
            caricaDatiPlanning();
        });
    }

    if (btnSucc) {
        btnSucc.addEventListener('click', () => {
            dataPlanningAttuale.setDate(dataPlanningAttuale.getDate() + 1);
            aggiornaUISelezioneDataPlanning();
            caricaDatiPlanning();
        });
    }

    if (inputData) {
        inputData.addEventListener('change', (e) => {
            if (e.target.value) {
                const parti = e.target.value.split('-');
                dataPlanningAttuale = new Date(parseInt(parti[0], 10), parseInt(parti[1], 10) - 1, parseInt(parti[2], 10));
                aggiornaUISelezioneDataPlanning();
                caricaDatiPlanning();
            }
        });
        const boxData = inputData.closest('.data-selezionata-container');
        if (boxData) {
            boxData.addEventListener('click', () => {
                if (typeof inputData.showPicker === 'function') inputData.showPicker();
                else inputData.click();
            });
        }
    }

    if (btnCal) {
        btnCal.addEventListener('click', () => {
            window.location.href = `calendario_prt.html?data=${encodeURIComponent(formattaDataIsoLocale(dataPlanningAttuale))}`;
        });
    }

    if (btnBac) {
        btnBac.addEventListener('click', () => {
            window.location.href = `bacheca_prt.html?tab=data&data=${encodeURIComponent(formattaDataIsoLocale(dataPlanningAttuale))}`;
        });
    }

    if (btnFull) {
        btnFull.addEventListener('click', () => {
            document.body.classList.add('planning-fullscreen');
        });
    }

    if (btnChiudiFull) {
        btnChiudiFull.addEventListener('click', () => {
            document.body.classList.remove('planning-fullscreen');
        });
    }

    if (btnStampa) {
        btnStampa.addEventListener('click', () => {
            window.print();
        });
    }

    caricaDatiPlanning();
}

function aggiornaUISelezioneDataPlanning() {
    const testoData = document.getElementById('testo_plan_data_selezionata');
    const testoFull = document.getElementById('testo_data_planning_fullscreen');
    const inputData = document.getElementById('input_data_planning');
    if (!testoData || !inputData) return;

    const dataIso = formattaDataIsoLocale(dataPlanningAttuale);
    inputData.value = dataIso;
    const testoFormattato = dataPlanningAttuale.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    testoData.textContent = testoFormattato;
    if (testoFull) testoFull.textContent = testoFormattato;

    aggiornaContatoreBachecaPerData(dataIso, 'badge_plan_bacheca_data');
}

function formattaSiglaVeicoloPlanning(targa, modello) {
    if (!targa) return '';
    const modUpper = String(modello || '').toUpperCase();
    let sigla = '';
    if (modUpper.includes('CLASSE V')) sigla = 'V';
    else if (modUpper.includes('CLASSE E')) sigla = 'E';
    else if (modUpper.includes('CLASSE S')) sigla = 'S';
    return sigla ? `${targa} (${sigla})` : targa;
}

function getFinestraContinuitaPlanning(corsa, dataIeri, dataQuery, dataDomani) {
    const minInizioOrig = oraInMinutiOperativi(corsa.ora_partenza);
    const oraFineOrig = getOraFineServizio(corsa);
    let minFineOrig = oraInMinutiOperativi(oraFineOrig);
    if (minFineOrig <= minInizioOrig) {
        minFineOrig += 24 * 60;
    }
    const minBufferFineOrig = minFineOrig + MINUTI_CUSCINETTO_OPERATIVO;

    let offsetGiorno = 0;
    if (corsa.data_partenza === dataIeri) offsetGiorno = -24 * 60;
    else if (corsa.data_partenza === dataDomani) offsetGiorno = 24 * 60;

    const minStartRel = minInizioOrig + offsetGiorno;
    const minEndRel = minFineOrig + offsetGiorno;
    const minBufEndRel = minBufferFineOrig + offsetGiorno;

    const maxGrigliaMin = 28 * 60;
    if (minBufEndRel <= 0 || minStartRel >= maxGrigliaMin) {
        return null;
    }

    return {
        visStart: Math.max(0, minStartRel),
        visEnd: Math.max(0, Math.min(maxGrigliaMin, minEndRel)),
        visBufEnd: Math.max(0, Math.min(maxGrigliaMin, minBufEndRel)),
        oraFineLabel: oraFineOrig
    };
}

function renderizzaTabellonePlanning(serviziRange, conducenti, veicoliFlotta, mappaStorico, dataQuery, dataIeri, dataDomani, mantieniPosizione = false) {
    const grid = document.getElementById('planning_grid_content');
    const scrollContainer = document.getElementById('planning_scroll_container');
    if (!grid || !scrollContainer) return;

    const prevScrollLeft = scrollContainer.scrollLeft;
    const prevScrollTop = scrollContainer.scrollTop;

    grid.innerHTML = '';

    const headerRow = document.createElement('div');
    headerRow.className = 'planning-header-row';

    const corner = document.createElement('div');
    corner.className = 'planning-corner-cell';
    corner.textContent = 'Autista / Mezzo';
    headerRow.appendChild(corner);

    const hoursTrack = document.createElement('div');
    hoursTrack.className = 'planning-hours-track';
    for (let h = 0; h < 28; h++) {
        const cell = document.createElement('div');
        cell.className = 'planning-hour-cell';
        const oraLabel = h < 24 ? h : (h - 24);
        cell.textContent = `${String(oraLabel).padStart(2, '0')}:00`;
        hoursTrack.appendChild(cell);
    }
    headerRow.appendChild(hoursTrack);
    grid.appendChild(headerRow);

    const serviziAssegnatiRange = (serviziRange || []).filter(s =>
        !['ANNULLATO', 'NO_SHOW'].includes(s.stato) &&
        s.codice_autista_assegnato &&
        s.targa_assegnata
    );

    const mappaVeicoloFisso = {};
    const mappaModelloPerTarga = {};
    (veicoliFlotta || []).forEach(v => {
        if (v.targa) mappaModelloPerTarga[v.targa] = v.modello;
        if (v.codice_conducente_fisso) {
            mappaVeicoloFisso[v.codice_conducente_fisso] = v;
        }
    });

    const righeAutisti = [...(conducenti || [])];
    const codiciPresenti = new Set(righeAutisti.map(c => c.codice));
    serviziAssegnatiRange.forEach(s => {
        const fin = getFinestraContinuitaPlanning(s, dataIeri, dataQuery, dataDomani);
        if (fin && !codiciPresenti.has(s.codice_autista_assegnato)) {
            codiciPresenti.add(s.codice_autista_assegnato);
            righeAutisti.push({
                codice: s.codice_autista_assegnato,
                label: mappaStorico[s.codice_autista_assegnato] || s.codice_autista_assegnato
            });
        }
    });

    if (righeAutisti.length === 0) {
        const msgVuoto = document.createElement('div');
        msgVuoto.className = 'msg-lista-info';
        msgVuoto.textContent = 'Nessun conducente attivo registrato.';
        grid.appendChild(msgVuoto);
        return;
    }

    let primoMinutoGiorno = null;

    righeAutisti.forEach(autista => {
        const corseVisibiliAutista = serviziAssegnatiRange
            .filter(s => s.codice_autista_assegnato === autista.codice)
            .map(s => ({ corsa: s, fin: getFinestraContinuitaPlanning(s, dataIeri, dataQuery, dataDomani) }))
            .filter(item => item.fin !== null)
            .sort((a, b) => a.fin.visStart - b.fin.visStart);

        const veicoloFisso = mappaVeicoloFisso[autista.codice] || null;
        const gruppiMezzi = [];

        if (veicoloFisso) {
            gruppiMezzi.push({
                targa: veicoloFisso.targa,
                modello: veicoloFisso.modello,
                corse: corseVisibiliAutista
            });
        } else if (corseVisibiliAutista.length === 0) {
            gruppiMezzi.push({
                targa: '',
                modello: '',
                corse: []
            });
        } else {
            const mappaGruppiTarga = new Map();
            corseVisibiliAutista.forEach(item => {
                const targaCorsa = item.corsa.targa_assegnata || '';
                if (!mappaGruppiTarga.has(targaCorsa)) {
                    const modCorsa = item.corsa.modello_veicolo_assegnato || mappaModelloPerTarga[targaCorsa] || item.corsa.vettura_selezionata;
                    mappaGruppiTarga.set(targaCorsa, {
                        targa: targaCorsa,
                        modello: modCorsa,
                        corse: []
                    });
                }
                mappaGruppiTarga.get(targaCorsa).corse.push(item);
            });
            mappaGruppiTarga.forEach(gruppo => gruppiMezzi.push(gruppo));
        }

        gruppiMezzi.forEach(gruppo => {
            const row = document.createElement('div');
            row.className = 'planning-driver-row';

            const testoMezzoSottoNome = gruppo.targa
                ? formattaSiglaVeicoloPlanning(gruppo.targa, gruppo.modello)
                : '';

            const driverCell = document.createElement('div');
            driverCell.className = 'planning-driver-cell';
            driverCell.innerHTML = `
                <div class="planning-driver-name">${autista.label}</div>
                <div class="planning-driver-plate">${testoMezzoSottoNome}</div>
            `;
            row.appendChild(driverCell);

            const timelineCell = document.createElement('div');
            timelineCell.className = 'planning-timeline-cell';

            gruppo.corse.forEach(({ corsa, fin }) => {
                if (primoMinutoGiorno === null || fin.visStart < primoMinutoGiorno) {
                    primoMinutoGiorno = fin.visStart;
                }

                const stepStart = Math.max(0, Math.min(335, Math.round(fin.visStart / 5)));
                const stepEnd = Math.max(stepStart, Math.min(336, Math.round(fin.visEnd / 5)));
                const stepSpan = stepEnd - stepStart;

                if (stepSpan > 0) {
                    const block = document.createElement('div');
                    block.className = 'planning-shift-block' + (corsa.stato === 'COMPLETATO' ? ' completato' : '');
                    block.style.setProperty('--step-start', String(stepStart));
                    block.style.setProperty('--step-span', String(stepSpan));

                    const pSintesi = (corsa.partenza_citta || corsa.partenza || '-');
                    const aSintesi = corsa.tipo_servizio === 'DISPOSIZIONE'
                        ? `Disposizione ${corsa.ore || 3}h`
                        : (corsa.arrivo_citta || corsa.arrivo || '-');

                    block.innerHTML = `
                        <div class="planning-shift-top">${corsa.ora_partenza}–${fin.oraFineLabel}</div>
                        <div class="planning-shift-sub">${pSintesi}</div>
                        <div class="planning-shift-sub">${aSintesi}</div>
                    `;

                    block.addEventListener('click', () => {
                        document.body.classList.remove('planning-fullscreen');
                        const tabDest = corsa.stato === 'COMPLETATO' ? 'completati' : 'attivi';
                        window.location.href = `calendario_prt.html?data=${encodeURIComponent(corsa.data_partenza)}&tab=${tabDest}&codice=${encodeURIComponent(corsa.codice_prenotazione)}`;
                    });

                    timelineCell.appendChild(block);
                }

                const stepBufEnd = Math.max(stepEnd, Math.min(336, Math.round(fin.visBufEnd / 5)));
                const stepBufferSpan = stepBufEnd - stepEnd;
                if (stepBufferSpan > 0) {
                    const bufferEl = document.createElement('div');
                    bufferEl.className = 'planning-buffer-tail';
                    bufferEl.style.setProperty('--step-start', String(stepEnd));
                    bufferEl.style.setProperty('--step-span', String(stepBufferSpan));
                    timelineCell.appendChild(bufferEl);
                }
            });

            row.appendChild(timelineCell);
            grid.appendChild(row);
        });
    });

    requestAnimationFrame(() => {
        if (mantieniPosizione) {
            scrollContainer.scrollLeft = prevScrollLeft;
            scrollContainer.scrollTop = prevScrollTop;
        } else if (primoMinutoGiorno !== null) {
            const oraScroll = Math.max(0, Math.floor(primoMinutoGiorno / 60) - 1);
            scrollContainer.scrollLeft = oraScroll * 120;
        } else {
            scrollContainer.scrollLeft = 0;
        }
    });
}

async function caricaDatiPlanning(silenzioso = false, mantieniPosizione = false) {
    const grid = document.getElementById('planning_grid_content');
    if (!grid) return;

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const dataQuery = formattaDataIsoLocale(dataPlanningAttuale);
    const dtIeri = new Date(dataPlanningAttuale.getFullYear(), dataPlanningAttuale.getMonth(), dataPlanningAttuale.getDate() - 1);
    const dtDomani = new Date(dataPlanningAttuale.getFullYear(), dataPlanningAttuale.getMonth(), dataPlanningAttuale.getDate() + 1);
    const dataIeri = formattaDataIsoLocale(dtIeri);
    const dataDomani = formattaDataIsoLocale(dtDomani);

    const cachePlan = leggiCachePartner(`plan_${dataQuery}`);

    if (!silenzioso && cachePlan && Array.isArray(cachePlan.servizi)) {
        renderizzaTabellonePlanning(cachePlan.servizi, cachePlan.conducenti || [], cachePlan.veicoli || [], cachePlan.storico || {}, dataQuery, dataIeri, dataDomani, false);
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Errore sessione");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");

        const [resServizi, conducentiDisponibili, tuttiDipRes, prtStoricoRes, flottaRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_partner_assegnato=eq.${contesto.codicePartnerAzienda}&data_partenza=in.(${dataIeri},${dataQuery},${dataDomani})&order=data_partenza.asc,ora_partenza.asc`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            recuperaConducentiAbilitatiAzienda(token, contesto.idPartnerAzienda),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${contesto.idPartnerAzienda}&select=codice_dipendente,nome,cognome`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${contesto.idPartnerAzienda}&select=codice_partner,nome,cognome`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${contesto.idPartnerAzienda}`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);

        if (!resServizi.ok) throw new Error("Errore caricamento planning");
        const servizi = await resServizi.json();
        const tuttiDip = tuttiDipRes.ok ? await tuttiDipRes.json() : [];
        const prtStorico = prtStoricoRes.ok ? await prtStoricoRes.json() : [];
        const veicoliFlotta = flottaRes.ok ? await flottaRes.json() : [];

        const mappaStorico = {};
        tuttiDip.forEach(d => {
            mappaStorico[d.codice_dipendente] = `${d.cognome || ''} ${d.nome || ''}`.trim() || d.codice_dipendente;
        });
        if (prtStorico.length > 0) {
            const p = prtStorico[0];
            mappaStorico[p.codice_partner] = `${p.cognome || ''} ${p.nome || ''}`.trim() || p.codice_partner;
        }

        const nuovoPayload = {
            servizi: servizi,
            conducenti: conducentiDisponibili,
            veicoli: veicoliFlotta,
            storico: mappaStorico
        };

        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cachePlan)) {
            salvaCachePartner(`plan_${dataQuery}`, nuovoPayload);
            const usaMantieni = mantieniPosizione || (!silenzioso && !!cachePlan);
            renderizzaTabellonePlanning(servizi, conducentiDisponibili, veicoliFlotta, mappaStorico, dataQuery, dataIeri, dataDomani, usaMantieni);
        }
    } catch (e) {
        if (!cachePlan) {
            grid.innerHTML = '<div class="msg-lista-errore">Impossibile caricare il planning. Riprova.</div>';
        }
    }
}

const DATA_ANCORA_TURNI_STR = '2026-01-01';
const GIORNI_SETTIMANA_TURNI_BREVE = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const ORDINE_GIORNI_TURNI_LUN_DOM = [
    { idx: 1, label: 'Lun' },
    { idx: 2, label: 'Mar' },
    { idx: 3, label: 'Mer' },
    { idx: 4, label: 'Gio' },
    { idx: 5, label: 'Ven' },
    { idx: 6, label: 'Sab' },
    { idx: 0, label: 'Dom' }
];
const NOMI_MESI_TURNI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

const TURNI_AMMESSI_PRT = [
    { turno: '4+2', l: 4, r: 2, label: '4+2 (4 lavoro, 2 riposo)' },
    { turno: '5+2', l: 5, r: 2, label: '5+2 (5 lavoro, 2 riposo)' },
    { turno: '6+2', l: 6, r: 2, label: '6+2 (6 lavoro, 2 riposo)' },
    { turno: '7+2', l: 7, r: 2, label: '7+2 (7 lavoro, 2 riposo)' },
    { turno: '8+2', l: 8, r: 2, label: '8+2 (8 lavoro, 2 riposo)' },
    { turno: '3+3', l: 3, r: 3, label: '3+3 Part-time (3 lavoro, 3 riposo)' },
    { turno: '4+3', l: 4, r: 3, label: '4+3 Part-time (4 lavoro, 3 riposo)' }
];
const MAPPA_TURNI_AMMESSI_PRT = new Map(TURNI_AMMESSI_PRT.map(t => [t.turno, t]));

let idPartnerTurniCorrente = null;
let flottaTurniDb = [];
let conducentiTurniDb = [];
let pianificazioniTurniSalvate = [];
let eccezioniTurniSalvate = {};
let meseTurniCorrente = new Date().getMonth();
let annoTurniCorrente = new Date().getFullYear();
let vistaTurniAttiva = 'riepilogo';
let modificheTurniNonSalvate = false;
let inModalitaSimulazioneTurni = false;
let idSimulazioneCorrenteTurni = null;
let nomeSimulazioneCorrenteTurni = '';
let cardTurniAperte = new Set();
let statoTurniCorrenteUI = {
    num_veicoli_target: 0,
    regole_autisti: []
};

function getOggiIsoTurni() {
    const oggi = new Date();
    return formattaDataIsoTurni(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
}

function parseDataIsoTurni(isoStr) {
    const p = isoStr.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
}

function formattaDataIsoTurni(anno, meseIdx, giorno) {
    return `${anno}-${String(meseIdx + 1).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`;
}

function diffGiorniDaAncoraTurni(dataObj) {
    const ancora = parseDataIsoTurni(DATA_ANCORA_TURNI_STR);
    return Math.round((dataObj - ancora) / (1000 * 60 * 60 * 24));
}

function getPianiRealiTurni() {
    return (pianificazioniTurniSalvate || [])
        .filter(p => (p.tipo || 'REALE') === 'REALE')
        .sort((a, b) => a.data_decorrenza.localeCompare(b.data_decorrenza));
}

function getSimulazioniSalvateTurni() {
    return (pianificazioniTurniSalvate || [])
        .filter(p => p.tipo === 'SIMULAZIONE')
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
}

function getPianoRealeAttivoPerDataTurni(dataIso) {
    const ordinati = getPianiRealiTurni();
    let trovato = null;
    for (const p of ordinati) {
        if (p.data_decorrenza <= dataIso) {
            trovato = p;
        }
    }
    return trovato;
}

function clonaRegoleTurni(regole) {
    return JSON.parse(JSON.stringify(regole || []));
}

function getConteggioVeicoliRealiTurni() {
    return (flottaTurniDb || []).length;
}

async function applicaSospensioneAutistaUscenteDb(codiceAutistaUscente, token, chiaveAnon) {
    if (!codiceAutistaUscente || !idPartnerTurniCorrente || !token) return;
    await Promise.all([
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerTurniCorrente}&codice_dipendente=eq.${encodeURIComponent(codiceAutistaUscente)}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({ stato_attivo: false })
        }),
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTurniCorrente}&codice_conducente_fisso=eq.${encodeURIComponent(codiceAutistaUscente)}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                codice_conducente_fisso: null,
                id_conducente_fisso: null
            })
        })
    ]);
}

async function eseguiManutenzioneAutomaticaTurniDb(pianiRaw, conducentiAttivi, token, chiaveAnon) {
    const oggiIso = getOggiIsoTurni();
    const seiMesiFaMs = Date.now() - (180 * 24 * 60 * 60 * 1000);
    const codiciAttiviSet = new Set((conducentiAttivi || []).map(c => c.codice));
    const pianiReali = (pianiRaw || []).filter(r => (r.tipo || 'REALE') === 'REALE');
    let aggiornamentiEseguiti = false;

    for (const p of (pianiRaw || [])) {
        if (p.tipo === 'SIMULAZIONE') {
            const tsCreazione = p.created_at ? new Date(p.created_at).getTime() : NaN;
            const scadutaSeiMesi = !isNaN(tsCreazione) && tsCreazione < seiMesiFaMs;
            const applicataEdEntrataInVigore = p.data_decorrenza && p.data_decorrenza <= oggiIso && pianiReali.some(r =>
                r.data_decorrenza === p.data_decorrenza &&
                firmaConfigurazioneSimulazioneTurni(r.num_veicoli_target, r.regole_autisti) === firmaConfigurazioneSimulazioneTurni(p.num_veicoli_target, p.regole_autisti)
            );

            if (scadutaSeiMesi || applicataEdEntrataInVigore) {
                await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(p.id)}`, {
                    method: 'DELETE',
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token
                    }
                });
                aggiornamentiEseguiti = true;
                continue;
            }
        }

        if ((p.tipo || 'REALE') === 'REALE' && p.codice_autista_uscente && p.data_decorrenza <= oggiIso) {
            if (codiciAttiviSet.has(p.codice_autista_uscente)) {
                await applicaSospensioneAutistaUscenteDb(p.codice_autista_uscente, token, chiaveAnon);
                aggiornamentiEseguiti = true;
            }
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(p.id)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({ codice_autista_uscente: null })
            });
        }
    }

    return aggiornamentiEseguiti;
}

function applicaPayloadDbTurni(payload, silenzioso = false) {
    idPartnerTurniCorrente = payload.idPartner || idPartnerTurniCorrente;
    flottaTurniDb = Array.isArray(payload.flotta) ? payload.flotta : [];
    conducentiTurniDb = Array.isArray(payload.conducenti) ? payload.conducenti : [];
    pianificazioniTurniSalvate = Array.isArray(payload.pianificazioni) ? payload.pianificazioni : [];
    eccezioniTurniSalvate = payload.eccezioni || {};

    if (!silenzioso || (!modificheTurniNonSalvate && !inModalitaSimulazioneTurni)) {
        caricaStatoTurniPerMeseSelezionato();
    } else {
        renderizzaPianificazioniFutureTurni();
        renderizzaSimulazioniSalvateTurni();
        renderizzaCalendarioETabelloneTurni();
    }
}

async function recuperaConducentiTurniAzienda(token, idPartnerAzienda) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const [partnerRes, dipRes] = await Promise.all([
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerAzienda}&select=id_partner,codice_partner,nome,cognome,abilitato_guida`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        }),
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerAzienda}&stato_attivo=eq.true&select=id_dipendente,codice_dipendente,nome,cognome,ruolo,abilitato_guida`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        })
    ]);

    const partnerData = partnerRes.ok ? await partnerRes.json() : [];
    const dipData = dipRes.ok ? await dipRes.json() : [];
    const partner = partnerData.length > 0 ? partnerData[0] : null;

    const conducenti = dipData
        .filter(d => d.ruolo === 'AUTISTA' || (d.ruolo === 'OPERATIVO' && d.abilitato_guida === true))
        .map(d => ({
            tipo: 'dipendente',
            codice: d.codice_dipendente,
            id_dipendente: d.id_dipendente,
            nome: d.nome || '',
            cognome: d.cognome || '',
            label: `${d.cognome || ''} ${d.nome || ''}`.trim()
        }));

    if (partner && partner.abilitato_guida !== false) {
        const labelPrt = `${partner.cognome || ''} ${partner.nome || ''}`.trim();
        conducenti.push({
            tipo: 'partner',
            codice: partner.codice_partner,
            id_dipendente: null,
            nome: partner.nome || '',
            cognome: partner.cognome || '',
            label: labelPrt || partner.codice_partner
        });
    }

    conducenti.sort((a, b) => {
        const cmpCognome = (a.cognome || '').localeCompare(b.cognome || '', 'it', { sensitivity: 'base' });
        if (cmpCognome !== 0) return cmpCognome;
        return (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' });
    });

    return conducenti;
}

async function caricaDatiTurniDb(silenzioso = false) {
    const cacheTurni = leggiCachePartner('turni');
    if (!silenzioso && cacheTurni) {
        applicaPayloadDbTurni(cacheTurni, false);
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Errore sessione");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");
        const idPartnerTarget = contesto.idPartnerAzienda;
        idPartnerTurniCorrente = idPartnerTarget;

        const [flottaRes, conducenti, pianiRes, eccRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            recuperaConducentiTurniAzienda(token, idPartnerTarget),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${idPartnerTarget}&order=data_decorrenza.asc`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/eccezioni_turni?id_partner=eq.${idPartnerTarget}`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);

        let flotta = flottaRes.ok ? await flottaRes.json() : [];
        let pianiRaw = pianiRes.ok ? await pianiRes.json() : [];
        let conducentiFinali = conducenti;
        const eccRaw = eccRes.ok ? await eccRes.json() : [];

        const haPulito = await eseguiManutenzioneAutomaticaTurniDb(pianiRaw, conducentiFinali, token, chiaveAnon);
        if (haPulito) {
            const [flottaAggRes, condAgg, pianiAggRes] = await Promise.all([
                fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                }),
                recuperaConducentiTurniAzienda(token, idPartnerTarget),
                fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${idPartnerTarget}&order=data_decorrenza.asc`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                })
            ]);
            if (flottaAggRes.ok) flotta = await flottaAggRes.json();
            conducentiFinali = condAgg;
            if (pianiAggRes.ok) pianiRaw = await pianiAggRes.json();
        }

        const mappaEcc = {};
        eccRaw.forEach(row => {
            if (row.data_giorno && row.codice_autista && row.stato) {
                mappaEcc[`${row.data_giorno}_${row.codice_autista}`] = row.stato;
            }
        });

        const nuovoPayload = {
            idPartner: idPartnerTarget,
            flotta,
            conducenti: conducentiFinali,
            pianificazioni: pianiRaw,
            eccezioni: mappaEcc
        };

        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cacheTurni)) {
            salvaCachePartner('turni', nuovoPayload);
            applicaPayloadDbTurni(nuovoPayload, silenzioso);
        }
    } catch (e) {
        if (!cacheTurni) {
            const elSit = document.getElementById('testo_situazione_attuale');
            if (elSit) elSit.innerHTML = `<span class="testo-rosso">Impossibile caricare i dati. Riprova.</span>`;
        }
    }
}

function costruisciRegoleDefaultRealiTurni() {
    return (conducentiTurniDb || []).map(c => ({
        codice_autista: c.codice,
        nome_label: c.label,
        modalita: 'CICLICO',
        turno: '6+2',
        giorni_lavoro: 6,
        giorni_riposo: 2,
        sfalzo: 0,
        giorni_fissi: [1, 2, 3, 4, 5, 6]
    }));
}

function caricaStatoTurniPerMeseSelezionato() {
    const oggiIso = getOggiIsoTurni();
    const meseOggiPrefix = oggiIso.slice(0, 7);
    const meseSelPrefix = `${annoTurniCorrente}-${String(meseTurniCorrente + 1).padStart(2, '0')}`;
    const dataRiferimento = meseSelPrefix === meseOggiPrefix
        ? oggiIso
        : formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, 1);

    const piano = getPianoRealeAttivoPerDataTurni(dataRiferimento);
    const numVeicoliReali = getConteggioVeicoliRealiTurni();

    const haAlmenoUnPianoReale = getPianiRealiTurni().length > 0;

    if (!piano) {
        statoTurniCorrenteUI = {
            num_veicoli_target: (!haAlmenoUnPianoReale && meseSelPrefix >= meseOggiPrefix) ? numVeicoliReali : 0,
            regole_autisti: (!haAlmenoUnPianoReale && meseSelPrefix >= meseOggiPrefix) ? costruisciRegoleDefaultRealiTurni() : []
        };
    } else {
        let regoleBase = clonaRegoleTurni(piano.regole_autisti);
        if (meseSelPrefix >= meseOggiPrefix) {
            const mappaNomiAttuali = new Map(conducentiTurniDb.map(c => [c.codice, c.label]));
            regoleBase = regoleBase.filter(r => mappaNomiAttuali.has(r.codice_autista));
            regoleBase.forEach(r => {
                r.nome_label = mappaNomiAttuali.get(r.codice_autista);
            });
            const codiciPresenti = new Set(regoleBase.map(r => r.codice_autista));
            conducentiTurniDb.forEach(c => {
                if (!codiciPresenti.has(c.codice)) {
                    regoleBase.push({
                        codice_autista: c.codice,
                        nome_label: c.label,
                        modalita: 'CICLICO',
                        turno: '6+2',
                        giorni_lavoro: 6,
                        giorni_riposo: 2,
                        sfalzo: 0,
                        giorni_fissi: [1, 2, 3, 4, 5, 6]
                    });
                }
            });
        }

        let targetVeicoli = parseInt(piano.num_veicoli_target, 10);
        if (!Number.isFinite(targetVeicoli)) {
            targetVeicoli = numVeicoliReali;
        } else if (meseSelPrefix >= meseOggiPrefix) {
            const flottaAlSalvataggio = Number.isFinite(Number(piano.flotta_reale_ref))
                ? Number(piano.flotta_reale_ref)
                : targetVeicoli;
            if (numVeicoliReali !== flottaAlSalvataggio) {
                targetVeicoli = numVeicoliReali;
            }
        }

        statoTurniCorrenteUI = {
            num_veicoli_target: targetVeicoli,
            regole_autisti: regoleBase
        };
    }

    inModalitaSimulazioneTurni = false;
    idSimulazioneCorrenteTurni = null;
    nomeSimulazioneCorrenteTurni = '';
    modificheTurniNonSalvate = false;
    if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    const boxRis = document.getElementById('box_risultato_ottimale');
    if (boxRis) boxRis.classList.add('hidden');
    aggiornaTuttaUITurni();
}

function segnaModificheTurniNonSalvate() {
    modificheTurniNonSalvate = true;
    salvaSimulazioneAutomaticaTurniDb();
}

function calcolaStatoTeoricoGiornoTurni(regola, dataObj) {
    if (regola.modalita === 'FISSO') {
        const giornoSettimana = dataObj.getDay();
        return (regola.giorni_fissi || []).includes(giornoSettimana) ? 'S' : 'R';
    }
    const lavoro = Math.max(1, parseInt(regola.giorni_lavoro, 10) || 6);
    const riposo = Math.max(1, parseInt(regola.giorni_riposo, 10) || 2);
    const ciclo = lavoro + riposo;
    const sfalzo = parseInt(regola.sfalzo, 10) || 0;
    const diff = diffGiorniDaAncoraTurni(dataObj);
    const posizione = ((diff - sfalzo) % ciclo + ciclo) % ciclo;
    return posizione < lavoro ? 'S' : 'R';
}

function getRegoleEffettiveGiornoTurni(dataIso) {
    if (inModalitaSimulazioneTurni || modificheTurniNonSalvate) {
        return {
            num_veicoli_target: statoTurniCorrenteUI.num_veicoli_target,
            regole_autisti: statoTurniCorrenteUI.regole_autisti,
            nessunaPianificazione: false
        };
    }
    const pianiReali = getPianiRealiTurni();
    if (pianiReali.length === 0) {
        const oggiIso = getOggiIsoTurni();
        if (dataIso < oggiIso.slice(0, 7) + '-01') {
            return { num_veicoli_target: 0, regole_autisti: [], nessunaPianificazione: true };
        }
        return {
            num_veicoli_target: statoTurniCorrenteUI.num_veicoli_target,
            regole_autisti: statoTurniCorrenteUI.regole_autisti,
            nessunaPianificazione: false
        };
    }
    const piano = getPianoRealeAttivoPerDataTurni(dataIso);
    if (!piano) {
        return { num_veicoli_target: 0, regole_autisti: [], nessunaPianificazione: true };
    }
    const oggiIso = getOggiIsoTurni();
    let regoleGiorno = piano.regole_autisti || [];
    if (dataIso >= oggiIso) {
        const codiciAttiviAzienda = new Set((conducentiTurniDb || []).map(c => c.codice));
        regoleGiorno = regoleGiorno.filter(r => codiciAttiviAzienda.has(r.codice_autista));
    }
    return {
        num_veicoli_target: piano.num_veicoli_target,
        regole_autisti: regoleGiorno,
        nessunaPianificazione: false
    };
}

function normalizzaRegolaTurnoPrt(r) {
    const copia = {
        ...r,
        giorni_fissi: Array.isArray(r.giorni_fissi) ? [...r.giorni_fissi] : [1, 2, 3, 4, 5, 6],
        sfalzo: Number.isFinite(Number(r.sfalzo)) ? Math.max(0, Math.floor(Number(r.sfalzo))) : 0,
        bloccato: Boolean(r.bloccato)
    };
    if (copia.modalita === 'FISSO') return copia;

    copia.modalita = 'CICLICO';
    const schema = MAPPA_TURNI_AMMESSI_PRT.get(copia.turno);
    if (schema) {
        copia.giorni_lavoro = schema.l;
        copia.giorni_riposo = schema.r;
    } else {
        copia.turno = '6+2';
        copia.giorni_lavoro = 6;
        copia.giorni_riposo = 2;
    }
    const ciclo = copia.giorni_lavoro + copia.giorni_riposo;
    copia.sfalzo = copia.sfalzo % ciclo;
    return copia;
}

function creaContestoSimulazione360Turni(regoleRaw) {
    const regole = regoleRaw.map(normalizzaRegolaTurnoPrt);
    const dataBase = new Date(annoTurniCorrente, meseTurniCorrente, 1, 12, 0, 0);
    const diffBase = diffGiorniDaAncoraTurni(dataBase);
    const dowBase = dataBase.getDay();
    const diffs = new Int32Array(360);
    const attiviFissi = new Int32Array(360);

    for (let g = 0; g < 360; g++) {
        diffs[g] = diffBase + g;
        const dow = (dowBase + g) % 7;
        let fissoCount = 0;
        for (let i = 0; i < regole.length; i++) {
            if (regole[i].modalita === 'FISSO' && (regole[i].giorni_fissi || []).includes(dow)) {
                fissoCount++;
            }
        }
        attiviFissi[g] = fissoCount;
    }

    const ciclici = [];
    regole.forEach((r, idx) => {
        if (r.modalita !== 'FISSO') {
            ciclici.push({
                idx: idx,
                lavoro: r.giorni_lavoro,
                ciclo: r.giorni_lavoro + r.giorni_riposo
            });
        }
    });

    return { diffs, attiviFissi, ciclici };
}

function analizzaCoperturaVeloceTurni(ctx, offsetsCiclici, numVeicoli, giorniSim = 360) {
    const { diffs, attiviFissi, ciclici } = ctx;
    const numCiclici = ciclici.length;
    let maxDeficitGiorno = 0;
    let giorniScoperti = 0;
    let deficitTotale = 0;
    let deficitQuadratico = 0;
    let giorniEsubero = 0;
    let esuberoTotale = 0;
    let esuberoQuadratico = 0;
    const breakdown = {};

    for (let g = 0; g < giorniSim; g++) {
        let attivi = attiviFissi[g];
        const d = diffs[g];
        for (let c = 0; c < numCiclici; c++) {
            const item = ciclici[c];
            const ciclo = item.ciclo;
            let pos = (d - offsetsCiclici[item.idx]) % ciclo;
            if (pos < 0) pos += ciclo;
            if (pos < item.lavoro) attivi++;
        }

        if (attivi < numVeicoli) {
            giorniScoperti++;
            const autoFerme = numVeicoli - attivi;
            if (autoFerme > maxDeficitGiorno) maxDeficitGiorno = autoFerme;
            deficitTotale += autoFerme;
            deficitQuadratico += (autoFerme * autoFerme);
            breakdown[autoFerme] = (breakdown[autoFerme] || 0) + 1;
        } else if (attivi > numVeicoli) {
            giorniEsubero++;
            const inPiu = attivi - numVeicoli;
            esuberoTotale += inPiu;
            esuberoQuadratico += (inPiu * inPiu);
        }
    }

    return {
        maxDeficitGiorno,
        giorniScoperti,
        deficitTotale,
        deficitQuadratico,
        giorniEsubero,
        esuberoTotale,
        esuberoQuadratico,
        breakdown
    };
}

function calcolaPunteggioBilancioTurni(res) {
    const pesoDeficit = (res.deficitTotale * 1.15) + ((res.deficitQuadratico - res.deficitTotale) * 0.6);
    const pesoEsubero = (res.esuberoTotale * 1.0) + ((res.esuberoQuadratico - res.esuberoTotale) * 0.4);
    return pesoDeficit + pesoEsubero + (res.maxDeficitGiorno * 2.0);
}

function isRisultatoMiglioreTurni(cand, best) {
    if (!best) return true;
    const scoreCand = calcolaPunteggioBilancioTurni(cand);
    const scoreBest = calcolaPunteggioBilancioTurni(best);
    if (Math.abs(scoreCand - scoreBest) > 0.001) return scoreCand < scoreBest;
    if (cand.maxDeficitGiorno !== best.maxDeficitGiorno) return cand.maxDeficitGiorno < best.maxDeficitGiorno;
    if (cand.deficitTotale !== best.deficitTotale) return cand.deficitTotale < best.deficitTotale;
    return cand.esuberoTotale < best.esuberoTotale;
}

function ottimizzaOffsetsDeterministicoTurni(regoleRaw, numVeicoli, approfondito = false) {
    const regole = regoleRaw.map(normalizzaRegolaTurnoPrt);
    const ctx = creaContestoSimulazione360Turni(regole);
    const baseOffsets = regole.map(r => r.modalita === 'FISSO' ? 0 : (parseInt(r.sfalzo, 10) || 0));
    if (ctx.ciclici.length === 0) return baseOffsets;

    const maxCicloPerIdx = regole.map(r => r.modalita === 'FISSO' ? 1 : (r.giorni_lavoro + r.giorni_riposo));

    const mapSeme = (fn) => regole.map((r, i) => {
        if (r.modalita === 'FISSO') return 0;
        return ((fn(r, i) % maxCicloPerIdx[i]) + maxCicloPerIdx[i]) % maxCicloPerIdx[i];
    });

    const contatoriCiclo = {};
    const slotPerIdx = regole.map((r, i) => {
        if (r.modalita === 'FISSO') return 0;
        const c = maxCicloPerIdx[i];
        const pos = contatoriCiclo[c] || 0;
        contatoriCiclo[c] = pos + 1;
        return pos;
    });

    const semi = [
        mapSeme((r, i) => slotPerIdx[i]),
        mapSeme((r, i) => {
            const c = maxCicloPerIdx[i];
            const tot = contatoriCiclo[c] || 1;
            return Math.floor((slotPerIdx[i] * c) / tot);
        }),
        mapSeme((r, i) => baseOffsets[i])
    ];

    if (approfondito) {
        semi.push(mapSeme((r, i) => maxCicloPerIdx[i] - 1 - slotPerIdx[i]));
    }

    const giorniEval = approfondito ? 360 : 120;
    let miglioriOffsets = [...baseOffsets];
    let migliorRes = null;

    for (const seme of semi) {
        const curr = [...seme];
        let cambiato = true;
        let iterazioni = approfondito ? 6 : 3;

        while (cambiato && iterazioni > 0) {
            cambiato = false;
            iterazioni--;

            for (let c = 0; c < ctx.ciclici.length; c++) {
                const idx = ctx.ciclici[c].idx;
                let bestS = curr[idx];
                let bestLoc = null;
                const maxS = maxCicloPerIdx[idx] - 1;

                for (let s = 0; s <= maxS; s++) {
                    curr[idx] = s;
                    const res = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, giorniEval);
                    if (isRisultatoMiglioreTurni(res, bestLoc)) {
                        bestLoc = res;
                        bestS = s;
                    }
                }

                if (curr[idx] !== bestS) {
                    curr[idx] = bestS;
                    cambiato = true;
                }
            }
        }

        const resSeme = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, giorniEval);
        if (isRisultatoMiglioreTurni(resSeme, migliorRes)) {
            migliorRes = resSeme;
            miglioriOffsets = [...curr];
        }
        if (migliorRes.giorniScoperti === 0 && migliorRes.giorniEsubero === 0) break;
    }

    if (approfondito && (migliorRes.giorniScoperti > 0 || migliorRes.giorniEsubero > 0) && ctx.ciclici.length >= 2) {
        const curr = [...miglioriOffsets];
        for (let a = 0; a < ctx.ciclici.length - 1; a++) {
            const idxA = ctx.ciclici[a].idx;
            const maxA = maxCicloPerIdx[idxA] - 1;
            for (let b = a + 1; b < ctx.ciclici.length; b++) {
                const idxB = ctx.ciclici[b].idx;
                const maxB = maxCicloPerIdx[idxB] - 1;
                if (maxA === maxB) continue;

                const origA = curr[idxA];
                const origB = curr[idxB];
                let bestA = origA;
                let bestB = origB;
                let bestPairRes = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, 360);

                for (let sA = 0; sA <= maxA; sA++) {
                    curr[idxA] = sA;
                    for (let sB = 0; sB <= maxB; sB++) {
                        curr[idxB] = sB;
                        const resPair = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, 360);
                        if (isRisultatoMiglioreTurni(resPair, bestPairRes)) {
                            bestPairRes = resPair;
                            bestA = sA;
                            bestB = sB;
                        }
                    }
                }

                curr[idxA] = bestA;
                curr[idxB] = bestB;
            }
        }
        const resFinale = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, 360);
        if (isRisultatoMiglioreTurni(resFinale, migliorRes)) {
            miglioriOffsets = [...curr];
        }
    }

    return miglioriOffsets;
}

function formattaBilancioCoperturaTurni(res) {
    const chiaviAutoFerme = Object.keys(res.breakdown).sort((a, b) => Number(a) - Number(b));
    const partiScoperti = res.giorniScoperti === 0
        ? [`<span class="testo-verde">0 auto ferme</span>`]
        : chiaviAutoFerme.map(k =>
            `<span class="testo-rosso">${res.breakdown[k]} gg con ${k} ${Number(k) === 1 ? 'auto ferma' : 'auto ferme'}</span>`
        );
    const txtEsuberi = res.giorniEsubero === 0
        ? `<span class="testo-verde">0 giorni con autisti in eccesso</span>`
        : `<span class="testo-rosso">${res.giorniEsubero} giorni con autisti in eccesso</span>`;
    return [...partiScoperti, txtEsuberi].join(' • ');
}

function generaElencoDettaglioPropostaTurni(regoleOrig, regoleNuove, offsets) {
    return regoleNuove.map((rNuova, idx) => {
        const rOrig = regoleOrig[idx];
        const sfNuovo = Number(offsets[idx]) || 0;

        if (rNuova.isNuovoAssunto) {
            return `• <strong>${rNuova.nome_label} ${rNuova.turno}</strong>`;
        }
        if (rNuova.modalita === 'FISSO') {
            return `• ${rNuova.nome_label} giorni fissi settimanali`;
        }
        if (rOrig && rOrig.modalita === 'FISSO') {
            return `• ${rNuova.nome_label} giorni fissi settimanali → <strong>${rNuova.turno}</strong>`;
        }
        const sfOrig = rOrig ? (Number(rOrig.sfalzo) || 0) : sfNuovo;
        if (rOrig && rOrig.turno !== rNuova.turno) {
            return `• ${rNuova.nome_label} ${rOrig.turno} → <strong>${rNuova.turno}</strong>`;
        }
        if (rOrig && sfOrig !== sfNuovo) {
            return `• ${rNuova.nome_label} ${rNuova.turno} (calendario riallineato)`;
        }
        return `• ${rNuova.nome_label} ${rNuova.turno}`;
    });
}

function calcolaImpattoModificheTurni(regoleOrig, regoleNuove) {
    let impatto = 0;
    regoleNuove.forEach((rNuova, idx) => {
        const rOrig = regoleOrig[idx];
        if (!rOrig) return;
        if (rOrig.modalita !== rNuova.modalita) {
            impatto += 1.5;
        } else if (rNuova.modalita === 'CICLICO' && rOrig.turno !== rNuova.turno) {
            impatto += 1.0;
        }
        if (rNuova.modalita === 'CICLICO' && rNuova.turno !== '6+2') {
            impatto += 0.01;
        }
    });
    return impatto;
}

function isCandidatoMiglioreGlobaleTurni(candRes, candImpatto, bestRes, bestImpatto) {
    if (!bestRes) return true;
    const scoreCand = calcolaPunteggioBilancioTurni(candRes);
    const scoreBest = calcolaPunteggioBilancioTurni(bestRes);
    if (Math.abs(scoreCand - scoreBest) > 0.001) return scoreCand < scoreBest;
    if (candRes.giorniScoperti !== bestRes.giorniScoperti) return candRes.giorniScoperti < bestRes.giorniScoperti;
    if (candRes.giorniEsubero !== bestRes.giorniEsubero) return candRes.giorniEsubero < bestRes.giorniEsubero;
    return candImpatto < (bestImpatto - 0.001);
}

function valutaRegoleConCacheTurni(regoleTestRaw, numVeicoli, cache, approfondito = false) {
    const regoleTest = regoleTestRaw.map(normalizzaRegolaTurnoPrt);
    const chiave = (approfondito ? 'A_' : 'V_') + numVeicoli + '_' + JSON.stringify(regoleTest.map(r =>
        r.modalita === 'FISSO'
            ? ['F', ...[...(r.giorni_fissi || [])].sort()]
            : ['C', r.giorni_lavoro, r.giorni_riposo]
    ).sort());
    if (cache && cache.has(chiave)) {
        return cache.get(chiave);
    }
    const offsets = ottimizzaOffsetsDeterministicoTurni(regoleTest, numVeicoli, approfondito);
    const res = analizzaCoperturaVeloceTurni(creaContestoSimulazione360Turni(regoleTest), offsets, numVeicoli, approfondito ? 360 : 120);
    const risultato = { offsets, res };
    if (cache) cache.set(chiave, risultato);
    return risultato;
}

function cercaMiglioreConfigurazioneTurniPrt(regoleInizialiRaw, numVeicoli, includiFissi, cache = new Map(), puntiPartenzaExtra = []) {
    const regoleIniziali = regoleInizialiRaw.map(normalizzaRegolaTurnoPrt);
    const isLibero = (item) => !item.bloccato && (item.modalita !== 'FISSO' || includiFissi);
    const idxLiberi = [];
    regoleIniziali.forEach((item, i) => { if (isLibero(item)) idxLiberi.push(i); });

    const applicaSchema = (item, tObj) => ({
        ...item,
        modalita: 'CICLICO',
        turno: tObj.turno,
        giorni_lavoro: tObj.l,
        giorni_riposo: tObj.r,
        sfalzo: 0
    });

    const creaPacchetto = (tBaseStr, tExtraStr = null, qtaExtra = 0) => {
        const tBase = MAPPA_TURNI_AMMESSI_PRT.get(tBaseStr);
        const tExtra = tExtraStr ? MAPPA_TURNI_AMMESSI_PRT.get(tExtraStr) : null;
        const soglia = Math.max(0, idxLiberi.length - qtaExtra);
        const setExtra = new Set(tExtra ? idxLiberi.slice(soglia) : []);
        return regoleIniziali.map((item, i) => {
            if (!isLibero(item)) return item;
            return setExtra.has(i) ? applicaSchema(item, tExtra) : applicaSchema(item, tBase);
        });
    };

    const semiPartenza = [
        clonaRegoleTurni(regoleIniziali),
        ...TURNI_AMMESSI_PRT.map(t => creaPacchetto(t.turno)),
        ...puntiPartenzaExtra.map(rList => rList.map(normalizzaRegolaTurnoPrt))
    ];

    if (idxLiberi.length >= 1) {
        semiPartenza.push(creaPacchetto('5+2', '4+3', 1));
        semiPartenza.push(creaPacchetto('6+2', '4+3', 1));
        semiPartenza.push(creaPacchetto('7+2', '4+3', 1));
        semiPartenza.push(creaPacchetto('8+2', '4+2', 1));
    }
    if (idxLiberi.length >= 2) {
        semiPartenza.push(creaPacchetto('6+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('5+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('7+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('8+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('8+2', '4+2', 2));
    }
    if (idxLiberi.length >= 3) {
        semiPartenza.push(creaPacchetto('8+2', '4+2', 3));
    }
    if (idxLiberi.length >= 4) {
        semiPartenza.push(creaPacchetto('6+2', '3+3', 4));
        semiPartenza.push(creaPacchetto('5+2', '4+3', 2));
        semiPartenza.push(creaPacchetto('8+2', '4+2', 4));
    }

    let bestRegole = clonaRegoleTurni(regoleIniziali);
    let bestEval = valutaRegoleConCacheTurni(bestRegole, numVeicoli, cache, false);
    let bestImpatto = calcolaImpattoModificheTurni(regoleIniziali, bestRegole);

    const valutaESalva = (regoleTest) => {
        const ev = valutaRegoleConCacheTurni(regoleTest, numVeicoli, cache, false);
        const imp = calcolaImpattoModificheTurni(regoleIniziali, regoleTest);
        if (isCandidatoMiglioreGlobaleTurni(ev.res, imp, bestEval.res, bestImpatto)) {
            bestRegole = clonaRegoleTurni(regoleTest);
            bestEval = ev;
            bestImpatto = imp;
            return true;
        }
        return false;
    };

    for (const seme of semiPartenza) {
        valutaESalva(seme);
    }

    if (bestEval.res.giorniScoperti > 0 || bestEval.res.giorniEsubero > 0) {
        for (let pass = 0; pass < 2; pass++) {
            let migliorato = false;
            for (const idx of idxLiberi) {
                const curr = clonaRegoleTurni(bestRegole);
                for (const tObj of TURNI_AMMESSI_PRT) {
                    if (curr[idx].modalita === 'CICLICO' && curr[idx].turno === tObj.turno) continue;
                    curr[idx] = applicaSchema(curr[idx], tObj);
                    if (valutaESalva(curr)) migliorato = true;
                }
            }
            if (!migliorato || (bestEval.res.giorniScoperti === 0 && bestEval.res.giorniEsubero === 0)) break;
        }
    }

    if ((bestEval.res.giorniScoperti > 0 || bestEval.res.giorniEsubero > 0) && idxLiberi.length >= 2) {
        const coppieTest = [
            MAPPA_TURNI_AMMESSI_PRT.get('3+3'),
            MAPPA_TURNI_AMMESSI_PRT.get('4+3'),
            MAPPA_TURNI_AMMESSI_PRT.get('4+2'),
            MAPPA_TURNI_AMMESSI_PRT.get('5+2')
        ];
        for (let a = 0; a < idxLiberi.length - 1; a++) {
            for (let b = a + 1; b < idxLiberi.length; b++) {
                const i = idxLiberi[a];
                const j = idxLiberi[b];
                for (const tObj of coppieTest) {
                    const curr = clonaRegoleTurni(bestRegole);
                    curr[i] = applicaSchema(curr[i], tObj);
                    curr[j] = applicaSchema(curr[j], tObj);
                    valutaESalva(curr);
                }
            }
        }
    }

    const evalApprofondito = valutaRegoleConCacheTurni(bestRegole, numVeicoli, cache, true);
    const offsetsAllineati = riallineaSfalziMinimoImpattoTurni(regoleIniziali, bestRegole, evalApprofondito.offsets);

    return {
        regole: bestRegole,
        offsets: offsetsAllineati,
        res: evalApprofondito.res,
        impatto: bestImpatto
    };
}

function riallineaSfalziMinimoImpattoTurni(regoleOrig, regoleNuove, offsetsNuovi) {
    const risultato = [...offsetsNuovi];
    const gruppi = {};

    regoleNuove.forEach((r, idx) => {
        if (r.modalita === 'FISSO') {
            risultato[idx] = 0;
            return;
        }
        const chiave = `${r.giorni_lavoro}_${r.giorni_riposo}`;
        if (!gruppi[chiave]) gruppi[chiave] = [];
        gruppi[chiave].push(idx);
    });

    Object.keys(gruppi).forEach(chiave => {
        const indici = gruppi[chiave];
        if (indici.length <= 1) return;

        const poolSfalzi = indici.map(idx => Number(offsetsNuovi[idx]) || 0);
        const assegnati = new Set();

        indici.forEach(idx => {
            const rOrig = regoleOrig[idx];
            const rNuova = regoleNuove[idx];
            if (!rOrig || rOrig.modalita === 'FISSO' || rNuova.isNuovoAssunto) return;
            if (rOrig.giorni_lavoro !== rNuova.giorni_lavoro || rOrig.giorni_riposo !== rNuova.giorni_riposo) return;
            const sfOrig = Number(rOrig.sfalzo) || 0;
            const posPool = poolSfalzi.indexOf(sfOrig);
            if (posPool !== -1) {
                risultato[idx] = sfOrig;
                poolSfalzi.splice(posPool, 1);
                assegnati.add(idx);
            }
        });

        indici.forEach(idx => {
            if (assegnati.has(idx)) return;
            const rOrig = regoleOrig[idx];
            const rNuova = regoleNuove[idx];
            if (!rOrig || rOrig.modalita === 'FISSO' || rNuova.isNuovoAssunto) return;
            const sfOrig = Number(rOrig.sfalzo) || 0;
            const posPool = poolSfalzi.indexOf(sfOrig);
            if (posPool !== -1) {
                risultato[idx] = sfOrig;
                poolSfalzi.splice(posPool, 1);
                assegnati.add(idx);
            }
        });

        indici.forEach(idx => {
            if (assegnati.has(idx)) return;
            risultato[idx] = poolSfalzi.shift();
        });
    });

    return risultato;
}

function costruisciSoluzioneConAssunzioniTurni(regoleInizialiRaw, numVeicoli, cache = new Map()) {
    const regoleIniziali = regoleInizialiRaw.map(normalizzaRegolaTurnoPrt);
    const creaNuovoAutista = (idxNuovo) => ({
        codice_autista: `NEW_${Date.now()}_${idxNuovo}_${Math.floor(Math.random() * 1000)}`,
        nome_label: `Nuovo Autista ${idxNuovo}`,
        modalita: 'CICLICO',
        turno: '6+2',
        giorni_lavoro: 6,
        giorni_riposo: 2,
        sfalzo: 0,
        giorni_fissi: [1, 2, 3, 4, 5, 6],
        bloccato: false,
        isNuovoAssunto: true
    });

    const haFissiLiberi = regoleIniziali.some(r => r.modalita === 'FISSO' && !r.bloccato);
    const quotaBloccati = regoleIniziali.reduce((acc, r) => {
        if (!r.bloccato) return acc;
        if (r.modalita === 'FISSO') return acc + ((r.giorni_fissi || []).length / 7);
        return acc + (r.giorni_lavoro / (r.giorni_lavoro + r.giorni_riposo));
    }, 0);
    const numLiberi = regoleIniziali.filter(r => !r.bloccato).length;
    const minAssunzioni = Math.max(1, Math.ceil(((numVeicoli - quotaBloccati) / 0.80) - numLiberi - 0.001));
    const maxAssunzioni = Math.min(20, minAssunzioni + 3);
    let migliorEsitoParziale = null;

    for (let count = minAssunzioni; count <= maxAssunzioni; count++) {
        const regoleConNuovi = clonaRegoleTurni(regoleIniziali);
        for (let k = 1; k <= count; k++) {
            regoleConNuovi.push(creaNuovoAutista(k));
        }

        const solFissiMantenuti = cercaMiglioreConfigurazioneTurniPrt(regoleConNuovi, numVeicoli, false, cache);
        let sceltoStep = { sol: solFissiMantenuti, nuoviCount: count, fissiConvertiti: false };

        if (haFissiLiberi && (solFissiMantenuti.res.giorniScoperti > 0 || solFissiMantenuti.res.giorniEsubero > 0)) {
            const solConFissi = cercaMiglioreConfigurazioneTurniPrt(regoleConNuovi, numVeicoli, true, cache);
            if (isRisultatoMiglioreTurni(solConFissi.res, solFissiMantenuti.res)) {
                sceltoStep = { sol: solConFissi, nuoviCount: count, fissiConvertiti: true };
            }
        }

        if (!migliorEsitoParziale || isRisultatoMiglioreTurni(sceltoStep.sol.res, migliorEsitoParziale.sol.res)) {
            migliorEsitoParziale = sceltoStep;
        }

        if (sceltoStep.sol.res.giorniScoperti === 0) {
            const offsetsAllineati = riallineaSfalziMinimoImpattoTurni(regoleIniziali, sceltoStep.sol.regole, sceltoStep.sol.offsets);
            return {
                regole: sceltoStep.sol.regole,
                offsets: offsetsAllineati,
                res: sceltoStep.sol.res,
                nuoviCount: sceltoStep.nuoviCount,
                fissiConvertiti: sceltoStep.fissiConvertiti,
                righeDettaglio: generaElencoDettaglioPropostaTurni(regoleIniziali, sceltoStep.sol.regole, offsetsAllineati)
            };
        }
    }

    const fallback = migliorEsitoParziale;
    const offsetsAllineati = riallineaSfalziMinimoImpattoTurni(regoleIniziali, fallback.sol.regole, fallback.sol.offsets);
    return {
        regole: fallback.sol.regole,
        offsets: offsetsAllineati,
        res: fallback.sol.res,
        nuoviCount: fallback.nuoviCount,
        fissiConvertiti: fallback.fissiConvertiti,
        righeDettaglio: generaElencoDettaglioPropostaTurni(regoleIniziali, fallback.sol.regole, offsetsAllineati)
    };
}

function firmaConfigurazionePropostaTurni(regoleList, offsetsList) {
    return JSON.stringify(regoleList.map((r, i) => ({
        c: r.codice_autista,
        m: r.modalita,
        t: r.turno,
        l: r.giorni_lavoro,
        r: r.giorni_riposo,
        s: r.modalita === 'FISSO' ? 0 : (Number(offsetsList[i]) || 0),
        f: r.modalita === 'FISSO' ? [...(r.giorni_fissi || [])].sort() : []
    })));
}

function confrontaProposteMigliorePrimaTurni(a, b) {
    const scoreA = calcolaPunteggioBilancioTurni(a.res);
    const scoreB = calcolaPunteggioBilancioTurni(b.res);
    if (Math.abs(scoreA - scoreB) > 0.001) return scoreA - scoreB;
    if (a.res.giorniScoperti !== b.res.giorniScoperti) return a.res.giorniScoperti - b.res.giorniScoperti;
    if (a.res.giorniEsubero !== b.res.giorniEsubero) return a.res.giorniEsubero - b.res.giorniEsubero;
    if (a.nuoviCount !== b.nuoviCount) return a.nuoviCount - b.nuoviCount;
    return a.impatto - b.impatto;
}

function pausaFrameUiTurni() {
    return new Promise(resolve => setTimeout(resolve, 16));
}

async function eseguiCalcoloOttimaleTurni() {
    const btnCalcola = document.getElementById('btn_calcola_ottimale');
    const numVeicoli = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
    const regole = statoTurniCorrenteUI.regole_autisti.map(normalizzaRegolaTurnoPrt);
    const box = document.getElementById('box_risultato_ottimale');

    if (regole.length === 0) return;

    btnCalcola.disabled = true;
    btnCalcola.classList.add('in-calcolo');
    btnCalcola.innerHTML = `<span class="spinner-btn"></span><span>CALCOLO IN CORSO...</span>`;

    await pausaFrameUiTurni();

    const cache = new Map();
    const offsetsAttuali = regole.map(r => r.modalita === 'FISSO' ? 0 : (parseInt(r.sfalzo, 10) || 0));
    const resAttuale = analizzaCoperturaVeloceTurni(creaContestoSimulazione360Turni(regole), offsetsAttuali, numVeicoli);

    const evalBase = valutaRegoleConCacheTurni(regole, numVeicoli, cache, true);
    const offsetsSoloSfalzi = riallineaSfalziMinimoImpattoTurni(regole, regole, evalBase.offsets);
    const resSoloSfalzi = evalBase.res;

    await pausaFrameUiTurni();
    const solCiclici = cercaMiglioreConfigurazioneTurniPrt(regole, numVeicoli, false, cache);

    await pausaFrameUiTurni();
    const solConFissi = cercaMiglioreConfigurazioneTurniPrt(regole, numVeicoli, true, cache, [solCiclici.regole]);

    await pausaFrameUiTurni();
    const solAssunzioni = costruisciSoluzioneConAssunzioniTurni(regole, numVeicoli, cache);

    const candidati = [
        {
            id: 'opt_solo_sfalzi',
            titoloBase: 'Solo allineamento calendario (nessun cambio turno)',
            regole: clonaRegoleTurni(regole),
            offsets: offsetsSoloSfalzi,
            res: resSoloSfalzi,
            nuoviCount: 0,
            impatto: 0,
            righeDettaglio: generaElencoDettaglioPropostaTurni(regole, regole, offsetsSoloSfalzi)
        },
        {
            id: 'opt_turni_ciclici',
            titoloBase: 'Modifica turni (giorni fissi mantenuti)',
            regole: solCiclici.regole,
            offsets: solCiclici.offsets,
            res: solCiclici.res,
            nuoviCount: 0,
            impatto: solCiclici.impatto,
            righeDettaglio: generaElencoDettaglioPropostaTurni(regole, solCiclici.regole, solCiclici.offsets)
        },
        {
            id: 'opt_converti_fissi',
            titoloBase: 'Modifica turni e giorni fissi',
            regole: solConFissi.regole,
            offsets: solConFissi.offsets,
            res: solConFissi.res,
            nuoviCount: 0,
            impatto: solConFissi.impatto,
            righeDettaglio: generaElencoDettaglioPropostaTurni(regole, solConFissi.regole, solConFissi.offsets)
        }
    ];

    if (solAssunzioni.nuoviCount > 0) {
        const prefissoAss = solAssunzioni.fissiConvertiti ? 'Modifica turni e giorni fissi' : 'Modifica turni (fissi mantenuti)';
        candidati.push({
            id: 'opt_assunzione',
            titoloBase: `${prefissoAss} + ${solAssunzioni.nuoviCount} ${solAssunzioni.nuoviCount === 1 ? 'nuovo autista' : 'nuovi autisti'}`,
            regole: solAssunzioni.regole,
            offsets: solAssunzioni.offsets,
            res: solAssunzioni.res,
            nuoviCount: solAssunzioni.nuoviCount,
            impatto: calcolaImpattoModificheTurni(regole, solAssunzioni.regole.slice(0, regole.length)),
            righeDettaglio: solAssunzioni.righeDettaglio
        });
    }

    const firmaAttuale = firmaConfigurazionePropostaTurni(regole, offsetsAttuali);
    const firmeViste = new Set([firmaAttuale]);
    const proposteValide = [];

    candidati.forEach(cand => {
        const firma = firmaConfigurazionePropostaTurni(cand.regole, cand.offsets);
        if (firmeViste.has(firma)) return;
        if (cand.res.deficitTotale > resAttuale.deficitTotale) return;
        if (!isRisultatoMiglioreTurni(cand.res, resAttuale)) return;
        firmeViste.add(firma);
        proposteValide.push(cand);
    });

    proposteValide.sort(confrontaProposteMigliorePrimaTurni);

    const perfettaSenzaAssunzioni = proposteValide.find(
        p => p.nuoviCount === 0 && p.res.giorniScoperti === 0 && p.res.giorniEsubero === 0
    );
    if (perfettaSenzaAssunzioni) {
        proposteValide.length = 0;
        proposteValide.push(perfettaSenzaAssunzioni);
    } else {
        const conAss = proposteValide.find(p => p.nuoviCount > 0);
        const senzaAss = proposteValide.find(p => p.nuoviCount === 0);
        proposteValide.length = 0;
        if (conAss) proposteValide.push(conAss);
        if (senzaAss) proposteValide.push(senzaAss);
    }

    btnCalcola.classList.remove('in-calcolo');
    btnCalcola.disabled = false;

    if (proposteValide.length === 0) {
        box.classList.add('hidden');
        box.innerHTML = '';
        btnCalcola.textContent = 'HAI GIÀ LA SOLUZIONE OTTIMALE';
        return;
    }

    btnCalcola.textContent = 'CALCOLA SOLUZIONE OTTIMALE';

    let html = '';

    proposteValide.forEach((prop, idx) => {
        const isUltima = idx === proposteValide.length - 1;
        html += `<div class="scheda-proposta-turno ${isUltima ? 'ultima-proposta' : ''}">
            <div class="scheda-proposta-titolo">Opzione ${idx + 1} • ${prop.titoloBase}</div>
            <div class="scheda-proposta-esito">Risultato: ${formattaBilancioCoperturaTurni(prop.res)}</div>
            ${prop.righeDettaglio.map(r => `<div class="lista-ottimizzazione-item">${r}</div>`).join('')}
            <button type="button" id="${prop.id}" class="btn btn-turni-full margine-top-10">SIMULA QUESTA SOLUZIONE</button>
        </div>`;
    });

    box.innerHTML = html;
    box.classList.remove('hidden');

    proposteValide.forEach(prop => {
        const btnOpt = document.getElementById(prop.id);
        if (btnOpt) {
            btnOpt.onclick = function() {
                statoTurniCorrenteUI.regole_autisti = prop.regole.map((item, i) => {
                    const pulito = {
                        ...item,
                        sfalzo: item.modalita === 'FISSO' ? 0 : prop.offsets[i]
                    };
                    delete pulito.isNuovoAssunto;
                    return pulito;
                });
                box.classList.add('hidden');
                inModalitaSimulazioneTurni = true;
                idSimulazioneCorrenteTurni = null;
                nomeSimulazioneCorrenteTurni = '';
                segnaModificheTurniNonSalvate();
                aggiornaTuttaUITurni();
            };
        }
    });
}

function generaNomeSimulazioneParlante(numMezzi, numAutisti) {
    const esistenti = getSimulazioniSalvateTurni();
    let maxProg = 0;
    esistenti.forEach(s => {
        const match = String(s.nome_simulazione || '').match(/^Simulazione\s+(\d+)/i);
        if (match) {
            const val = parseInt(match[1], 10);
            if (val > maxProg) maxProg = val;
        }
    });
    const nextNum = maxProg + 1;
    const labelMezzi = numMezzi === 1 ? '1 mezzo' : `${numMezzi} mezzi`;
    const labelAutisti = numAutisti === 1 ? '1 autista' : `${numAutisti} autisti`;
    return `Simulazione ${nextNum} • ${labelMezzi}, ${labelAutisti}`;
}

let timerAutoSaveSimulazioneTurni = null;

function firmaConfigurazioneSimulazioneTurni(numMezzi, regoleList) {
    const norm = (regoleList || []).map(r => {
        const item = normalizzaRegolaTurnoPrt(r);
        return {
            c: String(item.codice_autista || '').startsWith('NEW_') ? 'NEW' : item.codice_autista,
            m: item.modalita,
            t: item.turno,
            l: item.giorni_lavoro,
            r: item.giorni_riposo,
            s: item.modalita === 'FISSO' ? 0 : (Number(item.sfalzo) || 0),
            f: item.modalita === 'FISSO' ? [...(item.giorni_fissi || [])].sort() : []
        };
    }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return JSON.stringify({ v: Number(numMezzi) || 0, a: norm });
}

function salvaSimulazioneAutomaticaTurniDb() {
    clearTimeout(timerAutoSaveSimulazioneTurni);
    timerAutoSaveSimulazioneTurni = setTimeout(async () => {
        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        if (!token || !idPartnerTurniCorrente) return;

        const numMezzi = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
        const regolePulite = statoTurniCorrenteUI.regole_autisti.map(r => {
            const norm = normalizzaRegolaTurnoPrt(r);
            delete norm.isNuovoAssunto;
            return norm;
        });
        const numAutisti = regolePulite.length;
        const labelMezzi = numMezzi === 1 ? '1 mezzo' : `${numMezzi} mezzi`;
        const labelAutisti = numAutisti === 1 ? '1 autista' : `${numAutisti} autisti`;

        const firmaAttuale = firmaConfigurazioneSimulazioneTurni(numMezzi, regolePulite);
        const esistentiSim = getSimulazioniSalvateTurni();
        const duplicato = esistentiSim.find(s =>
            firmaConfigurazioneSimulazioneTurni(s.num_veicoli_target, s.regole_autisti) === firmaAttuale
        );

        const targetIdDaAggiornare = duplicato ? duplicato.id : idSimulazioneCorrenteTurni;

        if (duplicato && idSimulazioneCorrenteTurni && duplicato.id !== idSimulazioneCorrenteTurni) {
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idSimulazioneCorrenteTurni)}`, {
                method: 'DELETE',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token
                }
            });
            pianificazioniTurniSalvate = pianificazioniTurniSalvate.filter(p => p.id !== idSimulazioneCorrenteTurni);
        }

        if (targetIdDaAggiornare) {
            const simRef = pianificazioniTurniSalvate.find(p => p.id === targetIdDaAggiornare);
            const nomeBase = simRef ? simRef.nome_simulazione : nomeSimulazioneCorrenteTurni;
            const prefissoNum = (String(nomeBase || '').match(/^(Simulazione\s+\d+)/i) || [])[1] || 'Simulazione';
            const nomeAggiornato = `${prefissoNum} • ${labelMezzi}, ${labelAutisti}`;
            const resPatch = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(targetIdDaAggiornare)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({
                    nome_simulazione: nomeAggiornato,
                    num_veicoli_target: numMezzi,
                    regole_autisti: regolePulite,
                    created_at: new Date().toISOString()
                })
            });
            if (resPatch.ok) {
                const updatedRows = await resPatch.json();
                if (updatedRows && updatedRows.length > 0) {
                    idSimulazioneCorrenteTurni = targetIdDaAggiornare;
                    nomeSimulazioneCorrenteTurni = nomeAggiornato;
                    pianificazioniTurniSalvate = pianificazioniTurniSalvate.map(p =>
                        p.id === targetIdDaAggiornare ? updatedRows[0] : p
                    );
                    salvaCachePartner('turni', {
                        idPartner: idPartnerTurniCorrente,
                        flotta: flottaTurniDb,
                        conducenti: conducentiTurniDb,
                        pianificazioni: pianificazioniTurniSalvate,
                        eccezioni: eccezioniTurniSalvate
                    });
                    renderizzaSimulazioniSalvateTurni();
                }
            }
            return;
        }

        const nomeNuovo = generaNomeSimulazioneParlante(numMezzi, numAutisti);
        const resPost = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni", {
            method: 'POST',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                id_partner: idPartnerTurniCorrente,
                tipo: 'SIMULAZIONE',
                nome_simulazione: nomeNuovo,
                data_decorrenza: getOggiIsoTurni(),
                num_veicoli_target: numMezzi,
                regole_autisti: regolePulite
            })
        });

        if (resPost.ok) {
            const createdRows = await resPost.json();
            if (createdRows && createdRows.length > 0) {
                idSimulazioneCorrenteTurni = createdRows[0].id;
                nomeSimulazioneCorrenteTurni = createdRows[0].nome_simulazione;
                inModalitaSimulazioneTurni = true;
                pianificazioniTurniSalvate.push(createdRows[0]);
                salvaCachePartner('turni', {
                    idPartner: idPartnerTurniCorrente,
                    flotta: flottaTurniDb,
                    conducenti: conducentiTurniDb,
                    pianificazioni: pianificazioniTurniSalvate,
                    eccezioni: eccezioniTurniSalvate
                });
                renderizzaSimulazioniSalvateTurni();
            }
        }
    }, 350);
}

function caricaSimulazioneInAnteprimaTurni(sim) {
    if (!sim) return;
    inModalitaSimulazioneTurni = true;
    idSimulazioneCorrenteTurni = sim.id;
    nomeSimulazioneCorrenteTurni = sim.nome_simulazione || 'Simulazione salvata';
    statoTurniCorrenteUI = {
        num_veicoli_target: parseInt(sim.num_veicoli_target, 10) || 0,
        regole_autisti: clonaRegoleTurni(sim.regole_autisti)
    };
    modificheTurniNonSalvate = false;
    const boxRis = document.getElementById('box_risultato_ottimale');
    if (boxRis) boxRis.classList.add('hidden');
    aggiornaTuttaUITurni();
}

async function eliminaPianificazioneTurniDb(idPiano) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token || !idPiano) return;

    const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idPiano)}`, {
        method: 'DELETE',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token
        }
    });

    if (res.ok) {
        if (idSimulazioneCorrenteTurni === idPiano) {
            inModalitaSimulazioneTurni = false;
            idSimulazioneCorrenteTurni = null;
            nomeSimulazioneCorrenteTurni = '';
        }
        await caricaDatiTurniDb(false);
    }
}

async function salvaEccezioneTurnoDb(dataIso, codiceAutista, nuovoStato, statoTeorico) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const chiaveExc = `${dataIso}_${codiceAutista}`;

    if (nuovoStato === statoTeorico) {
        delete eccezioniTurniSalvate[chiaveExc];
    } else {
        eccezioniTurniSalvate[chiaveExc] = nuovoStato;
    }

    salvaCachePartner('turni', {
        idPartner: idPartnerTurniCorrente,
        flotta: flottaTurniDb,
        conducenti: conducentiTurniDb,
        pianificazioni: pianificazioniTurniSalvate,
        eccezioni: eccezioniTurniSalvate
    });
    renderizzaCalendarioETabelloneTurni();

    if (!token || !idPartnerTurniCorrente) return;

    await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/eccezioni_turni?id_partner=eq.${idPartnerTurniCorrente}&data_giorno=eq.${encodeURIComponent(dataIso)}&codice_autista=eq.${encodeURIComponent(codiceAutista)}`, {
        method: 'DELETE',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token
        }
    });

    if (nuovoStato !== statoTeorico) {
        await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/eccezioni_turni", {
            method: 'POST',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                id_partner: idPartnerTurniCorrente,
                data_giorno: dataIso,
                codice_autista: codiceAutista,
                stato: nuovoStato
            })
        });
    }
}

function renderizzaPianificazioniFutureTurni() {
    const box = document.getElementById('box_pianificazioni_future');
    const lista = document.getElementById('lista_pianificazioni_future');
    const oggiIso = getOggiIsoTurni();

    const future = getPianiRealiTurni().filter(p => p.data_decorrenza > oggiIso);

    if (future.length === 0) {
        box.classList.add('hidden');
        return;
    }

    box.classList.remove('hidden');
    lista.innerHTML = '';

    future.forEach(p => {
        const parti = p.data_decorrenza.split('-');
        const dataIt = `${parti[2]}/${parti[1]}/${parti[0]}`;
        const numAutisti = Array.isArray(p.regole_autisti) ? p.regole_autisti.length : 0;
        const riga = document.createElement('div');
        riga.className = 'riga-piano-futuro';
        riga.innerHTML = `
            <div class="riga-piano-info">
                <strong>Dal ${dataIt}</strong>
                <span class="riga-piano-sub">${p.num_veicoli_target} mezzi • ${numAutisti} autisti</span>
            </div>
            <div class="azioni-piano-futuro">
                <button type="button" class="btn-mini" data-azione="elimina">Elimina</button>
            </div>
        `;
        riga.querySelector('[data-azione="elimina"]').onclick = function() {
            mostraModaleConfermaTurni({
                titolo: 'Annulla Pianificazione Futura',
                testo: `Vuoi davvero eliminare la pianificazione programmata dal ${dataIt}?`,
                soloOk: false
            }).then(confermato => {
                if (confermato) eliminaPianificazioneTurniDb(p.id);
            });
        };
        lista.appendChild(riga);
    });
}

function renderizzaSimulazioniSalvateTurni() {
    const box = document.getElementById('box_simulazioni_salvate');
    const lista = document.getElementById('lista_simulazioni_salvate');
    if (!box || !lista) return;

    const simulazioni = getSimulazioniSalvateTurni();
    if (simulazioni.length === 0) {
        box.classList.add('hidden');
        return;
    }

    box.classList.remove('hidden');
    lista.innerHTML = '';

    simulazioni.forEach(sim => {
        let dataCreazioneIt = '';
        if (sim.created_at) {
            const dt = new Date(sim.created_at);
            if (!isNaN(dt.getTime())) {
                dataCreazioneIt = dt.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
            }
        }
        const riga = document.createElement('div');
        riga.className = 'riga-piano-futuro';
        riga.innerHTML = `
            <div class="riga-piano-info">
                <strong>${sim.nome_simulazione || 'Simulazione'}</strong>
                ${dataCreazioneIt ? `<span class="riga-piano-sub">Salvata il ${dataCreazioneIt}</span>` : ''}
            </div>
            <div class="azioni-piano-futuro">
                <button type="button" class="btn-mini" data-azione="simula">Simula</button>
                <button type="button" class="btn-mini" data-azione="applica">Applica</button>
                <button type="button" class="btn-mini" data-azione="elimina">Elimina</button>
            </div>
        `;
        riga.querySelector('[data-azione="simula"]').onclick = function() {
            caricaSimulazioneInAnteprimaTurni(sim);
        };
        riga.querySelector('[data-azione="applica"]').onclick = async function() {
            caricaSimulazioneInAnteprimaTurni(sim);
            await avviaFlussoApplicaAlRealeTurni();
        };
        riga.querySelector('[data-azione="elimina"]').onclick = function() {
            eliminaPianificazioneTurniDb(sim.id);
        };
        lista.appendChild(riga);
    });
}

function formattaSintesiRegolaTurni(r) {
    const norm = normalizzaRegolaTurnoPrt(r);
    const prefissoBlocco = norm.bloccato ? '<span class="badge-bloccato-tag">BLOCCATO</span> • ' : '';
    if (norm.modalita === 'FISSO') {
        const attivi = ORDINE_GIORNI_TURNI_LUN_DOM
            .filter(g => (norm.giorni_fissi || []).includes(g.idx))
            .map(g => g.label.toUpperCase());
        const testoFisso = attivi.length > 0 ? `FISSO • ${attivi.join(', ')}` : 'FISSO • NESSUN GIORNO';
        return `${prefissoBlocco}${testoFisso}`;
    }
    return `${prefissoBlocco}CICLICO ${norm.turno}`;
}

function renderizzaCardsAutistiTurni() {
    const container = document.getElementById('lista_card_autisti_turni');
    container.innerHTML = '';

    statoTurniCorrenteUI.regole_autisti = statoTurniCorrenteUI.regole_autisti.map(normalizzaRegolaTurnoPrt);
    statoTurniCorrenteUI.regole_autisti.sort((a, b) =>
        a.nome_label.localeCompare(b.nome_label, 'it', { sensitivity: 'base' })
    );

    statoTurniCorrenteUI.regole_autisti.forEach((regola) => {
        const card = document.createElement('div');
        card.className = 'card-bacheca-minimal' + (cardTurniAperte.has(regola.codice_autista) ? ' aperta' : '');

        const isCiclico = regola.modalita !== 'FISSO';
        const isBloccato = !!regola.bloccato;
        const valSelectTurno = MAPPA_TURNI_AMMESSI_PRT.has(regola.turno) ? regola.turno : '6+2';

        const opzioniTurniHtml = TURNI_AMMESSI_PRT.map(t =>
            `<option value="${t.turno}" ${valSelectTurno === t.turno ? 'selected' : ''}>${t.label}</option>`
        ).join('');

        let bottoniGiorniHtml = '';
        ORDINE_GIORNI_TURNI_LUN_DOM.forEach(g => {
            const attivo = (regola.giorni_fissi || []).includes(g.idx);
            bottoniGiorniHtml += `<button type="button" class="btn-giorno-sett ${attivo ? 'attivo' : ''}" data-day="${g.idx}">${g.label}</button>`;
        });

        const chkId = `chk_blocco_${regola.codice_autista}`;
        const isSimulato = String(regola.codice_autista || '').startsWith('NEW_');

        card.innerHTML = `
            <div class="bacheca-header-touch">
                <div class="bacheca-info-sintesi">
                    <div class="bacheca-riga-intestazione">
                        <span class="bacheca-data-evidenziata">${regola.nome_label}</span>
                        <span class="cal-badge-stato">${formattaSintesiRegolaTurni(regola)}</span>
                    </div>
                </div>
                <svg class="icona-tendina-mini" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </div>
            <div class="bacheca-body-dettaglio">
                <div class="riga-blocco-autista">
                    <input type="checkbox" id="${chkId}" class="checkbox-blocco-autista" data-field="bloccato" ${isBloccato ? 'checked' : ''} data-no-dirty="true">
                    <label for="${chkId}" class="label-blocco-autista">Mantieni turnazione attuale</label>
                </div>

                <div class="form-row-turni">
                    <label class="label-mini">Regime Turnazione</label>
                    <select class="select-prt" data-field="modalita" data-no-dirty="true">
                        <option value="CICLICO" ${isCiclico ? 'selected' : ''}>Turnazione Ciclica</option>
                        <option value="FISSO" ${!isCiclico ? 'selected' : ''}>Giorni Fissi Settimanali</option>
                    </select>
                </div>

                <div class="${isCiclico ? '' : 'hidden'}" data-box="ciclico">
                    <div class="form-row-turni">
                        <label class="label-mini">Schema Lavoro + Riposo</label>
                        <select class="select-prt" data-field="turno_preset" data-no-dirty="true">${opzioniTurniHtml}</select>
                    </div>
                </div>

                <div class="form-row-turni ${!isCiclico ? '' : 'hidden'}" data-box="fisso">
                    <label class="label-mini">Giorni Operativi nella Settimana</label>
                    <div class="griglia-giorni-fissi">${bottoniGiorniHtml}</div>
                </div>

                ${isSimulato ? `
                <div class="riga-rimuovi-demo">
                    <button type="button" class="btn-mini" data-action="rimuovi_autista">Rimuovi autista</button>
                </div>` : ''}
            </div>
        `;

        card.querySelector('.bacheca-header-touch').onclick = function() {
            if (card.classList.contains('aperta')) {
                card.classList.remove('aperta');
                cardTurniAperte.delete(regola.codice_autista);
            } else {
                card.classList.add('aperta');
                cardTurniAperte.add(regola.codice_autista);
            }
        };

        card.querySelector('[data-field="bloccato"]').onchange = function() {
            regola.bloccato = this.checked;
            segnaModificheTurniNonSalvate();
            aggiornaTuttaUITurni();
        };

        card.querySelector('[data-field="modalita"]').onchange = function() {
            regola.modalita = this.value;
            if (regola.modalita === 'FISSO' && (!regola.giorni_fissi || regola.giorni_fissi.length === 0)) {
                regola.giorni_fissi = [1, 2, 3, 4, 5, 6];
            }
            segnaModificheTurniNonSalvate();
            aggiornaTuttaUITurni();
        };

        card.querySelector('[data-field="turno_preset"]').onchange = function() {
            const schema = MAPPA_TURNI_AMMESSI_PRT.get(this.value) || TURNI_AMMESSI_PRT[0];
            regola.turno = schema.turno;
            regola.giorni_lavoro = schema.l;
            regola.giorni_riposo = schema.r;
            if (regola.sfalzo >= schema.l + schema.r) regola.sfalzo = 0;
            segnaModificheTurniNonSalvate();
            aggiornaTuttaUITurni();
        };

        card.querySelectorAll('.btn-giorno-sett').forEach(btnG => {
            btnG.onclick = function() {
                const dayIdx = parseInt(this.getAttribute('data-day'), 10);
                const setGiorni = new Set(regola.giorni_fissi || []);
                if (setGiorni.has(dayIdx)) {
                    setGiorni.delete(dayIdx);
                } else {
                    setGiorni.add(dayIdx);
                }
                regola.giorni_fissi = Array.from(setGiorni);
                segnaModificheTurniNonSalvate();
                aggiornaTuttaUITurni();
            };
        });

        const btnRimuovi = card.querySelector('[data-action="rimuovi_autista"]');
        if (btnRimuovi) {
            btnRimuovi.onclick = function() {
                statoTurniCorrenteUI.regole_autisti = statoTurniCorrenteUI.regole_autisti.filter(r => r.codice_autista !== regola.codice_autista);
                cardTurniAperte.delete(regola.codice_autista);
                segnaModificheTurniNonSalvate();
                aggiornaTuttaUITurni();
            };
        }

        container.appendChild(card);
    });
}

function getNumeroGiorniMeseTurni(anno, meseIdx) {
    const isBisestile = (anno % 4 === 0 && anno % 100 !== 0) || (anno % 400 === 0);
    const giorniMesi = [31, isBisestile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return giorniMesi[meseIdx];
}

function renderizzaCalendarioETabelloneTurni() {
    const numGiorni = getNumeroGiorniMeseTurni(annoTurniCorrente, meseTurniCorrente);
    const containerRiepilogo = document.getElementById('contenitore_riepilogo_giorni');
    const tabellaExcel = document.getElementById('tabella_excel_turni');

    containerRiepilogo.innerHTML = '';
    let giorniScopertiMese = 0;

    const mappaAutistiMese = new Map();
    for (let g = 1; g <= numGiorni; g++) {
        const dIso = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, g);
        const confG = getRegoleEffettiveGiornoTurni(dIso);
        (confG.regole_autisti || []).forEach(r => {
            if (!mappaAutistiMese.has(r.codice_autista)) {
                mappaAutistiMese.set(r.codice_autista, r);
            }
        });
    }

    const autistiOrdinati = Array.from(mappaAutistiMese.values()).sort((a, b) =>
        String(a.nome_label || '').localeCompare(String(b.nome_label || ''), 'it', { sensitivity: 'base' })
    );

    if (autistiOrdinati.length === 0) {
        const contRiepVuoto = document.getElementById('contenitore_riepilogo_giorni');
        const tabExcelVuota = document.getElementById('tabella_excel_turni');
        const badgeRiep = document.getElementById('riepilogo_copertura_mese');
        if (badgeRiep) badgeRiep.textContent = '';
        if (contRiepVuoto) {
            contRiepVuoto.innerHTML = '<div class="msg-lista-info">Nessuna pianificazione turni attiva in questo periodo.</div>';
        }
        if (tabExcelVuota) {
            tabExcelVuota.innerHTML = '<tbody><tr><td class="msg-lista-info">Nessuna pianificazione turni attiva in questo periodo.</td></tr></tbody>';
        }
        return;
    }

    let theadHtml = '<thead><tr><th>Giorno</th>';
    autistiOrdinati.forEach(a => {
        const partiNome = String(a.nome_label || '').trim().split(/\s+/);
        const primaCol = partiNome[0] || '';
        const secondaCol = partiNome.slice(1).join(' ');
        theadHtml += `<th class="th-autista"><div class="th-autista-wrap"><span class="th-autista-col">${primaCol}</span>${secondaCol ? `<span class="th-autista-col">${secondaCol}</span>` : ''}</div></th>`;
    });
    theadHtml += '</tr></thead>';

    let tbodyHtml = '<tbody>';

    for (let g = 1; g <= numGiorni; g++) {
        const dataIso = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, g);
        const dataObj = new Date(annoTurniCorrente, meseTurniCorrente, g, 12, 0, 0);
        const nomeGiorno = GIORNI_SETTIMANA_TURNI_BREVE[dataObj.getDay()];
        const confGiorno = getRegoleEffettiveGiornoTurni(dataIso);
        const targetVeicoli = parseInt(confGiorno.num_veicoli_target, 10) || 0;

        let autistiAttivi = 0;
        const listaAssenti = [];
        const mappaStatiRiga = {};

        (confGiorno.regole_autisti || []).forEach(r => {
            const statoTeorico = calcolaStatoTeoricoGiornoTurni(r, dataObj);
            const chiaveExc = `${dataIso}_${r.codice_autista}`;
            const rawExc = eccezioniTurniSalvate[chiaveExc];
            const statoFinale = (rawExc === 'O' ? 'S' : rawExc) || statoTeorico;
            mappaStatiRiga[r.codice_autista] = {
                stato: statoFinale,
                teorico: statoTeorico
            };

            if (statoFinale === 'S') {
                autistiAttivi++;
            } else {
                const descMap = { R: 'Riposo', F: 'Ferie', P: 'Permesso', M: 'Malattia' };
                listaAssenti.push(`<span class="assente-nowrap">${r.nome_label} (${descMap[statoFinale] || statoFinale})</span>`);
            }
        });

        const scoperto = autistiAttivi < targetVeicoli;
        if (scoperto) giorniScopertiMese++;
        const autoOperative = Math.min(autistiAttivi, targetVeicoli);

        const rowRiep = document.createElement('div');
        rowRiep.className = 'cal-day-row';
        rowRiep.innerHTML = `
            <div class="cal-day-left">
                <span class="tacca-stato ${scoperto ? 'allerta' : ''}"></span>
                <span>${g} ${nomeGiorno}</span>
            </div>
            <div class="cal-day-right">
                <div class="${scoperto ? 'testo-rosso' : 'testo-verde'}">Autisti: ${autistiAttivi} • Auto operative: ${autoOperative}/${targetVeicoli}</div>
                <div class="cal-day-assenti">${listaAssenti.length > 0 ? listaAssenti.join(', ') : 'Tutti in servizio'}</div>
            </div>
        `;
        containerRiepilogo.appendChild(rowRiep);

        tbodyHtml += `<tr><td>${g} ${nomeGiorno}</td>`;
        autistiOrdinati.forEach(a => {
            const info = mappaStatiRiga[a.codice_autista] || { stato: 'R', teorico: 'R' };
            const st = info.stato;
            const cls = `stato-${st.toLowerCase()}`;
            tbodyHtml += `<td><button type="button" class="btn-cella-turno ${cls}" data-data="${dataIso}" data-codice="${a.codice_autista}" data-nome="${a.nome_label}" data-teorico="${info.teorico}">${st}</button></td>`;
        });
        tbodyHtml += '</tr>';
    }

    tbodyHtml += '</tbody>';
    tabellaExcel.innerHTML = theadHtml + tbodyHtml;

    const badgeCop = document.getElementById('riepilogo_copertura_mese');
    badgeCop.textContent = giorniScopertiMese === 0
        ? 'Copertura mese: 100% completa'
        : `Giorni scoperti nel mese: ${giorniScopertiMese}`;

    tabellaExcel.querySelectorAll('.btn-cella-turno').forEach(btn => {
        btn.onclick = function() {
            apriModaleEccezioneTurni(
                this.getAttribute('data-data'),
                this.getAttribute('data-codice'),
                this.getAttribute('data-nome'),
                this.getAttribute('data-teorico')
            );
        };
    });
}

function apriModaleEccezioneTurni(dataIso, codiceAutista, nomeAutista, statoTeorico) {
    const overlay = document.getElementById('modale_eccezione_giorno');
    const p = dataIso.split('-');
    const dataIt = `${p[2]}/${p[1]}/${p[0]}`;

    document.getElementById('titolo_modale_eccezione').textContent = `${nomeAutista} • ${dataIt}`;

    const opzioni = [
        { code: 'S', label: 'In servizio (S)' },
        { code: 'R', label: 'Riposo (R)' },
        { code: 'F', label: 'Ferie (F)' },
        { code: 'P', label: 'Permesso (P)' },
        { code: 'M', label: 'Malattia (M)' }
    ];

    const lista = document.getElementById('lista_bottoni_eccezione');
    lista.innerHTML = '';

    opzioni.forEach(op => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-modale-bianco btn-modale-full';
        btn.textContent = op.label;
        btn.onclick = function() {
            overlay.classList.add('hidden');
            salvaEccezioneTurnoDb(dataIso, codiceAutista, op.code, statoTeorico);
        };
        lista.appendChild(btn);
    });

    overlay.classList.remove('hidden');
}

function aggiornaSituazioneAttualeUITurni() {
    const elSituazione = document.getElementById('testo_situazione_attuale');
    if (!elSituazione) return;

    const numVeicoli = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
    const regole = statoTurniCorrenteUI.regole_autisti || [];

    if (regole.length === 0) {
        elSituazione.innerHTML = `<span class="testo-rosso">Nessun conducente configurato</span>`;
        return;
    }

    const ctx = creaContestoSimulazione360Turni(regole);
    const offsets = regole.map(r => parseInt(r.sfalzo, 10) || 0);
    const res = analizzaCoperturaVeloceTurni(ctx, offsets, numVeicoli);
    elSituazione.innerHTML = formattaBilancioCoperturaTurni(res);
}

function aggiornaTuttaUITurni() {
    const testoMese = document.getElementById('testo_mese_selezionato');
    const inputMese = document.getElementById('input_mese_turni');
    testoMese.textContent = `${NOMI_MESI_TURNI[meseTurniCorrente]} ${annoTurniCorrente}`;
    inputMese.value = `${annoTurniCorrente}-${String(meseTurniCorrente + 1).padStart(2, '0')}`;

    document.getElementById('valore_num_veicoli').textContent = statoTurniCorrenteUI.num_veicoli_target;

    const btnCalcola = document.getElementById('btn_calcola_ottimale');
    if (btnCalcola && !btnCalcola.classList.contains('in-calcolo')) {
        btnCalcola.textContent = 'CALCOLA SOLUZIONE OTTIMALE';
    }

    aggiornaSituazioneAttualeUITurni();
    renderizzaPianificazioniFutureTurni();
    renderizzaSimulazioniSalvateTurni();
    renderizzaCardsAutistiTurni();
    renderizzaCalendarioETabelloneTurni();
}

function chiediDataDecorrenzaTurni() {
    return new Promise(resolve => {
        const oggiIso = getOggiIsoTurni();
        const overlay = document.getElementById('modale_salva_decorrenza');
        const inputDec = document.getElementById('input_data_decorrenza');
        const btnAnnulla = document.getElementById('btn_annulla_salva_dec');
        const btnConferma = document.getElementById('btn_conferma_salva_dec');

        inputDec.min = oggiIso;
        inputDec.value = oggiIso;
        overlay.classList.remove('hidden');

        btnAnnulla.onclick = function() {
            overlay.classList.add('hidden');
            resolve(null);
        };

        btnConferma.onclick = function() {
            const val = inputDec.value;
            if (!val) return;
            overlay.classList.add('hidden');
            resolve(val);
        };
    });
}

function mostraModaleConfermaTurni({ titolo = 'Attenzione', testo = '', soloOk = false, opzioniSelect = null, labelSelect = '' }) {
    return new Promise(resolve => {
        const overlay = document.getElementById('modale_conferma_turni');
        const elTitolo = document.getElementById('titolo_modale_conf_turni');
        const elTesto = document.getElementById('testo_modale_conf_turni');
        const boxSel = document.getElementById('box_select_modale_turni');
        const lblSel = document.getElementById('label_select_modale_turni');
        const selEl = document.getElementById('select_modale_turni');
        const boxBottoni = document.getElementById('bottoni_modale_conf_turni');
        const btnNo = document.getElementById('btn_modale_turni_no');
        const btnSi = document.getElementById('btn_modale_turni_si');

        elTitolo.textContent = titolo;
        elTesto.textContent = testo;

        if (Array.isArray(opzioniSelect) && opzioniSelect.length > 0) {
            boxSel.classList.remove('hidden');
            lblSel.textContent = labelSelect || 'Seleziona';
            selEl.innerHTML = opzioniSelect.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
        } else {
            boxSel.classList.add('hidden');
            selEl.innerHTML = '';
        }

        if (soloOk) {
            boxBottoni.classList.add('btn-singolo-container');
            btnNo.classList.add('hidden');
            btnSi.textContent = 'OK';
        } else {
            boxBottoni.classList.remove('btn-singolo-container');
            btnNo.classList.remove('hidden');
            btnNo.textContent = 'NO';
            btnSi.textContent = 'SI';
        }

        overlay.classList.remove('hidden');

        btnNo.onclick = function() {
            overlay.classList.add('hidden');
            resolve(soloOk ? true : null);
        };

        btnSi.onclick = function() {
            overlay.classList.add('hidden');
            if (soloOk) {
                resolve(true);
            } else if (Array.isArray(opzioniSelect) && opzioniSelect.length > 0) {
                resolve(selEl.value);
            } else {
                resolve(true);
            }
        };
    });
}

async function avviaFlussoApplicaAlRealeTurni() {
    const oggiIso = getOggiIsoTurni();
    const numVeicoliPiano = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
    const numVeicoliReali = getConteggioVeicoliRealiTurni();

    if (numVeicoliPiano > numVeicoliReali) {
        await mostraModaleConfermaTurni({
            titolo: 'Veicoli insufficienti in Flotta',
            testo: `Stai applicando un piano con ${numVeicoliPiano} veicoli, ma in Gestione Flotta ne risultano registrati ${numVeicoliReali}. Registra prima il nuovo mezzo in Gestione Flotta.`,
            soloOk: true
        });
        return false;
    }

    if (numVeicoliPiano < numVeicoliReali) {
        const confMezzi = await mostraModaleConfermaTurni({
            titolo: 'Veicoli in meno rispetto alla Flotta',
            testo: `In Gestione Flotta hai ${numVeicoliReali} mezzi registrati, mentre stai applicando un piano con ${numVeicoliPiano} veicoli. Vuoi procedere comunque?`,
            soloOk: false
        });
        if (!confMezzi) return false;
    }

    const regoleCandidate = clonaRegoleTurni(statoTurniCorrenteUI.regole_autisti).map(normalizzaRegolaTurnoPrt);
    const virtuali = regoleCandidate.filter(r => String(r.codice_autista || '').startsWith('NEW_'));
    const codiciGiaNelPiano = new Set(
        regoleCandidate
            .filter(r => !String(r.codice_autista || '').startsWith('NEW_'))
            .map(r => r.codice_autista)
    );
    const nuoviConducentiRealiDisponibili = (conducentiTurniDb || []).filter(c => !codiciGiaNelPiano.has(c.codice));

    if (virtuali.length > nuoviConducentiRealiDisponibili.length) {
        await mostraModaleConfermaTurni({
            titolo: 'Nuovo autista non registrato',
            testo: 'Nel piano è presente un nuovo autista non ancora registrato. Inserisci prima il nuovo conducente in Gestione Dipendenti.',
            soloOk: true
        });
        return false;
    }

    const candidatiDisponibili = [...nuoviConducentiRealiDisponibili];
    for (const virt of virtuali) {
        if (candidatiDisponibili.length === 1) {
            const unico = candidatiDisponibili[0];
            const confUnico = await mostraModaleConfermaTurni({
                titolo: 'Conferma Nuovo Autista',
                testo: `Il nuovo autista è ${unico.label}?`,
                soloOk: false
            });
            if (!confUnico) return false;
            virt.codice_autista = unico.codice;
            virt.nome_label = unico.label;
            candidatiDisponibili.splice(0, 1);
        } else {
            const sceltoCodice = await mostraModaleConfermaTurni({
                titolo: 'Abbina Nuovo Autista',
                testo: `Seleziona il conducente reale registrato in Gestione Dipendenti da abbinare a ${virt.nome_label}:`,
                soloOk: false,
                labelSelect: 'Conducente registrato',
                opzioniSelect: candidatiDisponibili.map(c => ({ value: c.codice, label: c.label }))
            });
            if (!sceltoCodice) return false;
            const idxScelto = candidatiDisponibili.findIndex(c => c.codice === sceltoCodice);
            if (idxScelto === -1) return false;
            const sceltoObj = candidatiDisponibili[idxScelto];
            const confScelto = await mostraModaleConfermaTurni({
                titolo: 'Conferma Nuovo Autista',
                testo: `Confermi che il nuovo autista è ${sceltoObj.label}?`,
                soloOk: false
            });
            if (!confScelto) return false;
            virt.codice_autista = sceltoObj.codice;
            virt.nome_label = sceltoObj.label;
            candidatiDisponibili.splice(idxScelto, 1);
        }
    }

    const codiciFinaliPiano = new Set(regoleCandidate.map(r => r.codice_autista));
    const conducentiEsclusi = (conducentiTurniDb || []).filter(c => !codiciFinaliPiano.has(c.codice));

    if (conducentiEsclusi.length > 0) {
        const numAttiviReali = (conducentiTurniDb || []).length;
        const numPiano = regoleCandidate.length;
        const confMeno = await mostraModaleConfermaTurni({
            titolo: 'Autisti in meno',
            testo: `Hai ${numAttiviReali} conducenti abilitati alla guida attivi e stai applicando un piano con ${numPiano} autisti. Sei sicuro di voler procedere?`,
            soloOk: false
        });
        if (!confMeno) return false;
    }

    const dataDec = await chiediDataDecorrenzaTurni();
    if (!dataDec) return false;

    if (dataDec < oggiIso) {
        await mostraModaleConfermaTurni({
            titolo: 'Data non valida',
            testo: 'La data di decorrenza deve essere quella di oggi o una data futura.',
            soloOk: true
        });
        return false;
    }

    let codiceAutistaUscente = null;
    if (conducentiEsclusi.length > 0) {
        const dataParts = dataDec.split('-');
        const dataIt = `${dataParts[2]}/${dataParts[1]}/${dataParts[0]}`;
        const sceltoUscente = await mostraModaleConfermaTurni({
            titolo: 'Conducente in uscita',
            testo: `Quale conducente esce dalla turnazione? Verrà sospeso automaticamente dal ${dataIt}.`,
            soloOk: false,
            labelSelect: 'Conducente da sospendere',
            opzioniSelect: conducentiEsclusi.map(c => ({ value: c.codice, label: c.label }))
        });
        if (!sceltoUscente) return false;
        codiceAutistaUscente = sceltoUscente;
    }

    await eseguiSalvataggioRealeDefinitivoTurni(dataDec, numVeicoliPiano, regoleCandidate, codiceAutistaUscente);
    return true;
}

async function eseguiSalvataggioRealeDefinitivoTurni(dataDec, numVeicoliPiano, regoleFinali, codiceAutistaUscente) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token || !idPartnerTurniCorrente) return;

    clearTimeout(timerAutoSaveSimulazioneTurni);

    await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${idPartnerTurniCorrente}&tipo=eq.REALE&data_decorrenza=eq.${encodeURIComponent(dataDec)}`, {
        method: 'DELETE',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token
        }
    });

    const regolePulite = regoleFinali.map(r => {
        const norm = normalizzaRegolaTurnoPrt(r);
        delete norm.isNuovoAssunto;
        return norm;
    });

    const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni", {
        method: 'POST',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        },
        body: JSON.stringify({
            id_partner: idPartnerTurniCorrente,
            tipo: 'REALE',
            nome_simulazione: null,
            data_decorrenza: dataDec,
            num_veicoli_target: numVeicoliPiano,
            regole_autisti: regolePulite,
            codice_autista_uscente: codiceAutistaUscente || null
        })
    });

    if (res.ok) {
        const oggiIso = getOggiIsoTurni();
        if (idSimulazioneCorrenteTurni) {
            if (dataDec <= oggiIso) {
                await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idSimulazioneCorrenteTurni)}`, {
                    method: 'DELETE',
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token
                    }
                });
            } else {
                await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idSimulazioneCorrenteTurni)}`, {
                    method: 'PATCH',
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token,
                        'Content-Type': 'application/json',
                        'Prefer': 'return=minimal'
                    },
                    body: JSON.stringify({
                        data_decorrenza: dataDec,
                        num_veicoli_target: numVeicoliPiano,
                        regole_autisti: regolePulite
                    })
                });
            }
        }
        if (codiceAutistaUscente && dataDec <= oggiIso) {
            await applicaSospensioneAutistaUscenteDb(codiceAutistaUscente, token, chiaveAnon);
        }
        inModalitaSimulazioneTurni = false;
        idSimulazioneCorrenteTurni = null;
        nomeSimulazioneCorrenteTurni = '';
        modificheTurniNonSalvate = false;
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
        await caricaDatiTurniDb(false);
    }
}

function avviaStampaA4Turni(tipo) {
    const nomeMese = NOMI_MESI_TURNI[meseTurniCorrente];
    const titoloOriginale = document.title;

    document.getElementById('print_titolo').textContent =
        tipo === 'riepilogo'
            ? `Riepilogo Turni ${nomeMese} ${annoTurniCorrente}`
            : `Tabellone Mensile ${nomeMese} ${annoTurniCorrente}`;
    document.getElementById('print_sottotitolo').textContent =
        `Veicoli in flotta: ${statoTurniCorrenteUI.num_veicoli_target} • Conducenti: ${statoTurniCorrenteUI.regole_autisti.length}`;

    document.title = tipo === 'riepilogo'
        ? `Riepilogo_Turni_${nomeMese}_${annoTurniCorrente}`
        : `Tabellone_Mensile_${nomeMese}_${annoTurniCorrente}`;

    document.body.className = tipo === 'riepilogo' ? 'page-turni print-riepilogo' : 'page-turni print-tabellone';

    const ripristina = () => {
        document.body.className = 'page-turni';
        document.title = titoloOriginale;
        window.removeEventListener('afterprint', ripristina);
    };
    window.addEventListener('afterprint', ripristina);

    setTimeout(() => {
        window.print();
        setTimeout(ripristina, 500);
    }, 60);
}

function pdfEscapeTextTurni(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x20-\x7E]/g, ' ')
        .replace(/\\/g, '\\\\')
        .replace(/\(/g, '\\(')
        .replace(/\)/g, '\\)');
}

function raccogliGrigliaAnnualeAutistaTurni(autista, anno) {
    const giorniSettLettera = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
    let totServizio = 0;
    let totAssenze = 0;
    const griglia = Array.from({ length: 12 }, () => ({}));

    for (let m = 0; m < 12; m++) {
        const nGg = getNumeroGiorniMeseTurni(anno, m);
        for (let g = 1; g <= nGg; g++) {
            const dataIso = formattaDataIsoTurni(anno, m, g);
            const dataObj = new Date(anno, m, g, 12, 0, 0);
            const confGiorno = getRegoleEffettiveGiornoTurni(dataIso);
            const regolaAutista = (confGiorno.regole_autisti || []).find(r => r.codice_autista === autista.codice_autista) || autista;
            const teorico = calcolaStatoTeoricoGiornoTurni(regolaAutista, dataObj);
            const rawExc = eccezioniTurniSalvate[`${dataIso}_${autista.codice_autista}`];
            const stato = (rawExc === 'O' ? 'S' : rawExc) || teorico;

            if (stato === 'S') totServizio++;
            else totAssenze++;

            griglia[m][g] = { dow: giorniSettLettera[dataObj.getDay()], stato };
        }
    }

    return { griglia, totServizio, totAssenze };
}

function creaPdfCalendarioAnnualeAutistaTurni(autista, anno) {
    const pageW = 841.89;
    const pageH = 595.28;
    const marginL = 22;
    const tableTop = 532;
    const headerH = 20;
    const rowH = 15.2;
    const colMeseW = (pageW - 44) / 12;
    const subNumW = colMeseW * 0.24;
    const subDowW = colMeseW * 0.24;
    const subStW = colMeseW * 0.52;

    const coloriStato = {
        R: { bg: '0.99 0.85 0.85', fg: '0.72 0.10 0.10' },
        F: { bg: '0.84 0.97 0.88', fg: '0.06 0.45 0.18' },
        P: { bg: '0.85 0.92 0.99', fg: '0.08 0.34 0.65' },
        M: { bg: '1.00 0.95 0.78', fg: '0.58 0.40 0.00' }
    };

    const { griglia, totServizio, totAssenze } = raccogliGrigliaAnnualeAutistaTurni(autista, anno);
    const ops = ['0.45 w', '0 0 0 rg'];
    ops.push(`BT /F2 15 Tf ${marginL} 562 Td (${pdfEscapeTextTurni(`Calendario ${anno} - ${autista.nome_label}`)}) Tj ET`);
    ops.push('0.35 0.35 0.35 rg');
    ops.push(`BT /F1 8.5 Tf ${marginL} 547 Td (${pdfEscapeTextTurni(`Giorni in servizio: ${totServizio}   |   Riposi / Assenze: ${totAssenze}`)}) Tj ET`);

    for (let m = 0; m < 12; m++) {
        const xM = marginL + m * colMeseW;
        const yTop = tableTop - headerH;
        ops.push(`0.22 0.22 0.22 rg ${xM.toFixed(2)} ${yTop.toFixed(2)} ${colMeseW.toFixed(2)} ${headerH.toFixed(2)} re f`);
        ops.push(`0.40 0.40 0.40 RG ${xM.toFixed(2)} ${yTop.toFixed(2)} ${colMeseW.toFixed(2)} ${headerH.toFixed(2)} re S`);
        const textX = xM + Math.max(2, (colMeseW - NOMI_MESI_TURNI[m].length * 4.5) / 2);
        ops.push(`1 1 1 rg BT /F2 8 Tf ${textX.toFixed(2)} ${(yTop + 6.5).toFixed(2)} Td (${pdfEscapeTextTurni(NOMI_MESI_TURNI[m])}) Tj ET`);
    }

    for (let g = 1; g <= 31; g++) {
        const yRow = tableTop - headerH - g * rowH;
        for (let m = 0; m < 12; m++) {
            const xM = marginL + m * colMeseW;
            const cella = griglia[m][g];
            if (!cella) {
                ops.push(`0.96 0.96 0.96 rg ${xM.toFixed(2)} ${yRow.toFixed(2)} ${colMeseW.toFixed(2)} ${rowH.toFixed(2)} re f`);
                ops.push(`0.78 0.78 0.78 RG ${xM.toFixed(2)} ${yRow.toFixed(2)} ${colMeseW.toFixed(2)} ${rowH.toFixed(2)} re S`);
                continue;
            }
            const xSt = xM + subNumW + subDowW;
            const colCfg = coloriStato[cella.stato];
            ops.push(`1 1 1 rg ${xM.toFixed(2)} ${yRow.toFixed(2)} ${(subNumW + subDowW).toFixed(2)} ${rowH.toFixed(2)} re f`);
            ops.push(`${colCfg ? colCfg.bg : '1 1 1'} rg ${xSt.toFixed(2)} ${yRow.toFixed(2)} ${subStW.toFixed(2)} ${rowH.toFixed(2)} re f`);
            ops.push(`0.72 0.72 0.72 RG ${xM.toFixed(2)} ${yRow.toFixed(2)} ${subNumW.toFixed(2)} ${rowH.toFixed(2)} re S`);
            ops.push(`${(xM + subNumW).toFixed(2)} ${yRow.toFixed(2)} ${subDowW.toFixed(2)} ${rowH.toFixed(2)} re S`);
            ops.push(`${xSt.toFixed(2)} ${yRow.toFixed(2)} ${subStW.toFixed(2)} ${rowH.toFixed(2)} re S`);
            const numStr = String(g);
            const numX = xM + (subNumW - numStr.length * 3.8) / 2;
            ops.push(`0.15 0.15 0.15 rg BT /F1 7 Tf ${numX.toFixed(2)} ${(yRow + 4.8).toFixed(2)} Td (${numStr}) Tj ET`);
            const dowX = xM + subNumW + (subDowW - 4.2) / 2;
            ops.push(`0.35 0.35 0.35 rg BT /F1 7 Tf ${dowX.toFixed(2)} ${(yRow + 4.8).toFixed(2)} Td (${cella.dow}) Tj ET`);
            if (cella.stato !== 'S' && colCfg) {
                const stX = xSt + (subStW - 4.6) / 2;
                ops.push(`${colCfg.fg} rg BT /F2 7.5 Tf ${stX.toFixed(2)} ${(yRow + 4.6).toFixed(2)} Td (${cella.stato}) Tj ET`);
            }
        }
    }

    const yLeg = tableTop - headerH - 31 * rowH - 14;
    ops.push(`0.25 0.25 0.25 rg BT /F1 7.5 Tf ${marginL} ${yLeg.toFixed(2)} Td (${pdfEscapeTextTurni('Casella bianca = In servizio (S)   |   R = Riposo   |   F = Ferie   |   P = Permesso   |   M = Malattia')}) Tj ET`);
    return assemblaBlobPdfTurni(ops.join('\n'), pageW, pageH);
}

function assemblaBlobPdfTurni(streamContent, pageW, pageH) {
    const objects = [
        '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
        '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
        `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj`,
        '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
        '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
        `6 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`
    ];

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (const obj of objects) {
        offsets.push(pdf.length);
        pdf += obj + '\n';
    }
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    return new Blob([pdf], { type: 'application/pdf' });
}

async function scaricaCalendariAnnualiPdfTurni() {
    const primoGiornoIso = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, 1);
    const piano = getRegoleEffettiveGiornoTurni(primoGiornoIso);
    const autisti = [...(piano.regole_autisti || [])].sort((a, b) =>
        String(a.nome_label || '').localeCompare(String(b.nome_label || ''), 'it', { sensitivity: 'base' })
    );

    if (typeof window.showDirectoryPicker === 'function' && window.location.protocol.startsWith('http')) {
        try {
            const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
            for (const autista of autisti) {
                const slugNome = String(autista.nome_label || autista.codice_autista)
                    .trim()
                    .replace(/\s+/g, '_')
                    .replace(/[^a-zA-Z0-9_-]/g, '');
                const nomeFile = `Calendario_${annoTurniCorrente}_${slugNome}.pdf`;
                const blob = creaPdfCalendarioAnnualeAutistaTurni(autista, annoTurniCorrente);
                const fileHandle = await dirHandle.getFileHandle(nomeFile, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(blob);
                await writable.close();
            }
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }

    autisti.forEach((autista, idx) => {
        setTimeout(() => {
            const blob = creaPdfCalendarioAnnualeAutistaTurni(autista, annoTurniCorrente);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const slugNome = String(autista.nome_label || autista.codice_autista)
                .trim()
                .replace(/\s+/g, '_')
                .replace(/[^a-zA-Z0-9_-]/g, '');
            a.href = url;
            a.download = `Calendario_${annoTurniCorrente}_${slugNome}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
        }, idx * 250);
    });
}

function inizializzaTurni() {
    document.getElementById('btn_mese_prec').onclick = () => {
        if (meseTurniCorrente === 0) {
            meseTurniCorrente = 11;
            annoTurniCorrente--;
        } else {
            meseTurniCorrente--;
        }
        if (!modificheTurniNonSalvate) caricaStatoTurniPerMeseSelezionato();
        else aggiornaTuttaUITurni();
    };

    document.getElementById('btn_mese_succ').onclick = () => {
        if (meseTurniCorrente === 11) {
            meseTurniCorrente = 0;
            annoTurniCorrente++;
        } else {
            meseTurniCorrente++;
        }
        if (!modificheTurniNonSalvate) caricaStatoTurniPerMeseSelezionato();
        else aggiornaTuttaUITurni();
    };

    const inputMese = document.getElementById('input_mese_turni');
    inputMese.onchange = (e) => {
        if (!e.target.value) return;
        const p = e.target.value.split('-').map(Number);
        annoTurniCorrente = p[0];
        meseTurniCorrente = p[1] - 1;
        if (!modificheTurniNonSalvate) caricaStatoTurniPerMeseSelezionato();
        else aggiornaTuttaUITurni();
    };

    document.getElementById('box_selettore_mese').onclick = () => {
        if (typeof inputMese.showPicker === 'function') inputMese.showPicker();
        else inputMese.click();
    };

    document.getElementById('btn_veicoli_meno').onclick = () => {
        const attuale = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
        statoTurniCorrenteUI.num_veicoli_target = Math.max(0, attuale - 1);
        segnaModificheTurniNonSalvate();
        aggiornaTuttaUITurni();
    };

    document.getElementById('btn_veicoli_piu').onclick = () => {
        const attuale = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
        statoTurniCorrenteUI.num_veicoli_target = Math.min(99, attuale + 1);
        segnaModificheTurniNonSalvate();
        aggiornaTuttaUITurni();
    };

    document.getElementById('btn_calcola_ottimale').onclick = eseguiCalcoloOttimaleTurni;

    const boxDataDec = document.getElementById('box_input_data_decorrenza');
    const inputDataDec = document.getElementById('input_data_decorrenza');
    if (boxDataDec && inputDataDec) {
        boxDataDec.addEventListener('click', () => {
            if (typeof inputDataDec.showPicker === 'function') {
                inputDataDec.showPicker();
            } else {
                inputDataDec.focus();
                inputDataDec.click();
            }
        });
    }

    const overlayEccezione = document.getElementById('modale_eccezione_giorno');
    overlayEccezione.onclick = (e) => {
        if (e.target === overlayEccezione) {
            overlayEccezione.classList.add('hidden');
        }
    };

    document.getElementById('tab_vista_riepilogo').onclick = function() {
        vistaTurniAttiva = 'riepilogo';
        this.classList.add('attivo');
        document.getElementById('tab_vista_tabellone').classList.remove('attivo');
        document.getElementById('vista_riepilogo').classList.remove('hidden');
        document.getElementById('vista_tabellone').classList.add('hidden');
    };

    document.getElementById('tab_vista_tabellone').onclick = function() {
        vistaTurniAttiva = 'tabellone';
        this.classList.add('attivo');
        document.getElementById('tab_vista_riepilogo').classList.remove('attivo');
        document.getElementById('vista_tabellone').classList.remove('hidden');
        document.getElementById('vista_riepilogo').classList.add('hidden');
    };

    const overlayStampaTabellone = document.getElementById('modale_stampa_tabellone');
    overlayStampaTabellone.onclick = (e) => {
        if (e.target === overlayStampaTabellone) {
            overlayStampaTabellone.classList.add('hidden');
        }
    };

    document.getElementById('btn_stampa_riepilogo').onclick = () => avviaStampaA4Turni('riepilogo');
    document.getElementById('btn_stampa_tabellone').onclick = () => {
        overlayStampaTabellone.classList.remove('hidden');
    };
    document.getElementById('btn_opz_stampa_mese').onclick = () => {
        overlayStampaTabellone.classList.add('hidden');
        avviaStampaA4Turni('tabellone');
    };
    document.getElementById('btn_opz_scarica_pdf_annuali').onclick = () => {
        overlayStampaTabellone.classList.add('hidden');
        scaricaCalendariAnnualiPdfTurni();
    };

    aggiornaTuttaUITurni();
    caricaDatiTurniDb(false);
}