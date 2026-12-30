import * as S from './stats.js';
import { carica, salva, bozza } from './store.js';
import { disegna, num, quanti } from './grafici.js';

const $ = id => document.getElementById(id);
function h(tag, props = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...figli);
  return e;
}
const { stato, problema } = carica();
let zona = null, tipo = 'linee', periodo = 'tutto', omino = null;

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

/* ---------- Partite ---------- */
function mostraPartite() {
  const t = S.totali(stato.partite);
  $('n-gol').textContent = t.gol;
  $('n-partite').textContent = t.partite;
  $('n-assist').textContent = t.assist;
  $('n-media').textContent = num(t.media, 2);
  $('vuoto').hidden = t.partite > 0;
  $('avviso-esempi').hidden = !stato.partite.some(p => p.esempio);
  $('lista').replaceChildren(...S.ordina(stato.partite).map(p => {
    const g = S.golPartita(p);
    const come = S.TIPI.filter(x => p.gol[x.id]).map(x => `${p.gol[x.id]} ${x.frase}`);
    if (p.assist) come.push(quanti(p.assist, 'assist', 'assist'));
    const nome = p.avversario || 'Partita';
    return h('li', {},
      h('div', {},
        h('h3', { textContent: nome + (p.fatti !== null ? ` ${p.fatti}-${p.subiti}` : '') }),
        h('p', { className: 'det', textContent: S.dataItaliana(p.data) + (come.length ? ' · ' + come.join(', ') : '') })),
      h('div', { className: 'quanti' + (g ? '' : ' zero') }, String(g), h('small', { textContent: 'gol' })),
      h('div', { className: 'azioni' },
        h('button', { type: 'button', textContent: 'Modifica', ariaLabel: `Modifica ${nome}`, onclick: () => apri(p) }),
        h('button', { type: 'button', textContent: 'Elimina', ariaLabel: `Elimina ${nome}`, onclick: () => elimina(p) })));
  }));
}
function elimina(p) {
  stato.partite = stato.partite.filter(x => x !== p);
  registra(); tutto();
  avvisa('Partita eliminata.', () => { stato.partite.push(p); registra(); tutto(); });
}

const CONT = [...S.TIPI, { id: 'assist', nome: 'Assist' }];
let aperta = null, conti = {};
$('contatori').append(...CONT.map(t => {
  const cambia = d => { conti[t.id] = Math.max(0, Math.min(99, conti[t.id] + d)); mostraConti(); segnaBozza(); };
  return h('div', { className: 'cont' }, h('span', { textContent: t.nome }),
    h('button', { type: 'button', id: 'meno-' + t.id, textContent: '−', ariaLabel: `Togli: ${t.nome}`, onclick: () => cambia(-1) }),
    h('output', { id: 'q-' + t.id }),
    h('button', { type: 'button', id: 'piu-' + t.id, textContent: '+', ariaLabel: `Aggiungi: ${t.nome}`, onclick: () => cambia(1) }));
}));
function mostraConti() {
  for (const t of CONT) { $('q-' + t.id).textContent = conti[t.id]; $('meno-' + t.id).disabled = !conti[t.id]; }
}
const campi = ['data', 'avversario', 'fatti', 'subiti'];
function apri(p, b) {
  aperta = p?.id ?? null;
  $('d-titolo').textContent = p ? 'Modifica partita' : 'Nuova partita';
  $('m-errore').textContent = '';
  $('m-data').max = S.oggi();
  const v = b?.campi ?? { data: p?.data ?? S.oggi(), avversario: p?.avversario ?? '', fatti: p?.fatti ?? '', subiti: p?.subiti ?? '' };
  for (const c of campi) $('m-' + c).value = v[c] ?? '';
  conti = Object.fromEntries(CONT.map(t => [t.id, Number(b?.conti?.[t.id] ?? (t.id === 'assist' ? p?.assist : p?.gol[t.id])) || 0]));
  mostraConti();
  $('d-partita').showModal();
}
const segnaBozza = () => bozza.scrivi({ id: aperta, conti, campi: Object.fromEntries(campi.map(c => [c, $('m-' + c).value])) });
$('f-partita').addEventListener('input', segnaBozza);
$('m-annulla').onclick = () => $('d-partita').close();
$('d-partita').addEventListener('close', () => bozza.scrivi(null));
$('nuova').onclick = () => apri();

