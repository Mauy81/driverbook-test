const CHIAVE_ANON_ECC = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

let contestoEccCorrente = null;
let itiEccPax = null;
let itiEccRef = null;

let latLngEccPartenza = null;
let latLngEccArrivo = null;
let strutturaleEccPartenzaCitta = null;
let strutturaleEccPartenzaVia = null;
let strutturaleEccArrivoCitta = null;
let strutturaleEccArrivoVia = null;

let eccedenzeDb = [];
let mappaContattiEccDb = {};
let eccedenzaInModificaOrig = null;
let codiceInEliminazioneEcc = null;
let codiceTargetScrollEcc = null;

function getOggiItaliaEcc() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
}

function formattaEuroEcc(valore) {
    const num = Number(valore);
    if (isNaN(num)) return '0,00 €';
    return `${num.toFixed(2).replace('.', ',')} €`;
}

function parseImportoEcc(raw) {
    const pulito = String(raw || '').trim().replace(',', '.');
    if (!pulito) return null;
    const num = parseFloat(pulito);
    if (isNaN(num) || num < 0) return NaN;
    return Math.round(num * 100) / 100;
}

function svuotaCacheEccedenze() {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        localStorage.removeItem(`prt_cache_${userId}_eccedenze`);
    } catch (e) {}
}

function estraiCittaEViaGoogleEcc(place) {
    let citta = "";
    let provincia = "";
    let via = "";
    let nazione = "";

    if (place && place.address_components) {
        let comune = "";
        let localita = "";
        place.address_components.forEach(component => {
            const types = component.types;
            if (types.includes("administrative_area_level_3")) comune = component.long_name;
            if (types.includes("locality")) localita = component.long_name;
            if (types.includes("administrative_area_level_2")) provincia = component.short_name;
            if (types.includes("route")) via = component.long_name;
            if (types.includes("country")) nazione = component.short_name;
        });
        citta = comune || localita;
    }

    if (!citta && place && place.name) citta = place.name;

    if (nazione && nazione !== "IT" && place && place.formatted_address) {
        return { citta: place.formatted_address, via: "" };
    }

    let stringaCitta = citta;
    if (provincia && provincia.length === 2) {
        stringaCitta = `${stringaCitta} (${provincia})`;
    }

    let stringaDettaglio = via;
    const isPOI = place && place.types && !place.types.includes("street_address") && !place.types.includes("route") && !place.types.includes("premise");

    if (isPOI && place.name) {
        stringaDettaglio = place.name;
    } else if (!via && place && place.name) {
        stringaDettaglio = place.name;
    }

    return { citta: stringaCitta || null, via: stringaDettaglio || null };
}

function geocodificaIndirizzoEcc(testo) {
    return new Promise(resolve => {
        if (!testo || typeof google === 'undefined' || !google.maps || !google.maps.Geocoder) {
            resolve(null);
            return;
        }
        let risolto = false;
        const timer = setTimeout(() => {
            if (!risolto) {
                risolto = true;
                resolve(null);
            }
        }, 3000);

        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ address: testo }, (results, status) => {
            if (risolto) return;
            risolto = true;
            clearTimeout(timer);
            if (status === 'OK' && results && results[0] && results[0].geometry && results[0].geometry.location) {
                const place = results[0];
                const datiStrutt = estraiCittaEViaGoogleEcc(place);
                resolve({
                    lat: place.geometry.location.lat(),
                    lng: place.geometry.location.lng(),
                    citta: datiStrutt.citta,
                    via: datiStrutt.via
                });
            } else {
                resolve(null);
            }
        });
    });
}

function calcolaDurataStimataTransferEcc(origine, destinazione, dataPartenza, oraPartenza) {
    return new Promise(resolve => {
        if (!origine || !destinazione || typeof google === 'undefined' || !google.maps || !google.maps.DistanceMatrixService) {
            resolve(null);
            return;
        }

        let risolto = false;
        const timerFallback = setTimeout(() => {
            if (!risolto) {
                risolto = true;
                resolve(null);
            }
        }, 3000);

        const service = new google.maps.DistanceMatrixService();
        const richiesta = {
            origins: [origine],
            destinations: [destinazione],
            travelMode: 'DRIVING',
            unitSystem: google.maps.UnitSystem.METRIC
        };

        if (dataPartenza && oraPartenza) {
            const dtPart = new Date(`${dataPartenza}T${oraPartenza}`);
            if (!isNaN(dtPart.getTime()) && dtPart.getTime() > Date.now()) {
                richiesta.drivingOptions = {
                    departureTime: dtPart,
                    trafficModel: 'bestguess'
                };
            }
        }

        service.getDistanceMatrix(richiesta, (response, status) => {
            if (risolto) return;
            risolto = true;
            clearTimeout(timerFallback);

            if (status === 'OK' && response && response.rows && response.rows[0] && response.rows[0].elements && response.rows[0].elements[0] && response.rows[0].elements[0].status === 'OK') {
                const el = response.rows[0].elements[0];
                const durataSec = (el.duration_in_traffic && el.duration_in_traffic.value)
                    ? el.duration_in_traffic.value
                    : (el.duration ? el.duration.value : 3600);
                resolve(Math.max(15, Math.round(durataSec / 60)));
            } else {
                resolve(null);
            }
        });
    });
}

function passaATabEccedenze(tab) {
    const btnNuovo = document.getElementById('tab_ecc_nuovo');
    const btnAttesa = document.getElementById('tab_ecc_attesa');
    const btnPrese = document.getElementById('tab_ecc_prese');
    const btnScadute = document.getElementById('tab_ecc_scadute');
    const vistaNuovo = document.getElementById('vista_ecc_nuovo');
    const vistaAttesa = document.getElementById('vista_ecc_attesa');
    const vistaPrese = document.getElementById('vista_ecc_prese');
    const vistaScadute = document.getElementById('vista_ecc_scadute');

    if (btnNuovo) btnNuovo.classList.toggle('attivo', tab === 'nuovo');
    if (btnAttesa) btnAttesa.classList.toggle('attivo', tab === 'attesa');
    if (btnPrese) btnPrese.classList.toggle('attivo', tab === 'prese');
    if (btnScadute) btnScadute.classList.toggle('attivo', tab === 'scadute');

    if (vistaNuovo) vistaNuovo.classList.toggle('hidden', tab !== 'nuovo');
    if (vistaAttesa) vistaAttesa.classList.toggle('hidden', tab !== 'attesa');
    if (vistaPrese) vistaPrese.classList.toggle('hidden', tab !== 'prese');
    if (vistaScadute) vistaScadute.classList.toggle('hidden', tab !== 'scadute');
}

