(function() {
    const chiaviIsolate = ['driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page', 'driverbutler_ricordami', 'driverbutler_lang', 'driverbutler_device_id'];
    
    function getPrefissoApp() {
        return 'pax_';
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
let itiProfiloPasseggero;

function getAdessoItalia() {
    const strItalia = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Rome' });
    return new Date(strItalia.replace(' ', 'T'));
}

function getOggiItaliaString() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
}

if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
}

document.addEventListener("DOMContentLoaded", function() {
    let linkFavicon = document.querySelector("link[rel~='icon']");
    if (!linkFavicon) {
        linkFavicon = document.createElement('link');
        linkFavicon.rel = 'icon';
        linkFavicon.type = 'image/png';
        linkFavicon.href = '../logo/icona-pwa.png';
        document.head.appendChild(linkFavicon);
    }

    if (localStorage.getItem('driverbutler_ricordami') === 'false' && !sessionStorage.getItem('finestra_attiva')) {
        esciAccount();
        return;
    }
    sessionStorage.setItem('finestra_attiva', 'true');

    const chkRicordami = document.getElementById('ricordami');
    if (chkRicordami) {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        if (isMobile) chkRicordami.checked = true;
    }

    const paginaCorrenteSicurezza = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];

    const blacklistPubblicaAccesso = [
        'index.html',
        'login.html',
        'registrazione.html',
        'pwreset.html',
        'assistenza.html'
    ];

    if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza)) {
        localStorage.setItem('driverbutler_last_page', window.location.href);
    }

    if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza) && !localStorage.getItem('driverbutler_auth_token')) {
        window.location.href = 'login.html';
        return;
    } else if (!blacklistPubblicaAccesso.includes(paginaCorrenteSicurezza)) {
        rinnovaSessioneSilenziosa(); 
        setInterval(rinnovaSessioneSilenziosa, 50 * 60 * 1000); 
    }
    
    if (paginaCorrenteSicurezza === 'index.html' && localStorage.getItem('driverbutler_auth_token')) {
        const ultimaPagina = localStorage.getItem('driverbutler_last_page') || 'dashboard.html';
        window.location.replace(ultimaPagina);
        return;
    }

    const hashCheck = window.location.hash.substring(1);
    const hashParams = new URLSearchParams(hashCheck);

    if (hashParams.get('type') === 'email_change' || hashParams.has('error_description')) {
        const chiaviDaCancellare = [
            'driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user',
            'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
            'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
            'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
            'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
            'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
        ];

        chiaviDaCancellare.forEach(chiave => localStorage.removeItem(chiave));

        if (hashParams.has('error') || hashParams.has('error_description')) {
            window.location.href = 'login.html?email_err=1';
        } else {
            window.location.href = 'login.html?email_changed=1';
        }
        return;
    }

    if (window.location.search.includes('email_changed=1')) {
        const msgBox = document.getElementById('messaggio_cambio_email');
        if (msgBox) {
            msgBox.classList.remove('hidden');
            const lang = localStorage.getItem('driverbutler_lang') || 'it';
            msgBox.innerHTML = traduzioni[lang].msg_email_confermata || "Email confermata con successo. Effettua il login con le tue nuove credenziali.";
        }
    }

    if (window.location.search.includes('email_err=1')) {
        const msgBox = document.getElementById('messaggio_cambio_email');
        if (msgBox) {
            msgBox.classList.remove('hidden');
            msgBox.classList.add('box-messaggio-errore');
            const lang = localStorage.getItem('driverbutler_lang') || 'it';
            msgBox.innerHTML = traduzioni[lang].msg_email_errore || "Il link di conferma è scaduto o non valido. Ripeti la procedura dal tuo profilo.";
        }
    }
	
    if (document.getElementById('formLogin') && window.location.hash.includes('access_token') && window.location.hash.includes('type=signup')) {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        
        if (accessToken) {
            localStorage.setItem('driverbutler_auth_token', accessToken);
            if (refreshToken) localStorage.setItem('driverbutler_refresh_token', refreshToken);
            
            window.history.replaceState(null, null, window.location.pathname);
            
            const btnSubmit = document.querySelector('#formLogin button[type="submit"]');
            if (btnSubmit) {
                btnSubmit.disabled = true;
            }

            const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
            
            fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + accessToken }
            })
            .then(res => res.json())
            .then(userData => {
                const userId = userData.id;
                return fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}&select=id_passeggero`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + accessToken }
                });
            })
            .then(res => res.json())
            .then(datiPasseggero => {
                localStorage.setItem('driverbutler_ruolo', 'passeggeri');
                window.location.href = 'dashboard.html';
            })
            .catch(errore => {
                console.error(errore);
                window.location.href = 'login.html';
            });
            return;
        }
    }

    inizializzaMenuPasseggeri();
    applicaTraduzioni();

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
        itiProfiloPasseggero = window.intlTelInput(inputTelProfilo, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    if (document.getElementById('tel_passeggero') && typeof inizializzaPrenotazione === 'function') {
        inizializzaPrenotazione();
    }

    if (document.getElementById('view_nome_pax')) {
        caricaRiepilogo();
    }

    if (document.getElementById('dash_nome_utente') || document.getElementById('profilo_nome') || document.getElementById('btn_modifica_password') || document.getElementById('card_viaggi_edit') || document.getElementById('card_storico') || document.getElementById('form_assistenza_interna') || document.getElementById('form_prenotazione')) {
        caricaDatiDashboardPasseggero();
    }

    if (document.getElementById('lista_viaggi_attivi_edit')) {
        inizializzaModuloModificaViaggio();
        caricaViaggiProgrammati();
    }

    if (document.getElementById('lista_viaggi_passati')) {
        caricaStoricoViaggi();
    }

    const btnPrenota = document.getElementById('btn_prenota_servizio');
    if (btnPrenota) {
        btnPrenota.addEventListener('click', function() {
            window.location.href = 'prenotazione.html';
        });
    }

    const formProfilo = document.getElementById('formModificaProfilo');
    if (formProfilo) {
        formProfilo.addEventListener('submit', function(event) {
            if (typeof aggiornaProfilo === 'function') aggiornaProfilo(event);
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

    const checkFattura = document.getElementById('profilo_richiedeFattura');
    if (checkFattura) {
        checkFattura.addEventListener('change', function() {
            if (typeof verificaChiusuraFatturazione === 'function') {
                verificaChiusuraFatturazione();
            }
        });
    }

    const btnAnnullaChiusura = document.getElementById('btn_annulla_chiusura');
    if (btnAnnullaChiusura) {
        btnAnnullaChiusura.addEventListener('click', function() {
            if (typeof annullaChiusuraFatturazione === 'function') {
                annullaChiusuraFatturazione();
            }
        });
    }

    const btnConfermaChiusura = document.getElementById('btn_conferma_chiusura');
    if (btnConfermaChiusura) {
        btnConfermaChiusura.addEventListener('click', function() {
            if (typeof confermaChiusuraFatturazione === 'function') {
                confermaChiusuraFatturazione();
            }
        });
    }

    const btnModificaPassword = document.getElementById('btn_modifica_password');
    if (btnModificaPassword) {
        btnModificaPassword.addEventListener('click', function() {
            if (typeof modificaPassword === 'function') modificaPassword();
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

    const btnChiudiIos = document.getElementById('btn_chiudi_ios_popup');
    if (btnChiudiIos) {
        btnChiudiIos.addEventListener('click', function() {
            if (typeof chiudiPopupIOS === 'function') {
                chiudiPopupIOS();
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

    const inputPass = document.getElementById('password');
    const inputConfPass = document.getElementById('confermaPassword');
    
    if (inputPass) {
        inputPass.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_server');
            nascondiMessaggioBottone('messaggio_errore_server_cambio');
            if (typeof validaComplessitaPassword === 'function') validaComplessitaPassword();
            if (inputConfPass && typeof verificaCoincidenzaPassword === 'function') verificaCoincidenzaPassword();
        });
    }
    
    if (inputConfPass) {
        inputConfPass.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_server');
            nascondiMessaggioBottone('messaggio_errore_server_cambio');
            if (typeof verificaCoincidenzaPassword === 'function') verificaCoincidenzaPassword();
        });
    }

    const formLogin = document.getElementById('formLogin');
    if (formLogin) formLogin.addEventListener('submit', inviaLogin);

    const btnVerificaOtpLogin = document.getElementById('btn_verifica_otp_login');
    if (btnVerificaOtpLogin) btnVerificaOtpLogin.addEventListener('click', verificaOtpLogin);

    const linkNuovoOtpLogin = document.getElementById('link_invia_nuovo_otp_login');
    if (linkNuovoOtpLogin) linkNuovoOtpLogin.addEventListener('click', inviaNuovoOtpLogin);

    const inputOtpLogin = document.getElementById('otp_code_login');
    if (inputOtpLogin) {
        inputOtpLogin.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp_login');
        });
    }

    const btnMostraPassword = document.getElementById('btn_mostra_password');
    if (btnMostraPassword) {
        btnMostraPassword.addEventListener('click', function() {
            togglePassword('password', this);
        });
    }
    
    const btnMostraConfPassword = document.getElementById('btn_mostra_conferma_password');
    if (btnMostraConfPassword) {
        btnMostraConfPassword.addEventListener('click', function() {
            togglePassword('confermaPassword', this);
        });
    }

    const formRecuperoPassword = document.getElementById('formRecuperoPassword');
    if (formRecuperoPassword) formRecuperoPassword.addEventListener('submit', richiediResetPassword);

    const formResetPassword = document.getElementById('formResetPassword');
    if (formResetPassword) formResetPassword.addEventListener('submit', inviaNuovaPassword);

    const linkNuovoOtpReset = document.getElementById('link_invia_nuovo_otp_reset');
    if (linkNuovoOtpReset) linkNuovoOtpReset.addEventListener('click', tornaARichiestaReset);

    const inputOtpReset = document.getElementById('otp_code_reset');
    if (inputOtpReset) {
        inputOtpReset.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp_reset');
        });
    }

    const formRegistrazionePasseggero = document.getElementById('formRegistrazionePasseggero');
    if (formRegistrazionePasseggero) formRegistrazionePasseggero.addEventListener('submit', inviaRegistrazionePasseggero);

    const btnVerificaOtp = document.getElementById('btn_verifica_otp');
    if (btnVerificaOtp) btnVerificaOtp.addEventListener('click', verificaOtpRegistrazione);

    const linkNuovoOtp = document.getElementById('link_invia_nuovo_otp');
    if (linkNuovoOtp) linkNuovoOtp.addEventListener('click', inviaNuovoOtpRegistrazione);

    const inputOtp = document.getElementById('otp_code');
    if (inputOtp) {
        inputOtp.addEventListener('input', function() {
            nascondiMessaggioBottone('messaggio_errore_otp');
        });
    }

    const chkRichiedeFattura = document.getElementById('richiedeFattura');
    if (chkRichiedeFattura) chkRichiedeFattura.addEventListener('change', toggleFatturazione);

    const btnConfermaPrenotazione = document.getElementById('btn_conferma_prenotazione');
    if (btnConfermaPrenotazione) btnConfermaPrenotazione.addEventListener('click', confermaPrenotazione);

    const btnModificaPrenotazione = document.getElementById('btn_modifica_prenotazione');
    if (btnModificaPrenotazione) {
        btnModificaPrenotazione.addEventListener('click', function() {
            window.location.href = 'prenotazione.html';
        });
    }

    const puliziaErroriModuli = [
        { selector: '#formLogin', msgId: 'messaggio_errore_server_login' },
        { selector: '#form_sicurezza_password_email', msgId: 'msg_errore_password_email' },
        { selector: '#formModificaProfilo', msgId: 'msg_stato_profilo' },
        { selector: '#formRecuperoPassword', msgId: 'msg_recupero' },
        { selector: '#formRegistrazionePasseggero', msgId: 'messaggio_errore_server' },
        { selector: '#form_assistenza', msgId: 'msg_stato_assistenza' },
        { selector: '#form_assistenza_interna', msgId: 'msg_stato_assistenza_interna' }
    ];

    puliziaErroriModuli.forEach(({ selector, msgId }) => {
        const formEl = document.querySelector(selector);
        if (formEl) {
            formEl.addEventListener('input', () => nascondiMessaggioBottone(msgId));
            formEl.addEventListener('change', () => nascondiMessaggioBottone(msgId));
        }
    });

    ['btn_annulla_chiusura', 'btn_conferma_chiusura'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', () => nascondiMessaggioBottone('msg_stato_profilo'));
    });

    ['partenza', 'arrivo'].forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.addEventListener('input', () => nascondiMessaggioBottone('errore_vettura'));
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
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const btnSubmit = document.querySelector('#formLogin button[type="submit"]');
    btnSubmit.disabled = true;
    mostraMessaggioBottone('messaggio_errore_server_login', dict.js_login_loading, 'neutro');
    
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
                throw new Error(dict.js_login_err_active);
            }
            
            throw new Error(dict.js_login_err_invalid);
        }

        const datiSessione = await risposta.json();
        const userId = datiSessione.user.id;
        
        const checkResponse = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}&select=id_passeggero,linguaggio`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + datiSessione.access_token }
        });
        const datiPasseggero = await checkResponse.json();

        if (!datiPasseggero || datiPasseggero.length === 0) {
            throw new Error(dict.js_login_err_pax);
        }
        if (datiPasseggero[0].linguaggio) {
            localStorage.setItem('driverbutler_lang', datiPasseggero[0].linguaggio);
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
            caches.open('driverbutler-pax-session').then(cache => {
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }

        storage.setItem('driverbutler_auth_token', datiSessione.access_token);
        storage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);

        const ultimoUtente = localStorage.getItem('driverbutler_last_user');
        if (ultimoUtente && ultimoUtente !== userId) {
            const chiaviDaCancellare = [
                'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
                'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
                'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
                'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
                'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
            ];
            chiaviDaCancellare.forEach(chiave => localStorage.removeItem(chiave));
        }
        localStorage.setItem('driverbutler_last_user', userId);
        
        nascondiMessaggioBottone('messaggio_errore_server_login');
        storage.setItem('driverbutler_ruolo', 'passeggeri');
        window.location.href = 'dashboard.html';

    } catch (errore) {
        if (errore.message === dict.js_login_err_active) {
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
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const email = document.getElementById('email').value.trim();
    const token = document.getElementById('otp_code_login').value.trim();
    const btnVerifica = document.getElementById('btn_verifica_otp_login');

    nascondiMessaggioBottone('messaggio_errore_otp_login');

    if (token.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp_login', dict.js_otp_err_length || "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    btnVerifica.disabled = true;
    mostraMessaggioBottone('messaggio_errore_otp_login', dict.js_login_loading || "Verifica in corso...", 'neutro');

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

        const checkResponse = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}&select=id_passeggero,linguaggio`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + datiSessione.access_token }
        });
        const datiPasseggero = await checkResponse.json();

        if (!datiPasseggero || datiPasseggero.length === 0) {
            throw new Error(dict.js_login_err_pax || "Account non autorizzato come Passeggero.");
        }
        if (datiPasseggero[0].linguaggio) {
            localStorage.setItem('driverbutler_lang', datiPasseggero[0].linguaggio);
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
            caches.open('driverbutler-pax-session').then(cache => {
                cache.put('/auth-status', new Response(JSON.stringify({ ricordami: usaLocalStorage })));
            });
        }

        storage.setItem('driverbutler_auth_token', datiSessione.access_token);
        storage.setItem('driverbutler_refresh_token', datiSessione.refresh_token);

        const ultimoUtente = localStorage.getItem('driverbutler_last_user');
        if (ultimoUtente && ultimoUtente !== userId) {
            const chiaviDaCancellare = [
                'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
                'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
                'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
                'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
                'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
            ];
            chiaviDaCancellare.forEach(chiave => localStorage.removeItem(chiave));
        }
        localStorage.setItem('driverbutler_last_user', userId);
        
        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_otp_login');
        storage.setItem('driverbutler_ruolo', 'passeggeri');
        window.location.href = 'dashboard.html';

    } catch (errore) {
        btnVerifica.disabled = false;
        btnVerifica.blur();
        const testoErrore = errore.message === (dict.js_login_err_pax || "Account non autorizzato come Passeggero.") ? errore.message : (dict.js_otp_err_invalid || "Codice errato o scaduto.");
        mostraMessaggioBottone('messaggio_errore_otp_login', testoErrore, 'errore');
    }
}

async function inviaNuovoOtpLogin(event) {
    event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const email = document.getElementById('email').value.trim();

    const link = document.getElementById('link_invia_nuovo_otp_login');
    const testoOriginale = link.textContent;
    link.textContent = dict.js_rec_loading || "Invio in corso...";
    link.style.pointerEvents = "none";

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

        mostraMessaggioBottone('messaggio_errore_otp_login', dict.js_rec_success || "Nuovo codice inviato!", 'neutro');
        setTimeout(() => {
            nascondiMessaggioBottone('messaggio_errore_otp_login');
        }, 5000);

        link.textContent = testoOriginale;
        link.style.pointerEvents = "auto";

    } catch (errore) {
        link.textContent = testoOriginale;
        link.style.pointerEvents = "auto";
        mostraMessaggioBottone('messaggio_errore_otp_login', dict.js_rec_conn_err || "Errore di connessione. Riprova.", 'errore');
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
    const pass = document.getElementById('password').value;
    const confermaPass = document.getElementById('confermaPassword').value;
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

function toggleFatturazione() {
    const spunta = document.getElementById('richiedeFattura').checked;
    const sezione = document.getElementById('sezione_fatturazione');
    const campiFatturazione = [
        'ragioneSociale', 'piva_cf', 'codice_sdi', 'pec',
        'indirizzo_via', 'indirizzo_cap', 'indirizzo_citta', 'indirizzo_provincia'
    ];

    if (spunta) {
        sezione.classList.remove('hidden');
        campiFatturazione.forEach(id => document.getElementById(id).required = true);
    } else {
        sezione.classList.add('hidden');
        campiFatturazione.forEach(id => {
            const el = document.getElementById(id);
            el.required = false;
            el.value = '';
        });
    }
}

function verificaChiusuraFatturazione() {
    const spunta = document.getElementById('profilo_richiedeFattura');
    const alertBox = document.getElementById('alert_chiusura_fatturazione');

    if (!spunta.checked) {
        let haDati = false;
        const campiFatturazione = [
            'profilo_ragioneSociale', 'profilo_piva_cf', 'profilo_codice_sdi', 'profilo_pec',
            'profilo_indirizzo_via', 'profilo_indirizzo_cap', 'profilo_indirizzo_citta', 'profilo_indirizzo_provincia'
        ];

        campiFatturazione.forEach(id => {
            const el = document.getElementById(id);
            if (el && el.value.trim() !== '') {
                haDati = true;
            }
        });

        if (haDati) {
            if (alertBox) alertBox.classList.remove('hidden');
        } else {
            if (alertBox) alertBox.classList.add('hidden');
            toggleFatturazioneProfiloReale(false);
        }
    } else {
        if (alertBox) alertBox.classList.add('hidden');
        toggleFatturazioneProfiloReale(true);
    }
}

function annullaChiusuraFatturazione() {
    document.getElementById('profilo_richiedeFattura').checked = true;
    document.getElementById('alert_chiusura_fatturazione').classList.add('hidden');
    toggleFatturazioneProfiloReale(true);
}

function confermaChiusuraFatturazione() {
    document.getElementById('profilo_richiedeFattura').checked = false;
    document.getElementById('alert_chiusura_fatturazione').classList.add('hidden');

    const campiFatturazione = [
        'profilo_ragioneSociale', 'profilo_piva_cf', 'profilo_codice_sdi', 'profilo_pec',
        'profilo_indirizzo_via', 'profilo_indirizzo_cap', 'profilo_indirizzo_citta', 'profilo_indirizzo_provincia'
    ];

    campiFatturazione.forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = '';
    });

    toggleFatturazioneProfiloReale(false);
}

function toggleFatturazioneProfiloReale(stato) {
    const sezione = document.getElementById('sezione_fatturazione_profilo');
    const campiFatturazione = [
        'profilo_ragioneSociale', 'profilo_piva_cf', 'profilo_codice_sdi', 'profilo_pec',
        'profilo_indirizzo_via', 'profilo_indirizzo_cap', 'profilo_indirizzo_citta', 'profilo_indirizzo_provincia'
    ];

    if (stato) {
        sezione.classList.remove('hidden');
        campiFatturazione.forEach(id => document.getElementById(id).required = true);
    } else {
        sezione.classList.add('hidden');
        campiFatturazione.forEach(id => {
            const el = document.getElementById(id);
            el.required = false;
        });
    }
}

async function inviaRegistrazionePasseggero(event) {
    event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    nascondiMessaggioBottone('messaggio_errore_server');

    if (!validaComplessitaPassword() || !verificaCoincidenzaPassword()) {
        return;
    }

    const btnSubmit = document.getElementById('btn_invia_registrazione');
    if (btnSubmit) {
        btnSubmit.disabled = true;
    }
    mostraMessaggioBottone('messaggio_errore_server', dict.js_reg_loading || "Elaborazione...", 'neutro');

    const urlAuth = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/signup";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const email = document.getElementById('email').value;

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

        const richiedeFattura = document.getElementById('richiedeFattura').checked;
        const nomeReg = document.getElementById('nome').value.trim();
        const cognomeReg = document.getElementById('cognome').value.trim();

        const corpoDati = {
            display_name: `${nomeReg} ${cognomeReg}`.trim(),
            nome: nomeReg,
            cognome: cognomeReg,
            telefono: telefonoFinale,
            richiede_fattura: richiedeFattura,
            ragione_sociale: richiedeFattura ? document.getElementById('ragioneSociale').value : null,
            piva_cf: richiedeFattura ? document.getElementById('piva_cf').value : null,
            codice_sdi: richiedeFattura ? document.getElementById('codice_sdi').value : null,
            pec: richiedeFattura ? document.getElementById('pec').value : null,
            indirizzo_via: richiedeFattura ? document.getElementById('indirizzo_via').value : null,
            indirizzo_cap: richiedeFattura ? document.getElementById('indirizzo_cap').value : null,
            indirizzo_citta: richiedeFattura ? document.getElementById('indirizzo_citta').value : null,
            indirizzo_provincia: richiedeFattura ? document.getElementById('indirizzo_provincia').value : null,
            notifica_push: true,
            notifica_email: false,
            linguaggio: linguaAttuale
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
            throw new Error(authError.msg || authError.message || "Errore credenziali");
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

        let testoErrore = (dict.js_reg_err_generic || "Errore: ") + errore.message;
        
        if (errore.message === "EMAIL_ESISTENTE" || errore.message.toLowerCase().includes("user already registered") || errore.message.toLowerCase().includes("already")) {
            testoErrore = dict.js_reg_err_exists;
        } else if (errore.message.toLowerCase().includes("sending confirmation email") || errore.message.toLowerCase().includes("rate limit")) {
            testoErrore = dict.js_reg_err_email_send;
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
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const email = document.getElementById('email').value;
    const token = document.getElementById('otp_code').value.trim();
    const btnVerifica = document.getElementById('btn_verifica_otp');

    nascondiMessaggioBottone('messaggio_errore_otp');

    if (token.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp', dict.js_otp_err_length || "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    btnVerifica.disabled = true;
    mostraMessaggioBottone('messaggio_errore_otp', dict.js_login_loading || "Verifica in corso...", 'neutro');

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
        localStorage.setItem('driverbutler_ruolo', 'passeggeri');
        
        const userId = datiSessione.user.id;
        localStorage.setItem('driverbutler_last_user', userId);

        if (typeof svuotaBozze === 'function') svuotaBozze();
        
        nascondiMessaggioBottone('messaggio_errore_otp');
        window.location.href = 'dashboard.html';

    } catch (errore) {
        btnVerifica.disabled = false;
        btnVerifica.blur();
        mostraMessaggioBottone('messaggio_errore_otp', dict.js_otp_err_invalid || "Codice errato o scaduto.", 'errore');
    }
}

async function inviaNuovoOtpRegistrazione(event) {
    event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const email = document.getElementById('email').value;

    const link = document.getElementById('link_invia_nuovo_otp');
    const testoOriginale = link.textContent;
    link.textContent = dict.js_rec_loading || "Invio in corso...";
    link.style.pointerEvents = "none";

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

        mostraMessaggioBottone('messaggio_errore_otp', dict.js_rec_success || "Nuovo codice inviato!", 'neutro');
        setTimeout(() => {
            nascondiMessaggioBottone('messaggio_errore_otp');
        }, 5000);

        link.textContent = testoOriginale;
        link.style.pointerEvents = "auto";

    } catch (errore) {
        link.textContent = testoOriginale;
        link.style.pointerEvents = "auto";
        mostraMessaggioBottone('messaggio_errore_otp', dict.js_rec_conn_err || "Errore di connessione. Riprova.", 'errore');
    }
}

function leggiCachePax(chiave) {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return null;
        const raw = localStorage.getItem(`pax_cache_${userId}_${chiave}`);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function salvaCachePax(chiave, dati) {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        localStorage.setItem(`pax_cache_${userId}_${chiave}`, JSON.stringify(dati));
    } catch (e) {}
}

function svuotaCachePax() {
    try {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith('pax_cache_')) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
}

function applicaDatiPasseggeroUI(passeggero) {
    if (!passeggero) return;
    const nomeCompleto = `${passeggero.nome || ''} ${passeggero.cognome || ''}`.trim();

    if (document.getElementById('dash_nome_utente')) {
        document.getElementById('dash_nome_utente').textContent = nomeCompleto;
    }
    if (document.getElementById('dash_codice_cliente')) {
        document.getElementById('dash_codice_cliente').textContent = passeggero.codice_passeggero;
    }
    if (document.getElementById('contenitore_voti_pendenti') && passeggero.codice_passeggero) {
        caricaVotiPendentiDashboard(passeggero.codice_passeggero, passeggero);
    }
    
    const haBozzaPrenotazione = localStorage.getItem('pax_db_draft_prenotazione.html_nome_passeggero') !== null
        || localStorage.getItem('pax_db_draft_prenotazione.html_cognome_passeggero') !== null
        || localStorage.getItem('pax_db_draft_prenotazione.html_chk_referente') !== null;

    if (document.getElementById('nome_passeggero') && !localStorage.getItem('db_nome_passeggero') && !localStorage.getItem('db_cognome_passeggero') && !haBozzaPrenotazione) {
        if (passeggero.richiede_fattura) {
            document.getElementById('chk_referente').checked = true;
            gestisciVisualizzazioneReferente();
            document.getElementById('nome_referente').value = passeggero.ragione_sociale || nomeCompleto || '';
            if (itiReferente && passeggero.telefono) {
                itiReferente.setNumber(passeggero.telefono);
            }
            localStorage.setItem('driverbutler_is_business', 'true');
        } else {
            document.getElementById('nome_passeggero').value = passeggero.nome || '';
            if (document.getElementById('cognome_passeggero')) {
                document.getElementById('cognome_passeggero').value = passeggero.cognome || '';
            }
            if (itiPasseggero && passeggero.telefono) {
                itiPasseggero.setNumber(passeggero.telefono);
            }
            localStorage.setItem('driverbutler_is_business', 'false');
            localStorage.setItem('driverbutler_privato_nome', passeggero.nome || '');
            localStorage.setItem('driverbutler_privato_cognome', passeggero.cognome || '');
            localStorage.setItem('driverbutler_privato_tel', passeggero.telefono || '');
            
            const labelRef = document.querySelector('label[for="chk_referente"]');
            if (labelRef) {
                const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
                labelRef.textContent = traduzioni[linguaAttuale].js_prenotazione_terzi;
            }
        }
    }
    
    if (document.getElementById('profilo_nome')) {
        document.getElementById('profilo_nome').value = passeggero.nome || '';
        if (document.getElementById('profilo_cognome')) {
            document.getElementById('profilo_cognome').value = passeggero.cognome || '';
        }
        document.getElementById('profilo_email').value = passeggero.email || '';
        if (itiProfiloPasseggero && passeggero.telefono) {
            itiProfiloPasseggero.setNumber(passeggero.telefono);
        }
        
        document.getElementById('profilo_richiedeFattura').checked = passeggero.richiede_fattura;
        if (passeggero.richiede_fattura) {
            document.getElementById('sezione_fatturazione_profilo').classList.remove('hidden');
            document.getElementById('profilo_ragioneSociale').value = passeggero.ragione_sociale || '';
            document.getElementById('profilo_piva_cf').value = passeggero.piva_cf || '';
            document.getElementById('profilo_codice_sdi').value = passeggero.codice_sdi || '';
            document.getElementById('profilo_pec').value = passeggero.pec || '';
            document.getElementById('profilo_indirizzo_via').value = passeggero.indirizzo_via || '';
            document.getElementById('profilo_indirizzo_cap').value = passeggero.indirizzo_cap || '';
            document.getElementById('profilo_indirizzo_citta').value = passeggero.indirizzo_citta || '';
            document.getElementById('profilo_indirizzo_provincia').value = passeggero.indirizzo_provincia || '';
        } else {
            document.getElementById('sezione_fatturazione_profilo').classList.add('hidden');
        }

        document.getElementById('profilo_notificaPush').checked = passeggero.notifica_push;
    }
    
    if (typeof applicaBozze === 'function') applicaBozze();
}

async function caricaDatiDashboardPasseggero() {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const cacheProfilo = leggiCachePax('profilo');
    if (cacheProfilo) {
        applicaDatiPasseggeroUI(cacheProfilo);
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
        const userId = userData.id;
        localStorage.setItem('driverbutler_last_user', userId);

        const dbRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const dbData = await dbRes.json();

        if (dbData && dbData.length > 0) {
            const passeggero = dbData[0];
            if (JSON.stringify(passeggero) !== JSON.stringify(cacheProfilo)) {
                salvaCachePax('profilo', passeggero);
                if (!moduloSporco) {
                    applicaDatiPasseggeroUI(passeggero);
                }
            }
            aggiornaVisibilitaBottoneNotificheSidebarPax();
        } else {
            esciAccount();
        }
    } catch (error) {
        localStorage.removeItem('driverbutler_auth_token');
        window.location.href = 'login.html';
    }
}

async function aggiornaProfilo(event) {
    event.preventDefault();

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    nascondiMessaggioBottone('msg_stato_profilo');

    const btnSubmit = document.querySelector('#formModificaProfilo button[type="submit"]');

    const alertBox = document.getElementById('alert_chiusura_fatturazione');
    if (alertBox && !alertBox.classList.contains('hidden')) {
        mostraMessaggioBottone('msg_stato_profilo', dict.js_prof_err_vat, 'errore');
        return;
    }

    btnSubmit.disabled = true;
    mostraMessaggioBottone('msg_stato_profilo', dict.js_prof_loading || "Salvataggio in corso...", 'neutro');

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    
    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const userData = await userRes.json();

        const nuovaEmail = document.getElementById('profilo_email').value.trim();
        const userId = userData.id;
        let prefissoTel = "+" + itiProfiloPasseggero.getSelectedCountryData().dialCode;
        let numeroDigitato = document.getElementById('profilo_telefono').value.trim();
        let telefonoFinale = (numeroDigitato.startsWith('+') ? numeroDigitato : (prefissoTel + numeroDigitato)).replace(/\s+/g, '');

        const richiedeFattura = document.getElementById('profilo_richiedeFattura').checked;
        const nomeProf = document.getElementById('profilo_nome').value.trim();
        const cognomeProf = document.getElementById('profilo_cognome').value.trim();
        const nomeCompletoProf = `${nomeProf} ${cognomeProf}`.trim();
        const pushAttivo = document.getElementById('profilo_notificaPush').checked;
        const urlPatch = `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}`;
        const corpoDati = {
            nome: nomeProf,
            cognome: cognomeProf,
            telefono: telefonoFinale,
            richiede_fattura: richiedeFattura,
            ragione_sociale: richiedeFattura ? document.getElementById('profilo_ragioneSociale').value : null,
            piva_cf: richiedeFattura ? document.getElementById('profilo_piva_cf').value : null,
            codice_sdi: richiedeFattura ? document.getElementById('profilo_codice_sdi').value : null,
            pec: richiedeFattura ? document.getElementById('profilo_pec').value : null,
            indirizzo_via: richiedeFattura ? document.getElementById('profilo_indirizzo_via').value : null,
            indirizzo_cap: richiedeFattura ? document.getElementById('profilo_indirizzo_cap').value : null,
            indirizzo_citta: richiedeFattura ? document.getElementById('profilo_indirizzo_citta').value : null,
            indirizzo_provincia: richiedeFattura ? document.getElementById('profilo_indirizzo_provincia').value : null,
            notifica_push: pushAttivo,
            notifica_email: false
        };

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

        if (!dbRes.ok) throw new Error("Errore database");

        await sincronizzaStatoPushDbPax(pushAttivo, token, userId, dict);

        const cacheProf = leggiCachePax('profilo');
        if (cacheProf) {
            cacheProf.notifica_push = pushAttivo;
            salvaCachePax('profilo', cacheProf);
        }
        aggiornaVisibilitaBottoneNotificheSidebarPax();

        if (nuovaEmail !== userData.email) {
            btnSubmit.disabled = false;
            nascondiMessaggioBottone('msg_stato_profilo');

            document.getElementById('formModificaProfilo').classList.add('hidden');
            document.getElementById('blocco_sicurezza_email_password').classList.remove('hidden');
            return;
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
        
        if (typeof svuotaBozze === 'function') svuotaBozze();
        
        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_profilo', dict.js_prof_success, 'neutro');

        setTimeout(() => {
            nascondiMessaggioBottone('msg_stato_profilo');
        }, 5000);
        
        caricaDatiDashboardPasseggero();
        
    } catch (errore) {
        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_profilo', dict.js_prof_err_save, 'errore');
    }
}

async function verificaPasswordPerEmail(event) {
    event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    nascondiMessaggioBottone('msg_errore_password_email');

    const btn = document.getElementById('btn_conferma_password_email');
    const pwdInserita = document.getElementById('password_attuale_email').value;
    
    btn.disabled = true;
    mostraMessaggioBottone('msg_errore_password_email', dict.js_login_loading || "Verifica...", 'neutro');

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
        const testoErrore = errore.message === "PWD_ERRATA" ? (dict.js_pwd_attuale_errata || "Password errata.") : "Errore di connessione.";
        mostraMessaggioBottone('msg_errore_password_email', testoErrore, 'errore');
    }
}

async function inviaOtpNuovaEmail(event, daFlussoPrincipale = false) {
    if (event) event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    
    const nuovaEmail = document.getElementById('profilo_email').value.trim();
    const btn = document.getElementById('btn_conferma_password_email');
    const link = document.getElementById('link_rinvia_otp_email');
    nascondiMessaggioBottone('msg_errore_otp_email');

    if (!daFlussoPrincipale) {
        link.textContent = dict.js_rec_loading || "Invio in corso...";
        link.style.pointerEvents = "none";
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
        } else {
            mostraMessaggioBottone('msg_errore_otp_email', dict.js_rec_success || "Nuovo codice inviato!", 'neutro');
            setTimeout(() => { nascondiMessaggioBottone('msg_errore_otp_email'); }, 5000);
            link.textContent = dict.link_invia_nuovo_otp || "Codice scaduto o non ricevuto? Invia di nuovo";
            link.style.pointerEvents = "auto";
        }

    } catch (errore) {
        if (daFlussoPrincipale) {
            btn.disabled = false;
            const testoErrore = errore.message === "EMAIL_ESISTENTE" ? (dict.js_prof_err_email_exists || "La mail scelta è già registrata.") : "Errore invio OTP.";
            mostraMessaggioBottone('msg_errore_password_email', testoErrore, 'errore');
        } else {
            link.textContent = dict.link_invia_nuovo_otp || "Codice scaduto o non ricevuto? Invia di nuovo";
            link.style.pointerEvents = "auto";
            const testoErrore = errore.message === "EMAIL_ESISTENTE" ? (dict.js_prof_err_email_exists || "La mail scelta è già registrata.") : "Errore di connessione.";
            mostraMessaggioBottone('msg_errore_otp_email', testoErrore, 'errore');
        }
    }
}

async function verificaOtpNuovaEmail(event) {
    event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    nascondiMessaggioBottone('msg_errore_otp_email');

    const tokenOtp = document.getElementById('otp_code_nuova_email').value.trim();
    if (tokenOtp.length !== 6) {
        mostraMessaggioBottone('msg_errore_otp_email', dict.js_otp_err_length || "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    const nuovaEmail = document.getElementById('profilo_email').value.trim();
    const btn = document.getElementById('btn_verifica_otp_email');
    btn.disabled = true;
    mostraMessaggioBottone('msg_errore_otp_email', dict.js_login_loading || "Verifica...", 'neutro');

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

        if (typeof svuotaBozze === 'function') svuotaBozze();

        const titoloFeedback = `<h2 class="feedback-titolo feedback-titolo-successo">${dict.js_check_success_title || "Successo"}</h2>`;
        const msgFeedback = `<p class="feedback-testo">${dict.js_prof_email_success_msg || "L'indirizzo email è stato aggiornato correttamente."}</p>`;
        const btnDashboard = `<a href="dashboard.html" class="btn">${dict.menu_home || "Vai al Pannello Utente"}</a>`;
        
        mostraSchermataFeedback('successo', '.login-wrapper', titoloFeedback, msgFeedback, btnDashboard);

    } catch (errore) {
        btn.disabled = false;
        mostraMessaggioBottone('msg_errore_otp_email', dict.js_otp_err_invalid || "Codice errato o scaduto.", 'errore');
    }
}

async function modificaPassword() {
    const btn = document.getElementById('btn_modifica_password');
    if (!btn) return;

    const ruoloSalvato = localStorage.getItem('driverbutler_ruolo');
    if (ruoloSalvato !== 'passeggeri') {
        esciAccount();
        return;
    }
    
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    btn.disabled = true;
    mostraMessaggioBottone('msg_richiesta_cambio', dict.js_rec_loading || "Invio richiesta...", 'neutro');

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
        mostraMessaggioBottone('msg_richiesta_cambio', dict.js_rec_err || "Errore di invio", 'errore');
    }
}

async function verificaOtpECambiaPassword(event) {
    event.preventDefault();

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    nascondiMessaggioBottone('messaggio_errore_server_cambio');
    nascondiMessaggioBottone('messaggio_errore_otp_cambio');

    const tokenOtp = document.getElementById('otp_code_cambio').value.trim();
    if (tokenOtp.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp_cambio', dict.js_otp_err_length || "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    if (typeof validaComplessitaPassword === 'function' && !validaComplessitaPassword()) return;
    if (typeof verificaCoincidenzaPassword === 'function' && !verificaCoincidenzaPassword()) return;

    const nuovaPassword = document.getElementById('password').value;
    const btnSubmit = document.getElementById('btn_salva_password_interna');
    
    btnSubmit.disabled = true;
    mostraMessaggioBottone('messaggio_errore_server_cambio', dict.js_pass_loading || "Salvataggio in corso...", 'neutro');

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
                throw new Error(dict.js_pass_err_same || "La nuova password digitata è uguale all'attuale.");
            }
            throw new Error("UPDATE_FAILED");
        }

        localStorage.setItem('driverbutler_auth_token', sessioneRecupero.access_token);
        localStorage.setItem('driverbutler_refresh_token', sessioneRecupero.refresh_token);

        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_server_cambio');
        window.location.href = 'dashboard.html';

    } catch (errore) {
        nascondiMessaggioBottone('messaggio_errore_server_cambio');
        btnSubmit.disabled = false;
        
        if (errore.message === "OTP_INVALID") {
            mostraMessaggioBottone('messaggio_errore_otp_cambio', dict.js_otp_err_invalid || "Codice errato o scaduto.", 'errore');
        } else {
            const testoErrore = errore.message === "UPDATE_FAILED" ? (dict.js_pass_err_update || "Impossibile aggiornare la password.") : errore.message;
            mostraMessaggioBottone('messaggio_errore_server_cambio', testoErrore, 'errore');
        }
    }
}

async function inviaNuovoOtpCambio(event) {
    event.preventDefault();
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const link = document.getElementById('link_invia_nuovo_otp_cambio');
    const testoOriginale = link.textContent;
    link.textContent = dict.js_rec_loading || "Invio in corso...";
    link.style.pointerEvents = "none";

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

        mostraMessaggioBottone('messaggio_errore_otp_cambio', dict.js_rec_success || "Nuovo codice inviato!", 'neutro');
        setTimeout(() => {
            nascondiMessaggioBottone('messaggio_errore_otp_cambio');
        }, 5000);

        link.textContent = testoOriginale;
        link.style.pointerEvents = "auto";

    } catch (errore) {
        link.textContent = testoOriginale;
        link.style.pointerEvents = "auto";
        mostraMessaggioBottone('messaggio_errore_otp_cambio', dict.js_rec_conn_err || "Errore di connessione. Riprova.", 'errore');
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

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const emailUtente = document.getElementById('assistenza_email').value.trim();
    const messaggioUtente = document.getElementById('testo_assistenza').value.trim();
    const btnSubmit = document.querySelector('#form_assistenza button[type="submit"]');

    btnSubmit.disabled = true;
    mostraMessaggioBottone('msg_stato_assistenza', dict.js_assist_loading, 'neutro');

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
        mostraMessaggioBottone('msg_stato_assistenza', dict.js_assist_err, 'errore');
    }
}

async function esciAccount() {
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
            console.error(e);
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
            console.error(e);
        }
    }

    if (subCorrente) {
        try {
            await subCorrente.unsubscribe();
        } catch (e) {}
    }

    svuotaCachePax();
    const chiaviDaCancellare = [
        'driverbutler_auth_token', 'driverbutler_refresh_token', 'driverbutler_ruolo', 'driverbutler_last_user', 'driverbutler_last_page',
        'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
        'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
        'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
        'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
        'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
    ];
    chiaviDaCancellare.forEach(chiave => {
        localStorage.removeItem(chiave);
        sessionStorage.removeItem(chiave);
        sessionStorage.removeItem('pax_' + chiave);
    });
    localStorage.removeItem('driverbutler_ricordami');
    sessionStorage.removeItem('finestra_attiva');
    if ('caches' in window) {
        caches.delete('driverbutler-pax-session');
    }
    window.location.href = 'index.html';
}

async function richiediResetPassword(event) {
    event.preventDefault();
    
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const email = document.getElementById('email_recupero').value.trim();
    const btn = document.getElementById('btn_invia_recupero');

    btn.disabled = true;
    mostraMessaggioBottone('msg_recupero', dict.js_rec_proc || "Elaborazione in corso...", 'neutro');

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
            testoInvio.innerHTML = (linguaAttuale === 'en' ? 'We have sent a security code to: ' : 'Abbiamo inviato un codice di sicurezza a: ') + `<strong>${email}</strong>`;
        }

        btn.disabled = false;

    } catch (errore) {
        btn.disabled = false;
        mostraMessaggioBottone('msg_recupero', dict.js_rec_conn_err || "Errore di connessione. Riprova.", 'errore');
    }
}

function tornaARichiestaReset() {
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

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    nascondiMessaggioBottone('messaggio_errore_server');
    nascondiMessaggioBottone('messaggio_errore_otp_reset');

    const token = document.getElementById('otp_code_reset').value.trim();
    if (token.length !== 6) {
        mostraMessaggioBottone('messaggio_errore_otp_reset', dict.js_otp_err_length || "Il codice deve essere di 6 cifre.", 'errore');
        return;
    }

    if (typeof validaComplessitaPassword === 'function' && !validaComplessitaPassword()) return;
    if (typeof verificaCoincidenzaPassword === 'function' && !verificaCoincidenzaPassword()) return;

    const email = document.getElementById('email_recupero').value.trim();
    const nuovaPassword = document.getElementById('password').value;

    const btnSubmit = document.getElementById('btn_salva_password');
    btnSubmit.disabled = true;
    mostraMessaggioBottone('messaggio_errore_server', dict.js_pass_loading || "Salvataggio in corso...", 'neutro');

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
                throw new Error(dict.js_pass_err_same || "La nuova password digitata è uguale all'attuale.");
            }
            throw new Error("UPDATE_FAILED");
        }

        localStorage.setItem('driverbutler_auth_token', sessioneRecupero.access_token);
        localStorage.setItem('driverbutler_refresh_token', sessioneRecupero.refresh_token);
        localStorage.setItem('driverbutler_ruolo', 'passeggeri');
        localStorage.setItem('driverbutler_last_user', sessioneRecupero.user.id);
        
        if (typeof svuotaBozze === 'function') svuotaBozze();

        nascondiMessaggioBottone('messaggio_errore_server');
        window.location.href = 'dashboard.html';

    } catch (errore) {
        nascondiMessaggioBottone('messaggio_errore_server');
        btnSubmit.disabled = false;
        
        if (errore.message === "OTP_INVALID") {
            mostraMessaggioBottone('messaggio_errore_otp_reset', dict.js_otp_err_invalid || "Codice errato o scaduto.", 'errore');
        } else {
            const testoErrore = errore.message === "UPDATE_FAILED" ? (dict.js_pass_err_update || "Impossibile aggiornare la password. Errore server.") : errore.message;
            mostraMessaggioBottone('messaggio_errore_server', testoErrore, 'errore');
        }
    }
}

if ('serviceWorker' in navigator) {
    let swPath = window.location.pathname.includes('driverbook-test') ? '/driverbook-test/passeggeri/service-worker.js' : '/passeggeri/service-worker.js';
    navigator.serviceWorker.register(swPath)
        .catch(errore => console.log('Registrazione SW fallita: ', errore));
}

let deferredPrompt;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const isMacSafari = /Macintosh/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);

function verificaStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function mostraBottoneInstallazione() {
    if (verificaStandalone()) return; // Blocco di sicurezza: se è già PWA, non mostrare nulla
    
    const btnDynamic = document.getElementById('btn_installa_app_sidebar');
    if (btnDynamic) {
        btnDynamic.classList.remove('hidden');
        btnDynamic.style.setProperty('display', 'flex', 'important');
    }
}

window.addEventListener('beforeinstallprompt', (e) => {
    if (verificaStandalone()) return;
    e.preventDefault();
    deferredPrompt = e;
    mostraBottoneInstallazione();
});

// Ascolta l'evento di installazione completata per nascondere il bottone in tempo reale
window.addEventListener('appinstalled', () => {
    const btnDynamic = document.getElementById('btn_installa_app_sidebar');
    if (btnDynamic) {
        btnDynamic.style.display = 'none';
        btnDynamic.classList.add('hidden');
    }
});

document.addEventListener("DOMContentLoaded", () => {
    if (verificaStandalone()) return; // Doppio check al caricamento
    
    if (deferredPrompt || isIOS || isMacSafari) {
        mostraBottoneInstallazione();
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
            if (outcome === 'accepted') {
                btnApp.style.display = 'none';
                btnApp.classList.add('hidden');
            }
            deferredPrompt = null;
        }
    }
});

function mostraPopupInstallazioneApple(isMac) {
    let popup = document.getElementById('ios_install_popup');
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    if (!popup) {
        popup = document.createElement('div');
        popup.id = 'ios_install_popup';
        popup.className = 'ios-popup';
        document.body.appendChild(popup);
    }

    const chiaveTesto = isMac ? 'js_install_mac' : 'js_install_ios';

    popup.innerHTML = `
        <span class="close-popup" id="btn_chiudi_apple_popup">&times;</span>
        <p data-i18n="${chiaveTesto}">${dict[chiaveTesto]}</p>
    `;

    popup.style.display = 'block';

    document.getElementById('btn_chiudi_apple_popup').onclick = function() {
        popup.style.display = 'none';
    };
}

async function inviaAssistenzaInterna(event) {
    event.preventDefault();
    
    const honeypot = document.getElementById('azienda_hp_interna').value;
    if (honeypot) return;

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const messaggioUtente = document.getElementById('testo_assistenza_interna').value.trim();
    const btnSubmit = document.querySelector('#form_assistenza_interna button[type="submit"]');

    btnSubmit.disabled = true;
    mostraMessaggioBottone('msg_stato_assistenza_interna', dict.js_assist_loading, 'neutro');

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

        const checkPasseggero = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}&select=nome,cognome,codice_passeggero`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const datiPasseggero = await checkPasseggero.json();

        if (datiPasseggero && datiPasseggero.length > 0) {
            nomeUtente = `${datiPasseggero[0].nome || ''} ${datiPasseggero[0].cognome || ''}`.trim() || "N/A";
            codiceCliente = datiPasseggero[0].codice_passeggero || "N/A";
        }

        const messaggioArricchito = `Codice Cliente: ${codiceCliente}\nNome: ${nomeUtente}\n\nRichiesta:\n${messaggioUtente}`;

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
        const titolo = `<h2 class="feedback-titolo feedback-titolo-successo" data-i18n="js_assist_success_title">${dict.js_assist_success_title}</h2>`;
        const messaggio = `<p class="feedback-testo" data-i18n="js_assist_int_success_msg">${dict.js_assist_int_success_msg}</p>`;
        const bottone = `<a data-href="dashboard.html" class="btn" data-i18n="js_btn_pannello_utente">${dict.js_btn_pannello_utente}</a>`;
        
        mostraSchermataFeedback('successo', '.login-wrapper', titolo, messaggio, bottone);

    } catch (errore) {
        btnSubmit.disabled = false;
        mostraMessaggioBottone('msg_stato_assistenza_interna', dict.js_assist_err, 'errore');
    }
}

