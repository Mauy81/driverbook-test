document.addEventListener("DOMContentLoaded", function() {
    const btnApri = document.getElementById('bottom_bar_flotta');
    if (!btnApri) return;

    const btnAnnulla = document.getElementById('btn_annulla_veicolo');
    const formContainer = document.getElementById('form_container_veicolo');
    const elencoVeicoli = document.getElementById('sezione_elenco_veicoli');
    const selectModello = document.getElementById('veicolo_modello');
    const gruppoPostiV = document.getElementById('gruppo_posti_v');
    const selectPosti = document.getElementById('veicolo_posti');
    const titoloForm = document.getElementById('titolo_form_veicolo');
    const formGestione = document.getElementById('formGestioneVeicolo');

    caricaFlotta();

    function apriForm() {
        formContainer.classList.remove('hidden');
        btnApri.classList.add('hidden');
        elencoVeicoli.classList.add('hidden');
        const avvisoLim = document.getElementById('avviso_limite_flotta');
        if (avvisoLim) avvisoLim.classList.add('hidden');
        document.querySelector('.login-wrapper').classList.add('padding-bottom-extra');
        window.scrollTo(0, 0);
    }

    function chiudiForm() {
        formContainer.classList.add('hidden');
        btnApri.classList.remove('hidden');
        elencoVeicoli.classList.remove('hidden');
        document.querySelector('.login-wrapper').classList.remove('padding-bottom-extra');
        window.scrollTo(0, 0);
        formGestione.reset();
        aggiornaUiLimiteFlotta(statoAbbFlottaCorrente, elencoVeicoliFlottaCorrente);
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    }

    btnApri.addEventListener('click', () => {
        if (statoAbbFlottaCorrente && statoAbbFlottaCorrente.pro_attivo !== true && elencoVeicoliFlottaCorrente.length >= 2) {
            return;
        }
        formGestione.reset();
        titoloForm.textContent = 'Nuovo Veicolo';
        gruppoPostiV.classList.add('hidden');
        selectPosti.required = false;
        apriForm();
    });

    btnAnnulla.addEventListener('click', () => {
        chiudiForm();
    });

    selectModello.addEventListener('change', function() {
        if (this.value === 'CLASSE V') {
            gruppoPostiV.classList.remove('hidden');
            selectPosti.required = true;
        } else {
            gruppoPostiV.classList.add('hidden');
            selectPosti.value = "";
            selectPosti.required = false;
        }
    });

    formGestione.addEventListener('submit', async function(e) {
        e.preventDefault();
        const btnSalva = document.getElementById('btn_salva_veicolo');
        btnSalva.disabled = true;
        mostraMessaggioBottone('msg_stato_veicolo', "Salvataggio in corso...", 'neutro');

        const token = localStorage.getItem('driverbutler_auth_token');
        const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
        
        try {
            let targaPulita = document.getElementById('veicolo_targa').value.toUpperCase().replace(/\s+/g, '');
            const regexTarga = /^[A-Z]{2}[0-9]{3}[A-Z]{2}$/;
            
            if (!regexTarga.test(targaPulita)) {
                throw new Error("FORMATO_TARGA_ERRATO");
            }
            
            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            const userData = await userRes.json();
            const contesto = await recuperaContestoUtentePartner(token, userData.id);
            const idPartnerTarget = contesto ? contesto.idPartnerAzienda : userData.id;
            
            let targaValue = targaPulita.substring(0, 2) + ' ' + targaPulita.substring(2, 5) + ' ' + targaPulita.substring(5, 7);

            const corpoDati = {
                id_partner: idPartnerTarget,
                modello: selectModello.value,
                posti: selectModello.value === 'CLASSE V' ? parseInt(selectPosti.value) : null,
                targa: targaValue,
                autocert_destinazione: document.getElementById('autocert_destinazione').checked,
                autocert_assicurazione: document.getElementById('autocert_assicurazione').checked,
                autocert_autorizzazione: document.getElementById('autocert_autorizzazione').checked
            };

            const res = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta", {
                method: "POST",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(corpoDati)
            });

            if (!res.ok) {
                const err = await res.json();
                const errStr = JSON.stringify(err);
                if (errStr.includes("LIMITE_FLOTTA_PRO")) {
                    throw new Error("LIMITE_FLOTTA_PRO");
                }
                if (errStr.includes("unique") || errStr.includes("targa")) {
                    throw new Error("TARGA_ESISTENTE");
                }
                throw new Error("ERRORE_SALVATAGGIO");
            }

            svuotaCacheTurniDaFlotta();
            nascondiMessaggioBottone('msg_stato_veicolo');
            chiudiForm();
            caricaFlotta();
            
        } catch (errore) {
            nascondiMessaggioBottone('msg_stato_veicolo');
            let testoErrore = "Si è verificato un errore durante il salvataggio.";
            if (errore.message === "LIMITE_FLOTTA_PRO") {
                testoErrore = "Con il piano gratuito puoi avere al massimo 2 veicoli. Attiva il Piano Pro per aggiungerne altri.";
            } else if (errore.message === "TARGA_ESISTENTE") {
                testoErrore = "Questa targa è già presente nel sistema.";
            } else if (errore.message === "FORMATO_TARGA_ERRATO") {
                testoErrore = "Formato targa non valido.<br><span class='testo-nota-grigia'>Inserisci 2 lettere, 3 numeri e 2 lettere (es. AB 123 CD).</span>";
            }
            
            let overlay = document.getElementById('modale_errore_veicolo');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'modale_errore_veicolo';
                overlay.className = 'modale-overlay';
                overlay.innerHTML = `
                    <div class="modale-box">
                        <h3 class="modale-titolo">Attenzione</h3>
                        <p class="modale-testo" id="testo_errore_veicolo"></p>
                    </div>
                `;
                document.body.appendChild(overlay);
            }
            document.getElementById('testo_errore_veicolo').innerHTML = testoErrore;
            overlay.classList.remove('hidden');
            
            setTimeout(() => {
                overlay.classList.add('hidden');
            }, 5000);

            btnSalva.disabled = false;
            return;
        }
        
        btnSalva.disabled = false;
    });

    if (sessionStorage.getItem('prt_apri_nuovo_veicolo') === 'true') {
        sessionStorage.removeItem('prt_apri_nuovo_veicolo');
        btnApri.click();
    }
});

