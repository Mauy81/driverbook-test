const CHIAVE_ANON_SE = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

let contestoSeCorrente = null;
let itiSePax = null;
let itiSeRef = null;

let latLngSePartenza = null;
let latLngSeArrivo = null;
let strutturaleSePartenzaCitta = null;
let strutturaleSePartenzaVia = null;
let strutturaleSeArrivoCitta = null;
let strutturaleSeArrivoVia = null;

let conducentiSeDb = [];
let flottaSeDb = [];
let mappaStoricoSeDb = {};
let serviziExtraInseritiDb = [];
let cacheDatiGiornoSe = {};
let reqIdAssegnazioneSe = 0;

let serviziGiornoAssegnazioneSe = [];
let veicoliCompatibiliSe = [];
let conducentiInServizioSe = [];
let mappaVeicoloPerAutistaFissoSe = {};
let statiTurniGiornoSe = {};

let servizioInModificaOrig = null;
let codiceInEliminazioneSe = null;
let accessoProSeAttivo = false;
let listaSeRenderizzata = false;

function applicaStatoProServiziExtra(statoAbb) {
    const contenutoEl = document.getElementById('contenuto_pro_servizi_extra');
    const bloccoEl = document.getElementById('blocco_pro_servizi_extra');
    if (!contenutoEl || !bloccoEl) return false;

    if (!statoAbb) {
        contenutoEl.classList.add('hidden');
        bloccoEl.classList.add('hidden');
        accessoProSeAttivo = false;
        return false;
    }

    if (statoAbb.pro_attivo === true) {
        accessoProSeAttivo = true;
        bloccoEl.classList.add('hidden');
        bloccoEl.innerHTML = '';
        contenutoEl.classList.remove('hidden');
        return true;
    }

    accessoProSeAttivo = false;
    listaSeRenderizzata = false;
    contenutoEl.classList.add('hidden');
    const listaEl = document.getElementById('lista_servizi_extra');
    if (listaEl) listaEl.innerHTML = '';
    const msgPersonalizzato = statoAbb.is_titolare === true
        ? 'Il tuo periodo gratuito o abbonamento Pro è scaduto. Attiva o rinnova il Piano Pro per gestire i Servizi Extra.'
        : 'Il Piano Pro aziendale è scaduto. Contatta il titolare per riattivare la gestione dei Servizi Extra.';
    bloccoEl.innerHTML = costruisciHtmlBloccoPro(statoAbb, 'Servizi Extra — Piano Pro', msgPersonalizzato);
    bloccoEl.classList.remove('hidden');
    return false;
}

function getOggiItaliaSe() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
}

