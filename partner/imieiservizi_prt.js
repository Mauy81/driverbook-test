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
        const isEccedenza = servizio.origine_corsa === 'ECCEDENZA';
        const coords = isEccedenza
            ? { lat: null, lng: null, acc: null }
            : await rilevaPosizioneSingolaPerSwipe();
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

        if (!isEccedenza && coords.lat === null && statoPermessoGpsMieiServizi === 'granted') {
            completaCoordinateStepSilenzioso(servizio.codice_prenotazione, configStep.campoLat, configStep.campoLng, configStep.campoAcc);
        }

        try {
            const userId = localStorage.getItem('driverbutler_last_user');
            if (userId) {
                localStorage.removeItem(`prt_cache_${userId}_cal_${dataQuery}`);
                localStorage.removeItem(`prt_cache_${userId}_plan_${dataQuery}`);
            }
        } catch (e) {}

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

async function completaServizioExtraMs(servizio, btnEl, msgId, dataQuery) {
    if (btnEl) btnEl.disabled = true;
    mostraMessaggioBottone(msgId, 'Completamento in corso...', 'neutro');

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) throw new Error('Sessione scaduta');

        const adessoIso = new Date().toISOString();
        const payloadPatch = {
            stato: 'COMPLETATO',
            ts_completato: adessoIso
        };

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}&origine_corsa=eq.PROPRIO&stato=neq.COMPLETATO`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(payloadPatch)
        });

        if (!res.ok) throw new Error('Errore completamento servizio');

        const righeAggiornate = await res.json();
        nascondiMessaggioBottone(msgId);

        if (!righeAggiornate || righeAggiornate.length === 0) {
            caricaMieiServizi(true);
            return;
        }

        try {
            const userId = localStorage.getItem('driverbutler_last_user');
            if (userId) {
                localStorage.removeItem(`prt_cache_${userId}_cal_${dataQuery}`);
                localStorage.removeItem(`prt_cache_${userId}_plan_${dataQuery}`);
                localStorage.removeItem(`prt_cache_${userId}_servizi_extra`);
            }
        } catch (e) {}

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
    } catch (e) {
        if (btnEl) btnEl.disabled = false;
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

        const isProprio = servizio.origine_corsa === 'PROPRIO';
        const isEccedenza = servizio.origine_corsa === 'ECCEDENZA';
        const testoServizioComm = isProprio && servizio.committente ? `Servizio ${servizio.committente}` : '';
        const committenteTag = testoServizioComm
            ? ` • ${testoServizioComm.toUpperCase()}`
            : (isEccedenza ? ' • ECCEDENZA' : '');
        const tipoServizioStr = servizio.tipo_servizio === 'TRANSFER' ? 'TRANSFER' : 'DISPOSIZIONE';
        const vetturaPulita = servizio.vettura_selezionata || '';
        const spanIntestazione = clone.querySelector('[data-bind="intestazione_unificata"]');
        spanIntestazione.textContent = `${servizio.ora_partenza} - ${tipoServizioStr} - ${vetturaPulita}${committenteTag}`;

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

        if (servizio.tipo_servizio === 'TRANSFER' || servizio.arrivo) {
            const stringaArrivo = (servizio.arrivo_citta && servizio.arrivo_via) ? `${servizio.arrivo_citta}, ${servizio.arrivo_via}` : (servizio.arrivo || '-');
            clone.querySelector('[data-bind="arrivo_sintesi"]').textContent = stringaArrivo;
            clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]').classList.remove('hidden');
        }

        if (isProprio && testoServizioComm) {
            const bloccoCommMs = clone.querySelector('[data-bind-container="committente_ms_block"]');
            const elCommMs = clone.querySelector('[data-bind="committente_ms_val"]');
            if (bloccoCommMs) bloccoCommMs.classList.remove('hidden');
            if (elCommMs) elCommMs.textContent = testoServizioComm;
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

        const isDriverButler = !isProprio && !isEccedenza;
        const paxPosRow = clone.querySelector('[data-bind-container="pax_pos_row"]');
        const paxPosLink = clone.querySelector('[data-bind="pax_pos_link"]');
        const haPosizionePax = isDriverButler
            && ['IN_STRADA', 'SUL_POSTO'].includes(servizio.stato)
            && servizio.pax_pos_lat !== null && servizio.pax_pos_lat !== undefined
            && servizio.pax_pos_lng !== null && servizio.pax_pos_lng !== undefined;

        if (haPosizionePax && paxPosRow && paxPosLink) {
            const oraPax = formattaOraPosizioneItalia(servizio.pax_pos_ts);
            paxPosLink.textContent = oraPax
                ? `Posizione passeggero (ore ${oraPax}) — Apri navigatore`
                : 'Posizione passeggero — Apri navigatore';
            paxPosLink.onclick = function(e) {
                e.stopPropagation();
                apriNavigatoreCoordinate(servizio.pax_pos_lat, servizio.pax_pos_lng);
            };
            paxPosRow.classList.remove('hidden');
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

        if (servizio.tipo_servizio === 'TRANSFER' || servizio.arrivo) {
            const haCoordArrivo = servizio.arrivo_lat !== null && servizio.arrivo_lat !== undefined && servizio.arrivo_lng !== null && servizio.arrivo_lng !== undefined;
            clone.querySelector('[data-bind-container="arrivo_full_block"]').classList.remove('hidden');
            const spanArrivo = clone.querySelector('[data-bind="arrivo_full"]');
            if (servizio.arrivo) {
                spanArrivo.textContent = servizio.arrivo;
                if (haCoordArrivo) {
                    spanArrivo.classList.add('link-navigatore');
                    spanArrivo.onclick = function(e) {
                        e.stopPropagation();
                        apriNavigatore(servizio.arrivo);
                    };
                }
            } else {
                spanArrivo.textContent = '-';
            }
        }
        if (servizio.tipo_servizio !== 'TRANSFER') {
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
            const containerCartello = btnCartello.closest('.ms-container-bottone-cartello');
            if (isProprio || isEccedenza) {
                if (containerCartello) containerCartello.classList.add('hidden');
                else btnCartello.classList.add('hidden');
            } else {
                btnCartello.onclick = function(e) {
                    e.stopPropagation();
                    apriCartelloBenvenuto(servizio.nome_passeggero || '', servizio.cognome_passeggero || '');
                };
            }
        }

        const inviaPosDrvContainer = clone.querySelector('[data-bind-container="invia_pos_drv_container"]');
        const btnInviaPosDrv = clone.querySelector('[data-bind-action="invia_pos_drv"]');
        const notaPosDrv = clone.querySelector('[data-bind="nota_pos_drv"]');
        const msgPosDrv = clone.querySelector('[data-bind="msg_pos_drv"]');

        if (isDriverButler && servizio.stato === 'SUL_POSTO' && inviaPosDrvContainer && btnInviaPosDrv) {
            const notaPosId = `nota_pos_drv_${servizio.codice_prenotazione}`;
            const msgPosId = `msg_pos_drv_${servizio.codice_prenotazione}`;
            if (notaPosDrv) {
                notaPosDrv.id = notaPosId;
                const oraDrv = formattaOraPosizioneItalia(servizio.drv_pos_ts);
                if (oraDrv) {
                    notaPosDrv.textContent = `Ultima posizione inviata alle ore ${oraDrv}`;
                    notaPosDrv.classList.remove('hidden');
                }
            }
            if (msgPosDrv) msgPosDrv.id = msgPosId;
            inviaPosDrvContainer.classList.remove('hidden');

            btnInviaPosDrv.onclick = function(e) {
                e.stopPropagation();
                inviaPosizioneConducentePrt(servizio, btnInviaPosDrv, notaPosId, msgPosId, dataQuery);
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
        const completaExtraContainer = clone.querySelector('[data-bind-container="completa_extra_container"]');
        const btnCompletaExtra = clone.querySelector('[data-bind-action="completa_extra"]');
        const msgCompletaExtra = clone.querySelector('[data-bind="msg_stato_completa_extra"]');

        if (isProprio) {
            if (swipeWrapper) swipeWrapper.classList.add('hidden');
            const isAttivoExtra = ['ASSEGNATO', 'IN_STRADA', 'SUL_POSTO', 'A_BORDO'].includes(servizio.stato);
            if (isAttivoExtra && completaExtraContainer && btnCompletaExtra) {
                completaExtraContainer.classList.remove('hidden');
                const msgIdExtra = `msg_extra_${servizio.codice_prenotazione}`;
                if (msgCompletaExtra) msgCompletaExtra.id = msgIdExtra;
                btnCompletaExtra.onclick = function(e) {
                    e.stopPropagation();
                    completaServizioExtraMs(servizio, btnCompletaExtra, msgIdExtra, dataQuery);
                };
            }
        } else if (configStep && swipeWrapper && swipeTrack && swipeLabel && swipeInput) {
            const msgId = `msg_swipe_${servizio.codice_prenotazione}`;
            if (msgSwipe) msgSwipe.id = msgId;

            swipeLabel.textContent = configStep.etichetta;

            const sbloccato12Ore = servizio.stato !== 'ASSEGNATO' || isServizioSbloccato12Ore(servizio.data_partenza, servizio.ora_partenza);
            const comandoAbilitato = isEccedenza ? true : (permessoGpsAttivo && sbloccato12Ore);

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

            if (!isEccedenza && servizio.stato === 'SUL_POSTO' && noShowContainer && btnNoShow) {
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

async function inviaPosizioneConducentePrt(servizio, btnEl, notaId, msgId, dataQuery) {
    if (!servizio || (servizio.origine_corsa && servizio.origine_corsa !== 'DRIVERBUTLER') || servizio.stato !== 'SUL_POSTO') {
        return;
    }

    if (btnEl) btnEl.disabled = true;
    mostraMessaggioBottone(msgId, 'Rilevamento posizione in corso...', 'neutro');

    const esitoGps = await rilevaPosizioneStaticaPartner();

    if (esitoGps.stato === 'bloccato') {
        statoPermessoGpsMieiServizi = 'denied';
        aggiornaBoxPermessoGpsMieiServizi();
        nascondiMessaggioBottone(msgId);
        if (btnEl) btnEl.disabled = false;
        return;
    }

    if (esitoGps.stato === 'annullato') {
        nascondiMessaggioBottone(msgId);
        if (btnEl) btnEl.disabled = false;
        return;
    }

    if (esitoGps.stato !== 'ok') {
        mostraMessaggioBottone(msgId, 'Impossibile rilevare la posizione GPS. Riprova.', 'errore');
        if (btnEl) btnEl.disabled = false;
        return;
    }

    if (statoPermessoGpsMieiServizi !== 'granted') {
        statoPermessoGpsMieiServizi = 'granted';
        aggiornaBoxPermessoGpsMieiServizi();
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) throw new Error('Sessione scaduta');

        const adessoIso = new Date().toISOString();
        const payloadPos = {
            drv_pos_lat: esitoGps.lat,
            drv_pos_lng: esitoGps.lng,
            drv_pos_ts: adessoIso
        };

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(servizio.codice_prenotazione)}&stato=eq.SUL_POSTO`, {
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
            caricaMieiServizi(true);
            return;
        }

        const rigaAggiornata = righe[0];
        const cacheMs = leggiCachePartner(`ms_${dataQuery}`);
        if (cacheMs && Array.isArray(cacheMs.servizi)) {
            const listaAggiornata = cacheMs.servizi.map(s => s.codice_prenotazione === servizio.codice_prenotazione ? { ...s, ...payloadPos } : s);
            salvaCachePartner(`ms_${dataQuery}`, { abilitatoGuida: true, servizi: listaAggiornata });
        }

        const oraFmt = formattaOraPosizioneItalia(rigaAggiornata.drv_pos_ts || adessoIso);
        const notaEl = document.getElementById(notaId);
        if (notaEl && oraFmt) {
            notaEl.textContent = `Ultima posizione inviata alle ore ${oraFmt}`;
            notaEl.classList.remove('hidden');
        }

        mostraMessaggioBottone(msgId, `Posizione inviata al passeggero alle ore ${oraFmt}.`, 'neutro');
        setTimeout(() => nascondiMessaggioBottone(msgId), 5000);
    } catch (e) {
        mostraMessaggioBottone(msgId, 'Errore durante l\'invio della posizione. Riprova.', 'errore');
    } finally {
        if (btnEl) btnEl.disabled = false;
    }
}