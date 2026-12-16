function caricaRiepilogo() {
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    const nomePax = [localStorage.getItem('db_nome_passeggero'), localStorage.getItem('db_cognome_passeggero')].filter(Boolean).join(' ');
    const telPax = localStorage.getItem('db_tel_passeggero');
    const chkReferente = localStorage.getItem('db_chk_referente') === 'true';
    const nomeRef = localStorage.getItem('db_nome_referente');
    const telRef = localStorage.getItem('db_tel_referente');
    
    const tipoServizio = localStorage.getItem('db_tipo_servizio');
    const partenza = localStorage.getItem('db_partenza');
    const arrivo = localStorage.getItem('db_arrivo');
    const itinerario = localStorage.getItem('db_itinerario_previsto');
    
    const chkHub = localStorage.getItem('db_chk_hub') === 'true';
    const infoTrasporto = localStorage.getItem('db_info_trasporto'); 
    const ore = localStorage.getItem('db_ore');
    
    const dataPartenza = localStorage.getItem('db_data_partenza');
    const oraPartenza = localStorage.getItem('db_ora_partenza');
    const pax = localStorage.getItem('db_pax') || '1';
    const grandi = localStorage.getItem('db_grandi') || '0';
    const mano = localStorage.getItem('db_mano') || '0';
    const vetturaCodice = localStorage.getItem('db_vettura');
    const noteServizio = localStorage.getItem('db_note_servizio');
    const prezzoStimato = localStorage.getItem('db_prezzo_stimato');

    const bloccoVuoto = document.getElementById('riepilogo_vuoto');
    const contenitoreDati = document.getElementById('contenitore_dati_riepilogo');

    if (!tipoServizio || !partenza) {
        if (bloccoVuoto) bloccoVuoto.classList.remove('hidden');
        if (contenitoreDati) contenitoreDati.classList.add('hidden');
        return;
    }

    if (bloccoVuoto) bloccoVuoto.classList.add('hidden');
    if (contenitoreDati) contenitoreDati.classList.remove('hidden');

    document.getElementById('view_nome_pax').textContent = nomePax || '-';
    document.getElementById('view_tel_pax').textContent = telPax || '-';

    if (chkReferente) {
        document.getElementById('blocco_view_referente').classList.remove('hidden');
        document.getElementById('view_nome_ref').textContent = nomeRef || '-';
        document.getElementById('view_tel_ref').textContent = telRef || '-';
    }

    if (tipoServizio === 'TRASFERIMENTO') {
        document.getElementById('view_servizio').textContent = dict.opt_tratta;
        document.getElementById('blocco_view_arrivo').classList.remove('hidden');
        document.getElementById('view_arrivo').textContent = arrivo || '-';
        document.getElementById('blocco_view_ore').classList.add('hidden');
        document.getElementById('blocco_view_itinerario').classList.add('hidden');
    } else if (tipoServizio === 'DISPOSIZIONE') {
        document.getElementById('view_servizio').textContent = dict.opt_disposizione;
        document.getElementById('blocco_view_ore').classList.remove('hidden');
        document.getElementById('view_ore').textContent = ore + dict.js_ore;
        document.getElementById('blocco_view_arrivo').classList.add('hidden');
        
        if (itinerario && itinerario.trim() !== '') {
            document.getElementById('blocco_view_itinerario').classList.remove('hidden');
            document.getElementById('view_itinerario').textContent = itinerario;
        }
    }

    let vetturaLeggibile = "-";
    if (vetturaCodice === 'CLASSE_E') vetturaLeggibile = dict.nome_classe_e + "<br>(" + dict.vettura_berlina_comfort + ")";
    if (vetturaCodice === 'CLASSE_S') vetturaLeggibile = dict.nome_classe_s + "<br>(" + dict.vettura_berlina_lusso + ")";
    if (vetturaCodice === 'CLASSE_V') vetturaLeggibile = dict.nome_classe_v + "<br>(" + dict.vettura_van_comfort + ")";
    document.getElementById('view_vettura').innerHTML = vetturaLeggibile;

    let dataFormattata = dataPartenza;
    if (dataPartenza) {
        const parti = dataPartenza.split('-');
        if(parti.length === 3) dataFormattata = `${parti[2]}/${parti[1]}/${parti[0]}`;
    }
    document.getElementById('view_data_ora').textContent = dataFormattata + dict.js_alle_ore + oraPartenza;
    document.getElementById('view_partenza').textContent = partenza || '-';

    if (chkHub) {
        document.getElementById('blocco_view_hub').classList.remove('hidden');
        document.getElementById('view_info_trasporto').textContent = infoTrasporto || '-';
    }

    let testoPax = pax === '1' ? dict.js_pax_singolo : pax + dict.js_pax_plur;
    let testoGrandi = grandi === '1' ? dict.js_val_singola : grandi + dict.js_val_plur;
    let testoMano = mano === '1' ? dict.js_tro_singolo : mano + dict.js_tro_plur;

    document.getElementById('view_carico').innerHTML = `${testoPax}<br>${testoGrandi}<br>${testoMano}`;
    
    const viewNote = document.getElementById('view_note');
    if (noteServizio && noteServizio.trim() !== '') {
        viewNote.textContent = noteServizio;
        viewNote.classList.remove('nota-vuota');
    } else {
        viewNote.textContent = dict.js_nessuna_nota;
        viewNote.classList.add('nota-vuota');
    }

    if (prezzoStimato) {
        let prezzoPulito = prezzoStimato.replace('€', '').trim();
        document.getElementById('view_prezzo').textContent = `${prezzoPulito} €`;
    } else {
        document.getElementById('view_prezzo').textContent = '-';
    }
}

