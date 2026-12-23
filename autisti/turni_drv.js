const DATA_ANCORA_TURNI_DRV = '2026-01-01';
const GIORNI_SETTIMANA_TURNI_DRV_BREVE = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const GIORNI_SETTIMANA_TURNI_DRV_LETTERA = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
const NOMI_MESI_TURNI_DRV = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

let meseTurniDrvCorrente = new Date().getMonth();
let annoTurniDrvCorrente = new Date().getFullYear();
let vistaTurniDrvAttiva = 'mensile';
let ultimoRiepilogoTestoDrv = '';
let accessoProTurniDrvAttivo = false;
let datiTurniAutista = {
    caricati: false,
    codice_autista: '',
    nome_label: '',
    pianificazioni: [],
    eccezioniMap: {}
};

function applicaStatoProTurniDrv(statoAbb) {
    const contenutoEl = document.getElementById('contenuto_pro_turni_drv');
    const bloccoEl = document.getElementById('blocco_pro_turni_drv');
    const bottomBar = document.getElementById('bottom_bar_turni_drv');
    if (!contenutoEl || !bloccoEl) return false;

    if (!statoAbb) {
        contenutoEl.classList.add('hidden');
        bloccoEl.classList.add('hidden');
        if (bottomBar) bottomBar.classList.add('hidden');
        accessoProTurniDrvAttivo = false;
        return false;
    }

    if (statoAbb.pro_attivo === true) {
        accessoProTurniDrvAttivo = true;
        bloccoEl.classList.add('hidden');
        bloccoEl.innerHTML = '';
        contenutoEl.classList.remove('hidden');
        if (bottomBar) bottomBar.classList.remove('hidden');
        return true;
    }

    accessoProTurniDrvAttivo = false;
    datiTurniAutista.caricati = false;
    contenutoEl.classList.add('hidden');
    if (bottomBar) bottomBar.classList.add('hidden');

    const tabMese = document.getElementById('tabella_mensile_drv');
    const tabAnno = document.getElementById('tabella_annuale_drv');
    const riep = document.getElementById('riepilogo_turni_drv');
    if (tabMese) tabMese.innerHTML = '';
    if (tabAnno) tabAnno.innerHTML = '';
    if (riep) riep.textContent = '';

    bloccoEl.innerHTML = costruisciHtmlBloccoProAutista(
        'Turni e Riposi non disponibili',
        'La sezione Turni e Riposi è temporaneamente sospesa perché il Piano Pro aziendale è scaduto. Contatta la tua azienda per informazioni.'
    );
    bloccoEl.classList.remove('hidden');
    return false;
}

