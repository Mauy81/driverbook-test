const MODALITA_TEST_STRIPE_ABB = true;
let statoAbbonamentoPagina = null;
let pianoSelezionatoUI = 'ANNUALE';
let snapshotAbbonamentoRender = '';

document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('card_abbonamento')) return;
    inizializzaPaginaAbbonamento();
});

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && document.getElementById('card_abbonamento')) {
        caricaPaginaAbbonamento(true);
    }
});

function inizializzaPaginaAbbonamento() {
    const optMensile = document.getElementById('opt_piano_mensile');
    const optAnnuale = document.getElementById('opt_piano_annuale');
    const btnAzione = document.getElementById('btn_azione_principale_abb');
    const btnProva90 = document.getElementById('btn_test_prova_90');
    const btnScade5 = document.getElementById('btn_test_scadenza_5');
    const btnScaduto = document.getElementById('btn_test_scaduto');

    if (optMensile) {
        optMensile.addEventListener('click', () => selezionaPianoUI('MENSILE'));
    }
    if (optAnnuale) {
        optAnnuale.addEventListener('click', () => selezionaPianoUI('ANNUALE'));
    }
    if (btnAzione) {
        btnAzione.addEventListener('click', gestisciClickAzionePrincipaleAbb);
    }
    if (btnProva90) {
        btnProva90.addEventListener('click', () => simulaStatoTestAbbonamento('PROVA_90'));
    }
    if (btnScade5) {
        btnScade5.addEventListener('click', () => simulaStatoTestAbbonamento('SCADE_5'));
    }
    if (btnScaduto) {
        btnScaduto.addEventListener('click', () => simulaStatoTestAbbonamento('SCADUTO'));
    }

    const boxTest = document.getElementById('box_test_abbonamento');
    if (boxTest && !MODALITA_TEST_STRIPE_ABB) {
        boxTest.classList.add('hidden');
    }

    const paramsUrl = new URLSearchParams(window.location.search);
    const esitoStripe = paramsUrl.get('esito');
    if (esitoStripe === 'ok') {
        svuotaCacheOperativaDaAbbonamento();
        mostraMessaggioBottone('msg_stato_abb', 'Pagamento confermato! Aggiornamento stato in corso...', 'neutro');
        window.history.replaceState({}, document.title, window.location.pathname);
    } else if (esitoStripe === 'annullato') {
        mostraMessaggioBottone('msg_stato_abb', 'Operazione annullata. Nessun addebito effettuato.', 'neutro');
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    caricaPaginaAbbonamento(false);
}

function selezionaPianoUI(piano) {
    pianoSelezionatoUI = piano === 'MENSILE' ? 'MENSILE' : 'ANNUALE';
    const optMensile = document.getElementById('opt_piano_mensile');
    const optAnnuale = document.getElementById('opt_piano_annuale');

    if (optMensile) optMensile.classList.toggle('selezionato', pianoSelezionatoUI === 'MENSILE');
    if (optAnnuale) optAnnuale.classList.toggle('selezionato', pianoSelezionatoUI === 'ANNUALE');

    nascondiMessaggioBottone('msg_stato_abb');
    aggiornaTestoBottonePrincipaleAbb();
}

function applicaStatoAbbonamentoUI(dati) {
    const loadingEl = document.getElementById('msg_abb_loading');
    const boxSoloTit = document.getElementById('box_abb_solo_titolare');
    const contenitore = document.getElementById('contenitore_abbonamento');

    if (!dati) return;

    const nuovoSnapshot = JSON.stringify(dati);
    if (nuovoSnapshot === snapshotAbbonamentoRender) return;
    snapshotAbbonamentoRender = nuovoSnapshot;
    statoAbbonamentoPagina = dati;

    if (loadingEl) loadingEl.classList.add('hidden');

    if (dati.is_titolare !== true) {
        if (contenitore) contenitore.classList.add('hidden');
        if (boxSoloTit) boxSoloTit.classList.remove('hidden');
        return;
    }

    if (boxSoloTit) boxSoloTit.classList.add('hidden');
    if (contenitore) contenitore.classList.remove('hidden');

    if (dati.abbonamento_piano === 'MENSILE' || dati.abbonamento_piano === 'ANNUALE') {
        pianoSelezionatoUI = dati.abbonamento_piano;
    }

    const optMensile = document.getElementById('opt_piano_mensile');
    const optAnnuale = document.getElementById('opt_piano_annuale');
    if (optMensile) optMensile.classList.toggle('selezionato', pianoSelezionatoUI === 'MENSILE');
    if (optAnnuale) optAnnuale.classList.toggle('selezionato', pianoSelezionatoUI === 'ANNUALE');

    const badgeStato = document.getElementById('abb_badge_stato');
    const valPiano = document.getElementById('abb_val_piano');
    const valScadenza = document.getElementById('abb_val_scadenza');
    const valGiorni = document.getElementById('abb_val_giorni');
    const valRinnovo = document.getElementById('abb_val_rinnovo');
    const notaStato = document.getElementById('abb_nota_stato');

    const dataScadFormattata = formattaDataAbbonamentoItalia(dati.data_scadenza_italia);
    const giorni = Number(dati.giorni_rimanenti || 0);

    if (badgeStato) {
        badgeStato.classList.remove('testo-rosso');
        if (dati.pro_attivo && dati.abbonamento_stato === 'PROVA') {
            badgeStato.textContent = 'PROVA GRATUITA ATTIVA';
        } else if (dati.pro_attivo && dati.abbonamento_stato === 'ATTIVO') {
            badgeStato.textContent = 'PIANO PRO ATTIVO';
        } else {
            badgeStato.textContent = 'PIANO PRO SCADUTO';
            badgeStato.classList.add('testo-rosso');
        }
    }

    if (valPiano) {
        if (dati.abbonamento_stato === 'PROVA' && dati.pro_attivo) {
            valPiano.textContent = 'Prova Gratuita 90 Giorni';
        } else if (dati.abbonamento_piano === 'MENSILE') {
            valPiano.textContent = 'Mensile (69 € + IVA / mese)';
        } else if (dati.abbonamento_piano === 'ANNUALE') {
            valPiano.textContent = 'Annuale (690 € + IVA / anno)';
        } else {
            valPiano.textContent = 'Piano Gratuito Base';
        }
    }

    if (valScadenza) {
        valScadenza.textContent = dataScadFormattata;
    }

    if (valGiorni) {
        if (!dati.pro_attivo) {
            valGiorni.textContent = 'Scaduto';
        } else if (giorni === 1) {
            valGiorni.textContent = '1 giorno';
        } else {
            valGiorni.textContent = `${giorni} giorni`;
        }
    }

    if (valRinnovo) {
        if (dati.pro_attivo && dati.abbonamento_stato === 'ATTIVO' && dati.abbonamento_rinnovo_auto === true) {
            valRinnovo.textContent = 'Attivo';
        } else {
            valRinnovo.textContent = 'Non attivo';
        }
    }

    if (notaStato) {
        if (!dati.pro_attivo) {
            notaStato.textContent = 'I tuoi dati storici non sono stati cancellati. Rinnova il Piano Pro per sbloccare subito Planning, Servizi Extra, Turni, Dipendenti e la flotta oltre i 2 mezzi.';
            notaStato.classList.remove('hidden');
        } else if (dati.abbonamento_stato === 'ATTIVO' && dati.abbonamento_rinnovo_auto === false) {
            notaStato.textContent = `Hai disattivato il rinnovo automatico. Il Piano Pro resterà attivo fino al ${dataScadFormattata}, poi passerai al piano gratuito senza perdere i dati.`;
            notaStato.classList.remove('hidden');
        } else if (dati.abbonamento_stato === 'PROVA' && giorni <= 10) {
            notaStato.textContent = `La tua prova gratuita scade il ${dataScadFormattata}. Attiva ora il Piano Pro per continuare a lavorare senza interruzioni.`;
            notaStato.classList.remove('hidden');
        } else {
            notaStato.textContent = '';
            notaStato.classList.add('hidden');
        }
    }

    aggiornaTestoBottonePrincipaleAbb();
}

function aggiornaTestoBottonePrincipaleAbb() {
    const btn = document.getElementById('btn_azione_principale_abb');
    if (!btn || !statoAbbonamentoPagina) return;

    const d = statoAbbonamentoPagina;
    const isAttivoPagante = d.pro_attivo && d.abbonamento_stato === 'ATTIVO';

    if (!isAttivoPagante) {
        btn.textContent = pianoSelezionatoUI === 'ANNUALE' ? 'ATTIVA PRO ANNUALE' : 'ATTIVA PRO MENSILE';
        return;
    }

    if (d.abbonamento_piano !== pianoSelezionatoUI) {
        btn.textContent = pianoSelezionatoUI === 'ANNUALE' ? 'PASSA A PRO ANNUALE' : 'PASSA A PRO MENSILE';
        return;
    }

    if (d.abbonamento_rinnovo_auto === true) {
        btn.textContent = 'DISATTIVA RINNOVO';
    } else {
        btn.textContent = 'RIATTIVA RINNOVO';
    }
}

async function caricaPaginaAbbonamento(silenzioso = false) {
    const loadingEl = document.getElementById('msg_abb_loading');

    const cacheAbb = leggiCachePartner('abbonamento');
    if (cacheAbb) {
        applicaStatoAbbonamentoUI(cacheAbb);
    } else if (!silenzioso && loadingEl) {
        loadingEl.textContent = 'Verifica abbonamento in corso...';
        loadingEl.classList.remove('hidden', 'msg-errore');
    }

    const datiFreschi = await recuperaStatoAbbonamentoPartner(true);
    if (datiFreschi) {
        applicaStatoAbbonamentoUI(datiFreschi);
    } else if (!cacheAbb && loadingEl) {
        loadingEl.textContent = 'Impossibile caricare i dati dell\'abbonamento. Verifica la connessione e riprova.';
        loadingEl.classList.add('msg-errore');
        loadingEl.classList.remove('hidden');
    }
}

function apriModaleConfermaAbb(titolo, testo, onConferma) {
    const overlay = document.getElementById('modale_conferma_abb');
    const titoloEl = document.getElementById('titolo_modale_abb');
    const testoEl = document.getElementById('testo_modale_abb');
    const btnNo = document.getElementById('btn_modale_abb_no');
    const btnSi = document.getElementById('btn_modale_abb_si');

    if (!overlay || !btnNo || !btnSi) return;

    if (titoloEl) titoloEl.textContent = titolo;
    if (testoEl) testoEl.textContent = testo;
    overlay.classList.remove('hidden');

    btnNo.onclick = () => {
        overlay.classList.add('hidden');
    };

    btnSi.onclick = () => {
        overlay.classList.add('hidden');
        if (typeof onConferma === 'function') onConferma();
    };
}

function calcolaNuovaScadenzaIso(giorniDaAggiungere) {
    const dt = new Date();
    dt.setDate(dt.getDate() + giorniDaAggiungere);
    return dt.toISOString();
}

async function aggiornaCampiAbbonamentoPartner(campiPatch, messaggioSuccesso) {
    const btnPrincipale = document.getElementById('btn_azione_principale_abb');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    nascondiMessaggioBottone('msg_stato_abb');
    if (btnPrincipale) btnPrincipale.disabled = true;
    mostraMessaggioBottone('msg_stato_abb', 'Aggiornamento in corso...', 'neutro');

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token || !statoAbbonamentoPagina || !statoAbbonamentoPagina.id_partner) {
            throw new Error('Sessione non valida');
        }

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${statoAbbonamentoPagina.id_partner}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify(campiPatch)
        });

        if (!res.ok) {
            throw new Error('Errore aggiornamento abbonamento');
        }

        svuotaCacheOperativaDaAbbonamento();
        snapshotAbbonamentoRender = '';
        const aggiornato = await recuperaStatoAbbonamentoPartner(true);
        if (aggiornato) {
            applicaStatoAbbonamentoUI(aggiornato);
        }

        mostraMessaggioBottone('msg_stato_abb', messaggioSuccesso || 'Abbonamento aggiornato.', 'neutro');
        setTimeout(() => nascondiMessaggioBottone('msg_stato_abb'), 4500);
    } catch (e) {
        mostraMessaggioBottone('msg_stato_abb', 'Errore durante l\'aggiornamento. Riprova.', 'errore');
    } finally {
        if (btnPrincipale) btnPrincipale.disabled = false;
    }
}

