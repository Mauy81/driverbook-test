let itiPasseggero, itiReferente;
let latLngPartenza = null;
let latLngArrivo = null;
let strutturalePartenzaCitta = null;
let strutturalePartenzaVia = null;
let strutturaleArrivoCitta = null;
let strutturaleArrivoVia = null;

function estraiCittaEViaDaGoogle(place) {
    let citta = "";
    let provincia = "";
    let via = "";
    let nazione = "";
    let cap = "";
    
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
            if (types.includes("postal_code")) cap = component.long_name;
        });
        citta = comune || localita;
    }
    
    if (!citta && place && place.name) citta = place.name;
    
    if (nazione !== "IT" && place && place.formatted_address) {
        return { citta: place.formatted_address, via: "" };
    }

    let stringaCitta = citta;
    
    if (provincia && provincia.length === 2) {
        stringaCitta = stringaCitta + " (" + provincia + ")";
    }
    
    let stringaDettaglio = via;
    const isPOI = place.types && !place.types.includes("street_address") && !place.types.includes("route") && !place.types.includes("premise");
    
    if (isPOI && place.name) {
        stringaDettaglio = place.name;
    } else if (!via && place.name) {
        stringaDettaglio = place.name;
    }
    
    return { citta: stringaCitta, via: stringaDettaglio };
}

const CONFIG_TARIFFE = {
    CLASSE_E: { allAlKm: 2.00, oraDisposizione: 70.00, corsaMinima: 70.00 },
    CLASSE_V: { allAlKm: 2.45, oraDisposizione: 90.00, corsaMinima: 90.00 },
    CLASSE_S: { allAlKm: 4.00, oraDisposizione: 120.00, corsaMinima: 120.00 }
};

