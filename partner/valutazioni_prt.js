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

function costruisciMessaggioAllertaQualita(record, sogliaAttiva, isAzienda) {
    const isBloccoDef = record.bloccato_definitivo === true;
    const isSospTemp = record.sospeso_fino_a && new Date(record.sospeso_fino_a) > new Date();

    if (isBloccoDef) {
        return isAzienda
            ? 'Sospeso definitivamente: la Bacheca è bloccata definitivamente.'
            : 'Sospeso definitivamente: non più abilitato alle assegnazioni.';
    }

    if (isSospTemp) {
        const fineStr = formattaDataOraRomaValutazione(record.sospeso_fino_a);
        return isAzienda
            ? `Bacheca sospesa fino al ${fineStr}.`
            : `Sospeso dalle assegnazioni fino al ${fineStr}.`;
    }

    if (sogliaAttiva && record.avviso_qualita === true) {
        return isAzienda
            ? "Avviso qualità: media sotto 4,5. Sotto 4,0 l'account aziendale verrà sospeso."
            : "Avviso qualità: media sotto 4,5. Sotto 4,0 l'account autista verrà sospeso.";
    }

    return null;
}

function costruisciRigaValutazioneHTML(etichetta, mediaVoti, testoAllerta, isPartner = false) {
    const haMedia = mediaVoti !== null && mediaVoti !== undefined;
    const mediaStr = haMedia
        ? `${Number(mediaVoti).toFixed(2).replace('.', ',')} / 6`
        : 'N/D';

    const classeCard = isPartner ? 'card-bacheca-minimal margine-inferiore-25' : 'card-bacheca-minimal';
    const classeBarra = testoAllerta ? 'bacheca-data-scadenza' : 'bacheca-data-evidenziata';
    const classeVoto = testoAllerta
        ? 'cal-badge-stato error-message mostra'
        : (haMedia ? 'cal-badge-stato cal-stato-assegnato' : 'cal-badge-stato cal-stato-da-assegnare');

    return `
        <div class="${classeCard}">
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

function renderizzaPaginaValutazioni(contenitore, partner, conducentiGuida) {
    if (!contenitore || !partner) return;

    const numConducenti = conducentiGuida.length;
    const isSingoloConducente = numConducenti <= 1;
    const minCorseAz = isSingoloConducente ? 5 : 7;

    const corseAz = partner.totale_corse_valutate || 0;
    const sogliaAttivaAz = corseAz >= minCorseAz;
    const testoAllertaAz = costruisciMessaggioAllertaQualita(partner, sogliaAttivaAz, true);
    const nomeAzienda = (partner.ragione_sociale || '').trim().toUpperCase();
    const etichettaPartner = nomeAzienda ? `MEDIA ${nomeAzienda}` : 'MEDIA PARTNER';

    let html = costruisciRigaValutazioneHTML(etichettaPartner, partner.media_voti, testoAllertaAz, true);

    if (numConducenti === 0) {
        html += '<div class="msg-lista-info">Nessun conducente abilitato alla guida.</div>';
        contenitore.innerHTML = html;
        return;
    }

    conducentiGuida.forEach(c => {
        const corseC = c.totale_corse_valutate || 0;
        const sogliaAttivaC = corseC >= 5;
        const testoAllertaC = costruisciMessaggioAllertaQualita(c, sogliaAttivaC, false);
        const nomeCompleto = `${c.cognome || ''} ${c.nome || ''}`.trim().toUpperCase();

        html += costruisciRigaValutazioneHTML(nomeCompleto, c.media_voti, testoAllertaC, false);
    });

    contenitore.innerHTML = html;
}

async function caricaPaginaValutazioni(silenzioso = false) {
    const contenitore = document.getElementById('contenitore_valutazioni');
    if (!contenitore) return;

    const cacheVal = leggiCachePartner('valutazioni');
    if (!silenzioso && cacheVal && cacheVal.partner) {
        renderizzaPaginaValutazioni(contenitore, cacheVal.partner, cacheVal.conducenti || []);
    }

    const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

    try {
        await rinnovaSessioneSilenziosa(false);
        const token = localStorage.getItem('driverbutler_auth_token');

        const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
            headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
        });
        if (!userRes.ok) throw new Error("Sessione non valida");
        const userData = await userRes.json();

        const contesto = await recuperaContestoUtentePartner(token, userData.id);
        if (!contesto) throw new Error("Utente non autorizzato");
        const idPartnerTarget = contesto.idPartnerAzienda;

        const [prtRes, dipRes, valRes] = await Promise.all([
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}&select=id_partner,codice_partner,nome,cognome,ragione_sociale,abilitato_guida,media_voti,totale_corse_valutate,avviso_qualita,episodi_sospensione,sospeso_fino_a,bloccato_definitivo,notifica_valutazione_da_leggere`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/dipendenti?id_partner=eq.${idPartnerTarget}&stato_attivo=eq.true&select=id_dipendente,codice_dipendente,nome,cognome,ruolo,abilitato_guida,media_voti,totale_corse_valutate,avviso_qualita,episodi_sospensione,sospeso_fino_a,bloccato_definitivo`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            }),
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/valutazioni_servizi?id_partner=eq.${idPartnerTarget}&select=codice_autista,voto,created_at&order=created_at.desc`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            })
        ]);

        if (!prtRes.ok || !dipRes.ok) throw new Error("Errore lettura dati valutazioni");

        const prtData = await prtRes.json();
        const dipData = await dipRes.json();
        const valData = valRes.ok ? await valRes.json() : [];
        const partner = prtData[0];

        const conducentiGuida = [];
        if (partner && partner.abilitato_guida !== false) {
            const votiTitolare = valData.filter(v => v.codice_autista === partner.codice_partner).slice(0, 30);
            const countTit = votiTitolare.length;
            const mediaTit = countTit > 0
                ? Number((votiTitolare.reduce((acc, v) => acc + v.voto, 0) / countTit).toFixed(2))
                : null;

            conducentiGuida.push({
                nome: partner.nome || '',
                cognome: partner.cognome || '',
                media_voti: mediaTit,
                totale_corse_valutate: countTit,
                avviso_qualita: mediaTit !== null && countTit >= 5 && mediaTit < 4.5,
                episodi_sospensione: partner.episodi_sospensione,
                sospeso_fino_a: partner.sospeso_fino_a,
                bloccato_definitivo: partner.bloccato_definitivo
            });
        }

        (dipData || [])
            .filter(d => d.ruolo === 'AUTISTA' || (d.ruolo === 'OPERATIVO' && d.abilitato_guida === true))
            .forEach(d => {
                conducentiGuida.push({
                    nome: d.nome || '',
                    cognome: d.cognome || '',
                    media_voti: d.media_voti,
                    totale_corse_valutate: d.totale_corse_valutate,
                    avviso_qualita: d.avviso_qualita,
                    episodi_sospensione: d.episodi_sospensione,
                    sospeso_fino_a: d.sospeso_fino_a,
                    bloccato_definitivo: d.bloccato_definitivo
                });
            });

        conducentiGuida.sort((a, b) => {
            const cmp = (a.cognome || '').localeCompare(b.cognome || '', 'it', { sensitivity: 'base' });
            return cmp !== 0 ? cmp : (a.nome || '').localeCompare(b.nome || '', 'it', { sensitivity: 'base' });
        });

        salvaCachePartner('valutazioni', { partner: partner, conducenti: conducentiGuida });
        renderizzaPaginaValutazioni(contenitore, partner, conducentiGuida);

        if (partner && partner.notifica_valutazione_da_leggere === true) {
            aggiornaBadgeValutazioniMenu(false);
            fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/partner?id_partner=eq.${idPartnerTarget}`, {
                method: "PATCH",
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                },
                body: JSON.stringify({ notifica_valutazione_da_leggere: false })
            }).catch(() => {});
        }
    } catch (e) {
        if (!cacheVal) {
            contenitore.innerHTML = '<div class="msg-lista-errore">Impossibile caricare le valutazioni. Riprova.</div>';
        }
    }
}