import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../js/analisi.js';
import * as S from '../js/stats.js';
import { pulisciInfortunio } from '../js/agenda.js';
let k = 0;
const O = '2026-12-30', P = (data, g, o = {}) => S.pulisciPartita({ data, campo: 6, reti: Array(g).fill({ con: 'destro', come: 'azione' }), assist: 0, creata: k++, ...o });
const serie = (gol, da = 1) => gol.map((g, i) => P(`2026-0${1 + Math.floor((da + i) / 28)}-${String(1 + ((da + i) % 28)).padStart(2, '0')}`, g));
const vicino = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} ${b}`);

test('rendimento: dati mancanti non pesano, limiti 0-100', () => {
  vicino(N.rendimento(P(O, 0)), (100 * 35 * (2 / 6)) / 75); vicino(N.rendimento(P(O, 5, { assist: 2, minuti: 90, specchio: 6 })), 100);
  assert.ok(N.rendimento(P(O, 0, { minuti: 10 })) < N.rendimento(P(O, 0, { minuti: 60 }))); assert.equal(N.rendimento(P(O, 0, { voto: 1 })), 0);
});
test('forma: tre condizioni e poche partite', () => {
  assert.deepEqual(N.forma(serie([1, 1])), { stato: 'pochi', mancano: 4 });
  assert.equal(N.forma(serie([0, 0, 0, 0, 0, 2, 2, 2, 2, 2])).stato, 'forma'); assert.equal(N.forma(serie([2, 2, 2, 2, 2, 0, 0, 0, 0, 0])).stato, 'calo'); assert.equal(N.forma(serie(Array(12).fill(1))).stato, 'stabile');
});
test('continuità: a parità di media, chi è altalenante ha un indice più basso', () => { assert.ok(N.indice(serie([0, 2, 0, 2])) < N.indice(serie([1, 1, 1, 1]))); });
test('storia: comincia dalla terza', () => { assert.deepEqual(N.storiaForma(serie([1, 1, 1, 1])).map(x => x.indice === null), [true, true, false, false]); });
test('Poisson', () => { vicino(N.almeno(1, 1), 0.63212); vicino(N.almeno(5, 3), 0.87535); assert.equal(N.almeno(0, 1), 0); assert.equal(N.almeno(3, 0), 1); assert.deepEqual(N.intervallo(5), [2, 8]); assert.deepEqual(N.intervallo(0), [0, 0]); });
test('previsioni: minimo 5 partite, le recenti pesano di più', () => {
  assert.equal(N.previsioni(serie([1, 1])), null); vicino(N.previsioni(serie(Array(8).fill(1))).gol.cinque, 5);
  assert.ok(N.attesi(serie([0, 0, 2, 2]), S.golPartita) > 1); assert.equal(N.previsioni(serie([0, 0, 0, 0, 0])).gol.prossima, 0);
});
test('partite attese e traguardo', () => {
  const ps = Array.from({ length: 52 }, (_, i) => P(new Date(Date.UTC(2026, 11, 30 - i * 7)).toISOString().slice(0, 10), 1));
  assert.ok(Math.abs(N.partiteAttese(ps, [], 2027, O) - 53) <= 1); assert.equal(N.partiteAttese([], [], 2027, O), 0); assert.equal(N.partiteAttese(ps, [], 2026, O), 0);
  const f = pulisciInfortunio({ data: O, tipo: 'x', zona: 'y', stato: 'corso', rientro: '2027-07-02' }); assert.ok(Math.abs(N.partiteAttese(ps, [f], 2027, O) - 27) <= 1);
  const t = N.traguardo(ps, { gol: 50, anno: 2027, partite: 52 }); assert.equal(t.mancano, 50); assert.ok(t.probabilita > 0.55 && t.probabilita < 0.7); assert.equal(N.traguardo(ps, { gol: 10, anno: 2026, partite: 0 }).probabilita, 1);
});
test('anno con infortunio, prima e dopo', () => {
  const f = pulisciInfortunio({ data: '2026-02-01', tipo: 'x', zona: 'y', stato: 'risolto', rientro: '2026-03-01' });
  const ps = [P('2026-01-05', 2, { minuti: 60 }), P('2026-01-12', 2), P('2026-03-01', 0), P('2026-03-08', 0, { minuti: 60 })], a = N.annoIntero(ps, [], [f], '2026', O);
  assert.equal(a.giorniFermo, 28); assert.equal(a.migliore, 'gennaio'); assert.equal(a.peggiore, 'marzo'); vicino(a.ogni60, 1); assert.equal(N.annoIntero([], [], [f], '2025', O).giorniFermo, 0);
  const c = N.primaDopo(ps, f, O); assert.equal(c.prima.gol, 4); assert.equal(c.dopo.partite, 2); assert.equal(N.primaDopo(ps, { ...f, stato: 'corso', rientro: null }, O), null);
});