let elencoVeicoliFlottaCorrente = [];
let elencoConducentiFlottaCorrente = [];
let statoAbbFlottaCorrente = null;

function aggiornaUiLimiteFlotta(statoAbb, veicoli) {
    const avvisoEl = document.getElementById('avviso_limite_flotta');
    const btnAdd = document.querySelector('#bottom_bar_flotta .btn');
    const formContainer = document.getElementById('form_container_veicolo');
    const formAperto = formContainer && !formContainer.classList.contains('hidden');
    const lista = Array.isArray(veicoli) ? veicoli : [];
    const proScaduto = Boolean(statoAbb && statoAbb.pro_attivo === false);
    const haSospesiPiano = lista.some(v => v.sospeso_piano === true);
    const limiteRaggiunto = proScaduto && lista.length >= 2;

    if (btnAdd) {
        btnAdd.disabled = limiteRaggiunto;
    }

    if (!avvisoEl) return;
    if (!formAperto && proScaduto && (haSospesiPiano || lista.length >= 2)) {
        const finale = statoAbb.is_titolare === true
            ? 'Attiva il Piano Pro dalla voce Abbonamento per gestire l\'intera flotta.'
            : 'Contatta il titolare per attivare il Piano Pro e sbloccare l\'intera flotta.';
        avvisoEl.textContent = haSospesiPiano
            ? `Piano Pro scaduto: restano attivi solo i primi 2 veicoli inseriti. Eliminando uno dei primi due, il successivo scala automaticamente tra i due attivi. ${finale}`
            : `Piano gratuito: limite di 2 veicoli raggiunto. ${finale}`;
        avvisoEl.classList.remove('hidden');
    } else {
        avvisoEl.textContent = '';
        avvisoEl.classList.add('hidden');
    }
}

