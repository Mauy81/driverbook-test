function formattaDataOraRomaValutazione(isoStr) {
    if (!isoStr) return '-';
    const dt = new Date(isoStr);
    if (isNaN(dt.getTime())) return '-';
    return dt.toLocaleString('it-IT', {
        timeZone: 'Europe/Rome',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function costruisciMessaggioAllertaQualitaAutista(record, sogliaAttiva) {
    const isBloccoDef = record.bloccato_definitivo === true;
    const isSospTemp = record.sospeso_fino_a && new Date(record.sospeso_fino_a) > new Date();

    if (isBloccoDef) {
        return 'Sospeso definitivamente: non più abilitato alle assegnazioni.';
    }

    if (isSospTemp) {
        const fineStr = formattaDataOraRomaValutazione(record.sospeso_fino_a);
        return `Sospeso dalle assegnazioni fino al ${fineStr}.`;
    }

    if (sogliaAttiva && record.avviso_qualita === true) {
        return "Avviso qualità: media sotto 4,5. Sotto 4,0 l'account autista verrà sospeso.";
    }

    return null;
}

function costruisciRigaValutazioneHTML(etichetta, mediaVoti, testoAllerta) {
    const haMedia = mediaVoti !== null && mediaVoti !== undefined;
    const mediaStr = haMedia
        ? `${Number(mediaVoti).toFixed(2).replace('.', ',')} / 6`
        : 'N/D';

    const classeBarra = testoAllerta ? 'bacheca-data-scadenza' : 'bacheca-data-evidenziata';
    const classeVoto = testoAllerta
        ? 'cal-badge-stato error-message mostra'
        : (haMedia ? 'cal-badge-stato cal-stato-assegnato' : 'cal-badge-stato cal-stato-da-assegnare');

    return `
        <div class="card-bacheca-minimal">
            <div class="bacheca-header-touch no-click">
                <div class="bacheca-info-sintesi">
                    <div class="bacheca-riga-intestazione">
                        <div class="bacheca-dati-servizio">
                            <span class="${classeBarra}">${etichetta}</span>
                        </div>
                        <div class="bacheca-prezzo-sintesi">
                            <span class="${classeVoto}">${mediaStr}</span>
                        </div>
                    </div>
                    ${testoAllerta ? `<div class="error-message mostra">${testoAllerta}</div>` : ''}
                </div>
            </div>
        </div>
    `;
}

function renderizzaPaginaValutazioni(contenitore, dipendente) {
    if (!contenitore || !dipendente) return;

    const corseC = dipendente.totale_corse_valutate || 0;
    const sogliaAttivaC = corseC >= 5;
    const testoAllertaC = costruisciMessaggioAllertaQualitaAutista(dipendente, sogliaAttivaC);
    const nomeCompleto = `${dipendente.cognome || ''} ${dipendente.nome || ''}`.trim().toUpperCase() || 'MEDIA AUTISTA';

    contenitore.innerHTML = costruisciRigaValutazioneHTML(nomeCompleto, dipendente.media_voti, testoAllertaC);
}

async function caricaPaginaValutazioni(silenzioso = false) {
    const contenitore = document.getElementById('contenitore_valutazioni');
    if (!contenitore) return;

    const cacheVal = leggiCacheAutista('valutazioni');
    if (!silenzioso && cacheVal && cacheVal.dipendente) {
        renderizzaPaginaValutazioni(contenitore, cacheVal.dipendente);
    }

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');
        if (!token) return;

        const userRes = await fetch(`${SUPABASE_URL_DRV}/auth/v1/user`, {
            headers: { "apikey": SUPABASE_ANON_KEY_DRV, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");
        const userData = await userRes.json();

        const dipRes = await fetch(`${SUPABASE_URL_DRV}/rest/v1/dipendenti?id_dipendente=eq.${userData.id}&select=id_dipendente,codice_dipendente,nome,cognome,media_voti,totale_corse_valutate,avviso_qualita,sospeso_fino_a,bloccato_definitivo`, {
            headers: { "apikey": SUPABASE_ANON_KEY_DRV, "Authorization": "Bearer " + token }
        });

        if (!dipRes.ok) throw new Error("Errore lettura dati valutazioni");

        const dipData = await dipRes.json();
        const dipendente = dipData && dipData.length > 0 ? dipData[0] : null;

        if (!dipendente) throw new Error("Autista non trovato");

        const nuovoPayload = { dipendente: dipendente };
        if (JSON.stringify(nuovoPayload) !== JSON.stringify(cacheVal)) {
            salvaCacheAutista('valutazioni', nuovoPayload);
            renderizzaPaginaValutazioni(contenitore, dipendente);
        }

        aggiornaBadgeValutazioniMenu(isAllertaQualitaAttivaAutista(dipendente));
    } catch (e) {
        if (!cacheVal) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le valutazioni. Riprova.</div>';
        }
    }
}