// Dai punti trovati sulla foto al rilievo da applicare sulla testa. Calcoli puri.
import { CONTORNO } from './viso-triangoli.js';
export const N = 468; // i 10 punti in più del modello sono le iridi: qui non servono
export const SCALA = 10000;

const meno = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unita = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

// Restituisce x, y (altezza del viso = 1, mento a y = 0), rilievo e quanto è girato il viso, in gradi.
export function raddrizza(punti, w, h) {
  const p = punti.slice(0, N).map(q => [q.x * w, -q.y * h, -q.z * w]);
  const ex = unita(meno(p[263], p[33])), v = meno(p[10], p[152]);
  const ey = unita(v.map((c, i) => c - dot(v, ex) * ex[i])), ez = cross(ex, ey);
  const alt = dot(meno(p[10], p[152]), ey);
  const centro = (dot(p[234], ex) + dot(p[454], ex)) / 2;
  const q = p.map(a => [(dot(a, ex) - centro) / alt, dot(meno(a, p[152]), ey) / alt, dot(a, ez) / alt]);
  // Tolgo la curvatura generale del viso, che è già quella della testa: resta il rilievo di naso, occhi e labbra.
  const base = ([x, y]) => [1, x, y, x * x, y * y];
  const c = minimiQuadrati(q.map(base), q.map(a => a[2]));
  const ril = q.map(a => a[2] - dot(base(a), c));
  return { xy: q.map(a => [a[0], a[1]]), ril, lato: (Math.atan2(ez[0], ez[2]) * 180) / Math.PI, alto: (Math.asin(ez[1]) * 180) / Math.PI };
}
function minimiQuadrati(A, b) {
  const n = A[0].length, M = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => A.reduce((s, r) => s + r[i] * r[j], 0)), A.reduce((s, r, k) => s + r[i] * b[k], 0)]);
  for (let i = 0; i < n; i++) {
    const m = M.slice(i).reduce((k, r, j) => (Math.abs(r[i]) > Math.abs(M[k][i]) ? i + j : k), i);
    [M[i], M[m]] = [M[m], M[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
// Distanza dal contorno del viso: serve a sfumare il bordo.
export function daBordo(xy) {
  const o = CONTORNO.map(i => xy[i]);
  return xy.map(([x, y]) => Math.min(...o.map(([ax, ay], i) => {
    const [bx, by] = o[(i + 1) % o.length], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  })));
}