function svuotaCacheTurniDaFlotta() {
    try {
        const userId = localStorage.getItem('driverbutler_last_user');
        if (userId) {
            localStorage.removeItem(`prt_cache_${userId}_turni`);
        }
    } catch (e) {}
}

async function contaServiziApertiVeicolo(idPartner, targa) {
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return null;

        let idPartnerTarget = idPartner;
        if (!idPartnerTarget) {
            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (!userRes.ok) return null;
            const userData = await userRes.json();
            const contesto = await recuperaContestoUtentePartner(token, userData.id);
            idPartnerTarget = contesto ? contesto.idPartnerAzienda : userData.id;
        }

        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?id_partner=eq.${encodeURIComponent(idPartnerTarget)}&targa_assegnata=eq.${encodeURIComponent(targa)}&stato=in.(ASSEGNATO,IN_STRADA,SUL_POSTO,A_BORDO)&select=data_partenza,stato`, {
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        });
        if (!res.ok) return null;

        const righe = await res.json();
        const oggiItalia = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
        let oggiAssegnati = 0;
        let futuriAssegnati = 0;
        let inCorso = 0;

        (righe || []).forEach(r => {
            if (r.stato === 'ASSEGNATO') {
                if (r.data_partenza && r.data_partenza > oggiItalia) {
                    futuriAssegnati++;
                } else {
                    oggiAssegnati++;
                }
            } else {
                inCorso++;
            }
        });

        return { oggiAssegnati, futuriAssegnati, inCorso };
    } catch (e) {
        return null;
    }
}

function mostraModaleConfermaFlotta(testo, onConferma) {
    let overlay = document.getElementById('modale_conferma_flotta');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modale_conferma_flotta';
        overlay.className = 'modale-overlay';
        overlay.innerHTML = `
            <div class="modale-box">
                <h3 class="modale-titolo">Attenzione</h3>
                <p class="modale-testo" id="testo_conferma_flotta"></p>
                <div class="modale-bottoni-container">
                    <button type="button" id="btn_flotta_conf_no" class="btn-modale-bianco">NO</button>
                    <button type="button" id="btn_flotta_conf_si" class="btn-modale-bianco">SI</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    document.getElementById('testo_conferma_flotta').innerHTML = testo;
    overlay.classList.remove('hidden');

    document.getElementById('btn_flotta_conf_no').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_flotta_conf_si').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onConferma === 'function') onConferma();
    };
}

