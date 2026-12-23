const DATA_ANCORA_TURNI_STR = '2026-01-01';
const GIORNI_SETTIMANA_TURNI_BREVE = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const ORDINE_GIORNI_TURNI_LUN_DOM = [
    { idx: 1, label: 'Lun' },
    { idx: 2, label: 'Mar' },
    { idx: 3, label: 'Mer' },
    { idx: 4, label: 'Gio' },
    { idx: 5, label: 'Ven' },
    { idx: 6, label: 'Sab' },
    { idx: 0, label: 'Dom' }
];
const NOMI_MESI_TURNI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

const TURNI_AMMESSI_PRT = [
    { turno: '4+2', l: 4, r: 2, label: '4+2 (4 lavoro, 2 riposo)' },
    { turno: '5+2', l: 5, r: 2, label: '5+2 (5 lavoro, 2 riposo)' },
    { turno: '6+2', l: 6, r: 2, label: '6+2 (6 lavoro, 2 riposo)' },
    { turno: '7+2', l: 7, r: 2, label: '7+2 (7 lavoro, 2 riposo)' },
    { turno: '8+2', l: 8, r: 2, label: '8+2 (8 lavoro, 2 riposo)' },
    { turno: '3+3', l: 3, r: 3, label: '3+3 Part-time (3 lavoro, 3 riposo)' },
    { turno: '4+3', l: 4, r: 3, label: '4+3 Part-time (4 lavoro, 3 riposo)' }
];
const MAPPA_TURNI_AMMESSI_PRT = new Map(TURNI_AMMESSI_PRT.map(t => [t.turno, t]));

let idPartnerTurniCorrente = null;
let flottaTurniDb = [];
let conducentiTurniDb = [];
let pianificazioniTurniSalvate = [];
let eccezioniTurniSalvate = {};
let meseTurniCorrente = new Date().getMonth();
let annoTurniCorrente = new Date().getFullYear();
let vistaTurniAttiva = 'riepilogo';
let modificheTurniNonSalvate = false;
let inModalitaSimulazioneTurni = false;
let idSimulazioneCorrenteTurni = null;
let nomeSimulazioneCorrenteTurni = '';
let cardTurniAperte = new Set();
let statoTurniCorrenteUI = {
    num_veicoli_target: 0,
    regole_autisti: []
};
let accessoProTurniAttivo = false;
let datiTurniRenderizzati = false;

function applicaStatoProTurni(statoAbb) {
    const contenutoEl = document.getElementById('contenuto_pro_turni');
    const bloccoEl = document.getElementById('blocco_pro_turni');
    const bottomBar = document.getElementById('bottom_bar_turni');
    if (!contenutoEl || !bloccoEl) return false;

    if (!statoAbb) {
        contenutoEl.classList.add('hidden');
        bloccoEl.classList.add('hidden');
        if (bottomBar) bottomBar.classList.add('hidden');
        accessoProTurniAttivo = false;
        return false;
    }

    if (statoAbb.pro_attivo === true) {
        accessoProTurniAttivo = true;
        bloccoEl.classList.add('hidden');
        bloccoEl.innerHTML = '';
        contenutoEl.classList.remove('hidden');
        if (bottomBar) bottomBar.classList.remove('hidden');
        return true;
    }

    accessoProTurniAttivo = false;
    datiTurniRenderizzati = false;
    contenutoEl.classList.add('hidden');
    if (bottomBar) bottomBar.classList.add('hidden');

    const contRiep = document.getElementById('contenitore_riepilogo_giorni');
    const tabExcel = document.getElementById('tabella_excel_turni');
    const contAnn = document.getElementById('contenitore_stampa_annuali');
    if (contRiep) contRiep.innerHTML = '';
    if (tabExcel) tabExcel.innerHTML = '';
    if (contAnn) contAnn.innerHTML = '';

    const msgPersonalizzato = statoAbb.is_titolare === true
        ? 'Il tuo periodo gratuito o abbonamento Pro è scaduto. Attiva o rinnova il Piano Pro per accedere alla Gestione Turni e Riposi.'
        : 'Il Piano Pro aziendale è scaduto. Contatta il titolare per riattivare la Gestione Turni e Riposi.';
    bloccoEl.innerHTML = costruisciHtmlBloccoPro(statoAbb, 'Gestione Turni — Piano Pro', msgPersonalizzato);
    bloccoEl.classList.remove('hidden');
    return false;
}

function getOggiIsoTurni() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
}

function aggiungiGiorniIsoTurni(dataIso, deltaGiorni) {
    const dt = parseDataIsoTurni(dataIso);
    dt.setDate(dt.getDate() + deltaGiorni);
    return formattaDataIsoTurni(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

function svuotaCacheOperativaDaTurni() {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (!userId) return;
        const prefCal = `prt_cache_${userId}_cal_`;
        const prefPlan = `prt_cache_${userId}_plan_`;
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith(prefCal) || k.startsWith(prefPlan)) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
}

function svuotaCacheFlottaDaTurni() {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (userId) {
            localStorage.removeItem(`prt_cache_${userId}_flotta`);
        }
    } catch (e) {}
}

async function sganciaCorseAssegnateTurniDb(codiciPrenotazione, token, chiaveAnon) {
    const listaCodici = Array.from(new Set((codiciPrenotazione || []).filter(Boolean)));
    if (listaCodici.length === 0 || !token || !idPartnerTurniCorrente) return;

    const dimensioneBlocco = 50;
    for (let i = 0; i < listaCodici.length; i += dimensioneBlocco) {
        const blocco = listaCodici.slice(i, i + dimensioneBlocco);
        const filtroIn = blocco.map(c => encodeURIComponent(c)).join(',');
        await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?id_partner=eq.${idPartnerTurniCorrente}&stato=eq.ASSEGNATO&codice_prenotazione=in.(${filtroIn})`, {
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
    }
}

async function gestisciSalvataggioEccezioneConControlloCorse(dataIso, codiceAutista, nomeAutista, nuovoStato, statoTeorico) {
    const oggiIso = getOggiIsoTurni();
    let codiciDaSganciare = [];

    if (nuovoStato !== 'S' && dataIso >= oggiIso && idPartnerTurniCorrente) {
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        try {
            await rinnovaSessioneSilenziosa(false);
            const token = localStorage.getItem('driverbutler_auth_token');
            if (token) {
                const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?id_partner=eq.${idPartnerTurniCorrente}&codice_autista_assegnato=eq.${encodeURIComponent(codiceAutista)}&data_partenza=eq.${encodeURIComponent(dataIso)}&stato=eq.ASSEGNATO&select=codice_prenotazione`, {
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token
                    }
                });
                if (res.ok) {
                    const corse = await res.json();
                    codiciDaSganciare = (corse || []).map(c => c.codice_prenotazione);
                }
            }
        } catch (e) {}

        if (codiciDaSganciare.length > 0) {
            const limiteAvvisoIso = aggiungiGiorniIsoTurni(oggiIso, 2);
            if (dataIso <= limiteAvvisoIso) {
                const n = codiciDaSganciare.length;
                const p = dataIso.split('-');
                const dataIt = `${p[2]}/${p[1]}/${p[0]}`;
                const rifData = dataIso === oggiIso ? 'oggi' : `il ${dataIt}`;
                const confermato = await mostraModaleConfermaTurni({
                    titolo: 'Servizi Assegnati',
                    testo: `${nomeAutista} ha ${n} ${n === 1 ? 'servizio assegnato' : 'servizi assegnati'} ${rifData} che ${n === 1 ? 'tornerà' : 'torneranno'} automaticamente DA ASSEGNARE in Calendario. Vuoi procedere?`,
                    soloOk: false
                });
                if (!confermato) return;
            }
        }
    }

    await salvaEccezioneTurnoDb(dataIso, codiceAutista, nuovoStato, statoTeorico);

    if (codiciDaSganciare.length > 0) {
        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        await sganciaCorseAssegnateTurniDb(codiciDaSganciare, token, chiaveAnon);
        svuotaCacheOperativaDaTurni();
    }
}

async function trovaCorseAssegnateInConflittoPianoRealeTurni(dataDec, regoleCandidate, targheVeicoliUscenti = []) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!idPartnerTurniCorrente) return { tutte: [], urgenti: [] };

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return { tutte: [], urgenti: [] };

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?id_partner=eq.${idPartnerTurniCorrente}&data_partenza=gte.${encodeURIComponent(dataDec)}&stato=eq.ASSEGNATO&select=codice_prenotazione,data_partenza,codice_autista_assegnato,targa_assegnata`, {
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token
            }
        });
        if (!res.ok) return { tutte: [], urgenti: [] };

        const corse = await res.json();
        if (!Array.isArray(corse) || corse.length === 0) return { tutte: [], urgenti: [] };

        const setTargheUscenti = new Set((targheVeicoliUscenti || []).filter(Boolean));
        const regolePulite = (regoleCandidate || []).map(normalizzaRegolaTurnoPrt);
        const pianiSimulati = getPianiRealiTurni()
            .filter(p => p.data_decorrenza !== dataDec)
            .concat([{ tipo: 'REALE', data_decorrenza: dataDec, regole_autisti: regolePulite }])
            .sort((a, b) => a.data_decorrenza.localeCompare(b.data_decorrenza));

        const oggiIso = getOggiIsoTurni();
        const limiteAvvisoIso = aggiungiGiorniIsoTurni(oggiIso, 2);
        const tutte = [];
        const urgenti = [];

        corse.forEach(c => {
            if (!c.data_partenza) return;
            const veicoloInUscita = !!(c.targa_assegnata && setTargheUscenti.has(c.targa_assegnata));
            let statoFinale = 'S';

            if (c.codice_autista_assegnato) {
                let pianoGoverno = null;
                for (const p of pianiSimulati) {
                    if (p.data_decorrenza <= c.data_partenza) {
                        pianoGoverno = p;
                    }
                }

                const rawExc = eccezioniTurniSalvate[`${c.data_partenza}_${c.codice_autista_assegnato}`];
                if (rawExc) {
                    statoFinale = rawExc === 'O' ? 'S' : rawExc;
                } else if (pianoGoverno && Array.isArray(pianoGoverno.regole_autisti)) {
                    const regola = pianoGoverno.regole_autisti.find(r => r.codice_autista === c.codice_autista_assegnato);
                    if (regola) {
                        statoFinale = calcolaStatoTeoricoGiornoTurni(regola, parseDataIsoTurni(c.data_partenza));
                    }
                }
            }

            if (statoFinale !== 'S' || veicoloInUscita) {
                tutte.push(c.codice_prenotazione);
                if (c.data_partenza >= oggiIso && c.data_partenza <= limiteAvvisoIso) {
                    urgenti.push(c.codice_prenotazione);
                }
            }
        });

        return { tutte, urgenti };
    } catch (e) {
        return { tutte: [], urgenti: [] };
    }
}

function parseDataIsoTurni(isoStr) {
    const p = isoStr.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
}

function formattaDataIsoTurni(anno, meseIdx, giorno) {
    return `${anno}-${String(meseIdx + 1).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`;
}

function diffGiorniDaAncoraTurni(dataObj) {
    const ancora = parseDataIsoTurni(DATA_ANCORA_TURNI_STR);
    return Math.round((dataObj - ancora) / (1000 * 60 * 60 * 24));
}

function getPianiRealiTurni() {
    return (pianificazioniTurniSalvate || [])
        .filter(p => (p.tipo || 'REALE') === 'REALE')
        .sort((a, b) => a.data_decorrenza.localeCompare(b.data_decorrenza));
}

function getSimulazioniSalvateTurni() {
    return (pianificazioniTurniSalvate || [])
        .filter(p => p.tipo === 'SIMULAZIONE')
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
}

function getPianoRealeAttivoPerDataTurni(dataIso) {
    const ordinati = getPianiRealiTurni();
    let trovato = null;
    for (const p of ordinati) {
        if (p.data_decorrenza <= dataIso) {
            trovato = p;
        }
    }
    return trovato;
}

function clonaRegoleTurni(regole) {
    return JSON.parse(JSON.stringify(regole || []));
}

function getVeicoliAttiviTurni() {
    return (flottaTurniDb || []).filter(v => v.disponibile !== false);
}

function getConteggioVeicoliRealiTurni() {
    return getVeicoliAttiviTurni().length;
}

function getTargheUscentiProgrammateEntroDataTurni(dataIso, escludiDataEsatta = null) {
    const setTarghe = new Set();
    getPianiRealiTurni().forEach(p => {
        if (!p.data_decorrenza || p.data_decorrenza > dataIso) return;
        if (escludiDataEsatta && p.data_decorrenza === escludiDataEsatta) return;
        if (Array.isArray(p.targhe_veicoli_uscenti)) {
            p.targhe_veicoli_uscenti.forEach(t => {
                if (t) setTarghe.add(t);
            });
        }
    });
    return setTarghe;
}

function risolviTargetVeicoliPianoTurni(piano, dataIso) {
    const oggiIso = getOggiIsoTurni();
    const numVeicoliReali = getConteggioVeicoliRealiTurni();
    let targetVeicoli = parseInt(piano.num_veicoli_target, 10);
    if (!Number.isFinite(targetVeicoli)) {
        return numVeicoliReali;
    }
    if (dataIso >= oggiIso) {
        const targheUscentiEntroData = getTargheUscentiProgrammateEntroDataTurni(dataIso);
        if (targheUscentiEntroData.size > 0) {
            return getVeicoliAttiviTurni().filter(v => !targheUscentiEntroData.has(v.targa)).length;
        }
        return numVeicoliReali;
    }
    return targetVeicoli;
}

async function applicaFuoriServizioVeicoliUscentiDb(targheList, dataDec, token, chiaveAnon) {
    const targhe = Array.from(new Set((targheList || []).filter(Boolean)));
    if (targhe.length === 0 || !idPartnerTurniCorrente || !token) return;

    await Promise.all(targhe.map(targa =>
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTurniCorrente}&targa=eq.${encodeURIComponent(targa)}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                disponibile: false,
                codice_conducente_fisso: null,
                id_conducente_fisso: null
            })
        })
    ));

    if (dataDec) {
        await Promise.all(targhe.map(targa =>
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?id_partner=eq.${idPartnerTurniCorrente}&targa_assegnata=eq.${encodeURIComponent(targa)}&data_partenza=gte.${encodeURIComponent(dataDec)}&stato=eq.ASSEGNATO`, {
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
            })
        ));
    }

    svuotaCacheFlottaDaTurni();
    svuotaCacheOperativaDaTurni();
}

