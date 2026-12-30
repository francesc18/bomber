import * as S from './stats.js';
import * as A from './agenda.js';
import { carica, salva, bozza } from './store.js';
import { avviaAgenda } from './viste.js';
import { avviaAnalisi } from './pagine.js';
import { tieniAggiornata } from './aggiorna.js';
import { disegnaCampo, segno, puntoToccato } from './campo.js';
import { disegna, disegnaGruppi, num, quanti } from './grafici.js';

const $ = id => document.getElementById(id);
function h(tag, props = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...figli);
  return e;
}
const { stato, problema } = carica();
let zona = null, tipo = 'linee', omino = null;

// Restituisce false, e avvisa, se il browser non è riuscito a salvare.
function registra() {
  const ok = salva(stato);
  if (!ok) avvisa('Non sono riuscito a salvare: la memoria del browser è piena o bloccata.');
  return ok;
}

let timer;
function avvisa(testo, annulla) {
  const m = $('messaggio'), b = m.querySelector('button');
  m.querySelector('span').textContent = testo;
  b.hidden = !annulla;
  b.onclick = () => { m.hidden = true; annulla(); };
  m.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (m.hidden = true), annulla ? 8000 : 5000);
}
function conferma(testo, si) {
  return new Promise(ok => {
    const d = $('d-conferma');
    let r = false;
    $('k-testo').textContent = testo;
    $('k-si').textContent = si;
    $('k-si').onclick = () => { r = true; d.close(); };
    $('k-no').onclick = () => d.close();
    d.onclose = () => ok(r);
    d.showModal();
  });
}

// Le cose vere non si mescolano mai con quelle inventate. Restituisce true se c'erano esempi.
function viaEsempi() {
  const liste = ['partite', 'impegni', 'infortuni'], cerano = liste.some(k => stato[k].some(x => x.esempio));
  for (const k of liste) stato[k] = stato[k].filter(x => !x.esempio);
  return cerano;
}
// Fotografa le tre liste, per poter tornare indietro.
const fotografa = () => ({ partite: stato.partite, impegni: stato.impegni, infortuni: stato.infortuni });

/* ---------- Filtri ---------- */
const filtro = { anno: S.anni(stato.partite)[0] ?? 'tutti', mese: 'tutti', campo: 'tutti' };
const scelte = () => S.filtra(stato.partite, filtro);
const dueCifre = n => String(n).padStart(2, '0');
const maiuscola = t => t[0].toUpperCase() + t.slice(1);
$('f-mese').append(new Option('Tutti', 'tutti'), ...S.MESI_INTERI.map((m, i) => new Option(maiuscola(m), dueCifre(i + 1))));
for (const k of ['anno', 'mese', 'campo']) $('f-' + k).onchange = e => { filtro[k] = e.target.value; tutto(); };
function mostraFiltri() {
  const an = S.anni(stato.partite);
  if (filtro.anno !== 'tutti' && !an.includes(filtro.anno)) filtro.anno = an[0] ?? 'tutti';
  // Un mese ha senso solo dentro un anno.
  if (filtro.anno === 'tutti') filtro.mese = 'tutti';
  $('f-anno').replaceChildren(new Option('Tutti', 'tutti'), ...an.map(a => new Option(a, a)));
  for (const k of ['anno', 'mese', 'campo']) $('f-' + k).value = filtro[k];
  $('f-mese').disabled = filtro.anno === 'tutti';
}
// Dopo un salvataggio la partita deve vedersi: allargo i filtri che la nasconderebbero.
function mostraNelFiltro(p) {
  if (S.filtra([p], filtro).length) return;
  if (filtro.anno !== 'tutti') filtro.anno = p.data.slice(0, 4);
  if (filtro.mese !== 'tutti') filtro.mese = p.data.slice(5, 7);
  if (filtro.campo !== 'tutti') filtro.campo = String(p.campo);
}

/* ---------- Home ---------- */
const golAssist = t => `${t.gol} gol, ${t.assist} assist in ${quanti(t.partite, 'partita', 'partite')}`;
function mostraHome() {
  const t = S.totali(scelte()), vuoto = !stato.partite.length;
  $('n-gol').textContent = t.gol;
  $('n-assist').textContent = t.assist;
  $('n-partite').textContent = t.partite;
  $('n-media').textContent = num(t.media, 2);
  $('n-media-assist').textContent = num(t.mediaAssist, 2);
  // Accanto al periodo scelto mostro sempre l'altro: il mese per l'anno, l'anno per il mese.
  const ora = S.oggi(), { anno, mese, campo } = filtro;
  const altro = mese !== 'tutti' ? ['In tutto il ' + anno, { anno, campo }] : ['Questo mese', { anno: ora.slice(0, 4), mese: ora.slice(5, 7), campo }];
  $('altro-periodo').textContent = `${altro[0]}: ${golAssist(S.totali(S.filtra(stato.partite, altro[1])))}`;
  $('altro-periodo').hidden = vuoto;
  $('vuoto').hidden = !vuoto;
  $('cruscotto').hidden = vuoto;
  $('avviso-esempi').hidden = ![...stato.partite, ...stato.impegni, ...stato.infortuni].some(p => p.esempio);
  if (vuoto) return;

  $('per-campo').replaceChildren(...S.CAMPI.map(c => {
    const x = S.totali(S.filtra(stato.partite, { ...filtro, campo: c }));
    return h('tr', {}, ...['A ' + c, x.partite, x.gol, x.assist, x.partite ? num(x.media, 2) : '–'].map(v => h('td', { textContent: v })));
  }));

  // Quando un dato facoltativo manca in qualche partita, lo dico.
  const forse = (d, v) => (!d.n ? ['–', 'non ancora inseriti'] : [v ?? d.tot, d.n < t.partite ? `da ${d.n} partite su ${t.partite}` : '']);
  $('tutte').replaceChildren(...[
    ['Minuti giocati', ...forse(t.minuti, t.minuti.tot.toLocaleString('it-IT'))],
    ['Voto medio', t.votoMedio === null ? '–' : num(t.votoMedio), t.votiScritti ? `${quanti(t.votiScritti, 'voto scritto', 'voti scritti')} a mano` : 'deciso dall’app'],
    ['Saltate per infortunio', S.filtra(stato.impegni, filtro).filter(i => i.saltata).length, 'non contano nelle medie'], ['Tiri totali', ...forse(t.tiri)], ['Tiri nello specchio', ...forse(t.specchio)],
    ['Doppiette', t.doppiette, 'partite con almeno 2 gol'], ['Triplette', t.triplette, 'partite con almeno 3 gol'],
    ['Rigori segnati', t.come.rigore], ['Rigori sbagliati', t.rigoriSbagliati],
    ['Cartellini gialli', t.gialli], ['Cartellini rossi', t.rossi], ['Pali', t.pali],
  ].map(([n, v, nota]) => h('div', {}, h('dt', { textContent: n }), h('dd', { textContent: v }), ...(nota ? [h('small', { textContent: nota })] : []))));
  mostraMesi();
}
function mostraMesi() {
  const { anno, campo } = filtro, perAnno = anno === 'tutti';
  const gruppi = (perAnno ? S.anni(stato.partite).reverse().map(a => ({ nome: a, esteso: a, f: { anno: a, campo } }))
    : S.MESI_INTERI.map((m, i) => ({ nome: m.slice(0, 3), esteso: `${maiuscola(m)} ${anno}`, f: { anno, mese: dueCifre(i + 1), campo } })))
    .map(g => ({ ...g, ...S.totali(S.filtra(stato.partite, g.f)) }));
  $('titolo-mesi').textContent = perAnno ? 'Anno per anno' : `Il ${anno} mese per mese`;
  const top = Math.max(...gruppi.map(g => g.gol)), migliori = gruppi.filter(g => g.gol === top).map(g => g.esteso.split(' ')[0]);
  $('mese-migliore').textContent = !top ? 'Ancora nessun gol in questo periodo.'
    : migliori.length > 2 ? `Il massimo è ${top} gol, raggiunto in ${migliori.length} ${perAnno ? 'anni' : 'mesi'}.`
    : `${perAnno ? 'Anno' : 'Mese'} con più gol: ${migliori.join(' e ').toLowerCase()}, con ${top}.`;
  if ($('g-mesi').clientWidth) disegnaGruppi($('g-mesi'), $('lettura-mesi'), gruppi, filtro.mese === 'tutti' ? -1 : Number(filtro.mese) - 1);
}

