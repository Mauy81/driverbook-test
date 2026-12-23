let dataPlanningAttuale = new Date();
let statoAbbPlanningCorrente = null;
let planningRenderizzato = false;
let ultimaDataRenderizzataPlanning = '';
let ultimoSoloLetturaPlanning = null;

function valutaAccessoDataPlanning(statoAbb, dataQuery) {
    if (!statoAbb) {
        return { consentito: false, soloLettura: false, dataLimite: '', attesa: true };
    }
    if (statoAbb.pro_attivo === true) {
        return { consentito: true, soloLettura: false, dataLimite: '', attesa: false };
    }
    const dataLimite = String(statoAbb.data_scadenza_italia || '').slice(0, 10);
    if (dataLimite && dataQuery <= dataLimite) {
        return { consentito: true, soloLettura: true, dataLimite: dataLimite, attesa: false };
    }
    return { consentito: false, soloLettura: false, dataLimite: dataLimite, attesa: false };
}

function applicaStatoProPlanning(statoAbb, dataQuery) {
    const contenutoEl = document.getElementById('contenuto_pro_planning');
    const bloccoEl = document.getElementById('blocco_pro_planning');
    const btnFull = document.getElementById('btn_apri_fullscreen_planning');
    const avvisoEl = document.getElementById('avviso_sola_lettura_planning');
    const grid = document.getElementById('planning_grid_content');

    const esito = valutaAccessoDataPlanning(statoAbb, dataQuery);
    if (!contenutoEl || !bloccoEl) return esito;

    if (esito.attesa) {
        contenutoEl.classList.add('hidden');
        bloccoEl.classList.add('hidden');
        if (btnFull) btnFull.classList.add('hidden');
        if (avvisoEl) avvisoEl.classList.add('hidden');
        return esito;
    }

    if (esito.consentito) {
        bloccoEl.classList.add('hidden');
        bloccoEl.innerHTML = '';
        contenutoEl.classList.remove('hidden');
        if (btnFull) btnFull.classList.remove('hidden');

        if (esito.soloLettura) {
            const dataIt = formattaDataAbbonamentoItalia(esito.dataLimite);
            if (avvisoEl) {
                avvisoEl.textContent = `Piano Pro scaduto il ${dataIt}. Archivio consultabile in sola lettura fino a tale data.`;
                avvisoEl.classList.remove('hidden');
            }
        } else if (avvisoEl) {
            avvisoEl.textContent = '';
            avvisoEl.classList.add('hidden');
        }
        return esito;
    }

    document.body.classList.remove('planning-fullscreen');
    planningRenderizzato = false;
    ultimaDataRenderizzataPlanning = '';
    ultimoSoloLetturaPlanning = null;
    contenutoEl.classList.add('hidden');
    if (btnFull) btnFull.classList.add('hidden');
    if (avvisoEl) {
        avvisoEl.textContent = '';
        avvisoEl.classList.add('hidden');
    }
    if (grid) grid.innerHTML = '';

    const dataIt = formattaDataAbbonamentoItalia(esito.dataLimite);
    const msgPersonalizzato = statoAbb.is_titolare === true
        ? `Il Piano Pro è scaduto il ${dataIt}. Le date successive sono bloccate: puoi scorrere indietro per consultare lo storico in sola lettura, oppure rinnovare il Piano Pro.`
        : `Il Piano Pro aziendale è scaduto il ${dataIt}. Le date successive sono bloccate: puoi scorrere indietro per consultare lo storico in sola lettura, oppure contatta il titolare per il rinnovo.`;
    bloccoEl.innerHTML = costruisciHtmlBloccoPro(statoAbb, 'Planning Giornaliero — Piano Pro', msgPersonalizzato);
    bloccoEl.classList.remove('hidden');
    return esito;
}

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
            const esito = valutaAccessoDataPlanning(statoAbbPlanningCorrente, formattaDataIsoLocale(dataPlanningAttuale));
            if (!esito.consentito) return;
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