function renderizzaElencoFlotta(contenitore, veicoli, conducenti = elencoConducentiFlottaCorrente, statoAbb = statoAbbFlottaCorrente) {
    elencoVeicoliFlottaCorrente = Array.isArray(veicoli) ? veicoli : [];
    elencoConducentiFlottaCorrente = Array.isArray(conducenti) ? conducenti : [];
    if (statoAbb) statoAbbFlottaCorrente = statoAbb;

    aggiornaUiLimiteFlotta(statoAbbFlottaCorrente, elencoVeicoliFlottaCorrente);

    const targheAperte = new Set();
    contenitore.querySelectorAll('.card-bacheca-minimal.aperta').forEach(el => {
        const t = el.getAttribute('data-targa');
        if (t) targheAperte.add(t);
    });

    contenitore.innerHTML = '';
    if (elencoVeicoliFlottaCorrente.length === 0) {
        contenitore.innerHTML = '<div class="msg-lista-info">Nessun veicolo presente nella flotta.</div>';
        return;
    }

    const proScaduto = Boolean(statoAbbFlottaCorrente && statoAbbFlottaCorrente.pro_attivo === false);
    const conducentiSelezionabili = proScaduto
        ? elencoConducentiFlottaCorrente.filter(c => c.tipo === 'partner')
        : elencoConducentiFlottaCorrente;

    const ordinaVeicoli = (a, b) => {
        const ordineModello = { 'CLASSE V': 1, 'CLASSE E': 2, 'CLASSE S': 3 };
        if (ordineModello[a.modello] !== ordineModello[b.modello]) {
            return ordineModello[a.modello] - ordineModello[b.modello];
        }
        if (a.modello === 'CLASSE V' && a.posti !== b.posti) {
            return b.posti - a.posti;
        }
        return a.targa.localeCompare(b.targa);
    };

    const veicoliAttiviPiano = elencoVeicoliFlottaCorrente.filter(v => v.sospeso_piano !== true).sort(ordinaVeicoli);
    const veicoliSospesiPiano = elencoVeicoliFlottaCorrente.filter(v => v.sospeso_piano === true).sort(ordinaVeicoli);

    const renderizzaVeicolo = (v) => {
        const codiciOccupatiAltrove = new Set(
            elencoVeicoliFlottaCorrente
                .filter(altro => altro.targa !== v.targa && altro.codice_conducente_fisso)
                .map(altro => altro.codice_conducente_fisso)
        );
        const conducentiDisponibiliPerVeicolo = conducentiSelezionabili.filter(
            c => c.codice === v.codice_conducente_fisso || !codiciOccupatiAltrove.has(c.codice)
        );
        generaCardVeicolo(v, conducentiDisponibiliPerVeicolo, targheAperte.has(v.targa));
    };

    veicoliAttiviPiano.forEach(renderizzaVeicolo);

    if (veicoliSospesiPiano.length > 0) {
        const separatore = document.createElement('div');
        separatore.className = 'separatore-bacheca';
        separatore.innerHTML = '<span>Veicoli sospesi (Piano Pro)</span>';
        contenitore.appendChild(separatore);

        veicoliSospesiPiano.forEach(renderizzaVeicolo);
    }
}

async function caricaFlotta() {
    const contenitore = document.getElementById('sezione_elenco_veicoli');
    if (!contenitore) return;

    const cacheAbb = leggiCachePartner('abbonamento');
    if (cacheAbb) statoAbbFlottaCorrente = cacheAbb;

    const cacheFlotta = leggiCachePartner('flotta');
    if (cacheFlotta !== null) {
        if (Array.isArray(cacheFlotta)) {
            renderizzaElencoFlotta(contenitore, cacheFlotta, [], statoAbbFlottaCorrente);
        } else if (Array.isArray(cacheFlotta.veicoli)) {
            renderizzaElencoFlotta(contenitore, cacheFlotta.veicoli, cacheFlotta.conducenti || [], statoAbbFlottaCorrente);
        }
    } else {
        contenitore.innerHTML = '<div class="msg-lista-info">Caricamento flotta in corso...</div>';
    }
    
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    
    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        const userData = await userRes.json();
        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        const idPartnerTarget = contesto ? contesto.idPartnerAzienda : userData.id;

        const [res, conducenti, statoAbb] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            recuperaConducentiAbilitatiAzienda(token, idPartnerTarget),
            recuperaStatoAbbonamentoPartner(true)
        ]);
        
        if (!res.ok) throw new Error("Errore lettura flotta");
        
        const veicoli = await res.json();
        if (statoAbb) statoAbbFlottaCorrente = statoAbb;
        const proAttivoFlag = statoAbb ? Boolean(statoAbb.pro_attivo) : true;
        const nuovoPayloadFlotta = { veicoli, conducenti, pro_attivo: proAttivoFlag };
        if (JSON.stringify(nuovoPayloadFlotta) !== JSON.stringify(cacheFlotta)) {
            salvaCachePartner('flotta', nuovoPayloadFlotta);
            renderizzaElencoFlotta(contenitore, veicoli, conducenti, statoAbbFlottaCorrente);
        } else {
            aggiornaUiLimiteFlotta(statoAbbFlottaCorrente, veicoli);
        }
        
    } catch (errore) {
        if (cacheFlotta === null) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare la flotta. Riprova più tardi.</div>';
        }
    }
}

