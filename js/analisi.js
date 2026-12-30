// Forma, previsioni e confronti. Calcoli puri. Tutti i pesi e le soglie stanno qui in cima.
import { totali, votoDi, golPartita, ordina, oggi, dataValida, MESI_INTERI } from './stats.js';
import { fermo, fineStop, giorni } from './agenda.js';

export const FORMA = {
  pesi: { voto: 35, gol: 25, assist: 15, minuti: 15, specchio: 10 },
  // Con questi valori la voce prende il massimo. I 60 minuti sono la durata di riferimento richiesta.
  pieno: { gol: 2, assist: 1, minuti: 60, specchio: 3 },
  ultime: 5, abituali: 15, soglia: 5,
};
const giorno = (d, n) => { const [a, m, g] = d.split('-').map(Number); return new Date(Date.UTC(a, m - 1, g + n)).toISOString().slice(0, 10); };
const media = xs => xs.reduce((s, x) => s + x, 0) / xs.length;

// Rendimento di una partita, da 0 a 100. I dati non inseriti non contano, né in bene né in male.
export function rendimento(p) {
  const { pesi, pieno } = FORMA, parti = { voto: Math.max(0, Math.min(1, (votoDi(p) - 4) / 6)) };
  for (const [k, v] of [['gol', golPartita(p)], ['assist', p.assist], ['minuti', p.minuti], ['specchio', p.specchio]]) if (v !== null) parti[k] = Math.min(1, v / pieno[k]);
  const k = Object.keys(parti);
  return (100 * k.reduce((s, x) => s + parti[x] * pesi[x], 0)) / k.reduce((s, x) => s + pesi[x], 0);
}
// Indice di un gruppo di partite: la media dei rendimenti, ridotta fino al 10% se sono molto altalenanti (continuità).
export function indice(ps) {
  const r = ps.map(rendimento), m = media(r), scarto = Math.sqrt(media(r.map(x => (x - m) ** 2)));
  return m * (1 - 0.1 * Math.min(1, scarto / 30));
}
// Le ultime partite contro quelle precedenti, cioè il "solito" del giocatore.
export function forma(ps) {
  const o = ordina(ps), n = Math.min(FORMA.ultime, Math.floor(o.length / 2));
  if (n < 3) return { stato: 'pochi', mancano: 6 - o.length };
  const ora = indice(o.slice(0, n)), solito = indice(o.slice(n, n + FORMA.abituali)), d = ora - solito;
  return { stato: Math.abs(d) < FORMA.soglia ? 'stabile' : d > 0 ? 'forma' : 'calo', n, ora, solito, prima: Math.min(o.length - n, FORMA.abituali), ultima: o[0].data, piuVecchia: o[n - 1].data };
}
// Un punto per partita: l'indice delle ultime 5 fino a quel momento. Parte dalla terza partita.
export const storiaForma = ps => { const o = ordina(ps).reverse(); return o.map((p, i) => ({ p, data: p.data, singola: rendimento(p), indice: i < 2 ? null : indice(o.slice(Math.max(0, i + 1 - FORMA.ultime), i + 1)) })); };