function svuotaCacheOperativaDaServiziExtra() {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        const prefissi = [
            `prt_cache_${userId}_cal_`,
            `prt_cache_${userId}_plan_`,
            `prt_cache_${userId}_ms_`
        ];
        Object.keys(localStorage).forEach(k => {
            if (prefissi.some(p => k.startsWith(p)) || k === `prt_cache_${userId}_servizi_extra`) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
    cacheDatiGiornoSe = {};
}

function estraiCittaEViaGoogleSe(place) {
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

function calcolaDurataStimataTransferSe(origine, destinazione, dataPartenza, oraPartenza) {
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

function passaATabServiziExtra(tab) {
    const btnNuovo = document.getElementById('tab_se_nuovo');
    const btnInseriti = document.getElementById('tab_se_inseriti');
    const vistaNuovo = document.getElementById('vista_se_nuovo');
    const vistaInseriti = document.getElementById('vista_se_inseriti');

    const isNuovo = tab === 'nuovo';
    if (btnNuovo) btnNuovo.classList.toggle('attivo', isNuovo);
    if (btnInseriti) btnInseriti.classList.toggle('attivo', !isNuovo);
    if (vistaNuovo) vistaNuovo.classList.toggle('hidden', !isNuovo);
    if (vistaInseriti) vistaInseriti.classList.toggle('hidden', isNuovo);
}

function aggiornaCampiTipoServizioSe() {
    const tipo = document.getElementById('se_tipo_servizio').value;
    const campoOre = document.getElementById('campo_se_ore');
    const selectOre = document.getElementById('se_ore');
    const campoArrivo = document.getElementById('campo_se_arrivo');
    const labelArrivo = document.getElementById('label_se_arrivo');
    const inputArrivo = document.getElementById('se_arrivo');
    const bloccoItinerario = document.getElementById('blocco_se_itinerario');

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

function aggiornaSezioneHubSe() {
    const chk = document.getElementById('se_chk_hub');
    const sez = document.getElementById('sezione_se_hub');
    if (chk && sez) {
        sez.classList.toggle('hidden', !chk.checked);
    }
}

function aggiornaSezioneReferenteSe() {
    const chk = document.getElementById('se_chk_referente');
    const sez = document.getElementById('sezione_se_referente');
    if (chk && sez) {
        sez.classList.toggle('hidden', !chk.checked);
    }
}

function formattaTelefonoDaItiSe(itiObj, inputId) {
    const inputEl = document.getElementById(inputId);
    if (!inputEl) return null;
    const raw = inputEl.value.trim();
    if (!raw) return null;
    const prefisso = itiObj && itiObj.getSelectedCountryData && itiObj.getSelectedCountryData().dialCode
        ? `+${itiObj.getSelectedCountryData().dialCode}`
        : '+39';
    return (raw.startsWith('+') ? raw : (prefisso + raw)).replace(/\s+/g, '');
}

function resetFormServizioExtra(tornaANuovo = false) {
    const form = document.getElementById('form_servizio_extra');
    if (form) form.reset();

    document.getElementById('se_codice_modifica').value = '';
    document.getElementById('se_ore').value = '3';
    document.getElementById('se_passeggeri').value = '1';
    document.getElementById('se_bagagli_grandi').value = '0';
    document.getElementById('se_bagagli_mano').value = '0';

    const inputData = document.getElementById('se_data_partenza');
    if (inputData) inputData.min = getOggiItaliaSe();

    if (itiSePax) itiSePax.setNumber('');
    if (itiSeRef) itiSeRef.setNumber('');
    const telPaxEl = document.getElementById('se_tel_passeggero');
    const telRefEl = document.getElementById('se_tel_referente');
    if (telPaxEl) telPaxEl.value = '';
    if (telRefEl) telRefEl.value = '';

    latLngSePartenza = null;
    latLngSeArrivo = null;
    strutturaleSePartenzaCitta = null;
    strutturaleSePartenzaVia = null;
    strutturaleSeArrivoCitta = null;
    strutturaleSeArrivoVia = null;
    servizioInModificaOrig = null;

    document.getElementById('btn_salva_se').classList.remove('hidden');
    document.getElementById('gruppo_bottoni_modifica_se').classList.add('hidden');
    nascondiMessaggioBottone('msg_se_assegnazione');
    nascondiMessaggioBottone('msg_stato_se');

    aggiornaCampiTipoServizioSe();
    aggiornaSezioneHubSe();
    aggiornaSezioneReferenteSe();
    aggiornaTendineAssegnazioneSe('', '');

    if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    if (tornaANuovo) passaATabServiziExtra('nuovo');
}

async function caricaDatiGiornoPerAssegnazioneSe(dataIso) {
    if (!dataIso || !contestoSeCorrente) {
        return { serviziGiorno: [], statiTurni: {}, targheUscenti: new Set() };
    }

    if (cacheDatiGiornoSe[dataIso]) {
        return cacheDatiGiornoSe[dataIso];
    }

    await rinnovaSessioneSilenziosa(false);
    const token = localStorage.getItem('driverbutler_auth_token');
    if (!token) return { serviziGiorno: [], statiTurni: {}, targheUscenti: new Set() };

    const [serviziRes, statiTurni, pianiUsciteRes] = await Promise.all([
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_partner_assegnato=eq.${encodeURIComponent(contestoSeCorrente.codicePartnerAzienda)}&data_partenza=eq.${encodeURIComponent(dataIso)}&order=ora_partenza.asc`, {
            headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
        }),
        recuperaMappaStatiTurniGiorno(token, contestoSeCorrente.idPartnerAzienda, dataIso),
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${contestoSeCorrente.idPartnerAzienda}&tipo=eq.REALE&data_decorrenza=lte.${encodeURIComponent(dataIso)}&select=data_decorrenza,targhe_veicoli_uscenti`, {
            headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
        })
    ]);

    const serviziGiorno = serviziRes.ok ? await serviziRes.json() : [];
    const pianiUscite = pianiUsciteRes.ok ? await pianiUsciteRes.json() : [];

    const targheUscenti = new Set();
    (pianiUscite || []).forEach(p => {
        if (Array.isArray(p.targhe_veicoli_uscenti)) {
            p.targhe_veicoli_uscenti.forEach(t => {
                if (t) targheUscenti.add(t);
            });
        }
    });

    const dati = { serviziGiorno, statiTurni, targheUscenti };
    cacheDatiGiornoSe[dataIso] = dati;
    return dati;
}

function costruisciServizioSimulatoSe() {
    const codiceMod = document.getElementById('se_codice_modifica').value.trim();
    const tipo = document.getElementById('se_tipo_servizio').value || 'TRANSFER';
    const ora = document.getElementById('se_ora_partenza').value || '';
    const oreDisp = parseInt(document.getElementById('se_ore').value, 10) || 3;
    const durata = tipo === 'DISPOSIZIONE'
        ? oreDisp * 60
        : (servizioInModificaOrig && servizioInModificaOrig.durata_stimata_minuti ? Number(servizioInModificaOrig.durata_stimata_minuti) : 60);

    return {
        codice_prenotazione: codiceMod || '__NUOVO_SE__',
        tipo_servizio: tipo,
        ore: tipo === 'DISPOSIZIONE' ? oreDisp : null,
        ora_partenza: ora || '00:00',
        durata_stimata_minuti: durata,
        ora_fine_stimata: ora ? minutiInOraOperativi(oraInMinutiOperativi(ora) + durata) : null,
        vettura_selezionata: document.getElementById('se_vettura_selezionata').value || '',
        passeggeri: parseInt(document.getElementById('se_passeggeri').value, 10) || 1
    };
}

async function aggiornaTendineAssegnazioneSe(targaDesiderata = null, autistaDesiderato = null) {
    const selectVeicolo = document.getElementById('se_veicolo_assegnato');
    const selectAutista = document.getElementById('se_autista_assegnato');
    if (!selectVeicolo || !selectAutista) return;

    const valTargaCorrente = targaDesiderata !== null ? targaDesiderata : selectVeicolo.value;
    const valAutistaCorrente = autistaDesiderato !== null ? autistaDesiderato : selectAutista.value;

    const dataVal = document.getElementById('se_data_partenza').value;
    const vetturaVal = document.getElementById('se_vettura_selezionata').value;
    const paxVal = parseInt(document.getElementById('se_passeggeri').value, 10) || 1;
    const oraVal = document.getElementById('se_ora_partenza').value;

    if (!dataVal || !vetturaVal || !contestoSeCorrente) {
        selectVeicolo.innerHTML = '<option value="">Da assegnare (seleziona data e vettura)</option>';
        selectAutista.innerHTML = '<option value="">Da assegnare (seleziona data e vettura)</option>';
        selectVeicolo.value = '';
        selectAutista.value = '';
        selectVeicolo.disabled = true;
        selectAutista.disabled = true;
        veicoliCompatibiliSe = [];
        conducentiInServizioSe = [];
        mappaVeicoloPerAutistaFissoSe = {};
        serviziGiornoAssegnazioneSe = [];
        nascondiMessaggioBottone('msg_se_assegnazione');
        return;
    }

    const myReqId = ++reqIdAssegnazioneSe;
    selectVeicolo.disabled = true;
    selectAutista.disabled = true;

    const { serviziGiorno, statiTurni, targheUscenti } = await caricaDatiGiornoPerAssegnazioneSe(dataVal);
    if (myReqId !== reqIdAssegnazioneSe) return;

    statiTurniGiornoSe = statiTurni || {};
    serviziGiornoAssegnazioneSe = (serviziGiorno || []).filter(s => !['COMPLETATO', 'NO_SHOW', 'ANNULLATO'].includes(s.stato));

    const veicoliGiorno = (flottaSeDb || []).map(v =>
        targheUscenti.has(v.targa)
            ? { ...v, disponibile: false, codice_conducente_fisso: null, id_conducente_fisso: null }
            : v
    );

    const oggiItalia = getOggiItaliaSe();
    const targheImpegnateDaSospesiOggi = new Set();
    if (dataVal === oggiItalia) {
        const codiciAttiviSet = new Set((conducentiSeDb || []).map(c => c.codice));
        serviziGiornoAssegnazioneSe.forEach(s => {
            if (s.targa_assegnata && s.codice_autista_assegnato && !codiciAttiviSet.has(s.codice_autista_assegnato)) {
                targheImpegnateDaSospesiOggi.add(s.targa_assegnata);
            }
        });
    }

    const isAutistaAssente = (codice) => {
        if (!codice) return false;
        const st = statiTurniGiornoSe[codice] || 'S';
        return !!ETICHETTE_ASSENZA_TURNI_OPERATIVI[st];
    };

    conducentiInServizioSe = (conducentiSeDb || []).filter(c => !isAutistaAssente(c.codice));

    const getConducenteFissoAttivo = (v) => {
        if (!v || !v.codice_conducente_fisso) return null;
        if (isAutistaAssente(v.codice_conducente_fisso)) return null;
        return conducentiInServizioSe.find(c => c.codice === v.codice_conducente_fisso) || null;
    };

    mappaVeicoloPerAutistaFissoSe = {};
    veicoliGiorno.forEach(v => {
        const condFisso = getConducenteFissoAttivo(v);
        if (condFisso) {
            mappaVeicoloPerAutistaFissoSe[condFisso.codice] = v;
        }
    });

    const servizioSim = costruisciServizioSimulatoSe();
    const targaGiaAssegnataMod = servizioInModificaOrig ? servizioInModificaOrig.targa_assegnata : null;

    veicoliCompatibiliSe = veicoliGiorno.filter(v => {
        if (!isVeicoloCompatibileServizio(v, { vettura_selezionata: vetturaVal, passeggeri: paxVal })) return false;
        if (targheImpegnateDaSospesiOggi.has(v.targa) && targaGiaAssegnataMod !== v.targa) return false;
        return true;
    });

    const conducentiCompatibili = conducentiInServizioSe.filter(c => {
        const vFisso = mappaVeicoloPerAutistaFissoSe[c.codice];
        if (!vFisso) return true;
        if (!isVeicoloCompatibileServizio(vFisso, { vettura_selezionata: vetturaVal, passeggeri: paxVal })) return false;
        if (targheImpegnateDaSospesiOggi.has(vFisso.targa) && targaGiaAssegnataMod !== vFisso.targa) return false;
        return true;
    });

    let targaFinale = valTargaCorrente && veicoliCompatibiliSe.some(v => v.targa === valTargaCorrente) ? valTargaCorrente : '';
    let autistaFinale = valAutistaCorrente && conducentiCompatibili.some(c => c.codice === valAutistaCorrente) ? valAutistaCorrente : '';

    if (targaFinale) {
        const vObj = veicoliCompatibiliSe.find(v => v.targa === targaFinale);
        const condFisso = getConducenteFissoAttivo(vObj);
        if (condFisso) {
            autistaFinale = condFisso.codice;
        } else if (autistaFinale && mappaVeicoloPerAutistaFissoSe[autistaFinale]) {
            autistaFinale = '';
        }
    } else if (autistaFinale && mappaVeicoloPerAutistaFissoSe[autistaFinale]) {
        targaFinale = mappaVeicoloPerAutistaFissoSe[autistaFinale].targa;
    }

    const avevaSelezioneAzzerata = (valTargaCorrente && !targaFinale) || (valAutistaCorrente && !autistaFinale);

    selectVeicolo.innerHTML = '';
    const optDefV = document.createElement('option');
    optDefV.value = '';
    optDefV.textContent = 'Da assegnare';
    selectVeicolo.appendChild(optDefV);

    veicoliCompatibiliSe.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.targa;
        const condFisso = getConducenteFissoAttivo(v);
        const infoFisso = condFisso ? ` (Fisso: ${condFisso.label})` : '';
        let tagOccupato = '';
        if (oraVal) {
            const checkConf = verificaConflittoServizioOperativo(servizioSim, serviziGiornoAssegnazioneSe, condFisso ? condFisso.codice : null, v.targa);
            if (checkConf.conflitto) {
                tagOccupato = ` • Occupato ${checkConf.servizio.ora_partenza}-${getOraFineServizio(checkConf.servizio)}`;
            }
        }
        opt.textContent = `${v.modello} - ${v.targa}${infoFisso}${tagOccupato}`;
        selectVeicolo.appendChild(opt);
    });

    selectAutista.innerHTML = '';
    const optDefA = document.createElement('option');
    optDefA.value = '';
    optDefA.textContent = 'Da assegnare';
    selectAutista.appendChild(optDefA);

    conducentiCompatibili.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.codice;
        const vFisso = mappaVeicoloPerAutistaFissoSe[c.codice];
        const infoFisso = vFisso ? ` (Fisso: ${vFisso.modello} - ${vFisso.targa})` : '';
        let tagOccupato = '';
        if (oraVal) {
            const checkConf = verificaConflittoServizioOperativo(servizioSim, serviziGiornoAssegnazioneSe, c.codice, vFisso ? vFisso.targa : null);
            if (checkConf.conflitto) {
                tagOccupato = ` • Occupato ${checkConf.servizio.ora_partenza}-${getOraFineServizio(checkConf.servizio)}`;
            }
        }
        opt.textContent = `${c.label}${infoFisso}${tagOccupato}`;
        selectAutista.appendChild(opt);
    });

    selectVeicolo.value = targaFinale;
    selectAutista.value = autistaFinale;
    selectVeicolo.disabled = false;
    selectAutista.disabled = false;

    if (avevaSelezioneAzzerata && targaDesiderata === null && autistaDesiderato === null) {
        mostraMessaggioBottone('msg_se_assegnazione', 'Assegnazione azzerata perché autista o veicolo non sono disponibili per i nuovi parametri.', 'neutro');
    } else if ((targaFinale && !autistaFinale) || (!targaFinale && autistaFinale)) {
        mostraMessaggioBottone(
            'msg_se_assegnazione',
            targaFinale
                ? "Seleziona ora anche l'autista per completare l'assegnazione."
                : "Seleziona ora anche il veicolo per completare l'assegnazione.",
            'neutro'
        );
    } else {
        nascondiMessaggioBottone('msg_se_assegnazione');
    }
}

