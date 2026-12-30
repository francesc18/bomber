// Trova il viso in una foto e prepara i dati per l'omino. Tutto avviene sul dispositivo.
import { FaceLandmarker } from '../vendor/mediapipe/vision_bundle.js';
import { raddrizza, N, SCALA } from './viso-geometria.js';

const url = f => new URL('../vendor/mediapipe/' + f, import.meta.url).href;
const LATO = 384;
export class ErroreViso extends Error {}
let pronto;
function modello() {
  pronto ??= FaceLandmarker.createFromOptions(
    { wasmLoaderPath: url('vision_wasm_internal.js'), wasmBinaryPath: url('vision_wasm_internal.wasm') },
    { baseOptions: { modelAssetPath: url('face_landmarker.task') }, runningMode: 'IMAGE', numFaces: 5 },
  ).catch(e => { pronto = null; throw e; });
  return pronto;
}

export async function preparaViso(src) {
  const m = await modello();
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch { throw new ErroreViso('Non riesco a leggere questa immagine. Prova con una foto JPG o PNG.'); }
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = tela(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, c.width, c.height);

  const facce = m.detect(c).faceLandmarks;
  if (!facce.length) throw new ErroreViso('Non trovo un viso in questa foto. Provane una di fronte, con il viso grande e ben illuminato.');
  const estremi = f => {
    const xs = f.map(p => p.x * c.width), ys = f.map(p => p.y * c.height);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  // Se ci sono più persone vale il viso più grande.
  const f = facce.map(p => ({ p, e: estremi(p) })).sort((a, b) => (b.e.x1 - b.e.x0) * (b.e.y1 - b.e.y0) - (a.e.x1 - a.e.x0) * (a.e.y1 - a.e.y0))[0];
  const { x0, x1, y0, y1 } = f.e;
  if (y1 - y0 < 90) throw new ErroreViso('Il viso è troppo piccolo in questa foto. Provane una più da vicino.');
  const g = raddrizza(f.p, c.width, c.height);
  if (Math.abs(g.lato) > 28 || Math.abs(g.alto) > 32) throw new ErroreViso('Il viso è troppo girato. Prova con una foto in cui guardi dritto davanti a te.');

  const l = Math.max(x1 - x0, y1 - y0) * 1.06, ox = (x0 + x1 - l) / 2, oy = (y0 + y1 - l) / 2;
  const t = tela(LATO, LATO), y = t.getContext('2d');
  y.fillStyle = pelle(x, f.p, c);
  y.fillRect(0, 0, LATO, LATO);
  y.imageSmoothingQuality = 'high';
  y.drawImage(c, ox, oy, l, l, 0, 0, LATO, LATO);
  const q = v => Math.round(v * SCALA);
  const punti = [];
  for (let i = 0; i < N; i++) punti.push(q(g.xy[i][0]), q(g.xy[i][1]), q(g.ril[i]), q((f.p[i].x * c.width - ox) / l), q((f.p[i].y * c.height - oy) / l));
  return { foto: t.toDataURL('image/jpeg', 0.88), punti, pelle: pelle(x, f.p, c), piu: facce.length > 1 };
}
function tela(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = Math.max(1, h);
  return c;
}
// Colore della pelle: la mediana presa su guance e fronte, così un riflesso o un neo non contano.
function pelle(x, p, c) {
  const col = [[], [], []];
  for (const i of [50, 280, 205, 425, 101, 330, 151, 108, 337, 117, 346]) {
    const d = x.getImageData(Math.max(0, Math.min(c.width - 5, Math.round(p[i].x * c.width) - 2)), Math.max(0, Math.min(c.height - 5, Math.round(p[i].y * c.height) - 2)), 5, 5).data;
    for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) col[j].push(d[k + j]);
  }
  return '#' + col.map(v => v.sort((a, b) => a - b)[v.length >> 1].toString(16).padStart(2, '0')).join('');
}