let moduloSporco = false;

document.addEventListener("DOMContentLoaded", function() {
    document.body.addEventListener('input', function(e) {
        if (e.target.id === 'swipe_logout_range' || e.target.closest('#formLogin')) {
            return;
        }
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
            moduloSporco = true;
        }
    });

    document.body.addEventListener('submit', function(e) {
        if (e.target && e.target.id === 'formRegistrazionePasseggero') return;
        moduloSporco = false;
    });

    document.querySelectorAll('a').forEach(link => {
        const destinazione = link.getAttribute('href');
        if (destinazione && destinazione !== '#' && !destinazione.startsWith('mailto:') && !destinazione.startsWith('tel:') && !destinazione.startsWith('https://')) {
            link.setAttribute('data-href', destinazione);
            link.removeAttribute('href');
            link.style.cursor = 'pointer';
        }
    });

    document.body.addEventListener('click', function(e) {
        const link = e.target.closest('a');
        
        if (!link) return;
        
        const destinazione = link.getAttribute('data-href') || link.getAttribute('href');

        if (!destinazione || destinazione === '#' || destinazione.startsWith('mailto:') || destinazione.startsWith('tel:') || destinazione.startsWith('https://')) {
            return;
        }

        e.preventDefault();

        const pathAttuale = window.location.pathname.split('/').pop();

        if (typeof moduloSporco !== 'undefined' && moduloSporco && pathAttuale !== 'login.html') {
            mostraModaleSalvataggio(destinazione);
        } else {
            window.location.href = destinazione;
        }
    }, true);
});