function gestisciCambioVeicoloSe() {
    const selectVeicolo = document.getElementById('se_veicolo_assegnato');
    const selectAutista = document.getElementById('se_autista_assegnato');
    if (!selectVeicolo || !selectAutista) return;

    if (!selectVeicolo.value) {
        selectAutista.value = '';
        nascondiMessaggioBottone('msg_se_assegnazione');
        return;
    }

    const veicoloScelto = veicoliCompatibiliSe.find(v => v.targa === selectVeicolo.value);
    if (!veicoloScelto) return;

    const condFisso = (veicoloScelto.codice_conducente_fisso && !ETICHETTE_ASSENZA_TURNI_OPERATIVI[statiTurniGiornoSe[veicoloScelto.codice_conducente_fisso] || 'S'])
        ? conducentiInServizioSe.find(c => c.codice === veicoloScelto.codice_conducente_fisso)
        : null;

    if (condFisso) {
        selectAutista.value = condFisso.codice;
        nascondiMessaggioBottone('msg_se_assegnazione');
    } else {
        const autistaAttuale = conducentiInServizioSe.find(c => c.codice === selectAutista.value && !mappaVeicoloPerAutistaFissoSe[c.codice]);
        if (!autistaAttuale) {
            selectAutista.value = '';
            mostraMessaggioBottone('msg_se_assegnazione', "Seleziona ora anche l'autista per completare l'assegnazione.", 'neutro');
        } else {
            nascondiMessaggioBottone('msg_se_assegnazione');
        }
    }
}

