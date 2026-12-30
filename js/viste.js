// Calendario, infermeria e mappa del campo.
import * as S from './stats.js';
import * as A from './agenda.js';
import { num, quanti } from './grafici.js';
import { forma } from './analisi.js';
import { NOMI_FORMA } from './pagine.js';
import { disegnaCampo, segno, cerchioPosizione } from './campo.js';

export function avviaAgenda({ $, h, stato, registra, avvisa, salvaFile, viaEsempi, fotografa, apri, golAssist, descriviReti, scelte, filtro, tutto }) {
  const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'], maiuscola = t => t[0].toUpperCase() + t.slice(1);
  const giornoSettimana = d => { const [a, m, g] = d.split('-').map(Number); return GIORNI[new Date(a, m - 1, g).getDay()]; };
  const quando = i => `${maiuscola(giornoSettimana(i.data))} ${S.dataItaliana(i.data)}${i.ora ? ', ore ' + i.ora : ''}`;
  const tasto = (testo, onclick, className = '') => h('button', { type: 'button', textContent: testo, onclick, className });
  const riga = (t, className = 'det') => h('p', { className, textContent: t });

  // Applica una modifica alle liste; se non si riesce a salvare, torna indietro.
  function modifica(fai, messaggio) {
    const prima = fotografa();
    fai();
    if (!registra()) { Object.assign(stato, prima); tutto(); return false; }
    tutto();
    if (messaggio) avvisa(messaggio, () => { Object.assign(stato, prima); registra(); tutto(); });
    return true;
  }
  const cambia = (lista, x, nuovo, messaggio) => modifica(() => (stato[lista] = nuovo ? stato[lista].map(y => (y.id === x.id ? { ...y, ...nuovo } : y)) : stato[lista].filter(y => y.id !== x.id)), messaggio);

  /* ---------- Impegni ---------- */
  const compila = i => apri(null, null, i);
  function scheda(i) {
    const s = A.situazione(i, stato.infortuni), passata = i.data <= S.oggi(), f = A.fermo(stato.infortuni, i.data), nome = i.avversario ? 'Contro ' + i.avversario : 'Partita';
    const azioni = s === 'saltata' ? [tasto('Non l’ho saltata', () => cambia('impegni', i, { saltata: false }))]
      : s === 'forse' ? [tasto(passata ? 'Sì, saltata' : 'Sì, la salto', () => cambia('impegni', i, { saltata: true }, 'Partita saltata per infortunio: non conta nelle medie.'), 'forte'), ...(passata ? [tasto('Ho giocato: inserisci i dati', () => compila(i))] : [])]
      : passata ? [tasto('Inserisci i dati', () => compila(i), 'forte')] : [];
    if (!passata && s !== 'saltata') azioni.push(tasto('Aggiungi al calendario del telefono', async () => {
      if (await salvaFile(`partita-${i.data}.ics`, A.creaIcs(i), 'text/calendar')) avvisa('File pronto: aprilo per aggiungere la partita al calendario.');
    }));
    return h('li', {}, h('h3', { textContent: nome }), riga(quando(i)), riga(['Calcio a ' + i.campo, i.luogo].filter(Boolean).join(' · ')), ...(i.note ? [riga(i.note)] : []),
      ...(s === 'forse' ? [riga(`Saltata per infortunio? ${f.tipo}, ${f.zona.toLowerCase()}, dal ${S.dataItaliana(f.data)}.`, 'domanda')] : s === 'saltata' ? [riga('Saltata per infortunio', 'domanda')] : []),
      h('div', { className: 'azioni' }, ...azioni),
      h('div', { className: 'minori' }, tasto('Modifica', () => apriImpegno(i), 'link'), tasto(s === 'completa' ? 'Non si è giocata: elimina' : 'Elimina', () => cambia('impegni', i, null, 'Partita tolta dal calendario.'), 'link')));
  }
  let g = { id: null, campo: null };
  const premi = (id, k, v) => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset[k] === String(v)); };
  function apriImpegno(i, data) {
    const ultimo = [...stato.partite, ...stato.impegni].filter(x => !x.esempio).at(-1);
    g = { id: i?.id ?? null, campo: i?.campo ?? ultimo?.campo ?? null };
    $('g-titolo').textContent = i ? 'Modifica la partita' : 'Programma una partita';
    for (const k of ['data', 'ora', 'avversario', 'luogo', 'note']) $('g-' + k).value = i?.[k] ?? (k === 'data' ? data ?? '' : '');
    $('g-errore').textContent = '';
    premi('g-campo', 'campo', g.campo);
    $('d-impegno').showModal();
  }
  $('g-campo').onclick = e => { if (e.target.dataset.campo) { g.campo = Number(e.target.dataset.campo); premi('g-campo', 'campo', g.campo); } };
  $('g-annulla').onclick = () => $('d-impegno').close();
  $('programma').onclick = () => apriImpegno(null, giorno);
  $('f-impegno').addEventListener('submit', e => {
    e.preventDefault();
    const vecchio = stato.impegni.find(x => x.id === g.id), i = { id: g.id ?? S.nuovoId(), campo: g.campo, saltata: vecchio?.saltata ?? false };
    for (const k of ['data', 'ora', 'avversario', 'luogo', 'note']) i[k] = $('g-' + k).value;
    const errore = A.controllaImpegno(i);
    if (errore) return ($('g-errore').textContent = errore);
    let esempi;
    if (!modifica(() => { esempi = viaEsempi(); stato.impegni = [...stato.impegni.filter(x => x.id !== i.id), A.pulisciImpegno(i)]; })) return ($('g-errore').textContent = 'Non sono riuscito a salvare.');
    $('d-impegno').close();
    vaiA(i.data);
    avvisa(esempi ? 'Partita salvata. Ho tolto gli esempi.' : 'Partita salvata nel calendario.');
  });

  /* ---------- Calendario ---------- */
  let [anno, mese] = S.oggi().split('-').map(Number), giorno = null;
  function vaiA(d) { [anno, mese] = d.split('-').map(Number); giorno = d; mostraCalendario(); }
  const sposta = n => { const d = new Date(anno, mese - 1 + n, 1); anno = d.getFullYear(); mese = d.getMonth() + 1; giorno = null; mostraCalendario(); };
  $('cal-prima').onclick = () => sposta(-1);
  $('cal-dopo').onclick = () => sposta(1);
  function mostraCalendario() {
    const oggi = S.oggi();
    $('cal-titolo').textContent = `${maiuscola(S.MESI_INTERI[mese - 1])} ${anno}`;
    $('cal-giorni').replaceChildren(...A.griglia(anno, mese).map(d => {
      if (!d) return h('span');
      const ps = stato.partite.filter(p => p.data === d), is = A.perData(stato.impegni.filter(i => i.data === d)), f = A.fermo(stato.infortuni, d);
      const segni = [...ps.map(p => [`${S.golPartita(p)}`, 's-giocata', `giocata, ${S.golPartita(p)} gol`]), ...is.map(i => (i.saltata ? ['✕', 's-saltata', 'saltata'] : [i.ora ?? '•', 's-futura', 'in programma']))];
      const b = h('button', { type: 'button', className: (f ? 's-fermo ' : '') + (d === oggi ? 'oggi' : ''), onclick: () => { giorno = giorno === d ? null : d; mostraCalendario(); $('cal-giorni').querySelector('[aria-pressed=true]')?.focus(); } },
        h('span', { textContent: Number(d.slice(8)) }), ...(segni.length > 2 ? [segni[0], [`+${segni.length - 1}`, 's-futura']] : segni).map(([t, c]) => h('b', { className: c, textContent: t })));
      b.setAttribute('aria-pressed', d === giorno);
      b.setAttribute('aria-label', [`${Number(d.slice(8))} ${S.MESI_INTERI[mese - 1]}`, d === oggi && 'oggi', f && 'infortunio', ...segni.map(x => x[2])].filter(Boolean).join(', '));
      return b;
    }));
    $('cal-giorno').hidden = !giorno;
    if (giorno) {
      const ps = stato.partite.filter(p => p.data === giorno), is = A.perData(stato.impegni.filter(i => i.data === giorno)), f = A.fermo(stato.infortuni, giorno);
      $('cal-giorno').replaceChildren(h('h2', { textContent: `${maiuscola(giornoSettimana(giorno))} ${S.dataItaliana(giorno)}` }),
        ...(f ? [riga(`Infortunio: ${f.tipo}, ${f.zona.toLowerCase()}.`, 'domanda')] : []), ...(!ps.length && !is.length ? [riga('Nessuna partita in questo giorno.')] : []),
        h('ul', { className: 'schede' }, ...ps.map(schedaGiocata), ...is.map(scheda)), tasto('Programma una partita in questo giorno', () => apriImpegno(null, giorno)));
    }
    const per = s => A.perData(stato.impegni.filter(i => s.includes(A.situazione(i, stato.infortuni))));
    // Una partita da confermare resta tra le prossime finché non è passata.
    const incerte = per(['forse']), completa = [...incerte.filter(i => i.data < oggi), ...per(['completa'])], prossime = A.perData([...incerte.filter(i => i.data >= oggi), ...per(['futura'])]), saltate = per(['saltata']).reverse();
    $('cal-completa').hidden = !completa.length;
    $('cal-lista-completa').replaceChildren(...A.perData(completa).map(scheda));
    $('cal-nessuna').hidden = prossime.length > 0;
    $('cal-lista').replaceChildren(...prossime.map(scheda));
    $('cal-saltate').hidden = !saltate.length;
    $('cal-saltate').firstElementChild.textContent = `${quanti(saltate.length, 'partita saltata', 'partite saltate')} per infortunio`;
    $('cal-saltate').lastElementChild.replaceChildren(...saltate.map(scheda));
  }
  function schedaGiocata(p) {
    const gol = [...descriviReti(p.reti), ...(p.assist ? [quanti(p.assist, 'assist', 'assist')] : [])];
    return h('li', {}, h('h3', { textContent: (p.avversario ? 'Contro ' + p.avversario : 'Partita') + (p.fatti !== null ? ` ${p.fatti}-${p.subiti}` : '') }), riga([quando(p), p.campo && 'calcio a ' + p.campo, p.luogo].filter(Boolean).join(' · ')),
      riga(gol.length ? maiuscola(gol.join(', ')) : 'Nessun gol e nessun assist', 'forte-det'),
      ...(riassunto(p) ? [riga(riassunto(p))] : []), h('div', { className: 'minori' }, tasto('Modifica', () => apri(p), 'link')));
  }
  const riassunto = p => [p.minuti !== null && `${p.minuti} minuti`, `voto ${num(S.votoDi(p))}`, p.tiri !== null && quanti(p.tiri, 'tiro', 'tiri') + (p.tiriDentro !== null ? ` (${p.tiriDentro} da dentro l’area, ${p.tiriFuori} da fuori)` : ''),
    p.km !== null && `${num(p.km)} km`, p.posizioni.length && S.POSIZIONI.filter(x => p.posizioni.includes(x.id)).map(x => x.nome.toLowerCase()).join(' e ')].filter(Boolean).join(', ');

  /* ---------- In Home ---------- */
  function mostraPromemoria() {
    const oggi = S.oggi(), vivi = stato.impegni.filter(i => !i.saltata), prossima = A.perData(vivi.filter(i => i.data >= oggi))[0], arretrate = vivi.filter(i => i.data < oggi).length;
    const nuove = S.daSalvare(stato), fo = forma(stato.partite), stop = A.fermo(stato.infortuni, oggi), vai = (testo, dove) => h('a', { href: '#' + dove, textContent: testo });
    $('promemoria').replaceChildren(
      ...(stop ? [h('li', {}, h('h3', { textContent: 'Sei fermo per infortunio' }), riga(`${stop.tipo}, ${stop.zona.toLowerCase()}, da ${quanti(A.giorniFermo(stop), 'giorno', 'giorni')}.${A.fineStop(stop) ? ` Rientro previsto: ${S.dataItaliana(stop.rientro)}.` : ''}`), vai('Apri l’infermeria', 'infermeria'))] : []),
      ...(arretrate ? [h('li', {}, h('h3', { textContent: arretrate === 1 ? 'Una partita da completare' : `${arretrate} partite da completare` }), riga('Inserisci com’è andata, così le statistiche si aggiornano.'), vai('Completa', 'calendario'))] : []),
      ...(prossima ? [h('li', {}, h('h3', { textContent: 'Prossima partita' + (prossima.avversario ? ': ' + prossima.avversario : '') }), riga([quando(prossima), 'calcio a ' + prossima.campo, prossima.luogo].filter(Boolean).join(' · ')), vai('Apri il calendario', 'calendario'))] : []),
      ...(!stop && NOMI_FORMA[fo.stato] ? [h('li', {}, h('h3', { textContent: 'La tua forma: ' + NOMI_FORMA[fo.stato].toLowerCase() }), riga(`Indice ${num(fo.ora, 0)} su 100, di solito ${num(fo.solito, 0)}.`), vai('Vedi l’andamento', 'forma'))] : []),
      // Il telefono non avvisa quando si toglie l'app: il promemoria deve arrivare prima.
      ...(nuove >= 3 ? [h('li', {}, h('h3', { textContent: 'Metti al sicuro le tue partite' }), riga(`${nuove} partite sono solo su questo telefono. Prima di togliere l’app o cambiare telefono fai un backup, altrimenti puoi perderle.`), vai('Fai un backup', 'backup'))] : []));
  }

  /* ---------- Infermeria ---------- */
  let n = { id: null, stato: 'corso' };
  function mostraInfortuni() {
    $('nessun-infortunio').hidden = stato.infortuni.length > 0;
    $('infortuni').replaceChildren(...[...stato.infortuni].sort((a, b) => b.data.localeCompare(a.data)).map(f => {
      const fine = A.fineStop(f), saltate = stato.impegni.filter(i => i.saltata && i.data >= f.data && (!fine || i.data < fine)).length, scaduto = f.stato !== 'risolto' && f.rientro && !fine;
      const dati = [['Fermo per', quanti(A.giorniFermo(f), 'giorno', 'giorni')], ['Partite saltate', saltate], ['Diagnosi', f.diagnosi], ['Terapia', [f.terapia, f.sedute !== null && quanti(f.sedute, 'seduta', 'sedute')].filter(Boolean).join(', ')], [f.stato === 'risolto' ? 'Rientro in campo' : 'Rientro previsto', f.rientro && S.dataItaliana(f.rientro)], ['Note', f.note]];
      return h('li', {}, h('h3', { textContent: `${f.tipo}, ${f.zona.toLowerCase()}` }), riga(`${A.STATI.find(s => s.id === f.stato).nome} · dal ${S.dataItaliana(f.data)}`, f.stato === 'risolto' ? 'det' : 'domanda'),
        h('dl', { className: 'elenco' }, ...dati.filter(x => x[1] || x[1] === 0).map(([k, v]) => h('div', {}, h('dt', { textContent: k }), h('dd', { textContent: v })))),
        ...(scaduto ? [riga('La data di rientro è passata: se sei tornato in campo, segna "Risolto".', 'domanda')] : []),
        h('div', { className: 'minori' }, tasto(f.stato === 'risolto' ? 'Modifica' : 'Aggiorna', () => apriInfortunio(f), 'link'), tasto('Elimina', () => cambia('infortuni', f, null, 'Infortunio eliminato.'), 'link')));
    }));
  }
  const mostraStato = () => { premi('n-stato', 'stato', n.stato); $('n-nome-rientro').textContent = n.stato === 'risolto' ? 'Data di rientro in campo' : 'Rientro previsto, se lo sai'; };
  function apriInfortunio(f) {
    n = { id: f?.id ?? null, stato: f?.stato ?? 'corso' };
    $('n-titolo').textContent = f ? 'Aggiorna l’infortunio' : 'Nuovo infortunio';
    for (const k of ['data', 'tipo', 'zona', 'rientro', 'diagnosi', 'terapia', 'sedute', 'note']) $('n-' + k).value = f?.[k] ?? (k === 'data' ? S.oggi() : '');
    $('n-data').max = S.oggi();
    $('n-errore').textContent = '';
    mostraStato();
    $('d-infortunio').showModal();
    $('d-infortunio').scrollTop = 0;
  }
  $('n-stato').onclick = e => { if (e.target.dataset.stato) { n.stato = e.target.dataset.stato; mostraStato(); } };
  // Appena si corregge qualcosa, il vecchio errore sparisce.
  for (const [f, e] of [['f-impegno', 'g-errore'], ['f-infortunio', 'n-errore']]) for (const t of ['input', 'click']) $(f).addEventListener(t, x => { if (x.target.type !== 'submit') $(e).textContent = ''; });
  $('n-annulla').onclick = () => $('d-infortunio').close();
  $('nuovo-infortunio').onclick = () => apriInfortunio();
  $('f-infortunio').addEventListener('submit', e => {
    e.preventDefault();
    const f = { id: n.id ?? S.nuovoId(), stato: n.stato, sedute: $('n-sedute').validity.badInput ? NaN : $('n-sedute').value === '' ? null : Number($('n-sedute').value) };
    for (const k of ['data', 'tipo', 'zona', 'rientro', 'diagnosi', 'terapia', 'note']) f[k] = $('n-' + k).value.trim() || (k === 'rientro' ? null : '');
    const errore = A.controllaInfortunio(f);
    if (errore) return ($('n-errore').textContent = errore);
    let esempi;
    if (!modifica(() => { esempi = viaEsempi(); stato.infortuni = [...stato.infortuni.filter(x => x.id !== f.id), A.pulisciInfortunio(f)]; })) return ($('n-errore').textContent = 'Non sono riuscito a salvare.');
    $('d-infortunio').close();
    const dubbie = stato.impegni.filter(i => A.situazione(i, stato.infortuni) === 'forse').length;
    avvisa(dubbie ? `Infortunio salvato. Nel calendario c’è ${dubbie === 1 ? 'una partita da confermare come saltata' : `da confermare se hai saltato ${dubbie} partite`}.` : esempi ? 'Infortunio salvato. Ho tolto gli esempi.' : 'Infortunio salvato.');
  });

  /* ---------- Mappa del campo ---------- */
  let mappa = 'posizioni';
  $('mappa-tipo').onclick = e => { if (e.target.dataset.mappa) { mappa = e.target.dataset.mappa; mostraMappa(); } };
  $('abituali').append(...S.POSIZIONI.map(x => h('button', { type: 'button', id: 'abituale-' + x.id, textContent: x.nome, onclick: () => {
    const p = stato.profilo;
    p.posizioni = p.posizioni.includes(x.id) ? p.posizioni.filter(k => k !== x.id) : [...p.posizioni, x.id];
    registra(); mostraMappa();
  } })));
  function mostraMappa() {
    const ps = scelte(), t = S.totali(ps), svg = $('mappa'), abituali = stato.profilo.posizioni;
    premi('mappa-tipo', 'mappa', mappa);
    for (const x of S.POSIZIONI) $('abituale-' + x.id).setAttribute('aria-pressed', abituali.includes(x.id));
    disegnaCampo(svg);
    const gol = ps.flatMap(p => p.reti.map(r => r.da)), assist = ps.flatMap(p => p.assistDa), conPosto = ps.filter(p => p.posizioni.length);
    if (mappa === 'posizioni') {
      const conti = S.POSIZIONI.map(x => ({ x, n: ps.filter(p => p.posizioni.includes(x.id)).length })), massimo = Math.max(1, ...conti.map(c => c.n)), prima = [...conti].sort((a, b) => b.n - a.n)[0];
      for (const c of conti) if (c.n || abituali.includes(c.x.id)) svg.append(cerchioPosizione(c.x, c.n, massimo, abituali.includes(c.x.id)));
      $('mappa-testo').textContent = !conPosto.length ? 'Indica la posizione quando inserisci una partita: qui vedrai dove giochi di più.' : `Dove giochi di più: ${prima.x.nome.toLowerCase()}, in ${quanti(prima.n, 'partita', 'partite')} su ${conPosto.length} con la posizione indicata.`;
    } else {
      const tutti = mappa === 'gol' ? gol : assist, noti = tutti.filter(Boolean), dentro = noti.filter(S.dentroArea).length;
      for (const d of noti) svg.append(segno(d, mappa, null));
      $('mappa-testo').textContent = !tutti.length ? `Nessun ${mappa} in questo periodo.` : !noti.length ? `Nessun punto segnato. Quando inserisci un ${mappa} puoi toccare sul campo da dove.`
        : `${noti.length} ${mappa} sulla mappa: ${dentro} da dentro l’area, ${noti.length - dentro} da fuori.` + (noti.length < tutti.length ? ` Senza punto: ${tutti.length - noti.length}.` : '');
    }
    const nota = d => (d.n && d.n < t.partite ? ` (da ${d.n} partite su ${t.partite})` : '');
    $('mappa-numeri').replaceChildren(...[
      ['Tiri da dentro l’area', t.tiriDentro.n ? t.tiriDentro.tot + nota(t.tiriDentro) : '–'], ['Tiri da fuori area', t.tiriFuori.n ? t.tiriFuori.tot + nota(t.tiriFuori) : '–'],
      ['Chilometri percorsi', t.km.n ? num(t.km.tot) + nota(t.km) : '–'], ['Chilometri a partita', t.km.n ? num(t.km.tot / t.km.n) : '–'],
    ].map(([k, v]) => h('div', {}, h('dt', { textContent: k }), h('dd', { textContent: v }))));
    const u = S.ordina(stato.partite)[0];
    $('ultima').replaceChildren(u ? h('ul', { className: 'schede' }, schedaGiocata(u)) : riga('Ancora nessuna partita.'));
  }

  return { mostra() { mostraCalendario(); mostraPromemoria(); mostraInfortuni(); mostraMappa(); } };
}