async function applicaSospensioneAutistaUscenteDb(codiceAutistaUscente, token, chiaveAnon) {
    if (!codiceAutistaUscente || !idPartnerTurniCorrente || !token) return;
    await Promise.all([
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerTurniCorrente}&codice_dipendente=eq.${encodeURIComponent(codiceAutistaUscente)}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({ stato_attivo: false })
        }),
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTurniCorrente}&codice_conducente_fisso=eq.${encodeURIComponent(codiceAutistaUscente)}`, {
            method: 'PATCH',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
                codice_conducente_fisso: null,
                id_conducente_fisso: null
            })
        })
    ]);
}

async function eseguiManutenzioneAutomaticaTurniDb(pianiRaw, conducentiAttivi, flottaAttuale, token, chiaveAnon) {
    const oggiIso = getOggiIsoTurni();
    const seiMesiFaMs = Date.now() - (180 * 24 * 60 * 60 * 1000);
    const codiciAttiviSet = new Set((conducentiAttivi || []).map(c => c.codice));
    const targheAttiveSet = new Set((flottaAttuale || []).filter(v => v.disponibile !== false).map(v => v.targa));
    const pianiReali = (pianiRaw || []).filter(r => (r.tipo || 'REALE') === 'REALE');
    let aggiornamentiEseguiti = false;

    for (const p of (pianiRaw || [])) {
        if (p.tipo === 'SIMULAZIONE') {
            const tsCreazione = p.created_at ? new Date(p.created_at).getTime() : NaN;
            const scadutaSeiMesi = !isNaN(tsCreazione) && tsCreazione < seiMesiFaMs;
            const applicataEdEntrataInVigore = p.data_decorrenza && p.data_decorrenza <= oggiIso && pianiReali.some(r =>
                r.data_decorrenza === p.data_decorrenza &&
                firmaConfigurazioneSimulazioneTurni(r.num_veicoli_target, r.regole_autisti) === firmaConfigurazioneSimulazioneTurni(p.num_veicoli_target, p.regole_autisti)
            );

            if (scadutaSeiMesi || applicataEdEntrataInVigore) {
                await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(p.id)}`, {
                    method: 'DELETE',
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token
                    }
                });
                aggiornamentiEseguiti = true;
                continue;
            }
        }

        if ((p.tipo || 'REALE') === 'REALE' && p.codice_autista_uscente && p.data_decorrenza <= oggiIso) {
            if (codiciAttiviSet.has(p.codice_autista_uscente)) {
                await applicaSospensioneAutistaUscenteDb(p.codice_autista_uscente, token, chiaveAnon);
                aggiornamentiEseguiti = true;
            }
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(p.id)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({ codice_autista_uscente: null })
            });
        }

        if ((p.tipo || 'REALE') === 'REALE' && Array.isArray(p.targhe_veicoli_uscenti) && p.targhe_veicoli_uscenti.length > 0 && p.data_decorrenza <= oggiIso) {
            const targheDaSpegnere = p.targhe_veicoli_uscenti.filter(t => targheAttiveSet.has(t));
            if (targheDaSpegnere.length > 0) {
                await applicaFuoriServizioVeicoliUscentiDb(targheDaSpegnere, p.data_decorrenza, token, chiaveAnon);
                targheDaSpegnere.forEach(t => targheAttiveSet.delete(t));
                aggiornamentiEseguiti = true;
            }
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(p.id)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    targhe_veicoli_uscenti: null,
                    flotta_reale_ref: targheAttiveSet.size
                })
            });
            aggiornamentiEseguiti = true;
        }
    }

    return aggiornamentiEseguiti;
}

function applicaPayloadDbTurni(payload, silenzioso = false) {
    idPartnerTurniCorrente = payload.idPartner || idPartnerTurniCorrente;
    flottaTurniDb = Array.isArray(payload.flotta) ? payload.flotta : [];
    conducentiTurniDb = Array.isArray(payload.conducenti) ? payload.conducenti : [];
    pianificazioniTurniSalvate = Array.isArray(payload.pianificazioni) ? payload.pianificazioni : [];
    eccezioniTurniSalvate = payload.eccezioni || {};

    if (!silenzioso || (!modificheTurniNonSalvate && !inModalitaSimulazioneTurni)) {
        caricaStatoTurniPerMeseSelezionato();
    } else {
        renderizzaPianificazioniFutureTurni();
        renderizzaSimulazioniSalvateTurni();
        renderizzaCalendarioETabelloneTurni();
    }
}

async function recuperaConducentiTurniAzienda(token, idPartnerAzienda) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    const [partnerRes, dipRes] = await Promise.all([
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerAzienda}&select=id_partner,codice_partner,nome,cognome,abilitato_guida`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        }),
        fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerAzienda}&stato_attivo=eq.true&select=id_dipendente,codice_dipendente,nome,cognome,ruolo,abilitato_guida`, {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        })
    ]);

    const partnerData = partnerRes.ok ? await partnerRes.json() : [];
    const dipData = dipRes.ok ? await dipRes.json() : [];
    const partner = partnerData.length > 0 ? partnerData[0] : null;

    const conducenti = dipData
        .filter(d => d.ruolo === 'AUTISTA' || (d.ruolo === 'OPERATIVO' && d.abilitato_guida === true))
        .map(d => ({
            tipo: 'dipendente',
            codice: d.codice_dipendente,
            id_dipendente: d.id_dipendente,
            nome: d.nome || '',
            cognome: d.cognome || '',
            label: `${d.cognome || ''} ${d.nome || ''}`.trim()
        }));

    if (partner && partner.abilitato_guida !== false) {
        const labelPrt = `${partner.cognome || ''} ${partner.nome || ''}`.trim();
        conducenti.push({
            tipo: 'partner',
            codice: partner.codice_partner,
            id_dipendente: null,
            nome: partner.nome || '',
            cognome: partner.cognome || '',
            label: labelPrt || partner.codice_partner
        });
    }

    conducenti.sort((a, b) => {
        const cmpCognome = (a.cognome || '').localeCompare(b.cognome || '', 'it', { sensitivity: 'base' });
        if (cmpCognome !== 0) return cmpCognome;
        return (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' });
    });

    return conducenti;
}

