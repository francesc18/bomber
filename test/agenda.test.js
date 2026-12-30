import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/agenda.js';
import * as S from '../js/stats.js';
const O = '2026-12-30', F = o => A.pulisciInfortunio({ data: '2026-12-10', tipo: 'Stiramento', zona: 'Coscia', stato: 'corso', ...o });

test('periodo fermo: dal giorno dell’infortunio al giorno prima del rientro', () => {
  const r = [F({ stato: 'risolto', rientro: '2026-12-20' })];
  assert.deepEqual(['2026-12-09', '2026-12-10', '2026-12-19', '2026-12-20'].map(d => !!A.fermo(r, d, O)), [false, true, true, false]);
  assert.ok(A.fermo([F()], '2027-03-01', O)); assert.equal(A.fermo([F({ rientro: '2027-01-10' })], '2027-01-10', O), null);
  assert.ok(A.fermo([F({ rientro: '2026-12-20' })], '2026-12-29', O), 'rientro previsto passato ma non risolto');
  assert.equal(A.giorniFermo(r[0], O), 10); assert.equal(A.giorniFermo(F(), O), 20); assert.equal(A.giorniFermo(F({ rientro: '2027-02-01' }), O), 20);
});
test('situazione degli impegni', () => {
  const i = o => A.pulisciImpegno({ data: '2026-12-15', campo: 8, ...o });
  assert.equal(A.situazione(i(), [F()], O), 'forse'); assert.equal(A.situazione(i({ saltata: true }), [], O), 'saltata');
  assert.equal(A.situazione(i(), [], O), 'completa'); assert.equal(A.situazione(i({ data: O }), [], O), 'futura');
});
test('controlli infortunio', () => {
  const c = o => A.controllaInfortunio({ data: '2026-12-10', tipo: 'x', zona: 'y', stato: 'corso', sedute: null, rientro: null, ...o }, O);
  assert.equal(c({}), null); assert.match(c({ data: '2027-01-01' }), /futuro/); assert.match(c({ stato: 'risolto' }), /rientro/); assert.match(c({ stato: 'risolto', rientro: '2027-01-05' }), /futuro/);
  assert.match(c({ rientro: '2026-12-01' }), /prima/); assert.match(c({ zona: '' }), /zona/); assert.match(c({ sedute: 1.5 }), /sedute/);
});
test('griglia da lunedì', () => {
  const g = A.griglia(2026, 12); assert.equal(g.length % 7, 0); assert.equal(g.indexOf('2026-12-01'), 1); assert.equal(g.filter(Boolean).length, 31); assert.equal(A.griglia(2028, 2).filter(Boolean).length, 29);
});
test('file per il calendario', () => {
  const t = A.creaIcs(A.pulisciImpegno({ id: 'a', data: '2026-12-31', ora: '20:30', campo: 6, avversario: 'Real, Città; più lungo è il nome meglio', luogo: 'Campo è '.repeat(7) }));
  assert.match(t, /DTSTART:20261231T203000\r\n/); assert.match(t.replace(/\r\n /g, ''), /contro Real\\, Città\\; più/); for (const r of t.split('\r\n')) assert.ok(new TextEncoder().encode(r).length <= 75, r);
  assert.match(A.creaIcs(A.pulisciImpegno({ data: '2026-12-31', campo: 6 })), /VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
});
test('area, punti e tiri divisi', () => {
  assert.ok(S.dentroArea({ x: 0.5, y: 0.1 })); assert.ok(!S.dentroArea({ x: 0.5, y: 0.2 })); assert.ok(!S.dentroArea({ x: 0.1, y: 0.1 }));
  const p = S.pulisciPartita({ data: '2026-12-01', campo: 6, reti: [{ con: 'destro', come: 'azione', da: { x: 0.5, y: 0.3 } }], assist: 1, assistDa: [{ x: 2, y: 0 }, { x: 0.1, y: 0.1 }], tiri: 3, tiriDentro: 2, tiriFuori: 1, km: 5.26, posizioni: ['att', 'boh'] });
  assert.deepEqual(p.assistDa, [null]); assert.equal(p.km, 5.3); assert.deepEqual(p.posizioni, ['att']); assert.equal(S.controlla(p), null);
  assert.match(S.controlla({ ...p, tiriDentro: 3, tiriFuori: 0 }), /fuori/); assert.equal(S.pulisciPartita({ ...p, tiri: 9 }).tiriDentro, null);
});
test('esempi validi, backup nuovo e vecchi', () => {
  const ps = S.esempi(), a = A.esempiAgenda(); for (const p of ps) assert.equal(S.controlla(p), null, p.id);
  assert.equal(a.impegni.length, 4); assert.ok(A.fermo(a.infortuni, a.impegni[0].data)); assert.ok(!ps.some(p => A.fermo(a.infortuni, p.data)));
  const b = S.leggiBackup(JSON.stringify({ app: 'bomber', versione: 3, partite: ps, ...a })); assert.deepEqual(A.pulisciAgenda(b), a);
  assert.deepEqual(A.pulisciAgenda(S.leggiBackup(JSON.stringify({ app: 'bomber', versione: 2, partite: [] }))), { impegni: [], infortuni: [] });
});
