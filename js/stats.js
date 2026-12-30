// Calcoli puri: nessun accesso alla pagina, così si possono testare da soli.
export const TIPI = [
  { id: 'destro', nome: 'Destro', frase: 'di destro' },
  { id: 'sinistro', nome: 'Sinistro', frase: 'di sinistro' },
  { id: 'testa', nome: 'Testa', frase: 'di testa' },
  { id: 'altro', nome: 'Altro', frase: 'in altro modo' },
];
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export const golPartita = p => TIPI.reduce((s, t) => s + p.gol[t.id], 0);
export const ordina = ps => [...ps].sort((a, b) => b.data.localeCompare(a.data) || b.creata - a.creata);

export function oggi(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dataItaliana(s) {
  const [a, m, g] = s.split('-').map(Number);
  return `${g} ${MESI[m - 1]} ${a}`;
}
// La stagione va dal 1° luglio al 30 giugno.
export function stagione(s) {
  const [a, m] = s.split('-').map(Number);
  const i = m >= 7 ? a : a - 1;
  return `${i}/${String((i + 1) % 100).padStart(2, '0')}`;
}
export const stagioni = ps => [...new Set(ps.map(p => stagione(p.data)))].sort().reverse();

export function totali(ps) {
  const t = { partite: ps.length, gol: 0, assist: 0, tipi: Object.fromEntries(TIPI.map(x => [x.id, 0])) };
  for (const p of ps) {
    for (const x of TIPI) t.tipi[x.id] += p.gol[x.id];
    t.gol += golPartita(p);
    t.assist += p.assist;
  }
  t.media = t.partite ? t.gol / t.partite : 0;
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
  if (!dataValida(p.data)) return 'Scegli la data della partita.';
  if (p.data > oggi()) return 'La data è nel futuro.';
  if ((p.fatti === null) !== (p.subiti === null)) return 'Scrivi tutti e due i numeri del risultato, oppure lasciali vuoti.';
  if (p.fatti !== null && golPartita(p) + p.assist > p.fatti)
    return `La squadra ha fatto ${p.fatti} gol, ma tra gol e assist ne hai segnati ${golPartita(p) + p.assist}.`;
  return null;
}
function dataValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const [a, m, g] = s.split('-').map(Number), d = new Date(a, m - 1, g);
  return a >= 1900 && d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === g;
}

const intero = v => Number.isInteger(v) && v >= 0 && v <= 99;
const testo = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
// Rimette in ordine una partita letta da memoria o da backup. Se non è valida restituisce null.
export function pulisciPartita(p) {
  if (!p || typeof p !== 'object' || !dataValida(p.data) || !p.gol || typeof p.gol !== 'object') return null;
  const gol = {};
  for (const t of TIPI) {
    const v = p.gol[t.id] ?? 0;
    if (!intero(v)) return null;
    gol[t.id] = v;
  }
  const ris = intero(p.fatti) && intero(p.subiti);
  return {
    id: testo(p.id, 60) || nuovoId(), data: p.data, avversario: testo(p.avversario, 40), gol,
    fatti: ris ? p.fatti : null, subiti: ris ? p.subiti : null,
    assist: intero(p.assist) ? p.assist : 0, creata: Number.isFinite(p.creata) ? p.creata : 0,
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
export function pulisciProfilo(p) {
  p = p && typeof p === 'object' ? p : {};
  const a = p.aspetto && typeof p.aspetto === 'object' ? p.aspetto : {};
  const def = { pelle: 1, coloreCapelli: 1, corpo: 1 };
  const perc = (v, d) => (Number.isFinite(v) && v >= 0 && v <= 100 ? v : d);
  return {
    nome: testo(p.nome, 24), squadra: testo(p.squadra, 30),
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
  if (d.versione !== 1) throw new Error('Questo backup viene da una versione più nuova dell’app.');
  const partite = d.partite.map(pulisciPartita);
  const visti = new Set();
  for (const p of partite) {
    if (!p) throw new Error('Il backup contiene partite rovinate: non ho cambiato nulla.');
    if (visti.has(p.id)) p.id = nuovoId();
    visti.add(p.id);
  }
  return { partite, profilo: pulisciProfilo(d.profilo) };
}

// Partite inventate, per provare l'app. Le date sono sempre nel passato.
export function esempi(base = new Date()) {
  const avv = ['Real Quartiere', 'Atletico Bar Sport', 'Virtus Oratorio', 'Dinamo Parco', 'Sporting Lungomare', 'Olimpia Stazione'];
  const r = ['1000 0 2 1', '0000 0 0 0', '0100 1 3 2', '0000 0 1 2', '1010 0 2 2', '0000 1 1 0', '1000 0 1 3', '0001 0 2 0', '1100 0 4 1',
    '0000 0 0 1', '2000 1 3 1', '0010 0 1 1', '1000 0 2 0', '1110 0 3 2', '0100 1 2 2', '2010 1 5 1', '1000 0 1 0', '1101 0 4 3'];
  return r.map((s, i) => {
    const [g, a, f, u] = s.split(' ');
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 3 - (r.length - 1 - i) * 9);
    return { id: 'esempio-' + i, data: oggi(d), avversario: avv[i % avv.length], fatti: +f, subiti: +u, assist: +a, creata: i,
      gol: { destro: +g[0], sinistro: +g[1], testa: +g[2], altro: +g[3] }, esempio: true };
  });
}