function svuotaCacheOperativaDaAbbonamento() {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        const prefissi = [
            `prt_cache_${userId}_cal_`,
            `prt_cache_${userId}_plan_`,
            `prt_cache_${userId}_flotta`,
            `prt_cache_${userId}_dipendenti`,
            `prt_cache_${userId}_turni`,
            `prt_cache_${userId}_servizi_extra`
        ];
        Object.keys(localStorage).forEach(k => {
            if (prefissi.some(p => k.startsWith(p))) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
}

async function chiamaEdgeStripeAbbonamento(payload, messaggioSuccesso) {
    const btnPrincipale = document.getElementById('btn_azione_principale_abb');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    nascondiMessaggioBottone('msg_stato_abb');
    if (btnPrincipale) btnPrincipale.disabled = true;
    mostraMessaggioBottone('msg_stato_abb', 'Connessione a Stripe in corso...', 'neutro');

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) throw new Error('Sessione non valida');

        const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/functions/v1/stripe-abbonamento", {
            method: 'POST',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const dati = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(dati.error || 'Errore Stripe');
        }

        if (dati.url) {
            window.location.href = dati.url;
            return;
        }

        svuotaCacheOperativaDaAbbonamento();
        snapshotAbbonamentoRender = '';
        const aggiornato = await recuperaStatoAbbonamentoPartner(true);
        if (aggiornato) {
            applicaStatoAbbonamentoUI(aggiornato);
        }

        mostraMessaggioBottone('msg_stato_abb', messaggioSuccesso || 'Abbonamento aggiornato.', 'neutro');
        setTimeout(() => nascondiMessaggioBottone('msg_stato_abb'), 4500);
    } catch (e) {
        const msg = e.message === 'STRIPE_NON_CONFIGURATO'
            ? 'Pagamenti Stripe non ancora attivati.'
            : 'Errore durante la comunicazione con Stripe. Riprova.';
        mostraMessaggioBottone('msg_stato_abb', msg, 'errore');
    } finally {
        if (btnPrincipale) btnPrincipale.disabled = false;
    }
}