async function caricaDatiTurniDb(silenzioso = false) {
    const cacheAbb = leggiCachePartner('abbonamento');
    const cacheTurni = leggiCachePartner('turni');
    if (!silenzioso && cacheAbb) {
        const okCache = applicaStatoProTurni(cacheAbb);
        if (okCache && cacheTurni) {
            applicaPayloadDbTurni(cacheTurni, false);
            datiTurniRenderizzati = true;
        }
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const statoAbb = await recuperaStatoAbbonamentoPartner(true);
        if (!applicaStatoProTurni(statoAbb)) return;

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Errore sessione");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");
        const idPartnerTarget = contesto.idPartnerAzienda;
        idPartnerTurniCorrente = idPartnerTarget;

        const [flottaRes, conducenti, pianiRes, eccRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            recuperaConducentiTurniAzienda(token, idPartnerTarget),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${idPartnerTarget}&order=data_decorrenza.asc`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/eccezioni_turni?id_partner=eq.${idPartnerTarget}`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);

        let flotta = flottaRes.ok ? await flottaRes.json() : [];
        let pianiRaw = pianiRes.ok ? await pianiRes.json() : [];
        let conducentiFinali = conducenti;
        const eccRaw = eccRes.ok ? await eccRes.json() : [];

        const haPulito = await eseguiManutenzioneAutomaticaTurniDb(pianiRaw, conducentiFinali, flotta, token, chiaveAnon);
        if (haPulito) {
            const [flottaAggRes, condAgg, pianiAggRes] = await Promise.all([
                fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                }),
                recuperaConducentiTurniAzienda(token, idPartnerTarget),
                fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${idPartnerTarget}&order=data_decorrenza.asc`, {
                    headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
                })
            ]);
            if (flottaAggRes.ok) flotta = await flottaAggRes.json();
            conducentiFinali = condAgg;
            if (pianiAggRes.ok) pianiRaw = await pianiAggRes.json();
        }

        const mappaEcc = {};
        eccRaw.forEach(row => {
            if (row.data_giorno && row.codice_autista && row.stato) {
                mappaEcc[`${row.data_giorno}_${row.codice_autista}`] = row.stato;
            }
        });

        const nuovoPayload = {
            idPartner: idPartnerTarget,
            flotta,
            conducenti: conducentiFinali,
            pianificazioni: pianiRaw,
            eccezioni: mappaEcc
        };

        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cacheTurni) || !datiTurniRenderizzati) {
            salvaCachePartner('turni', nuovoPayload);
            applicaPayloadDbTurni(nuovoPayload, silenzioso && datiTurniRenderizzati);
            datiTurniRenderizzati = true;
        }
    } catch (e) {
        if (!cacheTurni) {
            const elSit = document.getElementById('testo_situazione_attuale');
            if (elSit) elSit.innerHTML = `<span class="testo-rosso">Impossibile caricare i dati. Riprova.</span>`;
        }
    }
}

function costruisciRegoleDefaultRealiTurni() {
    return (conducentiTurniDb || []).map(c => ({
        codice_autista: c.codice,
        nome_label: c.label,
        modalita: 'CICLICO',
        turno: '6+2',
        giorni_lavoro: 6,
        giorni_riposo: 2,
        sfalzo: 0,
        giorni_fissi: [1, 2, 3, 4, 5, 6]
    }));
}

function caricaStatoTurniPerMeseSelezionato() {
    const oggiIso = getOggiIsoTurni();
    const meseOggiPrefix = oggiIso.slice(0, 7);
    const meseSelPrefix = `${annoTurniCorrente}-${String(meseTurniCorrente + 1).padStart(2, '0')}`;
    const ultimoGiornoMeseSel = new Date(annoTurniCorrente, meseTurniCorrente + 1, 0).getDate();
    let dataRiferimento;
    if (meseSelPrefix === meseOggiPrefix) {
        dataRiferimento = oggiIso;
    } else if (meseSelPrefix > meseOggiPrefix) {
        dataRiferimento = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, ultimoGiornoMeseSel);
    } else {
        dataRiferimento = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, 1);
    }

    const piano = getPianoRealeAttivoPerDataTurni(dataRiferimento);
    const numVeicoliReali = getConteggioVeicoliRealiTurni();
    const haAlmenoUnPianoReale = getPianiRealiTurni().length > 0;

    if (!piano) {
        statoTurniCorrenteUI = {
            num_veicoli_target: (!haAlmenoUnPianoReale && meseSelPrefix >= meseOggiPrefix) ? numVeicoliReali : 0,
            regole_autisti: (!haAlmenoUnPianoReale && meseSelPrefix >= meseOggiPrefix) ? costruisciRegoleDefaultRealiTurni() : []
        };
    } else {
        let regoleBase = clonaRegoleTurni(piano.regole_autisti);
        if (meseSelPrefix >= meseOggiPrefix) {
            const mappaNomiAttuali = new Map(conducentiTurniDb.map(c => [c.codice, c.label]));
            regoleBase = regoleBase.filter(r => mappaNomiAttuali.has(r.codice_autista));
            regoleBase.forEach(r => {
                r.nome_label = mappaNomiAttuali.get(r.codice_autista);
            });
        }

        const targetVeicoli = risolviTargetVeicoliPianoTurni(piano, dataRiferimento);

        statoTurniCorrenteUI = {
            num_veicoli_target: targetVeicoli,
            regole_autisti: regoleBase
        };
    }

    inModalitaSimulazioneTurni = false;
    idSimulazioneCorrenteTurni = null;
    nomeSimulazioneCorrenteTurni = '';
    modificheTurniNonSalvate = false;
    if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    const boxRis = document.getElementById('box_risultato_ottimale');
    if (boxRis) boxRis.classList.add('hidden');
    aggiornaTuttaUITurni();
}

function segnaModificheTurniNonSalvate() {
    inModalitaSimulazioneTurni = true;
    modificheTurniNonSalvate = true;
    salvaSimulazioneAutomaticaTurniDb();
}

function calcolaStatoTeoricoGiornoTurni(regola, dataObj) {
    if (regola.modalita === 'FISSO') {
        const giornoSettimana = dataObj.getDay();
        return (regola.giorni_fissi || []).includes(giornoSettimana) ? 'S' : 'R';
    }
    const lavoro = Math.max(1, parseInt(regola.giorni_lavoro, 10) || 6);
    const riposo = Math.max(1, parseInt(regola.giorni_riposo, 10) || 2);
    const ciclo = lavoro + riposo;
    const sfalzo = parseInt(regola.sfalzo, 10) || 0;
    const diff = diffGiorniDaAncoraTurni(dataObj);
    const posizione = ((diff - sfalzo) % ciclo + ciclo) % ciclo;
    return posizione < lavoro ? 'S' : 'R';
}

function getRegoleEffettiveGiornoTurni(dataIso) {
    if (inModalitaSimulazioneTurni || modificheTurniNonSalvate) {
        return {
            num_veicoli_target: statoTurniCorrenteUI.num_veicoli_target,
            regole_autisti: statoTurniCorrenteUI.regole_autisti,
            nessunaPianificazione: false
        };
    }
    const pianiReali = getPianiRealiTurni();
    if (pianiReali.length === 0) {
        const oggiIso = getOggiIsoTurni();
        if (dataIso < oggiIso.slice(0, 7) + '-01') {
            return { num_veicoli_target: 0, regole_autisti: [], nessunaPianificazione: true };
        }
        return {
            num_veicoli_target: statoTurniCorrenteUI.num_veicoli_target,
            regole_autisti: statoTurniCorrenteUI.regole_autisti,
            nessunaPianificazione: false
        };
    }
    const piano = getPianoRealeAttivoPerDataTurni(dataIso);
    if (!piano) {
        return { num_veicoli_target: 0, regole_autisti: [], nessunaPianificazione: true };
    }
    const oggiIso = getOggiIsoTurni();
    let regoleGiorno = piano.regole_autisti || [];
    if (dataIso >= oggiIso) {
        const codiciAttiviAzienda = new Set((conducentiTurniDb || []).map(c => c.codice));
        regoleGiorno = regoleGiorno.filter(r => codiciAttiviAzienda.has(r.codice_autista));
    }
    return {
        num_veicoli_target: risolviTargetVeicoliPianoTurni(piano, dataIso),
        regole_autisti: regoleGiorno,
        nessunaPianificazione: false
    };
}

function normalizzaRegolaTurnoPrt(r) {
    const copia = {
        ...r,
        giorni_fissi: Array.isArray(r.giorni_fissi) ? [...r.giorni_fissi] : [1, 2, 3, 4, 5, 6],
        sfalzo: Number.isFinite(Number(r.sfalzo)) ? Math.max(0, Math.floor(Number(r.sfalzo))) : 0,
        bloccato: Boolean(r.bloccato)
    };
    if (copia.modalita === 'FISSO') return copia;

    copia.modalita = 'CICLICO';
    const schema = MAPPA_TURNI_AMMESSI_PRT.get(copia.turno);
    if (schema) {
        copia.giorni_lavoro = schema.l;
        copia.giorni_riposo = schema.r;
    } else {
        copia.turno = '6+2';
        copia.giorni_lavoro = 6;
        copia.giorni_riposo = 2;
    }
    const ciclo = copia.giorni_lavoro + copia.giorni_riposo;
    copia.sfalzo = copia.sfalzo % ciclo;
    return copia;
}

function creaContestoSimulazione360Turni(regoleRaw) {
    const regole = regoleRaw.map(normalizzaRegolaTurnoPrt);
    const dataBase = new Date(annoTurniCorrente, meseTurniCorrente, 1, 12, 0, 0);
    const diffBase = diffGiorniDaAncoraTurni(dataBase);
    const dowBase = dataBase.getDay();
    const diffs = new Int32Array(360);
    const attiviFissi = new Int32Array(360);

    for (let g = 0; g < 360; g++) {
        diffs[g] = diffBase + g;
        const dow = (dowBase + g) % 7;
        let fissoCount = 0;
        for (let i = 0; i < regole.length; i++) {
            if (regole[i].modalita === 'FISSO' && (regole[i].giorni_fissi || []).includes(dow)) {
                fissoCount++;
            }
        }
        attiviFissi[g] = fissoCount;
    }

    const ciclici = [];
    regole.forEach((r, idx) => {
        if (r.modalita !== 'FISSO') {
            ciclici.push({
                idx: idx,
                lavoro: r.giorni_lavoro,
                ciclo: r.giorni_lavoro + r.giorni_riposo
            });
        }
    });

    return { diffs, attiviFissi, ciclici };
}

function analizzaCoperturaVeloceTurni(ctx, offsetsCiclici, numVeicoli, giorniSim = 360) {
    const { diffs, attiviFissi, ciclici } = ctx;
    const numCiclici = ciclici.length;
    let maxDeficitGiorno = 0;
    let giorniScoperti = 0;
    let deficitTotale = 0;
    let deficitQuadratico = 0;
    let giorniEsubero = 0;
    let esuberoTotale = 0;
    let esuberoQuadratico = 0;
    const breakdown = {};

    for (let g = 0; g < giorniSim; g++) {
        let attivi = attiviFissi[g];
        const d = diffs[g];
        for (let c = 0; c < numCiclici; c++) {
            const item = ciclici[c];
            const ciclo = item.ciclo;
            let pos = (d - offsetsCiclici[item.idx]) % ciclo;
            if (pos < 0) pos += ciclo;
            if (pos < item.lavoro) attivi++;
        }

        if (attivi < numVeicoli) {
            giorniScoperti++;
            const autoFerme = numVeicoli - attivi;
            if (autoFerme > maxDeficitGiorno) maxDeficitGiorno = autoFerme;
            deficitTotale += autoFerme;
            deficitQuadratico += (autoFerme * autoFerme);
            breakdown[autoFerme] = (breakdown[autoFerme] || 0) + 1;
        } else if (attivi > numVeicoli) {
            giorniEsubero++;
            const inPiu = attivi - numVeicoli;
            esuberoTotale += inPiu;
            esuberoQuadratico += (inPiu * inPiu);
        }
    }

    return {
        maxDeficitGiorno,
        giorniScoperti,
        deficitTotale,
        deficitQuadratico,
        giorniEsubero,
        esuberoTotale,
        esuberoQuadratico,
        breakdown
    };
}

function calcolaPunteggioBilancioTurni(res) {
    const pesoDeficit = (res.deficitTotale * 1.15) + ((res.deficitQuadratico - res.deficitTotale) * 0.6);
    const pesoEsubero = (res.esuberoTotale * 1.0) + ((res.esuberoQuadratico - res.esuberoTotale) * 0.4);
    return pesoDeficit + pesoEsubero + (res.maxDeficitGiorno * 2.0);
}

function isRisultatoMiglioreTurni(cand, best) {
    if (!best) return true;
    const scoreCand = calcolaPunteggioBilancioTurni(cand);
    const scoreBest = calcolaPunteggioBilancioTurni(best);
    if (Math.abs(scoreCand - scoreBest) > 0.001) return scoreCand < scoreBest;
    if (cand.maxDeficitGiorno !== best.maxDeficitGiorno) return cand.maxDeficitGiorno < best.maxDeficitGiorno;
    if (cand.deficitTotale !== best.deficitTotale) return cand.deficitTotale < best.deficitTotale;
    return cand.esuberoTotale < best.esuberoTotale;
}

function ottimizzaOffsetsDeterministicoTurni(regoleRaw, numVeicoli, approfondito = false) {
    const regole = regoleRaw.map(normalizzaRegolaTurnoPrt);
    const ctx = creaContestoSimulazione360Turni(regole);
    const baseOffsets = regole.map(r => r.modalita === 'FISSO' ? 0 : (parseInt(r.sfalzo, 10) || 0));
    if (ctx.ciclici.length === 0) return baseOffsets;

    const maxCicloPerIdx = regole.map(r => r.modalita === 'FISSO' ? 1 : (r.giorni_lavoro + r.giorni_riposo));

    const mapSeme = (fn) => regole.map((r, i) => {
        if (r.modalita === 'FISSO') return 0;
        return ((fn(r, i) % maxCicloPerIdx[i]) + maxCicloPerIdx[i]) % maxCicloPerIdx[i];
    });

    const contatoriCiclo = {};
    const slotPerIdx = regole.map((r, i) => {
        if (r.modalita === 'FISSO') return 0;
        const c = maxCicloPerIdx[i];
        const pos = contatoriCiclo[c] || 0;
        contatoriCiclo[c] = pos + 1;
        return pos;
    });

    const semi = [
        mapSeme((r, i) => slotPerIdx[i]),
        mapSeme((r, i) => {
            const c = maxCicloPerIdx[i];
            const tot = contatoriCiclo[c] || 1;
            return Math.floor((slotPerIdx[i] * c) / tot);
        }),
        mapSeme((r, i) => baseOffsets[i])
    ];

    if (approfondito) {
        semi.push(mapSeme((r, i) => maxCicloPerIdx[i] - 1 - slotPerIdx[i]));
    }

    const giorniEval = approfondito ? 360 : 120;
    let miglioriOffsets = [...baseOffsets];
    let migliorRes = null;

    for (const seme of semi) {
        const curr = [...seme];
        let cambiato = true;
        let iterazioni = approfondito ? 6 : 3;

        while (cambiato && iterazioni > 0) {
            cambiato = false;
            iterazioni--;

            for (let c = 0; c < ctx.ciclici.length; c++) {
                const idx = ctx.ciclici[c].idx;
                let bestS = curr[idx];
                let bestLoc = null;
                const maxS = maxCicloPerIdx[idx] - 1;

                for (let s = 0; s <= maxS; s++) {
                    curr[idx] = s;
                    const res = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, giorniEval);
                    if (isRisultatoMiglioreTurni(res, bestLoc)) {
                        bestLoc = res;
                        bestS = s;
                    }
                }

                if (curr[idx] !== bestS) {
                    curr[idx] = bestS;
                    cambiato = true;
                }
            }
        }

        const resSeme = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, giorniEval);
        if (isRisultatoMiglioreTurni(resSeme, migliorRes)) {
            migliorRes = resSeme;
            miglioriOffsets = [...curr];
        }
        if (migliorRes.giorniScoperti === 0 && migliorRes.giorniEsubero === 0) break;
    }

    if (approfondito && (migliorRes.giorniScoperti > 0 || migliorRes.giorniEsubero > 0) && ctx.ciclici.length >= 2) {
        const curr = [...miglioriOffsets];
        for (let a = 0; a < ctx.ciclici.length - 1; a++) {
            const idxA = ctx.ciclici[a].idx;
            const maxA = maxCicloPerIdx[idxA] - 1;
            for (let b = a + 1; b < ctx.ciclici.length; b++) {
                const idxB = ctx.ciclici[b].idx;
                const maxB = maxCicloPerIdx[idxB] - 1;
                if (maxA === maxB) continue;

                const origA = curr[idxA];
                const origB = curr[idxB];
                let bestA = origA;
                let bestB = origB;
                let bestPairRes = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, 360);

                for (let sA = 0; sA <= maxA; sA++) {
                    curr[idxA] = sA;
                    for (let sB = 0; sB <= maxB; sB++) {
                        curr[idxB] = sB;
                        const resPair = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, 360);
                        if (isRisultatoMiglioreTurni(resPair, bestPairRes)) {
                            bestPairRes = resPair;
                            bestA = sA;
                            bestB = sB;
                        }
                    }
                }

                curr[idxA] = bestA;
                curr[idxB] = bestB;
            }
        }
        const resFinale = analizzaCoperturaVeloceTurni(ctx, curr, numVeicoli, 360);
        if (isRisultatoMiglioreTurni(resFinale, migliorRes)) {
            miglioriOffsets = [...curr];
        }
    }

    return miglioriOffsets;
}

function formattaBilancioCoperturaTurni(res) {
    const chiaviAutoFerme = Object.keys(res.breakdown).sort((a, b) => Number(a) - Number(b));
    const partiScoperti = res.giorniScoperti === 0
        ? [`<span class="testo-verde">0 auto ferme</span>`]
        : chiaviAutoFerme.map(k =>
            `<span class="testo-rosso">${res.breakdown[k]} gg con ${k} ${Number(k) === 1 ? 'auto ferma' : 'auto ferme'}</span>`
        );
    const txtEsuberi = res.giorniEsubero === 0
        ? `<span class="testo-verde">0 giorni con autisti in eccesso</span>`
        : `<span class="testo-rosso">${res.giorniEsubero} giorni con autisti in eccesso</span>`;
    return [...partiScoperti, txtEsuberi].join(' • ');
}

function generaElencoDettaglioPropostaTurni(regoleOrig, regoleNuove, offsets) {
    return regoleNuove.map((rNuova, idx) => {
        const rOrig = regoleOrig[idx];
        const sfNuovo = Number(offsets[idx]) || 0;

        if (rNuova.isNuovoAssunto) {
            return `• <strong>${rNuova.nome_label} ${rNuova.turno}</strong>`;
        }
        if (rNuova.modalita === 'FISSO') {
            return `• ${rNuova.nome_label} giorni fissi settimanali`;
        }
        if (rOrig && rOrig.modalita === 'FISSO') {
            return `• ${rNuova.nome_label} giorni fissi settimanali → <strong>${rNuova.turno}</strong>`;
        }
        const sfOrig = rOrig ? (Number(rOrig.sfalzo) || 0) : sfNuovo;
        if (rOrig && rOrig.turno !== rNuova.turno) {
            return `• ${rNuova.nome_label} ${rOrig.turno} → <strong>${rNuova.turno}</strong>`;
        }
        if (rOrig && sfOrig !== sfNuovo) {
            return `• ${rNuova.nome_label} ${rNuova.turno} (calendario riallineato)`;
        }
        return `• ${rNuova.nome_label} ${rNuova.turno}`;
    });
}

function calcolaImpattoModificheTurni(regoleOrig, regoleNuove) {
    let impatto = 0;
    regoleNuove.forEach((rNuova, idx) => {
        const rOrig = regoleOrig[idx];
        if (!rOrig) return;
        if (rOrig.modalita !== rNuova.modalita) {
            impatto += 1.5;
        } else if (rNuova.modalita === 'CICLICO' && rOrig.turno !== rNuova.turno) {
            impatto += 1.0;
        }
        if (rNuova.modalita === 'CICLICO' && rNuova.turno !== '6+2') {
            impatto += 0.01;
        }
    });
    return impatto;
}

function isCandidatoMiglioreGlobaleTurni(candRes, candImpatto, bestRes, bestImpatto) {
    if (!bestRes) return true;
    const scoreCand = calcolaPunteggioBilancioTurni(candRes);
    const scoreBest = calcolaPunteggioBilancioTurni(bestRes);
    if (Math.abs(scoreCand - scoreBest) > 0.001) return scoreCand < scoreBest;
    if (candRes.giorniScoperti !== bestRes.giorniScoperti) return candRes.giorniScoperti < bestRes.giorniScoperti;
    if (candRes.giorniEsubero !== bestRes.giorniEsubero) return candRes.giorniEsubero < bestRes.giorniEsubero;
    return candImpatto < (bestImpatto - 0.001);
}

function valutaRegoleConCacheTurni(regoleTestRaw, numVeicoli, cache, approfondito = false) {
    const regoleTest = regoleTestRaw.map(normalizzaRegolaTurnoPrt);
    const chiave = (approfondito ? 'A_' : 'V_') + numVeicoli + '_' + JSON.stringify(regoleTest.map(r =>
        r.modalita === 'FISSO'
            ? ['F', ...[...(r.giorni_fissi || [])].sort()]
            : ['C', r.giorni_lavoro, r.giorni_riposo]
    ).sort());
    if (cache && cache.has(chiave)) {
        return cache.get(chiave);
    }
    const offsets = ottimizzaOffsetsDeterministicoTurni(regoleTest, numVeicoli, approfondito);
    const res = analizzaCoperturaVeloceTurni(creaContestoSimulazione360Turni(regoleTest), offsets, numVeicoli, approfondito ? 360 : 120);
    const risultato = { offsets, res };
    if (cache) cache.set(chiave, risultato);
    return risultato;
}

function cercaMiglioreConfigurazioneTurniPrt(regoleInizialiRaw, numVeicoli, includiFissi, cache = new Map(), puntiPartenzaExtra = []) {
    const regoleIniziali = regoleInizialiRaw.map(normalizzaRegolaTurnoPrt);
    const isLibero = (item) => !item.bloccato && (item.modalita !== 'FISSO' || includiFissi);
    const idxLiberi = [];
    regoleIniziali.forEach((item, i) => { if (isLibero(item)) idxLiberi.push(i); });

    const applicaSchema = (item, tObj) => ({
        ...item,
        modalita: 'CICLICO',
        turno: tObj.turno,
        giorni_lavoro: tObj.l,
        giorni_riposo: tObj.r,
        sfalzo: 0
    });

    const creaPacchetto = (tBaseStr, tExtraStr = null, qtaExtra = 0) => {
        const tBase = MAPPA_TURNI_AMMESSI_PRT.get(tBaseStr);
        const tExtra = tExtraStr ? MAPPA_TURNI_AMMESSI_PRT.get(tExtraStr) : null;
        const soglia = Math.max(0, idxLiberi.length - qtaExtra);
        const setExtra = new Set(tExtra ? idxLiberi.slice(soglia) : []);
        return regoleIniziali.map((item, i) => {
            if (!isLibero(item)) return item;
            return setExtra.has(i) ? applicaSchema(item, tExtra) : applicaSchema(item, tBase);
        });
    };

    const semiPartenza = [
        clonaRegoleTurni(regoleIniziali),
        ...TURNI_AMMESSI_PRT.map(t => creaPacchetto(t.turno)),
        ...puntiPartenzaExtra.map(rList => rList.map(normalizzaRegolaTurnoPrt))
    ];

    if (idxLiberi.length >= 1) {
        semiPartenza.push(creaPacchetto('5+2', '4+3', 1));
        semiPartenza.push(creaPacchetto('6+2', '4+3', 1));
        semiPartenza.push(creaPacchetto('7+2', '4+3', 1));
        semiPartenza.push(creaPacchetto('8+2', '4+2', 1));
    }
    if (idxLiberi.length >= 2) {
        semiPartenza.push(creaPacchetto('6+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('5+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('7+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('8+2', '3+3', 2));
        semiPartenza.push(creaPacchetto('8+2', '4+2', 2));
    }
    if (idxLiberi.length >= 3) {
        semiPartenza.push(creaPacchetto('8+2', '4+2', 3));
    }
    if (idxLiberi.length >= 4) {
        semiPartenza.push(creaPacchetto('6+2', '3+3', 4));
        semiPartenza.push(creaPacchetto('5+2', '4+3', 2));
        semiPartenza.push(creaPacchetto('8+2', '4+2', 4));
    }

    let bestRegole = clonaRegoleTurni(regoleIniziali);
    let bestEval = valutaRegoleConCacheTurni(bestRegole, numVeicoli, cache, false);
    let bestImpatto = calcolaImpattoModificheTurni(regoleIniziali, bestRegole);

    const valutaESalva = (regoleTest) => {
        const ev = valutaRegoleConCacheTurni(regoleTest, numVeicoli, cache, false);
        const imp = calcolaImpattoModificheTurni(regoleIniziali, regoleTest);
        if (isCandidatoMiglioreGlobaleTurni(ev.res, imp, bestEval.res, bestImpatto)) {
            bestRegole = clonaRegoleTurni(regoleTest);
            bestEval = ev;
            bestImpatto = imp;
            return true;
        }
        return false;
    };

    for (const seme of semiPartenza) {
        valutaESalva(seme);
    }

    if (bestEval.res.giorniScoperti > 0 || bestEval.res.giorniEsubero > 0) {
        for (let pass = 0; pass < 2; pass++) {
            let migliorato = false;
            for (const idx of idxLiberi) {
                const curr = clonaRegoleTurni(bestRegole);
                for (const tObj of TURNI_AMMESSI_PRT) {
                    if (curr[idx].modalita === 'CICLICO' && curr[idx].turno === tObj.turno) continue;
                    curr[idx] = applicaSchema(curr[idx], tObj);
                    if (valutaESalva(curr)) migliorato = true;
                }
            }
            if (!migliorato || (bestEval.res.giorniScoperti === 0 && bestEval.res.giorniEsubero === 0)) break;
        }
    }

    if ((bestEval.res.giorniScoperti > 0 || bestEval.res.giorniEsubero > 0) && idxLiberi.length >= 2) {
        const coppieTest = [
            MAPPA_TURNI_AMMESSI_PRT.get('3+3'),
            MAPPA_TURNI_AMMESSI_PRT.get('4+3'),
            MAPPA_TURNI_AMMESSI_PRT.get('4+2'),
            MAPPA_TURNI_AMMESSI_PRT.get('5+2')
        ];
        for (let a = 0; a < idxLiberi.length - 1; a++) {
            for (let b = a + 1; b < idxLiberi.length; b++) {
                const i = idxLiberi[a];
                const j = idxLiberi[b];
                for (const tObj of coppieTest) {
                    const curr = clonaRegoleTurni(bestRegole);
                    curr[i] = applicaSchema(curr[i], tObj);
                    curr[j] = applicaSchema(curr[j], tObj);
                    valutaESalva(curr);
                }
            }
        }
    }

    const evalApprofondito = valutaRegoleConCacheTurni(bestRegole, numVeicoli, cache, true);
    const offsetsAllineati = riallineaSfalziMinimoImpattoTurni(regoleIniziali, bestRegole, evalApprofondito.offsets);

    return {
        regole: bestRegole,
        offsets: offsetsAllineati,
        res: evalApprofondito.res,
        impatto: bestImpatto
    };
}

function riallineaSfalziMinimoImpattoTurni(regoleOrig, regoleNuove, offsetsNuovi) {
    const risultato = [...offsetsNuovi];
    const gruppi = {};

    regoleNuove.forEach((r, idx) => {
        if (r.modalita === 'FISSO') {
            risultato[idx] = 0;
            return;
        }
        const chiave = `${r.giorni_lavoro}_${r.giorni_riposo}`;
        if (!gruppi[chiave]) gruppi[chiave] = [];
        gruppi[chiave].push(idx);
    });

    Object.keys(gruppi).forEach(chiave => {
        const indici = gruppi[chiave];
        if (indici.length <= 1) return;

        const poolSfalzi = indici.map(idx => Number(offsetsNuovi[idx]) || 0);
        const assegnati = new Set();

        indici.forEach(idx => {
            const rOrig = regoleOrig[idx];
            const rNuova = regoleNuove[idx];
            if (!rOrig || rOrig.modalita === 'FISSO' || rNuova.isNuovoAssunto) return;
            if (rOrig.giorni_lavoro !== rNuova.giorni_lavoro || rOrig.giorni_riposo !== rNuova.giorni_riposo) return;
            const sfOrig = Number(rOrig.sfalzo) || 0;
            const posPool = poolSfalzi.indexOf(sfOrig);
            if (posPool !== -1) {
                risultato[idx] = sfOrig;
                poolSfalzi.splice(posPool, 1);
                assegnati.add(idx);
            }
        });

        indici.forEach(idx => {
            if (assegnati.has(idx)) return;
            const rOrig = regoleOrig[idx];
            const rNuova = regoleNuove[idx];
            if (!rOrig || rOrig.modalita === 'FISSO' || rNuova.isNuovoAssunto) return;
            const sfOrig = Number(rOrig.sfalzo) || 0;
            const posPool = poolSfalzi.indexOf(sfOrig);
            if (posPool !== -1) {
                risultato[idx] = sfOrig;
                poolSfalzi.splice(posPool, 1);
                assegnati.add(idx);
            }
        });

        indici.forEach(idx => {
            if (assegnati.has(idx)) return;
            risultato[idx] = poolSfalzi.shift();
        });
    });

    return risultato;
}

function costruisciSoluzioneConAssunzioniTurni(regoleInizialiRaw, numVeicoli, cache = new Map()) {
    const regoleIniziali = regoleInizialiRaw.map(normalizzaRegolaTurnoPrt);
    const creaNuovoAutista = (idxNuovo) => ({
        codice_autista: `NEW_${Date.now()}_${idxNuovo}_${Math.floor(Math.random() * 1000)}`,
        nome_label: `Nuovo Autista ${idxNuovo}`,
        modalita: 'CICLICO',
        turno: '6+2',
        giorni_lavoro: 6,
        giorni_riposo: 2,
        sfalzo: 0,
        giorni_fissi: [1, 2, 3, 4, 5, 6],
        bloccato: false,
        isNuovoAssunto: true
    });

    const haFissiLiberi = regoleIniziali.some(r => r.modalita === 'FISSO' && !r.bloccato);
    const quotaBloccati = regoleIniziali.reduce((acc, r) => {
        if (!r.bloccato) return acc;
        if (r.modalita === 'FISSO') return acc + ((r.giorni_fissi || []).length / 7);
        return acc + (r.giorni_lavoro / (r.giorni_lavoro + r.giorni_riposo));
    }, 0);
    const numLiberi = regoleIniziali.filter(r => !r.bloccato).length;
    const minAssunzioni = Math.max(1, Math.ceil(((numVeicoli - quotaBloccati) / 0.80) - numLiberi - 0.001));
    const maxAssunzioni = Math.min(20, minAssunzioni + 3);
    let migliorEsitoParziale = null;

    for (let count = minAssunzioni; count <= maxAssunzioni; count++) {
        const regoleConNuovi = clonaRegoleTurni(regoleIniziali);
        for (let k = 1; k <= count; k++) {
            regoleConNuovi.push(creaNuovoAutista(k));
        }

        const solFissiMantenuti = cercaMiglioreConfigurazioneTurniPrt(regoleConNuovi, numVeicoli, false, cache);
        let sceltoStep = { sol: solFissiMantenuti, nuoviCount: count, fissiConvertiti: false };

        if (haFissiLiberi && (solFissiMantenuti.res.giorniScoperti > 0 || solFissiMantenuti.res.giorniEsubero > 0)) {
            const solConFissi = cercaMiglioreConfigurazioneTurniPrt(regoleConNuovi, numVeicoli, true, cache);
            if (isRisultatoMiglioreTurni(solConFissi.res, solFissiMantenuti.res)) {
                sceltoStep = { sol: solConFissi, nuoviCount: count, fissiConvertiti: true };
            }
        }

        if (!migliorEsitoParziale || isRisultatoMiglioreTurni(sceltoStep.sol.res, migliorEsitoParziale.sol.res)) {
            migliorEsitoParziale = sceltoStep;
        }

        if (sceltoStep.sol.res.giorniScoperti === 0) {
            const offsetsAllineati = riallineaSfalziMinimoImpattoTurni(regoleIniziali, sceltoStep.sol.regole, sceltoStep.sol.offsets);
            return {
                regole: sceltoStep.sol.regole,
                offsets: offsetsAllineati,
                res: sceltoStep.sol.res,
                nuoviCount: sceltoStep.nuoviCount,
                fissiConvertiti: sceltoStep.fissiConvertiti,
                righeDettaglio: generaElencoDettaglioPropostaTurni(regoleIniziali, sceltoStep.sol.regole, offsetsAllineati)
            };
        }
    }

    const fallback = migliorEsitoParziale;
    const offsetsAllineati = riallineaSfalziMinimoImpattoTurni(regoleIniziali, fallback.sol.regole, fallback.sol.offsets);
    return {
        regole: fallback.sol.regole,
        offsets: offsetsAllineati,
        res: fallback.sol.res,
        nuoviCount: fallback.nuoviCount,
        fissiConvertiti: fallback.fissiConvertiti,
        righeDettaglio: generaElencoDettaglioPropostaTurni(regoleIniziali, fallback.sol.regole, offsetsAllineati)
    };
}

function firmaConfigurazionePropostaTurni(regoleList, offsetsList) {
    return JSON.stringify(regoleList.map((r, i) => ({
        c: r.codice_autista,
        m: r.modalita,
        t: r.turno,
        l: r.giorni_lavoro,
        r: r.giorni_riposo,
        s: r.modalita === 'FISSO' ? 0 : (Number(offsetsList[i]) || 0),
        f: r.modalita === 'FISSO' ? [...(r.giorni_fissi || [])].sort() : []
    })));
}

function confrontaProposteMigliorePrimaTurni(a, b) {
    const scoreA = calcolaPunteggioBilancioTurni(a.res);
    const scoreB = calcolaPunteggioBilancioTurni(b.res);
    if (Math.abs(scoreA - scoreB) > 0.001) return scoreA - scoreB;
    if (a.res.giorniScoperti !== b.res.giorniScoperti) return a.res.giorniScoperti - b.res.giorniScoperti;
    if (a.res.giorniEsubero !== b.res.giorniEsubero) return a.res.giorniEsubero - b.res.giorniEsubero;
    if (a.nuoviCount !== b.nuoviCount) return a.nuoviCount - b.nuoviCount;
    return a.impatto - b.impatto;
}

function pausaFrameUiTurni() {
    return new Promise(resolve => setTimeout(resolve, 16));
}

async function eseguiCalcoloOttimaleTurni() {
    const btnCalcola = document.getElementById('btn_calcola_ottimale');
    const numVeicoli = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
    const regole = statoTurniCorrenteUI.regole_autisti.map(normalizzaRegolaTurnoPrt);
    const box = document.getElementById('box_risultato_ottimale');

    if (regole.length === 0) return;

    btnCalcola.disabled = true;
    btnCalcola.classList.add('in-calcolo');
    btnCalcola.innerHTML = `<span class="spinner-btn"></span><span>CALCOLO IN CORSO...</span>`;

    await pausaFrameUiTurni();

    const cache = new Map();
    const offsetsAttuali = regole.map(r => r.modalita === 'FISSO' ? 0 : (parseInt(r.sfalzo, 10) || 0));
    const resAttuale = analizzaCoperturaVeloceTurni(creaContestoSimulazione360Turni(regole), offsetsAttuali, numVeicoli);

    const evalBase = valutaRegoleConCacheTurni(regole, numVeicoli, cache, true);
    const offsetsSoloSfalzi = riallineaSfalziMinimoImpattoTurni(regole, regole, evalBase.offsets);
    const resSoloSfalzi = evalBase.res;

    await pausaFrameUiTurni();
    const solCiclici = cercaMiglioreConfigurazioneTurniPrt(regole, numVeicoli, false, cache);

    await pausaFrameUiTurni();
    const solConFissi = cercaMiglioreConfigurazioneTurniPrt(regole, numVeicoli, true, cache, [solCiclici.regole]);

    await pausaFrameUiTurni();
    const solAssunzioni = costruisciSoluzioneConAssunzioniTurni(regole, numVeicoli, cache);

    const candidati = [
        {
            id: 'opt_solo_sfalzi',
            titoloBase: 'Solo allineamento calendario (nessun cambio turno)',
            regole: clonaRegoleTurni(regole),
            offsets: offsetsSoloSfalzi,
            res: resSoloSfalzi,
            nuoviCount: 0,
            impatto: 0,
            righeDettaglio: generaElencoDettaglioPropostaTurni(regole, regole, offsetsSoloSfalzi)
        },
        {
            id: 'opt_turni_ciclici',
            titoloBase: 'Modifica turni (giorni fissi mantenuti)',
            regole: solCiclici.regole,
            offsets: solCiclici.offsets,
            res: solCiclici.res,
            nuoviCount: 0,
            impatto: solCiclici.impatto,
            righeDettaglio: generaElencoDettaglioPropostaTurni(regole, solCiclici.regole, solCiclici.offsets)
        },
        {
            id: 'opt_converti_fissi',
            titoloBase: 'Modifica turni e giorni fissi',
            regole: solConFissi.regole,
            offsets: solConFissi.offsets,
            res: solConFissi.res,
            nuoviCount: 0,
            impatto: solConFissi.impatto,
            righeDettaglio: generaElencoDettaglioPropostaTurni(regole, solConFissi.regole, solConFissi.offsets)
        }
    ];

    if (solAssunzioni.nuoviCount > 0) {
        const prefissoAss = solAssunzioni.fissiConvertiti ? 'Modifica turni e giorni fissi' : 'Modifica turni (fissi mantenuti)';
        candidati.push({
            id: 'opt_assunzione',
            titoloBase: `${prefissoAss} + ${solAssunzioni.nuoviCount} ${solAssunzioni.nuoviCount === 1 ? 'nuovo autista' : 'nuovi autisti'}`,
            regole: solAssunzioni.regole,
            offsets: solAssunzioni.offsets,
            res: solAssunzioni.res,
            nuoviCount: solAssunzioni.nuoviCount,
            impatto: calcolaImpattoModificheTurni(regole, solAssunzioni.regole.slice(0, regole.length)),
            righeDettaglio: solAssunzioni.righeDettaglio
        });
    }

    const firmaAttuale = firmaConfigurazionePropostaTurni(regole, offsetsAttuali);
    const firmeViste = new Set([firmaAttuale]);
    const proposteValide = [];

    candidati.forEach(cand => {
        const firma = firmaConfigurazionePropostaTurni(cand.regole, cand.offsets);
        if (firmeViste.has(firma)) return;
        if (cand.res.deficitTotale > resAttuale.deficitTotale) return;
        if (!isRisultatoMiglioreTurni(cand.res, resAttuale)) return;
        firmeViste.add(firma);
        proposteValide.push(cand);
    });

    proposteValide.sort(confrontaProposteMigliorePrimaTurni);

    const perfettaSenzaAssunzioni = proposteValide.find(
        p => p.nuoviCount === 0 && p.res.giorniScoperti === 0 && p.res.giorniEsubero === 0
    );
    if (perfettaSenzaAssunzioni) {
        proposteValide.length = 0;
        proposteValide.push(perfettaSenzaAssunzioni);
    } else {
        const conAss = proposteValide.find(p => p.nuoviCount > 0);
        const senzaAss = proposteValide.find(p => p.nuoviCount === 0);
        proposteValide.length = 0;
        if (conAss) proposteValide.push(conAss);
        if (senzaAss) proposteValide.push(senzaAss);
    }

    btnCalcola.classList.remove('in-calcolo');
    btnCalcola.disabled = false;

    if (proposteValide.length === 0) {
        box.classList.add('hidden');
        box.innerHTML = '';
        btnCalcola.textContent = 'HAI GIÀ LA SOLUZIONE OTTIMALE';
        return;
    }

    btnCalcola.textContent = 'CALCOLA SOLUZIONE OTTIMALE';

    let html = '';

    proposteValide.forEach((prop, idx) => {
        const isUltima = idx === proposteValide.length - 1;
        html += `<div class="scheda-proposta-turno ${isUltima ? 'ultima-proposta' : ''}">
            <div class="scheda-proposta-titolo">Opzione ${idx + 1} • ${prop.titoloBase}</div>
            <div class="scheda-proposta-esito">Risultato: ${formattaBilancioCoperturaTurni(prop.res)}</div>
            ${prop.righeDettaglio.map(r => `<div class="lista-ottimizzazione-item">${r}</div>`).join('')}
            <button type="button" id="${prop.id}" class="btn btn-turni-full margine-top-10">SIMULA QUESTA SOLUZIONE</button>
        </div>`;
    });

    box.innerHTML = html;
    box.classList.remove('hidden');

    proposteValide.forEach(prop => {
        const btnOpt = document.getElementById(prop.id);
        if (btnOpt) {
            btnOpt.onclick = function() {
                statoTurniCorrenteUI.regole_autisti = prop.regole.map((item, i) => {
                    const pulito = {
                        ...item,
                        sfalzo: item.modalita === 'FISSO' ? 0 : prop.offsets[i]
                    };
                    delete pulito.isNuovoAssunto;
                    return pulito;
                });
                box.classList.add('hidden');
                inModalitaSimulazioneTurni = true;
                idSimulazioneCorrenteTurni = null;
                nomeSimulazioneCorrenteTurni = '';
                segnaModificheTurniNonSalvate();
                aggiornaTuttaUITurni();
            };
        }
    });
}

function generaNomeSimulazioneParlante(numMezzi, numAutisti) {
    const esistenti = getSimulazioniSalvateTurni();
    let maxProg = 0;
    esistenti.forEach(s => {
        const match = String(s.nome_simulazione || '').match(/^Simulazione\s+(\d+)/i);
        if (match) {
            const val = parseInt(match[1], 10);
            if (val > maxProg) maxProg = val;
        }
    });
    const nextNum = maxProg + 1;
    const labelMezzi = numMezzi === 1 ? '1 mezzo' : `${numMezzi} mezzi`;
    const labelAutisti = numAutisti === 1 ? '1 autista' : `${numAutisti} autisti`;
    return `Simulazione ${nextNum} • ${labelMezzi}, ${labelAutisti}`;
}

let timerAutoSaveSimulazioneTurni = null;

function firmaConfigurazioneSimulazioneTurni(numMezzi, regoleList) {
    const norm = (regoleList || []).map(r => {
        const item = normalizzaRegolaTurnoPrt(r);
        return {
            c: String(item.codice_autista || '').startsWith('NEW_') ? 'NEW' : item.codice_autista,
            m: item.modalita,
            t: item.turno,
            l: item.giorni_lavoro,
            r: item.giorni_riposo,
            s: item.modalita === 'FISSO' ? 0 : (Number(item.sfalzo) || 0),
            f: item.modalita === 'FISSO' ? [...(item.giorni_fissi || [])].sort() : []
        };
    }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return JSON.stringify({ v: Number(numMezzi) || 0, a: norm });
}

let promessaAutoSaveSimulazioneTurni = null;

function salvaSimulazioneAutomaticaTurniDb() {
    clearTimeout(timerAutoSaveSimulazioneTurni);
    timerAutoSaveSimulazioneTurni = setTimeout(() => {
        timerAutoSaveSimulazioneTurni = null;
        eseguiSalvataggioSimulazioneTurniDb();
    }, 350);
}

function eseguiSalvataggioSimulazioneTurniDb() {
    promessaAutoSaveSimulazioneTurni = (async () => {
        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        if (!token || !idPartnerTurniCorrente) return;

        const numMezzi = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
        const regolePulite = statoTurniCorrenteUI.regole_autisti.map(r => {
            const norm = normalizzaRegolaTurnoPrt(r);
            delete norm.isNuovoAssunto;
            return norm;
        });
        const numAutisti = regolePulite.length;
        const labelMezzi = numMezzi === 1 ? '1 mezzo' : `${numMezzi} mezzi`;
        const labelAutisti = numAutisti === 1 ? '1 autista' : `${numAutisti} autisti`;

        const firmaAttuale = firmaConfigurazioneSimulazioneTurni(numMezzi, regolePulite);
        const esistentiSim = getSimulazioniSalvateTurni();
        const duplicato = esistentiSim.find(s =>
            firmaConfigurazioneSimulazioneTurni(s.num_veicoli_target, s.regole_autisti) === firmaAttuale
        );

        const targetIdDaAggiornare = duplicato ? duplicato.id : idSimulazioneCorrenteTurni;

        if (duplicato && idSimulazioneCorrenteTurni && duplicato.id !== idSimulazioneCorrenteTurni) {
            await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idSimulazioneCorrenteTurni)}`, {
                method: 'DELETE',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token
                }
            });
            pianificazioniTurniSalvate = pianificazioniTurniSalvate.filter(p => p.id !== idSimulazioneCorrenteTurni);
        }

        if (targetIdDaAggiornare) {
            const simRef = pianificazioniTurniSalvate.find(p => p.id === targetIdDaAggiornare);
            const nomeBase = simRef ? simRef.nome_simulazione : nomeSimulazioneCorrenteTurni;
            const prefissoNum = (String(nomeBase || '').match(/^(Simulazione\s+\d+)/i) || [])[1] || 'Simulazione';
            const nomeAggiornato = `${prefissoNum} • ${labelMezzi}, ${labelAutisti}`;
            const resPatch = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(targetIdDaAggiornare)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': chiaveAnon,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({
                    nome_simulazione: nomeAggiornato,
                    num_veicoli_target: numMezzi,
                    regole_autisti: regolePulite,
                    created_at: new Date().toISOString()
                })
            });
            if (resPatch.ok) {
                const updatedRows = await resPatch.json();
                if (updatedRows && updatedRows.length > 0) {
                    idSimulazioneCorrenteTurni = targetIdDaAggiornare;
                    nomeSimulazioneCorrenteTurni = nomeAggiornato;
                    pianificazioniTurniSalvate = pianificazioniTurniSalvate.map(p =>
                        p.id === targetIdDaAggiornare ? updatedRows[0] : p
                    );
                    salvaCachePartner('turni', {
                        idPartner: idPartnerTurniCorrente,
                        flotta: flottaTurniDb,
                        conducenti: conducentiTurniDb,
                        pianificazioni: pianificazioniTurniSalvate,
                        eccezioni: eccezioniTurniSalvate
                    });
                    renderizzaSimulazioniSalvateTurni();
                }
            }
            return;
        }

        const nomeNuovo = generaNomeSimulazioneParlante(numMezzi, numAutisti);
        const resPost = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni", {
            method: 'POST',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                id_partner: idPartnerTurniCorrente,
                tipo: 'SIMULAZIONE',
                nome_simulazione: nomeNuovo,
                data_decorrenza: getOggiIsoTurni(),
                num_veicoli_target: numMezzi,
                regole_autisti: regolePulite
            })
        });

        if (resPost.ok) {
            const createdRows = await resPost.json();
            if (createdRows && createdRows.length > 0) {
                idSimulazioneCorrenteTurni = createdRows[0].id;
                nomeSimulazioneCorrenteTurni = createdRows[0].nome_simulazione;
                inModalitaSimulazioneTurni = true;
                pianificazioniTurniSalvate.push(createdRows[0]);
                salvaCachePartner('turni', {
                    idPartner: idPartnerTurniCorrente,
                    flotta: flottaTurniDb,
                    conducenti: conducentiTurniDb,
                    pianificazioni: pianificazioniTurniSalvate,
                    eccezioni: eccezioniTurniSalvate
                });
                renderizzaSimulazioniSalvateTurni();
            }
        }
    })().finally(() => {
        promessaAutoSaveSimulazioneTurni = null;
    });
    return promessaAutoSaveSimulazioneTurni;
}

