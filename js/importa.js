// Dalle righe di un foglio alle partite. Calcoli puri: il file lo legge excel.js.
import { TIPI, COME, CAMPI, controlla, pulisciPartita, votoValido, oggi } from './stats.js';

export const MAX_RETI = 6;
const CON = TIPI.filter(t => ['destro', 'sinistro', 'testa', 'petto'].includes(t.id));
// Le voci del menu a tendina nelle colonne "Gol 1", "Gol 2"...
export const VOCI_GOL = [...CON.flatMap(c => COME.map(m => c.nome + (m.id === 'azione' ? '' : ' ' + m.frase))), 'Altro', 'Non ricordo'];

export const COLONNE = [
  { id: 'data', nome: 'Data', larga: 14, obbligo: true }, { id: 'campo', nome: 'Calcio a', larga: 14, obbligo: true, alias: ['campo', 'tipo di calcio', 'tipologia', 'calcio', 'tipo campo'] },
  { id: 'gol', nome: 'Gol', larga: 17, obbligo: true, alias: ['goal', 'gol totali', 'gol fatti', 'reti'] }, { id: 'assist', nome: 'Assist', larga: 8 },
  ...Array.from({ length: MAX_RETI }, (_, i) => ({ id: 'rete' + (i + 1), nome: 'Gol ' + (i + 1), larga: 23 })),
  { id: 'avversario', nome: 'Avversario', larga: 24, alias: ['squadra avversaria', 'contro'] },
  { id: 'fatti', nome: 'Gol tua squadra', larga: 16 }, { id: 'subiti', nome: 'Gol avversari', larga: 14 },
  { id: 'minuti', nome: 'Minuti giocati', larga: 15, alias: ['minuti'] }, { id: 'voto', nome: 'Voto', larga: 12, alias: ['valutazione'] },
  { id: 'tiri', nome: 'Tiri totali', larga: 12, alias: ['tiri'] }, { id: 'specchio', nome: 'Tiri nello specchio', larga: 19, alias: ['nello specchio', 'tiri in porta'] },
  { id: 'pali', nome: 'Pali', larga: 8, alias: ['pali presi'] }, { id: 'rigoriSbagliati', nome: 'Rigori sbagliati', larga: 16 },
  { id: 'gialli', nome: 'Gialli', larga: 8, alias: ['cartellini gialli'] }, { id: 'rossi', nome: 'Rossi', larga: 8, alias: ['cartellini rossi'] },
];
const norma = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const vuota = v => v === null || v === undefined || String(v).trim() === '';