/* ---------- Previsioni ---------- */
// Gol e assist trattati come eventi rari (Poisson), con più peso alle partite recenti: ogni 10 partite il peso si dimezza.
export function attesi(ps, quale) {
  const o = ordina(ps);
  let s = 0, w = 0;
  o.forEach((p, i) => { const k = 0.5 ** (i / 10); s += k * quale(p); w += k; });
  return w ? s / w : 0;
}
const accumula = (l, k) => { let t = Math.exp(-l), s = 0; for (let i = 0; i <= k; i++) { s += t; t *= l / (i + 1); } return s; };
// Probabilità di farne almeno k, quando in media se ne fanno l.
export const almeno = (l, k) => (k <= 0 ? 1 : l <= 0 ? 0 : Math.max(0, 1 - accumula(l, k - 1)));
export function intervallo(l) {
  const q = x => { let k = 0; while (accumula(l, k) < x) k++; return k; };
  return [q(0.1), q(0.9)];
}
export const MINIMO_PREVISIONI = 5;
export function previsioni(ps) {
  if (ps.length < MINIMO_PREVISIONI) return null;
  const una = q => { const l = attesi(ps, q); return { media: l, prossima: almeno(l, 1), cinque: l * 5, tra: intervallo(l * 5) }; };
  return { gol: una(golPartita), assist: una(p => p.assist) };
}
const giorniFermi = (infortuni, da, a, ora) => { let n = 0; for (let d = da; d <= a; d = giorno(d, 1)) if (fermo(infortuni, d, ora)) n++; return n; };
// Quante partite si giocheranno ancora nell'anno, al ritmo dell'ultimo anno, senza contare i giorni di infortunio.
export function partiteAttese(ps, infortuni, anno, ora = oggi()) {
  const da = giorno(ora, -364), ultime = ps.filter(p => p.data >= da && p.data <= ora);
  if (!ultime.length) return 0;
  const primo = ultime.map(p => p.data).sort()[0], disponibili = Math.max(60, giorni(primo, ora) + 1 - giorniFermi(infortuni, primo, ora, ora));
  let inizio = giorno(ora, 1);
  if (inizio < `${anno}-01-01`) inizio = `${anno}-01-01`;
  const stop = fermo(infortuni, ora, ora), rientro = stop && fineStop(stop, ora);
  if (rientro && rientro > inizio) inizio = rientro;
  return Math.round((ultime.length / disponibili) * Math.max(0, giorni(inizio, `${anno}-12-31`) + 1));
}
export function traguardo(ps, { gol, anno, partite }) {
  const fatti = ps.filter(p => p.data.startsWith(String(anno))).reduce((s, p) => s + golPartita(p), 0), mancano = Math.max(0, gol - fatti);
  return { fatti, mancano, probabilita: almeno(attesi(ps, golPartita) * partite, mancano) };
}

/* ---------- Confronti ---------- */
export function riassunto(ps) {
  const t = totali(ps), con = ps.filter(p => p.minuti), m = con.reduce((s, p) => s + p.minuti, 0);
  return { ...t, ogni60: m ? (con.reduce((s, p) => s + golPartita(p), 0) / m) * 60 : null, minutiMedi: con.length ? m / con.length : null, resa: ps.length ? media(ps.map(rendimento)) : null };
}
export function annoIntero(ps, impegni, infortuni, anno, ora = oggi()) {
  const suoi = ps.filter(p => p.data.startsWith(anno)), fine = `${anno}-12-31` < ora ? `${anno}-12-31` : ora;
  // Un mese con una sola partita dice troppo poco per essere il migliore o il peggiore.
  const mesi = MESI_INTERI.map((nome, i) => ({ nome, ps: suoi.filter(p => Number(p.data.slice(5, 7)) === i + 1) })).filter(m => m.ps.length >= 2).map(m => ({ nome: m.nome, resa: media(m.ps.map(rendimento)) })).sort((a, b) => b.resa - a.resa);
  return { ...riassunto(suoi), saltate: impegni.filter(i => i.saltata && i.data.startsWith(anno)).length, giorniFermo: `${anno}-01-01` > fine ? 0 : giorniFermi(infortuni, `${anno}-01-01`, fine, ora),
    migliore: mesi.length > 1 ? mesi[0].nome : null, peggiore: mesi.length > 1 ? mesi.at(-1).nome : null };
}
// Fino a 5 partite prima dell'infortunio e fino a 5 dopo il rientro.
export function primaDopo(ps, f, ora = oggi()) {
  const fine = fineStop(f, ora);
  if (!dataValida(fine) || fine > ora) return null;
  const o = ordina(ps);
  return { prima: riassunto(o.filter(p => p.data < f.data).slice(0, 5)), dopo: riassunto(o.filter(p => p.data >= fine).slice(-5)) };
}
