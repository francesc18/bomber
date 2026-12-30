import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/stats.js';
const reti = (n, con = 'destro', come = 'azione') => Array.from({ length: n }, () => ({ con, come }));
const P = (data, n = 0, x = {}) => S.pulisciPartita({ id: data + Math.random(), data, campo: 6, reti: reti(n), ...x });

test('totali: medie, doppiette, triplette, rigori e dati facoltativi', () => {
  const t = S.totali([P('2026-01-01', 3, { voto: 8, tiri: 5, specchio: 4 }), P('2026-01-08', 0, { assist: 1, voto: 5.5, rigoriSbagliati: 1 }), P('2026-01-09', 2, { reti: reti(2, 'petto', 'rigore'), minuti: 50 })]);
  assert.equal(t.gol, 5); assert.equal(t.media, 5 / 3); assert.equal(t.mediaAssist, 1 / 3);
  assert.deepEqual([t.doppiette, t.triplette], [2, 1]); // come da definizione: almeno 2, almeno 3
  assert.deepEqual([t.tipi.petto, t.come.rigore, t.rigoriSbagliati], [2, 2, 1]);
  assert.deepEqual([t.minuti, t.tiri], [{ tot: 50, n: 1 }, { tot: 5, n: 1 }]);
  assert.equal(t.votiScritti, 2); assert.equal(t.votoMedio, (8 + 5.5 + 7) / 3); assert.equal(S.totali([]).votoMedio, null);
});
test('filtri: anno solare, mese, campo', () => {
  const ps = [P('2025-12-31'), P('2026-01-01'), P('2026-01-05', 1, { campo: 11 }), P('2026-02-01')];
  assert.equal(S.filtra(ps, { anno: '2026' }).length, 3);
  assert.equal(S.filtra(ps, { anno: '2026', mese: '01' }).length, 2);
  assert.equal(S.filtra(ps, { campo: '11' }).length, 1); assert.equal(S.filtra(ps, {}).length, 4);
  assert.deepEqual(S.anni(ps), ['2026', '2025']);
});
test('perMese attraversa l’anno e tiene i mesi vuoti', () => {
  assert.deepEqual(S.perMese([P('2025-11-02', 1), P('2026-01-02', 2)]).map(x => x.media), [1, null, 2]);
});
test('andamento', () => {
  const s = g => g.map((n, i) => P(`2026-01-${10 + i}`, n));
  assert.deepEqual(S.andamento(s([1, 1])), { stato: 'pochi', mancano: 4 });
  assert.equal(S.andamento(s([0, 0, 0, 1, 1, 1])).stato, 'su');
  assert.equal(S.andamento(s([2, 2, 2, 1, 1, 1])).stato, 'giu');
  assert.equal(S.andamento(s([1, 1, 1, 1, 1, 1])).stato, 'stabile');
});
test('controlla', () => {
  const e = (n, x) => S.controlla({ ...P('2026-01-01', n), ...x });
  assert.equal(e(1, { fatti: 1, subiti: 0, tiri: 2, specchio: 1, minuti: 60 }), null); assert.equal(e(1), null);
  assert.match(e(2, { fatti: 1, subiti: 0 }), /ha fatto 1/); assert.match(e(0, { fatti: 1 }), /tutti e due/);
  assert.match(e(0, { data: '2999-01-01' }), /futuro/); assert.match(e(0, { campo: null }), /calcio a 6/);
  assert.match(e(2, { specchio: 1 }), /almeno 2/); assert.match(e(0, { tiri: 1, specchio: 3 }), /almeno 3/); assert.match(e(0, { minuti: 0 }), /minuti/);
});
test('le partite della prima versione restano leggibili', () => {
  const p = S.pulisciPartita({ id: 'v', data: '2026-01-01', avversario: 'X', gol: { destro: 2, altro: 1 }, assist: 1, fatti: 4, subiti: 0, creata: 5 });
  assert.deepEqual(p.reti.map(r => r.con), ['destro', 'destro', 'altro']); assert.equal(p.reti[0].come, null); assert.equal(p.campo, null); assert.equal(p.assist, 1);
});
test('backup: andata e ritorno, versione 1, rifiuto dei file sbagliati', () => {
  const partite = S.esempi(), profilo = S.pulisciProfilo({ nome: 'Ugo', nascita: '1994-02-28', altezza: 180, foto: 'data:image/jpeg;base64,AAAA' });
  assert.deepEqual(S.leggiBackup(JSON.stringify({ app: 'bomber', versione: 2, partite, profilo })), { partite, profilo, impegni: undefined, infortuni: undefined });
  assert.equal(S.leggiBackup('{"app":"bomber","versione":1,"partite":[{"data":"2026-02-01","gol":{"testa":1}}]}').partite[0].reti[0].con, 'testa');
  for (const j of ['x', '{}', 'null', '{"app":"bomber","versione":1,"partite":[{"data":"2026-02-31","gol":{}}]}', '{"app":"bomber","versione":4,"partite":[]}', '{"app":"bomber","versione":2,"partite":[{"data":"2026-02-01","reti":[{"con":"x"}]}]}'])
    assert.throws(() => S.leggiBackup(j));
  assert.equal(S.pulisciProfilo({ foto: 'javascript:x' }).foto, null); assert.equal(S.pulisciProfilo({ altezza: 999, nascita: '2999-01-01' }).altezza, null);
});
test('età', () => { const d = new Date(2026, 5, 10); assert.equal(S.eta('2000-06-10', d), 26); assert.equal(S.eta('2000-06-11', d), 25); });
test('gli esempi sono partite valide', () => { for (const p of S.esempi()) assert.equal(S.controlla(p), null); });

test('voto deciso dall’app', () => {
  const v = (come, o = {}) => S.votoApp({ reti: come.map(c => ({ con: 'destro', come: c })), assist: 0, rigoriSbagliati: 0, gialli: 0, rossi: 0, ...o });
  assert.equal(v([]), 6); assert.equal(v(['azione', null]), 8); assert.equal(v(['punizione', 'rigore', 'rovesciata']), 9.5); assert.equal(v([], { assist: 1, gialli: 1 }), 6);
  assert.equal(v(['azione'], { rossi: 1, rigoriSbagliati: 1 }), 4.5); assert.equal(v(Array(9).fill('azione')), 10); assert.equal(v([], { rigoriSbagliati: 9 }), 1);
  assert.equal(S.votoDi({ voto: 5, reti: [] }), 5); for (const p of S.esempi()) assert.equal(p.voto, null);
});

test('partite non ancora in un backup: gli esempi non contano', () => {
  assert.equal(S.daSalvare({ partite: [{ id: 'a' }, { id: 'b' }, { id: 'c', esempio: true }], salvate: ['a'] }), 1);
  assert.equal(S.daSalvare({ partite: [{ id: 'a' }], salvate: ['a', 'z'] }), 0);
});
