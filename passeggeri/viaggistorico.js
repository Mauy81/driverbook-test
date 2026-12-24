async function caricaStoricoViaggi(silenzioso = false) {
    const contenitore = document.getElementById('lista_viaggi_passati');
    if (!contenitore) return;

    const linguaAttuale = localStorage.getItem('driverbutler_lang') || 'it';
    const dict = traduzioni[linguaAttuale] || traduzioni['it'];

    let codiciAperti = [];
    contenitore.querySelectorAll('.card-viaggio.aperta').forEach(card => {
        if (card.id && card.id.startsWith('card_storico_')) {
            codiciAperti.push(card.id.replace('card_storico_', ''));
        }
    });

    const cacheStorico = leggiCachePax('viaggi_storico');
    let viaggi = [];

    try {
        if (!silenzioso && cacheStorico && Array.isArray(cacheStorico)) {
            viaggi = cacheStorico;
            setTimeout(() => caricaStoricoViaggi(true), 0);
        } else {
            if (!silenzioso) {
                contenitore.innerHTML = `<div class="msg-caricamento">${dict.js_caricamento || 'Caricamento in corso...'}</div>`;
            }
            await rinnovaSessioneSilenziosa(false);

            const token = localStorage.getItem('driverbutler_auth_token');
            const chiaveAnon = "sb_publishable_XFc00vrhf2Ein-PlAk9WMg_hAV8SIU8";

            const userRes = await fetch("https://drpgiwjwkfxztjbdyncm.supabase.co/auth/v1/user", {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (!userRes.ok) throw new Error("Utente non loggato");
            const userData = await userRes.json();
            localStorage.setItem('driverbutler_last_user', userData.id);

            const passRes = await fetch(`https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/passeggeri?id_passeggero=eq.${userData.id}&select=codice_passeggero`, {
                headers: { "apikey": chiaveAnon, "Authorization": "Bearer " + token }
            });
            if (!passRes.ok) throw new Error("Errore lettura passeggero");
            const passData = await passRes.json();
            const codicePasseggero = passData[0].codice_passeggero;

            const urlFetch = `https://drpgiwjwkfxztjbdyncm.supabase.co/rest/v1/prenotazioni?codice_passeggero=eq.${codicePasseggero}&stato=in.(COMPLETATO,NO_SHOW,ANNULLATO)&order=data_partenza.desc,ora_partenza.desc`;

            const res = await fetch(urlFetch, {
                headers: {
                    "apikey": chiaveAnon,
                    "Authorization": "Bearer " + token
                }
            });

            if (!res.ok) throw new Error("Errore lettura storico");
            viaggi = await res.json();

            if (silenzioso && JSON.stringify(viaggi) === JSON.stringify(cacheStorico)) {
                return;
            }
            salvaCachePax('viaggi_storico', viaggi);
        }

        contenitore.innerHTML = '';

        if (viaggi.length === 0) {
            contenitore.innerHTML = `<div class="form-group"><span class="label">${dict.lbl_nessuno_storico || 'Nessuno storico disponibile.'}</span></div>`;
            return;
        }

        viaggi.forEach(viaggio => {
            const isAnnullato = viaggio.stato === 'ANNULLATO';
            const isNoShow = viaggio.stato === 'NO_SHOW';
            const classeDataRiga = (isAnnullato || isNoShow) ? 'viaggio-data viaggio-data-scadenza' : 'viaggio-data';

            const classeBadge = 'badge-confermato';
            let testoStato = dict.js_stato_completato || 'COMPLETATO';
            if (isAnnullato) {
                testoStato = dict.js_stato_annullato || 'ANNULLATO';
            } else if (isNoShow) {
                testoStato = dict.js_stato_noshow || 'NO-SHOW';
            }

            let dataFormattata = viaggio.data_partenza;
            const parti = dataFormattata.split('-');
            if (parti.length === 3) dataFormattata = `${parti[2]}/${parti[1]}/${parti[0]}`;
            const oraBreve = (viaggio.ora_partenza || '').slice(0, 5);

            const nomePasseggero = `${viaggio.nome_passeggero || ''} ${viaggio.cognome_passeggero || ''}`.trim() || "-";
            const telPasseggero = viaggio.tel_passeggero || "-";

            let bloccoReferenteHtml = "";
            if (viaggio.chk_referente) {
                bloccoReferenteHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_referente || 'REFERENTE PRENOTAZIONE').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_nome_ref || 'Nome Azienda / Referente'}</span>
                            <span class="checkout-style-value">${viaggio.nome_referente || "-"}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_tel_ref || 'Telefono Referente'}</span>
                            <span class="checkout-style-value">${viaggio.tel_referente || "-"}</span>
                        </div>
                    </div>
                `;
            }

            const tipoServizioLeggibile = viaggio.tipo_servizio === 'TRANSFER' ? (dict.opt_tratta || 'Servizio a Tratta Diretta') : (dict.opt_disposizione || 'Servizio a Disposizione Oraria');
            const vetturaCodice = viaggio.vettura_selezionata || "";
            let vetturaLeggibile = vetturaCodice;
            if (vetturaCodice.includes('CLASSE E')) vetturaLeggibile = `${dict.nome_classe_e || 'Mercedes Classe E'}<br><span class="vettura-sottotitolo">(${dict.vettura_berlina_comfort || 'Berlina Comfort'})</span>`;
            if (vetturaCodice.includes('CLASSE S')) vetturaLeggibile = `${dict.nome_classe_s || 'Mercedes Classe S'}<br><span class="vettura-sottotitolo">(${dict.vettura_berlina_lusso || 'Berlina Lusso'})</span>`;
            if (vetturaCodice.includes('CLASSE V')) vetturaLeggibile = `${dict.nome_classe_v || 'Mercedes Classe V'}<br><span class="vettura-sottotitolo">(${dict.vettura_van_comfort || 'Van Comfort'})</span>`;

            let arrivoHtml = "";
            if (viaggio.tipo_servizio === 'TRANSFER') {
                arrivoHtml = `
                    <div class="checkout-style-row">
                        <span class="checkout-style-label">${dict.lbl_arrivo || 'Luogo di Destinazione'}</span>
                        <span class="checkout-style-value">${viaggio.arrivo || '-'}</span>
                    </div>
                `;
            } else if (viaggio.tipo_servizio === 'DISPOSIZIONE' && viaggio.itinerario_previsto) {
                arrivoHtml = `
                    <div class="checkout-style-row">
                        <span class="checkout-style-label">${dict.lbl_itinerario_previsto || 'Itinerario Previsto'}</span>
                        <span class="checkout-style-value">${viaggio.itinerario_previsto}</span>
                    </div>
                `;
            }

            let bloccoHubHtml = "";
            if (viaggio.chk_hub && viaggio.info_trasporto) {
                bloccoHubHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_monitoraggio || 'MONITORAGGIO').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_volo_treno_nave || 'Volo / Treno / Nave'}</span>
                            <span class="checkout-style-value">${viaggio.info_trasporto}</span>
                        </div>
                    </div>
                `;
            }

            const pax = viaggio.passeggeri || 1;
            const grandi = viaggio.bagagli_grandi || 0;
            const mano = viaggio.bagagli_mano || 0;
            const testoPax = pax === 1 ? (dict.js_pax_singolo || "1 Passeggero") : pax + (dict.js_pax_plur || " Passeggeri");
            const testoGrandi = grandi === 1 ? (dict.js_val_singola || "1 Valigia Grande") : grandi + (dict.js_val_plur || " Valigie Grandi");
            const testoMano = mano === 1 ? (dict.js_tro_singolo || "1 Trolley") : mano + (dict.js_tro_plur || " Trolley");
            const noteServizio = (viaggio.note_servizio && viaggio.note_servizio.trim() !== '') ? viaggio.note_servizio : (dict.js_nessuna_nota || "Nessuna nota o richiesta particolare inserita.");

            const importoTotaleNum = viaggio.prezzo_totale ? parseFloat(viaggio.prezzo_totale) : 0;
            const importoTotaleFormattato = linguaAttuale === 'en'
                ? importoTotaleNum.toFixed(2)
                : importoTotaleNum.toFixed(2).replace('.', ',');

            let bloccoEsitoHtml = "";
            let importoFinaleCard = `${importoTotaleFormattato} €`;

            if (isAnnullato) {
                let testoDataCanc = '-';
                if (viaggio.data_ora_cancellazione) {
                    const dtCanc = new Date(viaggio.data_ora_cancellazione);
                    if (!isNaN(dtCanc.getTime())) {
                        const dataStr = dtCanc.toLocaleDateString(linguaAttuale === 'en' ? 'en-GB' : 'it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' });
                        const oraStr = dtCanc.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
                        testoDataCanc = `${dataStr}${dict.js_alle_ore || ' alle ore '}${oraStr}`;
                    }
                }

                const motiviAnnullamentoUfficioPax = [
                    'ANNULLATO_AUTISTA_NON_ASSEGNATO',
                    'ANNULLATO_SERVIZIO_NON_AVVIATO',
                    'ANNULLATO_PICKUP_NON_RAGGIUNTO',
                    'ANNULLATO_SERVIZIO_NON_CONFERMATO_A_BORDO'
                ];
                let testoMotivo = dict.js_motivo_ann_passeggero || 'Annullato dal passeggero';
                if (viaggio.motivo_annullamento === 'SCADENZA_AUTOMATICA') {
                    testoMotivo = dict.js_motivo_ann_scadenza || 'Annullato per mancata disponibilità di vetture';
                } else if (motiviAnnullamentoUfficioPax.includes(viaggio.motivo_annullamento)) {
                    testoMotivo = dict.js_motivo_ann_servizio_non_effettuato || 'Servizio non effettuato — Rimborso integrale emesso';
                }

                const percPenale = parseInt(viaggio.penale_percentuale, 10) || 0;
                const impPenale = viaggio.importo_penale ? parseFloat(viaggio.importo_penale) : 0;
                const impPenaleFormattato = linguaAttuale === 'en'
                    ? impPenale.toFixed(2)
                    : impPenale.toFixed(2).replace('.', ',');

                const testoPenale = percPenale > 0
                    ? `${percPenale}% (${dict.js_su_importo || 'su'} ${importoTotaleFormattato} €)`
                    : `${dict.js_nessuna_penale || 'Nessuna penale'} (${dict.js_importo_servizio || 'importo servizio'} ${importoTotaleFormattato} €)`;

                importoFinaleCard = `${impPenaleFormattato} €`;

                bloccoEsitoHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_dettagli_annullamento || 'DETTAGLI ANNULLAMENTO').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_motivo_annullamento || 'Motivazione'}</span>
                            <span class="checkout-style-value">${testoMotivo}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_data_ora_cancellazione || 'Data e Ora Cancellazione'}</span>
                            <span class="checkout-style-value">${testoDataCanc}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_penale_applicata || 'Penale Applicata'}</span>
                            <span class="checkout-style-value">${testoPenale}</span>
                        </div>
                    </div>
                `;
            } else if (isNoShow) {
                let testoDataNoShow = '-';
                if (viaggio.ts_no_show) {
                    const dtNs = new Date(viaggio.ts_no_show);
                    if (!isNaN(dtNs.getTime())) {
                        const dataStr = dtNs.toLocaleDateString(linguaAttuale === 'en' ? 'en-GB' : 'it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' });
                        const oraStr = dtNs.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
                        testoDataNoShow = `${dataStr}${dict.js_alle_ore || ' alle ore '}${oraStr}`;
                    }
                }

                bloccoEsitoHtml = `
                    <div class="checkout-style-block">
                        <div class="checkout-style-title">${(dict.h2_dettagli_noshow || 'DETTAGLI NO-SHOW').toUpperCase()}</div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_motivo_annullamento || 'Motivazione'}</span>
                            <span class="checkout-style-value">${dict.js_motivo_noshow || 'Passeggero non presentato al punto di incontro'}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_data_ora_noshow || 'Data e Ora Rilevazione'}</span>
                            <span class="checkout-style-value">${testoDataNoShow}</span>
                        </div>
                        <div class="checkout-style-row">
                            <span class="checkout-style-label">${dict.lbl_penale_applicata || 'Addebito Applicato'}</span>
                            <span class="checkout-style-value">100% (${importoTotaleFormattato} €)</span>
                        </div>
                    </div>
                `;
            }

            const classeAperta = codiciAperti.includes(viaggio.codice_prenotazione) ? ' aperta' : '';

            const htmlCard = `
                <div class="card-viaggio${classeAperta}" id="card_storico_${viaggio.codice_prenotazione}">
                    <div class="viaggio-header-touch" data-action="toggle_storico" data-codice="${viaggio.codice_prenotazione}">
                        <div class="viaggio-header-info">
                            <span class="${classeDataRiga}">${dataFormattata} - ${oraBreve}</span>
                            <span class="viaggio-badge ${classeBadge}">${testoStato}</span>
                        </div>
                        <svg class="icona-tendina" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </div>

                    <div class="viaggio-dettaglio-body">
                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_passeggero || 'PASSEGGERO').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_nome_cognome_pax || 'Nome e Cognome'}</span>
                                <span class="checkout-style-value">${nomePasseggero}</span>
                            </div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_tel_pax || 'Telefono Passeggero'}</span>
                                <span class="checkout-style-value">${telPasseggero}</span>
                            </div>
                        </div>

                        ${bloccoReferenteHtml}

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_dettagli_servizio || 'DETTAGLI SERVIZIO').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_tipologia || 'Tipologia Servizio'}</span>
                                <span class="checkout-style-value">${tipoServizioLeggibile}</span>
                            </div>
                            ${viaggio.tipo_servizio === 'DISPOSIZIONE' ? `
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_durata || 'Durata Disposizione'}</span>
                                <span class="checkout-style-value">${viaggio.ore}${dict.js_ore || ' Ore'}</span>
                            </div>` : ''}
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_vettura_richiesta || 'Vettura Richiesta'}</span>
                                <span class="checkout-style-value">${vetturaLeggibile}</span>
                            </div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_data_ora || 'Data e Ora Partenza'}</span>
                                <span class="checkout-style-value">${dataFormattata}${dict.js_alle_ore || ' alle ore '}${oraBreve}</span>
                            </div>
                        </div>

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_itinerario || 'ITINERARIO').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_partenza || 'Luogo di Partenza'}</span>
                                <span class="checkout-style-value">${viaggio.partenza}</span>
                            </div>
                            ${arrivoHtml}
                        </div>

                        ${bloccoHubHtml}

                        <div class="checkout-style-block">
                            <div class="checkout-style-title">${(dict.h2_logistica || 'LOGISTICA E NOTE').toUpperCase()}</div>
                            <div class="checkout-style-row">
                                <span class="checkout-style-label">${dict.lbl_pax_bagagli || 'Passeggeri e Bagagli'}</span>
                                <span class="checkout-style-value">${testoPax}<br>${testoGrandi}<br>${testoMano}</span>
                            </div>
                            <div class="checkout-style-row note-row-margine">
                                <span class="checkout-style-label">${dict.lbl_note_richieste || 'Note e Richieste Particolari'}</span>
                                <span class="checkout-style-value ${noteServizio === (dict.js_nessuna_nota || 'Nessuna nota o richiesta particolare inserita.') ? 'nota-vuota' : ''}">${noteServizio}</span>
                            </div>
                        </div>

                        ${bloccoEsitoHtml}

                        <div class="viaggio-footer-totale">
                            <span class="viaggio-codice-label">${dict.lbl_codice_prenotazione || 'CODICE PRENOTAZIONE:'}</span>
                            <span class="viaggio-codice-valore">${viaggio.codice_prenotazione}</span>
                            <div class="viaggio-prezzo-totale">
                                ${importoFinaleCard}
                            </div>
                        </div>
                    </div>
                </div>
            `;

            contenitore.insertAdjacentHTML('beforeend', htmlCard);
        });

        contenitore.querySelectorAll('[data-action="toggle_storico"]').forEach(header => {
            header.addEventListener('click', function() {
                const codice = this.getAttribute('data-codice');
                const cardEl = document.getElementById('card_storico_' + codice);
                if (cardEl) cardEl.classList.toggle('aperta');
            });
        });

    } catch (errore) {
        if (!silenzioso) {
            contenitore.innerHTML = `<div class="msg-errore-viaggi">${dict.js_err_caricamento_storico || 'Impossibile caricare lo storico. Riprova più tardi.'}</div>`;
        }
    }
}