async function esciDaModalitaSimulazioneTurni() {
    const btnEsci = document.getElementById('btn_esci_simulazione_turni');
    if (btnEsci) btnEsci.disabled = true;
    try {
        if (timerAutoSaveSimulazioneTurni) {
            clearTimeout(timerAutoSaveSimulazioneTurni);
            timerAutoSaveSimulazioneTurni = null;
            await eseguiSalvataggioSimulazioneTurniDb();
        } else if (promessaAutoSaveSimulazioneTurni) {
            await promessaAutoSaveSimulazioneTurni;
        }
        caricaStatoTurniPerMeseSelezionato();
    } finally {
        if (btnEsci) btnEsci.disabled = false;
    }
}

function caricaSimulazioneInAnteprimaTurni(sim) {
    if (!sim) return;
    inModalitaSimulazioneTurni = true;
    idSimulazioneCorrenteTurni = sim.id;
    nomeSimulazioneCorrenteTurni = sim.nome_simulazione || 'Simulazione salvata';
    statoTurniCorrenteUI = {
        num_veicoli_target: parseInt(sim.num_veicoli_target, 10) || 0,
        regole_autisti: clonaRegoleTurni(sim.regole_autisti)
    };
    modificheTurniNonSalvate = false;
    const boxRis = document.getElementById('box_risultato_ottimale');
    if (boxRis) boxRis.classList.add('hidden');
    aggiornaTuttaUITurni();
}