/* ---------- Partite ---------- */
function descriviReti(reti) {
  const conti = new Map();
  for (const r of reti) {
    const k = S.TIPI.find(t => t.id === r.con).frase + (r.come && r.come !== 'azione' ? ' ' + S.COME.find(c => c.id === r.come).frase : '');
    conti.set(k, (conti.get(k) ?? 0) + 1);
  }
  return [...conti].map(([k, n]) => `${n} ${k}`);
}
function mostraPartite() {
  const ps = scelte();
  $('nessuna').hidden = ps.length > 0;
  $('nessuna').textContent = stato.partite.length ? 'Nessuna partita con questi filtri.' : 'Ancora nessuna partita.';
  $('lista').replaceChildren(...S.ordina(ps).map(p => {
    const g = S.golPartita(p), nome = p.avversario || 'Partita';
    const gol = [...descriviReti(p.reti), ...(p.assist ? [quanti(p.assist, 'assist', 'assist')] : [])];
    const altro = [p.minuti !== null && `${p.minuti} minuti`, `voto ${num(S.votoDi(p))}`, p.tiri !== null && quanti(p.tiri, 'tiro', 'tiri') + (p.specchio !== null ? ` (${p.specchio} nello specchio)` : ''),
      p.pali && quanti(p.pali, 'palo', 'pali'), p.rigoriSbagliati && quanti(p.rigoriSbagliati, 'rigore sbagliato', 'rigori sbagliati'), p.gialli && quanti(p.gialli, 'giallo', 'gialli'), p.rossi && 'rosso', p.km !== null && `${num(p.km)} km`, p.posizioni.length && S.POSIZIONI.filter(x => p.posizioni.includes(x.id)).map(x => x.nome.toLowerCase()).join(' e ')].filter(Boolean);
    return h('li', {},
      h('div', {},
        h('h3', { textContent: nome + (p.fatti !== null ? ` ${p.fatti}-${p.subiti}` : '') }),
        h('p', { className: 'det', textContent: [S.dataItaliana(p.data) + (p.ora ? ', ' + p.ora : ''), p.campo ? 'calcio a ' + p.campo : 'tipo di calcio da indicare', p.luogo].filter(Boolean).join(' · ') }),
        ...(gol.length ? [h('p', { className: 'det forte-det', textContent: maiuscola(gol.join(', ')) })] : []),
        ...(altro.length ? [h('p', { className: 'det', textContent: maiuscola(altro.join(', ')) })] : []),
        ...(p.note ? [h('p', { className: 'det', textContent: p.note })] : [])),
      h('div', { className: 'quanti' + (g ? '' : ' zero') }, String(g), h('small', { textContent: 'gol' })),
      h('div', { className: 'azioni' },
        h('button', { type: 'button', textContent: 'Modifica', ariaLabel: `Modifica ${nome}`, onclick: () => apri(p) }),
        h('button', { type: 'button', textContent: 'Elimina', ariaLabel: `Elimina ${nome}`, onclick: () => elimina(p) })));
  }));
}
function elimina(p) {
  stato.partite = stato.partite.filter(x => x !== p);
  registra(); tutto();
  avvisa('Partita eliminata.', () => { stato.partite.push(p); mostraNelFiltro(p); registra(); tutto(); });
}

