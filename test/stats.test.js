import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/stats.js';
const P = (data, destro = 0, x = {}) => S.pulisciPartita({ id: data + Math.random(), data, gol: { destro }, ...x });

test('totali e media contano anche le partite senza gol', () => {
  const t = S.totali([P('2026-01-01', 3), P('2026-01-08')]);
  assert.equal(t.gol, 3); assert.equal(t.media, 1.5);
});
test('stagione cambia il 1° luglio', () => {
  assert.equal(S.stagione('2026-06-30'), '2025/26');
  assert.equal(S.stagione('2026-07-01'), '2026/27');
  assert.equal(S.stagione('1999-08-01'), '1999/00');
});
test('perMese attraversa l’anno e tiene i mesi vuoti', () => {
  const m = S.perMese([P('2025-11-02', 1), P('2026-01-02', 2)]);
  assert.deepEqual(m.map(x => x.media), [1, null, 2]);
});
test('andamento', () => {
  const s = g => g.map((n, i) => P(`2026-01-${10 + i}`, n));
  assert.deepEqual(S.andamento(s([1, 1])), { stato: 'pochi', mancano: 4 });
  assert.equal(S.andamento(s([0, 0, 0, 1, 1, 1])).stato, 'su');
  assert.equal(S.andamento(s([2, 2, 2, 1, 1, 1])).stato, 'giu');
  assert.equal(S.andamento(s([1, 1, 1, 1, 1, 1])).stato, 'stabile');
  assert.equal(S.andamento(s(Array(12).fill(1))).n, 5);
});
test('controlla', () => {
  assert.equal(S.controlla(P('2026-01-01', 1, { fatti: 1, subiti: 0 })), null);
  assert.equal(S.controlla(P('2026-01-01', 1)), null);
  assert.match(S.controlla(P('2026-01-01', 2, { fatti: 1, subiti: 0 })), /ha fatto 1/);
  assert.match(S.controlla({ ...P('2026-01-01'), fatti: 1 }), /tutti e due/);
  assert.match(S.controlla(P('2999-01-01')), /futuro/);
});
test('backup: andata e ritorno, e rifiuto dei file sbagliati', () => {
  const partite = S.esempi(), profilo = S.pulisciProfilo({ nome: 'Ugo', foto: 'data:image/jpeg;base64,AAAA' });
  assert.deepEqual(S.leggiBackup(JSON.stringify({ app: 'bomber', versione: 1, partite, profilo })), { partite, profilo });
  for (const j of ['x', '{}', 'null', '{"app":"bomber","versione":1,"partite":[{"data":"2026-02-31","gol":{}}]}', '{"app":"bomber","versione":2,"partite":[]}'])
    assert.throws(() => S.leggiBackup(j));
  assert.equal(S.pulisciProfilo({ foto: 'javascript:x' }).foto, null);
});
test('gli esempi sono partite valide', () => { for (const p of S.esempi()) assert.equal(S.controlla(p), null); });
