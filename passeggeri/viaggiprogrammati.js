let itiModPasseggero, itiModReferente;
let viaggioInModificaCorrente = null;
let mappaViaggiProgrammati = {};
let timerHeartbeatCancellazione = null;
let codiceCancellazioneAttivo = null;

function inizializzaModuloModificaViaggio() {
    const formMod = document.getElementById('form_modifica_prenotazione');
    if (!formMod) return;

    const inputTelModPax = document.getElementById('mod_tel_passeggero');
    if (inputTelModPax && window.intlTelInput) {
        itiModPasseggero = window.intlTelInput(inputTelModPax, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputTelModRef = document.getElementById('mod_tel_referente');
    if (inputTelModRef && window.intlTelInput) {
        itiModReferente = window.intlTelInput(inputTelModRef, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputDataMod = document.getElementById('mod_data_partenza');
    if (inputDataMod) {
        inputDataMod.min = getOggiItaliaString();
        inputDataMod.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
        inputDataMod.addEventListener('change', validaOrarioModifica);
    }

    const inputOraMod = document.getElementById('mod_ora_partenza');
    if (inputOraMod) {
        inputOraMod.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
        inputOraMod.addEventListener('change', validaOrarioModifica);
    }

    const chkRefMod = document.getElementById('mod_chk_referente');
    if (chkRefMod) {
        chkRefMod.addEventListener('change', gestisciVisualizzazioneReferenteModifica);
    }

    const chkHubMod = document.getElementById('mod_chk_hub');
    if (chkHubMod) {
        chkHubMod.addEventListener('change', gestisciVisualizzazioneHubModifica);
    }

    const btnAnnullaMod = document.getElementById('btn_annulla_modifica_viaggio');
    if (btnAnnullaMod) {
        btnAnnullaMod.addEventListener('click', chiudiModuloModificaViaggio);
    }

    formMod.addEventListener('input', () => nascondiMessaggioBottone('msg_stato_modifica_viaggio'));
    formMod.addEventListener('change', () => nascondiMessaggioBottone('msg_stato_modifica_viaggio'));
    formMod.addEventListener('submit', salvaModificheViaggio);
}

function gestisciVisualizzazioneReferenteModifica() {
    const chk = document.getElementById('mod_chk_referente');
    const sezione = document.getElementById('mod_sezione_referente');
    const inputNome = document.getElementById('mod_nome_referente');
    const inputTel = document.getElementById('mod_tel_referente');
    const inputNomePax = document.getElementById('mod_nome_passeggero');
    const inputCognomePax = document.getElementById('mod_cognome_passeggero');

    if (!chk || !sezione) return;

    if (chk.checked) {
        sezione.classList.remove('hidden');
        if (inputNome) inputNome.required = true;
        if (inputTel) inputTel.required = true;

        if (localStorage.getItem('driverbutler_is_business') === 'false') {
            const defaultNome = localStorage.getItem('driverbutler_privato_nome') || '';
            const defaultCognome = localStorage.getItem('driverbutler_privato_cognome') || '';
            const defaultNomeCompleto = `${defaultNome} ${defaultCognome}`.trim();
            const defaultTel = localStorage.getItem('driverbutler_privato_tel') || '';

            if (inputNome && !inputNome.value.trim()) inputNome.value = defaultNomeCompleto;
            if (itiModReferente && inputTel && !inputTel.value.trim()) itiModReferente.setNumber(defaultTel);

            const currentNomePax = inputNomePax ? inputNomePax.value.trim() : '';
            const currentCognomePax = inputCognomePax ? inputCognomePax.value.trim() : '';
            let currentTelPax = '';
            if (itiModPasseggero) {
                currentTelPax = itiModPasseggero.getNumber().replace(/\s+/g, '');
            }
            const cleanDefaultTel = defaultTel.replace(/\s+/g, '');

            if (currentNomePax === defaultNome.trim() && currentCognomePax === defaultCognome.trim() && currentTelPax === cleanDefaultTel) {
                if (inputNomePax) inputNomePax.value = '';
                if (inputCognomePax) inputCognomePax.value = '';
                if (itiModPasseggero) itiModPasseggero.setNumber('');
            }
        }
    } else {
        sezione.classList.add('hidden');
        if (inputNome) inputNome.required = false;
        if (inputTel) inputTel.required = false;

        if (localStorage.getItem('driverbutler_is_business') === 'false') {
            const currentNomePax = inputNomePax ? inputNomePax.value.trim() : '';
            const currentCognomePax = inputCognomePax ? inputCognomePax.value.trim() : '';
            const inputTelPax = document.getElementById('mod_tel_passeggero');
            const currentTelVal = inputTelPax ? inputTelPax.value.trim() : '';

            if (!currentNomePax && !currentCognomePax && !currentTelVal) {
                if (inputNomePax) inputNomePax.value = localStorage.getItem('driverbutler_privato_nome') || '';
                if (inputCognomePax) inputCognomePax.value = localStorage.getItem('driverbutler_privato_cognome') || '';
                if (itiModPasseggero) itiModPasseggero.setNumber(localStorage.getItem('driverbutler_privato_tel') || '');
            }
            if (inputNome) inputNome.value = '';
            if (itiModReferente) itiModReferente.setNumber('');
        }
    }
}

function gestisciVisualizzazioneHubModifica() {
    const chk = document.getElementById('mod_chk_hub');
    const sezione = document.getElementById('mod_sezione_hub');
    const inputInfo = document.getElementById('mod_info_trasporto');

    if (!chk || !sezione) return;

    if (chk.checked) {
        sezione.classList.remove('hidden');
        if (inputInfo) inputInfo.required = true;
    } else {
        sezione.classList.add('hidden');
        if (inputInfo) {
            inputInfo.required = false;
            inputInfo.value = '';
        }
    }
}

function validaOrarioModifica() {
    const inputData = document.getElementById('mod_data_partenza').value;
    const inputOra = document.getElementById('mod_ora_partenza').value;
    const msgErrore = document.getElementById('mod_errore_ora');

    if (!inputData || !inputOra) return true;

    const dataOraScelta = new Date(`${inputData}T${inputOra}`);
    const adesso = getAdessoItalia();
    const limiteMinimo = new Date(adesso.getTime() + (3 * 60 * 60 * 1000));

    if (dataOraScelta < limiteMinimo) {
        if (msgErrore) msgErrore.classList.add('mostra');
        document.getElementById('mod_ora_partenza').value = '';
        return false;
    } else {
        if (msgErrore) msgErrore.classList.remove('mostra');
        return true;
    }
}

function apriModuloModificaViaggio(codice) {
    const viaggio = mappaViaggiProgrammati[codice];
    if (!viaggio || viaggio.stato !== 'IN_ATTESA') return;

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    viaggioInModificaCorrente = viaggio;

    const listaEl = document.getElementById('lista_viaggi_attivi_edit');
    const modEl = document.getElementById('blocco_modifica_prenotazione');
    const titoloH1 = document.querySelector('#card_viaggi_edit .auth-header h1');

    if (titoloH1) titoloH1.textContent = dict.h1_modifica_viaggio || 'Modifica Viaggio';
    if (listaEl) listaEl.classList.add('hidden');
    if (modEl) modEl.classList.remove('hidden');

    document.getElementById('mod_nome_passeggero').value = viaggio.nome_passeggero || '';
    if (document.getElementById('mod_cognome_passeggero')) {
        document.getElementById('mod_cognome_passeggero').value = viaggio.cognome_passeggero || '';
    }
    if (itiModPasseggero && viaggio.tel_passeggero) {
        itiModPasseggero.setNumber(viaggio.tel_passeggero);
    } else {
        document.getElementById('mod_tel_passeggero').value = viaggio.tel_passeggero || '';
    }

    const labelRef = document.querySelector('label[for="mod_chk_referente"]');
    if (labelRef) {
        if (localStorage.getItem('driverbutler_is_business') === 'false') {
            labelRef.textContent = dict.js_prenotazione_terzi || "Sto effettuando la prenotazione per un'altra persona";
        } else {
            labelRef.textContent = dict.label_chk_ref || "La prenotazione viene effettuata da un referente? (es. Hotel, Azienda)";
        }
    }

    const chkRef = document.getElementById('mod_chk_referente');
    const sezRef = document.getElementById('mod_sezione_referente');
    const inpNomeRef = document.getElementById('mod_nome_referente');
    const inpTelRef = document.getElementById('mod_tel_referente');

    chkRef.checked = !!viaggio.chk_referente;
    if (viaggio.chk_referente) {
        sezRef.classList.remove('hidden');
        inpNomeRef.required = true;
        inpTelRef.required = true;
        inpNomeRef.value = viaggio.nome_referente || '';
        if (itiModReferente && viaggio.tel_referente) {
            itiModReferente.setNumber(viaggio.tel_referente);
        } else {
            inpTelRef.value = viaggio.tel_referente || '';
        }
    } else {
        sezRef.classList.add('hidden');
        inpNomeRef.required = false;
        inpTelRef.required = false;
        inpNomeRef.value = '';
        if (itiModReferente) itiModReferente.setNumber('');
    }

    const chkHub = document.getElementById('mod_chk_hub');
    const sezHub = document.getElementById('mod_sezione_hub');
    const inpInfoHub = document.getElementById('mod_info_trasporto');

    chkHub.checked = !!viaggio.chk_hub;
    if (viaggio.chk_hub) {
        sezHub.classList.remove('hidden');
        inpInfoHub.required = true;
        inpInfoHub.value = viaggio.info_trasporto || '';
    } else {
        sezHub.classList.add('hidden');
        inpInfoHub.required = false;
        inpInfoHub.value = '';
    }

    document.getElementById('mod_data_partenza').value = viaggio.data_partenza || '';
    document.getElementById('mod_ora_partenza').value = (viaggio.ora_partenza || '').slice(0, 5);
    document.getElementById('mod_note_servizio').value = viaggio.note_servizio || '';

    const msgOra = document.getElementById('mod_errore_ora');
    if (msgOra) msgOra.classList.remove('mostra');
    nascondiMessaggioBottone('msg_stato_modifica_viaggio');

    if (typeof svuotaBozze === 'function') svuotaBozze();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function chiudiModuloModificaViaggio() {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    viaggioInModificaCorrente = null;

    const listaEl = document.getElementById('lista_viaggi_attivi_edit');
    const modEl = document.getElementById('blocco_modifica_prenotazione');
    const titoloH1 = document.querySelector('#card_viaggi_edit .auth-header h1');

    if (titoloH1) titoloH1.textContent = dict.h1_viaggi_programma || 'Viaggi in Programma';
    if (modEl) modEl.classList.add('hidden');
    if (listaEl) listaEl.classList.remove('hidden');

    if (typeof svuotaBozze === 'function') svuotaBozze();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function salvaModificheViaggio(event) {
    event.preventDefault();
    if (!viaggioInModificaCorrente) return;

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    nascondiMessaggioBottone('msg_stato_modifica_viaggio');

    if (!validaOrarioModifica()) return;

    const btnSalva = document.getElementById('btn_salva_modifica_viaggio');
    const btnAnnulla = document.getElementById('btn_annulla_modifica_viaggio');
    if (btnSalva) btnSalva.disabled = true;
    if (btnAnnulla) btnAnnulla.disabled = true;

    mostraMessaggioBottone('msg_stato_modifica_viaggio', dict.js_prof_loading || 'Salvataggio in corso...', 'neutro');

    let prefissoPax = itiModPasseggero ? "+" + itiModPasseggero.getSelectedCountryData().dialCode : "+39";
    let numPax = document.getElementById('mod_tel_passeggero').value.trim();
    let telPaxFinale = (numPax.startsWith('+') ? numPax : (prefissoPax + numPax)).replace(/\s+/g, '');

    const chkRefAttivo = document.getElementById('mod_chk_referente').checked;
    let prefissoRef = itiModReferente ? "+" + itiModReferente.getSelectedCountryData().dialCode : "+39";
    let numRef = document.getElementById('mod_tel_referente').value.trim();
    let telRefFinale = (chkRefAttivo && numRef !== "") ? (numRef.startsWith('+') ? numRef : (prefissoRef + numRef)).replace(/\s+/g, '') : null;

    const chkHubAttivo = document.getElementById('mod_chk_hub').checked;
    const infoHubVal = chkHubAttivo ? (document.getElementById('mod_info_trasporto').value.trim() || null) : null;
    const noteVal = document.getElementById('mod_note_servizio').value.trim() || null;

    const payloadModifica = {
        nome_passeggero: document.getElementById('mod_nome_passeggero').value.trim(),
        cognome_passeggero: document.getElementById('mod_cognome_passeggero').value.trim(),
        tel_passeggero: telPaxFinale,
        chk_referente: chkRefAttivo,
        nome_referente: chkRefAttivo ? (document.getElementById('mod_nome_referente').value.trim() || null) : null,
        tel_referente: telRefFinale,
        chk_hub: chkHubAttivo,
        info_trasporto: infoHubVal,
        data_partenza: document.getElementById('mod_data_partenza').value,
        ora_partenza: document.getElementById('mod_ora_partenza').value,
        note_servizio: noteVal
    };

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const codiceTarget = viaggioInModificaCorrente.codice_prenotazione;

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codiceTarget)}&stato=eq.IN_ATTESA`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            },
            body: JSON.stringify(payloadModifica)
        });

        if (!res.ok) throw new Error("Errore aggiornamento database");

        const righeAggiornate = await res.json();

        if (!righeAggiornate || righeAggiornate.length === 0) {
            chiudiModuloModificaViaggio();
            mostraModaleInfoViaggio(dict.modale_uscita_titolo || 'Attenzione', dict.js_mod_viaggio_bloccato || 'Il servizio è stato appena preso in carico da un partner e non può più essere modificato.');
            caricaViaggiProgrammati();
            return;
        }

        chiudiModuloModificaViaggio();
        mostraModaleInfoViaggio(dict.js_check_success_title || 'Richiesta Inviata!', dict.js_mod_viaggio_success || 'Modifiche salvate con successo!');
        caricaViaggiProgrammati();

    } catch (errore) {
        mostraMessaggioBottone('msg_stato_modifica_viaggio', dict.js_mod_viaggio_err || 'Errore durante il salvataggio delle modifiche. Riprova.', 'errore');
    } finally {
        if (btnSalva) btnSalva.disabled = false;
        if (btnAnnulla) btnAnnulla.disabled = false;
    }
}

function mostraModaleInfoViaggio(titolo, testo) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    let overlay = document.getElementById('modale_info_viaggio');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_info_viaggio';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">${titolo}</h3>
            <p class="modale-testo">${testo}</p>
            <div class="modale-bottoni-container btn-singolo-container">
                <button type="button" id="btn_chiudi_modale_info_viaggio" class="btn-modale-bianco">${dict.modale_notifiche_bloccate_btn_ok || 'OK'}</button>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');
    document.getElementById('btn_chiudi_modale_info_viaggio').onclick = function() {
        overlay.classList.add('hidden');
    };
}

function apriModaleContattoAutista(telefono) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const telPulito = telefono.replace(/\s+/g, '');
    const waNumero = telPulito.replace(/[^0-9]/g, '');

    let overlay = document.getElementById('modale_contatto_autista');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_contatto_autista';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">${dict.modale_contatto_autista_titolo || 'Contatta Autista'}</h3>
            <p class="modale-testo">${dict.modale_contatto_autista_testo || 'Scegli come vuoi contattare il tuo autista:'}</p>
            <div class="modale-bottoni-container">
                <a href="tel:${telPulito}" id="btn_chiama_autista_modale" class="btn-modale-bianco btn-modale-link">${dict.btn_chiama_autista || 'Chiama'}</a>
                <a href="https://wa.me/${waNumero}" target="_blank" rel="noopener noreferrer" id="btn_wa_autista_modale" class="btn-modale-bianco btn-modale-link">${dict.btn_whatsapp_autista || 'WhatsApp'}</a>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    overlay.onclick = function(e) {
        if (e.target === overlay) {
            overlay.classList.add('hidden');
        }
    };

    document.getElementById('btn_chiama_autista_modale').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_wa_autista_modale').onclick = function() {
        overlay.classList.add('hidden');
    };
}

async function caricaViaggiProgrammati(silenzioso = false) {
    const contenitore = document.getElementById('lista_viaggi_attivi_edit');
    if (!contenitore) return;
    
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    
    let codiciAperti = [];
    const cardAperte = contenitore.querySelectorAll('.card-viaggio.aperta');
    cardAperte.forEach(card => {
        if (card.id && card.id.startsWith('card_')) {
            codiciAperti.push(card.id.replace('card_', ''));
        }
    });

    const cacheViaggi = leggiCachePax('viaggi_programmati');
    let viaggi = [];
    let mappaAutisti = {};

    try {
        if (!silenzioso && cacheViaggi && Array.isArray(cacheViaggi.viaggi)) {
            viaggi = cacheViaggi.viaggi;
            mappaAutisti = cacheViaggi.mappaAutisti || {};
            setTimeout(() => caricaViaggiProgrammati(true), 0);
        } else {
            if (!silenzioso) {
                contenitore.innerHTML = `<div class="msg-caricamento">${dict.js_caricamento || 'Caricamento in corso...'}</div>`;
            }
            await rinnovaSessioneSilenziosa(false);
            
            const token = localStorage.getItem('driverbutler_auth_token');
            const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (!userRes.ok) throw new Error("Utente non loggato");
            const userData = await userRes.json();
            localStorage.setItem('driverbutler_last_user', userData.id);
            
            const passRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userData.id}&select=codice_passeggero,nome,cognome,telefono,richiede_fattura`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (!passRes.ok) throw new Error("Errore lettura passeggero");
            const passData = await passRes.json();
            const profiloPax = passData[0];
            const codicePasseggero = profiloPax.codice_passeggero;

            localStorage.setItem('driverbutler_is_business', profiloPax.richiede_fattura ? 'true' : 'false');
            if (!profiloPax.richiede_fattura) {
                localStorage.setItem('driverbutler_privato_nome', profiloPax.nome || '');
                localStorage.setItem('driverbutler_privato_cognome', profiloPax.cognome || '');
                localStorage.setItem('driverbutler_privato_tel', profiloPax.telefono || '');
            }

            const ieriDate = getAdessoItalia();
            ieriDate.setDate(ieriDate.getDate() - 1);
            const ieriStr = `${ieriDate.getFullYear()}-${String(ieriDate.getMonth() + 1).padStart(2, '0')}-${String(ieriDate.getDate()).padStart(2, '0')}`;
            const urlFetch = `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_passeggero=eq.${codicePasseggero}&data_partenza=gte.${ieriStr}&stato=in.(IN_ATTESA,CONFERMATO,ASSEGNATO,IN_STRADA,SUL_POSTO,A_BORDO)&order=data_partenza.asc,ora_partenza.asc`;
            
            const res = await fetch(urlFetch, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            });
            
            if (!res.ok) throw new Error("Errore lettura viaggi");
            viaggi = await res.json();

            if (viaggi.some(v => ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(v.stato) || v.notifica_autista_inviata === true)) {
                try {
                    const autistiRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_dati_autista_prenotazione", {
                        method: "POST",
                        headers: {
                            "apikey": chiaveAnon,
                            "Authorization": "Bearer " + token,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({})
                    });
                    if (autistiRes.ok) {
                        const listaAutisti = await autistiRes.json();
                        listaAutisti.forEach(a => {
                            mappaAutisti[a.codice_prenotazione] = a;
                        });
                    }
                } catch (e) {
                    console.error("Errore caricamento dati autista:", e);
                }
            }

            const nuovoPayload = { viaggi: viaggi, mappaAutisti: mappaAutisti };
            if (silenzioso && JSON.stringify(nuovoPayload) === JSON.stringify(cacheViaggi)) {
                return;
            }
            salvaCachePax('viaggi_programmati', nuovoPayload);
        }

        contenitore.innerHTML = '';
        mappaViaggiProgrammati = {};
        
        if (viaggi.length === 0) {
            contenitore.innerHTML = `<div class="form-group"><span class="label">${dict.lbl_nessun_viaggio_gestire || 'Nessun viaggio in programma da gestire.'}</span></div>`;
            return;
        }
        
        viaggi.forEach(viaggio => {
            mappaViaggiProgrammati[viaggio.codice_prenotazione] = viaggio;

            const isAssegnatoVisibile = ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(viaggio.stato) || viaggio.notifica_autista_inviata === true;
            let classeBadge = 'badge-attesa';
            let testoStato = dict.js_stato_in_attesa || 'IN ATTESA DI ASSEGNAZIONE';
            
            if (viaggio.stato === 'CONFERMATO' && !viaggio.notifica_autista_inviata) {
                classeBadge = 'badge-confermato';
                testoStato = dict.js_stato_confermato || 'VIAGGIO CONFERMATO';
            } else if (viaggio.stato === 'ASSEGNATO' || (viaggio.stato === 'CONFERMATO' && viaggio.notifica_autista_inviata)) {
                classeBadge = 'badge-assegnato';
                testoStato = dict.js_stato_assegnato || 'AUTISTA ASSEGNATO';
            } else if (viaggio.stato === 'IN_STRADA') {
                classeBadge = 'badge-assegnato';
                testoStato = dict.js_stato_in_strada || 'AUTISTA IN STRADA';
            } else if (viaggio.stato === 'SUL_POSTO') {
                classeBadge = 'badge-assegnato';
                testoStato = dict.js_stato_sul_posto || 'AUTISTA SUL POSTO';
            } else if (viaggio.stato === 'A_BORDO') {
                classeBadge = 'badge-assegnato';
                testoStato = dict.js_stato_a_bordo || 'VIAGGIO IN CORSO';
            }

            const htmlLimbo = !isAssegnatoVisibile ? `
                <div class="viaggio-limbo-box">
                    ${dict.js_limbo_info || 'Nei servizi NCC, le assegnazioni definitive per i viaggi programmati avvengono solitamente nei giorni precedenti la partenza, in base alla pianificazione logistica dei turni. Riceverai una notifica immediata non appena il tuo autista prenderà in carico la corsa.'}
                </div>
            ` : '';
            
            let htmlAzioniFooter = '';
            if (viaggio.stato === 'IN_ATTESA') {
                htmlAzioniFooter = `
                    <div class="btn-coppia-compatta">
                        <button type="button" data-action="modifica" data-codice="${viaggio.codice_prenotazione}" class="btn">
                            ${dict.btn_modifica_viaggio || 'MODIFICA'}
                        </button>
                        <button type="button" data-action="annulla" data-codice="${viaggio.codice_prenotazione}" class="btn">
                            ${dict.js_btn_annulla_viaggio || 'ANNULLA RICHIESTA'}
                        </button>
                    </div>
                `;
            } else if (['CONFERMATO', 'ASSEGNATO', 'IN_STRADA', 'SUL_POSTO'].includes(viaggio.stato)) {
                htmlAzioniFooter = `
                    <button type="button" data-action="annulla" data-codice="${viaggio.codice_prenotazione}" class="btn btn-compatto">
                        ${dict.js_btn_annulla_viaggio || 'ANNULLA RICHIESTA'}
                    </button>
                `;
            }

            let dataFormattata = viaggio.data_partenza;
            const parti = dataFormattata.split('-');
            if (parti.length === 3) dataFormattata = `${parti[2]}/${parti[1]}/${parti[0]}`;
            const oraBreve = (viaggio.ora_partenza || '').slice(0, 5);
            const prezzoTotaleNum = viaggio.prezzo_totale ? parseFloat(viaggio.prezzo_totale) : 0;
            const prezzoTotaleFormattato = linguaAttuale === 'en'
                ? prezzoTotaleNum.toFixed(2)
                : prezzoTotaleNum.toFixed(2).replace('.', ',');

            let nomePasseggero = `${viaggio.nome_passeggero || ''} ${viaggio.cognome_passeggero || ''}`.trim() || "-";
            let telPasseggero = viaggio.tel_passeggero || "-";
            
            let bloccoReferenteHtml = "";
            if (viaggio.chk_referente) {
                let nomeRef = viaggio.nome_referente || "-";
                let telRef = viaggio.tel_referente || "-";
                bloccoReferenteHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_referente || 'REFERENTE PRENOTAZIONE').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_nome_ref || 'Nome Azienda / Referente'}</span>
                            <span class="checkout-style-value">${nomeRef}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_tel_ref || 'Telefono Referente'}</span>
                            <span class="checkout-style-value">${telRef}</span>
                        </div>
                    </div>
                `;
            }

            let tipoServizioLeggibile = viaggio.tipo_servizio === 'TRANSFER' ? (dict.opt_tratta || 'Servizio a Tratta Diretta') : (dict.opt_disposizione || 'Servizio a Disposizione Oraria');
            let vetturaCodice = viaggio.vettura_selezionata || "";
            let vetturaLeggibile = vetturaCodice;
            if (vetturaCodice.includes('CLASSE E')) vetturaLeggibile = `${dict.nome_classe_e || 'Mercedes Classe E'}<br><span class="vettura-sottotitolo">(${dict.vettura_berlina_comfort || 'Berlina Comfort'})</span>`;
            if (vetturaCodice.includes('CLASSE S')) vetturaLeggibile = `${dict.nome_classe_s || 'Mercedes Classe S'}<br><span class="vettura-sottotitolo">(${dict.vettura_berlina_lusso || 'Berlina Lusso'})</span>`;
            if (vetturaCodice.includes('CLASSE V')) vetturaLeggibile = `${dict.nome_classe_v || 'Mercedes Classe V'}<br><span class="vettura-sottotitolo">(${dict.vettura_van_comfort || 'Van Comfort'})</span>`;

            let arrivoHtml = "";
            if (viaggio.tipo_servizio === 'TRANSFER') {
                arrivoHtml = `
                    <div class="checkout-style-row">
                        <span class="checkout-style-label">${dict.lbl_arrivo || 'Luogo di Destinazione'}</span>
                        <span class="checkout-style-value">${viaggio.arrivo || '-'}</span>
                    </div>
                `;
            } else if (viaggio.tipo_servizio === 'DISPOSIZIONE' && viaggio.itinerario_previsto) {
                arrivoHtml = `
                    <div class="checkout-style-row">
                        <span class="checkout-style-label">${dict.lbl_itinerario_previsto || 'Itinerario Previsto'}</span>
                        <span class="checkout-style-value">${viaggio.itinerario_previsto}</span>
                    </div>
                `;
            }

            let bloccoHubHtml = "";
            if (viaggio.chk_hub && viaggio.info_trasporto) {
                bloccoHubHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_monitoraggio || 'MONITORAGGIO').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_volo_treno_nave || 'Volo / Treno / Nave'}</span>
                            <span class="checkout-style-value">${viaggio.info_trasporto}</span>
                        </div>
                    </div>
                `;
            }

            let pax = viaggio.passeggeri || 1;
            let grandi = viaggio.bagagli_grandi || 0;
            let mano = viaggio.bagagli_mano || 0;
            let testoPax = pax === 1 ? (dict.js_pax_singolo || "1 Passeggero") : pax + (dict.js_pax_plur || " Passeggeri");
            let testoGrandi = grandi === 1 ? (dict.js_val_singola || "1 Valigia Grande") : grandi + (dict.js_val_plur || " Valigie Grandi");
            let testoMano = mano === 1 ? (dict.js_tro_singolo || "1 Trolley") : mano + (dict.js_tro_plur || " Trolley");
            
            let noteServizio = (viaggio.note_servizio && viaggio.note_servizio.trim() !== '') ? viaggio.note_servizio : (dict.js_nessuna_nota || "Nessuna nota o richiesta particolare inserita.");

            let bloccoAutistaHtml = "";
            if (isAssegnatoVisibile) {
                const infoAutista = mappaAutisti[viaggio.codice_prenotazione] || {};
                const nomeAutista = infoAutista.nome_cognome || "-";
                const telAutista = infoAutista.telefono || "";
                let veicoloAutista = infoAutista.veicolo_targa || "-";
                if (veicoloAutista !== "-") {
                    veicoloAutista = veicoloAutista
                        .replace(/^CLASSE E\b/i, dict.modello_classe_e || "CLASSE E")
                        .replace(/^CLASSE S\b/i, dict.modello_classe_s || "CLASSE S")
                        .replace(/^CLASSE V\b/i, dict.modello_classe_v || "CLASSE V");
                }
                const telAutistaHtml = telAutista
                    ? `<span data-action="contatta_autista" data-tel="${telAutista}" class="link-navigatore">${telAutista}</span>`
                    : "-";

                const isDriverButler = !viaggio.origine_corsa || viaggio.origine_corsa === 'DRIVERBUTLER';
                const haPosizioneAutista = isDriverButler
                    && viaggio.stato === 'SUL_POSTO'
                    && viaggio.drv_pos_lat !== null && viaggio.drv_pos_lat !== undefined
                    && viaggio.drv_pos_lng !== null && viaggio.drv_pos_lng !== undefined;

                let rigaPosizioneAutistaHtml = "";
                if (haPosizioneAutista) {
                    const oraDrv = formattaOraPosizioneItalia(viaggio.drv_pos_ts);
                    const testoLinkDrv = (dict.link_posizione_autista || 'Posizione autista (ore {ORA}) — Apri navigatore').replace('{ORA}', oraDrv);
                    rigaPosizioneAutistaHtml = `
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_posizione_autista || 'Posizione Autista'}</span>
                            <span class="checkout-style-value"><span data-action="apri_pos_autista" data-lat="${viaggio.drv_pos_lat}" data-lng="${viaggio.drv_pos_lng}" class="link-navigatore">${testoLinkDrv}</span></span>
                        </div>
                    `;
                }

                let bloccoInviaPosPaxHtml = "";
                if (isDriverButler && ['IN_STRADA', 'SUL_POSTO'].includes(viaggio.stato)) {
                    const oraUltimaPosPax = viaggio.pax_pos_ts ? formattaOraPosizioneItalia(viaggio.pax_pos_ts) : '';
                    const testoNotaUltimaPos = oraUltimaPosPax
                        ? (dict.js_pos_inviata_nota || 'Ultima posizione inviata alle ore {ORA}').replace('{ORA}', oraUltimaPosPax)
                        : '';
                    bloccoInviaPosPaxHtml = `
                        <div class="checkout-style-row note-row-margine">
                            <button type="button" data-action="invia_posizione_pax" data-codice="${viaggio.codice_prenotazione}" class="btn btn-compatto">${dict.btn_invia_posizione || 'INVIA LA MIA POSIZIONE'}</button>
                            <div id="nota_pos_pax_${viaggio.codice_prenotazione}" class="label-nota${testoNotaUltimaPos ? '' : ' hidden'}">${testoNotaUltimaPos}</div>
                            <div id="msg_pos_pax_${viaggio.codice_prenotazione}" class="error-message error-message-centered"></div>
                        </div>
                    `;
                }

                bloccoAutistaHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_autista_assegnato || 'AUTISTA ASSEGNATO').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_nome_autista || 'Nome e Cognome'}</span>
                            <span class="checkout-style-value">${nomeAutista}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_tel_autista || 'Telefono Autista'}</span>
                            <span class="checkout-style-value">${telAutistaHtml}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_veicolo_assegnato || 'Veicolo Assegnato'}</span>
                            <span class="checkout-style-value">${veicoloAutista}</span>
                        </div>
                        ${rigaPosizioneAutistaHtml}
                        ${bloccoInviaPosPaxHtml}
                    </div>
                `;
            }

            const classeAperta = codiciAperti.includes(viaggio.codice_prenotazione) ? ' aperta' : '';

            const htmlCard = `
                <div class="card-viaggio${classeAperta}" id="card_${viaggio.codice_prenotazione}">
                    
                    <div class="viaggio-header-touch" data-action="toggle_card" data-codice="${viaggio.codice_prenotazione}">
                        <div class="viaggio-header-info">
                            <span class="viaggio-data">${dataFormattata} - ${oraBreve}</span>
                            <span class="viaggio-badge ${classeBadge}">${testoStato}</span>
                        </div>
                        <svg class="icona-tendina" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </div>

                    <div class="viaggio-dettaglio-body">
                        
                        ${htmlLimbo}

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_passeggero || 'PASSEGGERO').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_nome_cognome_pax || 'Nome e Cognome'}</span>
                                <span class="checkout-style-value">${nomePasseggero}</span>
                            </div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_tel_pax || 'Telefono Passeggero'}</span>
                                <span class="checkout-style-value">${telPasseggero}</span>
                            </div>
                        </div>

                        ${bloccoReferenteHtml}

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_dettagli_servizio || 'DETTAGLI SERVIZIO').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_tipologia || 'Tipologia Servizio'}</span>
                                <span class="checkout-style-value">${tipoServizioLeggibile}</span>
                            </div>
                            ${viaggio.tipo_servizio === 'DISPOSIZIONE' ? `
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_durata || 'Durata Disposizione'}</span>
                                <span class="checkout-style-value">${viaggio.ore}${dict.js_ore || ' Ore'}</span>
                            </div>` : ''}
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_vettura_richiesta || 'Vettura Richiesta'}</span>
                                <span class="checkout-style-value">${vetturaLeggibile}</span>
                            </div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_data_ora || 'Data e Ora Partenza'}</span>
                                <span class="checkout-style-value">${dataFormattata}${dict.js_alle_ore || ' alle ore '}${oraBreve}</span>
                            </div>
                        </div>

                        ${bloccoAutistaHtml}

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_itinerario || 'ITINERARIO').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_partenza || 'Luogo di Partenza'}</span>
                                <span class="checkout-style-value">${viaggio.partenza}</span>
                            </div>
                            ${arrivoHtml}
                        </div>

                        ${bloccoHubHtml}

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_logistica || 'LOGISTICA E NOTE').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_pax_bagagli || 'Passeggeri e Bagagli'}</span>
                                <span class="checkout-style-value">${testoPax}<br>${testoGrandi}<br>${testoMano}</span>
                            </div>
                            <div class="checkout-style-row note-row-margine">
                                <span class="checkout-style-label">${dict.lbl_note_richieste || 'Note e Richieste Particolari'}</span>
                                <span class="checkout-style-value ${noteServizio === (dict.js_nessuna_nota || 'Nessuna nota o richiesta particolare inserita.') ? 'nota-vuota' : ''}">${noteServizio}</span>
                            </div>
                        </div>

                        <div class="viaggio-footer-totale">
                            <span class="viaggio-codice-label">${dict.lbl_codice_prenotazione || 'CODICE PRENOTAZIONE:'}</span>
                            <span class="viaggio-codice-valore">${viaggio.codice_prenotazione}</span>
                            <div class="viaggio-prezzo-totale">
                                ${prezzoTotaleFormattato} €
                            </div>
                            
                            ${htmlAzioniFooter}
                        </div>
                        
                    </div>
                </div>
            `;
            
            contenitore.insertAdjacentHTML('beforeend', htmlCard);
        });

        contenitore.querySelectorAll('[data-action="toggle_card"]').forEach(header => {
            header.addEventListener('click', function() {
                const codice = this.getAttribute('data-codice');
                const cardEl = document.getElementById('card_' + codice);
                if (cardEl) cardEl.classList.toggle('aperta');
            });
        });

        contenitore.querySelectorAll('[data-action="modifica"]').forEach(btn => {
            btn.addEventListener('click', function() {
                const codice = this.getAttribute('data-codice');
                apriModuloModificaViaggio(codice);
            });
        });

        contenitore.querySelectorAll('[data-action="annulla"]').forEach(btn => {
            btn.addEventListener('click', function() {
                const codice = this.getAttribute('data-codice');
                const v = mappaViaggiProgrammati[codice];
                if (v) chiediConfermaAnnullamento(v.codice_prenotazione, v.data_partenza, v.ora_partenza, v.stato);
            });
        });

        contenitore.querySelectorAll('[data-action="contatta_autista"]').forEach(el => {
            el.addEventListener('click', function(e) {
                e.stopPropagation();
                const tel = this.getAttribute('data-tel');
                if (tel) apriModaleContattoAutista(tel);
            });
        });

        contenitore.querySelectorAll('[data-action="apri_pos_autista"]').forEach(el => {
            el.addEventListener('click', function(e) {
                e.stopPropagation();
                const lat = this.getAttribute('data-lat');
                const lng = this.getAttribute('data-lng');
                apriNavigatoreCoordinate(lat, lng);
            });
        });

        contenitore.querySelectorAll('[data-action="invia_posizione_pax"]').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const codice = this.getAttribute('data-codice');
                if (codice) inviaPosizionePasseggero(codice, this);
            });
        });
        
    } catch (errore) {
        if (!silenzioso) {
            contenitore.innerHTML = `<div class="msg-errore-viaggi">${dict.js_err_caricamento_viaggi || 'Impossibile caricare i viaggi. Riprova più tardi.'}</div>`;
        }
    }
}

function fermaHeartbeatCancellazione(sbloccaServer = false) {
    if (timerHeartbeatCancellazione) {
        clearInterval(timerHeartbeatCancellazione);
        timerHeartbeatCancellazione = null;
    }
    const codiceDaSbloccare = codiceCancellazioneAttivo;
    codiceCancellazioneAttivo = null;

    if (sbloccaServer && codiceDaSbloccare) {
        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        if (token) {
            fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/sblocca_corsa_cancellazione", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ p_codice_prenotazione: codiceDaSbloccare })
            }).catch(() => {});
        }
    }
}

async function inviaHeartbeatCancellazione(codice) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token) return null;

    const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/blocca_corsa_cancellazione", {
        method: "POST",
        headers: {
            "apikey": chiaveAnon,
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ p_codice_prenotazione: codice })
    });

    if (!res.ok) return null;
    const dati = await res.json();
    return (dati && dati.length > 0) ? dati[0] : null;
}

async function chiediConfermaAnnullamento(codice, data, ora, statoAttuale) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const card = document.getElementById('card_' + codice);
    if (card) card.classList.add('card-loading-state');

    let statoReale = statoAttuale;
    let prezzoTotale = (mappaViaggiProgrammati[codice] && mappaViaggiProgrammati[codice].prezzo_totale) ? parseFloat(mappaViaggiProgrammati[codice].prezzo_totale) : 0;

    try {
        const statoServer = await inviaHeartbeatCancellazione(codice);
        if (statoServer) {
            statoReale = statoServer.stato;
            prezzoTotale = parseFloat(statoServer.prezzo_totale) || prezzoTotale;
        }
    } catch (e) {}

    if (card) card.classList.remove('card-loading-state');

    if (!['IN_ATTESA', 'CONFERMATO', 'ASSEGNATO', 'IN_STRADA', 'SUL_POSTO'].includes(statoReale)) {
        caricaViaggiProgrammati();
        return;
    }

    fermaHeartbeatCancellazione(false);
    codiceCancellazioneAttivo = codice;
    timerHeartbeatCancellazione = setInterval(() => {
        if (codiceCancellazioneAttivo === codice) {
            inviaHeartbeatCancellazione(codice).catch(() => {});
        }
    }, 10000);

    const oraPulita = ora.length === 5 ? `${ora}:00` : ora;
    const dataPartenza = new Date(`${data}T${oraPulita}`);
    const oraAttuale = getAdessoItalia();
    const oreMancanti = (dataPartenza - oraAttuale) / (1000 * 60 * 60);

    let percentualePenale = 0;
    let importoPenale = 0;
    const isCorsaAvviata = statoReale === 'IN_STRADA' || statoReale === 'SUL_POSTO';

    if (isCorsaAvviata) {
        percentualePenale = 100;
        importoPenale = Math.round(prezzoTotale * 100) / 100;
    } else if (statoReale === 'CONFERMATO' || statoReale === 'ASSEGNATO') {
        if (oreMancanti <= 6) {
            percentualePenale = 100;
            importoPenale = Math.round(prezzoTotale * 100) / 100;
        } else if (oreMancanti <= 12) {
            percentualePenale = 50;
            importoPenale = Math.round(prezzoTotale * 0.5 * 100) / 100;
        }
    }

    const importoFormattato = linguaAttuale === 'en'
        ? importoPenale.toFixed(2)
        : importoPenale.toFixed(2).replace('.', ',');

    let titoloModale = dict.js_btn_annulla_viaggio || "Annulla Richiesta";
    let testoModale = dict.js_annulla_gratis_testo || "Sei sicuro di voler cancellare questo servizio?<br><br>Nessun addebito: <strong>0,00 €</strong>";
    let penale = false;

    if (percentualePenale === 50) {
        titoloModale = dict.js_penale_50_titolo || "Cancellazione con Penale 50%";
        testoModale = (dict.js_penale_50_testo || "Mancano tra 12 e 6 ore alla partenza. Sei sicuro di voler cancellare questo servizio?<br><br>Importo trattenuto (50%): <strong>{IMPORTO} €</strong>").replace('{IMPORTO}', importoFormattato);
        penale = true;
    } else if (percentualePenale === 100) {
        titoloModale = dict.js_penale_100_titolo || "Cancellazione con Penale 100%";
        const templatePenale100 = isCorsaAvviata
            ? (dict.js_penale_100_avviata_testo || "L'autista ha già avviato il servizio. Sei sicuro di voler cancellare questo servizio?<br><br>Importo trattenuto (100%): <strong>{IMPORTO} €</strong>")
            : (dict.js_penale_100_testo || "Mancano meno di 6 ore alla partenza. Sei sicuro di voler cancellare questo servizio?<br><br>Importo trattenuto (100%): <strong>{IMPORTO} €</strong>");
        testoModale = templatePenale100.replace('{IMPORTO}', importoFormattato);
        penale = true;
    }

    let overlay = document.getElementById('modale_annullamento');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_annullamento';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    let classeTitolo = penale ? 'testo-pericolo' : '';

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo ${classeTitolo}">${titoloModale}</h3>
            <p class="modale-testo">${testoModale}</p>
            <div class="modale-bottoni-container">
                <button type="button" id="btn_chiudi_modale_annulla" class="btn-modale-bianco">${dict.js_btn_no || 'NO'}</button>
                <button type="button" id="btn_procedi_annullamento" class="btn-modale-bianco">${dict.js_btn_si || 'SI'}</button>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    document.getElementById('btn_chiudi_modale_annulla').onclick = function() {
        fermaHeartbeatCancellazione(true);
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_procedi_annullamento').onclick = function() {
        fermaHeartbeatCancellazione(false);
        overlay.classList.add('hidden');
        eseguiAnnullamento(codice, percentualePenale, importoPenale);
    };
}

async function eseguiAnnullamento(codice, percentualePenale, importoPenale) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const card = document.getElementById('card_' + codice);
    if (card) {
        card.classList.add('card-loading-state');
    }

    try {
        const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/annulla_prenotazione_passeggero", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                p_codice_prenotazione: codice,
                p_penale_percentuale: percentualePenale,
                p_importo_penale: importoPenale
            })
        });

        if (!res.ok) throw new Error("Errore aggiornamento DB");

        const esito = await res.json();
        if (esito !== true) throw new Error("Annullamento non eseguito");

        delete mappaViaggiProgrammati[codice];

        const cacheViaggi = leggiCachePax('viaggi_programmati');
        if (cacheViaggi && Array.isArray(cacheViaggi.viaggi)) {
            cacheViaggi.viaggi = cacheViaggi.viaggi.filter(v => v.codice_prenotazione !== codice);
            salvaCachePax('viaggi_programmati', cacheViaggi);
        }

        if (card) {
            card.remove();
        }

        const contenitore = document.getElementById('lista_viaggi_attivi_edit');
        if (contenitore && contenitore.children.length === 0) {
            contenitore.innerHTML = `<div class="form-group"><span class="label">${dict.lbl_nessun_viaggio_gestire || 'Nessun viaggio in programma da gestire.'}</span></div>`;
        }

        mostraModaleInfoViaggio(
            dict.js_annulla_titolo_ok || "Servizio Cancellato",
            dict.js_annulla_success || "Il servizio è stato cancellato correttamente."
        );

    } catch (errore) {
        if (card) {
            card.classList.remove('card-loading-state');
        }
        mostraModaleInfoViaggio(
            dict.modale_uscita_titolo || "Attenzione",
            dict.js_annulla_error || "Impossibile cancellare il servizio al momento. Riprova più tardi."
        );
    }
}

async function inviaPosizionePasseggero(codice, btnEl) {
    const viaggio = mappaViaggiProgrammati[codice];
    if (!viaggio || (viaggio.origine_corsa && viaggio.origine_corsa !== 'DRIVERBUTLER')) return;
    if (!['IN_STRADA', 'SUL_POSTO'].includes(viaggio.stato)) return;

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const msgId = `msg_pos_pax_${codice}`;

    if (btnEl) btnEl.disabled = true;
    mostraMessaggioBottone(msgId, dict.js_pos_rilevamento || 'Rilevamento posizione in corso...', 'neutro');

    const esitoGps = await rilevaPosizioneStaticaPax();

    if (esitoGps.stato === 'annullato' || esitoGps.stato === 'bloccato') {
        nascondiMessaggioBottone(msgId);
        if (btnEl) btnEl.disabled = false;
        return;
    }

    if (esitoGps.stato !== 'ok') {
        mostraMessaggioBottone(msgId, dict.js_pos_err_gps || 'Impossibile rilevare la posizione GPS. Riprova.', 'errore');
        if (btnEl) btnEl.disabled = false;
        return;
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) throw new Error('Sessione scaduta');

        const adessoIso = new Date().toISOString();
        const payloadPos = {
            pax_pos_lat: esitoGps.lat,
            pax_pos_lng: esitoGps.lng,
            pax_pos_ts: adessoIso
        };

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codice)}&stato=in.(IN_STRADA,SUL_POSTO)`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(payloadPos)
        });

        if (!res.ok) throw new Error('Errore salvataggio posizione');

        const righe = await res.json();
        if (!righe || righe.length === 0) {
            nascondiMessaggioBottone(msgId);
            caricaViaggiProgrammati(true);
            return;
        }

        const rigaAggiornata = righe[0];
        mappaViaggiProgrammati[codice] = rigaAggiornata;

        const cacheViaggi = leggiCachePax('viaggi_programmati');
        if (cacheViaggi && Array.isArray(cacheViaggi.viaggi)) {
            cacheViaggi.viaggi = cacheViaggi.viaggi.map(v => v.codice_prenotazione === codice ? rigaAggiornata : v);
            salvaCachePax('viaggi_programmati', cacheViaggi);
        }

        const oraFmt = formattaOraPosizioneItalia(rigaAggiornata.pax_pos_ts || adessoIso);
        const notaEl = document.getElementById(`nota_pos_pax_${codice}`);
        if (notaEl && oraFmt) {
            notaEl.textContent = (dict.js_pos_inviata_nota || 'Ultima posizione inviata alle ore {ORA}').replace('{ORA}', oraFmt);
            notaEl.classList.remove('hidden');
        }

        mostraMessaggioBottone(
            msgId,
            (dict.js_pos_inviata || 'Posizione inviata all\'autista alle ore {ORA}.').replace('{ORA}', oraFmt),
            'neutro'
        );
        setTimeout(() => nascondiMessaggioBottone(msgId), 5000);
    } catch (e) {
        mostraMessaggioBottone(msgId, dict.js_pos_err_salvataggio || 'Errore durante l\'invio della posizione. Riprova.', 'errore');
    } finally {
        if (btnEl) btnEl.disabled = false;
    }
}