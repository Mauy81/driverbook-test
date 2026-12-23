let dataCalendarioAttuale = new Date();
let schedaCalendarioAttiva = 'attivi';
let codiceCorsaTargetCalendario = null;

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

function apriModaleContattoCedenteCal(telefono) {
    const telPulito = String(telefono || '').replace(/\s+/g, '');
    const waNumero = telPulito.replace(/[^0-9]/g, '');

    let overlay = document.getElementById('modale_contatto_cedente_cal');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_contatto_cedente_cal';
        overlay.className = 'modale-overlay';
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div class="modale-box">
            <h3 class="modale-titolo">Contatta Partner Cedente</h3>
            <p class="modale-testo">Scegli come vuoi contattare il numero:</p>
            <div class="modale-bottoni-container">
                <a href="tel:${telPulito}" id="btn_chiama_ced_cal" class="btn-modale-bianco btn-modale-link">Chiama</a>
                <a href="https://wa.me/${waNumero}" target="_blank" rel="noopener noreferrer" id="btn_wa_ced_cal" class="btn-modale-bianco btn-modale-link">WhatsApp</a>
            </div>
        </div>
    `;

    overlay.classList.remove('hidden');

    overlay.onclick = function(e) {
        if (e.target === overlay) {
            overlay.classList.add('hidden');
        }
    };

    document.getElementById('btn_chiama_ced_cal').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_wa_ced_cal').onclick = function() {
        overlay.classList.add('hidden');
    };
}

function renderizzaElencoCalendario(contenitore, serviziTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti = {}, veicoliFlotta = [], statiTurniGiorno = {}, mappaContattiEcc = {}) {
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
                renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli, statiTurniGiorno, mappaContattiEcc);
            };
        }
        if (btnCalCompletati) {
            btnCalCompletati.onclick = function() {
                this.blur();
                schedaCalendarioAttiva = 'completati';
                renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli, statiTurniGiorno, mappaContattiEcc);
            };
        }
        if (btnCalAnnullati) {
            btnCalAnnullati.onclick = function() {
                this.blur();
                schedaCalendarioAttiva = 'annullati';
                renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli, statiTurniGiorno, mappaContattiEcc);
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

    const isAutistaAssenteOggi = (codice) => {
        if (!codice) return false;
        const st = (statiTurniGiorno && statiTurniGiorno[codice]) || 'S';
        return !!ETICHETTE_ASSENZA_TURNI_OPERATIVI[st];
    };

    const conducentiInServizio = (conducentiDisponibili || []).filter(c => !isAutistaAssenteOggi(c.codice));

    const getConducenteFissoAttivoVeicolo = (v) => {
        if (!v || !v.codice_conducente_fisso) return null;
        if (isAutistaAssenteOggi(v.codice_conducente_fisso)) return null;
        return conducentiInServizio.find(c => c.codice === v.codice_conducente_fisso) || null;
    };

    const mappaVeicoloPerAutistaFisso = {};
    listaVeicoli.forEach(v => {
        if (v.disponibile === false || v.sospeso_piano === true) return;
        const condFissoAttivo = getConducenteFissoAttivoVeicolo(v);
        if (condFissoAttivo) {
            mappaVeicoloPerAutistaFisso[condFissoAttivo.codice] = v;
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

        const isProprio = servizio.origine_corsa === 'PROPRIO';
        const isEccedenza = servizio.origine_corsa === 'ECCEDENZA';
        const committenteTag = isProprio && servizio.committente
            ? ` • ${servizio.committente.toUpperCase()}`
            : (isEccedenza ? ' • ECCEDENZA' : '');
        const tipoServizioStr = servizio.tipo_servizio === 'TRANSFER' ? 'TRANSFER' : 'DISPOSIZIONE';
        const vetturaPulita = servizio.vettura_selezionata || '';
        const spanIntestazione = clone.querySelector('[data-bind="intestazione_unificata"]');
        spanIntestazione.textContent = `${servizio.ora_partenza} (fine ${oraFineCorrente}) - ${tipoServizioStr} - ${vetturaPulita}${committenteTag}`;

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
            badgeStato.classList.add('cal-stato-da-assegnare');
        } else {
            badgeStato.textContent = 'DA ASSEGNARE';
            badgeStato.classList.add('cal-stato-da-assegnare');
        }

        let stringaPartenza = (servizio.partenza_citta && servizio.partenza_via) ? `${servizio.partenza_citta}, ${servizio.partenza_via}` : (servizio.partenza || '-');
        clone.querySelector('[data-bind="partenza_sintesi"]').textContent = stringaPartenza;

        if (servizio.tipo_servizio === 'TRANSFER' || servizio.arrivo) {
            let stringaArrivo = (servizio.arrivo_citta && servizio.arrivo_via) ? `${servizio.arrivo_citta}, ${servizio.arrivo_via}` : (servizio.arrivo || '-');
            clone.querySelector('[data-bind="arrivo_sintesi"]').textContent = stringaArrivo;
            clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]').classList.remove('hidden');
        }

        if (isProprio && servizio.committente) {
            const bloccoComm = clone.querySelector('[data-bind-container="committente_block"]');
            const elComm = clone.querySelector('[data-bind="committente_cal"]');
            if (bloccoComm) bloccoComm.classList.remove('hidden');
            if (elComm) elComm.textContent = servizio.committente;
        }

        if (isEccedenza) {
            const contattoCed = mappaContattiEcc ? mappaContattiEcc[servizio.codice_prenotazione] : null;
            if (contattoCed) {
                const bloccoCed = clone.querySelector('[data-bind-container="cedente_ecc_block"]');
                if (bloccoCed) bloccoCed.classList.remove('hidden');
                clone.querySelector('[data-bind="cedente_ragione_sociale"]').textContent = contattoCed.ragione_sociale || '-';
                clone.querySelector('[data-bind="cedente_referente"]').textContent = contattoCed.nome_referente || '-';

                const spanTelCed = clone.querySelector('[data-bind="cedente_telefono"]');
                if (contattoCed.telefono) {
                    spanTelCed.textContent = contattoCed.telefono;
                    spanTelCed.classList.add('link-navigatore');
                    spanTelCed.onclick = function(e) {
                        e.stopPropagation();
                        apriModaleContattoCedenteCal(contattoCed.telefono);
                    };
                } else {
                    spanTelCed.textContent = '-';
                }

                const spanEmailCed = clone.querySelector('[data-bind="cedente_email"]');
                if (contattoCed.email) {
                    spanEmailCed.textContent = contattoCed.email;
                    spanEmailCed.classList.add('link-navigatore');
                    spanEmailCed.onclick = function(e) {
                        e.stopPropagation();
                        window.location.href = `mailto:${contattoCed.email}`;
                    };
                } else {
                    spanEmailCed.textContent = '-';
                }
            }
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
            
        const haPrezzo = servizio.prezzo_totale !== null && servizio.prezzo_totale !== undefined;
        const importoFormattato = haPrezzo ? Number(servizio.prezzo_totale).toFixed(2).replace('.', ',') : '0,00';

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
            const rowPrezzo = clone.querySelector('[data-bind-container="prezzo_dettaglio_row"]');
            if (isEccedenza) {
                const bloccoEco = clone.querySelector('[data-bind-container="ecc_economico_block"]');
                if (bloccoEco) bloccoEco.classList.remove('hidden');
                const isIncassoBordo = servizio.ecc_modalita_pagamento === 'INCASSO_BORDO';
                clone.querySelector('[data-bind="ecc_cal_modalita"]').textContent = isIncassoBordo ? 'Incasso a bordo' : 'Già pagato (nessun incasso a bordo)';
                clone.querySelector('[data-bind="ecc_cal_compenso"]').textContent = `${importoFormattato} €`;

                if (isIncassoBordo && servizio.ecc_incasso_bordo !== null && servizio.ecc_incasso_bordo !== undefined) {
                    const incassoNum = Number(servizio.ecc_incasso_bordo);
                    const compensoNum = Number(servizio.prezzo_totale || 0);
                    const diffNum = Math.round((incassoNum - compensoNum) * 100) / 100;

                    clone.querySelector('[data-bind-container="ecc_cal_incasso_row"]').classList.remove('hidden');
                    clone.querySelector('[data-bind="ecc_cal_incasso"]').textContent = `${incassoNum.toFixed(2).replace('.', ',')} €`;

                    clone.querySelector('[data-bind-container="ecc_cal_differenza_row"]').classList.remove('hidden');
                    clone.querySelector('[data-bind="ecc_cal_differenza"]').textContent = `${diffNum.toFixed(2).replace('.', ',')} €`;
                }

                if (servizio.ecc_termini_pagamento) {
                    clone.querySelector('[data-bind-container="ecc_cal_termini_row"]').classList.remove('hidden');
                    clone.querySelector('[data-bind="ecc_cal_termini"]').textContent = servizio.ecc_termini_pagamento;
                }

                if (rowPrezzo) rowPrezzo.classList.add('hidden');
            } else if (isProprio && !haPrezzo) {
                if (rowPrezzo) rowPrezzo.classList.add('hidden');
            } else {
                clone.querySelector('[data-bind="prezzo_dettaglio"]').textContent = `${importoFormattato} €`;
            }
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
                    spanIntestazione.textContent = `${servizio.ora_partenza} (fine ${oraFinePulita}) - ${tipoServizioStr} - ${vetturaPulita}${committenteTag}`;
                    aggiornaTestoCuscinetto(oraFinePulita);
                    salvaCachePartner(`cal_${dataQuery}`, {
                        servizi: listaTotali,
                        conducenti: conducentiDisponibili,
                        storico: mappaStoricoConducenti,
                        veicoli: listaVeicoli,
                        statiTurni: statiTurniGiorno,
                        contattiEcc: mappaContattiEcc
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

            const conducentiCompatibili = conducentiInServizio.filter(c => {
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
                    const condFisso = getConducenteFissoAttivoVeicolo(v);
                    const infoFisso = condFisso ? ` (Fisso: ${condFisso.label})` : '';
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
                        veicoli: listaVeicoli,
                        statiTurni: statiTurniGiorno,
                        contattiEcc: mappaContattiEcc
                    });
                    renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli, statiTurniGiorno, mappaContattiEcc);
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
                        veicoli: listaVeicoli,
                        statiTurni: statiTurniGiorno,
                        contattiEcc: mappaContattiEcc
                    });
                    renderizzaElencoCalendario(contenitore, listaTotali, conducentiDisponibili, dataQuery, token, chiaveAnon, mappaStoricoConducenti, listaVeicoli, statiTurniGiorno, mappaContattiEcc);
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

                const condFisso = getConducenteFissoAttivoVeicolo(veicoloScelto);
                if (condFisso) {
                    selectAutista.value = condFisso.codice;
                    eseguiConControlloConflitto(veicoloScelto.targa, veicoloScelto.modello, condFisso.codice, condFisso.id_dipendente, rollback);
                } else {
                    const autistaAttuale = conducentiInServizio.find(c => c.codice === selectAutista.value && !mappaVeicoloPerAutistaFisso[c.codice]);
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
                const conducenteScelto = conducentiInServizio.find(c => c.codice === this.value);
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
                    const veicoloAttuale = veicoliCompatibili.find(v => v.targa === selectVeicolo.value && !getConducenteFissoAttivoVeicolo(v));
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
            renderizzaElencoCalendario(contenitore, cacheCal.servizi, cacheCal.conducenti || [], dataQuery, localStorage.getItem('driverbutler_auth_token'), chiaveAnon, cacheCal.storico || {}, cacheCal.veicoli || [], cacheCal.statiTurni || {}, cacheCal.contattiEcc || {});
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

        const [res, conducentiDisponibili, tuttiDipRes, prtStoricoRes, flottaRes, statiTurniGiorno, pianiUsciteRes, statoAbb] = await Promise.all([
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
            }),
            recuperaMappaStatiTurniGiorno(token, contesto.idPartnerAzienda, dataQuery),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${contesto.idPartnerAzienda}&tipo=eq.REALE&data_decorrenza=lte.${encodeURIComponent(dataQuery)}&select=data_decorrenza,targhe_veicoli_uscenti`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            recuperaStatoAbbonamentoPartner(true)
        ]);
        
        if (!res.ok) throw new Error("Errore recupero prenotazioni");
        const serviziRaw = await res.json();
        const tuttiDip = tuttiDipRes.ok ? await tuttiDipRes.json() : [];
        const prtStorico = prtStoricoRes.ok ? await prtStoricoRes.json() : [];
        const veicoliFlottaRaw = flottaRes.ok ? await flottaRes.json() : [];
        const pianiUscite = pianiUsciteRes.ok ? await pianiUsciteRes.json() : [];

        const proAttivo = !(statoAbb && statoAbb.pro_attivo === false);
        const dataLimitePro = (!proAttivo && statoAbb && statoAbb.data_scadenza_italia)
            ? String(statoAbb.data_scadenza_italia).slice(0, 10)
            : '';

        const servizi = (!proAttivo && dataLimitePro && dataQuery > dataLimitePro)
            ? (serviziRaw || []).filter(s => s.origine_corsa !== 'PROPRIO')
            : serviziRaw;

        const conducentiOperativi = proAttivo
            ? conducentiDisponibili
            : (conducentiDisponibili || []).filter(c => c.tipo === 'partner');

        const statiTurniEffettivi = proAttivo ? statiTurniGiorno : {};

        const setTargheProgrammateFuoriServizio = new Set();
        (pianiUscite || []).forEach(p => {
            if (Array.isArray(p.targhe_veicoli_uscenti)) {
                p.targhe_veicoli_uscenti.forEach(t => {
                    if (t) setTargheProgrammateFuoriServizio.add(t);
                });
            }
        });

        const veicoliFlotta = veicoliFlottaRaw.map(v =>
            setTargheProgrammateFuoriServizio.has(v.targa)
                ? { ...v, disponibile: false, codice_conducente_fisso: null, id_conducente_fisso: null }
                : v
        );

        const mappaStoricoConducenti = {};
        tuttiDip.forEach(d => {
            mappaStoricoConducenti[d.codice_dipendente] = `${d.cognome || ''} ${d.nome || ''}`.trim() || d.codice_dipendente;
        });
        if (prtStorico.length > 0) {
            const p = prtStorico[0];
            mappaStoricoConducenti[p.codice_partner] = `${p.cognome || ''} ${p.nome || ''}`.trim() || p.codice_partner;
        }

        const codiciEccCal = (servizi || [])
            .filter(s => s.origine_corsa === 'ECCEDENZA' && s.codice_prenotazione)
            .map(s => s.codice_prenotazione);

        let mappaContattiEcc = {};
        if (codiciEccCal.length > 0) {
            const contattiEccRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_contatti_eccedenze", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ p_codici: codiciEccCal })
            });
            if (contattiEccRes.ok) {
                const rowsContattiEcc = await contattiEccRes.json();
                (rowsContattiEcc || []).forEach(c => {
                    if (c && c.codice_prenotazione) {
                        mappaContattiEcc[c.codice_prenotazione] = c;
                    }
                });
            }
        }

        const nuovoPayloadCal = {
            servizi: servizi,
            conducenti: conducentiOperativi,
            storico: mappaStoricoConducenti,
            veicoli: veicoliFlotta,
            statiTurni: statiTurniEffettivi,
            contattiEcc: mappaContattiEcc,
            pro_attivo: proAttivo
        };

        if (JSON.stringify(nuovoPayloadCal) !== JSON.stringify(cacheCal)) {
            salvaCachePartner(`cal_${dataQuery}`, nuovoPayloadCal);
            renderizzaElencoCalendario(contenitore, servizi, conducentiOperativi, dataQuery, token, chiaveAnon, mappaStoricoConducenti, veicoliFlotta, statiTurniEffettivi, mappaContattiEcc);
        }
        
    } catch (errore) {
        if (!cacheCal) {
            contenitore.innerHTML = '<div class="msg-errore-viaggi">Impossibile caricare i servizi. Riprova.</div>';
        }
    }
}