async function eliminaPianificazioneTurniDb(idPiano) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token || !idPiano) return;

    const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idPiano)}`, {
        method: 'DELETE',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token
        }
    });

    if (res.ok) {
        svuotaCacheOperativaDaTurni();
        if (idSimulazioneCorrenteTurni === idPiano) {
            clearTimeout(timerAutoSaveSimulazioneTurni);
            timerAutoSaveSimulazioneTurni = null;
            inModalitaSimulazioneTurni = false;
            idSimulazioneCorrenteTurni = null;
            nomeSimulazioneCorrenteTurni = '';
            modificheTurniNonSalvate = false;
        }
        await caricaDatiTurniDb(false);
    }
}

async function salvaEccezioneTurnoDb(dataIso, codiceAutista, nuovoStato, statoTeorico) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    const chiaveExc = `${dataIso}_${codiceAutista}`;

    if (nuovoStato === statoTeorico) {
        delete eccezioniTurniSalvate[chiaveExc];
    } else {
        eccezioniTurniSalvate[chiaveExc] = nuovoStato;
    }

    salvaCachePartner('turni', {
        idPartner: idPartnerTurniCorrente,
        flotta: flottaTurniDb,
        conducenti: conducentiTurniDb,
        pianificazioni: pianificazioniTurniSalvate,
        eccezioni: eccezioniTurniSalvate
    });
    svuotaCacheOperativaDaTurni();
    renderizzaCalendarioETabelloneTurni();

    if (!token || !idPartnerTurniCorrente) return;

    if (nuovoStato === statoTeorico) {
        await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/eccezioni_turni?id_partner=eq.${idPartnerTurniCorrente}&data_giorno=eq.${encodeURIComponent(dataIso)}&codice_autista=eq.${encodeURIComponent(codiceAutista)}`, {
            method: 'DELETE',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token
            }
        });
    } else {
        await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/eccezioni_turni?on_conflict=id_partner,data_giorno,codice_autista", {
            method: 'POST',
            headers: {
                'apikey': chiaveAnon,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
                'Prefer': 'resolution=merge-duplicates,return=minimal'
            },
            body: JSON.stringify({
                id_partner: idPartnerTurniCorrente,
                data_giorno: dataIso,
                codice_autista: codiceAutista,
                stato: nuovoStato
            })
        });
    }
}

function renderizzaPianificazioniFutureTurni() {
    const box = document.getElementById('box_pianificazioni_future');
    const lista = document.getElementById('lista_pianificazioni_future');
    const oggiIso = getOggiIsoTurni();

    const future = getPianiRealiTurni().filter(p => p.data_decorrenza > oggiIso);

    if (future.length === 0) {
        box.classList.add('hidden');
        return;
    }

    box.classList.remove('hidden');
    lista.innerHTML = '';

    future.forEach(p => {
        const parti = p.data_decorrenza.split('-');
        const dataIt = `${parti[2]}/${parti[1]}/${parti[0]}`;
        const numAutisti = Array.isArray(p.regole_autisti) ? p.regole_autisti.length : 0;
        const numMezziEff = risolviTargetVeicoliPianoTurni(p, p.data_decorrenza);
        const infoTargheUsc = (Array.isArray(p.targhe_veicoli_uscenti) && p.targhe_veicoli_uscenti.length > 0)
            ? ` • Fuori servizio: ${p.targhe_veicoli_uscenti.join(', ')}`
            : '';
        const riga = document.createElement('div');
        riga.className = 'riga-piano-futuro';
        riga.innerHTML = `
            <div class="riga-piano-info">
                <strong>Dal ${dataIt}</strong>
                <span class="riga-piano-sub">${numMezziEff} mezzi • ${numAutisti} autisti${infoTargheUsc}</span>
            </div>
            <div class="azioni-piano-futuro">
                <button type="button" class="btn-mini" data-azione="elimina">Elimina</button>
            </div>
        `;
        riga.querySelector('[data-azione="elimina"]').onclick = function() {
            mostraModaleConfermaTurni({
                titolo: 'Annulla Pianificazione Futura',
                testo: `Vuoi davvero eliminare la pianificazione programmata dal ${dataIt}?`,
                soloOk: false
            }).then(confermato => {
                if (confermato) eliminaPianificazioneTurniDb(p.id);
            });
        };
        lista.appendChild(riga);
    });
}