function escapeHtmlTurniDrv(testo) {
    return String(testo || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function parseDataIsoTurniDrv(isoStr) {
    const p = isoStr.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
}

function formattaDataIsoTurniDrv(anno, meseIdx, giorno) {
    return `${anno}-${String(meseIdx + 1).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`;
}

function diffGiorniDaAncoraTurniDrv(dataObj) {
    const ancora = parseDataIsoTurniDrv(DATA_ANCORA_TURNI_DRV);
    return Math.round((dataObj - ancora) / (1000 * 60 * 60 * 24));
}

function getNumeroGiorniMeseTurniDrv(anno, meseIdx) {
    const isBisestile = (anno % 4 === 0 && anno % 100 !== 0) || (anno % 400 === 0);
    const giorniMesi = [31, isBisestile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return giorniMesi[meseIdx];
}

function getPianoAttivoPerDataTurniDrv(dataIso) {
    const piani = datiTurniAutista.pianificazioni || [];
    let trovato = null;
    for (const p of piani) {
        if (p.data_decorrenza && p.data_decorrenza <= dataIso) {
            trovato = p;
        }
    }
    return trovato;
}

function calcolaStatoTeoricoGiornoTurniDrv(regola, dataObj) {
    if (regola.modalita === 'FISSO') {
        const giornoSettimana = dataObj.getDay();
        const giorniFissi = Array.isArray(regola.giorni_fissi) ? regola.giorni_fissi.map(Number) : [];
        return giorniFissi.includes(giornoSettimana) ? 'S' : 'R';
    }
    const lavoro = Math.max(1, parseInt(regola.giorni_lavoro, 10) || 6);
    const riposo = Math.max(1, parseInt(regola.giorni_riposo, 10) || 2);
    const ciclo = lavoro + riposo;
    const sfalzo = parseInt(regola.sfalzo, 10) || 0;
    const diff = diffGiorniDaAncoraTurniDrv(dataObj);
    const posizione = ((diff - sfalzo) % ciclo + ciclo) % ciclo;
    return posizione < lavoro ? 'S' : 'R';
}

function risolviStatoGiornoTurniDrv(dataIso, dataObj) {
    const piano = getPianoAttivoPerDataTurniDrv(dataIso);
    const regola = piano && piano.regola ? piano.regola : null;
    const rawExc = datiTurniAutista.eccezioniMap[dataIso];

    if (!regola && !rawExc) {
        return null;
    }

    const statoTeorico = regola ? calcolaStatoTeoricoGiornoTurniDrv(regola, dataObj) : 'R';
    return (rawExc === 'O' ? 'S' : rawExc) || statoTeorico;
}

function formattaMicroRiepilogoTurniDrv(totS, totR, totF, totP, totM) {
    return `Servizio: ${totS} • Riposi: ${totR} • Ferie: ${totF} • Permessi: ${totP} • Malattia: ${totM}`;
}

function applicaPayloadTurniAutista(payload) {
    if (!payload) return;

    const eccezioniMap = {};
    (payload.eccezioni || []).forEach(row => {
        if (row.data_giorno && row.stato) {
            eccezioniMap[row.data_giorno] = row.stato;
        }
    });

    const pianiOrdinati = Array.isArray(payload.pianificazioni)
        ? [...payload.pianificazioni].sort((a, b) => String(a.data_decorrenza || '').localeCompare(String(b.data_decorrenza || '')))
        : [];

    datiTurniAutista = {
        caricati: true,
        codice_autista: payload.codice_autista || '',
        nome_label: payload.nome_label || payload.codice_autista || '',
        pianificazioni: pianiOrdinati,
        eccezioniMap
    };

    aggiornaUITurniDrv();
}

async function caricaDatiTurniAutista(silenzioso = false) {
    const cacheAbb = leggiCacheAutista('abbonamento');
    const cacheTurni = leggiCacheAutista('turni');
    if (!silenzioso && cacheAbb) {
        const okCache = applicaStatoProTurniDrv(cacheAbb);
        if (okCache && cacheTurni && cacheTurni.pro_scaduto !== true) {
            applicaPayloadTurniAutista(cacheTurni);
        }
    } else if (!silenzioso) {
        applicaStatoProTurniDrv(null);
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const statoAbb = await recuperaStatoAbbonamentoAutista(true);
        if (!applicaStatoProTurniDrv(statoAbb)) return;

        const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/rpc/get_turni_personali_autista", {
            method: "POST",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        });

        if (!res.ok) throw new Error("Errore caricamento turni");

        const nuovoPayload = await res.json();
        if (!nuovoPayload) throw new Error("Utente non autorizzato");

        if (nuovoPayload.pro_scaduto === true) {
            applicaStatoProTurniDrv({ pro_attivo: false });
            return;
        }

        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cacheTurni)) {
            salvaCacheAutista('turni', nuovoPayload);
            applicaPayloadTurniAutista(nuovoPayload);
        } else if (!datiTurniAutista.caricati) {
            applicaPayloadTurniAutista(nuovoPayload);
        }
    } catch (e) {
        if (!cacheTurni && !datiTurniAutista.caricati && accessoProTurniDrvAttivo) {
            const tabMese = document.getElementById('tabella_mensile_drv');
            const tabAnno = document.getElementById('tabella_annuale_drv');
            if (tabMese) tabMese.innerHTML = '<tbody><tr><td class="msg-lista-errore">Impossibile caricare i turni. Riprova.</td></tr></tbody>';
            if (tabAnno) tabAnno.innerHTML = '<tbody><tr><td class="msg-lista-errore">Impossibile caricare i turni. Riprova.</td></tr></tbody>';
            const btnStampa = document.getElementById('btn_stampa_turni_drv');
            if (btnStampa) btnStampa.disabled = true;
        }
    }
}

