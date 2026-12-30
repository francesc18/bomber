// Partite in programma e infortuni. Calcoli puri, come in stats.js.
import { CAMPI, dataValida, oraValida, testo, nuovoId, oggi } from './stats.js';

export const STATI = [{ id: 'corso', nome: 'In corso' }, { id: 'recupero', nome: 'In recupero' }, { id: 'risolto', nome: 'Risolto' }];

// Un impegno è una partita non (ancora) giocata: quando si inseriscono i dati diventa una partita. Per questo non entra mai nelle medie.
export function pulisciImpegno(i) {
  if (!i || !dataValida(i.data) || !CAMPI.includes(i.campo)) return null;
  return { id: testo(i.id, 60) || nuovoId(), data: i.data, ora: oraValida(i.ora) ? i.ora : null, avversario: testo(i.avversario, 40), campo: i.campo, luogo: testo(i.luogo, 60), note: testo(i.note, 300),
    saltata: i.saltata === true, ...(i.esempio === true ? { esempio: true } : {}) };
}
export function pulisciInfortunio(f) {
  if (!f || !dataValida(f.data) || !testo(f.tipo, 60)) return null;
  const rientro = dataValida(f.rientro) && f.rientro >= f.data ? f.rientro : null;
  return { id: testo(f.id, 60) || nuovoId(), data: f.data, tipo: testo(f.tipo, 60), zona: testo(f.zona, 60), stato: STATI.some(s => s.id === f.stato) && (f.stato !== 'risolto' || rientro) ? f.stato : 'corso',
    diagnosi: testo(f.diagnosi, 300), terapia: testo(f.terapia, 100), sedute: Number.isInteger(f.sedute) && f.sedute >= 0 && f.sedute <= 999 ? f.sedute : null, rientro, note: testo(f.note, 300),
    ...(f.esempio === true ? { esempio: true } : {}) };
}
export function pulisciAgenda(d) {
  const lista = (v, f) => {
    const visti = new Set();
    return (Array.isArray(v) ? v.map(f).filter(Boolean) : []).map(x => { if (visti.has(x.id)) x.id = nuovoId(); visti.add(x.id); return x; });
  };
  return { impegni: lista(d?.impegni, pulisciImpegno), infortuni: lista(d?.infortuni, pulisciInfortunio) };
}
export const controllaImpegno = i => (!dataValida(i.data) ? 'Scegli la data della partita.' : !CAMPI.includes(i.campo) ? 'Scegli se è calcio a 6, a 8 o a 11.' : null);
export function controllaInfortunio(f, ora = oggi()) {
  if (!dataValida(f.data)) return 'Scegli la data dell’infortunio.';
  if (f.data > ora) return 'La data dell’infortunio è nel futuro.';
  if (!f.tipo) return 'Scrivi che infortunio è, per esempio "Distorsione".';
  if (!f.zona) return 'Scrivi la zona del corpo, per esempio "Caviglia destra".';
  if (f.sedute !== null && !(Number.isInteger(f.sedute) && f.sedute >= 0 && f.sedute <= 999)) return 'Le sedute vanno da 0 a 999.';
  if (f.rientro && !dataValida(f.rientro)) return 'La data di rientro non è valida.';
  if (f.rientro && f.rientro < f.data) return 'Il rientro non può essere prima dell’infortunio.';
  if (f.stato === 'risolto' && !f.rientro) return 'Se è risolto, scrivi la data di rientro in campo.';
  if (f.stato === 'risolto' && f.rientro > ora) return 'Il rientro è nel futuro: lascia "In recupero" finché non torni in campo.';
  return null;
}

