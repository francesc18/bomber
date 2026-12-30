// Calcoli puri: nessun accesso alla pagina, così si possono testare da soli.
export const TIPI = [
  { id: 'destro', nome: 'Destro', frase: 'di destro' },
  { id: 'sinistro', nome: 'Sinistro', frase: 'di sinistro' },
  { id: 'testa', nome: 'Testa', frase: 'di testa' },
  { id: 'petto', nome: 'Petto', frase: 'di petto' },
  { id: 'altro', nome: 'Altro', frase: 'in altro modo' },
  // Gol importati di cui si conosce solo il numero.
  { id: 'ignoto', nome: 'Non indicato', frase: 'da precisare' },
];
export const COME = [
  { id: 'azione', nome: 'Azione', frase: 'su azione' },
  { id: 'punizione', nome: 'Punizione', frase: 'su punizione' },
  { id: 'rigore', nome: 'Rigore', frase: 'su rigore' },
  { id: 'rovesciata', nome: 'Rovesciata', frase: 'in rovesciata' },
];
export const CAMPI = [6, 8, 11];
// Punti sul campo: x da 0 (sinistra) a 1 (destra), y da 0 (porta avversaria) a 1 (la propria porta).
export const POSIZIONI = [
  ['att', 'Attaccante', 0.5, 0.17], ['as', 'Ala sinistra', 0.16, 0.27], ['ad', 'Ala destra', 0.84, 0.27], ['trq', 'Trequartista', 0.5, 0.33],
  ['es', 'Esterno sinistro', 0.16, 0.48], ['cc', 'Centrocampista', 0.5, 0.49], ['ed', 'Esterno destro', 0.84, 0.48], ['med', 'Mediano', 0.5, 0.64],
  ['ts', 'Terzino sinistro', 0.16, 0.74], ['dc', 'Difensore centrale', 0.5, 0.79], ['td', 'Terzino destro', 0.84, 0.74], ['por', 'Portiere', 0.5, 0.93],
].map(([id, nome, x, y]) => ({ id, nome, x, y }));
// L'area di rigore di un campo regolamentare di 105 metri per 68.
export const AREA = { x0: (68 - 40.32) / 2 / 68, x1: (68 + 40.32) / 2 / 68, y: 16.5 / 105 };
export const dentroArea = d => d.y <= AREA.y && d.x >= AREA.x0 && d.x <= AREA.x1;
export const MESI_INTERI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export const golPartita = p => p.reti.length;
// Partite inserite che non sono in nessun backup fatto o importato su questo telefono.
export const daSalvare = ({ partite, salvate }) => { const s = new Set(salvate); return partite.filter(p => !p.esempio && !s.has(p.id)).length; };
export const ordina = ps => [...ps].sort((a, b) => b.data.localeCompare(a.data) || b.creata - a.creata);