async function aggiornaConducenteFissoVeicolo(targa, conducenteScelto, selectEl) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    selectEl.disabled = true;

    const codiceFisso = conducenteScelto ? conducenteScelto.codice : null;
    const idFisso = conducenteScelto ? conducenteScelto.id_dipendente : null;

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?targa=eq.${encodeURIComponent(targa)}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({
                codice_conducente_fisso: codiceFisso,
                id_conducente_fisso: idFisso
            })
        });

        if (!res.ok) throw new Error("Errore aggiornamento conducente fisso");

        const veicoliAggiornati = elencoVeicoliFlottaCorrente.map(v =>
            v.targa === targa
                ? { ...v, codice_conducente_fisso: codiceFisso, id_conducente_fisso: idFisso }
                : v
        );
        salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente });
        const contenitore = document.getElementById('sezione_elenco_veicoli');
        if (contenitore) {
            renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente);
        }
    } catch (err) {
        console.error(err);
        const contenitore = document.getElementById('sezione_elenco_veicoli');
        if (contenitore) {
            renderizzaElencoFlotta(contenitore, elencoVeicoliFlottaCorrente, elencoConducentiFlottaCorrente);
        }
    }
}

async function aggiornaDisponibilitaVeicolo(targa, nuovoStatoDisponibile, btnDisp) {
    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";
    btnDisp.disabled = true;
    btnDisp.textContent = "...";

    const payloadPatch = nuovoStatoDisponibile
        ? { disponibile: true }
        : { disponibile: false, codice_conducente_fisso: null, id_conducente_fisso: null };

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?targa=eq.${encodeURIComponent(targa)}`, {
            method: "PATCH",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify(payloadPatch)
        });

        if (!res.ok) throw new Error("Errore aggiornamento disponibilità");

        svuotaCacheTurniDaFlotta();
        const veicoliAggiornati = elencoVeicoliFlottaCorrente.map(v =>
            v.targa === targa ? { ...v, ...payloadPatch } : v
        );
        salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente });
        const contenitore = document.getElementById('sezione_elenco_veicoli');
        if (contenitore) {
            renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente);
        }
    } catch (err) {
        console.error(err);
        btnDisp.disabled = false;
        btnDisp.textContent = nuovoStatoDisponibile ? "ATTIVA" : "FUORI SERVIZIO";
    }
}

async function eliminaVeicoloFlotta(targa, btnElimina) {
    if (btnElimina) {
        btnElimina.disabled = true;
        btnElimina.textContent = "...";
    }

    const token = localStorage.getItem('driverbutler_auth_token');
    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        const res = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?targa=eq.${encodeURIComponent(targa)}`, {
            method: "DELETE",
            headers: {
                "apikey": chiaveAnon,
                "Authorization": "Bearer " + token
            }
        });

        if (res.ok) {
            svuotaCacheTurniDaFlotta();
            const veicoliAggiornati = elencoVeicoliFlottaCorrente.filter(v => v.targa !== targa);
            const proAttivoFlag = statoAbbFlottaCorrente ? Boolean(statoAbbFlottaCorrente.pro_attivo) : true;
            salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente, pro_attivo: proAttivoFlag });
            const contenitore = document.getElementById('sezione_elenco_veicoli');
            if (contenitore) {
                renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente, statoAbbFlottaCorrente);
            }
            await caricaFlotta();
            return;
        }
    } catch (err) {
        console.error(err);
    }

    if (btnElimina) {
        btnElimina.disabled = false;
        btnElimina.textContent = "ELIMINA VEICOLO";
    }
}