function mostraModaleSalvataggio(destinazione) {
    let overlay = document.getElementById('modale_uscita_dati');
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_uscita_dati';
        overlay.className = 'modale-overlay';
        
        let modal = document.createElement('div');
        modal.className = 'modale-box';
        
        modal.innerHTML = `
            <h3 class="modale-titolo" data-i18n="modale_uscita_titolo">${dict.modale_uscita_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_uscita_testo">${dict.modale_uscita_testo}</p>
            <div class="modale-bottoni-container">
                <button id="btn_annulla_uscita" class="btn-modale-bianco" data-i18n="modale_uscita_btn_resta">${dict.modale_uscita_btn_resta}</button>
                <button id="btn_conferma_uscita" class="btn-modale-bianco" data-i18n="modale_uscita_btn_esci">${dict.modale_uscita_btn_esci}</button>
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

let promessaRinnovoSessionePax = null;

function isTokenScadutoOInScadenzaPax(token) {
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
    if (promessaRinnovoSessionePax) {
        return promessaRinnovoSessionePax;
    }

    const tokenAttuale = localStorage.getItem('driverbutler_auth_token');
    if (!forza && !isTokenScadutoOInScadenzaPax(tokenAttuale)) {
        return;
    }

    const refreshToken = localStorage.getItem('driverbutler_refresh_token');
    if (!refreshToken) return;

    const urlRinnovo = "https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/token?grant_type=refresh_token";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    promessaRinnovoSessionePax = (async () => {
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
                if (window._clientSupaPaxRealtime) {
                    window._clientSupaPaxRealtime.realtime.setAuth(nuoviDati.access_token);
                }
            } else {
                esciAccount();
            }
        } catch (errore) {
            console.error("Errore di rete durante il rinnovo:", errore);
        } finally {
            promessaRinnovoSessionePax = null;
        }
    })();

    return promessaRinnovoSessionePax;
}

function applicaTraduzioni() {
    if (!window.location.pathname.toLowerCase().includes('/passeggeri/')) return;
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    
    const annoCorrente = new Date().getFullYear();

    document.querySelectorAll('[data-i18n]').forEach(elemento => {
        const chiave = elemento.getAttribute('data-i18n');
        if (traduzioni[linguaAttuale] && traduzioni[linguaAttuale][chiave]) {
            const testoTradotto = traduzioni[linguaAttuale][chiave].replace('{ANNO}', annoCorrente);
            if (elemento.tagName === 'TITLE') {
                document.title = testoTradotto;
            } else {
                elemento.innerHTML = testoTradotto;
            }
        }
    });

    const textareaAssistenza = document.getElementById('testo_assistenza');
    if (textareaAssistenza && traduzioni[linguaAttuale]) {
        textareaAssistenza.placeholder = traduzioni[linguaAttuale]['placeholder_assistenza'] || "Scrivi qui i dettagli della tua richiesta...";
    }

    const textareaAssistenzaInterna = document.getElementById('testo_assistenza_interna');
    if (textareaAssistenzaInterna && traduzioni[linguaAttuale]) {
        textareaAssistenzaInterna.placeholder = traduzioni[linguaAttuale]['placeholder_assistenza'] || "Scrivi qui i dettagli della tua richiesta...";
    }
	
	const elementiPlaceholders = [
        { id: 'nome', chiave: 'ph_nome' },
        { id: 'cognome', chiave: 'ph_cognome' },
        { id: 'profilo_nome', chiave: 'ph_nome' },
        { id: 'profilo_cognome', chiave: 'ph_cognome' },
        { id: 'nome_passeggero', chiave: 'ph_nome_pax_singolo' },
        { id: 'cognome_passeggero', chiave: 'ph_cognome_pax' },
        { id: 'nome_referente', chiave: 'ph_nome_ref' },
        { id: 'partenza', chiave: 'ph_indirizzo' },
        { id: 'arrivo', chiave: 'ph_indirizzo' },
        { id: 'itinerario_previsto', chiave: 'ph_itinerario' },
        { id: 'info_trasporto', chiave: 'ph_trasporto' },
        { id: 'note_servizio', chiave: 'ph_note' },
        { id: 'ragioneSociale', chiave: 'ph_ragione_sociale' },
        { id: 'profilo_ragioneSociale', chiave: 'ph_ragione_sociale' },
        { id: 'codice_sdi', chiave: 'ph_sdi' },
        { id: 'profilo_codice_sdi', chiave: 'ph_sdi' },
        { id: 'indirizzo_via', chiave: 'ph_via' },
        { id: 'profilo_indirizzo_via', chiave: 'ph_via' },
        { id: 'indirizzo_citta', chiave: 'ph_citta' },
        { id: 'profilo_indirizzo_citta', chiave: 'ph_citta' }
    ];

    elementiPlaceholders.forEach(item => {
        const el = document.getElementById(item.id);
        if (el && traduzioni[linguaAttuale] && traduzioni[linguaAttuale][item.chiave]) {
            el.placeholder = traduzioni[linguaAttuale][item.chiave];
        }
    });

    const bloccoFatturazione = document.getElementById('blocco_fatturazione_registrazione');
    if (bloccoFatturazione) {
        const checkboxFattura = document.getElementById('richiedeFattura');
        if (linguaAttuale === 'en') {
            bloccoFatturazione.style.display = 'none';
            if (checkboxFattura && checkboxFattura.checked) {
                checkboxFattura.checked = false;
                toggleFatturazione();
            }
        } else {
            bloccoFatturazione.style.display = 'flex';
        }
    }
    
    document.documentElement.lang = linguaAttuale;
}

function impostaLingua(nuovaLingua) {
    localStorage.setItem('driverbutler_lang', nuovaLingua);
    window.location.reload();
}

function mostraUiRegistrazioneOk(containerId) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const titolo = `<h2 class="feedback-titolo feedback-titolo-successo" data-i18n="js_reg_success_title">${dict.js_reg_success_title}</h2>`;
    const messaggio = `<p class="feedback-testo" data-i18n="js_reg_success_msg">${dict.js_reg_success_msg}</p>`;
    mostraSchermataFeedback('successo', containerId, titolo, messaggio);
}

function mostraUiResetRicevuto(containerId) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const titolo = `<h2 class="feedback-titolo feedback-titolo-successo" data-i18n="js_rec_success_title">${dict.js_rec_success_title}</h2>`;
    const messaggio = `<p class="feedback-testo" data-i18n="js_rec_success_msg">${dict.js_rec_success_msg}</p>`;
    mostraSchermataFeedback('successo', containerId, titolo, messaggio);
}

function mostraUiAssistenzaOk(containerId) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const titolo = `<h2 class="feedback-titolo feedback-titolo-successo" data-i18n="js_assist_success_title">${dict.js_assist_success_title}</h2>`;
    const messaggio = `<p class="feedback-testo" data-i18n="js_assist_success_msg">${dict.js_assist_success_msg}</p>`;
    const bottone = `<a data-href="index.html" class="btn" data-i18n="js_btn_torna_home">${dict.js_btn_torna_home}</a>`;
    mostraSchermataFeedback('successo', containerId, titolo, messaggio, bottone);
}

function mostraUiLinkScaduto(containerId) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const titolo = `<h2 class="feedback-titolo feedback-titolo-errore" data-i18n="js_link_exp_title">${dict.js_link_exp_title}</h2>`;
    const messaggio = `<p class="feedback-testo" data-i18n="js_link_exp_text">${dict.js_link_exp_text}</p>`;
    const bottone = `<a data-href="pwreset.html" class="btn" data-i18n="js_link_exp_btn">${dict.js_link_exp_btn}</a>`;
    mostraSchermataFeedback('errore', containerId, titolo, messaggio, bottone);
}

function mostraUiPrenotazioneOk(containerId, codiceGenerato = "DB-A1B2C") {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const btnPannelloStr = dict.js_btn_pannello_utente || (linguaAttuale === 'en' ? 'Go to Dashboard' : 'Vai al Pannello Utente');
    const titolo = `<h2 class="feedback-titolo feedback-titolo-successo" data-i18n="js_check_success_title">${dict.js_check_success_title}</h2>`;
    const messaggio = `<p class="feedback-testo"><span data-i18n="js_check_success_text">${dict.js_check_success_text}</span><strong class="feedback-evidenza">${codiceGenerato}</strong></p>`;
    const bottone = `<button id="btn_chiudi_conferma" class="btn">${btnPannelloStr}</button>`;
    mostraSchermataFeedback('successo', containerId, titolo, messaggio, bottone);
}

function mostraUiPrenotazioneErrore(containerId) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const btnRiprovaStr = dict.js_btn_riprova || (linguaAttuale === 'en' ? 'Try Again' : 'Riprova');
    const titolo = `<h2 class="feedback-titolo feedback-titolo-errore" data-i18n="js_check_err_title">${dict.js_check_err_title}</h2>`;
    const messaggio = `<p class="feedback-testo" data-i18n="js_check_err_text">${dict.js_check_err_text}</p>`;
    const bottone = `<button id="btn_riprova_errore" class="btn">${btnRiprovaStr}</button>`;
    mostraSchermataFeedback('errore', containerId, titolo, messaggio, bottone);
}

function mostraUiNessunaCopertura(containerId) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const btnPannelloStr = dict.js_btn_pannello_utente || (linguaAttuale === 'en' ? 'Go to Dashboard' : 'Vai al Pannello Utente');
    const titolo = `<h2 class="feedback-titolo feedback-titolo-errore" data-i18n="js_no_copertura_title">${dict.js_no_copertura_title}</h2>`;
    const messaggio = `<p class="feedback-testo" data-i18n="js_no_copertura_text">${dict.js_no_copertura_text}</p>`;
    const bottone = `<button id="btn_chiudi_nessuna_copertura" class="btn">${btnPannelloStr}</button>`;
    mostraSchermataFeedback('errore', containerId, titolo, messaggio, bottone);
}

function mostraSchermataFeedback(tipo, containerId, htmlTitolo, htmlMessaggio, htmlBottone = '') {
    const menuPrincipale = document.getElementById('menu-principale');
    if (menuPrincipale) {
        menuPrincipale.style.display = 'none';
    }

    let colore = tipo === 'errore' ? '#dc3545' : '#00FF66';
    let icona = tipo === 'errore' 
        ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>'
        : '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>';

    let layoutHtml = `
        <div class="login-wrapper">
            <div class="schermata-feedback">
                <svg class="feedback-icona" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="${colore}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icona}</svg>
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
            wrapper.style.display = 'block';
        }
    }
}

