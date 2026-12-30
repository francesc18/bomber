import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../js/importa.js';
const T = ['Data', 'Calcio a', 'Gol', 'Assist', 'Gol 1', 'Gol 2', 'Avversario', 'Voto', 'Gialli'];
const imp = (righe, o) => I.partiteDaRighe([T, ...righe], o);

test('date: numero di Excel, testo italiano, ISO, 1904, sbagliate', () => {
  assert.equal(I.leggiData(46373), '2026-12-17'); assert.equal(I.leggiData(46373.8), '2026-12-17'); assert.equal(I.leggiData(46373 - 1462, true), '2026-12-17');
  for (const s of ['17/12/2026', '17-12-26', ' 17.12.2026 ', '2026-12-17', '2026-12-17T00:00:00']) assert.equal(I.leggiData(s), '2026-12-17', s);
  for (const s of ['12/17/2026', '31/02/2026', 'ieri', '', null, 0]) assert.equal(I.leggiData(s), null);
});
test('tutte le voci del menu si rileggono', () => {
  assert.equal(I.VOCI_GOL.length, 18);
  for (const v of I.VOCI_GOL) assert.ok(I.leggiRete(v), v);
  assert.deepEqual(I.leggiRete('Sinistro su punizione'), { con: 'sinistro', come: 'punizione' }); assert.deepEqual(I.leggiRete('Destro'), { con: 'destro', come: 'azione' }); assert.equal(I.leggiRete('ginocchio'), null);
});
test('riga normale, gol non descritti, celle vuote', () => {
  const r = imp([[46373, 'calcio a 11', 3, null, 'Testa', null, ' Virtus ', '7,5'], [], ['1/3/2026', 6, 0]]);
  assert.deepEqual(r.problemi, []); assert.equal(r.partite.length, 2);
  assert.deepEqual(r.partite[0].reti.map(x => x.con), ['testa', 'ignoto', 'ignoto']); assert.equal(r.partite[0].voto, 7.5); assert.equal(r.partite[0].avversario, 'Virtus'); assert.equal(r.partite[1].minuti, null);
});
test('righe sbagliate: segnalate con il numero di riga di Excel', () => {
  const r = imp([['boh', 7, null], ['1/3/2026', 6, 1, 'x'], ['1/3/2026', 6, 1, 0, 'Destro', 'Testa'], ['1/3/2999', 6, 0], ['1/3/2026', 6, 0, 0, null, null, null, 11, 5]]);
  assert.equal(r.partite.length, 0); assert.deepEqual(r.problemi.map(p => p.riga), [2, 3, 4, 5, 6]);
  assert.match(r.problemi[0].testo, /boh.*6, 8 o 11.*manca il numero di gol/); assert.match(r.problemi[2].testo, /1 gol, ma ne hai descritti 2/); assert.match(r.problemi[3].testo, /futuro/);
});
test('reimportare salta le presenti, ma due partite uguali nel file restano due', () => {
  const righe = [['1/3/2026', 6, 1], ['1/3/2026', 6, 2], ['8/3/2026', 6, 0]], a = imp(righe);
  assert.equal(a.partite.length, 3);
  const b = imp(righe, { esistenti: a.partite }); assert.equal(b.partite.length, 0); assert.equal(b.doppie, 3);
  assert.equal(imp(righe, { esistenti: a.partite.slice(0, 1) }).partite.length, 2);
});
test('titoli in un altro ordine, con sinonimi e righe sopra; foglio estraneo', () => {
  const r = I.partiteDaRighe([['Le mie partite'], [], ['Goal', 'Campo', 'data'], [1, 'calcio a 11', '17/12/2025']]);
  assert.equal(r.partite[0].campo, 11); assert.equal(I.partiteDaRighe([['a', 'b']]), null);
});