function aggiornaControlliPeriodoTurniDrv() {
    const testoPeriodo = document.getElementById('testo_periodo_drv');
    const inputMese = document.getElementById('input_mese_turni_drv');
    const boxSelettore = document.getElementById('box_selettore_periodo_drv');

    if (vistaTurniDrvAttiva === 'mensile') {
        if (testoPeriodo) testoPeriodo.textContent = `${NOMI_MESI_TURNI_DRV[meseTurniDrvCorrente]} ${annoTurniDrvCorrente}`;
        if (inputMese) {
            inputMese.value = `${annoTurniDrvCorrente}-${String(meseTurniDrvCorrente + 1).padStart(2, '0')}`;
            inputMese.classList.remove('hidden');
        }
        if (boxSelettore) boxSelettore.classList.remove('periodo-solo-testo');
    } else {
        if (testoPeriodo) testoPeriodo.textContent = String(annoTurniDrvCorrente);
        if (inputMese) inputMese.classList.add('hidden');
        if (boxSelettore) boxSelettore.classList.add('periodo-solo-testo');
    }
}

function renderizzaTabelloneMensileDrv() {
    const tabella = document.getElementById('tabella_mensile_drv');
    const elRiepilogo = document.getElementById('riepilogo_turni_drv');
    const btnStampa = document.getElementById('btn_stampa_turni_drv');
    if (!tabella) return;

    if (!datiTurniAutista.caricati) {
        tabella.innerHTML = '<tbody><tr><td class="msg-lista-info">Caricamento in corso...</td></tr></tbody>';
        if (elRiepilogo) elRiepilogo.textContent = '';
        if (btnStampa) btnStampa.disabled = true;
        return;
    }

    const numGiorni = getNumeroGiorniMeseTurniDrv(annoTurniDrvCorrente, meseTurniDrvCorrente);
    let totS = 0;
    let totR = 0;
    let totF = 0;
    let totP = 0;
    let totM = 0;
    let giorniAttivi = 0;
    const righeGiorni = [];

    for (let g = 1; g <= numGiorni; g++) {
        const dataIso = formattaDataIsoTurniDrv(annoTurniDrvCorrente, meseTurniDrvCorrente, g);
        const dataObj = new Date(annoTurniDrvCorrente, meseTurniDrvCorrente, g, 12, 0, 0);
        const nomeGiorno = GIORNI_SETTIMANA_TURNI_DRV_BREVE[dataObj.getDay()];
        const stato = risolviStatoGiornoTurniDrv(dataIso, dataObj);

        if (stato) {
            giorniAttivi++;
            if (stato === 'S') totS++;
            else if (stato === 'R') totR++;
            else if (stato === 'F') totF++;
            else if (stato === 'P') totP++;
            else if (stato === 'M') totM++;
        }

        righeGiorni.push({ g, nomeGiorno, stato });
    }

    if (giorniAttivi === 0) {
        tabella.innerHTML = '<tbody><tr><td class="msg-lista-info">Nessuna pianificazione turni attiva in questo periodo.</td></tr></tbody>';
        ultimoRiepilogoTestoDrv = '';
        if (elRiepilogo) elRiepilogo.textContent = '';
        if (btnStampa) btnStampa.disabled = true;
        return;
    }

    const nomeSicuro = escapeHtmlTurniDrv(datiTurniAutista.nome_label);
    let html = `<thead><tr><th>Giorno</th><th class="th-autista-drv">${nomeSicuro}</th></tr></thead><tbody>`;

    righeGiorni.forEach(({ g, nomeGiorno, stato }) => {
        if (!stato) {
            html += `<tr><td>${g} ${nomeGiorno}</td><td><div class="cella-turno-drv stato-vuoto">-</div></td></tr>`;
        } else {
            const cls = `stato-${stato.toLowerCase()}`;
            html += `<tr><td>${g} ${nomeGiorno}</td><td><div class="cella-turno-drv ${cls}">${stato}</div></td></tr>`;
        }
    });

    html += '</tbody>';
    tabella.innerHTML = html;

    ultimoRiepilogoTestoDrv = formattaMicroRiepilogoTurniDrv(totS, totR, totF, totP, totM);
    if (elRiepilogo) elRiepilogo.textContent = ultimoRiepilogoTestoDrv;
    if (btnStampa) btnStampa.disabled = false;
}