export function oggi(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dataItaliana(s) {
  const [a, m, g] = s.split('-').map(Number);
  return `${g} ${MESI[m - 1]} ${a}`;
}
export const anni = ps => [...new Set(ps.map(p => p.data.slice(0, 4)))].sort().reverse();
// anno e mese sono 'tutti' oppure '2026' e '01'...'12'; campo è 'tutti' oppure 6, 8, 11.
export const filtra = (ps, { anno = 'tutti', mese = 'tutti', campo = 'tutti' }) => ps.filter(p =>
  (anno === 'tutti' || p.data.slice(0, 4) === anno) && (mese === 'tutti' || p.data.slice(5, 7) === mese) && (campo === 'tutti' || p.campo === Number(campo)));

// Il voto lo decide l'app. Non viene salvato: cambiando questi numeri cambiano anche i voti delle partite già inserite.
export const REGOLE_VOTO = {
  base: 6, azione: 1, punizione: 1.5, rovesciata: 1.5, rigore: 0.5, assist: 0.5, rigoriSbagliati: -1, gialli: -0.5, rossi: -1.5,
};
export function votoApp(p) {
  const R = REGOLE_VOTO;
  // Un gol di cui non si sa come è nato vale come uno su azione.
  let v = R.base + p.reti.reduce((s, r) => s + R[r.come ?? 'azione'], 0);
  for (const k of ['assist', 'rigoriSbagliati', 'gialli', 'rossi']) v += p[k] * R[k];
  return Math.max(1, Math.min(10, v));
}
// Se c'è un voto scritto a mano (per esempio nel file Excel) vale quello.
export const votoDi = p => p.voto ?? votoApp(p);

// Minuti e tiri sono facoltativi: per ognuno tengo anche in quante partite sono stati scritti.
const FACOLTATIVI = ['minuti', 'tiri', 'tiriDentro', 'tiriFuori', 'specchio', 'km'];
export function totali(ps) {
  const zeri = xs => Object.fromEntries(xs.map(x => [x.id, 0]));
  const t = { partite: ps.length, gol: 0, assist: 0, tipi: zeri(TIPI), come: zeri(COME), doppiette: 0, triplette: 0, rigoriSbagliati: 0, pali: 0, gialli: 0, rossi: 0 };
  for (const k of FACOLTATIVI) t[k] = { tot: 0, n: 0 };
  for (const p of ps) {
    for (const r of p.reti) { t.tipi[r.con]++; if (r.come) t.come[r.come]++; }
    const g = golPartita(p);
    t.gol += g;
    if (g >= 2) t.doppiette++;
    if (g >= 3) t.triplette++;
    for (const k of ['assist', 'rigoriSbagliati', 'pali', 'gialli', 'rossi']) t[k] += p[k];
    for (const k of FACOLTATIVI) if (typeof p[k] === 'number') { t[k].tot += p[k]; t[k].n++; }
  }
  t.media = t.partite ? t.gol / t.partite : 0;
  t.mediaAssist = t.partite ? t.assist / t.partite : 0;
  t.votoMedio = ps.length ? ps.reduce((s, p) => s + votoDi(p), 0) / ps.length : null;
  t.votiScritti = ps.filter(p => p.voto !== null).length;
  return t;
}

// Un elemento per ogni mese dal primo all'ultimo con partite, compresi i mesi vuoti (media: null).
export function perMese(ps) {
  if (!ps.length) return [];
  const chiavi = ps.map(p => p.data.slice(0, 7)).sort();
  let [a, m] = chiavi[0].split('-').map(Number);
  const fine = chiavi.at(-1), out = [];
  for (;;) {
    const k = `${a}-${String(m).padStart(2, '0')}`;
    const t = totali(ps.filter(p => p.data.startsWith(k)));
    out.push({ chiave: k, nome: MESI[m - 1], anno: a, ...t, media: t.partite ? t.media : null });
    if (k >= fine) return out;
    if (++m > 12) { m = 1; a++; }
  }
}

// Confronta le ultime partite con quelle subito prima: da 3 contro 3 a 5 contro 5.
export function andamento(ps) {
  const n = Math.min(5, Math.floor(ps.length / 2));
  if (n < 3) return { stato: 'pochi', mancano: 6 - ps.length };
  const o = ordina(ps);
  const ora = totali(o.slice(0, n)).media, prima = totali(o.slice(n, 2 * n)).media;
  const d = ora - prima;
  return { stato: Math.abs(d) < 0.1 ? 'stabile' : d > 0 ? 'su' : 'giu', n, ora, prima };
}

// Restituisce il messaggio d'errore, o null se la partita va bene.
export function controlla(p) {
  const g = golPartita(p);
  if (!dataValida(p.data)) return 'Scegli la data della partita.';
  if (p.data > oggi()) return 'La data è nel futuro.';
  if (!CAMPI.includes(p.campo)) return 'Scegli se era calcio a 6, a 8 o a 11.';
  if ((p.fatti === null) !== (p.subiti === null)) return 'Scrivi tutti e due i numeri del risultato, oppure lasciali vuoti.';
  if (p.fatti !== null && g + p.assist > p.fatti)
    return `La squadra ha fatto ${p.fatti} gol, ma tra gol e assist ne hai segnati ${g + p.assist}.`;
  if (p.minuti !== null && (p.minuti < 1 || p.minuti > 130)) return 'I minuti giocati vanno da 1 a 130.';
  if (p.specchio !== null && p.specchio < g) return `Hai segnato ${g} gol: i tiri nello specchio devono essere almeno ${g}.`;
  if (p.tiri !== null && p.tiri < Math.max(g, p.specchio ?? 0)) return `I tiri totali devono essere almeno ${Math.max(g, p.specchio ?? 0)}, contando gol e tiri nello specchio.`;
  if (typeof p.tiriDentro === 'number') {
    const segnati = p.reti.filter(r => r.da), dentro = segnati.filter(r => dentroArea(r.da)).length, fuori = segnati.length - dentro;
    if (p.tiriDentro < dentro) return `Sul campo hai segnato ${dentro} gol da dentro l’area: i tiri da dentro devono essere almeno ${dentro}.`;
    if (p.tiriFuori < fuori) return `Sul campo hai segnato ${fuori} gol da fuori area: i tiri da fuori devono essere almeno ${fuori}.`;
  }
  if (typeof p.km === 'number' && !(p.km > 0 && p.km <= 25)) return 'I chilometri percorsi vanno da 0,1 a 25.';
  return null;
}
export function dataValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const [a, m, g] = s.split('-').map(Number), d = new Date(a, m - 1, g);
  return a >= 1900 && d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === g;
}