async function confermaPrenotazione() {
    const prezzoStimato = localStorage.getItem('db_prezzo_stimato');
    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];
    const btnConferma = document.getElementById('btn_conferma_prenotazione');
    const btnModifica = document.getElementById('btn_modifica_prenotazione');
    if (btnConferma) btnConferma.disabled = true;
    if (btnModifica) btnModifica.disabled = true;
    
    let prezzoNumero = 0;
    if (prezzoStimato) {
        prezzoNumero = parseFloat(prezzoStimato.replace('€', '').trim()) || 0;
    }

    const urlCompleto = "https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni";
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    await rinnovaSessioneSilenziosa(false);
    const token = localStorage.getItem('driverbutler_auth_token');

    let emailUtente = null;
    let codicePasseggero = null;
    let idUtente = null;
    
    if (token) {
        try {
            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (userRes.ok) {
                const userData = await userRes.json();
                emailUtente = userData.email;
                idUtente = userData.id;
                
                const passRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userData.id}&select=codice_passeggero`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                });
                if (passRes.ok) {
                    const passData = await passRes.json();
                    if (passData && passData.length > 0) {
                        codicePasseggero = passData[0].codice_passeggero;
                    }
                }
            }
        } catch (e) {
            console.error(e);
        }
    }

    const corpoDati = {
        codice_passeggero: codicePasseggero,
        id_passeggero: idUtente,
        nome_passeggero: localStorage.getItem('db_nome_passeggero') || null,
        cognome_passeggero: localStorage.getItem('db_cognome_passeggero') || null,
        tel_passeggero: localStorage.getItem('db_tel_passeggero') || null,
        chk_referente: localStorage.getItem('db_chk_referente') === 'true',
        nome_referente: localStorage.getItem('db_nome_referente') || null,
        tel_referente: localStorage.getItem('db_tel_referente') || null,
        tipo_servizio: localStorage.getItem('db_tipo_servizio') === 'TRASFERIMENTO' ? 'TRANSFER' : (localStorage.getItem('db_tipo_servizio') || null),
        ore: localStorage.getItem('db_tipo_servizio') === 'DISPOSIZIONE' && localStorage.getItem('db_ore') ? parseInt(localStorage.getItem('db_ore')) : null,
        durata_stimata_minuti: localStorage.getItem('db_durata_stimata_minuti') ? parseInt(localStorage.getItem('db_durata_stimata_minuti'), 10) : null,
        partenza: localStorage.getItem('db_partenza') || null,
        partenza_lat: localStorage.getItem('db_partenza_lat') ? parseFloat(localStorage.getItem('db_partenza_lat')) : null,
        partenza_lng: localStorage.getItem('db_partenza_lng') ? parseFloat(localStorage.getItem('db_partenza_lng')) : null,
        partenza_citta: localStorage.getItem('db_partenza_citta') || null,
        partenza_via: localStorage.getItem('db_partenza_via') || null,
        arrivo: localStorage.getItem('db_tipo_servizio') === 'TRASFERIMENTO' ? (localStorage.getItem('db_arrivo') || null) : null,
        arrivo_lat: localStorage.getItem('db_arrivo_lat') ? parseFloat(localStorage.getItem('db_arrivo_lat')) : null,
        arrivo_lng: localStorage.getItem('db_arrivo_lng') ? parseFloat(localStorage.getItem('db_arrivo_lng')) : null,
        arrivo_citta: localStorage.getItem('db_arrivo_citta') || null,
        arrivo_via: localStorage.getItem('db_arrivo_via') || null,
        itinerario_previsto: localStorage.getItem('db_tipo_servizio') === 'DISPOSIZIONE' ? (localStorage.getItem('db_itinerario_previsto') || null) : null,
        chk_hub: localStorage.getItem('db_chk_hub') === 'true',
        info_trasporto: localStorage.getItem('db_info_trasporto') || null,
        data_partenza: localStorage.getItem('db_data_partenza') || null,
        ora_partenza: localStorage.getItem('db_ora_partenza') || null,
        passeggeri: localStorage.getItem('db_pax') ? parseInt(localStorage.getItem('db_pax')) : null,
        bagagli_grandi: localStorage.getItem('db_grandi') ? parseInt(localStorage.getItem('db_grandi')) : null,
        bagagli_mano: localStorage.getItem('db_mano') ? parseInt(localStorage.getItem('db_mano')) : null,
        vettura_selezionata: localStorage.getItem('db_vettura') ? localStorage.getItem('db_vettura').replace('_', ' ') : null,
        note_servizio: localStorage.getItem('db_note_servizio') || null,
        prezzo_totale: prezzoNumero,
        email_cliente: emailUtente,
        stripe_payment_intent_id: null,
        termini_accettati: null
    };

    try {
        const resCopertura = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_partner_idonei", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                p_partenza_lat: corpoDati.partenza_lat,
                p_partenza_lng: corpoDati.partenza_lng,
                p_arrivo_lat: corpoDati.arrivo_lat,
                p_arrivo_lng: corpoDati.arrivo_lng,
                p_vettura: corpoDati.vettura_selezionata,
                p_passeggeri: corpoDati.passeggeri || 1
            })
        });

        if (!resCopertura.ok) {
            throw new Error("Errore verifica copertura");
        }

        const partnerIdonei = await resCopertura.json();

        if (!partnerIdonei || partnerIdonei.length === 0) {
            const chiaviDaCancellare = [
                'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
                'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
                'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
                'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
                'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
            ];
            chiaviDaCancellare.forEach(chiave => localStorage.removeItem(chiave));

            Object.keys(localStorage).forEach(key => {
                if (key.includes('draft_prenotazione.html')) {
                    localStorage.removeItem(key);
                }
            });

            mostraUiNessunaCopertura('body');

            document.getElementById('btn_chiudi_nessuna_copertura').onclick = function() {
                window.location.href = 'dashboard.html';
            };
            return;
        }

        const risposta = await fetch(urlCompleto, {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            },
            body: JSON.stringify(corpoDati)
        });

        if (!risposta.ok) {
            throw new Error("Errore nel salvataggio");
        }

        const datiSalvati = await risposta.json();
        const codiceGenerato = datiSalvati[0].codice_prenotazione;
        
        const chiaviDaCancellare = [
            'db_nome_passeggero', 'db_cognome_passeggero', 'db_tel_passeggero', 'db_chk_referente', 'db_nome_referente',
            'db_tel_referente', 'db_tipo_servizio', 'db_partenza', 'db_partenza_lat', 'db_partenza_lng', 'db_partenza_citta', 'db_partenza_via',
            'db_arrivo', 'db_arrivo_lat', 'db_arrivo_lng', 'db_arrivo_citta', 'db_arrivo_via', 'db_itinerario_previsto',
            'db_chk_hub', 'db_info_trasporto', 'db_ore', 'db_data_partenza', 'db_ora_partenza',
            'db_pax', 'db_grandi', 'db_mano', 'db_vettura', 'db_note_servizio', 'db_prezzo_stimato', 'db_prezzo_stripe'
        ];
        chiaviDaCancellare.forEach(chiave => localStorage.removeItem(chiave));

        Object.keys(localStorage).forEach(key => {
            if (key.includes('draft_prenotazione.html')) {
                localStorage.removeItem(key);
            }
        });

        mostraUiPrenotazioneOk('body', codiceGenerato);
        
        document.getElementById('btn_chiudi_conferma').onclick = function() {
            window.location.href = 'dashboard.html';
        };

    } catch (errore) {
        mostraUiPrenotazioneErrore('body');
        
        document.getElementById('btn_riprova_errore').onclick = function() {
            window.location.reload();
        };
    }
}