window.applicaBozze = function() {
    const blacklistPagineAutosave = ['login.html', 'pwreset.html', 'index.html', 'viaggiprogrammati.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'pax_';

    if (blacklistPagineAutosave.includes(paginaAutosave)) {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith(`${prefix}db_draft_${paginaAutosave}_`)) {
                localStorage.removeItem(k);
            }
        });
        return;
    }

    localStorage.removeItem(prefix + 'db_draft_' + paginaAutosave + '_swipe_logout_range');
    document.querySelectorAll('input:not([type="password"]):not([type="hidden"]):not([type="file"]):not(#swipe_logout_range), textarea, select').forEach(campo => {
        if (campo.id) {
            const valoreSalvato = localStorage.getItem(`${prefix}db_draft_${paginaAutosave}_${campo.id}`);
            if (valoreSalvato !== null) {
                if (campo.type === 'checkbox' || campo.type === 'radio') {
                    campo.checked = (valoreSalvato === 'true');
                    if (campo.id === 'richiedeFattura' && typeof toggleFatturazione === 'function') {
                        toggleFatturazione();
                    } else if (campo.id === 'profilo_richiedeFattura' && typeof verificaChiusuraFatturazione === 'function') {
                        verificaChiusuraFatturazione();
                    } else if (campo.id === 'chk_referente' && typeof gestisciVisualizzazioneReferente === 'function') {
                        gestisciVisualizzazioneReferente();
                    } else if (campo.id === 'chk_hub' && typeof gestisciVisualizzazioneHub === 'function') {
                        gestisciVisualizzazioneHub();
                    }
                } else {
                    campo.value = valoreSalvato;
                }
                if (typeof moduloSporco !== 'undefined') {
                    moduloSporco = true;
                }
                
                if (campo.tagName === 'SELECT' || campo.id === 'tipo_servizio') {
                    if (typeof gestisciCampi === 'function') gestisciCampi();
                }
            }
        }
    });
};