const CONT = [
  { id: 'assist', nome: 'Assist', max: 99 }, { id: 'pali', nome: 'Pali', max: 99 }, { id: 'rigoriSbagliati', nome: 'Rigori sbagliati', max: 99 },
  { id: 'gialli', nome: 'Cartellini gialli', max: 2 }, { id: 'rossi', nome: 'Cartellino rosso', max: 1 },
];
// La scheda aperta: id della partita (null se nuova), tipo di calcio, gol e conteggi.
let sch = { id: null, impegno: null, campo: null, reti: [], conti: {}, assistDa: [], posizioni: [], tiri: null, voto: null }, attivo = null;
for (const t of CONT) {
  const cambia = d => { sch.conti[t.id] = Math.max(0, Math.min(t.max, sch.conti[t.id] + d)); if (t.id === 'assist') sch.assistDa = Array.from({ length: sch.conti.assist }, (_, i) => sch.assistDa[i] ?? null); mostraScheda(); segnaBozza(); };
  $(t.id === 'assist' ? 'cont-assist' : 'contatori').append(h('div', { className: 'cont' }, h('span', { textContent: t.nome }),
    h('button', { type: 'button', id: 'meno-' + t.id, textContent: '−', ariaLabel: `Togli: ${t.nome}`, onclick: () => cambia(-1) }),
    h('output', { id: 'q-' + t.id }),
    h('button', { type: 'button', id: 'piu-' + t.id, textContent: '+', ariaLabel: `Aggiungi: ${t.nome}`, onclick: () => cambia(1) })));
}
$('m-voto-app').onclick = () => { sch.voto = null; mostraScheda(); segnaBozza(); $('m-voto').focus(); };
$('m-campo').onclick = e => { if (e.target.dataset.campo) { sch.campo = Number(e.target.dataset.campo); mostraScheda(); segnaBozza(); } };
$('m-gol').onclick = () => {
  if (sch.reti.length >= 99) return;
  sch.reti.push({ con: 'destro', come: 'azione', da: null });
  mostraScheda(); segnaBozza();
  $(`r-con-${sch.reti.length - 1}`).focus();
};
function mostraVoto() {
  $('m-voto').textContent = sch.voto !== null ? `Voto: ${num(sch.voto)}, scritto a mano.` : `Voto deciso dall’app: ${num(S.votoApp({ ...sch.conti, reti: sch.reti }))}.`;
  $('m-voto-app').hidden = sch.voto === null;
}
function mostraScheda() {
  for (const t of CONT) {
    $('q-' + t.id).textContent = sch.conti[t.id];
    $('meno-' + t.id).disabled = !sch.conti[t.id];
    $('piu-' + t.id).disabled = sch.conti[t.id] >= t.max;
  }
  for (const b of $('m-campo').children) b.setAttribute('aria-pressed', Number(b.dataset.campo) === sch.campo);
  mostraVoto();
  for (const x of S.POSIZIONI) $('m-pos-' + x.id).setAttribute('aria-pressed', sch.posizioni.includes(x.id));
  mostraPunti();
  $('m-titolo-gol').textContent = sch.reti.length ? `I tuoi gol: ${sch.reti.length}` : 'I tuoi gol';
  $('m-gol').textContent = sch.reti.length ? 'Aggiungi un altro gol' : 'Aggiungi un gol';
  $('m-reti').replaceChildren(...sch.reti.map((r, i) => {
    const menu = (k, voci, nome) => {
      const m = h('select', { id: `r-${k}-${i}`, ariaLabel: `Gol ${i + 1}: ${nome}`, onchange: e => { r[k] = e.target.value || null; mostraVoto(); segnaBozza(); } }, ...voci.map(v => new Option(maiuscola(v.frase), v.id)));
      // I gol della prima versione non dicono come sono nati.
      if (k === 'come' && !r.come) m.prepend(new Option('Non indicato', ''));
      m.value = r[k] ?? '';
      return m;
    };
    return h('div', { className: 'rete' }, menu('con', S.TIPI.filter(t => t.id !== 'ignoto' || r.con === 'ignoto'), 'con cosa'), menu('come', S.COME, 'come'),
      h('button', { type: 'button', textContent: '×', ariaLabel: `Togli il gol ${i + 1}`, onclick: () => { sch.reti.splice(i, 1); mostraScheda(); segnaBozza(); $('m-gol').focus(); } }));
  }));
}
// I punti sul campo: prima i gol, poi gli assist.
const quali = () => [...sch.reti.map((r, i) => ({ nome: `Gol ${i + 1}`, tipo: 'gol', n: i + 1, leggi: () => r.da, scrivi: d => (r.da = d) })),
  ...sch.assistDa.map((_, i) => ({ nome: `Assist ${i + 1}`, tipo: 'assist', n: i + 1, leggi: () => sch.assistDa[i], scrivi: d => (sch.assistDa[i] = d) }))];
function mostraPunti() {
  const q = quali();
  $('m-punti').hidden = !q.length;
  if (attivo === null || attivo >= q.length) attivo = Math.max(0, q.findIndex(x => !x.leggi()));
  $('m-quali').replaceChildren(...q.map((x, i) => {
    const b = h('button', { type: 'button', textContent: x.nome + (x.leggi() ? ' ✓' : ''), onclick: () => { attivo = i; mostraPunti(); $('m-quali').children[i].focus(); } });
    b.setAttribute('aria-pressed', i === attivo);
    return b;
  }));
  const svg = $('m-terreno'), scelto = q[attivo], d = scelto?.leggi();
  disegnaCampo(svg);
  q.forEach((x, i) => { if (x.leggi()) svg.append(segno(x.leggi(), x.tipo, x.n, i === attivo)); });
  $('m-punto-testo').textContent = !scelto ? '' : !d ? `Tocca il campo per ${scelto.nome.toLowerCase()}.` : `${scelto.nome}: ${S.dentroArea(d) ? 'da dentro l’area' : 'da fuori area'}.`;
  $('m-togli-punto').disabled = !d;
}
function mettiPunto(d, avanti) {
  const q = quali();
  if (!q[attivo]) return;
  q[attivo].scrivi(d);
  // Dopo il tocco passo al prossimo ancora da segnare.
  const poi = q.findIndex(x => !x.leggi());
  const appena = q[attivo];
  if (avanti && poi >= 0) attivo = poi;
  mostraPunti(); segnaBozza();
  if (avanti && poi >= 0) $('m-punto-testo').textContent = `${appena.nome}: ${S.dentroArea(d) ? 'da dentro l’area' : 'da fuori area'}. Ora tocca per ${q[poi].nome.toLowerCase()}.`;
}
$('m-terreno').addEventListener('click', e => mettiPunto(puntoToccato($('m-terreno'), e), true));
$('m-terreno').addEventListener('keydown', e => {
  const v = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
  if (!v) return;
  e.preventDefault();
  const d = quali()[attivo]?.leggi() ?? { x: 0.5, y: 0.12 }, lim = x => Math.max(0, Math.min(1, x));
  mettiPunto({ x: lim(d.x + v[0]), y: lim(d.y + v[1]) }, false);
});
$('m-togli-punto').onclick = () => { quali()[attivo].scrivi(null); mostraPunti(); segnaBozza(); };
$('m-posizioni').append(...S.POSIZIONI.map(x => h('button', { type: 'button', textContent: x.nome, id: 'm-pos-' + x.id, onclick: () => {
  sch.posizioni = sch.posizioni.includes(x.id) ? sch.posizioni.filter(k => k !== x.id) : [...sch.posizioni, x.id];
  mostraScheda(); segnaBozza();
} })));
function mostraTiri() {
  const a = $('m-tiriDentro').value, b = $('m-tiriFuori').value;
  $('m-totale-tiri').textContent = a !== '' && b !== '' ? `Tiri totali: ${Number(a) + Number(b)}.`
    : sch.tiri !== null ? `Totale già salvato: ${quanti(sch.tiri, 'tiro', 'tiri')}. Scrivi tutti e due i numeri per aggiornarlo.` : 'Il totale dei tiri lo calcola l’app.';
}
const campi = ['data', 'avversario', 'fatti', 'subiti', 'minuti', 'tiriDentro', 'tiriFuori', 'specchio', 'km', 'ora', 'luogo', 'note'];
// p: partita da modificare. b: bozza da riprendere. impegno: partita del calendario di cui inserire i dati.
function apri(p, b, impegno) {
  $('d-titolo').textContent = p ? 'Modifica partita' : impegno ? 'Com’è andata?' : 'Nuova partita';
  $('m-errore').textContent = '';
  $('m-data').max = S.oggi();
  // Una partita nuova parte dal tipo di calcio dell'ultima inserita.
  const ultima = stato.partite.filter(x => !x.esempio).sort((x, y) => y.creata - x.creata)[0];
  sch = b?.sch ?? { id: p?.id ?? null, impegno: impegno?.id ?? null, campo: p ? p.campo : impegno?.campo ?? ultima?.campo ?? null, assistDa: [...(p?.assistDa ?? [])], posizioni: [...(p?.posizioni ?? [])], tiri: p?.tiri ?? null, voto: p?.voto ?? null, reti: (p?.reti ?? []).map(r => ({ ...r })), conti: Object.fromEntries(CONT.map(t => [t.id, p?.[t.id] ?? 0])) };
  for (const c of campi) $('m-' + c).value = b?.campi?.[c] ?? (p ?? impegno)?.[c] ?? (c === 'data' ? S.oggi() : '');
  attivo = null;
  $('m-punti').open = false;
  $('m-dove').open = !!(p && (p.posizioni.length || p.luogo || p.note));
  mostraScheda(); mostraTiri();
  $('d-partita').showModal();
  $('d-partita').scrollTop = 0;
}
const segnaBozza = () => bozza.scrivi({ versione: 4, sch, campi: Object.fromEntries(campi.map(c => [c, $('m-' + c).value])) });
$('f-partita').addEventListener('input', () => { mostraTiri(); segnaBozza(); });
$('m-annulla').onclick = () => $('d-partita').close();
$('d-partita').addEventListener('close', () => bozza.scrivi(null));
$('nuova').onclick = $('nuova2').onclick = () => apri();