function gestisciCambioAutistaSe() {
    const selectVeicolo = document.getElementById('se_veicolo_assegnato');
    const selectAutista = document.getElementById('se_autista_assegnato');
    if (!selectVeicolo || !selectAutista) return;

    if (!selectAutista.value) {
        selectVeicolo.value = '';
        nascondiMessaggioBottone('msg_se_assegnazione');
        return;
    }

    const condScelto = conducentiInServizioSe.find(c => c.codice === selectAutista.value);
    if (!condScelto) return;

    const vFisso = mappaVeicoloPerAutistaFissoSe[condScelto.codice];
    if (vFisso) {
        selectVeicolo.value = vFisso.targa;
        nascondiMessaggioBottone('msg_se_assegnazione');
    } else {
        const veicoloAttuale = veicoliCompatibiliSe.find(v => {
            if (v.targa !== selectVeicolo.value) return false;
            const hasFissoAttivo = v.codice_conducente_fisso &&
                !ETICHETTE_ASSENZA_TURNI_OPERATIVI[statiTurniGiornoSe[v.codice_conducente_fisso] || 'S'] &&
                conducentiInServizioSe.some(c => c.codice === v.codice_conducente_fisso);
            return !hasFissoAttivo;
        });
        if (!veicoloAttuale) {
            selectVeicolo.value = '';
            mostraMessaggioBottone('msg_se_assegnazione', "Seleziona ora anche il veicolo per completare l'assegnazione.", 'neutro');
        } else {
            nascondiMessaggioBottone('msg_se_assegnazione');
        }
    }
}