function renderizzaTabelloneAnnualeDrv() {
    const tabella = document.getElementById('tabella_annuale_drv');
    const elRiepilogo = document.getElementById('riepilogo_turni_drv');
    const btnStampa = document.getElementById('btn_stampa_turni_drv');
    if (!tabella) return;

    if (!datiTurniAutista.caricati) {
        tabella.innerHTML = '<tbody><tr><td class="msg-lista-info">Caricamento in corso...</td></tr></tbody>';
        if (elRiepilogo) elRiepilogo.textContent = '';
        if (btnStampa) btnStampa.disabled = true;
        return;
    }

    let totS = 0;
    let totR = 0;
    let totF = 0;
    let totP = 0;
    let totM = 0;
    let giorniAttivi = 0;
    const griglia = Array.from({ length: 12 }, () => ({}));

    for (let m = 0; m < 12; m++) {
        const nGg = getNumeroGiorniMeseTurniDrv(annoTurniDrvCorrente, m);
        for (let g = 1; g <= nGg; g++) {
            const dataIso = formattaDataIsoTurniDrv(annoTurniDrvCorrente, m, g);
            const dataObj = new Date(annoTurniDrvCorrente, m, g, 12, 0, 0);
            const stato = risolviStatoGiornoTurniDrv(dataIso, dataObj);

            if (stato) {
                giorniAttivi++;
                if (stato === 'S') totS++;
                else if (stato === 'R') totR++;
                else if (stato === 'F') totF++;
                else if (stato === 'P') totP++;
                else if (stato === 'M') totM++;
            }

            griglia[m][g] = {
                dow: GIORNI_SETTIMANA_TURNI_DRV_LETTERA[dataObj.getDay()],
                stato
            };
        }
    }

    if (giorniAttivi === 0) {
        tabella.innerHTML = '<tbody><tr><td class="msg-lista-info">Nessuna pianificazione turni attiva in questo anno.</td></tr></tbody>';
        ultimoRiepilogoTestoDrv = '';
        if (elRiepilogo) elRiepilogo.textContent = '';
        if (btnStampa) btnStampa.disabled = true;
        return;
    }

    const colgroupMesi = NOMI_MESI_TURNI_DRV.map(() =>
        '<col class="annuale-col-num"><col class="annuale-col-dow"><col class="annuale-col-stato">'
    ).join('');
    const theadMesi = NOMI_MESI_TURNI_DRV.map(nomeMese => `<th colspan="3">${nomeMese}</th>`).join('');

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
                const contenutoStato = cella.stato === 'S'
                    ? '<span class="annuale-testo-s">S</span>'
                    : cella.stato;
                celleHtml += `<td class="annuale-cella-num">${g}</td><td class="annuale-cella-dow">${cella.dow}</td><td class="annuale-cella-stato ${clsStato}">${contenutoStato}</td>`;
            }
        }
        righeHtml += `<tr>${celleHtml}</tr>`;
    }

    tabella.innerHTML = `<colgroup>${colgroupMesi}</colgroup><thead><tr>${theadMesi}</tr></thead><tbody>${righeHtml}</tbody>`;

    ultimoRiepilogoTestoDrv = formattaMicroRiepilogoTurniDrv(totS, totR, totF, totP, totM);
    if (elRiepilogo) elRiepilogo.textContent = ultimoRiepilogoTestoDrv;
    if (btnStampa) btnStampa.disabled = false;
}

function aggiornaUITurniDrv() {
    aggiornaControlliPeriodoTurniDrv();
    if (vistaTurniDrvAttiva === 'mensile') {
        renderizzaTabelloneMensileDrv();
    } else {
        renderizzaTabelloneAnnualeDrv();
    }
}