$('f-partita').addEventListener('submit', e => {
  e.preventDefault();
  const err = t => { $('m-errore').textContent = t; $('m-errore').scrollIntoView({ block: 'nearest' }); };
  const n = id => { const i = $(id); return i.validity.badInput ? NaN : i.value === '' ? null : Number(i.value); };
  const vecchia = stato.partite.find(x => x.id === sch.id);
  const td = n('m-tiriDentro'), tf = n('m-tiriFuori');
  if ((td === null) !== (tf === null)) return err('Scrivi sia i tiri da dentro sia quelli da fuori area, anche 0, oppure lasciali vuoti.');
  const p = {
    id: sch.id ?? S.nuovoId(), data: $('m-data').value, avversario: $('m-avversario').value.trim(), campo: sch.campo, reti: sch.reti,
    fatti: n('m-fatti'), subiti: n('m-subiti'), minuti: n('m-minuti'), tiriDentro: td, tiriFuori: tf, tiri: td === null ? sch.tiri : td + tf, km: n('m-km'), ora: $('m-ora').value || null, luogo: $('m-luogo').value, note: $('m-note').value,
    assistDa: sch.assistDa, posizioni: sch.posizioni, specchio: n('m-specchio'), voto: sch.voto,
    ...sch.conti, creata: vecchia?.creata ?? Date.now(),
  };
  for (const [k, nome] of [['fatti', 'Il risultato'], ['subiti', 'Il risultato'], ['minuti', 'I minuti'], ['tiriDentro', 'I tiri da dentro l’area'], ['tiriFuori', 'I tiri da fuori area'], ['specchio', 'I tiri nello specchio']])
    if (p[k] !== null && !(Number.isInteger(p[k]) && p[k] >= 0 && (k === 'minuti' || p[k] <= 99))) return err(`${nome}: scrivi numeri interi${k === 'minuti' ? '.' : ' da 0 a 99.'}`);
  if (Number.isNaN(p.km)) return err('I chilometri percorsi vanno da 0,1 a 25.');
  const errore = S.controlla(p);
  if (errore) return err(errore);
  const prima = fotografa(), esempi = viaEsempi();
  stato.partite = [...stato.partite.filter(x => x.id !== p.id), S.pulisciPartita(p)];
  // La partita del calendario è diventata una partita giocata.
  stato.impegni = stato.impegni.filter(i => i.id !== sch.impegno);
  if (!registra()) { Object.assign(stato, prima); return err('Non sono riuscito a salvare: la memoria del browser è piena o bloccata.'); }
  $('d-partita').close();
  mostraNelFiltro(p);
  tutto();
  avvisa(esempi ? 'Partita salvata. Ho tolto quelle di esempio.' : 'Partita salvata.');
  navigator.storage?.persist?.().catch(() => {});
});
$('metti-esempi').onclick = () => { $('messaggio').hidden = true; viaEsempi(); stato.partite = S.esempi(); if (!stato.impegni.length && !stato.infortuni.length) Object.assign(stato, A.esempiAgenda()); Object.assign(filtro, { anno: S.anni(stato.partite)[0], mese: 'tutti', campo: 'tutti' }); registra(); tutto(); };
$('togli-esempi').onclick = () => { viaEsempi(); registra(); tutto(); };