async function preparaESalvaServizioExtra(event) {
    event.preventDefault();
    nascondiMessaggioBottone('msg_stato_se');
    nascondiMessaggioBottone('msg_se_assegnazione');

    const statoAbbCheck = await recuperaStatoAbbonamentoPartner(false);
    if (!applicaStatoProServiziExtra(statoAbbCheck)) return;

    if (!contestoSeCorrente) {
        mostraMessaggioBottone('msg_stato_se', 'Sessione non pronta. Riprova tra un attimo.', 'errore');
        return;
    }

    const committente = document.getElementById('se_committente').value.trim();
    const tipoServizio = document.getElementById('se_tipo_servizio').value;
    const dataPartenza = document.getElementById('se_data_partenza').value;
    const oraPartenza = document.getElementById('se_ora_partenza').value;
    const partenza = document.getElementById('se_partenza').value.trim();
    const arrivo = document.getElementById('se_arrivo').value.trim();
    const nomePax = document.getElementById('se_nome_passeggero').value.trim();
    const cognomePax = document.getElementById('se_cognome_passeggero').value.trim();
    const vettura = document.getElementById('se_vettura_selezionata').value;

    if (!committente || !tipoServizio || !dataPartenza || !oraPartenza || !partenza || !nomePax || !vettura) {
        mostraMessaggioBottone('msg_stato_se', 'Compila tutti i campi obbligatori (*).', 'errore');
        return;
    }

    if (!latLngSePartenza) {
        mostraMessaggioBottone('msg_stato_se', 'Seleziona il luogo di partenza dai suggerimenti di Google.', 'errore');
        return;
    }

    if (tipoServizio === 'TRANSFER' && (!arrivo || !latLngSeArrivo)) {
        mostraMessaggioBottone('msg_stato_se', 'Per i Transfer seleziona anche il luogo di destinazione dai suggerimenti di Google.', 'errore');
        return;
    }

    const arrivoFinale = tipoServizio === 'TRANSFER' ? arrivo : null;

    const targaScelta = document.getElementById('se_veicolo_assegnato').value;
    const autistaScelto = document.getElementById('se_autista_assegnato').value;

    if ((targaScelta && !autistaScelto) || (!targaScelta && autistaScelto)) {
        mostraMessaggioBottone('msg_se_assegnazione', 'Per assegnare il servizio seleziona sia il veicolo che l\'autista, oppure lascia entrambi su "Da assegnare".', 'errore');
        return;
    }

    const prezzoRaw = document.getElementById('se_prezzo_totale').value.trim();
    let prezzoVal = null;
    if (prezzoRaw !== '') {
        const parsed = parseFloat(prezzoRaw.replace(',', '.'));
        if (isNaN(parsed) || parsed < 0) {
            mostraMessaggioBottone('msg_stato_se', 'Inserisci un prezzo valido.', 'errore');
            return;
        }
        prezzoVal = Math.round(parsed * 100) / 100;
    }

    const codiceModifica = document.getElementById('se_codice_modifica').value.trim();
    const btnSalva = codiceModifica ? document.getElementById('btn_salva_modifiche_se') : document.getElementById('btn_salva_se');
    btnSalva.disabled = true;
    mostraMessaggioBottone('msg_stato_se', 'Salvataggio in corso...', 'neutro');

    const oreDisp = tipoServizio === 'DISPOSIZIONE' ? (parseInt(document.getElementById('se_ore').value, 10) || 3) : null;
    let durataStimata = tipoServizio === 'DISPOSIZIONE' ? oreDisp * 60 : 60;

    if (tipoServizio === 'TRANSFER') {
        const indirizziInvariati = servizioInModificaOrig &&
            servizioInModificaOrig.tipo_servizio === 'TRANSFER' &&
            servizioInModificaOrig.partenza === partenza &&
            (servizioInModificaOrig.arrivo || '') === arrivo;

        if (indirizziInvariati && servizioInModificaOrig.durata_stimata_minuti) {
            durataStimata = Number(servizioInModificaOrig.durata_stimata_minuti);
        } else if (latLngSePartenza && latLngSeArrivo) {
            const durataCalc = await calcolaDurataStimataTransferSe(latLngSePartenza, latLngSeArrivo, dataPartenza, oraPartenza);
            if (durataCalc) durataStimata = durataCalc;
        }
    }

    const oraFineStimata = minutiInOraOperativi(oraInMinutiOperativi(oraPartenza) + durataStimata);

    const chkHub = document.getElementById('se_chk_hub').checked;
    const infoTrasporto = chkHub ? (document.getElementById('se_info_trasporto').value.trim() || null) : null;

    const chkRef = document.getElementById('se_chk_referente').checked;
    const nomeRef = chkRef ? (document.getElementById('se_nome_referente').value.trim() || null) : null;
    const telRef = chkRef ? formattaTelefonoDaItiSe(itiSeRef, 'se_tel_referente') : null;
    const telPax = formattaTelefonoDaItiSe(itiSePax, 'se_tel_passeggero');

    const veicoloObj = targaScelta ? veicoliCompatibiliSe.find(v => v.targa === targaScelta) : null;
    const condObj = autistaScelto ? conducentiInServizioSe.find(c => c.codice === autistaScelto) : null;

    const statoServizio = (veicoloObj && condObj) ? 'ASSEGNATO' : 'CONFERMATO';

    const payload = {
        origine_corsa: 'PROPRIO',
        committente: committente,
        id_partner: contestoSeCorrente.idPartnerAzienda,
        codice_partner_assegnato: contestoSeCorrente.codicePartnerAzienda,
        stato: statoServizio,
        tipo_servizio: tipoServizio,
        ore: oreDisp,
        data_partenza: dataPartenza,
        ora_partenza: oraPartenza,
        durata_stimata_minuti: durataStimata,
        ora_fine_stimata: oraFineStimata,
        partenza: partenza,
        partenza_lat: latLngSePartenza ? latLngSePartenza.lat : null,
        partenza_lng: latLngSePartenza ? latLngSePartenza.lng : null,
        partenza_citta: strutturaleSePartenzaCitta,
        partenza_via: strutturaleSePartenzaVia,
        arrivo: arrivoFinale,
        arrivo_lat: arrivoFinale && latLngSeArrivo ? latLngSeArrivo.lat : null,
        arrivo_lng: arrivoFinale && latLngSeArrivo ? latLngSeArrivo.lng : null,
        arrivo_citta: arrivoFinale ? strutturaleSeArrivoCitta : null,
        arrivo_via: arrivoFinale ? strutturaleSeArrivoVia : null,
        itinerario_previsto: tipoServizio === 'DISPOSIZIONE' ? (document.getElementById('se_itinerario_previsto').value.trim() || null) : null,
        chk_hub: chkHub,
        info_trasporto: infoTrasporto,
        nome_passeggero: nomePax,
        cognome_passeggero: cognomePax || null,
        tel_passeggero: telPax,
        chk_referente: chkRef,
        nome_referente: nomeRef,
        tel_referente: telRef,
        passeggeri: parseInt(document.getElementById('se_passeggeri').value, 10) || 1,
        bagagli_grandi: parseInt(document.getElementById('se_bagagli_grandi').value, 10) || 0,
        bagagli_mano: parseInt(document.getElementById('se_bagagli_mano').value, 10) || 0,
        vettura_selezionata: vettura,
        prezzo_totale: prezzoVal,
        note_servizio: document.getElementById('se_note_servizio').value.trim() || null,
        targa_assegnata: veicoloObj ? veicoloObj.targa : null,
        modello_veicolo_assegnato: veicoloObj ? veicoloObj.modello : null,
        codice_autista_assegnato: condObj ? condObj.codice : null,
        id_dipendente: condObj ? (condObj.id_dipendente || null) : null
    };

    if (veicoloObj && condObj) {
        const servizioTest = {
            ...payload,
            codice_prenotazione: codiceModifica || '__NUOVO_SE__'
        };
        const esitoConf = verificaConflittoServizioOperativo(servizioTest, serviziGiornoAssegnazioneSe, condObj.codice, veicoloObj.targa);
        if (esitoConf.conflitto) {
            btnSalva.disabled = false;
            nascondiMessaggioBottone('msg_stato_se');

            const fineConf = getOraFineServizio(esitoConf.servizio);
            const fineConMargine = minutiInOraOperativi(getMinutiFineContinuo(esitoConf.servizio.ora_partenza, fineConf) + MINUTI_CUSCINETTO_OPERATIVO);
            const nomeAutistaConf = mappaStoricoSeDb[esitoConf.servizio.codice_autista_assegnato] || esitoConf.servizio.codice_autista_assegnato;
            const targaConf = esitoConf.servizio.targa_assegnata;

            let testoAvviso = '';
            if (esitoConf.servizio.codice_autista_assegnato === condObj.codice) {
                const cambioMezzoTag = targaConf !== veicoloObj.targa ? ' (cambio mezzo)' : '';
                testoAvviso = `${condObj.label} (${veicoloObj.targa}) ha già un servizio alle ${esitoConf.servizio.ora_partenza} con ${targaConf}${cambioMezzoTag}, fine stimata alle ${fineConf} (cuscinetto fino alle ${fineConMargine}). Vuoi salvare comunque?`;
            } else {
                testoAvviso = `Il veicolo ${veicoloObj.targa} è già impegnato da ${nomeAutistaConf} nel servizio delle ${esitoConf.servizio.ora_partenza}, fine stimata alle ${fineConf} (cuscinetto fino alle ${fineConMargine}). Vuoi salvare comunque?`;
            }

            apriModaleConflittoOperativo(
                testoAvviso,
                () => eseguiSalvataggioServizioExtraDb(payload, codiceModifica),
                () => {}
            );
            return;
        }
    }

    await eseguiSalvataggioServizioExtraDb(payload, codiceModifica);
}