function gestisciClickAzionePrincipaleAbb() {
    if (!statoAbbonamentoPagina || statoAbbonamentoPagina.is_titolare !== true) return;

    const d = statoAbbonamentoPagina;
    const isAttivoPagante = d.pro_attivo && d.abbonamento_stato === 'ATTIVO';

    if (!isAttivoPagante || d.abbonamento_piano !== pianoSelezionatoUI) {
        const descPiano = pianoSelezionatoUI === 'ANNUALE' ? 'Annuale (690 € + IVA / anno)' : 'Mensile (69 € + IVA / mese)';
        const giorni = pianoSelezionatoUI === 'ANNUALE' ? 365 : 30;
        const notaTest = MODALITA_TEST_STRIPE_ABB ? ' (Modalità Test: nessun addebito reale)' : '';

        apriModaleConfermaAbb(
            'Conferma Piano Pro',
            `Vuoi attivare il Piano Pro ${descPiano} con rinnovo automatico?${notaTest}`,
            () => {
                if (MODALITA_TEST_STRIPE_ABB) {
                    aggiornaCampiAbbonamentoPartner({
                        abbonamento_stato: 'ATTIVO',
                        abbonamento_piano: pianoSelezionatoUI,
                        abbonamento_scadenza: calcolaNuovaScadenzaIso(giorni),
                        abbonamento_rinnovo_auto: true,
                        abbonamento_stripe_subscription_id: `test_sub_${Date.now()}`,
                        abbonamento_avviso_step: 0
                    }, 'Piano Pro attivato correttamente.');
                } else {
                    chiamaEdgeStripeAbbonamento({
                        azione: isAttivoPagante ? 'cambia_piano' : 'crea_checkout',
                        piano: pianoSelezionatoUI,
                        return_url: window.location.href.split('?')[0]
                    }, 'Piano Pro aggiornato correttamente.');
                }
            }
        );
        return;
    }

    if (d.abbonamento_rinnovo_auto === true) {
        const dataScad = formattaDataAbbonamentoItalia(d.data_scadenza_italia);
        apriModaleConfermaAbb(
            'Disattiva Rinnovo Automatico',
            `Il Piano Pro resterà attivo fino al ${dataScad}. Alla scadenza non verrà effettuato alcun addebito e i tuoi dati non verranno cancellati. Confermi?`,
            () => {
                if (MODALITA_TEST_STRIPE_ABB) {
                    aggiornaCampiAbbonamentoPartner({
                        abbonamento_rinnovo_auto: false
                    }, 'Rinnovo automatico disattivato.');
                } else {
                    chiamaEdgeStripeAbbonamento({
                        azione: 'imposta_rinnovo',
                        rinnovo_auto: false
                    }, 'Rinnovo automatico disattivato.');
                }
            }
        );
    } else {
        apriModaleConfermaAbb(
            'Riattiva Rinnovo Automatico',
            'Vuoi riattivare il rinnovo automatico per il tuo Piano Pro? Riceverai sempre gli avvisi a 10, 5 e 2 giorni prima della scadenza.',
            () => {
                if (MODALITA_TEST_STRIPE_ABB) {
                    aggiornaCampiAbbonamentoPartner({
                        abbonamento_rinnovo_auto: true
                    }, 'Rinnovo automatico riattivato.');
                } else {
                    chiamaEdgeStripeAbbonamento({
                        azione: 'imposta_rinnovo',
                        rinnovo_auto: true
                    }, 'Rinnovo automatico riattivato.');
                }
            }
        );
    }
}