/* ---------- Progressi ---------- */
$('zone').append(...S.TIPI.map(t => h('button', { type: 'button', id: 'z-' + t.id, onclick: () => scegli(t.id) }, h('b'), t.nome)));
function scegli(id) {
  zona = zona === id ? null : id;
  mostraZona();
}
function mostraZona() {
  const t = S.totali(scelte());
  // "Altro" e "Non indicato" non corrispondono a una parte dell'omino: compaiono solo se servono.
  const senza = ['altro', 'ignoto'];
  for (const k of senza) $('z-' + k).hidden = !t.tipi[k];
  if (senza.includes(zona) && !t.tipi[zona]) zona = null;
  $('zone').style.setProperty('--n', 4 + senza.filter(k => t.tipi[k]).length);
  for (const x of S.TIPI) {
    $('z-' + x.id).querySelector('b').textContent = t.tipi[x.id];
    $('z-' + x.id).setAttribute('aria-pressed', x.id === zona);
  }
  const x = S.TIPI.find(y => y.id === zona), n = zona && t.tipi[zona];
  $('frase').textContent = !x ? 'Tocca l’omino' : n ? (zona === 'ignoto' ? `${n} gol da precisare` : `Hai segnato ${n} gol ${x.frase}`) : `Ancora nessun gol ${x.frase}`;
  $('fumetto').textContent = n ?? '';
  $('fumetto').hidden = !x || !omino || senza.includes(zona);
  omino?.evidenzia(zona);
}
function mostraProgressi() {
  mostraZona();
  const ps = scelte(), a = S.andamento(ps), t = S.totali(ps);
  const ignoti = t.gol - S.COME.reduce((s, c) => s + t.come[c.id], 0);
  $('come').replaceChildren(...(!t.gol ? [h('p', { textContent: 'Ancora nessun gol in questo periodo.' })]
    : [...S.COME.map(c => [c.nome, t.come[c.id]]), ...(ignoti ? [['Non indicato', ignoti]] : [])].map(([nome, n]) =>
      h('div', { className: 'barra' }, h('span', { textContent: nome }), h('i', {}, h('u', { style: `width:${(n / t.gol) * 100}%` })), h('b', { textContent: n })))));
  $('titolo-andamento').textContent = 'I tuoi gol nel tempo';
  $('testo-andamento').textContent = a.stato === 'pochi'
    ? `Per confrontare le tue ultime partite servono almeno 6 partite nel periodo scelto: ${a.mancano === 1 ? 'ne manca 1' : 'ne mancano ' + a.mancano}.`
    : `Nelle ultime ${a.n} partite hai fatto ${num(a.ora, 2)} gol a partita, nelle ${a.n} prima ${num(a.prima, 2)}.`;
  mostraGrafico();
  $('tabella').replaceChildren(...S.perMese(ps).reverse().map(m =>
    h('tr', {}, ...[`${m.nome} ${m.anno}`, m.partite, m.gol, m.media === null ? '–' : num(m.media, 2)].map(v => h('td', { textContent: v })))));
}
function mostraGrafico() {
  const ps = scelte();
  for (const b of $('tipi-grafico').children) b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
  $('titolo-grafico').textContent = !ps.length ? 'Nessuna partita in questo periodo' : { linee: 'Gol a partita, mese per mese', barre: 'Gol segnati, mese per mese', torta: 'Con cosa hai segnato' }[tipo];
  const t = S.totali(ps);
  $('legenda').replaceChildren(...(tipo === 'linee' || !ps.length ? [] : S.TIPI.filter(x => t.tipi[x.id]).map(x =>
    h('li', {}, h('i', { style: `background:var(--c-${x.id})` }), `${x.nome} ${t.tipi[x.id]}`))));
  $('grafico').style.display = ps.length ? '' : 'none';
  if ($('grafico').clientWidth || !ps.length) disegna($('grafico'), $('lettura'), ps, tipo);
}
$('tipi-grafico').onclick = e => { if (e.target.dataset.tipo) { tipo = e.target.dataset.tipo; mostraGrafico(); } };
// I grafici si ridisegnano quando compaiono o cambiano larghezza.
const larghezze = new Map([[$('grafico'), mostraGrafico], [$('g-mesi'), mostraMesi]].map(([e, f]) => [e, { f, w: 0 }]));
const osservaGrafici = new ResizeObserver(xs => {
  for (const x of xs) { const l = larghezze.get(x.target), w = Math.round(x.contentRect.width); if (w && w !== l.w) { l.w = w; l.f(); } }
});
for (const e of larghezze.keys()) osservaGrafici.observe(e);

/* Aspetto dell'omino */
const NOMI = { pelle: 'Pelle', occhi: 'Occhi', capelli: 'Capelli', coloreCapelli: 'Colore', barba: 'Barba', corpo: 'Corporatura', maglia: 'Maglia', colore1: 'Primo colore', colore2: 'Secondo colore',
  maniche: 'Maniche', calzoncini: 'Calzoncini', calzettoni: 'Calzettoni', scarpini: 'Scarpini' };
const ACCESSORI = { capitano: 'Fascia da capitano', fascia: 'Fascia per capelli', occhiali: 'Occhiali', guanti: 'Guanti' };
const GRUPPI = { Viso: ['pelle', 'occhi', 'barba', 'corpo'], Capelli: ['capelli', 'coloreCapelli'], Maglia: ['maglia', 'colore1', 'colore2', 'maniche'], Divisa: ['calzoncini', 'calzettoni', 'scarpini'], Extra: [] };
const TINTE = { '#0b5fd0': 'azzurro', '#d3202f': 'rosso', '#15151c': 'nero', '#ffffff': 'bianco', '#ffd21f': 'giallo', '#148a45': 'verde', '#6b2a8c': 'viola', '#7fc4f2': 'celeste',
  '#f6d3bd': 'molto chiara', '#e8b48f': 'chiara', '#cf9468': 'media', '#a86d45': 'olivastra', '#7a4a2d': 'scura', '#4c2d1e': 'molto scura',
  '#1d1613': 'neri', '#4a2d1c': 'castano scuro', '#8a5a2e': 'castano chiaro', '#d8ab5c': 'biondi', '#a8431f': 'rossi', '#b9b9b9': 'grigi',
  '#2f7fc1': 'azzurri', '#3f8a4f': 'verdi', '#7a8794': 'grigi', '#a5702a': 'nocciola', '#b8f22e': 'giallo fluo', '#ff5fa2': 'rosa', '#ff7a1a': 'arancione' };