async function eseguiSalvataggioServizioExtraDb(payload, codiceModifica) {
    const btnSalva = codiceModifica ? document.getElementById('btn_salva_modifiche_se') : document.getElementById('btn_salva_se');
    btnSalva.disabled = true;
    mostraMessaggioBottone('msg_stato_se', 'Salvataggio in corso...', 'neutro');

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) throw new Error('Sessione scaduta');

        const isModifica = !!codiceModifica;
        const url = isModifica
            ? `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codiceModifica)}&id_partner=eq.${contestoSeCorrente.idPartnerAzienda}&origine_corsa=eq.PROPRIO`
            : `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni`;

        const res = await fetch(url, {
            method: isModifica ? 'PATCH' : 'POST',
            headers: {
                'apikey': CHIAVE_ANON_SE,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error('Errore salvataggio servizio');

        svuotaCacheOperativaDaServiziExtra();
        resetFormServizioExtra(false);
        await caricaServiziExtra(true);
        passaATabServiziExtra('inseriti');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
        mostraMessaggioBottone('msg_stato_se', 'Errore durante il salvataggio. Riprova.', 'errore');
    } finally {
        btnSalva.disabled = false;
    }
}

async function apriServizioExtraInModifica(servizio) {
    if (!servizio) return;

    servizioInModificaOrig = servizio;
    document.getElementById('se_codice_modifica').value = servizio.codice_prenotazione || '';
    document.getElementById('se_committente').value = servizio.committente || '';
    document.getElementById('se_tipo_servizio').value = servizio.tipo_servizio || 'TRANSFER';
    document.getElementById('se_ore').value = String(servizio.ore || 3);
    aggiornaCampiTipoServizioSe();

    const inputData = document.getElementById('se_data_partenza');
    if (inputData) {
        inputData.min = getOggiItaliaSe();
        inputData.value = servizio.data_partenza || '';
    }
    document.getElementById('se_ora_partenza').value = servizio.ora_partenza ? String(servizio.ora_partenza).slice(0, 5) : '';

    document.getElementById('se_partenza').value = servizio.partenza || '';
    latLngSePartenza = (servizio.partenza_lat !== null && servizio.partenza_lat !== undefined && servizio.partenza_lng !== null && servizio.partenza_lng !== undefined)
        ? { lat: Number(servizio.partenza_lat), lng: Number(servizio.partenza_lng) }
        : null;
    strutturaleSePartenzaCitta = servizio.partenza_citta || null;
    strutturaleSePartenzaVia = servizio.partenza_via || null;

    document.getElementById('se_arrivo').value = servizio.arrivo || '';
    latLngSeArrivo = (servizio.arrivo_lat !== null && servizio.arrivo_lat !== undefined && servizio.arrivo_lng !== null && servizio.arrivo_lng !== undefined)
        ? { lat: Number(servizio.arrivo_lat), lng: Number(servizio.arrivo_lng) }
        : null;
    strutturaleSeArrivoCitta = servizio.arrivo_citta || null;
    strutturaleSeArrivoVia = servizio.arrivo_via || null;

    document.getElementById('se_itinerario_previsto').value = servizio.itinerario_previsto || '';

    document.getElementById('se_chk_hub').checked = !!servizio.chk_hub;
    document.getElementById('se_info_trasporto').value = servizio.info_trasporto || '';
    aggiornaSezioneHubSe();

    document.getElementById('se_nome_passeggero').value = servizio.nome_passeggero || '';
    document.getElementById('se_cognome_passeggero').value = servizio.cognome_passeggero || '';
    if (itiSePax) {
        if (servizio.tel_passeggero) itiSePax.setNumber(servizio.tel_passeggero);
        else document.getElementById('se_tel_passeggero').value = '';
    } else {
        document.getElementById('se_tel_passeggero').value = servizio.tel_passeggero || '';
    }

    document.getElementById('se_chk_referente').checked = !!servizio.chk_referente;
    document.getElementById('se_nome_referente').value = servizio.nome_referente || '';
    if (itiSeRef) {
        if (servizio.tel_referente) itiSeRef.setNumber(servizio.tel_referente);
        else document.getElementById('se_tel_referente').value = '';
    } else {
        document.getElementById('se_tel_referente').value = servizio.tel_referente || '';
    }
    aggiornaSezioneReferenteSe();

    document.getElementById('se_passeggeri').value = String(servizio.passeggeri || 1);
    document.getElementById('se_bagagli_grandi').value = String(servizio.bagagli_grandi || 0);
    document.getElementById('se_bagagli_mano').value = String(servizio.bagagli_mano || 0);
    document.getElementById('se_vettura_selezionata').value = servizio.vettura_selezionata || '';
    document.getElementById('se_prezzo_totale').value = (servizio.prezzo_totale !== null && servizio.prezzo_totale !== undefined) ? Number(servizio.prezzo_totale).toFixed(2).replace('.', ',') : '';
    document.getElementById('se_note_servizio').value = servizio.note_servizio || '';

    document.getElementById('btn_salva_se').classList.add('hidden');
    document.getElementById('gruppo_bottoni_modifica_se').classList.remove('hidden');
    nascondiMessaggioBottone('msg_stato_se');
    nascondiMessaggioBottone('msg_se_assegnazione');

    passaATabServiziExtra('nuovo');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    await aggiornaTendineAssegnazioneSe(servizio.targa_assegnata || '', servizio.codice_autista_assegnato || '');
    if (typeof moduloSporco !== 'undefined') moduloSporco = false;
}

function apriModaleEliminaServizioExtra(servizio) {
    if (!servizio) return;
    codiceInEliminazioneSe = servizio.codice_prenotazione;
    const overlay = document.getElementById('modale_conferma_elimina_se');
    if (overlay) overlay.classList.remove('hidden');
}

async function confermaEliminaServizioExtra() {
    const overlay = document.getElementById('modale_conferma_elimina_se');
    const codiceTarget = codiceInEliminazioneSe;
    if (overlay) overlay.classList.add('hidden');
    const statoAbbCheck = await recuperaStatoAbbonamentoPartner(false);
    if (!applicaStatoProServiziExtra(statoAbbCheck)) return;
    if (!codiceTarget || !contestoSeCorrente) return;

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codiceTarget)}&id_partner=eq.${contestoSeCorrente.idPartnerAzienda}&origine_corsa=eq.PROPRIO`, {
            method: 'DELETE',
            headers: {
                'apikey': CHIAVE_ANON_SE,
                'Authorization': 'Bearer ' + token
            }
        });

        if (res.ok) {
            if (document.getElementById('se_codice_modifica').value === codiceTarget) {
                resetFormServizioExtra(false);
            }
            svuotaCacheOperativaDaServiziExtra();
            await caricaServiziExtra(true);
        }
    } catch (e) {
        console.error('Errore eliminazione servizio extra:', e);
    } finally {
        codiceInEliminazioneSe = null;
    }
}

function renderizzaListaServiziExtra(servizi) {
    const contenitore = document.getElementById('lista_servizi_extra');
    const tabInseriti = document.getElementById('tab_se_inseriti');
    const lista = Array.isArray(servizi) ? servizi : [];

    if (tabInseriti) {
        tabInseriti.textContent = `Inseriti (${lista.length})`;
    }
    if (!contenitore) return;

    const codiciAperti = [];
    contenitore.querySelectorAll('.card-bacheca-minimal.aperta').forEach(card => {
        const spanCodice = card.querySelector('[data-bind="codice_prenotazione_dettaglio"]');
        if (spanCodice) codiciAperti.push(spanCodice.textContent);
    });

    contenitore.innerHTML = '';

    if (lista.length === 0) {
        contenitore.innerHTML = '<div class="msg-lista-info">Nessun servizio extra in programma da oggi in poi.</div>';
        return;
    }

    const template = document.getElementById('template_servizio_extra_card');
    if (!template) return;

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const apriNavigatore = (indirizzo) => {
        if (isMobile) {
            window.location.href = `geo:0,0?q=${encodeURIComponent(indirizzo)}`;
        } else {
            window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(indirizzo)}`, '_blank');
        }
    };

    lista.forEach(servizio => {
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.card-bacheca-minimal');

        if (codiciAperti.includes(servizio.codice_prenotazione)) {
            card.classList.add('aperta');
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
        const committenteTag = servizio.committente ? ` • ${servizio.committente.toUpperCase()}` : '';
        clone.querySelector('[data-bind="intestazione_unificata"]').textContent = `${dataBreve} ${String(servizio.ora_partenza || '').slice(0, 5)} - ${tipoStr}${committenteTag}`;

        const isAssegnato = !!servizio.codice_autista_assegnato && !!servizio.targa_assegnata && servizio.stato !== 'CONFERMATO';
        clone.querySelector('[data-bind="badge_stato"]').textContent = isAssegnato ? 'ASSEGNATO' : 'DA ASSEGNARE';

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
        clone.querySelector('[data-bind="committente_full"]').textContent = servizio.committente || '-';
        clone.querySelector('[data-bind="nome_passeggero"]').textContent = nomeCompletoPax || '-';
        clone.querySelector('[data-bind="tel_passeggero"]').textContent = servizio.tel_passeggero || '-';

        if (servizio.chk_referente && (servizio.nome_referente || servizio.tel_referente)) {
            clone.querySelector('[data-bind-container="referente_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="nome_referente"]').textContent = servizio.nome_referente || '-';
            clone.querySelector('[data-bind="tel_referente"]').textContent = servizio.tel_referente || '-';
        }

        clone.querySelector('[data-bind="tipo_servizio_full"]').textContent = tipoStr;
        if (servizio.tipo_servizio === 'DISPOSIZIONE') {
            clone.querySelector('[data-bind-container="durata_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="durata"]').textContent = servizio.ore ? `${servizio.ore} Ore` : '-';
        }
        clone.querySelector('[data-bind="vettura_full"]').textContent = servizio.vettura_selezionata || '-';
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

        const testoVeicolo = servizio.targa_assegnata
            ? `${servizio.modello_veicolo_assegnato || servizio.vettura_selezionata || ''} - ${servizio.targa_assegnata}`.trim()
            : 'Da assegnare';
        const testoAutista = servizio.codice_autista_assegnato
            ? (mappaStoricoSeDb[servizio.codice_autista_assegnato] || servizio.codice_autista_assegnato)
            : 'Da assegnare';
        clone.querySelector('[data-bind="veicolo_assegnato_val"]').textContent = testoVeicolo;
        clone.querySelector('[data-bind="autista_assegnato_val"]').textContent = testoAutista;

        clone.querySelector('[data-bind="codice_prenotazione_dettaglio"]').textContent = servizio.codice_prenotazione || '-';

        if (servizio.prezzo_totale !== null && servizio.prezzo_totale !== undefined) {
            const importoFormattato = Number(servizio.prezzo_totale).toFixed(2).replace('.', ',');
            clone.querySelector('[data-bind-container="prezzo_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="prezzo_dettaglio"]').textContent = `${importoFormattato} €`;
        }

        clone.querySelector('[data-bind-action="modifica"]').onclick = function(e) {
            e.stopPropagation();
            apriServizioExtraInModifica(servizio);
        };

        clone.querySelector('[data-bind-action="elimina"]').onclick = function(e) {
            e.stopPropagation();
            apriModaleEliminaServizioExtra(servizio);
        };

        contenitore.appendChild(clone);
    });
}