function simulaStatoTestAbbonamento(tipoTest) {
    if (!MODALITA_TEST_STRIPE_ABB) return;

    if (tipoTest === 'PROVA_90') {
        aggiornaCampiAbbonamentoPartner({
            abbonamento_stato: 'PROVA',
            abbonamento_piano: null,
            abbonamento_scadenza: calcolaNuovaScadenzaIso(90),
            abbonamento_rinnovo_auto: false,
            abbonamento_stripe_subscription_id: null,
            abbonamento_avviso_step: 0
        }, 'Simulazione: Prova gratuita 90 giorni attiva.');
    } else if (tipoTest === 'SCADE_5') {
        aggiornaCampiAbbonamentoPartner({
            abbonamento_stato: 'PROVA',
            abbonamento_piano: null,
            abbonamento_scadenza: calcolaNuovaScadenzaIso(5),
            abbonamento_rinnovo_auto: false,
            abbonamento_stripe_subscription_id: null,
            abbonamento_avviso_step: 0
        }, 'Simulazione: scadenza impostata tra 5 giorni.');
    } else if (tipoTest === 'SCADUTO') {
        aggiornaCampiAbbonamentoPartner({
            abbonamento_stato: 'SCADUTO',
            abbonamento_piano: null,
            abbonamento_scadenza: calcolaNuovaScadenzaIso(-1),
            abbonamento_rinnovo_auto: false,
            abbonamento_stripe_subscription_id: null,
            abbonamento_avviso_step: 0
        }, 'Simulazione: Piano Pro scaduto.');
    }
}