function renderizzaTabellonePlanning(serviziRange, conducenti, veicoliFlotta, mappaStorico, dataQuery, dataIeri, dataDomani, mantieniPosizione = false, mappaStatiTurni = {}, soloLettura = false) {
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

    righeAutisti.sort((a, b) => {
        const assA = !!ETICHETTE_ASSENZA_TURNI_OPERATIVI[(mappaStatiTurni && mappaStatiTurni[a.codice]) || 'S'];
        const assB = !!ETICHETTE_ASSENZA_TURNI_OPERATIVI[(mappaStatiTurni && mappaStatiTurni[b.codice]) || 'S'];
        if (assA !== assB) return assA ? 1 : -1;
        return String(a.label || '').localeCompare(String(b.label || ''), 'it', { sensitivity: 'base' });
    });

    let primoMinutoGiorno = null;

    righeAutisti.forEach(autista => {
        const statoTurno = (mappaStatiTurni && mappaStatiTurni[autista.codice]) || 'S';
        const etichettaAssenza = ETICHETTE_ASSENZA_TURNI_OPERATIVI[statoTurno] || '';
        const isAssente = !!etichettaAssenza;

        const corseVisibiliAutista = serviziAssegnatiRange
            .filter(s => s.codice_autista_assegnato === autista.codice)
            .map(s => ({ corsa: s, fin: getFinestraContinuitaPlanning(s, dataIeri, dataQuery, dataDomani) }))
            .filter(item => item.fin !== null)
            .sort((a, b) => a.fin.visStart - b.fin.visStart);

        const veicoloFisso = isAssente ? null : (mappaVeicoloFisso[autista.codice] || null);
        const gruppiMezzi = [];

        if (isAssente) {
            gruppiMezzi.push({
                targa: '',
                modello: '',
                etichettaAssenza: etichettaAssenza,
                corse: corseVisibiliAutista
            });
        } else if (veicoloFisso) {
            gruppiMezzi.push({
                targa: veicoloFisso.targa,
                modello: veicoloFisso.modello,
                etichettaAssenza: '',
                corse: corseVisibiliAutista
            });
        } else if (corseVisibiliAutista.length === 0) {
            gruppiMezzi.push({
                targa: '',
                modello: '',
                etichettaAssenza: '',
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
                        etichettaAssenza: '',
                        corse: []
                    });
                }
                mappaGruppiTarga.get(targaCorsa).corse.push(item);
            });
            mappaGruppiTarga.forEach(gruppo => gruppiMezzi.push(gruppo));
        }

        gruppiMezzi.forEach(gruppo => {
            const row = document.createElement('div');
            row.className = 'planning-driver-row' + (gruppo.etichettaAssenza && gruppo.corse.length === 0 ? ' card-dipendente-corrente' : '');

            const testoMezzoSottoNome = gruppo.etichettaAssenza
                ? gruppo.etichettaAssenza
                : (gruppo.targa ? formattaSiglaVeicoloPlanning(gruppo.targa, gruppo.modello) : '');
            const classePlate = gruppo.etichettaAssenza ? 'planning-driver-name' : 'planning-driver-plate';

            const driverCell = document.createElement('div');
            driverCell.className = 'planning-driver-cell';
            driverCell.innerHTML = `
                <div class="planning-driver-name">${autista.label}</div>
                <div class="${classePlate}">${testoMezzoSottoNome}</div>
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

                    const committentePlanTag = (corsa.origine_corsa === 'PROPRIO' && corsa.committente)
                        ? ` • ${corsa.committente.toUpperCase()}`
                        : (corsa.origine_corsa === 'ECCEDENZA' ? ' • ECCEDENZA' : '');
                    const pSintesi = (corsa.partenza_citta || corsa.partenza || '-');
                    const aSintesi = corsa.tipo_servizio === 'DISPOSIZIONE'
                        ? `Disposizione ${corsa.ore || 3}h`
                        : (corsa.arrivo_citta || corsa.arrivo || '-');

                    block.innerHTML = `
                        <div class="planning-shift-top">${corsa.ora_partenza}–${fin.oraFineLabel}${committentePlanTag}</div>
                        <div class="planning-shift-sub">${pSintesi}</div>
                        <div class="planning-shift-sub">${aSintesi}</div>
                    `;

                    if (soloLettura) {
                        block.classList.add('no-click');
                    } else {
                        block.addEventListener('click', () => {
                            document.body.classList.remove('planning-fullscreen');
                            const tabDest = corsa.stato === 'COMPLETATO' ? 'completati' : 'attivi';
                            window.location.href = `calendario_prt.html?data=${encodeURIComponent(corsa.data_partenza)}&tab=${tabDest}&codice=${encodeURIComponent(corsa.codice_prenotazione)}`;
                        });
                    }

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

    const cacheAbb = leggiCachePartner('abbonamento');
    const cachePlan = leggiCachePartner(`plan_${dataQuery}`);

    if (cacheAbb) {
        statoAbbPlanningCorrente = cacheAbb;
        const esitoCache = applicaStatoProPlanning(cacheAbb, dataQuery);
        if (!silenzioso && esitoCache.consentito && cachePlan && Array.isArray(cachePlan.servizi)) {
            const serviziCacheFiltrati = (esitoCache.soloLettura && esitoCache.dataLimite)
                ? cachePlan.servizi.filter(s => !s.data_partenza || s.data_partenza <= esitoCache.dataLimite)
                : cachePlan.servizi;
            renderizzaTabellonePlanning(serviziCacheFiltrati, cachePlan.conducenti || [], cachePlan.veicoli || [], cachePlan.storico || {}, dataQuery, dataIeri, dataDomani, false, cachePlan.statiTurni || {}, esitoCache.soloLettura);
            planningRenderizzato = true;
            ultimaDataRenderizzataPlanning = dataQuery;
            ultimoSoloLetturaPlanning = esitoCache.soloLettura;
        }
    } else {
        applicaStatoProPlanning(null, dataQuery);
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const statoAbb = await recuperaStatoAbbonamentoPartner(true);
        statoAbbPlanningCorrente = statoAbb;
        const esitoLive = applicaStatoProPlanning(statoAbb, dataQuery);
        if (!esitoLive.consentito) return;

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Errore sessione");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");

        const dateRichieste = (esitoLive.soloLettura && esitoLive.dataLimite)
            ? [dataIeri, dataQuery, dataDomani].filter(d => d <= esitoLive.dataLimite)
            : [dataIeri, dataQuery, dataDomani];

        const [resServizi, conducentiDisponibili, tuttiDipRes, prtStoricoRes, flottaRes, statiTurniGiorno] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_partner_assegnato=eq.${contesto.codicePartnerAzienda}&data_partenza=in.(${dateRichieste.join(',')})&order=data_partenza.asc,ora_partenza.asc`, {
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
            }),
            recuperaMappaStatiTurniGiorno(token, contesto.idPartnerAzienda, dataQuery)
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
            storico: mappaStorico,
            statiTurni: statiTurniGiorno
        };

        const serveRender =
            JSON.stringify(nuovoPayload) !== JSON.stringify(cachePlan) ||
            !planningRenderizzato ||
            ultimaDataRenderizzataPlanning !== dataQuery ||
            ultimoSoloLetturaPlanning !== esitoLive.soloLettura;

        if (serveRender) {
            salvaCachePartner(`plan_${dataQuery}`, nuovoPayload);
            const usaMantieni = mantieniPosizione || (planningRenderizzato && ultimaDataRenderizzataPlanning === dataQuery);
            renderizzaTabellonePlanning(servizi, conducentiDisponibili, veicoliFlotta, mappaStorico, dataQuery, dataIeri, dataDomani, usaMantieni, statiTurniGiorno, esitoLive.soloLettura);
            planningRenderizzato = true;
            ultimaDataRenderizzataPlanning = dataQuery;
            ultimoSoloLetturaPlanning = esitoLive.soloLettura;
        }
    } catch (e) {
        if (!cachePlan && !planningRenderizzato) {
            grid.innerHTML = '<div class="msg-lista-errore">Impossibile caricare il planning. Riprova.</div>';
        }
    }
}