const intero = (v, max = 99) => Number.isInteger(v) && v >= 0 && v <= max;
export const testo = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const votoValido = v => typeof v === 'number' && v >= 1 && v <= 10 && Number.isInteger(v * 2);
export const oraValida = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const punto = d => (d && [d.x, d.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) ? { x: Math.round(d.x * 1000) / 1000, y: Math.round(d.y * 1000) / 1000 } : null);
const posizioni = v => (Array.isArray(v) ? POSIZIONI.map(p => p.id).filter(id => v.includes(id)) : []);
// I gol di una partita. Nella prima versione dell'app erano solo dei conteggi ({ destro: 2 }).
function pulisciReti(p) {
  if (Array.isArray(p.reti)) {
    if (p.reti.length > 99 || !p.reti.every(r => TIPI.some(t => t.id === r?.con))) return null;
    return p.reti.map(r => ({ con: r.con, come: COME.some(c => c.id === r.come) ? r.come : null, da: punto(r.da) }));
  }
  if (!p.gol || typeof p.gol !== 'object') return null;
  const reti = [];
  for (const t of TIPI) {
    const v = p.gol[t.id] ?? 0;
    if (!intero(v)) return null;
    for (let i = 0; i < v; i++) reti.push({ con: t.id, come: null, da: null });
  }
  return reti;
}
// Rimette in ordine una partita letta da memoria o da backup. Se non è valida restituisce null.
export function pulisciPartita(p) {
  if (!p || typeof p !== 'object' || !dataValida(p.data)) return null;
  const reti = pulisciReti(p);
  if (!reti) return null;
  const ris = intero(p.fatti) && intero(p.subiti), forse = (v, max) => (intero(v, max) ? v : null), conta = (v, max) => (intero(v, max) ? v : 0);
  const assist = conta(p.assist), divisi = intero(p.tiriDentro) && intero(p.tiriFuori) && p.tiri === p.tiriDentro + p.tiriFuori;
  return {
    id: testo(p.id, 60) || nuovoId(), data: p.data, avversario: testo(p.avversario, 40), campo: CAMPI.includes(p.campo) ? p.campo : null, reti,
    fatti: ris ? p.fatti : null, subiti: ris ? p.subiti : null, assist, assistDa: Array.from({ length: assist }, (_, i) => punto(p.assistDa?.[i])),
    minuti: forse(p.minuti, 130), tiri: forse(p.tiri), tiriDentro: divisi ? p.tiriDentro : null, tiriFuori: divisi ? p.tiriFuori : null, specchio: forse(p.specchio), voto: votoValido(p.voto) ? p.voto : null,
    rigoriSbagliati: conta(p.rigoriSbagliati), pali: conta(p.pali), gialli: conta(p.gialli, 2), rossi: conta(p.rossi, 1),
    km: typeof p.km === 'number' && p.km > 0 && p.km <= 25 ? Math.round(p.km * 10) / 10 : null, posizioni: posizioni(p.posizioni),
    ora: oraValida(p.ora) ? p.ora : null, luogo: testo(p.luogo, 60), note: testo(p.note, 300),
    creata: Number.isFinite(p.creata) ? p.creata : 0,
    ...(p.esempio === true ? { esempio: true } : {}),
  };
}
export const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const ASPETTO = {
  pelle: ['#f6d3bd', '#e8b48f', '#cf9468', '#a86d45', '#7a4a2d', '#4c2d1e'],
  capelli: ['corti', 'ricci', 'lunghi', 'rasati', 'cresta', 'coda', 'treccine', 'afro', 'nessuno'],
  coloreCapelli: ['#1d1613', '#4a2d1c', '#8a5a2e', '#d8ab5c', '#a8431f', '#b9b9b9'],
  barba: ['nessuna', 'baffi', 'pizzetto', 'piena'],
  occhi: ['#4a2d1c', '#2f7fc1', '#3f8a4f', '#7a8794', '#a5702a'],
  corpo: ['magro', 'medio', 'robusto'],
  maglia: ['unita', 'strisce', 'banda'],
  colore1: ['#0b5fd0', '#d3202f', '#15151c', '#ffffff', '#ffd21f', '#148a45', '#6b2a8c', '#7fc4f2'],
  colore2: ['#ffffff', '#15151c', '#0b5fd0', '#d3202f', '#ffd21f', '#148a45', '#6b2a8c', '#7fc4f2'],
  // 'auto' segue i colori della maglia.
  calzoncini: ['auto', '#ffffff', '#15151c', '#0b5fd0', '#d3202f', '#ffd21f', '#148a45', '#6b2a8c', '#7fc4f2'],
  calzettoni: ['auto', '#ffffff', '#15151c', '#0b5fd0', '#d3202f', '#ffd21f', '#148a45', '#6b2a8c', '#7fc4f2'],
  scarpini: ['#15151c', '#ffffff', '#d3202f', '#0b5fd0', '#ffd21f', '#b8f22e', '#ff5fa2', '#ff7a1a'],
  maniche: ['corte', 'lunghe'],
  capitano: ['no', 'si'], fascia: ['no', 'si'], occhiali: ['no', 'si'], guanti: ['no', 'si'],
};
export const RUOLI = ['Portiere', 'Difensore', 'Centrocampista', 'Attaccante'];
export const PIEDI = ['Destro', 'Sinistro', 'Ambidestro'];
export const CARTE = ['#ffd21f', '#7fc4f2', '#ff8f5a', '#8fd6a3', '#d9b8f5', '#e4e7ee'];
export function eta(nascita, d = new Date()) {
  const [a, m, g] = nascita.split('-').map(Number);
  return d.getFullYear() - a - (d.getMonth() + 1 < m || (d.getMonth() + 1 === m && d.getDate() < g) ? 1 : 0);
}
export const pulisciObiettivo = o => (o && Number.isInteger(o.gol) && o.gol >= 1 && o.gol <= 999 && Number.isInteger(o.anno) && o.anno >= 2000 && o.anno <= 2200 ? { gol: o.gol, anno: o.anno } : null);
export function pulisciProfilo(p) {
  p = p && typeof p === 'object' ? p : {};
  const a = p.aspetto && typeof p.aspetto === 'object' ? p.aspetto : {};
  const def = { pelle: 1, coloreCapelli: 1, corpo: 1 };
  const perc = (v, d) => (Number.isFinite(v) && v >= 0 && v <= 100 ? v : d);
  return {
    nome: testo(p.nome, 24), cognome: testo(p.cognome, 24), squadra: testo(p.squadra, 30), campionato: testo(p.campionato, 40),
    nascita: dataValida(p.nascita) && p.nascita <= oggi() ? p.nascita : null, piede: PIEDI.includes(p.piede) ? p.piede : null,
    altezza: Number.isInteger(p.altezza) && p.altezza >= 100 && p.altezza <= 230 ? p.altezza : null, carta: CARTE.includes(p.carta) ? p.carta : CARTE[0],
    posizioni: posizioni(p.posizioni), obiettivo: pulisciObiettivo(p.obiettivo),
    ruolo: RUOLI.includes(p.ruolo) ? p.ruolo : 'Attaccante',
    numero: Number.isInteger(p.numero) && p.numero >= 1 && p.numero <= 99 ? p.numero : 9,
    foto: typeof p.foto === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.foto) ? p.foto : null,
    fotoX: perc(p.fotoX, 50), fotoY: perc(p.fotoY, 30),
    fotoZoom: Number.isFinite(p.fotoZoom) && p.fotoZoom >= 1 && p.fotoZoom <= 4 ? p.fotoZoom : 1,
    aspetto: Object.fromEntries(Object.entries(ASPETTO).map(([k, v]) => [k, v.includes(a[k]) ? a[k] : v[def[k] ?? 0]])),
  };
}