function renderizzaSimulazioniSalvateTurni() {
    const box = document.getElementById('box_simulazioni_salvate');
    const lista = document.getElementById('lista_simulazioni_salvate');
    if (!box || !lista) return;

    const simulazioni = getSimulazioniSalvateTurni();
    if (simulazioni.length === 0) {
        box.classList.add('hidden');
        return;
    }

    box.classList.remove('hidden');
    lista.innerHTML = '';

    simulazioni.forEach(sim => {
        let dataCreazioneIt = '';
        if (sim.created_at) {
            const dt = new Date(sim.created_at);
            if (!isNaN(dt.getTime())) {
                dataCreazioneIt = dt.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
            }
        }
        const riga = document.createElement('div');
        riga.className = 'riga-piano-futuro';
        riga.innerHTML = `
            <div class="riga-piano-info">
                <strong>${sim.nome_simulazione || 'Simulazione'}</strong>
                ${dataCreazioneIt ? `<span class="riga-piano-sub">Salvata il ${dataCreazioneIt}</span>` : ''}
            </div>
            <div class="azioni-piano-futuro">
                <button type="button" class="btn-mini" data-azione="simula">Simula</button>
                <button type="button" class="btn-mini" data-azione="applica">Applica</button>
                <button type="button" class="btn-mini" data-azione="elimina">Elimina</button>
            </div>
        `;
        riga.querySelector('[data-azione="simula"]').onclick = function() {
            caricaSimulazioneInAnteprimaTurni(sim);
        };
        riga.querySelector('[data-azione="applica"]').onclick = async function() {
            caricaSimulazioneInAnteprimaTurni(sim);
            await avviaFlussoApplicaAlRealeTurni();
        };
        riga.querySelector('[data-azione="elimina"]').onclick = function() {
            eliminaPianificazioneTurniDb(sim.id);
        };
        lista.appendChild(riga);
    });
}

function formattaSintesiRegolaTurni(r) {
    const norm = normalizzaRegolaTurnoPrt(r);
    const prefissoBlocco = norm.bloccato ? '<span class="badge-bloccato-tag">BLOCCATO</span> • ' : '';
    if (norm.modalita === 'FISSO') {
        const attivi = ORDINE_GIORNI_TURNI_LUN_DOM
            .filter(g => (norm.giorni_fissi || []).includes(g.idx))
            .map(g => g.label.toUpperCase());
        const testoFisso = attivi.length > 0 ? `FISSO • ${attivi.join(', ')}` : 'FISSO • NESSUN GIORNO';
        return `${prefissoBlocco}${testoFisso}`;
    }
    return `${prefissoBlocco}CICLICO ${norm.turno}`;
}

function renderizzaCardsAutistiTurni() {
    const container = document.getElementById('lista_card_autisti_turni');
    container.innerHTML = '';

    statoTurniCorrenteUI.regole_autisti = statoTurniCorrenteUI.regole_autisti.map(normalizzaRegolaTurnoPrt);
    statoTurniCorrenteUI.regole_autisti.sort((a, b) =>
        a.nome_label.localeCompare(b.nome_label, 'it', { sensitivity: 'base' })
    );

    const puoRimuovere = statoTurniCorrenteUI.regole_autisti.length > 1;

    statoTurniCorrenteUI.regole_autisti.forEach((regola) => {
        const card = document.createElement('div');
        card.className = 'card-bacheca-minimal' + (cardTurniAperte.has(regola.codice_autista) ? ' aperta' : '');

        const isCiclico = regola.modalita !== 'FISSO';
        const isBloccato = !!regola.bloccato;
        const valSelectTurno = MAPPA_TURNI_AMMESSI_PRT.has(regola.turno) ? regola.turno : '6+2';

        const opzioniTurniHtml = TURNI_AMMESSI_PRT.map(t =>
            `<option value="${t.turno}" ${valSelectTurno === t.turno ? 'selected' : ''}>${t.label}</option>`
        ).join('');

        let bottoniGiorniHtml = '';
        ORDINE_GIORNI_TURNI_LUN_DOM.forEach(g => {
            const attivo = (regola.giorni_fissi || []).includes(g.idx);
            bottoniGiorniHtml += `<button type="button" class="btn-giorno-sett ${attivo ? 'attivo' : ''}" data-day="${g.idx}">${g.label}</button>`;
        });

        const chkId = `chk_blocco_${regola.codice_autista}`;

        card.innerHTML = `
            <div class="bacheca-header-touch">
                <div class="bacheca-info-sintesi">
                    <div class="bacheca-riga-intestazione">
                        <span class="bacheca-data-evidenziata">${regola.nome_label}</span>
                        <span class="cal-badge-stato">${formattaSintesiRegolaTurni(regola)}</span>
                    </div>
                </div>
                <svg class="icona-tendina-mini" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </div>
            <div class="bacheca-body-dettaglio">
                <div class="riga-blocco-autista">
                    <input type="checkbox" id="${chkId}" class="checkbox-blocco-autista" data-field="bloccato" ${isBloccato ? 'checked' : ''} data-no-dirty="true">
                    <label for="${chkId}" class="label-blocco-autista">Mantieni turnazione attuale</label>
                </div>

                <div class="form-row-turni">
                    <label class="label-mini">Regime Turnazione</label>
                    <select class="select-prt" data-field="modalita" data-no-dirty="true">
                        <option value="CICLICO" ${isCiclico ? 'selected' : ''}>Turnazione Ciclica</option>
                        <option value="FISSO" ${!isCiclico ? 'selected' : ''}>Giorni Fissi Settimanali</option>
                    </select>
                </div>

                <div class="${isCiclico ? '' : 'hidden'}" data-box="ciclico">
                    <div class="form-row-turni">
                        <label class="label-mini">Schema Lavoro + Riposo</label>
                        <select class="select-prt" data-field="turno_preset" data-no-dirty="true">${opzioniTurniHtml}</select>
                    </div>
                </div>

                <div class="form-row-turni ${!isCiclico ? '' : 'hidden'}" data-box="fisso">
                    <label class="label-mini">Giorni Operativi nella Settimana</label>
                    <div class="griglia-giorni-fissi">${bottoniGiorniHtml}</div>
                </div>

                ${puoRimuovere ? `
                <div class="riga-rimuovi-demo">
                    <button type="button" class="btn-mini" data-action="rimuovi_autista">Rimuovi autista</button>
                </div>` : ''}
            </div>
        `;

        card.querySelector('.bacheca-header-touch').onclick = function() {
            if (card.classList.contains('aperta')) {
                card.classList.remove('aperta');
                cardTurniAperte.delete(regola.codice_autista);
            } else {
                card.classList.add('aperta');
                cardTurniAperte.add(regola.codice_autista);
            }
        };

        card.querySelector('[data-field="bloccato"]').onchange = function() {
            regola.bloccato = this.checked;
            segnaModificheTurniNonSalvate();
            aggiornaTuttaUITurni();
        };

        card.querySelector('[data-field="modalita"]').onchange = function() {
            regola.modalita = this.value;
            if (regola.modalita === 'FISSO' && (!regola.giorni_fissi || regola.giorni_fissi.length === 0)) {
                regola.giorni_fissi = [1, 2, 3, 4, 5, 6];
            }
            segnaModificheTurniNonSalvate();
            aggiornaTuttaUITurni();
        };

        card.querySelector('[data-field="turno_preset"]').onchange = function() {
            const schema = MAPPA_TURNI_AMMESSI_PRT.get(this.value) || TURNI_AMMESSI_PRT[0];
            regola.turno = schema.turno;
            regola.giorni_lavoro = schema.l;
            regola.giorni_riposo = schema.r;
            if (regola.sfalzo >= schema.l + schema.r) regola.sfalzo = 0;
            segnaModificheTurniNonSalvate();
            aggiornaTuttaUITurni();
        };

        card.querySelectorAll('.btn-giorno-sett').forEach(btnG => {
            btnG.onclick = function() {
                const dayIdx = parseInt(this.getAttribute('data-day'), 10);
                const setGiorni = new Set(regola.giorni_fissi || []);
                if (setGiorni.has(dayIdx)) {
                    setGiorni.delete(dayIdx);
                } else {
                    setGiorni.add(dayIdx);
                }
                regola.giorni_fissi = Array.from(setGiorni);
                segnaModificheTurniNonSalvate();
                aggiornaTuttaUITurni();
            };
        });

        const btnRimuovi = card.querySelector('[data-action="rimuovi_autista"]');
        if (btnRimuovi) {
            btnRimuovi.onclick = function() {
                statoTurniCorrenteUI.regole_autisti = statoTurniCorrenteUI.regole_autisti.filter(r => r.codice_autista !== regola.codice_autista);
                cardTurniAperte.delete(regola.codice_autista);
                inModalitaSimulazioneTurni = true;
                segnaModificheTurniNonSalvate();
                aggiornaTuttaUITurni();
            };
        }

        container.appendChild(card);
    });
}

function getNumeroGiorniMeseTurni(anno, meseIdx) {
    const isBisestile = (anno % 4 === 0 && anno % 100 !== 0) || (anno % 400 === 0);
    const giorniMesi = [31, isBisestile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return giorniMesi[meseIdx];
}

function renderizzaCalendarioETabelloneTurni() {
    const numGiorni = getNumeroGiorniMeseTurni(annoTurniCorrente, meseTurniCorrente);
    const containerRiepilogo = document.getElementById('contenitore_riepilogo_giorni');
    const tabellaExcel = document.getElementById('tabella_excel_turni');

    containerRiepilogo.innerHTML = '';
    let giorniScopertiMese = 0;

    const mappaAutistiMese = new Map();
    for (let g = 1; g <= numGiorni; g++) {
        const dIso = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, g);
        const confG = getRegoleEffettiveGiornoTurni(dIso);
        (confG.regole_autisti || []).forEach(r => {
            if (!mappaAutistiMese.has(r.codice_autista)) {
                mappaAutistiMese.set(r.codice_autista, r);
            }
        });
    }

    const autistiOrdinati = Array.from(mappaAutistiMese.values()).sort((a, b) =>
        String(a.nome_label || '').localeCompare(String(b.nome_label || ''), 'it', { sensitivity: 'base' })
    );

    if (autistiOrdinati.length === 0) {
        const contRiepVuoto = document.getElementById('contenitore_riepilogo_giorni');
        const tabExcelVuota = document.getElementById('tabella_excel_turni');
        const badgeRiep = document.getElementById('riepilogo_copertura_mese');
        if (badgeRiep) badgeRiep.textContent = '';
        if (contRiepVuoto) {
            contRiepVuoto.innerHTML = '<div class="msg-lista-info">Nessuna pianificazione turni attiva in questo periodo.</div>';
        }
        if (tabExcelVuota) {
            tabExcelVuota.innerHTML = '<tbody><tr><td class="msg-lista-info">Nessuna pianificazione turni attiva in questo periodo.</td></tr></tbody>';
        }
        return;
    }

    let theadHtml = '<thead><tr><th>Giorno</th>';
    autistiOrdinati.forEach(a => {
        const partiNome = String(a.nome_label || '').trim().split(/\s+/);
        const primaCol = partiNome[0] || '';
        const secondaCol = partiNome.slice(1).join(' ');
        theadHtml += `<th class="th-autista"><div class="th-autista-wrap"><span class="th-autista-col">${primaCol}</span>${secondaCol ? `<span class="th-autista-col">${secondaCol}</span>` : ''}</div></th>`;
    });
    theadHtml += '</tr></thead>';

    let tbodyHtml = '<tbody>';

    for (let g = 1; g <= numGiorni; g++) {
        const dataIso = formattaDataIsoTurni(annoTurniCorrente, meseTurniCorrente, g);
        const dataObj = new Date(annoTurniCorrente, meseTurniCorrente, g, 12, 0, 0);
        const nomeGiorno = GIORNI_SETTIMANA_TURNI_BREVE[dataObj.getDay()];
        const confGiorno = getRegoleEffettiveGiornoTurni(dataIso);
        const targetVeicoli = parseInt(confGiorno.num_veicoli_target, 10) || 0;

        let autistiAttivi = 0;
        const listaAssenti = [];
        const mappaStatiRiga = {};

        (confGiorno.regole_autisti || []).forEach(r => {
            const statoTeorico = calcolaStatoTeoricoGiornoTurni(r, dataObj);
            const chiaveExc = `${dataIso}_${r.codice_autista}`;
            const rawExc = eccezioniTurniSalvate[chiaveExc];
            const statoFinale = (rawExc === 'O' ? 'S' : rawExc) || statoTeorico;
            mappaStatiRiga[r.codice_autista] = {
                stato: statoFinale,
                teorico: statoTeorico
            };

            if (statoFinale === 'S') {
                autistiAttivi++;
            } else {
                const descMap = { R: 'Riposo', F: 'Ferie', P: 'Permesso', M: 'Malattia' };
                listaAssenti.push(`<span class="assente-nowrap">${r.nome_label} (${descMap[statoFinale] || statoFinale})</span>`);
            }
        });

        const scoperto = autistiAttivi < targetVeicoli;
        if (scoperto) giorniScopertiMese++;
        const autoOperative = Math.min(autistiAttivi, targetVeicoli);

        const rowRiep = document.createElement('div');
        rowRiep.className = 'cal-day-row';
        rowRiep.innerHTML = `
            <div class="cal-day-left">
                <span class="tacca-stato ${scoperto ? 'allerta' : ''}"></span>
                <span>${g} ${nomeGiorno}</span>
            </div>
            <div class="cal-day-right">
                <div class="${scoperto ? 'testo-rosso' : 'testo-verde'}">Autisti: ${autistiAttivi} • Auto operative: ${autoOperative}/${targetVeicoli}</div>
                <div class="cal-day-assenti">${listaAssenti.length > 0 ? listaAssenti.join(', ') : 'Tutti in servizio'}</div>
            </div>
        `;
        containerRiepilogo.appendChild(rowRiep);

        tbodyHtml += `<tr><td>${g} ${nomeGiorno}</td>`;
        autistiOrdinati.forEach(a => {
            const info = mappaStatiRiga[a.codice_autista];
            if (!info) {
                tbodyHtml += `<td><div class="cella-turno-vuota"></div></td>`;
            } else {
                const st = info.stato;
                const cls = `stato-${st.toLowerCase()}`;
                tbodyHtml += `<td><button type="button" class="btn-cella-turno ${cls}" data-data="${dataIso}" data-codice="${a.codice_autista}" data-nome="${a.nome_label}" data-teorico="${info.teorico}">${st}</button></td>`;
            }
        });
        tbodyHtml += '</tr>';
    }

    tbodyHtml += '</tbody>';
    tabellaExcel.innerHTML = theadHtml + tbodyHtml;

    const badgeCop = document.getElementById('riepilogo_copertura_mese');
    badgeCop.textContent = giorniScopertiMese === 0
        ? 'Copertura mese: 100% completa'
        : `Giorni scoperti nel mese: ${giorniScopertiMese}`;

    tabellaExcel.querySelectorAll('.btn-cella-turno').forEach(btn => {
        btn.onclick = function() {
            apriModaleEccezioneTurni(
                this.getAttribute('data-data'),
                this.getAttribute('data-codice'),
                this.getAttribute('data-nome'),
                this.getAttribute('data-teorico')
            );
        };
    });
}