document.addEventListener("DOMContentLoaded", function() {
    const blacklistPagineAutosave = ['login.html', 'pwreset.html', 'index.html', 'viaggiprogrammati.html'];
    const paginaAutosave = (window.location.pathname.split('/').pop() || 'index.html').split('?')[0].split('#')[0];
    const prefix = 'pax_';

    if (!blacklistPagineAutosave.includes(paginaAutosave)) {
        if (typeof applicaBozze === 'function') applicaBozze();

        document.body.addEventListener('input', function(e) {
            const campo = e.target;
            if (campo.tagName && ['INPUT', 'TEXTAREA', 'SELECT'].includes(campo.tagName) && campo.id) {
                if (campo.type !== 'password' && campo.type !== 'hidden' && campo.type !== 'file' && campo.id !== 'swipe_logout_range') {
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
    const prefix = 'pax_';

    document.querySelectorAll('input, textarea, select').forEach(campo => {
        if (campo.id) {
            localStorage.removeItem(`${prefix}db_draft_${paginaAutosave}_${campo.id}`);
        }
    });
    
    const chiaviDaCancellare = [
        'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
        'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
        'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
        'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
        'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
    ];
    chiaviDaCancellare.forEach(chiave => localStorage.removeItem(chiave));

    if (typeof moduloSporco !== 'undefined') {
        moduloSporco = false;
    }
};

function azzeraNotifichePWAPax() {
    if ('clearAppBadge' in navigator) {
        navigator.clearAppBadge().catch(() => {});
    }
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(registration => {
            registration.getNotifications().then(notifiche => {
                notifiche.forEach(notifica => {
                    if (notifica.tag && (notifica.tag.startsWith('db-pax-') || notifica.tag.startsWith('driverbutler-pax'))) {
                        notifica.close();
                    }
                });
            });
        });
    }
}

document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible') {
        azzeraNotifichePWAPax();
        
        if (localStorage.getItem('driverbutler_auth_token')) {
            await rinnovaSessioneSilenziosa();
            
            if (document.getElementById('lista_viaggi_attivi_edit') && typeof caricaViaggiProgrammati === 'function') {
                caricaViaggiProgrammati(true);
            }
            if (document.getElementById('lista_viaggi_passati') && typeof caricaStoricoViaggi === 'function') {
                caricaStoricoViaggi(true);
            }
            if ((document.getElementById('dash_nome_utente') || document.getElementById('profilo_nome')) && typeof caricaDatiDashboardPasseggero === 'function') {
                caricaDatiDashboardPasseggero();
            }
            if (document.getElementById('contenitore_voti_pendenti')) {
                const cacheProf = leggiCachePax('profilo');
                if (cacheProf && cacheProf.codice_passeggero) {
                    caricaVotiPendentiDashboard(cacheProf.codice_passeggero, cacheProf, true);
                }
            }
        }
    }
});

window.addEventListener('focus', azzeraNotifichePWAPax);
window.addEventListener('load', azzeraNotifichePWAPax);

function isPushAbilitatoProfiloPax() {
    const cacheProf = leggiCachePax('profilo');
    if (cacheProf && typeof cacheProf.notifica_push === 'boolean') {
        return cacheProf.notifica_push !== false;
    }
    return true;
}

function aggiornaVisibilitaBottoneNotificheSidebarPax() {
    const btnMenu = document.getElementById('btn_attiva_notifiche_sidebar');
    if (!btnMenu || !localStorage.getItem('driverbutler_auth_token')) return;

    if (!("Notification" in window)) {
        btnMenu.style.setProperty('display', 'none', 'important');
        return;
    }

    const pushAbilitatoProfilo = isPushAbilitatoProfiloPax();
    if (Notification.permission === "granted" && pushAbilitatoProfilo) {
        btnMenu.style.setProperty('display', 'none', 'important');
    } else {
        btnMenu.classList.remove('hidden');
        btnMenu.style.setProperty('display', 'flex', 'important');
    }
}

async function sincronizzaStatoPushDbPax(attivo, token, userId, dict) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!attivo) {
        const deviceId = localStorage.getItem('driverbutler_device_id');
        const filtroDelete = deviceId
            ? `user_id=eq.${userId}&device_id=eq.${encodeURIComponent(deviceId)}`
            : `user_id=eq.${userId}&ruolo=eq.passeggeri`;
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
            await attivaAbbonamentoPushPax();
        } else if (Notification.permission === "default") {
            mostraModaleSoftPrompt(dict, document.getElementById('btn_attiva_notifiche_sidebar'));
        } else if (Notification.permission === "denied") {
            mostraModaleTecnica(dict);
        }
    }
}

