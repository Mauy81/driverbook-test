let modoFiltroBacheca = 'tutte';
let dataBachecaAttuale = new Date();
let ultimoSnapshotBacheca = null;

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
            sa: v.scadenza_attesa || null,
            orig: v.origine_corsa || 'DRIVERBUTLER',
            mp: v.ecc_modalita_pagamento || null,
            tp: v.ecc_termini_pagamento || null,
            pt: v.partenza || null,
            ar: v.arrivo || null,
            nt: v.note_servizio || null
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

        const isEccedenza = viaggio.origine_corsa === 'ECCEDENZA';
        const prezzoNum = Number(viaggio.prezzo_totale || 0);
        const badgeEcc = clone.querySelector('[data-bind="badge_eccedenza"]');
        if (badgeEcc && isEccedenza) {
            badgeEcc.classList.remove('hidden');
        }

        clone.querySelector('[data-bind="prezzo"]').textContent = `${prezzoNum.toFixed(2).replace('.', ',')} €`;
        clone.querySelector('[data-bind="tipo_vettura"]').textContent = `${tipoServizioLeggibile} - ${vetturaPulita}`;

        let stringaPartenza = (viaggio.partenza_citta && viaggio.partenza_via) ? `${viaggio.partenza_citta}, ${viaggio.partenza_via}` : viaggio.partenza;
        clone.querySelector('[data-bind="partenza_sintesi"]').textContent = stringaPartenza;
        
        if (viaggio.tipo_servizio === 'TRANSFER' || viaggio.arrivo) {
            let stringaArrivo = (viaggio.arrivo_citta && viaggio.arrivo_via) ? `${viaggio.arrivo_citta}, ${viaggio.arrivo_via}` : (viaggio.arrivo || '-');
            clone.querySelector('[data-bind="arrivo_sintesi"]').textContent = stringaArrivo;
            clone.querySelector('[data-bind-container="arrivo_sintesi_riga"]').classList.remove('hidden');
        }

        if (isEccedenza) {
            const paxBlock = clone.querySelector('[data-bind-container="passeggero_block"]');
            if (paxBlock) paxBlock.classList.add('hidden');
            const eccBlock = clone.querySelector('[data-bind-container="eccedenza_info_block"]');
            if (eccBlock) eccBlock.classList.remove('hidden');
            clone.querySelector('[data-bind="ecc_modalita_pagamento"]').textContent = viaggio.ecc_modalita_pagamento === 'INCASSO_BORDO'
                ? 'Incasso a bordo'
                : 'Già pagato (nessun incasso a bordo)';
            if (viaggio.ecc_termini_pagamento) {
                clone.querySelector('[data-bind-container="ecc_termini_block"]').classList.remove('hidden');
                clone.querySelector('[data-bind="ecc_termini_pagamento"]').textContent = viaggio.ecc_termini_pagamento;
            }
        } else {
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

        if (viaggio.tipo_servizio === 'TRANSFER' || viaggio.arrivo) {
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
        }
        if (viaggio.tipo_servizio !== 'TRANSFER') {
            clone.querySelector('[data-bind-container="itinerario_previsto_block"]').classList.remove('hidden');
            clone.querySelector('[data-bind="itinerario_previsto"]').textContent = viaggio.itinerario_previsto || '-';
        }

        if (!isEccedenza && viaggio.chk_hub && viaggio.info_trasporto) {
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
        clone.querySelector('[data-bind="prezzo_dettaglio"]').textContent = `${prezzoNum.toFixed(2).replace('.', ',')} €`;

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
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_prenotazione=eq.${encodeURIComponent(codice)}&select=vettura_selezionata,passeggeri,origine_corsa,data_partenza`, {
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

        try {
            const userIdCache = localStorage.getItem('driverbutler_last_user');
            if (userIdCache && corsaInfo && corsaInfo.data_partenza) {
                localStorage.removeItem(`prt_cache_${userIdCache}_cal_${corsaInfo.data_partenza}`);
                localStorage.removeItem(`prt_cache_${userIdCache}_plan_${corsaInfo.data_partenza}`);
                localStorage.removeItem(`prt_cache_${userIdCache}_ms_${corsaInfo.data_partenza}`);
            }
        } catch (e) {}

        const msgEsitoAcc = (corsaInfo && corsaInfo.origine_corsa === 'ECCEDENZA')
            ? "Eccedenza acquisita con successo. Nel Calendario Servizi trovi ora i dati del passeggero, i contatti del partner cedente e il riepilogo economico completo."
            : "Ti è stato assegnato con successo, lo trovi nel calendario servizi.";
        mostraModaleEsito("Servizio acquisito", msgEsitoAcc);
        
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