function aggiornaCampiTipoServizioEcc() {
    const tipo = document.getElementById('ecc_tipo_servizio').value;
    const campoOre = document.getElementById('campo_ecc_ore');
    const selectOre = document.getElementById('ecc_ore');
    const campoArrivo = document.getElementById('campo_ecc_arrivo');
    const labelArrivo = document.getElementById('label_ecc_arrivo');
    const inputArrivo = document.getElementById('ecc_arrivo');
    const bloccoItinerario = document.getElementById('blocco_ecc_itinerario');

    if (tipo === 'DISPOSIZIONE') {
        if (campoOre) campoOre.classList.remove('hidden');
        if (selectOre) selectOre.required = true;
        if (campoArrivo) campoArrivo.classList.add('hidden');
        if (inputArrivo) inputArrivo.required = false;
        if (bloccoItinerario) bloccoItinerario.classList.remove('hidden');
    } else {
        if (campoOre) campoOre.classList.add('hidden');
        if (selectOre) selectOre.required = false;
        if (campoArrivo) campoArrivo.classList.remove('hidden');
        if (labelArrivo) labelArrivo.textContent = 'Luogo di Destinazione *';
        if (inputArrivo) inputArrivo.required = (tipo === 'TRANSFER');
        if (bloccoItinerario) bloccoItinerario.classList.add('hidden');
    }
}

function aggiornaSezioneHubEcc() {
    const chk = document.getElementById('ecc_chk_hub');
    const sez = document.getElementById('sezione_ecc_hub');
    if (chk && sez) {
        sez.classList.toggle('hidden', !chk.checked);
    }
}

function aggiornaSezioneReferenteEcc() {
    const chk = document.getElementById('ecc_chk_referente');
    const sez = document.getElementById('sezione_ecc_referente');
    if (chk && sez) {
        sez.classList.toggle('hidden', !chk.checked);
    }
}

function aggiornaAnteprimaDifferenzaEcc() {
    const modalita = document.getElementById('ecc_modalita_pagamento').value;
    const elAnteprima = document.getElementById('ecc_anteprima_differenza');
    if (!elAnteprima) return;

    if (modalita !== 'INCASSO_BORDO') {
        elAnteprima.classList.add('hidden');
        elAnteprima.textContent = '';
        return;
    }

    const compenso = parseImportoEcc(document.getElementById('ecc_compenso_esecutore').value);
    const incasso = parseImportoEcc(document.getElementById('ecc_incasso_bordo').value);

    if (compenso === null || isNaN(compenso) || incasso === null || isNaN(incasso)) {
        elAnteprima.classList.add('hidden');
        elAnteprima.textContent = '';
        return;
    }

    const diff = Math.round((incasso - compenso) * 100) / 100;
    if (diff >= 0) {
        elAnteprima.textContent = `Differenza da girare a te (cedente): ${formattaEuroEcc(diff)}`;
    } else {
        elAnteprima.textContent = `Attenzione: l'incasso a bordo è inferiore al compenso di ${formattaEuroEcc(Math.abs(diff))}.`;
    }
    elAnteprima.classList.remove('hidden');
}

function aggiornaCampiModalitaPagamentoEcc() {
    const modalita = document.getElementById('ecc_modalita_pagamento').value;
    const campoIncasso = document.getElementById('campo_ecc_incasso_bordo');
    const inputIncasso = document.getElementById('ecc_incasso_bordo');

    const isIncassoBordo = modalita === 'INCASSO_BORDO';
    if (campoIncasso) campoIncasso.classList.toggle('hidden', !isIncassoBordo);
    if (inputIncasso) {
        inputIncasso.required = isIncassoBordo;
        if (!isIncassoBordo) inputIncasso.value = '';
    }
    aggiornaAnteprimaDifferenzaEcc();
}

function formattaTelefonoDaItiEcc(itiObj, inputId) {
    const inputEl = document.getElementById(inputId);
    if (!inputEl) return null;
    const raw = inputEl.value.trim();
    if (!raw) return null;
    const prefisso = itiObj && itiObj.getSelectedCountryData && itiObj.getSelectedCountryData().dialCode
        ? `+${itiObj.getSelectedCountryData().dialCode}`
        : '+39';
    return (raw.startsWith('+') ? raw : (prefisso + raw)).replace(/\s+/g, '');
}

function resetFormEccedenza(tornaANuovo = false) {
    const form = document.getElementById('form_eccedenza');
    if (form) form.reset();

    document.getElementById('ecc_codice_modifica').value = '';
    document.getElementById('ecc_ore').value = '3';
    document.getElementById('ecc_passeggeri').value = '1';
    document.getElementById('ecc_bagagli_grandi').value = '0';
    document.getElementById('ecc_bagagli_mano').value = '0';

    const inputData = document.getElementById('ecc_data_partenza');
    if (inputData) inputData.min = getOggiItaliaEcc();

    if (itiEccPax) itiEccPax.setNumber('');
    if (itiEccRef) itiEccRef.setNumber('');
    const telPaxEl = document.getElementById('ecc_tel_passeggero');
    const telRefEl = document.getElementById('ecc_tel_referente');
    if (telPaxEl) telPaxEl.value = '';
    if (telRefEl) telRefEl.value = '';

    latLngEccPartenza = null;
    latLngEccArrivo = null;
    strutturaleEccPartenzaCitta = null;
    strutturaleEccPartenzaVia = null;
    strutturaleEccArrivoCitta = null;
    strutturaleEccArrivoVia = null;
    eccedenzaInModificaOrig = null;

    document.getElementById('btn_salva_ecc').classList.remove('hidden');
    document.getElementById('gruppo_bottoni_modifica_ecc').classList.add('hidden');
    nascondiMessaggioBottone('msg_stato_ecc');

    aggiornaCampiTipoServizioEcc();
    aggiornaSezioneHubEcc();
    aggiornaSezioneReferenteEcc();
    aggiornaCampiModalitaPagamentoEcc();

    if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    if (tornaANuovo) passaATabEccedenze('nuovo');
}