async function riattivaNotifichePushRapidoPax(btnMenu, dict) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token) return;

    try {
        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) return;
        const userData = await userRes.json();

        await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userData.id}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ notifica_push: true })
        });

        const cacheProf = leggiCachePax('profilo');
        if (cacheProf) {
            cacheProf.notifica_push = true;
            salvaCachePax('profilo', cacheProf);
        }

        const chkProfilo = document.getElementById('profilo_notificaPush');
        if (chkProfilo) chkProfilo.checked = true;

        if (btnMenu) btnMenu.style.setProperty('display', 'none', 'important');
        await attivaAbbonamentoPushPax();
        inviaNotificaDiProvaPax(dict);
        mostraModaleConfermaNotifichePax(dict);
    } catch (e) {
        console.error(e);
    }
}

function mostraModaleConfermaDisattivazionePushPax(chkPush) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    let overlay = document.getElementById('modale_conferma_disattiva_push');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_disattiva_push';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo" data-i18n="modale_disattiva_push_titolo">${dict.modale_disattiva_push_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_disattiva_push_testo">${dict.modale_disattiva_push_testo}</p>
            <div class="modale-bottoni-container">
                <button type="button" id="btn_disattiva_push_no" class="btn-modale-bianco" data-i18n="js_btn_no">${dict.js_btn_no}</button>
                <button type="button" id="btn_disattiva_push_si" class="btn-modale-bianco" data-i18n="js_btn_si">${dict.js_btn_si}</button>
            </div>
        </div>
    `;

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

function mostraModalePushDisabilitatePax() {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    let overlay = document.getElementById('modale_push_disabilitate');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_push_disabilitate';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo" data-i18n="modale_push_disabilitate_titolo">${dict.modale_push_disabilitate_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_push_disabilitate_testo">${dict.modale_push_disabilitate_testo}</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button type="button" id="btn_ok_push_disabilitate" class="btn-modale-bianco" data-i18n="btn_ok_generico">${dict.btn_ok_generico}</button>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    document.getElementById('btn_ok_push_disabilitate').onclick = function() {
        overlay.classList.add('hidden');
    };
}

function gestisciModaleNotifichePax() {
    const btnMenu = document.getElementById('btn_attiva_notifiche_sidebar');
    const btnTest = document.getElementById('btn_test_notifiche_profilo');
    const chkPush = document.getElementById('profilo_notificaPush');
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    if (chkPush && !chkPush.dataset.pushConfirmAttached) {
        chkPush.dataset.pushConfirmAttached = 'true';
        chkPush.addEventListener('change', function() {
            if (!this.checked) {
                mostraModaleConfermaDisattivazionePushPax(this);
            }
        });
    }

    const chiudiMenuLaterale = () => {
        const sidePanel = document.getElementById('side_panel');
        const overlay = document.getElementById('menu_overlay');
        if (sidePanel) {
            sidePanel.classList.remove('open');
            sidePanel.style.pointerEvents = 'none';
            sidePanel.style.visibility = 'hidden';
        }
        if (overlay) {
            overlay.classList.remove('open');
            overlay.style.pointerEvents = 'none';
        }
        document.body.style.overflow = '';
    };

    if (btnTest && localStorage.getItem('driverbutler_auth_token')) {
        btnTest.addEventListener('click', (e) => {
            e.preventDefault();

            if (chkPush && !chkPush.checked) {
                mostraModalePushDisabilitatePax();
                return;
            }

            if (!("Notification" in window) || ((isIOS || isMacSafari) && !verificaStandalone())) {
                mostraPopupInstallazioneApple(isMacSafari);
                return;
            }

            if (Notification.permission === "granted") {
                if (typeof attivaAbbonamentoPushPax === 'function') attivaAbbonamentoPushPax();
                inviaNotificaDiProvaPax(dict);
                mostraModaleConfermaNotifichePax(dict);
            } else if (Notification.permission === "default") {
                mostraModaleSoftPrompt(dict, btnMenu);
            } else if (Notification.permission === "denied") {
                mostraModaleTecnica(dict);
            }
        });
    }

    if (!("Notification" in window)) return;
    if (!btnMenu) return;

    const pushAbilitatoProfilo = isPushAbilitatoProfiloPax();

    if (Notification.permission === "granted" && pushAbilitatoProfilo) {
        btnMenu.style.setProperty('display', 'none', 'important');
        attivaAbbonamentoPushPax();
        return;
    }

    if (localStorage.getItem('driverbutler_auth_token')) {
        btnMenu.classList.remove('hidden');
        btnMenu.style.setProperty('display', 'flex', 'important');

        btnMenu.addEventListener('click', async (e) => {
            e.preventDefault();
            chiudiMenuLaterale();

            if (Notification.permission === "granted") {
                await riattivaNotifichePushRapidoPax(btnMenu, dict);
            } else if (Notification.permission === "default") {
                mostraModaleSoftPrompt(dict, btnMenu);
            } else if (Notification.permission === "denied") {
                mostraModaleTecnica(dict);
            }
        });
    }
}

function mostraModaleSoftPrompt(dict, btnMenu) {
    let overlay = document.getElementById('modale_soft_prompt_notifiche');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_soft_prompt_notifiche';
        overlay.className = 'modale-overlay';

        let modal = document.createElement('div');
        modal.className = 'modale-box';

        modal.innerHTML = `
            <h3 class="modale-titolo" data-i18n="modale_notifiche_titolo">${dict.modale_notifiche_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_notifiche_testo">${dict.modale_notifiche_testo}</p>
            <div class="modale-bottoni-container">
                <button id="btn_notifiche_no" class="btn-modale-bianco" data-i18n="modale_notifiche_btn_no">${dict.modale_notifiche_btn_no}</button>
                <button id="btn_notifiche_si" class="btn-modale-bianco" data-i18n="modale_notifiche_btn_si">${dict.modale_notifiche_btn_si}</button>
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
                    await riattivaNotifichePushRapidoPax(btnMenu, dict);
                }
            });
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