let gruppo = 'Viso';
function mostraAspetto() {
  const a = stato.profilo.aspetto;
  const cambia = (k, v) => { a[k] = v; registra(); rifai(); };
  const scelta = k => h('fieldset', {}, h('legend', { textContent: NOMI[k] }), h('div', { className: 'opz' }, ...S.ASPETTO[k].map(v => {
    const tinta = v[0] === '#';
    const b = h('button', { type: 'button', id: `a-${k}-${v.replace('#', '')}`, className: tinta ? 'tinta' : '',
      textContent: tinta ? '' : v === 'auto' ? 'Come la maglia' : v[0].toUpperCase() + v.slice(1),
      onclick: () => {
        cambia(k, v);
        for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
      } });
    if (tinta) { b.style.setProperty('--t', v); b.ariaLabel = b.title = (k === 'occhi' && v === '#4a2d1c') ? 'marroni' : TINTE[v]; }
    b.setAttribute('aria-pressed', a[k] === v);
    return b;
  })));
  const extra = () => h('fieldset', {}, h('legend', { textContent: 'Accessori' }), h('div', { className: 'opz' }, ...Object.entries(ACCESSORI).map(([k, nome]) => {
    const b = h('button', { type: 'button', id: 'a-' + k, textContent: nome, onclick: () => { cambia(k, a[k] === 'si' ? 'no' : 'si'); b.setAttribute('aria-pressed', a[k] === 'si'); } });
    b.setAttribute('aria-pressed', a[k] === 'si');
    return b;
  })));
  $('aspetto').replaceChildren(
    h('div', { className: 'gruppi', role: 'group', ariaLabel: 'Cosa vuoi cambiare' }, ...Object.keys(GRUPPI).map(g => {
      const b = h('button', { type: 'button', id: 'g-' + g, textContent: g, onclick: () => { gruppo = g; mostraAspetto(); $('g-' + g).focus(); } });
      b.setAttribute('aria-pressed', g === gruppo);
      return b;
    })),
    ...(gruppo === 'Extra' ? [extra()] : GRUPPI[gruppo].map(scelta)),
    h('button', { type: 'button', id: 'a-caso', textContent: 'Crea a caso', onclick: () => {
      const prima = { ...a }, uno = v => v[Math.floor(Math.random() * v.length)];
      for (const [k, v] of Object.entries(S.ASPETTO)) a[k] = k in ACCESSORI ? (Math.random() < 0.25 ? 'si' : 'no') : uno(v);
      if (a.colore1 === a.colore2) a.colore2 = a.colore1 === '#ffffff' ? '#15151c' : '#ffffff';
      registra(); rifai(); mostraAspetto();
      avvisa('Omino creato a caso.', () => { Object.assign(a, prima); registra(); rifai(); mostraAspetto(); });
    } }));
}
$('personalizza').onclick = () => {
  const apre = $('aspetto').hidden;
  $('aspetto').hidden = !apre;
  // Mentre lo personalizzi, i pannelli stanno subito sotto l'omino, così lo vedi cambiare.
  $('frase').hidden = $('zone').hidden = apre;
  $('personalizza').setAttribute('aria-expanded', apre);
  $('personalizza').textContent = apre ? 'Fatto' : 'Personalizza l’omino';
  if (apre) { zona = null; mostraZona(); omino?.fronte(); }
};
const rifai = () => omino?.costruisci(stato.profilo.aspetto, stato.profilo.numero, stato.profilo.cognome || stato.profilo.nome);
let caricato = false;
// Il 3D pesa più del resto: si carica solo quando apri i progressi.
async function caricaOmino() {
  if (caricato) return;
  caricato = true;
  try {
    const { creaOmino } = await import('./omino.js');
    await document.fonts.load('800 40px "Barlow Condensed"').catch(() => {});
    omino = creaOmino($('omino'), {
      onTocco: id => scegli(id),
      onDisegno: ({ x, y }) => {
        const f = $('fumetto'), w = f.parentElement.clientWidth;
        const px = Math.max(4, Math.min(w - f.offsetWidth - 4, x - f.offsetWidth / 2));
        f.style.transform = `translate(${px}px,${Math.max(0, y - f.offsetHeight / 2)}px)`;
      },
    });
    rifai();
    mostraZona();
  } catch (e) {
    console.error(e);
    omino = null;
    $('omino').hidden = true;
    $('senza3d').hidden = false;
  }
}

/* ---------- Profilo ---------- */
$('p-ruolo').append(...S.RUOLI.map(r => new Option(r, r)));
$('p-piede').append(new Option('Non indicato', ''), ...S.PIEDI.map(r => new Option(r, r)));
const NOMI_CARTE = ['giallo', 'celeste', 'arancione', 'verde', 'lilla', 'grigio'];
$('carte').append(...S.CARTE.map((c, i) => {
  const b = h('button', { type: 'button', id: 'carta-' + i, className: 'tinta', ariaLabel: NOMI_CARTE[i], title: NOMI_CARTE[i], onclick: () => { stato.profilo.carta = c; registra(); mostraCarta(); } });
  b.style.setProperty('--t', c);
  return b;
}));
const segnato = v => (v > 0 ? '+' : '−') + num(Math.abs(v));
$('regole-voto').append(...[['Si parte da', num(S.REGOLE_VOTO.base)], ...[['azione', 'Ogni gol su azione'], ['punizione', 'Ogni gol su punizione'], ['rovesciata', 'Ogni gol in rovesciata'], ['rigore', 'Ogni gol su rigore'], ['assist', 'Ogni assist'],
  ['rigoriSbagliati', 'Ogni rigore sbagliato'], ['gialli', 'Ogni cartellino giallo'], ['rossi', 'Cartellino rosso']].map(([k, nome]) => [nome, segnato(S.REGOLE_VOTO[k])])].map(([k, v]) => h('div', {}, h('dt', { textContent: k }), h('dd', { textContent: v }))));
function mostraCarta() {
  const p = stato.profilo, t = S.totali(stato.partite);
  $('c-nome').textContent = [p.nome, p.cognome].filter(Boolean).join(' ') || 'Il tuo nome';
  $('c-ruolo').textContent = p.ruolo + (p.squadra ? ' · ' + p.squadra : '');
  $('c-numero').textContent = p.numero;
  $('c-partite').textContent = t.partite;
  $('c-gol').textContent = t.gol;
  $('c-assist').textContent = t.assist;
  $('c-voto').hidden = t.votoMedio === null;
  $('c-voto').firstChild.textContent = t.votoMedio === null ? '' : num(t.votoMedio);
  $('spiega-voto').textContent = t.votoMedio === null ? 'La valutazione generale la decide l’app: compare dopo la prima partita.'
    : `Valutazione generale: ${num(t.votoMedio)} su 10. È la media dei voti di ${quanti(t.partite, 'partita', 'partite')}${t.votiScritti ? `, di cui ${t.votiScritti} con il voto scritto a mano` : ', decisi dall’app'}.`;
  $('c-dati').replaceChildren(...[
    ['Nascita', p.nascita && `${S.dataItaliana(p.nascita)} (${S.eta(p.nascita)} anni)`], ['Altezza', p.altezza && `${p.altezza} cm`], ['Piede', p.piede], ['Campionato', p.campionato],
  ].filter(x => x[1]).map(([k, v]) => h('div', {}, h('dt', { textContent: k }), h('dd', { textContent: v }))));
  $('riquadro').style.setProperty('--carta', p.carta);
  [...$('carte').children].forEach((b, i) => b.setAttribute('aria-pressed', S.CARTE[i] === p.carta));
  const f = $('foto');
  f.hidden = $('togli-foto').hidden = $('zoom-riga').hidden = !p.foto;
  $('sagoma').toggleAttribute('hidden', !!p.foto);
  $('aiuto-foto').textContent = (p.foto ? 'Trascina la foto sulla figurina per spostarla. ' : '') + 'La foto resta su questo telefono e non viene inviata a nessuno.';
  if (p.foto && f.src !== p.foto) f.src = p.foto;
  if (!p.foto) f.removeAttribute('src');
  f.alt = p.foto ? 'La tua foto' : '';
  f.style.objectPosition = f.style.transformOrigin = `${p.fotoX}% ${p.fotoY}%`;
  f.style.transform = `scale(${p.fotoZoom})`;
  $('zoom').value = p.fotoZoom;
}
const TESTI = ['nome', 'cognome', 'squadra', 'campionato'];
function riempiProfilo() {
  const p = stato.profilo;
  for (const k of [...TESTI, 'ruolo', 'numero', 'piede', 'nascita', 'altezza']) $('p-' + k).value = p[k] ?? '';
  $('p-nascita').max = S.oggi();
}
$('profilo').addEventListener('submit', e => e.preventDefault());
$('profilo').addEventListener('input', () => {
  const p = stato.profilo;
  // La pulizia tiene solo i valori accettabili; un numero di maglia sbagliato non cancella quello di prima.
  const n = Number($('p-numero').value), numero = Number.isInteger(n) && n >= 1 && n <= 99 ? n : p.numero;
  Object.assign(p, S.pulisciProfilo({ ...p, ...Object.fromEntries(TESTI.map(k => [k, $('p-' + k).value])), ruolo: $('p-ruolo').value, piede: $('p-piede').value,
    nascita: $('p-nascita').value, altezza: Number($('p-altezza').value), numero }));
  registra(); mostraCarta();
});
// Uscendo dal campo si rivede il numero davvero salvato.
$('profilo').addEventListener('change', () => { riempiProfilo(); rifai(); });