export function leggiBackup(json) {
  let d;
  try { d = JSON.parse(json); } catch { throw new Error('Questo file non è un backup di Bomber.'); }
  if (d?.app !== 'bomber' || !Array.isArray(d.partite)) throw new Error('Questo file non è un backup di Bomber.');
  if (![1, 2, 3].includes(d.versione)) throw new Error('Questo backup viene da una versione più nuova dell’app.');
  const partite = d.partite.map(pulisciPartita);
  const visti = new Set();
  for (const p of partite) {
    if (!p) throw new Error('Il backup contiene partite rovinate: non ho cambiato nulla.');
    if (visti.has(p.id)) p.id = nuovoId();
    visti.add(p.id);
  }
  // Calendario e infortuni li pulisce agenda.js.
  return { partite, profilo: pulisciProfilo(d.profilo), impegni: d.impegni, infortuni: d.infortuni };
}

// Partite inventate, per provare l'app. Le date sono sempre nel passato.
export function esempi(base = new Date()) {
  const avv = ['Real Quartiere', 'Atletico Bar Sport', 'Virtus Oratorio', 'Dinamo Parco', 'Sporting Lungomare', 'Olimpia Stazione'];
  // campo, gol (con cosa + come), assist, fatti, subiti, tiri, nello specchio
  const r = ['6 da 0 2 1 4 2', '11 - 0 0 0 1 0', '8 sa 1 3 2 3 2', '6 - 0 1 2 2 1', '11 ta 0 2 2 2 1', '8 - 1 1 0 3 1', '6 da,dp 0 3 3 5 4', '11 - 0 2 0 2 1',
    '8 da 0 1 3 4 1', '6 pa,sa 0 4 1 5 3', '11 - 0 0 1 1 0', '8 dr 1 3 1 3 2', '6 ta 0 1 1 2 1', '11 da 0 2 0 3 2', '8 - 1 2 2 2 1', '6 da,da,so 1 5 2 7 5', '11 dp 0 1 1 3 2',
    '8 - 0 0 2 2 1', '6 sa,da 0 3 2 5 3', '11 ta 1 2 0 2 2', '8 da,dr 0 4 2 5 4', '6 da,sa,ta 1 6 3 8 6', '11 da 0 1 0 3 1', '8 da,pa 1 4 3 6 4'];
  const con = { d: 'destro', s: 'sinistro', t: 'testa', p: 'petto' }, come = { a: 'azione', p: 'punizione', r: 'rigore', o: 'rovesciata' };
  const punti = [[0.45, 0.07], [0.6, 0.12], [0.36, 0.13], [0.52, 0.2], [0.5, 0.05], [0.66, 0.22], [0.42, 0.09], [0.3, 0.19]], ass = [[0.8, 0.12], [0.2, 0.16], [0.55, 0.3]];
  return r.map((s, i) => {
    const [campo, g, assist, fatti, subiti, tiri, specchio] = s.split(' ').map((v, k) => (k === 1 ? v : Number(v)));
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 3 - (r.length - 1 - i) * 14);
    const reti = g === '-' ? [] : g.split(',').map((x, k) => ({ con: con[x[0]], come: come[x[1]], da: ((x, y) => ({ x, y }))(...(x[1] === 'r' ? [0.5, 0.105] : punti[(i + k * 3) % punti.length])) }));
    const fuori = Math.min(tiri, reti.filter(r => !dentroArea(r.da)).length + (tiri - reti.length > 1 ? 1 : 0));
    return pulisciPartita({ id: 'esempio-' + i, data: oggi(d), avversario: avv[i % avv.length], campo, reti, assistDa: assist ? [((x, y) => ({ x, y }))(...ass[i % 3])] : [], tiriDentro: tiri - fuori, tiriFuori: fuori,
      posizioni: [['att'], ['ad'], ['att', 'trq'], ['ad', 'att']][i % 4], km: i % 3 ? null : campo === 11 ? 8.4 : 5.2,
      assist, fatti, subiti, tiri, specchio, minuti: campo === 11 ? 70 + (i % 3) * 10 : 45 + (i % 4) * 5, pali: i % 7 === 3 ? 1 : 0, gialli: i % 6 === 4 ? 1 : 0, rigoriSbagliati: i === 14 ? 1 : 0, creata: i, esempio: true });
  });
}
