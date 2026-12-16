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
        if (typeof moduloSporco !== 'undefined') moduloSporco = false;
    }

    btnApri.addEventListener('click', () => {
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
                if (JSON.stringify(err).includes("unique") || JSON.stringify(err).includes("targa")) {
                    throw new Error("TARGA_ESISTENTE");
                }
                throw new Error("ERRORE_SALVATAGGIO");
            }

            nascondiMessaggioBottone('msg_stato_veicolo');
            chiudiForm();
            caricaFlotta();
            
        } catch (errore) {
            nascondiMessaggioBottone('msg_stato_veicolo');
            let testoErrore = "Si è verificato un errore durante il salvataggio.";
            if (errore.message === "TARGA_ESISTENTE") {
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

    document.getElementById('testo_conferma_flotta').textContent = testo;
    overlay.classList.remove('hidden');

    document.getElementById('btn_flotta_conf_no').onclick = function() {
        overlay.classList.add('hidden');
    };

    document.getElementById('btn_flotta_conf_si').onclick = function() {
        overlay.classList.add('hidden');
        if (typeof onConferma === 'function') onConferma();
    };
}

function renderizzaElencoFlotta(contenitore, veicoli, conducenti = elencoConducentiFlottaCorrente) {
    elencoVeicoliFlottaCorrente = Array.isArray(veicoli) ? veicoli : [];
    elencoConducentiFlottaCorrente = Array.isArray(conducenti) ? conducenti : [];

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

    const ordinati = [...elencoVeicoliFlottaCorrente].sort((a, b) => {
        const ordineModello = { 'CLASSE V': 1, 'CLASSE E': 2, 'CLASSE S': 3 };
        if (ordineModello[a.modello] !== ordineModello[b.modello]) {
            return ordineModello[a.modello] - ordineModello[b.modello];
        }
        if (a.modello === 'CLASSE V' && a.posti !== b.posti) {
            return b.posti - a.posti;
        }
        return a.targa.localeCompare(b.targa);
    });

    ordinati.forEach(v => {
        const codiciOccupatiAltrove = new Set(
            elencoVeicoliFlottaCorrente
                .filter(altro => altro.targa !== v.targa && altro.codice_conducente_fisso)
                .map(altro => altro.codice_conducente_fisso)
        );
        const conducentiDisponibiliPerVeicolo = elencoConducentiFlottaCorrente.filter(
            c => c.codice === v.codice_conducente_fisso || !codiciOccupatiAltrove.has(c.codice)
        );
        generaCardVeicolo(v, conducentiDisponibiliPerVeicolo, targheAperte.has(v.targa));
    });
}

async function caricaFlotta() {
    const contenitore = document.getElementById('sezione_elenco_veicoli');
    if (!contenitore) return;

    const cacheFlotta = leggiCachePartner('flotta');
    if (cacheFlotta !== null) {
        if (Array.isArray(cacheFlotta)) {
            renderizzaElencoFlotta(contenitore, cacheFlotta, []);
        } else if (Array.isArray(cacheFlotta.veicoli)) {
            renderizzaElencoFlotta(contenitore, cacheFlotta.veicoli, cacheFlotta.conducenti || []);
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

        const [res, conducenti] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/veicoli_flotta?id_partner=eq.${idPartnerTarget}`, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            }),
            recuperaConducentiAbilitatiAzienda(token, idPartnerTarget)
        ]);
        
        if (!res.ok) throw new Error("Errore lettura flotta");
        
        const veicoli = await res.json();
        const nuovoPayloadFlotta = { veicoli, conducenti };
        if (JSON.stringify(nuovoPayloadFlotta) !== JSON.stringify(cacheFlotta)) {
            salvaCachePartner('flotta', nuovoPayloadFlotta);
            renderizzaElencoFlotta(contenitore, veicoli, conducenti);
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
            const veicoliAggiornati = elencoVeicoliFlottaCorrente.filter(v => v.targa !== targa);
            salvaCachePartner('flotta', { veicoli: veicoliAggiornati, conducenti: elencoConducentiFlottaCorrente });
            const contenitore = document.getElementById('sezione_elenco_veicoli');
            if (contenitore) {
                renderizzaElencoFlotta(contenitore, veicoliAggiornati, elencoConducentiFlottaCorrente);
            }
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
    const isDisponibile = veicolo.disponibile !== false;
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
        badgeStato.textContent = isDisponibile ? 'DISPONIBILE' : 'NON DISPONIBILE';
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
        btnDisp.textContent = isDisponibile ? 'FUORI SERVIZIO' : 'ATTIVA';
        btnDisp.onclick = function() {
            const messaggio = isDisponibile
                ? 'Vuoi davvero mettere fuori servizio questo veicolo?'
                : 'Vuoi davvero riattivare questo veicolo?';
            mostraModaleConfermaFlotta(messaggio, () => {
                aggiornaDisponibilitaVeicolo(targa, !isDisponibile, btnDisp);
            });
        };
    }

    const btnElimina = clone.querySelector('[data-bind-action="elimina_veicolo"]');
    if (btnElimina) {
        btnElimina.onclick = function() {
            mostraModaleConfermaFlotta('Vuoi davvero eliminare questo veicolo dalla flotta?', () => {
                eliminaVeicoloFlotta(targa, btnElimina);
            });
        };
    }

    contenitore.appendChild(clone);
}