$('file-foto').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Rimpicciolita, per non riempire la memoria del browser.
    const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) });
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    const prima = { ...stato.profilo };
    Object.assign(stato.profilo, { foto: c.toDataURL('image/jpeg', 0.85), fotoX: 50, fotoY: 30, fotoZoom: 1 });
    if (!registra()) Object.assign(stato.profilo, prima);
    mostraCarta();
  } catch { avvisa('Non riesco a leggere questa immagine. Prova con una foto JPG o PNG.'); }
  finally { URL.revokeObjectURL(url); }
};
$('togli-foto').onclick = () => {
  const { foto, fotoX, fotoY, fotoZoom } = stato.profilo;
  stato.profilo.foto = null;
  registra(); mostraCarta();
  avvisa('Foto tolta.', () => { Object.assign(stato.profilo, { foto, fotoX, fotoY, fotoZoom }); registra(); mostraCarta(); });
};
$('zoom').oninput = e => { stato.profilo.fotoZoom = Number(e.target.value); mostraCarta(); };
$('zoom').onchange = registra;
let presa = null;
$('foto').addEventListener('pointerdown', e => { presa = { x: e.clientX, y: e.clientY }; $('foto').setPointerCapture(e.pointerId); });
$('foto').addEventListener('pointermove', e => {
  if (!presa) return;
  const p = stato.profilo, f = $('foto'), W = f.clientWidth, H = f.clientHeight;
  // Quanto sporge la foto dal riquadro, contando l'ingrandimento.
  const s = Math.max(W / f.naturalWidth, H / f.naturalHeight) * p.fotoZoom;
  const sx = f.naturalWidth * s - W, sy = f.naturalHeight * s - H, lim = v => Math.max(0, Math.min(100, v));
  if (sx > 1) p.fotoX = lim(p.fotoX - ((e.clientX - presa.x) / sx) * 100);
  if (sy > 1) p.fotoY = lim(p.fotoY - ((e.clientY - presa.y) / sy) * 100);
  presa = { x: e.clientX, y: e.clientY };
  mostraCarta();
});
for (const t of ['pointerup', 'pointercancel']) $('foto').addEventListener(t, () => { if (presa) { presa = null; registra(); } });