async function caricaServiziExtra(silenzioso = false) {
    const contenitore = document.getElementById('lista_servizi_extra');
    if (!contenitore) return;

    const cacheAbb = leggiCachePartner('abbonamento');
    const cacheSe = leggiCachePartner('servizi_extra');
    if (!silenzioso && cacheAbb) {
        const okCache = applicaStatoProServiziExtra(cacheAbb);
        if (okCache) {
            if (cacheSe && Array.isArray(cacheSe.servizi)) {
                conducentiSeDb = cacheSe.conducenti || [];
                flottaSeDb = cacheSe.flotta || [];
                mappaStoricoSeDb = cacheSe.storico || {};
                serviziExtraInseritiDb = cacheSe.servizi;
                renderizzaListaServiziExtra(serviziExtraInseritiDb);
                listaSeRenderizzata = true;
            } else {
                contenitore.innerHTML = '<div class="msg-lista-info">Caricamento in corso...</div>';
            }
        }
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const statoAbb = await recuperaStatoAbbonamentoPartner(true);
        if (!applicaStatoProServiziExtra(statoAbb)) return;

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error('Errore sessione');
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error('Utente non autorizzato');
        contestoSeCorrente = contesto;

        const oggiItalia = getOggiItaliaSe();

        const [serviziRes, conducentiDisponibili, flottaRes, tuttiDipRes, prtStoricoRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_partner_assegnato=eq.${encodeURIComponent(contesto.codicePartnerAzienda)}&origine_corsa=eq.PROPRIO&data_partenza=gte.${encodeURIComponent(oggiItalia)}&stato=in.(CONFERMATO,ASSEGNATO,IN_STRADA,SUL_POSTO,A_BORDO)&order=data_partenza.asc,ora_partenza.asc`, {
                headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
            }),
            recuperaConducentiAbilitatiAzienda(token, contesto.idPartnerAzienda),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${contesto.idPartnerAzienda}`, {
                headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${contesto.idPartnerAzienda}&select=codice_dipendente,nome,cognome`, {
                headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${contesto.idPartnerAzienda}&select=codice_partner,nome,cognome`, {
                headers: { "apikey": CHIAVE_ANON_SE, "Authorization": "Bearer " + token }
            })
        ]);

        if (!serviziRes.ok) throw new Error('Errore caricamento servizi extra');

        const servizi = await serviziRes.json();
        const flotta = flottaRes.ok ? await flottaRes.json() : [];
        const tuttiDip = tuttiDipRes.ok ? await tuttiDipRes.json() : [];
        const prtStorico = prtStoricoRes.ok ? await prtStoricoRes.json() : [];

        const mappaStorico = {};
        tuttiDip.forEach(d => {
            mappaStorico[d.codice_dipendente] = `${d.cognome || ''} ${d.nome || ''}`.trim() || d.codice_dipendente;
        });
        if (prtStorico.length > 0) {
            const p = prtStorico[0];
            mappaStorico[p.codice_partner] = `${p.cognome || ''} ${p.nome || ''}`.trim() || p.codice_partner;
        }

        conducentiSeDb = conducentiDisponibili;
        flottaSeDb = flotta;
        mappaStoricoSeDb = mappaStorico;
        serviziExtraInseritiDb = servizi;
        cacheDatiGiornoSe = {};

        const nuovoPayloadSe = {
            servizi,
            conducenti: conducentiDisponibili,
            flotta,
            storico: mappaStorico
        };

        if (JSON.stringify(nuovoPayloadSe) !== JSON.stringify(cacheSe) || !listaSeRenderizzata) {
            salvaCachePartner('servizi_extra', nuovoPayloadSe);
            renderizzaListaServiziExtra(servizi);
            listaSeRenderizzata = true;
        }

        if (document.getElementById('se_data_partenza').value && document.getElementById('se_vettura_selezionata').value) {
            aggiornaTendineAssegnazioneSe();
        }
    } catch (e) {
        if (!cacheSe) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare i servizi extra. Riprova.</div>';
        }
    }
}