// Trova la riga dei titoli. Restituisce { riga, posti: { data: 0, campo: 1, ... } } o null.
export function trovaTitoli(righe) {
  for (let i = 0; i < Math.min(righe.length, 20); i++) {
    const posti = {};
    (righe[i] ?? []).forEach((v, k) => {
      const t = norma(v), c = t && COLONNE.find(c => norma(c.nome) === t || c.alias?.includes(t));
      if (c && !(c.id in posti)) posti[c.id] = k;
    });
    if ('data' in posti && 'campo' in posti && 'gol' in posti) return { riga: i, posti };
  }
  return null;
}
export function leggiData(v, da1904 = false) {
  if (typeof v === 'number') {
    if (!(v >= 1 && v < 80000)) return null;
    // Excel conta i giorni dal 30/12/1899; i vecchi file Mac dal 1/1/1904.
    const d = new Date(Date.UTC(da1904 ? 1904 : 1899, da1904 ? 0 : 11, da1904 ? 1 : 30) + Math.floor(v) * 864e5);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  if (!m) { const g = s.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4}|\d{2})$/); if (g) m = [0, g[3].length === 2 ? '20' + g[3] : g[3], g[2], g[1]]; }
  if (!m) return null;
  const [a, me, g] = m.slice(1).map(Number), d = new Date(a, me - 1, g);
  return d.getMonth() === me - 1 && d.getDate() === g ? oggi(d) : null;
}
function numero(v) {
  if (typeof v === 'number') return v;
  const s = String(v).trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
export function leggiRete(v) {
  const t = norma(v);
  if (/^(non ricordo|non so|non indicato|boh)$/.test(t)) return { con: 'ignoto', come: null };
  const con = /\bdestr/.test(t) ? 'destro' : /\bsinistr/.test(t) ? 'sinistro' : /\btesta\b/.test(t) ? 'testa' : /\bpetto\b/.test(t) ? 'petto' : /\baltro\b/.test(t) ? 'altro' : null;
  if (!con) return null;
  const come = /\bpunizione\b/.test(t) ? 'punizione' : /\brigore\b/.test(t) ? 'rigore' : /\brovesciata\b/.test(t) ? 'rovesciata' : con === 'altro' ? null : 'azione';
  return { con, come };
}

// righe: valori delle celle. Restituisce { partite, problemi: [{ riga, testo }], doppie }.
export function partiteDaRighe(righe, { esistenti = [], da1904 = false } = {}) {
  const t = trovaTitoli(righe);
  if (!t) return null;
  const partite = [], problemi = [];
  let doppie = 0;
  const chiave = p => [p.data, p.campo, norma(p.avversario)].join('|');
  // Reimportando lo stesso file, le partite già presenti si saltano (una per una: due partite uguali nel file restano due).
  const presenti = new Map();
  for (const p of esistenti) presenti.set(chiave(p), (presenti.get(chiave(p)) ?? 0) + 1);

  for (let i = t.riga + 1; i < righe.length; i++) {
    const r = righe[i] ?? [], cella = id => (id in t.posti ? r[t.posti[id]] ?? null : null);
    if (COLONNE.every(c => vuota(cella(c.id)))) continue;
    const errori = [];
    const conta = (id, max = 99) => {
      const v = cella(id);
      if (vuota(v)) return null;
      const n = numero(v);
      if (!Number.isInteger(n) || n > max) { errori.push(`${COLONNE.find(c => c.id === id).nome}: "${v}" non va bene, serve un numero intero da 0 a ${max}`); return null; }
      return n;
    };
    const data = leggiData(cella('data'), da1904);
    if (!data) errori.push(vuota(cella('data')) ? 'manca la data' : `data "${cella('data')}" non riconosciuta: scrivila come 17/12/2026`);
    const campo = Number(norma(cella('campo')).match(/\d+/)?.[0]);
    if (!CAMPI.includes(campo)) errori.push('Calcio a: scrivi 6, 8 o 11');

    const reti = [];
    for (let k = 1; k <= MAX_RETI; k++) {
      const v = cella('rete' + k);
      if (vuota(v)) continue;
      const g = leggiRete(v);
      if (g) reti.push(g); else errori.push(`Gol ${k}: "${v}" non riconosciuto`);
    }
    const gol = conta('gol');
    if (vuota(cella('gol')) && !reti.length) errori.push('manca il numero di gol: scrivi 0 se non hai segnato');
    if (gol !== null && gol < reti.length) errori.push(`hai scritto ${gol} gol, ma ne hai descritti ${reti.length}`);
    // I gol contati ma non descritti restano "non indicati".
    while (gol !== null && reti.length < gol) reti.push({ con: 'ignoto', come: null });

    let voto = null;
    if (!vuota(cella('voto'))) {
      voto = numero(cella('voto'));
      if (!votoValido(voto)) errori.push(`Voto: "${cella('voto')}" non va bene, serve un numero da 1 a 10, anche con il mezzo punto`);
    }
    const p = { data, campo, reti, avversario: vuota(cella('avversario')) ? '' : String(cella('avversario')), fatti: conta('fatti'), subiti: conta('subiti'), assist: conta('assist') ?? 0,
      minuti: conta('minuti', 130), voto, tiri: conta('tiri'), specchio: conta('specchio'), pali: conta('pali') ?? 0, rigoriSbagliati: conta('rigoriSbagliati') ?? 0, gialli: conta('gialli', 2) ?? 0, rossi: conta('rossi', 1) ?? 0, creata: i };
    if (!errori.length) { const e = controlla(p); if (e) errori.push(e.replace(/\.$/, '')); }
    if (errori.length) { problemi.push({ riga: i + 1, testo: errori.join('; ') }); continue; }
    const pulita = pulisciPartita(p), k = chiave(pulita);
    if (presenti.get(k)) { presenti.set(k, presenti.get(k) - 1); doppie++; continue; }
    partite.push(pulita);
  }
  return { partite, problemi, doppie };
}