/* ---------- Backup ---------- */
// Nell'anteprima su claude.ai i file si salvano con la sua funzione apposita; altrove con un normale download.
const scarica = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
// Restituisce true se il file è stato consegnato; altrimenti avvisa.
async function salvaFile(filename, dati, tipo) {
  const data = new Blob([dati], { type: tipo });
  try {
    if (scarica) {
      const d = await scarica;
      if (!d) { avvisa('Questa anteprima non può salvare file.'); return false; }
      await d.save({ filename, data });
    } else {
      const url = URL.createObjectURL(data);
      h('a', { href: url, download: filename }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    return true;
  } catch (e) { console.warn(e); avvisa('Il file non è stato salvato.'); return false; }
}

/* Partite passate da Excel */
$('modello').onclick = async () => {
  try {
    const { creaModello } = await import('./excel.js');
    if (await salvaFile('bomber-modello-partite.xlsx', creaModello(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) avvisa('Modello pronto. Lo trovi tra i download.');
  } catch (e) { console.error(e); avvisa('Non sono riuscito a preparare il modello. Controlla la connessione e riprova.'); }
};
$('file-excel').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 1e7) return avvisa('Il file è troppo grande: il massimo è 10 MB.');
  let esito;
  try {
    const [{ leggiExcel, ErroreExcel }, { partiteDaRighe }] = await Promise.all([import('./excel.js'), import('./importa.js')]);
    try {
      const { fogli, da1904 } = leggiExcel(await file.arrayBuffer());
      // Il foglio degli esempi del modello non va importato.
      for (const f of fogli.filter(f => f.nome !== 'Esempi')) {
        const r = partiteDaRighe(f.righe, { esistenti: stato.partite.filter(p => !p.esempio), da1904 });
        if (r && (!esito || r.partite.length + r.problemi.length + r.doppie > esito.partite.length + esito.problemi.length + esito.doppie)) esito = r;
      }
    } catch (x) { if (x instanceof ErroreExcel) return avvisa(x.message); throw x; }
  } catch (x) { console.error(x); return avvisa('Non sono riuscito a leggere il file. Controlla la connessione e riprova.'); }
  if (!esito) return avvisa('Non trovo le colonne Data, Calcio a e Gol. Usa il modello dell’app senza cambiare i titoli.');
  const { partite, problemi, doppie } = esito;
  if (!partite.length && !problemi.length && !doppie) return avvisa('Il foglio "Partite" è vuoto.');

  const t = S.totali(partite), date = partite.map(p => p.data).sort();
  $('i-riepilogo').textContent = !partite.length ? 'Nessuna partita nuova da importare.'
    : `${quanti(partite.length, 'partita nuova', 'partite nuove')}, ${partite.length === 1 ? 'del ' + S.dataItaliana(date[0]) : `dal ${S.dataItaliana(date[0])} al ${S.dataItaliana(date.at(-1))}`}: ${t.gol} gol e ${t.assist} assist.`;
  $('i-doppie').hidden = !doppie;
  $('i-doppie').textContent = doppie === 1 ? '1 partita c’è già nell’app: la salto.' : `${doppie} partite ci sono già nell’app: le salto.`;
  $('i-problemi').hidden = !problemi.length;
  $('i-titolo-problemi').textContent = `${quanti(problemi.length, 'riga da correggere', 'righe da correggere')}. Non ${problemi.length === 1 ? 'verrà importata' : 'verranno importate'}:`;
  $('i-righe').replaceChildren(...problemi.slice(0, 50).map(p => h('li', {}, h('b', { textContent: `Riga ${p.riga}: ` }), p.testo)), ...(problemi.length > 50 ? [h('li', { textContent: `e altre ${problemi.length - 50}.` })] : []));
  $('i-si').hidden = !partite.length;
  $('i-si').textContent = `Importa ${quanti(partite.length, 'partita', 'partite')}`;
  $('i-no').textContent = partite.length ? 'Annulla' : 'Chiudi';
  $('i-si').onclick = () => {
    $('d-importa').close();
    const prima = fotografa(), filtroPrima = { ...filtro };
    viaEsempi();
    stato.partite = [...stato.partite, ...partite];
    if (!registra()) { Object.assign(stato, prima); return; }
    Object.assign(filtro, { anno: 'tutti', mese: 'tutti', campo: 'tutti' });
    tutto();
    location.hash = 'home';
    avvisa(`${quanti(partite.length, 'partita importata', 'partite importate')}.`, () => { Object.assign(stato, prima); Object.assign(filtro, filtroPrima); registra(); tutto(); });
  };
  $('d-importa').showModal();
};
$('i-no').onclick = () => $('d-importa').close();
$('vai-excel').onclick = () => (location.hash = 'backup');

$('esporta').onclick = async () => {
  const [partite, impegni, infortuni] = ['partite', 'impegni', 'infortuni'].map(k => stato[k].filter(x => !x.esempio));
  const data = JSON.stringify({ app: 'bomber', versione: 3, creato: new Date().toISOString(), partite, impegni, infortuni, profilo: stato.profilo });
  if (!(await salvaFile(`bomber-backup-${S.oggi()}.json`, data, 'application/json'))) return;
  stato.backup = S.oggi();
  stato.salvate = partite.map(p => p.id);
  registra(); tutto();
  avvisa(`Backup pronto: ${quanti(partite.length, 'partita', 'partite')}. Controlla che il file sia tra i download.`);
};
$('file-backup').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let b;
  try {
    b = S.leggiBackup(await file.text());
    const agenda = A.pulisciAgenda(b);
    if (['impegni', 'infortuni'].some(k => (b[k]?.length ?? 0) !== agenda[k].length)) throw new Error('Il backup contiene dati rovinati: non ho cambiato nulla.');
    Object.assign(b, agenda);
  } catch (x) { return avvisa(x.message); }
  const mie = stato.partite.filter(p => !p.esempio).length;
  if (!(await conferma(`Il backup contiene ${quanti(b.partite.length, 'partita', 'partite')}. Prenderà il posto di quello che c’è ora su questo telefono (${quanti(mie, 'partita', 'partite')}), profilo, calendario e infortuni compresi.`, 'Importa'))) return;
  const prima = { ...fotografa(), profilo: stato.profilo, salvate: stato.salvate };
  Object.assign(stato, b, { salvate: b.partite.map(p => p.id) });
  if (!registra()) Object.assign(stato, prima);
  else avvisa('Backup importato.', () => { Object.assign(stato, prima); registra(); ricarica(); });
  ricarica();
};
$('cancella-tutto').onclick = async () => {
  if (!(await conferma('Cancello partite, calendario, infortuni, profilo e foto? Senza un backup non si recuperano.', 'Cancella tutto'))) return;
  Object.assign(stato, { partite: [], impegni: [], infortuni: [], profilo: S.pulisciProfilo(), backup: null, salvate: [] });
  registra(); ricarica();
  avvisa('Ho cancellato tutto.');
};
function mostraBackup() {
  $('ultimo-backup').textContent = stato.backup ? `Ultimo backup da questo telefono: ${S.dataItaliana(stato.backup)}.` : stato.salvate.length ? 'Hai ripreso i dati da un backup.' : 'Non hai ancora fatto un backup.';
  const n = S.daSalvare(stato);
  if (n) $('ultimo-backup').textContent += ` ${n === 1 ? '1 partita non è' : n + ' partite non sono'} in nessun backup.`;
}

/* ---------- Avvio ---------- */
const agenda = avviaAgenda({ $, h, stato, registra, avvisa, salvaFile, viaEsempi, fotografa, apri, golAssist, descriviReti, scelte, filtro, tutto: () => tutto() });
const analisi = avviaAnalisi({ $, h, stato, registra, filtro });
function tutto() { mostraFiltri(); mostraHome(); mostraPartite(); mostraProgressi(); mostraCarta(); mostraBackup(); agenda.mostra(); analisi.mostra(); }
function ricarica() { riempiProfilo(); mostraAspetto(); rifai(); tutto(); }
const VISTE = ['home', 'partite', 'calendario', 'progressi', 'forma', 'previsioni', 'confronti', 'profilo', 'campo', 'infermeria', 'backup'];
// Partite e Profilo hanno più pagine, scelte dalla barra sotto il titolo.
const PAGINE = [[['partite', 'Giocate'], ['calendario', 'Calendario']], [['progressi', 'Omino'], ['forma', 'Forma'], ['previsioni', 'Previsioni'], ['confronti', 'Confronti']], [['profilo', 'Carta'], ['campo', 'Mappa del campo'], ['infermeria', 'Infermeria']]];
function vista() {
  const v = VISTE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const x of VISTE) $('v-' + x).hidden = x !== v;
  const g = PAGINE.find(g => g.some(([k]) => k === v));
  $('sotto').hidden = !g;
  $('sotto').replaceChildren(...(g ?? []).map(([k, nome]) => h('a', { href: '#' + k, textContent: nome })));
  for (const a of document.querySelectorAll('nav a')) a.getAttribute('href') === '#' + v || (a.closest('header') && g && a.getAttribute('href') === '#' + g[0][0]) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  $('filtri').hidden = ['profilo', 'backup', 'calendario', 'infermeria'].includes(v);
  // Nelle analisi si sceglie solo il tipo di calcio.
  for (const k of ['anno', 'mese']) $('f-' + k).parentElement.hidden = ['forma', 'previsioni', 'confronti'].includes(v);
  scrollTo(0, 0);
  if (v === 'progressi') caricaOmino();
}
addEventListener('hashchange', vista);
ricarica();
vista();
if (problema) avvisa(problema);
const b = bozza.leggi();
if (b?.versione === 4) apri(stato.partite.find(p => p.id === b.sch.id), b);

// Finestra aperta, campo attivo o pagine con dati da salvare: l'aggiornamento aspetta.
tieniAggiornata(() => !!document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || ['#profilo', '#backup'].includes(location.hash), avvisa);