function apriModaleEccezioneTurni(dataIso, codiceAutista, nomeAutista, statoTeorico) {
    const overlay = document.getElementById('modale_eccezione_giorno');
    const p = dataIso.split('-');
    const dataIt = `${p[2]}/${p[1]}/${p[0]}`;

    document.getElementById('titolo_modale_eccezione').textContent = `${nomeAutista} • ${dataIt}`;

    const opzioni = [
        { code: 'S', label: 'In servizio (S)' },
        { code: 'R', label: 'Riposo (R)' },
        { code: 'F', label: 'Ferie (F)' },
        { code: 'P', label: 'Permesso (P)' },
        { code: 'M', label: 'Malattia (M)' }
    ];

    const lista = document.getElementById('lista_bottoni_eccezione');
    lista.innerHTML = '';

    opzioni.forEach(op => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-modale-bianco btn-modale-full';
        btn.textContent = op.label;
        btn.onclick = function() {
            overlay.classList.add('hidden');
            gestisciSalvataggioEccezioneConControlloCorse(dataIso, codiceAutista, nomeAutista, op.code, statoTeorico);
        };
        lista.appendChild(btn);
    });

    overlay.classList.remove('hidden');
}

function aggiornaSituazioneAttualeUITurni() {
    const elSituazione = document.getElementById('testo_situazione_attuale');
    if (!elSituazione) return;

    const numVeicoli = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
    const regole = statoTurniCorrenteUI.regole_autisti || [];

    if (regole.length === 0) {
        elSituazione.innerHTML = `<span class="testo-rosso">Nessun conducente configurato</span>`;
        return;
    }

    const ctx = creaContestoSimulazione360Turni(regole);
    const offsets = regole.map(r => parseInt(r.sfalzo, 10) || 0);
    const res = analizzaCoperturaVeloceTurni(ctx, offsets, numVeicoli);
    elSituazione.innerHTML = formattaBilancioCoperturaTurni(res);
}

function aggiornaTuttaUITurni() {
    const testoMese = document.getElementById('testo_mese_selezionato');
    const inputMese = document.getElementById('input_mese_turni');
    testoMese.textContent = `${NOMI_MESI_TURNI[meseTurniCorrente]} ${annoTurniCorrente}`;
    inputMese.value = `${annoTurniCorrente}-${String(meseTurniCorrente + 1).padStart(2, '0')}`;

    document.getElementById('valore_num_veicoli').textContent = statoTurniCorrenteUI.num_veicoli_target;

    const btnCalcola = document.getElementById('btn_calcola_ottimale');
    if (btnCalcola && !btnCalcola.classList.contains('in-calcolo')) {
        btnCalcola.textContent = 'CALCOLA SOLUZIONE OTTIMALE';
    }

    const boxEsciSim = document.getElementById('box_esci_simulazione_turni');
    if (boxEsciSim) {
        boxEsciSim.classList.toggle('hidden', !(inModalitaSimulazioneTurni || modificheTurniNonSalvate));
    }

    aggiornaSituazioneAttualeUITurni();
    renderizzaPianificazioniFutureTurni();
    renderizzaSimulazioniSalvateTurni();
    renderizzaCardsAutistiTurni();
    renderizzaCalendarioETabelloneTurni();
}

function chiediDataDecorrenzaTurni() {
    return new Promise(resolve => {
        const oggiIso = getOggiIsoTurni();
        const overlay = document.getElementById('modale_salva_decorrenza');
        const inputDec = document.getElementById('input_data_decorrenza');
        const btnAnnulla = document.getElementById('btn_annulla_salva_dec');
        const btnConferma = document.getElementById('btn_conferma_salva_dec');

        inputDec.min = oggiIso;
        inputDec.value = oggiIso;
        overlay.classList.remove('hidden');

        btnAnnulla.onclick = function() {
            overlay.classList.add('hidden');
            resolve(null);
        };

        btnConferma.onclick = function() {
            const val = inputDec.value;
            if (!val) return;
            overlay.classList.add('hidden');
            resolve(val);
        };
    });
}

function mostraModaleConfermaTurni({ titolo = 'Attenzione', testo = '', soloOk = false, opzioniSelect = null, labelSelect = '' }) {
    return new Promise(resolve => {
        const overlay = document.getElementById('modale_conferma_turni');
        const elTitolo = document.getElementById('titolo_modale_conf_turni');
        const elTesto = document.getElementById('testo_modale_conf_turni');
        const boxSel = document.getElementById('box_select_modale_turni');
        const lblSel = document.getElementById('label_select_modale_turni');
        const selEl = document.getElementById('select_modale_turni');
        const boxBottoni = document.getElementById('bottoni_modale_conf_turni');
        const btnNo = document.getElementById('btn_modale_turni_no');
        const btnSi = document.getElementById('btn_modale_turni_si');

        elTitolo.textContent = titolo;
        elTesto.textContent = testo;

        if (Array.isArray(opzioniSelect) && opzioniSelect.length > 0) {
            boxSel.classList.remove('hidden');
            lblSel.textContent = labelSelect || 'Seleziona';
            selEl.innerHTML = opzioniSelect.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
        } else {
            boxSel.classList.add('hidden');
            selEl.innerHTML = '';
        }

        if (soloOk) {
            boxBottoni.classList.add('btn-singolo-container');
            btnNo.classList.add('hidden');
            btnSi.textContent = 'OK';
        } else {
            boxBottoni.classList.remove('btn-singolo-container');
            btnNo.classList.remove('hidden');
            btnNo.textContent = 'NO';
            btnSi.textContent = 'SI';
        }

        overlay.classList.remove('hidden');

        btnNo.onclick = function() {
            overlay.classList.add('hidden');
            resolve(soloOk ? true : null);
        };

        btnSi.onclick = function() {
            overlay.classList.add('hidden');
            if (soloOk) {
                resolve(true);
            } else if (Array.isArray(opzioniSelect) && opzioniSelect.length > 0) {
                resolve(selEl.value);
            } else {
                resolve(true);
            }
        };
    });
}

async function avviaFlussoApplicaAlRealeTurni() {
    const oggiIso = getOggiIsoTurni();
    const numVeicoliPiano = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
    const veicoliAttiviOggi = getVeicoliAttiviTurni();
    const numVeicoliReali = veicoliAttiviOggi.length;

    if (numVeicoliPiano > numVeicoliReali) {
        await mostraModaleConfermaTurni({
            titolo: 'Veicoli insufficienti in Flotta',
            testo: `Stai applicando un piano con ${numVeicoliPiano} veicoli, ma in Gestione Flotta ne risultano attivi ${numVeicoliReali}. Registra o riattiva prima il mezzo in Gestione Flotta.`,
            soloOk: true
        });
        return false;
    }

    if (numVeicoliPiano < numVeicoliReali) {
        const diffMezzi = numVeicoliReali - numVeicoliPiano;
        const confMezzi = await mostraModaleConfermaTurni({
            titolo: 'Veicoli in meno rispetto alla Flotta',
            testo: `In Gestione Flotta hai ${numVeicoliReali} mezzi attivi, mentre stai applicando un piano con ${numVeicoliPiano} veicoli. Dovrai scegliere ${diffMezzi === 1 ? 'il veicolo da mettere' : `i ${diffMezzi} veicoli da mettere`} fuori servizio dalla data di decorrenza. Vuoi procedere?`,
            soloOk: false
        });
        if (!confMezzi) return false;
    }

    const regoleCandidate = clonaRegoleTurni(statoTurniCorrenteUI.regole_autisti).map(normalizzaRegolaTurnoPrt);
    const virtuali = regoleCandidate.filter(r => String(r.codice_autista || '').startsWith('NEW_'));
    const codiciGiaNelPiano = new Set(
        regoleCandidate
            .filter(r => !String(r.codice_autista || '').startsWith('NEW_'))
            .map(r => r.codice_autista)
    );
    const nuoviConducentiRealiDisponibili = (conducentiTurniDb || []).filter(c => !codiciGiaNelPiano.has(c.codice));

    if (virtuali.length > nuoviConducentiRealiDisponibili.length) {
        await mostraModaleConfermaTurni({
            titolo: 'Nuovo autista non registrato',
            testo: 'Nel piano è presente un nuovo autista non ancora registrato. Inserisci prima il nuovo conducente in Gestione Dipendenti.',
            soloOk: true
        });
        return false;
    }

    const candidatiDisponibili = [...nuoviConducentiRealiDisponibili];
    for (const virt of virtuali) {
        if (candidatiDisponibili.length === 1) {
            const unico = candidatiDisponibili[0];
            const confUnico = await mostraModaleConfermaTurni({
                titolo: 'Conferma Nuovo Autista',
                testo: `Il nuovo autista è ${unico.label}?`,
                soloOk: false
            });
            if (!confUnico) return false;
            virt.codice_autista = unico.codice;
            virt.nome_label = unico.label;
            candidatiDisponibili.splice(0, 1);
        } else {
            const sceltoCodice = await mostraModaleConfermaTurni({
                titolo: 'Abbina Nuovo Autista',
                testo: `Seleziona il conducente reale registrato in Gestione Dipendenti da abbinare a ${virt.nome_label}:`,
                soloOk: false,
                labelSelect: 'Conducente registrato',
                opzioniSelect: candidatiDisponibili.map(c => ({ value: c.codice, label: c.label }))
            });
            if (!sceltoCodice) return false;
            const idxScelto = candidatiDisponibili.findIndex(c => c.codice === sceltoCodice);
            if (idxScelto === -1) return false;
            const sceltoObj = candidatiDisponibili[idxScelto];
            const confScelto = await mostraModaleConfermaTurni({
                titolo: 'Conferma Nuovo Autista',
                testo: `Confermi che il nuovo autista è ${sceltoObj.label}?`,
                soloOk: false
            });
            if (!confScelto) return false;
            virt.codice_autista = sceltoObj.codice;
            virt.nome_label = sceltoObj.label;
            candidatiDisponibili.splice(idxScelto, 1);
        }
    }

    const codiciFinaliPiano = new Set(regoleCandidate.map(r => r.codice_autista));
    const conducentiEsclusi = (conducentiTurniDb || []).filter(c => !codiciFinaliPiano.has(c.codice));

    if (conducentiEsclusi.length > 0) {
        const numAttiviReali = (conducentiTurniDb || []).length;
        const numPiano = regoleCandidate.length;
        const confMeno = await mostraModaleConfermaTurni({
            titolo: 'Autisti in meno',
            testo: `Hai ${numAttiviReali} conducenti abilitati alla guida attivi e stai applicando un piano con ${numPiano} autisti. Sei sicuro di voler procedere?`,
            soloOk: false
        });
        if (!confMeno) return false;
    }

    const dataDec = await chiediDataDecorrenzaTurni();
    if (!dataDec) return false;

    if (dataDec < oggiIso) {
        await mostraModaleConfermaTurni({
            titolo: 'Data non valida',
            testo: 'La data di decorrenza deve essere quella di oggi o una data futura.',
            soloOk: true
        });
        return false;
    }

    const dataPartsDec = dataDec.split('-');
    const dataItDec = `${dataPartsDec[2]}/${dataPartsDec[1]}/${dataPartsDec[0]}`;

    const targheGiaInUscitaPrima = getTargheUscentiProgrammateEntroDataTurni(dataDec, dataDec);
    const veicoliCandidatiUscita = veicoliAttiviOggi
        .filter(v => !targheGiaInUscitaPrima.has(v.targa))
        .sort((a, b) => String(a.modello || '').localeCompare(String(b.modello || ''), 'it') || String(a.targa || '').localeCompare(String(b.targa || ''), 'it'));

    const numMezziDaDisattivare = Math.max(0, veicoliCandidatiUscita.length - numVeicoliPiano);
    const targheVeicoliUscenti = [];

    for (let k = 1; k <= numMezziDaDisattivare; k++) {
        const opzioniVeicoli = veicoliCandidatiUscita.map(v => {
            const condFisso = v.codice_conducente_fisso
                ? (conducentiTurniDb || []).find(c => c.codice === v.codice_conducente_fisso)
                : null;
            const infoFisso = condFisso ? ` (Fisso: ${condFisso.label})` : '';
            return { value: v.targa, label: `${v.modello} - ${v.targa}${infoFisso}` };
        });

        const titoloMod = numMezziDaDisattivare === 1
            ? 'Veicolo fuori servizio'
            : `Veicolo fuori servizio (${k}/${numMezziDaDisattivare})`;
        const testoMod = dataDec <= oggiIso
            ? `Seleziona il veicolo che verrà messo subito fuori servizio da oggi (${dataItDec}):`
            : `Seleziona il veicolo che verrà messo automaticamente fuori servizio dal ${dataItDec}:`;

        const targaScelta = await mostraModaleConfermaTurni({
            titolo: titoloMod,
            testo: testoMod,
            soloOk: false,
            labelSelect: 'Veicolo da mettere fuori servizio',
            opzioniSelect: opzioniVeicoli
        });
        if (!targaScelta) return false;

        targheVeicoliUscenti.push(targaScelta);
        const idxRim = veicoliCandidatiUscita.findIndex(v => v.targa === targaScelta);
        if (idxRim !== -1) veicoliCandidatiUscita.splice(idxRim, 1);
    }

    let codiceAutistaUscente = null;
    if (conducentiEsclusi.length > 0) {
        const sceltoUscente = await mostraModaleConfermaTurni({
            titolo: 'Conducente in uscita',
            testo: `Quale conducente esce dalla turnazione? Verrà sospeso automaticamente dal ${dataItDec}.`,
            soloOk: false,
            labelSelect: 'Conducente da sospendere',
            opzioniSelect: conducentiEsclusi.map(c => ({ value: c.codice, label: c.label }))
        });
        if (!sceltoUscente) return false;
        codiceAutistaUscente = sceltoUscente;
    }

    const conflittiCorse = await trovaCorseAssegnateInConflittoPianoRealeTurni(dataDec, regoleCandidate, targheVeicoliUscenti);
    if (conflittiCorse.urgenti.length > 0) {
        const nUrg = conflittiCorse.urgenti.length;
        const confSgancio = await mostraModaleConfermaTurni({
            titolo: 'Servizi Assegnati nei Prossimi Giorni',
            testo: `Applicando questo piano, ${nUrg === 1 ? '1 servizio assegnato' : `${nUrg} servizi assegnati`} tra oggi e i prossimi 2 giorni ${nUrg === 1 ? 'tornerà' : 'torneranno'} automaticamente DA ASSEGNARE in Calendario (autista non in servizio o veicolo fuori servizio). Vuoi procedere?`,
            soloOk: false
        });
        if (!confSgancio) return false;
    }

    await eseguiSalvataggioRealeDefinitivoTurni(dataDec, numVeicoliPiano, regoleCandidate, codiceAutistaUscente, conflittiCorse.tutte, targheVeicoliUscenti);
    return true;
}