async function attivaAbbonamentoPushPax() {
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

        const passRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userId}&select=codice_passeggero`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        
        let codiceUtente = null;
        if (passRes.ok) {
            const passData = await passRes.json();
            if (passData && passData.length > 0) {
                codiceUtente = passData[0].codice_passeggero;
            }
        }

        const payloadAbbonamento = {
            codice_utente: codiceUtente,
            ruolo: "passeggeri",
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

function inviaNotificaDiProvaPax(dict) {
    if ("Notification" in window && Notification.permission === "granted") {
        try {
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then(function(registration) {
                    registration.showNotification(dict.notifica_test_titolo, {
                        body: dict.notifica_test_testo,
                        icon: "../logo/icona-pwa.png",
                        badge: "../logo/badge-bianco.png",
                        vibrate: [200, 100, 200]
                    });
                });
            } else {
                new Notification(dict.notifica_test_titolo, {
                    body: dict.notifica_test_testo,
                    icon: "../logo/icona-pwa.png",
                    badge: "../logo/badge-bianco.png"
                });
            }
        } catch(e) {
            console.error(e);
        }
    }
}

function mostraModaleConfermaNotifichePax(dict) {
    let overlay = document.getElementById('modale_conferma_notifiche');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_notifiche';
        overlay.className = 'modale-overlay';
        
        let modal = document.createElement('div');
        modal.className = 'modale-box';
        
        modal.innerHTML = `
            <h3 class="modale-titolo" data-i18n="modale_notifiche_attivate_titolo">${dict.modale_notifiche_attivate_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_notifiche_attivate_testo">${dict.modale_notifiche_attivate_testo}</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button id="btn_conferma_notifiche_ok" class="btn-modale-bianco" data-i18n="modale_notifiche_bloccate_btn_ok">${dict.modale_notifiche_bloccate_btn_ok}</button>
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

function mostraModaleTecnica(dict) {
    let overlay = document.getElementById('modale_tecnica_notifiche');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_tecnica_notifiche';
        overlay.className = 'modale-overlay';
        
        let modal = document.createElement('div');
        modal.className = 'modale-box';
        
        modal.innerHTML = `
            <h3 class="modale-titolo" data-i18n="modale_notifiche_bloccate_titolo">${dict.modale_notifiche_bloccate_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_notifiche_bloccate_testo">${dict.modale_notifiche_bloccate_testo}</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button id="btn_notifiche_ok" class="btn-modale-bianco" data-i18n="modale_notifiche_bloccate_btn_ok">${dict.modale_notifiche_bloccate_btn_ok}</button>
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

let menuPasseggeriInizializzato = false;

function inizializzaMenuPasseggeri() {
    if (menuPasseggeriInizializzato) return;
    const contenitoreMenu = document.getElementById("menu-principale");
    if (!contenitoreMenu) return;
    menuPasseggeriInizializzato = true;

    const isIndex = window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/');

    let linkLogo = "index.html";
    if (localStorage.getItem('driverbutler_auth_token') && !isIndex) {
        linkLogo = "dashboard.html";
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

    const utenteLoggato = localStorage.getItem('driverbutler_auth_token') !== null;

    const pagineLinguaConsentite = ['index.html', 'login.html', 'assistenza.html', 'pwreset.html', ''];
    const mostraLingua = pagineLinguaConsentite.includes(paginaCorrente) && !utenteLoggato;

    const linguaAttualeMenu = localStorage.getItem('driverbutler_lang') || 'it';
    const linguaOpposta = linguaAttualeMenu === 'it' ? 'en' : 'it';

    const testoItaliano = linguaAttualeMenu === 'it' ? '<span class="lang-active">Italiano</span>' : '<span class="lang-inactive">Italiano</span>';
    const testoEnglish = linguaAttualeMenu === 'en' ? '<span class="lang-active">English</span>' : '<span class="lang-inactive">English</span>';

    const selettoreLingua = mostraLingua ? `
        <button class="nav-btn lang-selector-container" onclick="impostaLingua('${linguaOpposta}')">
            ${testoItaliano}
            <span class="lang-divider">/</span>
            ${testoEnglish}
        </button>` : '';

    const annoCorrenteMenu = new Date().getFullYear();
    const footerHTML = !utenteLoggato ? `
        <footer class="footer" data-i18n="footer_rights">
            &copy; 2026-${annoCorrenteMenu} DriverButler. Tutti i diritti riservati.
        </footer>` : '';

    contenitoreMenu.innerHTML = `
    <nav class="navbar">
        <a href="${linkLogo}" class="logo-container ${bloccaClickLogo ? 'link-bloccato' : ''}">
            <img src="../logo/logo.svg" alt="Logo DriverButler" class="logo-icon">
            <img src="../logo/scritta.svg" alt="DriverButler" class="logo-text-img">
        </a>
        <div class="menu-destra menu-gap">
            ${selettoreLingua}
            ${iconaUtente}
        </div>
    </nav>`;

    if (footerHTML) {
        document.body.insertAdjacentHTML('beforeend', footerHTML);
    }

    const blacklistPubblica = ['login.html', 'registrazione.html', 'pwreset.html', 'assistenza.html'];
    const isPaginaPubblica = blacklistPubblica.includes(paginaCorrente) || paginaCorrente === 'index.html' || paginaCorrente === '';

    if (!document.getElementById('side_panel')) {
        const blocchiLogoutHtml = isPaginaPubblica ? '' : `
            <div class="swipe-logout-container">
                <div class="swipe-logout-track">
                    <span class="swipe-logout-text"><span data-i18n="swipe_logout_testo">SCORRI PER USCIRE DALL'ACCOUNT</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icona-swipe-logout"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg></span>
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
        sidePanel.style.pointerEvents = 'none';
        sidePanel.style.visibility = 'hidden';
    }

    function apriMenu(e) {
        if (e) e.stopPropagation();
        if (sidePanel) {
            sidePanel.style.visibility = 'visible';
            sidePanel.style.pointerEvents = 'auto';
            sidePanel.classList.add('open');
        }
        if (overlay) {
            overlay.style.pointerEvents = 'auto';
            overlay.classList.add('open');
        }
        document.body.style.overflow = 'hidden';
    }

    function chiudiMenu(e) {
        if (e) e.stopPropagation();
        if (sidePanel) {
            sidePanel.classList.remove('open');
            sidePanel.style.pointerEvents = 'none';
            sidePanel.style.visibility = 'hidden';
        }
        if (overlay) {
            overlay.classList.remove('open');
            overlay.style.pointerEvents = 'none';
        }
        document.body.style.overflow = '';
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
                <a id="link_menu_pub_login" class="menu-item" data-i18n="menu_pub_login">Accesso</a>
                <a id="link_menu_pub_reset" class="menu-item" data-i18n="menu_pub_reset">Reset Password</a>
                <a id="link_menu_pub_reg" class="menu-item" data-i18n="menu_pub_reg">Registrazione</a>
                <a id="link_menu_pub_assist" class="menu-item" data-i18n="menu_pub_assist">Assistenza</a>
            `;
        } else if (localStorage.getItem('driverbutler_auth_token')) {
            contenitoreMenuLaterale.innerHTML = `
                <a id="link_menu_home" class="menu-item" data-i18n="menu_home">Pannello Utente</a>
                <a id="link_menu_prenota" class="menu-item" data-i18n="menu_prenota">Prenota Servizio</a>
                <a id="link_menu_viaggi" class="menu-item" data-i18n="menu_viaggi">Viaggi In Programma</a>
                <a id="link_menu_storico" class="menu-item" data-i18n="menu_storico">Storico Viaggi</a>
                <a id="link_menu_profilo" class="menu-item" data-i18n="menu_profilo">Modifica Profilo</a>
                <a id="link_menu_sicurezza" class="menu-item" data-i18n="menu_sicurezza">Cambio Password</a>
                <a id="link_menu_assistenza" class="menu-item" data-i18n="menu_assistenza">Assistenza</a>
            `;
        }

        if (contenitoreMenuLaterale.innerHTML.trim() !== '') {
            const btnInstallSidebar = `<a id="btn_installa_app_sidebar" class="menu-item menu-item-azione hidden"><span data-i18n="btn_installa_app">Installa App</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg></a>`;

            let btnNotificheSidebar = '';
            if (localStorage.getItem('driverbutler_auth_token')) {
                btnNotificheSidebar = `<a id="btn_attiva_notifiche_sidebar" class="menu-item menu-item-azione hidden"><span data-i18n="menu_attiva_notifiche">Attiva Notifiche</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg></a>`;
            }

            contenitoreMenuLaterale.innerHTML = btnInstallSidebar + btnNotificheSidebar + contenitoreMenuLaterale.innerHTML;
        }
    }

    const mappaPagine = {
        'link_menu_home': 'dashboard.html',
        'link_menu_prenota': 'prenotazione.html',
        'link_menu_viaggi': 'viaggiprogrammati.html',
        'link_menu_storico': 'viaggistorico.html',
        'link_menu_profilo': 'modprofilo.html',
        'link_menu_sicurezza': 'pwcambio.html',
        'link_menu_assistenza': 'assistenzalog.html',
        'link_menu_pub_login': 'login.html',
        'link_menu_pub_reset': 'pwreset.html',
        'link_menu_pub_reg': 'registrazione.html',
        'link_menu_pub_assist': 'assistenza.html'
    };

    document.querySelectorAll('.menu-item').forEach(link => {
        const urlDestinazione = mappaPagine[link.id] || link.getAttribute('href');

        if (urlDestinazione) {
            const destinazioneBase = urlDestinazione.split('?')[0].split('#')[0];
            if (destinazioneBase === paginaCorrente) {
                link.classList.add('menu-item-attiva', 'link-bloccato');
            }
        }

        link.addEventListener('click', function(e) {
            if (urlDestinazione && urlDestinazione !== '#') {
                e.preventDefault();

                if (sidePanel) {
                    sidePanel.style.transition = 'none';
                    sidePanel.classList.remove('open');
                }
                if (overlay) {
                    overlay.style.transition = 'none';
                    overlay.classList.remove('open');
                }
                document.body.style.overflow = '';

                if (typeof moduloSporco !== 'undefined' && moduloSporco) {
                    mostraModaleSalvataggio(urlDestinazione);
                    return;
                }

                setTimeout(() => {
                    window.location.href = urlDestinazione;
                }, 20);
            }
        });
    });

    window.addEventListener('pageshow', function(event) {
        if (sidePanel) sidePanel.style.transition = '';
        if (overlay) overlay.style.transition = '';

        if (document.getElementById('formLogin')) {
            if (!window.location.hash.includes('access_token')) {
                localStorage.removeItem('driverbutler_auth_token');
            }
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

    if (!verificaStandalone() && (deferredPrompt || isIOS || isMacSafari)) {
        mostraBottoneInstallazione();
    }
    applicaTraduzioni();
    gestisciModaleNotifichePax();
}

inizializzaMenuPasseggeri();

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

let timerDebounceViaggiPax = null;

async function inizializzaRealtimeViaggiPax() {
    if (!document.getElementById('lista_viaggi_attivi_edit') && !document.getElementById('lista_viaggi_passati') && !document.getElementById('contenitore_voti_pendenti')) return;
    if (!localStorage.getItem('driverbutler_auth_token')) return;
    await rinnovaSessioneSilenziosa(false);
    const token = localStorage.getItem('driverbutler_auth_token');
    if (!token) return;

    const avviaCanale = async () => {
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
        window._clientSupaPaxRealtime = clientSupa;

        const aggiornaViaggiPaxRealtime = () => {
            clearTimeout(timerDebounceViaggiPax);
            timerDebounceViaggiPax = setTimeout(() => {
                if (document.getElementById('lista_viaggi_attivi_edit') && !viaggioInModificaCorrente) {
                    caricaViaggiProgrammati(true);
                }
                if (document.getElementById('lista_viaggi_passati')) {
                    caricaStoricoViaggi(true);
                }
                if (document.getElementById('contenitore_voti_pendenti')) {
                    const cacheProf = leggiCachePax('profilo');
                    if (cacheProf && cacheProf.codice_passeggero) {
                        caricaVotiPendentiDashboard(cacheProf.codice_passeggero, cacheProf, true);
                    }
                }
            }, 400);
        };

        clientSupa.channel('viaggi-pax-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'prenotazioni' }, aggiornaViaggiPaxRealtime)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'dipendenti' }, aggiornaViaggiPaxRealtime)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'partner' }, aggiornaViaggiPaxRealtime)
            .subscribe();
    };

    if (typeof supabase === 'undefined') {
        const scriptSupa = document.createElement('script');
        scriptSupa.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        scriptSupa.onload = avviaCanale;
        document.head.appendChild(scriptSupa);
    } else {
        avviaCanale();
    }
}

document.addEventListener("DOMContentLoaded", function() {
    setTimeout(inizializzaRealtimeViaggiPax, 1500);
});

function renderizzaVotiPendentiDashboard(contenitore, listaCorse, profiloPax) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const livelli = [
        { val: 1, label: '1★' },
        { val: 2, label: '2★' },
        { val: 3, label: '3★' },
        { val: 4, label: '4★' },
        { val: 5, label: '5★' },
        { val: 6, label: '5★L' }
    ];

    const adessoMs = Date.now();
    const dodiciOreMs = 12 * 60 * 60 * 1000;
    const valide = (listaCorse || []).filter(c => {
        if (!c.ts_completato || c.voto_servizio !== null) return false;
        const tsMs = new Date(c.ts_completato).getTime();
        return !isNaN(tsMs) && (adessoMs - tsMs) <= dodiciOreMs;
    });

    contenitore.innerHTML = '';
    if (valide.length === 0) {
        contenitore.classList.add('hidden');
        return;
    }

    contenitore.classList.remove('hidden');

    const nomeAccount = `${(profiloPax && profiloPax.nome) || ''} ${(profiloPax && profiloPax.cognome) || ''}`.trim().toLowerCase();

    valide.forEach(corsa => {
        let dataFormattata = corsa.data_partenza || '';
        const parti = dataFormattata.split('-');
        if (parti.length === 3) dataFormattata = `${parti[2]}/${parti[1]}/${parti[0]}`;
        const oraBreve = (corsa.ora_partenza || '').slice(0, 5);

        const nomePaxCorsa = `${corsa.nome_passeggero || ''} ${corsa.cognome_passeggero || ''}`.trim();
        const mostraNomePax = nomePaxCorsa && (corsa.chk_referente || nomePaxCorsa.toLowerCase() !== nomeAccount);
        const tagPax = mostraNomePax ? ` (${nomePaxCorsa})` : '';

        const card = document.createElement('div');
        card.className = 'voto-strip-card';
        card.id = `voto_strip_${corsa.codice_prenotazione}`;

        const riga1 = document.createElement('div');
        riga1.className = 'viaggio-data';
        riga1.textContent = `${dataFormattata} - ${oraBreve}${tagPax}`;

        const riga2 = document.createElement('div');
        riga2.className = 'voto-strip-riga-2';

        const gruppoStelle = document.createElement('div');
        gruppoStelle.className = 'voto-stelle-gruppo';

        let votoSelezionato = 0;
        const bottoniStelle = [];

        const btnInvia = document.createElement('button');
        btnInvia.type = 'button';
        btnInvia.className = 'btn-invia-voto-strip';
        btnInvia.textContent = dict.btn_invia_voto || 'INVIA';
        btnInvia.disabled = true;

        const msgErr = document.createElement('div');
        msgErr.className = 'error-message';

        livelli.forEach(liv => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-stella-voto';
            btn.textContent = liv.label;
            btn.addEventListener('click', () => {
                votoSelezionato = liv.val;
                const isPositivo = votoSelezionato >= 5;
                bottoniStelle.forEach((b, idx) => {
                    b.classList.remove('attiva-rosso', 'attiva-verde');
                    if ((idx + 1) <= votoSelezionato) {
                        b.classList.add(isPositivo ? 'attiva-verde' : 'attiva-rosso');
                    }
                });
                btnInvia.disabled = false;
                msgErr.classList.remove('mostra');
            });
            bottoniStelle.push(btn);
            gruppoStelle.appendChild(btn);
        });

        btnInvia.addEventListener('click', async () => {
            if (!votoSelezionato) return;
            btnInvia.disabled = true;
            bottoniStelle.forEach(b => b.disabled = true);
            const testoOrig = btnInvia.textContent;
            btnInvia.textContent = dict.js_voto_invio || '...';
            msgErr.classList.remove('mostra');

            const token = localStorage.getItem('driverbutler_auth_token');
            const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

            try {
                const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/invia_voto_passeggero", {
                    method: "POST",
                    headers: {
                        "apikey": chiaveAnon,
                        "Authorization": "Bearer " + token,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        p_codice_prenotazione: corsa.codice_prenotazione,
                        p_voto: votoSelezionato
                    })
                });

                if (!res.ok) throw new Error("Errore RPC");
                const ok = await res.json();
                if (ok !== true) throw new Error("Finestra scaduta");

                card.remove();
                const cacheVoti = leggiCachePax('voti_pendenti');
                if (Array.isArray(cacheVoti)) {
                    salvaCachePax('voti_pendenti', cacheVoti.filter(x => x.codice_prenotazione !== corsa.codice_prenotazione));
                }
                if (contenitore.children.length === 0) {
                    contenitore.classList.add('hidden');
                }
            } catch (e) {
                btnInvia.disabled = false;
                bottoniStelle.forEach(b => b.disabled = false);
                btnInvia.textContent = testoOrig;
                msgErr.textContent = dict.js_voto_errore || 'Errore invio voto. Riprova.';
                msgErr.classList.add('mostra');
            }
        });

        riga2.appendChild(gruppoStelle);
        riga2.appendChild(btnInvia);
        card.appendChild(riga1);
        card.appendChild(riga2);
        card.appendChild(msgErr);
        contenitore.appendChild(card);
    });
}

async function caricaVotiPendentiDashboard(codicePasseggero, profiloPax, silenzioso = false) {
    const contenitore = document.getElementById('contenitore_voti_pendenti');
    if (!contenitore || !codicePasseggero) return;

    const cacheVoti = leggiCachePax('voti_pendenti');
    if (!silenzioso && Array.isArray(cacheVoti)) {
        renderizzaVotiPendentiDashboard(contenitore, cacheVoti, profiloPax);
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const limite12hIso = new Date(Date.now() - (12 * 60 * 60 * 1000)).toISOString();

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        const url = `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_passeggero=eq.${encodeURIComponent(codicePasseggero)}&stato=eq.COMPLETATO&voto_servizio=is.null&ts_completato=gte.${encodeURIComponent(limite12hIso)}&select=codice_prenotazione,data_partenza,ora_partenza,tipo_servizio,partenza,partenza_citta,arrivo,arrivo_citta,nome_passeggero,cognome_passeggero,chk_referente,ts_completato,voto_servizio&order=ts_completato.asc`;
        const res = await fetch(url, {
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        });

        if (!res.ok) return;
        const corse = await res.json();
        salvaCachePax('voti_pendenti', corse);
        renderizzaVotiPendentiDashboard(contenitore, corse, profiloPax);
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

async function verificaStatoPermessoGpsPax() {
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

function mostraModaleGpsBloccataPax() {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    let overlay = document.getElementById('modale_tecnica_gps_pax');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_tecnica_gps_pax';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo" data-i18n="modale_gps_bloccata_titolo">${dict.modale_gps_bloccata_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_gps_bloccata_testo">${dict.modale_gps_bloccata_testo}</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button type="button" id="btn_gps_bloccata_pax_ok" class="btn-modale-bianco" data-i18n="modale_gps_bloccata_btn_ok">${dict.modale_gps_bloccata_btn_ok}</button>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    document.getElementById('btn_gps_bloccata_pax_ok').onclick = function() {
        overlay.classList.add('hidden');
    };
}

function mostraModaleSoftPromptGpsPax(onAttiva, onRifiuta) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    let overlay = document.getElementById('modale_soft_prompt_gps_pax');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_soft_prompt_gps_pax';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo" data-i18n="modale_gps_titolo">${dict.modale_gps_titolo}</h3>
            <p class="modale-testo" data-i18n="modale_gps_testo">${dict.modale_gps_testo}</p>
            <div class="modale-bottoni-container">
                <button type="button" id="btn_gps_pax_no" class="btn-modale-bianco" data-i18n="modale_gps_btn_no">${dict.modale_gps_btn_no}</button>
                <button type="button" id="btn_gps_pax_si" class="btn-modale-bianco" data-i18n="modale_gps_btn_si">${dict.modale_gps_btn_si}</button>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    document.getElementById('btn_gps_pax_no').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onRifiuta === 'function') onRifiuta();
    };

    document.getElementById('btn_gps_pax_si').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onAttiva === 'function') {
            onAttiva();
        } else if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(function() {}, function(err) {
                if (err && err.code === 1) {
                    mostraModaleGpsBloccataPax();
                }
            }, {
                enableHighAccuracy: false,
                timeout: 5000,
                maximumAge: 300000
            });
        }
    };
}

function leggiCoordinateGpsSingolePax() {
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
                    mostraModaleGpsBloccataPax();
                    resolve({ stato: 'bloccato' });
                    return;
                }
                leggi(false, 6000, 60000)
                    .then(datiRete => resolve(datiRete))
                    .catch(errRete => {
                        if (errRete && errRete.code === 1) {
                            mostraModaleGpsBloccataPax();
                            resolve({ stato: 'bloccato' });
                            return;
                        }
                        resolve({ stato: 'errore' });
                    });
            });
    });
}

async function rilevaPosizioneStaticaPax() {
    const statoPermesso = await verificaStatoPermessoGpsPax();

    if (statoPermesso === 'unsupported' || statoPermesso === 'denied') {
        mostraModaleGpsBloccataPax();
        return { stato: 'bloccato' };
    }

    if (statoPermesso === 'prompt') {
        return new Promise(resolve => {
            mostraModaleSoftPromptGpsPax(
                async () => {
                    const esito = await leggiCoordinateGpsSingolePax();
                    resolve(esito);
                },
                () => {
                    resolve({ stato: 'annullato' });
                }
            );
        });
    }

    return await leggiCoordinateGpsSingolePax();
}