function apriModaleContattoEcc(telefono, titoloModale = 'Contatta Partner') {
    const telPulito = String(telefono || '').replace(/\s+/g, '');
    const waNumero = telPulito.replace(/[^0-9]/g, '');

    let overlay = document.getElementById('modale_contatto_ecc_prt');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_contatto_ecc_prt';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">${titoloModale}</h3>
            <p class="modale-testo">Scegli come vuoi contattare il numero:</p>
            <div class="modale-bottoni-container">
                <a href="tel:${telPulito}" id="btn_chiama_ecc_modale" class="btn-modale-bianco btn-modale-link">Chiama</a>
                <a href="https://wa.me/${waNumero}" target="_blank" rel="noopener noreferrer" id="btn_wa_ecc_modale" class="btn-modale-bianco btn-modale-link">WhatsApp</a>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    overlay.onclick = function(e) {
        if (e.target === overlay) {
            overlay.classList.add('hidden');
        }
    };

    document.getElementById('btn_chiama_ecc_modale').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_wa_ecc_modale').onclick = function() {
        overlay.classList.add('hidden');
    };
}

async function preparaESalvaEccedenza(event) {
    event.preventDefault();
    nascondiMessaggioBottone('msg_stato_ecc');

    if (!contestoEccCorrente) {
        mostraMessaggioBottone('msg_stato_ecc', 'Sessione non pronta. Riprova tra un attimo.', 'errore');
        return;
    }

    const tipoServizio = document.getElementById('ecc_tipo_servizio').value;
    const dataPartenza = document.getElementById('ecc_data_partenza').value;
    const oraPartenza = document.getElementById('ecc_ora_partenza').value;
    const partenza = document.getElementById('ecc_partenza').value.trim();
    const arrivo = document.getElementById('ecc_arrivo').value.trim();
    const nomePax = document.getElementById('ecc_nome_passeggero').value.trim();
    const cognomePax = document.getElementById('ecc_cognome_passeggero').value.trim();
    const vettura = document.getElementById('ecc_vettura_selezionata').value;
    const modalitaPag = document.getElementById('ecc_modalita_pagamento').value;

    if (!tipoServizio || !dataPartenza || !oraPartenza || !partenza || !nomePax || !vettura || !modalitaPag) {
        mostraMessaggioBottone('msg_stato_ecc', 'Compila tutti i campi obbligatori (*).', 'errore');
        return;
    }

    if (!latLngEccPartenza) {
        mostraMessaggioBottone('msg_stato_ecc', 'Seleziona il luogo di partenza dai suggerimenti di Google.', 'errore');
        return;
    }

    if (tipoServizio === 'TRANSFER' && (!arrivo || !latLngEccArrivo)) {
        mostraMessaggioBottone('msg_stato_ecc', 'Per i Transfer seleziona anche il luogo di destinazione dai suggerimenti di Google.', 'errore');
        return;
    }

    const arrivoFinale = tipoServizio === 'TRANSFER' ? arrivo : null;

    const compensoVal = parseImportoEcc(document.getElementById('ecc_compenso_esecutore').value);
    if (compensoVal === null || isNaN(compensoVal) || compensoVal <= 0) {
        mostraMessaggioBottone('msg_stato_ecc', 'Inserisci un compenso valido per chi esegue il servizio.', 'errore');
        return;
    }

    let incassoBordoVal = null;
    if (modalitaPag === 'INCASSO_BORDO') {
        incassoBordoVal = parseImportoEcc(document.getElementById('ecc_incasso_bordo').value);
        if (incassoBordoVal === null || isNaN(incassoBordoVal) || incassoBordoVal <= 0) {
            mostraMessaggioBottone('msg_stato_ecc', 'Inserisci un importo valido da incassare a bordo.', 'errore');
            return;
        }
    }

    const codiceModifica = document.getElementById('ecc_codice_modifica').value.trim();
    const btnSalva = codiceModifica ? document.getElementById('btn_salva_modifiche_ecc') : document.getElementById('btn_salva_ecc');
    btnSalva.disabled = true;
    mostraMessaggioBottone('msg_stato_ecc', codiceModifica ? 'Salvataggio modifiche...' : 'Pubblicazione in corso...', 'neutro');

    try {
        const oreDisp = tipoServizio === 'DISPOSIZIONE' ? (parseInt(document.getElementById('ecc_ore').value, 10) || 3) : null;
        let durataStimata = tipoServizio === 'DISPOSIZIONE' ? oreDisp * 60 : 60;

        if (tipoServizio === 'TRANSFER') {
            const indirizziInvariati = eccedenzaInModificaOrig &&
                eccedenzaInModificaOrig.tipo_servizio === 'TRANSFER' &&
                eccedenzaInModificaOrig.partenza === partenza &&
                (eccedenzaInModificaOrig.arrivo || '') === arrivoFinale;

            if (indirizziInvariati && eccedenzaInModificaOrig.durata_stimata_minuti) {
                durataStimata = Number(eccedenzaInModificaOrig.durata_stimata_minuti);
            } else if (latLngEccPartenza && latLngEccArrivo) {
                const durataCalc = await calcolaDurataStimataTransferEcc(latLngEccPartenza, latLngEccArrivo, dataPartenza, oraPartenza);
                if (durataCalc) durataStimata = durataCalc;
            }
        }

        const oraFineStimata = minutiInOraOperativi(oraInMinutiOperativi(oraPartenza) + durataStimata);

        const chkHub = document.getElementById('ecc_chk_hub').checked;
        const infoTrasporto = chkHub ? (document.getElementById('ecc_info_trasporto').value.trim() || null) : null;

        const chkRef = document.getElementById('ecc_chk_referente').checked;
        const nomeRef = chkRef ? (document.getElementById('ecc_nome_referente').value.trim() || null) : null;
        const telRef = chkRef ? formattaTelefonoDaItiEcc(itiEccRef, 'ecc_tel_referente') : null;
        const telPax = formattaTelefonoDaItiEcc(itiEccPax, 'ecc_tel_passeggero');
        const terminiPag = document.getElementById('ecc_termini_pagamento').value.trim() || null;

        const payload = {
            origine_corsa: 'ECCEDENZA',
            stato: 'IN_ATTESA',
            id_partner: null,
            codice_partner_assegnato: null,
            id_partner_cedente: contestoEccCorrente.idPartnerAzienda,
            codice_partner_cedente: contestoEccCorrente.codicePartnerAzienda,
            tipo_servizio: tipoServizio,
            ore: oreDisp,
            data_partenza: dataPartenza,
            ora_partenza: oraPartenza,
            durata_stimata_minuti: durataStimata,
            ora_fine_stimata: oraFineStimata,
            partenza: partenza,
            partenza_lat: latLngEccPartenza ? latLngEccPartenza.lat : null,
            partenza_lng: latLngEccPartenza ? latLngEccPartenza.lng : null,
            partenza_citta: strutturaleEccPartenzaCitta,
            partenza_via: strutturaleEccPartenzaVia,
            arrivo: arrivoFinale,
            arrivo_lat: arrivoFinale && latLngEccArrivo ? latLngEccArrivo.lat : null,
            arrivo_lng: arrivoFinale && latLngEccArrivo ? latLngEccArrivo.lng : null,
            arrivo_citta: arrivoFinale ? strutturaleEccArrivoCitta : null,
            arrivo_via: arrivoFinale ? strutturaleEccArrivoVia : null,
            itinerario_previsto: tipoServizio === 'DISPOSIZIONE' ? (document.getElementById('ecc_itinerario_previsto').value.trim() || null) : null,
            chk_hub: chkHub,
            info_trasporto: infoTrasporto,
            nome_passeggero: nomePax,
            cognome_passeggero: cognomePax || null,
            tel_passeggero: telPax,
            chk_referente: chkRef,
            nome_referente: nomeRef,
            tel_referente: telRef,
            passeggeri: parseInt(document.getElementById('ecc_passeggeri').value, 10) || 1,
            bagagli_grandi: parseInt(document.getElementById('ecc_bagagli_grandi').value, 10) || 0,
            bagagli_mano: parseInt(document.getElementById('ecc_bagagli_mano').value, 10) || 0,
            vettura_selezionata: vettura,
            prezzo_totale: compensoVal,
            ecc_modalita_pagamento: modalitaPag,
            ecc_incasso_bordo: incassoBordoVal,
            ecc_termini_pagamento: terminiPag,
            note_servizio: document.getElementById('ecc_note_servizio').value.trim() || null
        };

        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) throw new Error('Sessione scaduta');

        const isModifica = !!codiceModifica;
        const url = isModifica
            ? `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codiceModifica)}&id_partner_cedente=eq.${contestoEccCorrente.idPartnerAzienda}&origine_corsa=eq.ECCEDENZA&stato=eq.IN_ATTESA`
            : `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni`;

        const res = await fetch(url, {
            method: isModifica ? 'PATCH' : 'POST',
            headers: {
                'apikey': CHIAVE_ANON_ECC,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error('Errore salvataggio eccedenza');

        const righe = await res.json();
        if (isModifica && (!Array.isArray(righe) || righe.length === 0)) {
            svuotaCacheEccedenze();
            resetFormEccedenza(false);
            await caricaEccedenze(true);
            const aggiornata = eccedenzeDb.find(s => s.codice_prenotazione === codiceModifica);
            if (aggiornata && aggiornata.stato === 'ANNULLATO') {
                passaATabEccedenze('scadute');
                mostraMessaggioBottone('msg_stato_ecc', 'Questa eccedenza è scaduta e non è più modificabile.', 'errore');
            } else {
                passaATabEccedenze('prese');
                mostraMessaggioBottone('msg_stato_ecc', 'Questa eccedenza è già stata presa da un altro partner e non è più modificabile.', 'errore');
            }
            return;
        }

        svuotaCacheEccedenze();
        resetFormEccedenza(false);
        await caricaEccedenze(true);
        passaATabEccedenze('attesa');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
        mostraMessaggioBottone('msg_stato_ecc', 'Errore durante il salvataggio. Riprova.', 'errore');
    } finally {
        btnSalva.disabled = false;
    }
}

function apriEccedenzaInModifica(servizio) {
    if (!servizio || servizio.stato !== 'IN_ATTESA') return;

    eccedenzaInModificaOrig = servizio;
    document.getElementById('ecc_codice_modifica').value = servizio.codice_prenotazione || '';
    document.getElementById('ecc_tipo_servizio').value = servizio.tipo_servizio || 'TRANSFER';
    document.getElementById('ecc_ore').value = String(servizio.ore || 3);
    aggiornaCampiTipoServizioEcc();

    const inputData = document.getElementById('ecc_data_partenza');
    if (inputData) {
        inputData.min = getOggiItaliaEcc();
        inputData.value = servizio.data_partenza || '';
    }
    document.getElementById('ecc_ora_partenza').value = servizio.ora_partenza ? String(servizio.ora_partenza).slice(0, 5) : '';

    document.getElementById('ecc_partenza').value = servizio.partenza || '';
    latLngEccPartenza = (servizio.partenza_lat !== null && servizio.partenza_lat !== undefined && servizio.partenza_lng !== null && servizio.partenza_lng !== undefined)
        ? { lat: Number(servizio.partenza_lat), lng: Number(servizio.partenza_lng) }
        : null;
    strutturaleEccPartenzaCitta = servizio.partenza_citta || null;
    strutturaleEccPartenzaVia = servizio.partenza_via || null;

    document.getElementById('ecc_arrivo').value = servizio.arrivo || '';
    latLngEccArrivo = (servizio.arrivo_lat !== null && servizio.arrivo_lat !== undefined && servizio.arrivo_lng !== null && servizio.arrivo_lng !== undefined)
        ? { lat: Number(servizio.arrivo_lat), lng: Number(servizio.arrivo_lng) }
        : null;
    strutturaleEccArrivoCitta = servizio.arrivo_citta || null;
    strutturaleEccArrivoVia = servizio.arrivo_via || null;

    document.getElementById('ecc_itinerario_previsto').value = servizio.itinerario_previsto || '';

    document.getElementById('ecc_chk_hub').checked = !!servizio.chk_hub;
    document.getElementById('ecc_info_trasporto').value = servizio.info_trasporto || '';
    aggiornaSezioneHubEcc();

    document.getElementById('ecc_nome_passeggero').value = servizio.nome_passeggero || '';
    document.getElementById('ecc_cognome_passeggero').value = servizio.cognome_passeggero || '';
    if (itiEccPax) {
        if (servizio.tel_passeggero) itiEccPax.setNumber(servizio.tel_passeggero);
        else document.getElementById('ecc_tel_passeggero').value = '';
    } else {
        document.getElementById('ecc_tel_passeggero').value = servizio.tel_passeggero || '';
    }

    document.getElementById('ecc_chk_referente').checked = !!servizio.chk_referente;
    document.getElementById('ecc_nome_referente').value = servizio.nome_referente || '';
    if (itiEccRef) {
        if (servizio.tel_referente) itiEccRef.setNumber(servizio.tel_referente);
        else document.getElementById('ecc_tel_referente').value = '';
    } else {
        document.getElementById('ecc_tel_referente').value = servizio.tel_referente || '';
    }
    aggiornaSezioneReferenteEcc();

    document.getElementById('ecc_passeggeri').value = String(servizio.passeggeri || 1);
    document.getElementById('ecc_bagagli_grandi').value = String(servizio.bagagli_grandi || 0);
    document.getElementById('ecc_bagagli_mano').value = String(servizio.bagagli_mano || 0);
    document.getElementById('ecc_vettura_selezionata').value = servizio.vettura_selezionata || '';

    document.getElementById('ecc_compenso_esecutore').value = (servizio.prezzo_totale !== null && servizio.prezzo_totale !== undefined)
        ? Number(servizio.prezzo_totale).toFixed(2).replace('.', ',')
        : '';
    document.getElementById('ecc_modalita_pagamento').value = servizio.ecc_modalita_pagamento || 'PAGATO_CEDENTE';
    aggiornaCampiModalitaPagamentoEcc();
    document.getElementById('ecc_incasso_bordo').value = (servizio.ecc_incasso_bordo !== null && servizio.ecc_incasso_bordo !== undefined)
        ? Number(servizio.ecc_incasso_bordo).toFixed(2).replace('.', ',')
        : '';
    aggiornaAnteprimaDifferenzaEcc();

    document.getElementById('ecc_termini_pagamento').value = servizio.ecc_termini_pagamento || '';
    document.getElementById('ecc_note_servizio').value = servizio.note_servizio || '';

    document.getElementById('btn_salva_ecc').classList.add('hidden');
    document.getElementById('gruppo_bottoni_modifica_ecc').classList.remove('hidden');
    nascondiMessaggioBottone('msg_stato_ecc');

    passaATabEccedenze('nuovo');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (typeof moduloSporco !== 'undefined') moduloSporco = false;
}

function apriModaleEliminaEccedenza(servizio) {
    if (!servizio || servizio.stato !== 'IN_ATTESA') return;
    codiceInEliminazioneEcc = servizio.codice_prenotazione;
    const overlay = document.getElementById('modale_conferma_elimina_ecc');
    if (overlay) overlay.classList.remove('hidden');
}

async function confermaEliminaEccedenza() {
    const overlay = document.getElementById('modale_conferma_elimina_ecc');
    const codiceTarget = codiceInEliminazioneEcc;
    if (overlay) overlay.classList.add('hidden');
    if (!codiceTarget || !contestoEccCorrente) return;

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codiceTarget)}&id_partner_cedente=eq.${contestoEccCorrente.idPartnerAzienda}&origine_corsa=eq.ECCEDENZA&stato=eq.IN_ATTESA`, {
            method: 'DELETE',
            headers: {
                'apikey': CHIAVE_ANON_ECC,
                'Authorization': 'Bearer ' + token,
                'Prefer': 'return=representation'
            }
        });

        if (res.ok) {
            if (document.getElementById('ecc_codice_modifica').value === codiceTarget) {
                resetFormEccedenza(false);
            }
            svuotaCacheEccedenze();
            await caricaEccedenze(true);
        }
    } catch (e) {
        console.error('Errore eliminazione eccedenza:', e);
    } finally {
        codiceInEliminazioneEcc = null;
    }
}

function getEtichettaStatoEccedenza(stato) {
    const mappa = {
        IN_ATTESA: 'IN ATTESA',
        CONFERMATO: 'PRESA IN CARICO',
        ASSEGNATO: 'PRESA IN CARICO',
        IN_STRADA: 'IN STRADA',
        SUL_POSTO: 'SUL POSTO',
        A_BORDO: 'A BORDO',
        COMPLETATO: 'COMPLETATO',
        ANNULLATO: 'SCADUTA'
    };
    return mappa[stato] || stato || '-';
}

function renderizzaCardListaEccedenze(contenitore, lista, tipoLista, mappaContatti) {
    if (!contenitore) return;

    const isPrese = tipoLista === 'prese';
    const isScadute = tipoLista === 'scadute';

    const codiciAperti = [];
    contenitore.querySelectorAll('.card-bacheca-minimal.aperta').forEach(card => {
        const spanCodice = card.querySelector('[data-bind="codice_prenotazione_dettaglio"]');
        if (spanCodice) codiciAperti.push(spanCodice.textContent);
    });

    if (codiceTargetScrollEcc && !codiciAperti.includes(codiceTargetScrollEcc)) {
        codiciAperti.push(codiceTargetScrollEcc);
    }

    contenitore.innerHTML = '';

    if (!Array.isArray(lista) || lista.length === 0) {
        const msgVuoto = isPrese
            ? 'Nessuna eccedenza presa in carico.'
            : (isScadute ? 'Nessuna eccedenza scaduta.' : 'Nessuna eccedenza in attesa di accettazione.');
        contenitore.innerHTML = `<div class="msg-lista-info">${msgVuoto}</div>`;
        return;
    }

    const template = document.getElementById('template_eccedenza_card');
    if (!template) return;

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const apriNavigatore = (indirizzo) => {
        if (isMobile) {
            window.location.href = `geo:0,0?q=${encodeURIComponent(indirizzo)}`;
        } else {
            window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(indirizzo)}`, '_blank');
        }
    };

    let elementoScrollTarget = null;

    lista.forEach(servizio => {
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');
        card.id = `ecc_card_${servizio.codice_prenotazione}`;

        if (codiciAperti.includes(servizio.codice_prenotazione)) {
            card.classList.add('aperta');
        }
        if (codiceTargetScrollEcc === servizio.codice_prenotazione) {
            elementoScrollTarget = card;
        }

        clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
            card.classList.toggle('aperta');
        };

        let dataBreve = servizio.data_partenza || '';
        if (servizio.data_partenza) {
            const parti = servizio.data_partenza.split('-');
            if (parti.length === 3) dataBreve = `${parti[2]}/${parti[1]}/${parti[0]}`;
        }

        const tipoStr = servizio.tipo_servizio === 'TRANSFER' ? 'TRANSFER' : 'DISPOSIZIONE';
        const vetturaPulita = servizio.vettura_selezionata || '';
        const spanIntestazione = clone.querySelector('[data-bind="intestazione_unificata"]');
        spanIntestazione.textContent = `${dataBreve} ${String(servizio.ora_partenza || '').slice(0, 5)} - ${tipoStr} - ${vetturaPulita}`;

        if (servizio.stato === 'COMPLETATO' || servizio.stato === 'ANNULLATO') {
            spanIntestazione.classList.remove('bacheca-data-evidenziata');
            spanIntestazione.classList.add('bacheca-data-scadenza');
        }

        clone.querySelector('[data-bind="badge_stato"]').textContent = getEtichettaStatoEccedenza(servizio.stato);

        const stringaPartenza = (servizio.partenza_citta && servizio.partenza_via)
            ? `${servizio.partenza_citta}, ${servizio.partenza_via}`
            : (servizio.partenza || '-');
        clone.querySelector('[data-bind="partenza_sintesi"]').textContent = stringaPartenza;

        if (servizio.arrivo) {
            const stringaArrivo = (servizio.arrivo_citta && servizio.arrivo_via)
                ? `${servizio.arrivo_citta}, ${servizio.arrivo_via}`
                : servizio.arrivo;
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
        } else {
            spanTelPax.textContent = '-';
        }

        if (servizio.chk_referente && (servizio.nome_referente || servizio.tel_referente)) {
            clone.querySelector('[data-bind-container="referente_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="nome_referente"]').textContent = servizio.nome_referente || '-';
            let telRefFormattato = servizio.tel_referente || '-';
            if (servizio.tel_referente && window.intlTelInputUtils) {
                telRefFormattato = window.intlTelInputUtils.formatNumber(servizio.tel_referente, null, window.intlTelInputUtils.numberFormat.INTERNATIONAL);
            }
            clone.querySelector('[data-bind="tel_referente"]').textContent = telRefFormattato;
        }

        if (isPrese) {
            const contatto = mappaContatti ? mappaContatti[servizio.codice_prenotazione] : null;
            if (contatto) {
                const bloccoEsec = clone.querySelector('[data-bind-container="esecutore_block"]');
                if (bloccoEsec) bloccoEsec.classList.remove('hidden');
                clone.querySelector('[data-bind="esecutore_ragione_sociale"]').textContent = contatto.ragione_sociale || '-';
                clone.querySelector('[data-bind="esecutore_referente"]').textContent = contatto.nome_referente || '-';

                const spanTelEsec = clone.querySelector('[data-bind="esecutore_telefono"]');
                if (contatto.telefono) {
                    let telEsecFormattato = contatto.telefono;
                    if (window.intlTelInputUtils) {
                        telEsecFormattato = window.intlTelInputUtils.formatNumber(contatto.telefono, null, window.intlTelInputUtils.numberFormat.INTERNATIONAL);
                    }
                    spanTelEsec.textContent = telEsecFormattato;
                    spanTelEsec.classList.add('link-navigatore');
                    spanTelEsec.onclick = function(e) {
                        e.stopPropagation();
                        apriModaleContattoEcc(contatto.telefono, 'Contatta Partner Esecutore');
                    };
                } else {
                    spanTelEsec.textContent = '-';
                }

                const spanEmailEsec = clone.querySelector('[data-bind="esecutore_email"]');
                if (contatto.email) {
                    spanEmailEsec.textContent = contatto.email;
                    spanEmailEsec.classList.add('link-navigatore');
                    spanEmailEsec.onclick = function(e) {
                        e.stopPropagation();
                        window.location.href = `mailto:${contatto.email}`;
                    };
                } else {
                    spanEmailEsec.textContent = '-';
                }
            }
        }

        clone.querySelector('[data-bind="tipo_servizio_full"]').textContent = tipoStr;
        if (servizio.tipo_servizio === 'DISPOSIZIONE') {
            clone.querySelector('[data-bind-container="durata_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="durata"]').textContent = servizio.ore ? `${servizio.ore} Ore` : '-';
        }
        clone.querySelector('[data-bind="vettura_full"]').textContent = vetturaPulita || '-';
        clone.querySelector('[data-bind="data_ora_dettaglio"]').textContent = `${dataBreve} alle ore ${String(servizio.ora_partenza || '').slice(0, 5)}`;

        const haCoordPartenza = servizio.partenza_lat !== null && servizio.partenza_lat !== undefined && servizio.partenza_lng !== null && servizio.partenza_lng !== undefined;
        const spanPartenza = clone.querySelector('[data-bind="partenza_full"]');
        if (servizio.partenza) {
            spanPartenza.textContent = servizio.partenza;
            if (haCoordPartenza) {
                spanPartenza.classList.add('link-navigatore');
                spanPartenza.onclick = function(e) {
                    e.stopPropagation();
                    apriNavigatore(servizio.partenza);
                };
            }
        } else {
            spanPartenza.textContent = '-';
        }

        if (servizio.arrivo) {
            const haCoordArrivo = servizio.arrivo_lat !== null && servizio.arrivo_lat !== undefined && servizio.arrivo_lng !== null && servizio.arrivo_lng !== undefined;
            clone.querySelector('[data-bind-container="arrivo_full_block"]').classList.remove('hidden');
            const spanArrivo = clone.querySelector('[data-bind="arrivo_full"]');
            spanArrivo.textContent = servizio.arrivo;
            if (haCoordArrivo) {
                spanArrivo.classList.add('link-navigatore');
                spanArrivo.onclick = function(e) {
                    e.stopPropagation();
                    apriNavigatore(servizio.arrivo);
                };
            }
        }

        if (servizio.tipo_servizio === 'DISPOSIZIONE' && servizio.itinerario_previsto) {
            clone.querySelector('[data-bind-container="itinerario_previsto_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="itinerario_previsto"]').textContent = servizio.itinerario_previsto;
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

        const isIncassoBordo = servizio.ecc_modalita_pagamento === 'INCASSO_BORDO';
        clone.querySelector('[data-bind="modalita_pagamento_val"]').textContent = isIncassoBordo ? 'Incasso a bordo' : 'Già pagato (nessun incasso a bordo)';
        clone.querySelector('[data-bind="compenso_esecutore_val"]').textContent = formattaEuroEcc(servizio.prezzo_totale || 0);

        if (isIncassoBordo && servizio.ecc_incasso_bordo !== null && servizio.ecc_incasso_bordo !== undefined) {
            const incassoNum = Number(servizio.ecc_incasso_bordo);
            const compensoNum = Number(servizio.prezzo_totale || 0);
            const diffNum = Math.round((incassoNum - compensoNum) * 100) / 100;

            clone.querySelector('[data-bind-container="incasso_bordo_row"]').classList.remove('hidden');
            clone.querySelector('[data-bind="incasso_bordo_val"]').textContent = formattaEuroEcc(incassoNum);

            clone.querySelector('[data-bind-container="differenza_cedente_row"]').classList.remove('hidden');
            clone.querySelector('[data-bind="differenza_cedente_val"]').textContent = formattaEuroEcc(diffNum);
        }

        if (servizio.ecc_termini_pagamento) {
            clone.querySelector('[data-bind-container="termini_pagamento_row"]').classList.remove('hidden');
            clone.querySelector('[data-bind="termini_pagamento_val"]').textContent = servizio.ecc_termini_pagamento;
        }

        if (isPrese) {
            const feeImporto = (servizio.ecc_fee_importo !== null && servizio.ecc_fee_importo !== undefined) ? Number(servizio.ecc_fee_importo) : 6.50;
            clone.querySelector('[data-bind-container="fee_row"]').classList.remove('hidden');
            clone.querySelector('[data-bind="fee_val"]').textContent = formattaEuroEcc(feeImporto);
        }

        clone.querySelector('[data-bind="codice_prenotazione_dettaglio"]').textContent = servizio.codice_prenotazione || '-';

        if (tipoLista === 'attesa' && servizio.stato === 'IN_ATTESA') {
            const azioniBlock = clone.querySelector('[data-bind-container="azioni_attesa_block"]');
            if (azioniBlock) azioniBlock.classList.remove('hidden');
            clone.querySelector('[data-bind-action="modifica"]').onclick = function(e) {
                e.stopPropagation();
                apriEccedenzaInModifica(servizio);
            };
            clone.querySelector('[data-bind-action="elimina"]').onclick = function(e) {
                e.stopPropagation();
                apriModaleEliminaEccedenza(servizio);
            };
        }

        contenitore.appendChild(clone);
    });

    if (elementoScrollTarget) {
        codiceTargetScrollEcc = null;
        setTimeout(() => {
            elementoScrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
    }
}

function renderizzaEccedenze(listaTotale, mappaContatti) {
    const lista = Array.isArray(listaTotale) ? listaTotale : [];
    const inAttesa = lista.filter(s => s.stato === 'IN_ATTESA');
    const preseAttive = lista.filter(s => ['CONFERMATO', 'ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(s.stato));
    const ordinaPiuRecentiPrima = (a, b) => {
        const cmpData = String(b.data_partenza || '').localeCompare(String(a.data_partenza || ''));
        if (cmpData !== 0) return cmpData;
        return String(b.ora_partenza || '').localeCompare(String(a.ora_partenza || ''));
    };
    const preseCompletate = lista.filter(s => s.stato === 'COMPLETATO').sort(ordinaPiuRecentiPrima);
    const prese = [...preseAttive, ...preseCompletate];
    const scadute = lista.filter(s => s.stato === 'ANNULLATO').sort(ordinaPiuRecentiPrima);

    const tabAttesa = document.getElementById('tab_ecc_attesa');
    const tabPrese = document.getElementById('tab_ecc_prese');
    const tabScadute = document.getElementById('tab_ecc_scadute');
    if (tabAttesa) tabAttesa.textContent = `In attesa (${inAttesa.length})`;
    if (tabPrese) tabPrese.textContent = `Prese (${prese.length})`;
    if (tabScadute) tabScadute.textContent = `Scadute (${scadute.length})`;

    renderizzaCardListaEccedenze(document.getElementById('lista_eccedenze_attesa'), inAttesa, 'attesa', mappaContatti);
    renderizzaCardListaEccedenze(document.getElementById('lista_eccedenze_prese'), prese, 'prese', mappaContatti);
    renderizzaCardListaEccedenze(document.getElementById('lista_eccedenze_scadute'), scadute, 'scadute', mappaContatti);
}

async function caricaEccedenze(silenzioso = false) {
    const contAttesa = document.getElementById('lista_eccedenze_attesa');
    const contPrese = document.getElementById('lista_eccedenze_prese');
    const contScadute = document.getElementById('lista_eccedenze_scadute');
    if (!contAttesa || !contPrese || !contScadute) return;

    const cacheEcc = leggiCachePartner('eccedenze');
    if (!silenzioso) {
        if (cacheEcc && Array.isArray(cacheEcc.servizi)) {
            eccedenzeDb = cacheEcc.servizi;
            mappaContattiEccDb = cacheEcc.contatti || {};
            renderizzaEccedenze(eccedenzeDb, mappaContattiEccDb);
        } else {
            contAttesa.innerHTML = '<div class="msg-lista-info">Caricamento in corso...</div>';
            contPrese.innerHTML = '<div class="msg-lista-info">Caricamento in corso...</div>';
            contScadute.innerHTML = '<div class="msg-lista-info">Caricamento in corso...</div>';
        }
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": CHIAVE_ANON_ECC, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error('Errore sessione');
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error('Utente non autorizzato');
        contestoEccCorrente = contesto;

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?id_partner_cedente=eq.${encodeURIComponent(contesto.idPartnerAzienda)}&origine_corsa=eq.ECCEDENZA&stato=in.(IN_ATTESA,CONFERMATO,ASSEGNATO,IN_STRADA,SUL_POSTO,A_BORDO,COMPLETATO,ANNULLATO)&order=data_partenza.asc,ora_partenza.asc`, {
            headers: { "apikey": CHIAVE_ANON_ECC, "Authorization": "Bearer " + token }
        });

        if (!res.ok) throw new Error('Errore caricamento eccedenze');
        const servizi = await res.json();

        const codiciPrese = servizi
            .filter(s => s.stato !== 'IN_ATTESA' && s.stato !== 'ANNULLATO' && s.codice_prenotazione)
            .map(s => s.codice_prenotazione);

        let mappaContatti = {};
        if (codiciPrese.length > 0) {
            const contattiRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_contatti_eccedenze", {
                method: "POST",
                headers: {
                    "apikey": CHIAVE_ANON_ECC,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ p_codici: codiciPrese })
            });
            if (contattiRes.ok) {
                const rowsContatti = await contattiRes.json();
                (rowsContatti || []).forEach(c => {
                    if (c && c.codice_prenotazione) {
                        mappaContatti[c.codice_prenotazione] = c;
                    }
                });
            }
        }

        eccedenzeDb = servizi;
        mappaContattiEccDb = mappaContatti;

        const nuovoPayloadEcc = {
            servizi,
            contatti: mappaContatti
        };

        if (JSON.stringify(nuovoPayloadEcc) !== JSON.stringify(cacheEcc)) {
            salvaCachePartner('eccedenze', nuovoPayloadEcc);
            renderizzaEccedenze(servizi, mappaContatti);
        }
    } catch (e) {
        if (!cacheEcc) {
            contAttesa.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le eccedenze. Riprova.</div>';
            contPrese.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le eccedenze. Riprova.</div>';
            contScadute.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le eccedenze. Riprova.</div>';
        }
    }
}

function inizializzaEccedenze() {
    const form = document.getElementById('form_eccedenza');
    if (!form) return;

    const paramsUrl = new URLSearchParams(window.location.search);
    const tabParam = paramsUrl.get('tab');
    const codiceParam = paramsUrl.get('codice');
    if (codiceParam) {
        codiceTargetScrollEcc = codiceParam;
    }
    if (tabParam === 'attesa' || tabParam === 'prese' || tabParam === 'scadute') {
        passaATabEccedenze(tabParam);
    }

    const inputData = document.getElementById('ecc_data_partenza');
    if (inputData) {
        inputData.min = getOggiItaliaEcc();
        inputData.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
    }

    const inputOra = document.getElementById('ecc_ora_partenza');
    if (inputOra) {
        inputOra.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
    }

    const inputTelPax = document.getElementById('ecc_tel_passeggero');
    if (inputTelPax && window.intlTelInput) {
        itiEccPax = window.intlTelInput(inputTelPax, {
            initialCountry: 'it',
            preferredCountries: ['it'],
            utilsScript: 'https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js'
        });
    }

    const inputTelRef = document.getElementById('ecc_tel_referente');
    if (inputTelRef && window.intlTelInput) {
        itiEccRef = window.intlTelInput(inputTelRef, {
            initialCountry: 'it',
            preferredCountries: ['it'],
            utilsScript: 'https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js'
        });
    }

    const inputPartenza = document.getElementById('ecc_partenza');
    const inputArrivo = document.getElementById('ecc_arrivo');

    if (typeof google !== 'undefined' && google.maps && google.maps.places && inputPartenza && inputArrivo) {
        const confiniArea = new google.maps.LatLngBounds(
            new google.maps.LatLng(36.0, -2.0),
            new google.maps.LatLng(52.0, 18.0)
        );
        const opzioniGoogle = { bounds: confiniArea, strictBounds: true };

        const acPartenza = new google.maps.places.Autocomplete(inputPartenza, opzioniGoogle);
        const acArrivo = new google.maps.places.Autocomplete(inputArrivo, opzioniGoogle);

        acPartenza.addListener('place_changed', function() {
            const place = acPartenza.getPlace();
            if (place && place.geometry) {
                latLngEccPartenza = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                const datiP = estraiCittaEViaGoogleEcc(place);
                strutturaleEccPartenzaCitta = datiP.citta;
                strutturaleEccPartenzaVia = datiP.via;
            }
        });

        acArrivo.addListener('place_changed', function() {
            const place = acArrivo.getPlace();
            if (place && place.geometry) {
                latLngEccArrivo = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                const datiA = estraiCittaEViaGoogleEcc(place);
                strutturaleEccArrivoCitta = datiA.citta;
                strutturaleEccArrivoVia = datiA.via;
            }
        });

        if (typeof inizializzaSoftPromptGpsPartner === 'function') {
            inizializzaSoftPromptGpsPartner([inputPartenza, inputArrivo]);
        }
    }

    if (inputPartenza) {
        inputPartenza.addEventListener('keydown', e => {
            if (e.key !== 'Tab' && e.key !== 'Enter') {
                latLngEccPartenza = null;
                strutturaleEccPartenzaCitta = null;
                strutturaleEccPartenzaVia = null;
            }
        });
    }

    if (inputArrivo) {
        inputArrivo.addEventListener('keydown', e => {
            if (e.key !== 'Tab' && e.key !== 'Enter') {
                latLngEccArrivo = null;
                strutturaleEccArrivoCitta = null;
                strutturaleEccArrivoVia = null;
            }
        });
    }

    document.getElementById('tab_ecc_nuovo').addEventListener('click', () => passaATabEccedenze('nuovo'));
    document.getElementById('tab_ecc_attesa').addEventListener('click', () => passaATabEccedenze('attesa'));
    document.getElementById('tab_ecc_prese').addEventListener('click', () => passaATabEccedenze('prese'));
    const btnTabScadute = document.getElementById('tab_ecc_scadute');
    if (btnTabScadute) btnTabScadute.addEventListener('click', () => passaATabEccedenze('scadute'));

    document.getElementById('ecc_tipo_servizio').addEventListener('change', aggiornaCampiTipoServizioEcc);
    document.getElementById('ecc_chk_hub').addEventListener('change', aggiornaSezioneHubEcc);
    document.getElementById('ecc_chk_referente').addEventListener('change', aggiornaSezioneReferenteEcc);
    document.getElementById('ecc_modalita_pagamento').addEventListener('change', aggiornaCampiModalitaPagamentoEcc);

    const formattaCampoEuro = function() {
        const val = parseImportoEcc(this.value);
        if (val !== null && !isNaN(val)) {
            this.value = val.toFixed(2).replace('.', ',');
        }
        aggiornaAnteprimaDifferenzaEcc();
    };

    const inputCompenso = document.getElementById('ecc_compenso_esecutore');
    if (inputCompenso) {
        inputCompenso.addEventListener('blur', formattaCampoEuro);
        inputCompenso.addEventListener('input', aggiornaAnteprimaDifferenzaEcc);
    }

    const inputIncasso = document.getElementById('ecc_incasso_bordo');
    if (inputIncasso) {
        inputIncasso.addEventListener('blur', formattaCampoEuro);
        inputIncasso.addEventListener('input', aggiornaAnteprimaDifferenzaEcc);
    }

    form.addEventListener('submit', preparaESalvaEccedenza);
    form.addEventListener('input', () => nascondiMessaggioBottone('msg_stato_ecc'));
    form.addEventListener('change', () => nascondiMessaggioBottone('msg_stato_ecc'));

    document.getElementById('btn_annulla_modifica_ecc').addEventListener('click', () => {
        resetFormEccedenza(false);
        passaATabEccedenze('attesa');
    });

    const overlayElimina = document.getElementById('modale_conferma_elimina_ecc');
    if (overlayElimina) {
        overlayElimina.addEventListener('click', e => {
            if (e.target === overlayElimina) {
                overlayElimina.classList.add('hidden');
                codiceInEliminazioneEcc = null;
            }
        });
    }
    document.getElementById('btn_elimina_ecc_no').addEventListener('click', () => {
        if (overlayElimina) overlayElimina.classList.add('hidden');
        codiceInEliminazioneEcc = null;
    });
    document.getElementById('btn_elimina_ecc_si').addEventListener('click', confermaEliminaEccedenza);

    aggiornaCampiTipoServizioEcc();
    aggiornaSezioneHubEcc();
    aggiornaSezioneReferenteEcc();
    aggiornaCampiModalitaPagamentoEcc();

    caricaEccedenze(false);
}