function inizializzaServiziExtra() {
    const form = document.getElementById('form_servizio_extra');
    if (!form) return;

    const inputData = document.getElementById('se_data_partenza');
    if (inputData) {
        inputData.min = getOggiItaliaSe();
        inputData.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
        inputData.addEventListener('change', () => aggiornaTendineAssegnazioneSe());
    }

    const inputOra = document.getElementById('se_ora_partenza');
    if (inputOra) {
        inputOra.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
        inputOra.addEventListener('change', () => aggiornaTendineAssegnazioneSe());
    }

    const inputTelPax = document.getElementById('se_tel_passeggero');
    if (inputTelPax && window.intlTelInput) {
        itiSePax = window.intlTelInput(inputTelPax, {
            initialCountry: 'it',
            preferredCountries: ['it'],
            utilsScript: 'https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js'
        });
    }

    const inputTelRef = document.getElementById('se_tel_referente');
    if (inputTelRef && window.intlTelInput) {
        itiSeRef = window.intlTelInput(inputTelRef, {
            initialCountry: 'it',
            preferredCountries: ['it'],
            utilsScript: 'https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js'
        });
    }

    const inputPartenza = document.getElementById('se_partenza');
    const inputArrivo = document.getElementById('se_arrivo');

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
                latLngSePartenza = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                const datiP = estraiCittaEViaGoogleSe(place);
                strutturaleSePartenzaCitta = datiP.citta;
                strutturaleSePartenzaVia = datiP.via;
            }
        });

        acArrivo.addListener('place_changed', function() {
            const place = acArrivo.getPlace();
            if (place && place.geometry) {
                latLngSeArrivo = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                const datiA = estraiCittaEViaGoogleSe(place);
                strutturaleSeArrivoCitta = datiA.citta;
                strutturaleSeArrivoVia = datiA.via;
            }
        });

        if (typeof inizializzaSoftPromptGpsPartner === 'function') {
            inizializzaSoftPromptGpsPartner([inputPartenza, inputArrivo]);
        }
    }

    if (inputPartenza) {
        inputPartenza.addEventListener('keydown', e => {
            if (e.key !== 'Tab' && e.key !== 'Enter') {
                latLngSePartenza = null;
                strutturaleSePartenzaCitta = null;
                strutturaleSePartenzaVia = null;
            }
        });
    }

    if (inputArrivo) {
        inputArrivo.addEventListener('keydown', e => {
            if (e.key !== 'Tab' && e.key !== 'Enter') {
                latLngSeArrivo = null;
                strutturaleSeArrivoCitta = null;
                strutturaleSeArrivoVia = null;
            }
        });
    }

    document.getElementById('tab_se_nuovo').addEventListener('click', () => passaATabServiziExtra('nuovo'));
    document.getElementById('tab_se_inseriti').addEventListener('click', () => passaATabServiziExtra('inseriti'));

    document.getElementById('se_tipo_servizio').addEventListener('change', () => {
        aggiornaCampiTipoServizioSe();
        aggiornaTendineAssegnazioneSe();
    });
    document.getElementById('se_ore').addEventListener('change', () => aggiornaTendineAssegnazioneSe());
    document.getElementById('se_passeggeri').addEventListener('change', () => aggiornaTendineAssegnazioneSe());
    document.getElementById('se_vettura_selezionata').addEventListener('change', () => aggiornaTendineAssegnazioneSe());
    document.getElementById('se_chk_hub').addEventListener('change', aggiornaSezioneHubSe);
    document.getElementById('se_chk_referente').addEventListener('change', aggiornaSezioneReferenteSe);

    document.getElementById('se_veicolo_assegnato').addEventListener('change', gestisciCambioVeicoloSe);
    document.getElementById('se_autista_assegnato').addEventListener('change', gestisciCambioAutistaSe);

    const inputPrezzoSe = document.getElementById('se_prezzo_totale');
    if (inputPrezzoSe) {
        inputPrezzoSe.addEventListener('blur', function() {
            const raw = this.value.trim();
            if (!raw) return;
            const num = parseFloat(raw.replace(',', '.'));
            if (!isNaN(num) && num >= 0) {
                this.value = num.toFixed(2).replace('.', ',');
            }
        });
    }

    form.addEventListener('submit', preparaESalvaServizioExtra);
    form.addEventListener('input', () => nascondiMessaggioBottone('msg_stato_se'));
    form.addEventListener('change', () => nascondiMessaggioBottone('msg_stato_se'));

    document.getElementById('btn_annulla_modifica_se').addEventListener('click', () => {
        resetFormServizioExtra(false);
        passaATabServiziExtra('inseriti');
    });

    const overlayElimina = document.getElementById('modale_conferma_elimina_se');
    if (overlayElimina) {
        overlayElimina.addEventListener('click', e => {
            if (e.target === overlayElimina) {
                overlayElimina.classList.add('hidden');
                codiceInEliminazioneSe = null;
            }
        });
    }
    document.getElementById('btn_elimina_se_no').addEventListener('click', () => {
        if (overlayElimina) overlayElimina.classList.add('hidden');
        codiceInEliminazioneSe = null;
    });
    document.getElementById('btn_elimina_se_si').addEventListener('click', confermaEliminaServizioExtra);

    aggiornaCampiTipoServizioSe();
    aggiornaSezioneHubSe();
    aggiornaSezioneReferenteSe();
    aggiornaTendineAssegnazioneSe('', '');

    caricaServiziExtra(false);
}