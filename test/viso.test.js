import test from 'node:test';
import assert from 'node:assert/strict';
import { raddrizza, daBordo, N } from '../js/viso-geometria.js';
import { TRIANGOLI, CONTORNO } from '../js/viso-triangoli.js';
import { pulisciProfilo } from '../js/stats.js';

// Un viso finto: punti sparsi su un ellissoide, con naso sporgente, girato di un angolo noto.
function finto(gradi) {
  const p = Array.from({ length: N }, (_, i) => { const r = Math.sqrt(i / N) * 0.9, f = i * 2.4, x = r * Math.cos(f) * 0.38, y = r * Math.sin(f) * 0.5; return [x, y, Math.sqrt(0.3 - x * x - y * y)]; });
  Object.assign(p, { 10: [0, 0.5, 0.2], 152: [0, -0.5, 0.2], 33: [-0.2, 0.15, 0.4], 263: [0.2, 0.15, 0.4], 234: [-0.38, 0, 0.1], 454: [0.38, 0, 0.1], 1: [0, 0, 0.8] });
  const a = (gradi * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return p.map(([x, y, z]) => ({ x: 0.5 + (x * c + z * s) * 0.4, y: 0.5 - y * 0.4 * 2, z: -(z * c - x * s) * 0.4 }));
}
test('raddrizza: misura l’angolo e dà la stessa forma da viso dritto o girato', () => {
  const a = raddrizza(finto(0), 1000, 500), b = raddrizza(finto(20), 1000, 500);
  assert.ok(Math.abs(a.lato) < 0.01); assert.ok(Math.abs(b.lato - 20) < 0.01);
  for (let i = 0; i < N; i++) { assert.ok(Math.abs(a.xy[i][0] - b.xy[i][0]) < 1e-6); assert.ok(Math.abs(a.ril[i] - b.ril[i]) < 1e-6); }
  assert.ok(Math.abs(a.xy[10][1] - 1) < 1e-9); assert.ok(a.ril[1] > 0.2);
});
test('contorno e triangoli', () => {
  assert.equal(TRIANGOLI.length, 898 * 3); assert.ok(TRIANGOLI.every(i => i < N));
  const d = daBordo(raddrizza(finto(0), 1000, 500).xy); for (const i of CONTORNO) assert.ok(d[i] < 1e-9);
});
test('viso rovinato nel backup: scartato, il resto resta', () => {
  const ok = { foto: 'data:image/jpeg;base64,AA==', punti: Array(2340).fill(1), pelle: '#aabbcc' };
  assert.deepEqual(pulisciProfilo({ viso: ok }).viso, ok);
  for (const v of [{ ...ok, punti: [1] }, { ...ok, pelle: 'red' }, { ...ok, foto: 'http://x' }, 3]) assert.equal(pulisciProfilo({ nome: 'A', viso: v }).viso, null);
});
