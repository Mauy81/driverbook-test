let idDipendenteInModifica = null;
let emailOriginaleDipendenteInModifica = null;
let funzioneApriModificaDipendente = null;
let accessoProDipendentiAttivo = false;
let listaDipendentiRenderizzata = false;

function applicaStatoProDipendenti(statoAbb) {
    const contenutoEl = document.getElementById('contenuto_pro_dipendenti');
    const bloccoEl = document.getElementById('blocco_pro_dipendenti');
    const bottomBar = document.getElementById('bottom_bar_dipendenti');
    const formContainer = document.getElementById('form_container_dipendente');
    const elencoEl = document.getElementById('sezione_elenco_dipendenti');
    if (!contenutoEl || !bloccoEl) return false;

    if (!statoAbb) {
        contenutoEl.classList.add('hidden');
        bloccoEl.classList.add('hidden');
        if (bottomBar) bottomBar.classList.add('hidden');
        accessoProDipendentiAttivo = false;
        return false;
    }

    if (statoAbb.pro_attivo === true) {
        accessoProDipendentiAttivo = true;
        bloccoEl.classList.add('hidden');
        bloccoEl.innerHTML = '';
        contenutoEl.classList.remove('hidden');
        const formAperto = formContainer && !formContainer.classList.contains('hidden');
        if (bottomBar) bottomBar.classList.toggle('hidden', formAperto);
        return true;
    }

    accessoProDipendentiAttivo = false;
    listaDipendentiRenderizzata = false;
    contenutoEl.classList.add('hidden');
    if (bottomBar) bottomBar.classList.add('hidden');
    if (formContainer) formContainer.classList.add('hidden');
    if (elencoEl) elencoEl.classList.remove('hidden');

    const listaEl = document.getElementById('lista_dipendenti');
    if (listaEl) listaEl.innerHTML = '';

    const msgPersonalizzato = statoAbb.is_titolare === true
        ? 'Il tuo periodo gratuito o abbonamento Pro è scaduto. Attiva o rinnova il Piano Pro per gestire e far lavorare i tuoi dipendenti.'
        : 'Il Piano Pro aziendale è scaduto. Contatta il titolare per riattivare la gestione dei dipendenti.';
    bloccoEl.innerHTML = costruisciHtmlBloccoPro(statoAbb, 'Gestione Dipendenti — Piano Pro', msgPersonalizzato);
    bloccoEl.classList.remove('hidden');
    return false;
}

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
        if (!accessoProDipendentiAttivo) return;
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

        const statoAbbCheck = await recuperaStatoAbbonamentoPartner(false);
        if (!applicaStatoProDipendenti(statoAbbCheck)) return;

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

    const cacheAbb = leggiCachePartner('abbonamento');
    const cacheDip = leggiCachePartner('dipendenti');
    if (cacheAbb) {
        const okCache = applicaStatoProDipendenti(cacheAbb);
        if (okCache) {
            if (cacheDip && Array.isArray(cacheDip.dipendenti)) {
                renderizzaElencoDipendenti(contenitore, cacheDip.dipendenti, cacheDip.currentUserId);
                listaDipendentiRenderizzata = true;
            } else {
                contenitore.innerHTML = '<div class="msg-lista-info">Caricamento dipendenti...</div>';
            }
        }
    } else {
        applicaStatoProDipendenti(null);
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const statoAbb = await recuperaStatoAbbonamentoPartner(true);
        if (!applicaStatoProDipendenti(statoAbb)) return;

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

        if (JSON.stringify(nuovoPayloadDip) !== JSON.stringify(cacheDip) || !listaDipendentiRenderizzata) {
            salvaCachePartner('dipendenti', nuovoPayloadDip);
            renderizzaElencoDipendenti(contenitore, dipendenti, currentUserId);
            listaDipendentiRenderizzata = true;
        }
        
    } catch (e) {
        if (!cacheDip && !listaDipendentiRenderizzata) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Errore di caricamento.</div>';
        }
    }
}

async function reinviaVerificaDipendente(id_dipendente, btn, msgEl) {
    if (!accessoProDipendentiAttivo) return;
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
    if (!accessoProDipendentiAttivo) return;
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