function generaCardVeicolo(veicolo, conducentiDisponibili, isAperta = false) {
    const contenitore = document.getElementById('sezione_elenco_veicoli');
    const template = document.getElementById('template_card_veicolo');
    if (!contenitore || !template) return;

    const { modello, posti, targa } = veicolo;
    const isSospesoPiano = veicolo.sospeso_piano === true;
    const isDisponibile = veicolo.disponibile !== false && !isSospesoPiano;
    const codiceFisso = veicolo.codice_conducente_fisso || '';

    const clone = template.content.cloneNode(true);
    const card = clone.querySelector('.card-bacheca-minimal');
    if (isAperta) card.classList.add('aperta');

    card.setAttribute('data-targa', targa);

    const spanModello = clone.querySelector('[data-bind="modello"]');
    spanModello.textContent = modello;
    if (!isDisponibile) {
        spanModello.classList.remove('bacheca-data-evidenziata');
        spanModello.classList.add('bacheca-data-scadenza');
    }

    clone.querySelector('[data-bind="targa"]').textContent = targa;

    const spanPosti = clone.querySelector('[data-bind="posti"]');
    if (modello === 'CLASSE V' && posti) {
        spanPosti.textContent = `${posti} PASSEGGERI`;
        spanPosti.classList.remove('hidden');
    }

    const badgeStato = clone.querySelector('[data-bind="badge_stato_veicolo"]');
    if (badgeStato) {
        badgeStato.textContent = isSospesoPiano ? 'SOSPESO (PRO)' : (isDisponibile ? 'DISPONIBILE' : 'NON DISPONIBILE');
    }

    const conducenteTrovato = codiceFisso
        ? elencoConducentiFlottaCorrente.find(c => c.codice === codiceFisso)
        : null;
    const testoConducente = codiceFisso
        ? `FISSO (${(conducenteTrovato ? conducenteTrovato.label : codiceFisso).toUpperCase()})`
        : 'LIBERO (TURNAZIONE)';

    const spanConducenteSintesi = clone.querySelector('[data-bind="conducente_sintesi"]');
    if (spanConducenteSintesi) {
        spanConducenteSintesi.textContent = testoConducente;
    }

    clone.querySelector('[data-bind-action="toggle"]').onclick = function() {
        card.classList.toggle('aperta');
    };

    const selectConducente = clone.querySelector('[data-bind="select_conducente"]');
    if (selectConducente) {
        const optLibero = document.createElement('option');
        optLibero.value = '';
        optLibero.textContent = 'Libero (Turnazione)';
        if (!codiceFisso) optLibero.selected = true;
        selectConducente.appendChild(optLibero);

        conducentiDisponibili.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.codice;
            opt.textContent = `Fisso (${c.label})`;
            if (codiceFisso === c.codice) opt.selected = true;
            selectConducente.appendChild(opt);
        });

        if (codiceFisso && !conducentiDisponibili.some(c => c.codice === codiceFisso)) {
            const optExtra = document.createElement('option');
            optExtra.value = codiceFisso;
            optExtra.textContent = `Fisso (${conducenteTrovato ? conducenteTrovato.label : codiceFisso})`;
            optExtra.selected = true;
            selectConducente.appendChild(optExtra);
        }

        selectConducente.disabled = !isDisponibile;

        selectConducente.addEventListener('change', function() {
            const codiceScelto = this.value;
            const conducenteObj = codiceScelto
                ? elencoConducentiFlottaCorrente.find(c => c.codice === codiceScelto) || null
                : null;
            aggiornaConducenteFissoVeicolo(targa, conducenteObj, selectConducente);
        });
    }

    const btnDisp = clone.querySelector('[data-bind-action="toggle_disponibilita"]');
    if (btnDisp) {
        if (isSospesoPiano) {
            btnDisp.textContent = 'RICHIEDE PRO';
            btnDisp.disabled = true;
        } else {
        btnDisp.textContent = isDisponibile ? 'FUORI SERVIZIO' : 'ATTIVA';
        btnDisp.onclick = async function() {
            if (!isDisponibile) {
                mostraModaleConfermaFlotta('Vuoi davvero riattivare questo veicolo?', () => {
                    aggiornaDisponibilitaVeicolo(targa, true, btnDisp);
                });
                return;
            }

            btnDisp.disabled = true;
            const conteggi = await contaServiziApertiVeicolo(veicolo.id_partner, targa);
            btnDisp.disabled = false;

            let messaggio = 'Vuoi davvero mettere fuori servizio questo veicolo?';
            if (conteggi) {
                const assegnatiTot = conteggi.oggiAssegnati + conteggi.futuriAssegnati;
                const note = [];
                if (assegnatiTot > 0) {
                    note.push(
                        assegnatiTot === 1
                            ? '1 servizio assegnato tornerà subito DA ASSEGNARE in Calendario.'
                            : `${assegnatiTot} servizi assegnati torneranno subito DA ASSEGNARE in Calendario.`
                    );
                }
                if (conteggi.inCorso > 0) {
                    note.push(
                        conteggi.inCorso === 1
                            ? '1 servizio già in corso proseguirà fino al termine.'
                            : `${conteggi.inCorso} servizi già in corso proseguiranno fino al termine.`
                    );
                }
                if (note.length > 0) {
                    messaggio += `<span class="modale-testo-secondario">${note.join('<br>')}</span>`;
                }
            } else {
                messaggio += '<span class="modale-testo-secondario">Eventuali servizi assegnati a questo mezzo torneranno subito DA ASSEGNARE in Calendario.</span>';
            }

            mostraModaleConfermaFlotta(messaggio, () => {
                aggiornaDisponibilitaVeicolo(targa, false, btnDisp);
            });
        };
        }
    }

    const btnElimina = clone.querySelector('[data-bind-action="elimina_veicolo"]');
    if (btnElimina) {
        btnElimina.onclick = async function() {
            btnElimina.disabled = true;
            const conteggi = await contaServiziApertiVeicolo(veicolo.id_partner, targa);
            btnElimina.disabled = false;

            let messaggio = 'Vuoi davvero eliminare questo veicolo dalla flotta?';
            if (conteggi) {
                const oggiAttivi = conteggi.oggiAssegnati + conteggi.inCorso;
                const note = [];
                if (oggiAttivi > 0) {
                    note.push(
                        oggiAttivi === 1
                            ? '1 servizio di oggi resterà attivo su questo mezzo fino a fine giornata (se il mezzo è già fermo, spostalo manualmente in Calendario).'
                            : `${oggiAttivi} servizi di oggi resteranno attivi su questo mezzo fino a fine giornata (se il mezzo è già fermo, spostali manualmente in Calendario).`
                    );
                }
                if (conteggi.futuriAssegnati > 0) {
                    note.push(
                        conteggi.futuriAssegnati === 1
                            ? '1 servizio da domani in poi tornerà automaticamente DA ASSEGNARE in Calendario.'
                            : `${conteggi.futuriAssegnati} servizi da domani in poi torneranno automaticamente DA ASSEGNARE in Calendario.`
                    );
                }
                if (note.length > 0) {
                    messaggio += `<span class="modale-testo-secondario">${note.join('<br>')}</span>`;
                }
            } else {
                messaggio += '<span class="modale-testo-secondario">Eventuali servizi di oggi resteranno attivi fino a fine giornata; quelli da domani in poi torneranno automaticamente DA ASSEGNARE in Calendario.</span>';
            }

            mostraModaleConfermaFlotta(messaggio, () => {
                eliminaVeicoloFlotta(targa, btnElimina);
            });
        };
    }

    contenitore.appendChild(clone);
}