// Primo giorno di nuovo disponibile, o null se non si sa. Un rientro previsto e già passato, senza "Risolto", non vale come rientro.
export const fineStop = (f, ora = oggi()) => (f.stato === 'risolto' || (f.rientro && f.rientro > ora) ? f.rientro : null);
export const fermo = (infortuni, data, ora = oggi()) => infortuni.find(f => data >= f.data && (fineStop(f, ora) === null || data < fineStop(f, ora))) ?? null;
export const giorni = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = s => { const [a, m, g] = s.split('-').map(Number); return [a, m - 1, g]; };
export const giorniFermo = (f, ora = oggi()) => { const fine = fineStop(f, ora); return giorni(f.data, fine && fine < ora ? fine : ora); };
// 'saltata' confermata; 'forse' cade in un infortunio e va confermata; 'completa' è passata e mancano i dati; 'futura'.
export const situazione = (i, infortuni, ora = oggi()) => (i.saltata ? 'saltata' : fermo(infortuni, i.data, ora) ? 'forse' : i.data < ora ? 'completa' : 'futura');
export const perData = xs => [...xs].sort((a, b) => a.data.localeCompare(b.data) || (a.ora ?? '99').localeCompare(b.ora ?? '99'));
// I giorni di un mese in settimane da lunedì a domenica; null fuori dal mese.
export function griglia(anno, mese) {
  const primo = (new Date(anno, mese - 1, 1).getDay() + 6) % 7, n = new Date(anno, mese, 0).getDate(), out = Array(primo).fill(null);
  for (let g = 1; g <= n; g++) out.push(`${anno}-${String(mese).padStart(2, '0')}-${String(g).padStart(2, '0')}`);
  while (out.length % 7) out.push(null);
  return out;
}

// File .ics per il calendario del telefono. L'ora è quella locale del telefono.
export function creaIcs(i, adesso = new Date()) {
  const esc = s => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), nudo = s => s.replace(/-/g, '');
  const dopo = new Date(Date.UTC(...ymd(i.data)) + 864e5).toISOString().slice(0, 10);
  const righe = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bomber//Partite//IT', 'BEGIN:VEVENT', `UID:${i.id}@bomber`, `DTSTAMP:${adesso.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    ...(i.ora ? [`DTSTART:${nudo(i.data)}T${i.ora.replace(':', '')}00`, 'DURATION:PT2H'] : [`DTSTART;VALUE=DATE:${nudo(i.data)}`, `DTEND;VALUE=DATE:${nudo(dopo)}`]),
    `SUMMARY:${esc(`Partita${i.avversario ? ' contro ' + i.avversario : ''} (calcio a ${i.campo})`)}`, ...(i.luogo ? [`LOCATION:${esc(i.luogo)}`] : []), ...(i.note ? [`DESCRIPTION:${esc(i.note)}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Partita', `TRIGGER:-PT${i.ora ? 2 : 6}H`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  // Le righe non possono superare 75 byte: si continuano con uno spazio.
  const piega = r => { const out = []; let c = '', n = 0; for (const x of r) { const b = new TextEncoder().encode(x).length; if (n + b > 73) { out.push(c); c = ' '; n = 1; } c += x; n += b; } return [...out, c].join('\r\n'); };
  return righe.map(piega).join('\r\n') + '\r\n';
}

// Esempi: un infortunio tra due partite inventate, con una partita saltata, e tre impegni futuri.
export function esempiAgenda(base = new Date()) {
  const g = n => oggi(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
  return pulisciAgenda({
    impegni: [{ data: g(-24), ora: '20:30', avversario: 'Real Quartiere', campo: 8, luogo: 'Campo Comunale', saltata: true }, { data: g(4), ora: '20:30', avversario: 'Virtus Oratorio', campo: 6, luogo: 'Centro sportivo Parco' },
      { data: g(11), ora: '15:00', avversario: 'Sporting Lungomare', campo: 11, luogo: 'Campo Comunale', note: 'Portare la seconda maglia.' }, { data: g(18), avversario: 'Dinamo Parco', campo: 8 }].map((x, i) => ({ ...x, id: 'esempio-i' + i, esempio: true })),
    infortuni: [{ id: 'esempio-f', data: g(-29), tipo: 'Distorsione', zona: 'Caviglia destra', stato: 'risolto', rientro: g(-18), terapia: 'Fisioterapia', sedute: 4, esempio: true }],
  });
}