$('f-partita').addEventListener('submit', e => {
  e.preventDefault();
  const err = t => { $('m-errore').textContent = t; $('m-errore').scrollIntoView({ block: 'nearest' }); };
  const n = id => { const i = $(id); return i.validity.badInput ? NaN : i.value === '' ? null : Number(i.value); };
  const vecchia = stato.partite.find(x => x.id === aperta);
  const p = {
    id: aperta ?? S.nuovoId(), data: $('m-data').value, avversario: $('m-avversario').value.trim(),
    gol: Object.fromEntries(S.TIPI.map(t => [t.id, conti[t.id]])), assist: conti.assist,
    fatti: n('m-fatti'), subiti: n('m-subiti'), creata: vecchia?.creata ?? Date.now(),
  };
  for (const v of [p.fatti, p.subiti]) if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 99)) return err('Il risultato va scritto con numeri interi da 0 a 99.');
  const errore = S.controlla(p);
  if (errore) return err(errore);
  // Le partite vere non si mescolano mai con quelle inventate.
  const esempi = stato.partite.some(x => x.esempio);
  const prima = stato.partite;
  stato.partite = [...stato.partite.filter(x => !x.esempio && x.id !== p.id), p];
  if (!registra()) { stato.partite = prima; return err('Non sono riuscito a salvare: la memoria del browser è piena o bloccata.'); }
  $('d-partita').close();
  tutto();
  avvisa(esempi ? 'Partita salvata. Ho tolto quelle di esempio.' : 'Partita salvata.');
  navigator.storage?.persist?.().catch(() => {});
});
$('metti-esempi').onclick = () => { $('messaggio').hidden = true; stato.partite = S.esempi(); registra(); tutto(); };
$('togli-esempi').onclick = () => { stato.partite = stato.partite.filter(p => !p.esempio); registra(); tutto(); };

/* ---------- Progressi ---------- */
const nelPeriodo = () => (periodo === 'tutto' ? stato.partite : stato.partite.filter(p => S.stagione(p.data) === periodo));
$('periodo').onchange = e => { periodo = e.target.value; mostraProgressi(); };
$('zone').append(...S.TIPI.map(t => h('button', { type: 'button', id: 'z-' + t.id, onclick: () => scegli(t.id) }, h('b'), t.nome)));
function scegli(id) {
  zona = zona === id ? null : id;
  mostraZona();
}
function mostraZona() {
  const t = S.totali(nelPeriodo());
  for (const x of S.TIPI) {
    $('z-' + x.id).querySelector('b').textContent = t.tipi[x.id];
    $('z-' + x.id).setAttribute('aria-pressed', x.id === zona);
  }
  const x = S.TIPI.find(y => y.id === zona), n = zona && t.tipi[zona];
  $('frase').textContent = !x ? 'Tocca l’omino' : n ? `Hai segnato ${n} gol ${x.frase}` : `Ancora nessun gol ${x.frase}`;
  $('fumetto').textContent = n ?? '';
  $('fumetto').hidden = !x || !omino;
  omino?.evidenzia(zona);
}
function mostraProgressi() {
  const st = S.stagioni(stato.partite);
  if (periodo !== 'tutto' && !st.includes(periodo)) periodo = 'tutto';
  $('periodo').replaceChildren(new Option('Sempre', 'tutto'), ...st.map(s => new Option('Stagione ' + s, s)));
  $('periodo').value = periodo;
  mostraZona();

  const ps = nelPeriodo(), a = S.andamento(ps);
  $('titolo-andamento').textContent = { pochi: 'Come stai andando', su: 'Stai migliorando', giu: 'Stai segnando meno', stabile: 'Sei stabile' }[a.stato];
  $('testo-andamento').textContent = a.stato === 'pochi'
    ? `Per dirti se migliori servono almeno 6 partite: ${a.mancano === 1 ? 'ne manca 1' : 'ne mancano ' + a.mancano}.`
    : `Nelle ultime ${a.n} partite hai fatto ${num(a.ora, 2)} gol a partita, nelle ${a.n} prima ${num(a.prima, 2)}.`;
  mostraGrafico();
  $('tabella').replaceChildren(...S.perMese(ps).reverse().map(m =>
    h('tr', {}, ...[`${m.nome} ${m.anno}`, m.partite, m.gol, m.media === null ? '–' : num(m.media, 2)].map(v => h('td', { textContent: v })))));
}
function mostraGrafico() {
  const ps = nelPeriodo();
  for (const b of $('tipi-grafico').children) b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
  $('titolo-grafico').textContent = !ps.length ? 'Il grafico comparirà con la prima partita' : { linee: 'Gol a partita, mese per mese', barre: 'Gol segnati, mese per mese', torta: 'Come hai segnato' }[tipo];
  const t = S.totali(ps);
  $('legenda').replaceChildren(...(tipo === 'linee' || !ps.length ? [] : S.TIPI.filter(x => t.tipi[x.id]).map(x =>
    h('li', {}, h('i', { style: `background:var(--c-${x.id})` }), `${x.nome} ${t.tipi[x.id]}`))));
  $('grafico').style.display = ps.length ? '' : 'none';
  if ($('grafico').clientWidth || !ps.length) disegna($('grafico'), $('lettura'), ps, tipo);
}
$('tipi-grafico').onclick = e => { if (e.target.dataset.tipo) { tipo = e.target.dataset.tipo; mostraGrafico(); } };
let largo = 0;
const osservaGrafico = new ResizeObserver(([x]) => { const w = Math.round(x.contentRect.width); if (w && w !== largo) { largo = w; mostraGrafico(); } });
osservaGrafico.observe($('grafico'));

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
const rifai = () => omino?.costruisci(stato.profilo.aspetto, stato.profilo.numero, stato.profilo.nome);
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