async function eseguiSalvataggioRealeDefinitivoTurni(dataDec, numVeicoliPiano, regoleFinali, codiceAutistaUscente, codiciCorseDaSganciare = [], targheVeicoliUscenti = []) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    if (!token || !idPartnerTurniCorrente) return;

    clearTimeout(timerAutoSaveSimulazioneTurni);

    await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id_partner=eq.${idPartnerTurniCorrente}&tipo=eq.REALE&data_decorrenza=eq.${encodeURIComponent(dataDec)}`, {
        method: 'DELETE',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token
        }
    });

    const regolePulite = regoleFinali.map(r => {
        const norm = normalizzaRegolaTurnoPrt(r);
        delete norm.isNuovoAssunto;
        return norm;
    });

    const oggiIso = getOggiIsoTurni();
    const targheUscentiPulite = Array.from(new Set((targheVeicoliUscenti || []).filter(Boolean)));
    const targheDaSalvareSulPiano = (dataDec > oggiIso && targheUscentiPulite.length > 0) ? targheUscentiPulite : null;

    const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni", {
        method: 'POST',
        headers: {
            'apikey': chiaveAnon,
            'Authorization': 'Bearer ' + token,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        },
        body: JSON.stringify({
            id_partner: idPartnerTurniCorrente,
            tipo: 'REALE',
            nome_simulazione: null,
            data_decorrenza: dataDec,
            num_veicoli_target: numVeicoliPiano,
            flotta_reale_ref: dataDec <= oggiIso ? numVeicoliPiano : getConteggioVeicoliRealiTurni(),
            regole_autisti: regolePulite,
            codice_autista_uscente: codiceAutistaUscente || null,
            targhe_veicoli_uscenti: targheDaSalvareSulPiano
        })
    });

    if (res.ok) {
        if (idSimulazioneCorrenteTurni) {
            if (dataDec <= oggiIso) {
                await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idSimulazioneCorrenteTurni)}`, {
                    method: 'DELETE',
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token
                    }
                });
            } else {
                await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/pianificazioni_turni?id=eq.${encodeURIComponent(idSimulazioneCorrenteTurni)}`, {
                    method: 'PATCH',
                    headers: {
                        'apikey': chiaveAnon,
                        'Authorization': 'Bearer ' + token,
                        'Content-Type': 'application/json',
                        'Prefer': 'return=minimal'
                    },
                    body: JSON.stringify({
                        data_decorrenza: dataDec,
                        num_veicoli_target: numVeicoliPiano,
                        regole_autisti: regolePulite
                    })
                });
            }
        }
        if (Array.isArray(codiciCorseDaSganciare) && codiciCorseDaSganciare.length > 0) {
            await sganciaCorseAssegnateTurniDb(codiciCorseDaSganciare, token, chiaveAnon);
        }
        if (targheUscentiPulite.length > 0 && dataDec <= oggiIso) {
            await applicaFuoriServizioVeicoliUscentiDb(targheUscentiPulite, dataDec, token, chiaveAnon);
        }
        if (codiceAutistaUscente && dataDec <= oggiIso) {
            await applicaSospensioneAutistaUscenteDb(codiceAutistaUscente, token, chiaveAnon);
        }
        svuotaCacheOperativaDaTurni();
        inModalitaSimulazioneTurni = false;
        idSimulazioneCorrenteTurni = null;
        nomeSimulazioneCorrenteTurni = '';
        modificheTurniNonSalvate = false;
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
        await caricaDatiTurniDb(false);
    }
}

function avviaStampaA4Turni(tipo) {
    if (!accessoProTurniAttivo) return;
    const nomeMese = NOMI_MESI_TURNI[meseTurniCorrente];
    const titoloOriginale = document.title;

    document.getElementById('print_titolo').textContent =
        tipo === 'riepilogo'
            ? `Riepilogo Turni ${nomeMese} ${annoTurniCorrente}`
            : `Tabellone Mensile ${nomeMese} ${annoTurniCorrente}`;
    document.getElementById('print_sottotitolo').textContent =
        `Veicoli in flotta: ${statoTurniCorrenteUI.num_veicoli_target} • Conducenti: ${statoTurniCorrenteUI.regole_autisti.length}`;

    document.title = tipo === 'riepilogo'
        ? `Riepilogo_Turni_${nomeMese}_${annoTurniCorrente}`
        : `Tabellone_Mensile_${nomeMese}_${annoTurniCorrente}`;

    document.body.className = tipo === 'riepilogo' ? 'page-turni print-riepilogo' : 'page-turni print-tabellone';

    const ripristina = () => {
        document.body.className = 'page-turni';
        document.title = titoloOriginale;
        window.removeEventListener('afterprint', ripristina);
    };
    window.addEventListener('afterprint', ripristina);

    setTimeout(() => {
        window.print();
        setTimeout(ripristina, 500);
    }, 60);
}

function raccogliGrigliaAnnualeAutistaTurni(autista, anno) {
    const giorniSettLettera = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
    let totS = 0;
    let totR = 0;
    let totF = 0;
    let totP = 0;
    let totM = 0;
    const griglia = Array.from({ length: 12 }, () => ({}));

    for (let m = 0; m < 12; m++) {
        const nGg = getNumeroGiorniMeseTurni(anno, m);
        for (let g = 1; g <= nGg; g++) {
            const dataIso = formattaDataIsoTurni(anno, m, g);
            const dataObj = new Date(anno, m, g, 12, 0, 0);
            const confGiorno = getRegoleEffettiveGiornoTurni(dataIso);
            const regolaAutista = (confGiorno.regole_autisti || []).find(r => r.codice_autista === autista.codice_autista);
            const rawExc = eccezioniTurniSalvate[`${dataIso}_${autista.codice_autista}`];

            let stato = null;
            if (regolaAutista || rawExc) {
                const teorico = regolaAutista ? calcolaStatoTeoricoGiornoTurni(regolaAutista, dataObj) : 'R';
                stato = (rawExc === 'O' ? 'S' : rawExc) || teorico;
            }

            if (stato === 'S') totS++;
            else if (stato === 'R') totR++;
            else if (stato === 'F') totF++;
            else if (stato === 'P') totP++;
            else if (stato === 'M') totM++;

            griglia[m][g] = { dow: giorniSettLettera[dataObj.getDay()], stato };
        }
    }

    return { griglia, totS, totR, totF, totP, totM };
}

function avviaStampaCalendariAnnualiTurni() {
    if (!accessoProTurniAttivo) return;
    const contenitore = document.getElementById('contenitore_stampa_annuali');
    if (!contenitore) return;

    const mappaAutistiAnno = new Map();
    for (let m = 0; m < 12; m++) {
        const nGg = getNumeroGiorniMeseTurni(annoTurniCorrente, m);
        for (let g = 1; g <= nGg; g++) {
            const dIso = formattaDataIsoTurni(annoTurniCorrente, m, g);
            const confG = getRegoleEffettiveGiornoTurni(dIso);
            (confG.regole_autisti || []).forEach(r => {
                if (!mappaAutistiAnno.has(r.codice_autista)) {
                    mappaAutistiAnno.set(r.codice_autista, r);
                }
            });
        }
    }

    const autisti = Array.from(mappaAutistiAnno.values()).sort((a, b) =>
        String(a.nome_label || '').localeCompare(String(b.nome_label || ''), 'it', { sensitivity: 'base' })
    );
    if (autisti.length === 0) return;

    const colgroupMesi = NOMI_MESI_TURNI.map(() =>
        '<col class="annuale-col-num"><col class="annuale-col-dow"><col class="annuale-col-stato">'
    ).join('');
    const theadMesi = NOMI_MESI_TURNI.map(nomeMese => `<th colspan="3">${nomeMese}</th>`).join('');

    const htmlSchede = autisti.map(autista => {
        const { griglia, totS, totR, totF, totP, totM } = raccogliGrigliaAnnualeAutistaTurni(autista, annoTurniCorrente);
        let righeHtml = '';

        for (let g = 1; g <= 31; g++) {
            let celleHtml = '';
            for (let m = 0; m < 12; m++) {
                const cella = griglia[m][g];
                if (!cella) {
                    celleHtml += '<td colspan="3" class="annuale-cella-vuota"></td>';
                } else if (!cella.stato) {
                    celleHtml += `<td class="annuale-cella-num">${g}</td><td class="annuale-cella-dow">${cella.dow}</td><td class="annuale-cella-stato annuale-cella-vuota"></td>`;
                } else {
                    const clsStato = `stato-${cella.stato.toLowerCase()}`;
                    const testoStato = cella.stato === 'S' ? '' : cella.stato;
                    celleHtml += `<td class="annuale-cella-num">${g}</td><td class="annuale-cella-dow">${cella.dow}</td><td class="annuale-cella-stato ${clsStato}">${testoStato}</td>`;
                }
            }
            righeHtml += `<tr>${celleHtml}</tr>`;
        }

        return `
            <div class="scheda-annuale-autista">
                <div class="annuale-print-header">
                    <div class="annuale-print-titolo">Calendario ${annoTurniCorrente} - ${autista.nome_label}</div>
                    <div class="annuale-print-sub">Servizio: ${totS} • Riposi: ${totR} • Ferie: ${totF} • Permessi: ${totP} • Malattia: ${totM}</div>
                </div>
                <table class="tabella-annuale-print">
                    <colgroup>${colgroupMesi}</colgroup>
                    <thead><tr>${theadMesi}</tr></thead>
                    <tbody>${righeHtml}</tbody>
                </table>
                <div class="annuale-print-legenda">Casella bianca = In servizio (S) • <strong>R</strong> = Riposo • <strong>F</strong> = Ferie • <strong>P</strong> = Permesso • <strong>M</strong> = Malattia</div>
            </div>
        `;
    }).join('');

    contenitore.innerHTML = htmlSchede;

    const titoloOriginale = document.title;
    document.title = `Calendari_Annuali_${annoTurniCorrente}`;
    document.body.className = 'page-turni print-annuali';

    const ripristina = () => {
        document.body.className = 'page-turni';
        document.title = titoloOriginale;
        contenitore.innerHTML = '';
        window.removeEventListener('afterprint', ripristina);
    };
    window.addEventListener('afterprint', ripristina);

    setTimeout(() => {
        window.print();
        setTimeout(ripristina, 500);
    }, 60);
}

function inizializzaTurni() {
    document.getElementById('btn_mese_prec').onclick = () => {
        if (meseTurniCorrente === 0) {
            meseTurniCorrente = 11;
            annoTurniCorrente--;
        } else {
            meseTurniCorrente--;
        }
        if (!inModalitaSimulazioneTurni && !modificheTurniNonSalvate) caricaStatoTurniPerMeseSelezionato();
        else aggiornaTuttaUITurni();
    };

    document.getElementById('btn_mese_succ').onclick = () => {
        if (meseTurniCorrente === 11) {
            meseTurniCorrente = 0;
            annoTurniCorrente++;
        } else {
            meseTurniCorrente++;
        }
        if (!inModalitaSimulazioneTurni && !modificheTurniNonSalvate) caricaStatoTurniPerMeseSelezionato();
        else aggiornaTuttaUITurni();
    };

    const inputMese = document.getElementById('input_mese_turni');
    inputMese.onchange = (e) => {
        if (!e.target.value) return;
        const p = e.target.value.split('-').map(Number);
        annoTurniCorrente = p[0];
        meseTurniCorrente = p[1] - 1;
        if (!inModalitaSimulazioneTurni && !modificheTurniNonSalvate) caricaStatoTurniPerMeseSelezionato();
        else aggiornaTuttaUITurni();
    };

    const btnEsciSim = document.getElementById('btn_esci_simulazione_turni');
    if (btnEsciSim) {
        btnEsciSim.onclick = esciDaModalitaSimulazioneTurni;
    }

    document.getElementById('box_selettore_mese').onclick = () => {
        if (typeof inputMese.showPicker === 'function') inputMese.showPicker();
        else inputMese.click();
    };

    document.getElementById('btn_veicoli_meno').onclick = () => {
        const attuale = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
        statoTurniCorrenteUI.num_veicoli_target = Math.max(0, attuale - 1);
        segnaModificheTurniNonSalvate();
        aggiornaTuttaUITurni();
    };

    document.getElementById('btn_veicoli_piu').onclick = () => {
        const attuale = parseInt(statoTurniCorrenteUI.num_veicoli_target, 10) || 0;
        statoTurniCorrenteUI.num_veicoli_target = Math.min(99, attuale + 1);
        segnaModificheTurniNonSalvate();
        aggiornaTuttaUITurni();
    };

    document.getElementById('btn_calcola_ottimale').onclick = eseguiCalcoloOttimaleTurni;

    const boxDataDec = document.getElementById('box_input_data_decorrenza');
    const inputDataDec = document.getElementById('input_data_decorrenza');
    if (boxDataDec && inputDataDec) {
        boxDataDec.addEventListener('click', () => {
            if (typeof inputDataDec.showPicker === 'function') {
                inputDataDec.showPicker();
            } else {
                inputDataDec.focus();
                inputDataDec.click();
            }
        });
    }

    const overlayEccezione = document.getElementById('modale_eccezione_giorno');
    overlayEccezione.onclick = (e) => {
        if (e.target === overlayEccezione) {
            overlayEccezione.classList.add('hidden');
        }
    };

    document.getElementById('tab_vista_riepilogo').onclick = function() {
        vistaTurniAttiva = 'riepilogo';
        this.classList.add('attivo');
        document.getElementById('tab_vista_tabellone').classList.remove('attivo');
        document.getElementById('vista_riepilogo').classList.remove('hidden');
        document.getElementById('vista_tabellone').classList.add('hidden');
    };

    document.getElementById('tab_vista_tabellone').onclick = function() {
        vistaTurniAttiva = 'tabellone';
        this.classList.add('attivo');
        document.getElementById('tab_vista_riepilogo').classList.remove('attivo');
        document.getElementById('vista_tabellone').classList.remove('hidden');
        document.getElementById('vista_riepilogo').classList.add('hidden');
    };

    const overlayStampaTabellone = document.getElementById('modale_stampa_tabellone');
    overlayStampaTabellone.onclick = (e) => {
        if (e.target === overlayStampaTabellone) {
            overlayStampaTabellone.classList.add('hidden');
        }
    };

    document.getElementById('btn_stampa_riepilogo').onclick = () => avviaStampaA4Turni('riepilogo');
    document.getElementById('btn_stampa_tabellone').onclick = () => {
        overlayStampaTabellone.classList.remove('hidden');
    };
    document.getElementById('btn_opz_stampa_mese').onclick = () => {
        overlayStampaTabellone.classList.add('hidden');
        avviaStampaA4Turni('tabellone');
    };
    document.getElementById('btn_opz_scarica_pdf_annuali').onclick = () => {
        overlayStampaTabellone.classList.add('hidden');
        avviaStampaCalendariAnnualiTurni();
    };

    if (applicaStatoProTurni(leggiCachePartner('abbonamento'))) {
        aggiornaTuttaUITurni();
    }
    caricaDatiTurniDb(false);
}