function calcolaDistanzaAria(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

let promptGpsPaxMostrato = false;

function inizializzaSoftPromptGpsPax(campiTarget) {
    if (!('geolocation' in navigator)) return;
    const campiValidi = (campiTarget || []).filter(Boolean);
    if (campiValidi.length === 0) return;

    const gestisciFocusIndirizzo = async () => {
        if (promptGpsPaxMostrato) return;
        let statoPermesso = 'prompt';
        if (navigator.permissions && navigator.permissions.query) {
            try {
                const resPerm = await navigator.permissions.query({ name: 'geolocation' });
                statoPermesso = resPerm.state;
            } catch (e) {}
        }
        if (statoPermesso !== 'prompt') return;
        promptGpsPaxMostrato = true;

        const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
        const dict = traduzioni[linguaAttuale] || traduzioni['it'];

        let overlay = document.getElementById('modale_soft_prompt_gps_pax');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'modale_soft_prompt_gps_pax';
            overlay.className = 'modale-overlay';
            overlay.innerHTML = `
                <div class="modale-box">
                    <h3 class="modale-titolo">${dict.modale_gps_titolo}</h3>
                    <p class="modale-testo">${dict.modale_gps_testo}</p>
                    <div class="modale-bottoni-container">
                        <button type="button" id="btn_gps_pax_no" class="btn-modale-bianco">${dict.modale_gps_btn_no}</button>
                        <button type="button" id="btn_gps_pax_si" class="btn-modale-bianco">${dict.modale_gps_btn_si}</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        }

        overlay.classList.remove('hidden');

        document.getElementById('btn_gps_pax_no').onclick = function() {
            overlay.classList.add('hidden');
        };

        document.getElementById('btn_gps_pax_si').onclick = function() {
            overlay.classList.add('hidden');
            navigator.geolocation.getCurrentPosition(function() {}, function() {}, {
                enableHighAccuracy: false,
                timeout: 5000,
                maximumAge: 300000
            });
        };
    };

    campiValidi.forEach(campo => {
        campo.addEventListener('focus', gestisciFocusIndirizzo, { once: true });
    });
}

function inizializzaPrenotazione() {
    const inputTelPasseggero = document.getElementById('tel_passeggero');
    if (!inputTelPasseggero) return;

    if (window.intlTelInput) {
        itiPasseggero = window.intlTelInput(inputTelPasseggero, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputTelReferente = document.getElementById('tel_referente');
    if (inputTelReferente && window.intlTelInput) {
        itiReferente = window.intlTelInput(inputTelReferente, {
            preferredCountries: ['it'],
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }

    const inputPartenza = document.getElementById('partenza');
    const inputArrivo = document.getElementById('arrivo');

    if (typeof google !== 'undefined' && google.maps && google.maps.places) {
        const confiniArea = new google.maps.LatLngBounds(
            new google.maps.LatLng(36.0, -2.0),
            new google.maps.LatLng(52.0, 18.0)
        );

        const opzioniGoogle = {
            bounds: confiniArea,
            strictBounds: true
        };

        const acPartenza = new google.maps.places.Autocomplete(inputPartenza, opzioniGoogle);
        const acArrivo = new google.maps.places.Autocomplete(inputArrivo, opzioniGoogle);

        inizializzaSoftPromptGpsPax([inputPartenza, inputArrivo]);

        acPartenza.addListener('place_changed', function() {
            const place = acPartenza.getPlace();
            if (place && place.geometry) {
                latLngPartenza = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                const datiP = estraiCittaEViaDaGoogle(place);
                strutturalePartenzaCitta = datiP.citta;
                strutturalePartenzaVia = datiP.via;
                inputPartenza.dispatchEvent(new Event('input', { bubbles: true }));
            }
            calcolaPrezzi();
        });
        acArrivo.addListener('place_changed', function() {
            const place = acArrivo.getPlace();
            if (place && place.geometry) {
                latLngArrivo = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
                const datiA = estraiCittaEViaDaGoogle(place);
                strutturaleArrivoCitta = datiA.citta;
                strutturaleArrivoVia = datiA.via;
                inputArrivo.dispatchEvent(new Event('input', { bubbles: true }));
            }
            calcolaPrezzi();
        });
    }

    inputPartenza.addEventListener('keydown', function(e) { if (e.key !== 'Tab' && e.key !== 'Enter') latLngPartenza = null; });
    inputArrivo.addEventListener('keydown', function(e) { if (e.key !== 'Tab' && e.key !== 'Enter') latLngArrivo = null; });
    inputPartenza.addEventListener('blur', calcolaPrezzi);
    inputArrivo.addEventListener('blur', calcolaPrezzi);
    document.getElementById('ore').addEventListener('change', calcolaPrezzi);

    impostaLimitiData();

    document.getElementById('nome_passeggero').value = localStorage.getItem('db_nome_passeggero') || '';
    if (document.getElementById('cognome_passeggero')) {
        document.getElementById('cognome_passeggero').value = localStorage.getItem('db_cognome_passeggero') || '';
    }
    if (localStorage.getItem('db_tel_passeggero') && itiPasseggero) {
        setTimeout(() => {
            itiPasseggero.setNumber(localStorage.getItem('db_tel_passeggero'));
        }, 100);
    }

    const checkReferente = localStorage.getItem('db_chk_referente') === 'true';
    document.getElementById('chk_referente').checked = checkReferente;
    document.getElementById('nome_referente').value = localStorage.getItem('db_nome_referente') || '';
    if (localStorage.getItem('db_tel_referente') && itiReferente) {
        setTimeout(() => {
            itiReferente.setNumber(localStorage.getItem('db_tel_referente'));
        }, 100);
    }
    gestisciVisualizzazioneReferente();

    document.getElementById('tipo_servizio').value = localStorage.getItem('db_tipo_servizio') || '';
    gestisciCampi();

    const latP = localStorage.getItem('db_partenza_lat');
    const lngP = localStorage.getItem('db_partenza_lng');
    if (latP && lngP) latLngPartenza = { lat: parseFloat(latP), lng: parseFloat(lngP) };

    const latA = localStorage.getItem('db_arrivo_lat');
    const lngA = localStorage.getItem('db_arrivo_lng');
    if (latA && lngA) latLngArrivo = { lat: parseFloat(latA), lng: parseFloat(lngA) };

    document.getElementById('partenza').value = localStorage.getItem('db_partenza') || '';
    document.getElementById('arrivo').value = localStorage.getItem('db_arrivo') || '';
    document.getElementById('itinerario_previsto').value = localStorage.getItem('db_itinerario_previsto') || '';

    const checkHub = localStorage.getItem('db_chk_hub') === 'true';
    document.getElementById('chk_hub').checked = checkHub;
    document.getElementById('info_trasporto').value = localStorage.getItem('db_info_trasporto') || '';
    gestisciVisualizzazioneHub();

    document.getElementById('ore').value = localStorage.getItem('db_ore') || '3';
    document.getElementById('data_partenza').value = localStorage.getItem('db_data_partenza') || '';
    document.getElementById('ora_partenza').value = localStorage.getItem('db_ora_partenza') || '';

    document.getElementById('passeggeri').value = localStorage.getItem('db_pax') || '1';
    document.getElementById('bagagli_grandi').value = localStorage.getItem('db_grandi') || '0';
    document.getElementById('bagagli_mano').value = localStorage.getItem('db_mano') || '0';

    const vetturaSalvata = localStorage.getItem('db_vettura');
    if (vetturaSalvata) {
        document.getElementById('vettura_selezionata').value = vetturaSalvata;
    }

    validaFlottaEBagagli();
    document.getElementById('note_servizio').value = localStorage.getItem('db_note_servizio') || '';

    const formPrenotazione = document.getElementById('form_prenotazione');
    if (formPrenotazione) formPrenotazione.addEventListener('submit', inviaRichiesta);

    const chkReferente = document.getElementById('chk_referente');
    if (chkReferente) chkReferente.addEventListener('change', toggleReferente);

    const tipoServizio = document.getElementById('tipo_servizio');
    if (tipoServizio) tipoServizio.addEventListener('change', gestisciCampi);

    const chkHub = document.getElementById('chk_hub');
    if (chkHub) chkHub.addEventListener('change', toggleHubTrasporti);

    const dataPartenza = document.getElementById('data_partenza');
    if (dataPartenza) {
        dataPartenza.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
        dataPartenza.addEventListener('change', calcolaPrezzi);
    }

    const oraPartenza = document.getElementById('ora_partenza');
    if (oraPartenza) {
        oraPartenza.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') this.showPicker();
        });
        oraPartenza.addEventListener('change', function() {
            validaOrario();
            calcolaPrezzi();
        });
    }

    const passeggeri = document.getElementById('passeggeri');
    const bagagliGrandi = document.getElementById('bagagli_grandi');
    const bagagliMano = document.getElementById('bagagli_mano');

    if (passeggeri) passeggeri.addEventListener('change', validaFlottaEBagagli);
    if (bagagliGrandi) bagagliGrandi.addEventListener('change', validaFlottaEBagagli);
    if (bagagliMano) bagagliMano.addEventListener('change', validaFlottaEBagagli);

    const cardClasseE = document.getElementById('card_classe_e');
    if (cardClasseE) cardClasseE.addEventListener('click', function() { selezionaVettura('CLASSE_E'); });

    const cardClasseS = document.getElementById('card_classe_s');
    if (cardClasseS) cardClasseS.addEventListener('click', function() { selezionaVettura('CLASSE_S'); });

    const cardClasseV = document.getElementById('card_classe_v');
    if (cardClasseV) cardClasseV.addEventListener('click', function() { selezionaVettura('CLASSE_V'); });
}

function toggleReferente(event) {
    gestisciVisualizzazioneReferente();
}

function gestisciVisualizzazioneReferente() {
    const chk = document.getElementById('chk_referente');
    const sezione = document.getElementById('sezione_referente');
    const inputNome = document.getElementById('nome_referente');
    const inputTel = document.getElementById('tel_referente');
    const inputNomePax = document.getElementById('nome_passeggero');
    const inputCognomePax = document.getElementById('cognome_passeggero');

    if (chk && sezione) {
        if (chk.checked) {
            sezione.classList.remove('hidden');
            if (inputNome) inputNome.required = true;
            if (inputTel) inputTel.required = true;
            
            if (localStorage.getItem('driverbutler_is_business') === 'false') {
                const defaultNome = localStorage.getItem('driverbutler_privato_nome') || '';
                const defaultCognome = localStorage.getItem('driverbutler_privato_cognome') || '';
                const defaultNomeCompleto = `${defaultNome} ${defaultCognome}`.trim();
                const defaultTel = localStorage.getItem('driverbutler_privato_tel') || '';
                
                if (inputNome) inputNome.value = defaultNomeCompleto;
                if (itiReferente) itiReferente.setNumber(defaultTel);
                
                const currentNomePax = inputNomePax ? inputNomePax.value.trim() : '';
                const currentCognomePax = inputCognomePax ? inputCognomePax.value.trim() : '';
                let currentTelPax = '';
                if (itiPasseggero) {
                    currentTelPax = itiPasseggero.getNumber().replace(/\s+/g, '');
                }
                const cleanDefaultTel = defaultTel.replace(/\s+/g, '');
                
                if (currentNomePax === defaultNome.trim() && currentCognomePax === defaultCognome.trim() && currentTelPax === cleanDefaultTel) {
                    if (inputNomePax) inputNomePax.value = '';
                    if (inputCognomePax) inputCognomePax.value = '';
                    if (itiPasseggero) itiPasseggero.setNumber('');
                }
            }
        } else {
            sezione.classList.add('hidden');
            if (inputNome) inputNome.required = false;
            if (inputTel) inputTel.required = false;
            
            if (localStorage.getItem('driverbutler_is_business') === 'false') {
                if (inputNomePax) inputNomePax.value = localStorage.getItem('driverbutler_privato_nome') || '';
                if (inputCognomePax) inputCognomePax.value = localStorage.getItem('driverbutler_privato_cognome') || '';
                if (itiPasseggero) itiPasseggero.setNumber(localStorage.getItem('driverbutler_privato_tel') || '');
                if (inputNome) inputNome.value = '';
                if (itiReferente) itiReferente.setNumber('');
            }
        }
    }
}

function toggleHubTrasporti(event) {
    gestisciVisualizzazioneHub();
}

function gestisciVisualizzazioneHub() {
    const chk = document.getElementById('chk_hub');
    const sezione = document.getElementById('sezione_hub');
    const inputInfo = document.getElementById('info_trasporto');

    if (chk && sezione) {
        if (chk.checked) {
            sezione.classList.remove('hidden');
            if (inputInfo) inputInfo.required = true;
        } else {
            sezione.classList.add('hidden');
            if (inputInfo) inputInfo.required = false;
        }
    }
}

function gestisciCampi() {
    const tipo = document.getElementById('tipo_servizio').value;
    
    document.getElementById('campi_comuni').classList.remove('hidden');
    document.getElementById('blocco_chk_hub').classList.remove('hidden');
    document.getElementById('blocco_tempo').classList.remove('hidden');
    document.getElementById('blocco_passeggeri').classList.remove('hidden');
    document.getElementById('blocco_note').classList.remove('hidden');
    document.getElementById('sezione_vetture').classList.remove('hidden');
    document.getElementById('btn_submit').classList.remove('hidden');

    document.getElementById('partenza').required = true;
    document.getElementById('data_partenza').required = true;
    document.getElementById('ora_partenza').required = true;

    if (tipo === 'TRASFERIMENTO') {
        document.getElementById('campo_arrivo').classList.remove('hidden');
        document.getElementById('arrivo').required = true;
        document.getElementById('campo_ore').classList.add('hidden');
        document.getElementById('blocco_itinerario').classList.add('hidden');
    } else if (tipo === 'DISPOSIZIONE') {
        document.getElementById('campo_arrivo').classList.add('hidden');
        document.getElementById('arrivo').required = false;
        document.getElementById('campo_ore').classList.remove('hidden');
        document.getElementById('blocco_itinerario').classList.remove('hidden');
    }

    validaFlottaEBagagli();
    calcolaPrezzi();
}

function impostaLimitiData() {
    const inputData = document.getElementById('data_partenza');
    if (inputData) {
        inputData.min = getOggiItaliaString();
    }
}

function validaOrario() {
    const inputData = document.getElementById('data_partenza').value;
    const inputOra = document.getElementById('ora_partenza').value;
    const msgErrore = document.getElementById('errore_ora');

    if (!inputData || !inputOra) return true;

    const dataOraScelta = new Date(`${inputData}T${inputOra}`);
    const adesso = getAdessoItalia();
    const limiteMinimo = new Date(adesso.getTime() + (3 * 60 * 60 * 1000));

    if (dataOraScelta < limiteMinimo) {
        msgErrore.classList.add('mostra');
        document.getElementById('ora_partenza').value = ''; 
        return false;
    } else {
        msgErrore.classList.remove('mostra');
        return true;
    }
}

function calcolaPrezzi(tentativo = 1) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const tipoServizio = document.getElementById('tipo_servizio').value;
    const btnSubmit = document.getElementById('btn_submit');
    
    if (!tipoServizio) return;

    if (tipoServizio === 'DISPOSIZIONE') {
        if (btnSubmit) {
            btnSubmit.disabled = false;
        }
        nascondiMessaggioBottone('errore_vettura');
        const ore = parseInt(document.getElementById('ore').value) || 3;
        
        aggiornaGraficaPrezzo('CLASSE_E', ore * CONFIG_TARIFFE.CLASSE_E.oraDisposizione);
        aggiornaGraficaPrezzo('CLASSE_V', ore * CONFIG_TARIFFE.CLASSE_V.oraDisposizione);
        aggiornaGraficaPrezzo('CLASSE_S', ore * CONFIG_TARIFFE.CLASSE_S.oraDisposizione);
        
    } else if (tipoServizio === 'TRASFERIMENTO') {
        const partenza = document.getElementById('partenza').value;
        const arrivo = document.getElementById('arrivo').value;

        if (!partenza || !arrivo) {
            nascondiPrezzi();
            nascondiMessaggioBottone('errore_vettura');
            return;
        }

        if (!latLngPartenza || !latLngArrivo) {
            nascondiPrezzi();
            if (btnSubmit) {
                btnSubmit.disabled = true;
            }
            mostraMessaggioBottone('errore_vettura', dict.err_no_coord || "INDIRIZZO NON VALIDO: USA LA TENDINA", 'errore');
            return;
        }

        if (btnSubmit) {
            btnSubmit.disabled = true;
        }
        mostraMessaggioBottone('errore_vettura', dict.btn_procedi_calc || "CALCOLO IN CORSO...", 'neutro');

        if (typeof google !== 'undefined' && google.maps && google.maps.DistanceMatrixService) {
            const service = new google.maps.DistanceMatrixService();
            const dataPartVal = document.getElementById('data_partenza') ? document.getElementById('data_partenza').value : '';
            const oraPartVal = document.getElementById('ora_partenza') ? document.getElementById('ora_partenza').value : '';
            const richiesteMatrix = {
                origins: [latLngPartenza],
                destinations: [latLngArrivo],
                travelMode: 'DRIVING',
                unitSystem: google.maps.UnitSystem.METRIC
            };
            if (dataPartVal && oraPartVal) {
                const dtPartenza = new Date(`${dataPartVal}T${oraPartVal}`);
                if (!isNaN(dtPartenza.getTime()) && dtPartenza.getTime() > Date.now()) {
                    richiesteMatrix.drivingOptions = {
                        departureTime: dtPartenza,
                        trafficModel: 'bestguess'
                    };
                }
            }
            service.getDistanceMatrix(richiesteMatrix, function(response, status) {
                if (status === 'OK' && response.rows[0].elements[0].status === 'OK') {
                    const elemento = response.rows[0].elements[0];
                    const distanzaMetri = elemento.distance.value;
                    const durataSec = (elemento.duration_in_traffic && elemento.duration_in_traffic.value)
                        ? elemento.duration_in_traffic.value
                        : (elemento.duration ? elemento.duration.value : 3600);
                    window._durataStimataTransferMinuti = Math.max(15, Math.round(durataSec / 60));
                    localStorage.setItem('db_durata_stimata_minuti', String(window._durataStimataTransferMinuti));
                    const km = distanzaMetri / 1000;
                    
                    let distanzaValida = true;
                    if (latLngPartenza && latLngArrivo) {
                        const distanzaAria = calcolaDistanzaAria(latLngPartenza.lat, latLngPartenza.lng, latLngArrivo.lat, latLngArrivo.lng);
                        if (distanzaAria > 0 && km > (distanzaAria * 2.2)) {
                            distanzaValida = false;
                        }
                    }

                    if (!distanzaValida) {
                        if (tentativo < 5) {
                            setTimeout(() => calcolaPrezzi(tentativo + 1), 3000);
                            return;
                        } else {
                            nascondiPrezzi();
                            if (btnSubmit) {
                                btnSubmit.disabled = true;
                            }
                            mostraMessaggioBottone('errore_vettura', dict.btn_procedi_err || "ERRORE DI CALCOLO: RIPROVA TRA POCO", 'errore');
                            return;
                        }
                    }
                    
                    let prezzoE = km * CONFIG_TARIFFE.CLASSE_E.allAlKm;
                    if(prezzoE < CONFIG_TARIFFE.CLASSE_E.corsaMinima) prezzoE = CONFIG_TARIFFE.CLASSE_E.corsaMinima;
                    prezzoE = Math.round(prezzoE / 5) * 5;

                    let prezzoV = km * CONFIG_TARIFFE.CLASSE_V.allAlKm;
                    if(prezzoV < CONFIG_TARIFFE.CLASSE_V.corsaMinima) prezzoV = CONFIG_TARIFFE.CLASSE_V.corsaMinima;
                    prezzoV = Math.round(prezzoV / 5) * 5;

                    let prezzoS = km * CONFIG_TARIFFE.CLASSE_S.allAlKm;
                    if(prezzoS < CONFIG_TARIFFE.CLASSE_S.corsaMinima) prezzoS = CONFIG_TARIFFE.CLASSE_S.corsaMinima;
                    prezzoS = Math.round(prezzoS / 5) * 5;
                    
                    aggiornaGraficaPrezzo('CLASSE_E', prezzoE);
                    aggiornaGraficaPrezzo('CLASSE_V', prezzoV);
                    aggiornaGraficaPrezzo('CLASSE_S', prezzoS);

                    if (btnSubmit) {
                        btnSubmit.disabled = false;
                    }
                    nascondiMessaggioBottone('errore_vettura');
                } else {
                    if (tentativo < 5) {
                        setTimeout(() => calcolaPrezzi(tentativo + 1), 3000);
                        return;
                    } else {
                        nascondiPrezzi();
                        if (btnSubmit) {
                            btnSubmit.disabled = true;
                        }
                        mostraMessaggioBottone('errore_vettura', dict.btn_procedi_err || "ERRORE DI CALCOLO: RIPROVA TRA POCO", 'errore');
                    }
                }
            });
        }
    }
}

function aggiornaGraficaPrezzo(classe, valore) {  
    const elemento = document.getElementById(`prezzo_${classe.toLowerCase()}`);  
    if (elemento) {  
        const prezzoFormattato = valore.toFixed(2).replace('.', ',');  
        elemento.textContent = `€ ${prezzoFormattato}`;  
        elemento.classList.remove('hidden');  
    }  
}

function nascondiPrezzi() {
    ['classe_e', 'classe_s', 'classe_v'].forEach(classe => {
        const el = document.getElementById(`prezzo_${classe}`);
        if (el) el.classList.add('hidden');
    });
}

function validaFlottaEBagagli() {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const pax = parseInt(document.getElementById('passeggeri').value) || 1;
    const grandi = parseInt(document.getElementById('bagagli_grandi').value) || 0;
    const mano = parseInt(document.getElementById('bagagli_mano').value) || 0;

    const punteggioBagagli = (grandi * 2) + mano;

    const cardE = document.getElementById('card_classe_e');
    const cardS = document.getElementById('card_classe_s');
    const cardV = document.getElementById('card_classe_v');
    
    const tagE = document.getElementById('tag_classe_e');
    const tagS = document.getElementById('tag_classe_s');
    const tagV = document.getElementById('tag_classe_v');
    
    const motivoE = document.getElementById('motivo_classe_e');
    const motivoS = document.getElementById('motivo_classe_s');
    
    const alertBox = document.getElementById('alert_eccedenza');
    const btnSubmit = document.getElementById('btn_submit');
    const inputVettura = document.getElementById('vettura_selezionata');

    cardE.className = "vettura-card attiva";
    cardS.className = "vettura-card attiva";
    cardV.className = "vettura-card attiva";
    
    tagE.textContent = (inputVettura.value === 'CLASSE_E') ? dict.js_vettura_sel : dict.js_vettura_disp;
    tagS.textContent = (inputVettura.value === 'CLASSE_S') ? dict.js_vettura_sel : dict.js_vettura_disp;
    tagV.textContent = (inputVettura.value === 'CLASSE_V') ? dict.js_vettura_sel : dict.js_vettura_disp;
    
    if(inputVettura.value === 'CLASSE_E') cardE.classList.add('selezionata');
    if(inputVettura.value === 'CLASSE_S') cardS.classList.add('selezionata');
    if(inputVettura.value === 'CLASSE_V') cardV.classList.add('selezionata');

    motivoE.classList.add('hidden');
    motivoS.classList.add('hidden');
    alertBox.classList.add('hidden');
    btnSubmit.disabled = false;

    if (punteggioBagagli > 16) {
        alertBox.classList.remove('hidden');
        btnSubmit.disabled = true;
        inputVettura.value = ""; 
        cardE.className = "vettura-card bloccata";
        cardS.className = "vettura-card bloccata";
        cardV.className = "vettura-card bloccata";
        tagE.textContent = dict.js_vettura_non_disp;
        tagS.textContent = dict.js_vettura_non_disp;
        tagV.textContent = dict.js_vettura_non_disp;
        nascondiPrezzi();
        return;
    }

    const msgBagagliEccedenti = dict.js_motivo_bagagli;

    let escludiE = false;
    let motivoE_testo = "";

    if (pax > 2) {
        escludiE = true;
        motivoE_testo = dict.js_motivo_comfort;
    } else if (punteggioBagagli > 5) {
        escludiE = true;
        motivoE_testo = msgBagagliEccedenti;
    }

    if (escludiE) {
        cardE.className = "vettura-card bloccata";
        tagE.textContent = dict.js_vettura_non_disp;
        motivoE.textContent = motivoE_testo;
        motivoE.classList.remove('hidden');
        if (inputVettura.value === 'CLASSE_E') inputVettura.value = "";
    }

    let escludiS = false;
    let motivoS_testo = "";

    if (pax > 2) {
        escludiS = true;
        motivoS_testo = dict.js_motivo_comfort;
    } else if (punteggioBagagli > 5) {
        escludiS = true;
        motivoS_testo = msgBagagliEccedenti;
    }

    if (escludiS) {
        cardS.className = "vettura-card bloccata";
        tagS.textContent = dict.js_vettura_non_disp;
        motivoS.textContent = motivoS_testo;
        motivoS.classList.remove('hidden');
        if (inputVettura.value === 'CLASSE_S') inputVettura.value = "";
    }
    
    calcolaPrezzi();
}

function selezionaVettura(codiceVettura) {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const cardE = document.getElementById('card_classe_e');
    const cardS = document.getElementById('card_classe_s');
    const cardV = document.getElementById('card_classe_v');
    
    const tagE = document.getElementById('tag_classe_e');
    const tagS = document.getElementById('tag_classe_s');
    const tagV = document.getElementById('tag_classe_v');
    
    const inputVettura = document.getElementById('vettura_selezionata');
    
    let cardCliccata;
    if(codiceVettura === 'CLASSE_E') cardCliccata = cardE;
    if(codiceVettura === 'CLASSE_S') cardCliccata = cardS;
    if(codiceVettura === 'CLASSE_V') cardCliccata = cardV;

    if (cardCliccata.classList.contains('bloccata')) return;

    if(cardE.classList.contains('attiva')) { cardE.classList.remove('selezionata'); tagE.textContent = dict.js_vettura_disp; }
    if(cardS.classList.contains('attiva')) { cardS.classList.remove('selezionata'); tagS.textContent = dict.js_vettura_disp; }
    if(cardV.classList.contains('attiva')) { cardV.classList.remove('selezionata'); tagV.textContent = dict.js_vettura_disp; }

    cardCliccata.classList.add('selezionata');
    inputVettura.value = codiceVettura;
    
    if(codiceVettura === 'CLASSE_E') tagE.textContent = dict.js_vettura_sel;
    if(codiceVettura === 'CLASSE_S') tagS.textContent = dict.js_vettura_sel;
    if(codiceVettura === 'CLASSE_V') tagV.textContent = dict.js_vettura_sel;

    nascondiMessaggioBottone('errore_vettura');
}

function inviaRichiesta(event) {
    event.preventDefault();
    
    const vetturaScelta = document.getElementById('vettura_selezionata').value;

    if (!vetturaScelta) {
        mostraMessaggioBottone('errore_vettura', traduzioni[localStorage.getItem('driverbutler_lang') || 'it'].err_selezione_vettura, 'errore');
        return;
    } else {
        nascondiMessaggioBottone('errore_vettura');
    }

    if (validaOrario()) {
        localStorage.setItem('db_nome_passeggero', document.getElementById('nome_passeggero').value.trim());
        localStorage.setItem('db_cognome_passeggero', document.getElementById('cognome_passeggero').value.trim());
        let prefissoPax = "+" + itiPasseggero.getSelectedCountryData().dialCode;
        let numPax = document.getElementById('tel_passeggero').value.trim();
        localStorage.setItem('db_tel_passeggero', (numPax.startsWith('+') ? numPax : (prefissoPax + numPax)).replace(/\s+/g, '')); 

        let chkAttivo = document.getElementById('chk_referente').checked;
        localStorage.setItem('db_chk_referente', chkAttivo);
        localStorage.setItem('db_nome_referente', chkAttivo ? document.getElementById('nome_referente').value : "");

        let prefissoRef = "+" + itiReferente.getSelectedCountryData().dialCode;
        let numRef = document.getElementById('tel_referente').value.trim();
        localStorage.setItem('db_tel_referente', (chkAttivo && numRef !== "") ? (numRef.startsWith('+') ? numRef : (prefissoRef + numRef)).replace(/\s+/g, '') : "");
        
        const tipoServizioImpostato = document.getElementById('tipo_servizio').value;
        localStorage.setItem('db_tipo_servizio', tipoServizioImpostato);
        localStorage.setItem('db_partenza', document.getElementById('partenza').value);
        if (latLngPartenza) {
            localStorage.setItem('db_partenza_lat', latLngPartenza.lat);
            localStorage.setItem('db_partenza_lng', latLngPartenza.lng);
        }
        if (strutturalePartenzaCitta) localStorage.setItem('db_partenza_citta', strutturalePartenzaCitta);
        if (strutturalePartenzaVia) localStorage.setItem('db_partenza_via', strutturalePartenzaVia);

        localStorage.setItem('db_arrivo', tipoServizioImpostato === 'TRASFERIMENTO' ? (document.getElementById('arrivo').value || '') : '');
        if (tipoServizioImpostato === 'TRASFERIMENTO' && latLngArrivo) {
            localStorage.setItem('db_arrivo_lat', latLngArrivo.lat);
            localStorage.setItem('db_arrivo_lng', latLngArrivo.lng);
            if (strutturaleArrivoCitta) localStorage.setItem('db_arrivo_citta', strutturaleArrivoCitta);
            if (strutturaleArrivoVia) localStorage.setItem('db_arrivo_via', strutturaleArrivoVia);
        }
        localStorage.setItem('db_itinerario_previsto', tipoServizioImpostato === 'DISPOSIZIONE' ? document.getElementById('itinerario_previsto').value : '');
        
        localStorage.setItem('db_chk_hub', document.getElementById('chk_hub').checked);
        localStorage.setItem('db_info_trasporto', document.getElementById('info_trasporto').value);
        const oreDispVal = parseInt(document.getElementById('ore').value, 10) || 3;
        localStorage.setItem('db_ore', tipoServizioImpostato === 'DISPOSIZIONE' ? String(oreDispVal) : '');
        const durataMinutiFinale = tipoServizioImpostato === 'DISPOSIZIONE'
            ? (oreDispVal * 60)
            : (window._durataStimataTransferMinuti || parseInt(localStorage.getItem('db_durata_stimata_minuti'), 10) || 60);
        localStorage.setItem('db_durata_stimata_minuti', String(durataMinutiFinale));
        
        localStorage.setItem('db_data_partenza', document.getElementById('data_partenza').value);
        localStorage.setItem('db_ora_partenza', document.getElementById('ora_partenza').value);
        localStorage.setItem('db_pax', document.getElementById('passeggeri').value);
        localStorage.setItem('db_grandi', document.getElementById('bagagli_grandi').value);
        localStorage.setItem('db_mano', document.getElementById('bagagli_mano').value);
        localStorage.setItem('db_vettura', vetturaScelta);
        localStorage.setItem('db_note_servizio', document.getElementById('note_servizio').value);

        const prezzoFormattato = document.getElementById(`prezzo_${vetturaScelta.toLowerCase()}`).textContent;
        localStorage.setItem('db_prezzo_stimato', prezzoFormattato);

        let prezzoPulito = prezzoFormattato.replace('€ ', '').replace(',', '.');
        let prezzoPerStripe = Math.round(parseFloat(prezzoPulito) * 100);

        localStorage.setItem('db_prezzo_stripe', prezzoPerStripe);

        window.location.href = 'checkout.html';
    }
}