function avviaStampaTurniDrv() {
    if (!accessoProTurniDrvAttivo) return;
    const btnStampa = document.getElementById('btn_stampa_turni_drv');
    if (btnStampa && btnStampa.disabled) return;

    const titoloOriginale = document.title;
    const nomeAutista = datiTurniAutista.nome_label || datiTurniAutista.codice_autista || '';
    const elTitolo = document.getElementById('print_titolo_drv');
    const elSotto = document.getElementById('print_sottotitolo_drv');

    if (vistaTurniDrvAttiva === 'mensile') {
        const nomeMese = NOMI_MESI_TURNI_DRV[meseTurniDrvCorrente];
        if (elTitolo) elTitolo.textContent = `Turni e Riposi ${nomeMese} ${annoTurniDrvCorrente} - ${nomeAutista}`;
        if (elSotto) elSotto.textContent = ultimoRiepilogoTestoDrv;
        document.title = `Turni_${nomeMese}_${annoTurniDrvCorrente}`;
        document.body.className = 'page-turni print-tabellone';
    } else {
        if (elTitolo) elTitolo.textContent = `Calendario ${annoTurniDrvCorrente} - ${nomeAutista}`;
        if (elSotto) elSotto.textContent = ultimoRiepilogoTestoDrv;
        document.title = `Calendario_Annuale_${annoTurniDrvCorrente}`;
        document.body.className = 'page-turni print-annuali';
    }

    let ripristinato = false;
    const ripristina = () => {
        if (ripristinato) return;
        ripristinato = true;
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

function inizializzaTurniAutista() {
    const btnPrec = document.getElementById('btn_periodo_prec_drv');
    const btnSucc = document.getElementById('btn_periodo_succ_drv');
    const boxSelettore = document.getElementById('box_selettore_periodo_drv');
    const inputMese = document.getElementById('input_mese_turni_drv');
    const tabMensile = document.getElementById('tab_vista_mensile_drv');
    const tabAnnuale = document.getElementById('tab_vista_annuale_drv');
    const vistaMensile = document.getElementById('vista_mensile_drv');
    const vistaAnnuale = document.getElementById('vista_annuale_drv');
    const btnStampa = document.getElementById('btn_stampa_turni_drv');

    if (btnPrec) {
        btnPrec.onclick = () => {
            if (vistaTurniDrvAttiva === 'mensile') {
                if (meseTurniDrvCorrente === 0) {
                    meseTurniDrvCorrente = 11;
                    annoTurniDrvCorrente--;
                } else {
                    meseTurniDrvCorrente--;
                }
            } else {
                annoTurniDrvCorrente--;
            }
            aggiornaUITurniDrv();
        };
    }

    if (btnSucc) {
        btnSucc.onclick = () => {
            if (vistaTurniDrvAttiva === 'mensile') {
                if (meseTurniDrvCorrente === 11) {
                    meseTurniDrvCorrente = 0;
                    annoTurniDrvCorrente++;
                } else {
                    meseTurniDrvCorrente++;
                }
            } else {
                annoTurniDrvCorrente++;
            }
            aggiornaUITurniDrv();
        };
    }

    if (inputMese) {
        inputMese.onchange = (e) => {
            if (!e.target.value) return;
            const p = e.target.value.split('-').map(Number);
            annoTurniDrvCorrente = p[0];
            meseTurniDrvCorrente = p[1] - 1;
            aggiornaUITurniDrv();
        };
    }

    if (boxSelettore && inputMese) {
        boxSelettore.onclick = () => {
            if (vistaTurniDrvAttiva !== 'mensile') return;
            if (typeof inputMese.showPicker === 'function') inputMese.showPicker();
            else inputMese.click();
        };
    }

    if (tabMensile && tabAnnuale && vistaMensile && vistaAnnuale) {
        tabMensile.onclick = function() {
            vistaTurniDrvAttiva = 'mensile';
            tabMensile.classList.add('attivo');
            tabAnnuale.classList.remove('attivo');
            vistaMensile.classList.remove('hidden');
            vistaAnnuale.classList.add('hidden');
            aggiornaUITurniDrv();
        };

        tabAnnuale.onclick = function() {
            vistaTurniDrvAttiva = 'annuale';
            tabAnnuale.classList.add('attivo');
            tabMensile.classList.remove('attivo');
            vistaAnnuale.classList.remove('hidden');
            vistaMensile.classList.add('hidden');
            aggiornaUITurniDrv();
        };
    }

    if (btnStampa) {
        btnStampa.onclick = avviaStampaTurniDrv;
    }

    if (applicaStatoProTurniDrv(leggiCacheAutista('abbonamento'))) {
        aggiornaUITurniDrv();
    }
    caricaDatiTurniAutista(false);
}