/* ---------- Figurina ---------- */
$('p-ruolo').append(...S.RUOLI.map(r => new Option(r, r)));
function mostraCarta() {
  const p = stato.profilo, t = S.totali(stato.partite);
  $('c-nome').textContent = p.nome || 'Il tuo nome';
  $('c-ruolo').textContent = p.ruolo + (p.squadra ? ' · ' + p.squadra : '');
  $('c-numero').textContent = p.numero;
  $('c-partite').textContent = t.partite;
  $('c-gol').textContent = t.gol;
  $('c-assist').textContent = t.assist;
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
function riempiProfilo() {
  const p = stato.profilo;
  $('p-nome').value = p.nome; $('p-squadra').value = p.squadra; $('p-ruolo').value = p.ruolo; $('p-numero').value = p.numero;
}
$('profilo').addEventListener('submit', e => e.preventDefault());
$('profilo').addEventListener('input', () => {
  const p = stato.profilo, n = Number($('p-numero').value);
  p.nome = $('p-nome').value.trim(); p.squadra = $('p-squadra').value.trim(); p.ruolo = $('p-ruolo').value;
  if (Number.isInteger(n) && n >= 1 && n <= 99) p.numero = n;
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
$('esporta').onclick = async () => {
  const partite = stato.partite.filter(p => !p.esempio);
  const data = JSON.stringify({ app: 'bomber', versione: 1, creato: new Date().toISOString(), partite, profilo: stato.profilo });
  const filename = `bomber-backup-${S.oggi()}.json`;
  try {
    if (scarica) {
      const d = await scarica;
      if (!d) return avvisa('Questa anteprima non può salvare file.');
      await d.save({ filename, data });
    } else {
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      h('a', { href: url, download: filename }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch { return avvisa('Il backup non è stato salvato.'); }
  stato.backup = S.oggi();
  registra(); mostraBackup();
  avvisa(`Backup pronto: ${quanti(partite.length, 'partita', 'partite')}. Controlla che il file sia tra i download.`);
};
$('file-backup').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let b;
  try { b = S.leggiBackup(await file.text()); } catch (x) { return avvisa(x.message); }
  const mie = stato.partite.filter(p => !p.esempio).length;
  if (!(await conferma(`Il backup contiene ${quanti(b.partite.length, 'partita', 'partite')}. Prenderà il posto di quello che c’è ora su questo telefono (${quanti(mie, 'partita', 'partite')}), profilo compreso.`, 'Importa'))) return;
  const prima = { partite: stato.partite, profilo: stato.profilo };
  Object.assign(stato, b);
  if (!registra()) Object.assign(stato, prima);
  else avvisa('Backup importato.', () => { Object.assign(stato, prima); registra(); ricarica(); });
  ricarica();
};
$('cancella-tutto').onclick = async () => {
  if (!(await conferma('Cancello tutte le partite, il profilo e la foto? Senza un backup non si recuperano.', 'Cancella tutto'))) return;
  Object.assign(stato, { partite: [], profilo: S.pulisciProfilo(), backup: null });
  registra(); ricarica();
  avvisa('Ho cancellato tutto.');
};
function mostraBackup() {
  $('ultimo-backup').textContent = stato.backup ? `Ultimo backup da questo telefono: ${S.dataItaliana(stato.backup)}.` : 'Non hai ancora fatto un backup.';
}

/* ---------- Avvio ---------- */
function tutto() { mostraPartite(); mostraProgressi(); mostraCarta(); mostraBackup(); }
function ricarica() { riempiProfilo(); mostraAspetto(); rifai(); tutto(); }
const VISTE = ['partite', 'progressi', 'figurina', 'backup'];
function vista() {
  const v = VISTE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'partite';
  for (const x of VISTE) $('v-' + x).hidden = x !== v;
  for (const a of document.querySelectorAll('nav a')) a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  scrollTo(0, 0);
  if (v === 'progressi') caricaOmino();
}
addEventListener('hashchange', vista);
ricarica();
vista();
if (problema) avvisa(problema);
const b = bozza.leggi();
if (b?.campi) apri(stato.partite.find(p => p.id === b.id), b);

if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
