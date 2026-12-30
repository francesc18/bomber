// L'omino 3D, costruito con forme semplici. Guarda verso +z, quindi il suo destro è a -x.
import * as THREE from '../vendor/three.module.js';
import { TRIANGOLI } from './viso-triangoli.js';
import { daBordo, N, SCALA } from './viso-geometria.js';

const GIALLO = new THREE.Color('#ffb81f');
const CORPO = { magro: 0.88, medio: 1, robusto: 1.16 };

export function creaOmino(canvas, { onTocco, onDisegno }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9db8e8, 2.1));
  const sole = new THREE.DirectionalLight(0xfff4e0, 2.4);
  sole.position.set(-2.5, 5, 4);
  sole.castShadow = true;
  sole.shadow.mapSize.set(1024, 1024);
  sole.shadow.normalBias = 0.03;
  Object.assign(sole.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -2 });
  scene.add(sole);

  // Il piedistallo resta fermo: gira solo il giocatore.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0xffd21f, roughness: 0.6 }));
  base.position.y = -0.06;
  base.receiveShadow = true;
  scene.add(base);

  const perno = new THREE.Group();
  scene.add(perno);
  let zone = {}, ancore = {}, scelta = null, yaw = 0.35, vel = 0, meta = null, chiesto = false, ultimo = 0;

  function libera(g) {
    g.traverse(o => {
      o.geometry?.dispose();
      if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
    });
    g.clear();
  }

  function costruisci(a, numero, nome, viso, immagine) {
    // Con il viso dalla foto, la pelle prende il colore della foto e la barba è già lì.
    if (viso) a = { ...a, pelle: viso.pelle, barba: 'nessuna' };
    libera(perno);
    zone = { testa: [], destro: [], sinistro: [], altro: [] };
    const k = CORPO[a.corpo];
    const mat = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });
    const add = (zona, geo, m, x, y, z, padre = perno) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      o.userData.zona = zona;
      zone[zona].push(o);
      padre.add(o);
      return o;
    };
    // Un arto tra due punti, con raggi diversi alle estremità.
    const arto = (zona, m, p, q, r1, r2) => {
      const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A);
      const o = add(zona, new THREE.CylinderGeometry(r2, r1, d.length(), 24), m, 0, 0, 0);
      o.position.copy(A).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      add(zona, new THREE.SphereGeometry(r2, 24, 16), m, ...q);
      return o;
    };
    const c1 = a.colore1, c2 = a.colore2;

    // Gambe: calzoncini, coscia, calzettone, scarpino.
    for (const [zona, s] of [['destro', -1], ['sinistro', 1]]) {
      const x = 0.17 * k * s;
      arto(zona, mat(a.pelle), [x * 1.1, 0.5, 0], [x, 0.95, 0], 0.085 * k, 0.13 * k);
      arto(zona, mat(c1), [x * 1.2, 0.12, 0], [x * 1.1, 0.5, 0.005], 0.07 * k, 0.1 * k);
      const risvolto = add(zona, new THREE.TorusGeometry(0.093 * k, 0.022, 12, 32), mat(c2), x * 1.1, 0.49, 0);
      risvolto.rotation.x = Math.PI / 2;
      const sc = add(zona, new THREE.SphereGeometry(0.115, 24, 16), mat('#15151c', 0.35), x * 1.25, 0.085, 0.07);
      sc.scale.set(0.8, 0.68, 1.6);
      const suola = add(zona, new THREE.SphereGeometry(0.115, 24, 12), mat('#ffffff', 0.5), x * 1.25, 0.045, 0.07);
      suola.scale.set(0.84, 0.36, 1.64);
      add(zona, new THREE.CylinderGeometry(0.17 * k, 0.185 * k, 0.32, 28), mat(c2), x * 1.02, 0.88, 0);
    }

    // Busto: un profilo ruotato, con maglia disegnata sopra.
    const prof = [[0.27, 0], [0.285, 0.05], [0.275, 0.25], [0.315, 0.5], [0.3, 0.6], [0.2, 0.69], [0.1, 0.73]];
    const curva = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r * k, y)));
    const busto = add('altro', new THREE.LatheGeometry(curva.getSpacedPoints(36), 48),
      new THREE.MeshStandardMaterial({ map: maglia(a, numero, nome), roughness: 0.8, side: THREE.DoubleSide }), 0, 0.98, 0);
    busto.scale.z = 0.72;
    for (const s of [-1, 1]) {
      const m = mat(a.maglia === 'strisce' ? c2 : c1), p = mat(a.pelle);
      arto('altro', m, [s * 0.4 * k, 1.36, 0], [s * 0.27 * k, 1.57, 0], 0.105, 0.115);
      arto('altro', p, [s * 0.455 * k, 1.13, 0.03], [s * 0.4 * k, 1.36, 0], 0.062, 0.075);
      arto('altro', p, [s * 0.44 * k, 0.94, 0.12], [s * 0.455 * k, 1.13, 0.03], 0.05, 0.062);
      add('altro', new THREE.SphereGeometry(0.078, 20, 16), p, s * 0.44 * k, 0.9, 0.14).scale.set(0.8, 1.1, 1);
    }
    const colletto = add('altro', new THREE.TorusGeometry(0.115, 0.026, 12, 32), mat(c2), 0, 1.69, 0);
    colletto.rotation.x = Math.PI / 2;

    // Testa, un po' più grande del vero come nelle statuine.
    const t = new THREE.Group();
    t.position.set(0, 2.02, 0.01);
    perno.add(t);
    const pelle = mat(a.pelle, 0.65), pelo = mat(a.coloreCapelli, 0.95);
    add('testa', new THREE.CylinderGeometry(0.095, 0.11, 0.2, 24), pelle, 0, -0.31, -0.01, t);
    if (viso) {
      add('testa', testaVera(), pelle, 0, 0, 0, t);
      const m = add('testa', maschera(viso), new THREE.MeshStandardMaterial({ map: immagine, roughness: 0.75, vertexColors: true, transparent: true, side: THREE.DoubleSide }), 0, 0, 0, t);
      m.castShadow = false;
    } else {
      add('testa', new THREE.SphereGeometry(0.27, 40, 32), pelle, 0, 0, 0, t).scale.set(0.93, 1.1, 0.97);
      add('testa', new THREE.SphereGeometry(0.045, 20, 16), pelle, 0, -0.03, 0.27, t).scale.set(0.8, 1, 1);
    }
    for (const s of [-1, 1]) {
      add('testa', new THREE.SphereGeometry(0.06, 16, 12), pelle, s * 0.25, -0.02, 0, t).scale.set(0.5, 1, 0.8);
      if (viso) continue;
      add('testa', new THREE.SphereGeometry(0.043, 20, 16), mat('#ffffff', 0.3), s * 0.095, 0.045, 0.222, t).scale.set(1, 1.1, 0.6);
      add('testa', new THREE.SphereGeometry(0.024, 16, 12), mat('#1b1412', 0.2), s * 0.092, 0.043, 0.245, t).scale.z = 0.5;
      const sop = add('testa', new THREE.CapsuleGeometry(0.013, 0.065, 6, 12), a.capelli === 'nessuno' ? mat('#4a3528') : pelo, s * 0.098, 0.118, 0.232, t);
      sop.rotation.set(0.2, 0, Math.PI / 2 - s * 0.14);
    }
    if (!viso) {
      const bocca = add('testa', new THREE.TorusGeometry(0.07, 0.011, 8, 24, Math.PI * 0.8), mat('#8c3a35'), 0, -0.075, 0.236, t);
      bocca.rotation.set(-0.25, 0, Math.PI * 1.1);
    }

    const calotta = (r, ang, incl, sy = 1.1) => {
      const o = add('testa', new THREE.SphereGeometry(r, 40, 24, 0, Math.PI * 2, 0, ang), pelo, 0, 0.012, -0.012, t);
      pelo.side = THREE.DoubleSide;
      o.scale.set(0.95, sy, 1);
      o.rotation.x = incl;
      return o;
    };
    if (a.capelli === 'rasati') calotta(0.276, 1.42, -0.42);
    if (a.capelli === 'corti') {
      calotta(0.292, 1.5, -0.45);
      const ciuffo = add('testa', new THREE.SphereGeometry(0.14, 24, 16), pelo, 0.02, 0.245, 0.12, t);
      ciuffo.scale.set(1.35, 0.55, 0.9);
      ciuffo.rotation.z = -0.12;
    }
    if (a.capelli === 'ricci') {
      calotta(0.285, 1.5, -0.45);
      // Riccioli distribuiti in modo regolare sulla parte alta e dietro.
      for (let i = 0; i < 150; i++) {
        const y = 1 - (i / 149) * 1.35, r = Math.sqrt(1 - y * y), f = i * 2.39996;
        const z = Math.sin(f) * r, x = Math.cos(f) * r;
        if (z > 0.1 && y < 0.62) continue;
        if (z > -0.25 && y < 0.12) continue;
        add('testa', new THREE.SphereGeometry(0.06, 10, 8), pelo, x * 0.275, y * 0.315, z * 0.285, t);
      }
    }
    if (a.capelli === 'lunghi') {
      calotta(0.295, 1.5, -0.42);
      const dietro = add('testa', new THREE.CylinderGeometry(0.283, 0.22, 0.42, 36, 1, true, Math.PI * 0.56, Math.PI * 0.88), pelo, 0, -0.13, -0.012, t);
      dietro.scale.x = 0.97;
    }
    if (a.barba !== 'nessuna') {
      const piena = a.barba === 'piena';
      // Un pezzo di guscio poco fuori dal viso, sotto la bocca. phi = 90° è davanti.
      const w = piena ? Math.PI * 1.05 : Math.PI * 0.26;
      const b = add('testa', new THREE.SphereGeometry(0.281, 40, 16, Math.PI / 2 - w / 2, w, piena ? 1.98 : 2.1, piena ? 0.95 : 0.6), pelo, 0, 0, 0, t);
      b.scale.set(0.93, 1.1, 0.97);
      const baffi = add('testa', new THREE.CapsuleGeometry(0.016, 0.1, 6, 12), pelo, 0, -0.082, 0.262, t);
      baffi.rotation.z = Math.PI / 2;
      pelo.side = THREE.DoubleSide;
    }

    // Pallone accanto al piede destro.
    const palla = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), new THREE.MeshStandardMaterial({ map: pallone(), roughness: 0.5 }));
    palla.position.set(-0.5, 0.15, 0.42);
    palla.castShadow = true;
    perno.add(palla);

    ancore = {
      testa: new THREE.Vector3(0, 2.36, 0), altro: new THREE.Vector3(0, 1.42, 0.2),
      destro: new THREE.Vector3(-0.2 * k, 0.62, 0.1), sinistro: new THREE.Vector3(0.2 * k, 0.62, 0.1),
    };
    evidenzia(scelta);
  }

  function evidenzia(z) {
    scelta = z;
    for (const [id, os] of Object.entries(zone)) for (const o of os) {
      const m = o.material, acceso = id === z;
      if (m.map) { m.emissive.set(acceso ? '#ffb300' : '#000000'); m.emissiveIntensity = 0.42; continue; }
      m.userData.base ??= m.color.clone();
      m.color.copy(m.userData.base);
      if (acceso) m.color.lerp(GIALLO, 0.6);
    }
    chiedi();
  }

  function misura() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Il giocatore deve starci sia in altezza sia in larghezza.
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const d = Math.max(1.5 / tan, 1.15 / (tan * camera.aspect));
    camera.position.set(0, 1.55, d);
    camera.lookAt(0, 1.1, 0);
    camera.updateProjectionMatrix();
    chiedi();
  }

  const v = new THREE.Vector3();
  function disegna(ora) {
    chiesto = false;
    const dt = Math.min((ora - ultimo) / 1000, 0.05);
    ultimo = ora;
    if (meta !== null) {
      yaw += (meta - yaw) * Math.min(1, dt * 9);
      if (Math.abs(meta - yaw) < 0.005) { yaw = meta; meta = null; }
    } else if (!giu && Math.abs(vel) > 0.02) {
      yaw += vel * dt;
      vel *= Math.exp(-3.5 * dt);
    } else if (!giu) vel = 0;
    perno.rotation.y = yaw;
    renderer.render(scene, camera);
    if (scelta && ancore[scelta]) {
      v.copy(ancore[scelta]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).project(camera);
      onDisegno({ x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight });
    }
    if (meta !== null || (!giu && vel)) chiedi();
  }
  function chiedi() {
    if (chiesto) return;
    chiesto = true;
    requestAnimationFrame(disegna);
  }

  // Trascini in orizzontale per girarlo; in verticale la pagina scorre normalmente.
  let giu = null;
  canvas.addEventListener('pointerdown', e => {
    giu = { x: e.clientX, y: e.clientY, ux: e.clientX, t: e.timeStamp, mosso: false };
    meta = null; vel = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!giu) return;
    if (Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 8) giu.mosso = true;
    if (!giu.mosso) return;
    const dx = (e.clientX - giu.ux) * 0.012, dt = Math.max(e.timeStamp - giu.t, 1) / 1000;
    yaw += dx;
    vel = Math.max(-9, Math.min(9, vel * 0.6 + (dx / dt) * 0.4));
    giu.ux = e.clientX; giu.t = e.timeStamp;
    chiedi();
  });
  const raggio = new THREE.Raycaster();
  canvas.addEventListener('pointerup', e => {
    const g = giu;
    giu = null;
    if (!g) return;
    if (e.timeStamp - g.t > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) vel = 0;
    if (!g.mosso) {
      const r = canvas.getBoundingClientRect();
      raggio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const colpo = raggio.intersectObjects(perno.children, true).find(h => h.object.userData.zona);
      if (colpo) onTocco(colpo.object.userData.zona);
    }
    chiedi();
  });
  canvas.addEventListener('pointercancel', () => { giu = null; vel = 0; });
  canvas.addEventListener('keydown', e => {
    const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!s) return;
    e.preventDefault();
    vel = 0; meta = null; yaw += s * 0.25;
    chiedi();
  });
  canvas.addEventListener('webglcontextrestored', () => chiedi());

  const osserva = new ResizeObserver(misura);
  osserva.observe(canvas);

  return {
    costruisci, evidenzia,
    // Torna di fronte, dal giro più vicino.
    fronte() {
      const f = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
      vel = 0;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) yaw = f; else meta = f;
      ultimo = performance.now();
      chiedi();
    },
    gira(a) { yaw = a; vel = 0; meta = null; chiedi(); },
  };
}

// Testa per il viso dalla foto: sotto è più squadrata di una sfera, così c'è una mandibola.
const T = { a: 0.25, su: 0.295, giu: 0.325, c: 0.262 };
const sezione = y => { const n = y < 0 ? 2.7 : 2; return Math.max(0, 1 - Math.abs(y / (y < 0 ? T.giu : T.su)) ** n) ** (1 / n); };
// Quanto rientra la testa sotto la maschera (altrimenti coprirebbe le orbite degli occhi).
const rientro = (x, y) => 0.055 * Math.max(0, Math.min(1, (1 - Math.hypot(x / 0.165, (y + 0.05) / 0.215)) / 0.22));
function testaVera() {
  const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i), y = v * (v < 0 ? T.giu : T.su), r = Math.hypot(p.getX(i), p.getZ(i)) || 1, s = sezione(y);
    const x = (p.getX(i) / r) * s * T.a, z = (p.getZ(i) / r) * s * T.c;
    p.setXYZ(i, x, y, z > 0 ? z - rientro(x, y) : z);
  }
  g.computeVertexNormals();
  return g;
}
// Il viso è una maschera appoggiata sulla testa, con il suo rilievo e il bordo sfumato.
function maschera(viso) {
  const H = 0.5, MENTO = -0.3, v = i => viso.punti[i] / SCALA;
  const xy = Array.from({ length: N }, (_, i) => [v(i * 5), v(i * 5 + 1)]), bordo = daBordo(xy);
  const pos = [], uv = [], col = [];
  for (let i = 0; i < N; i++) {
    const y = MENTO + xy[i][1] * H, s = sezione(y);
    const x = Math.max(-0.985 * T.a * s, Math.min(0.985 * T.a * s, xy[i][0] * H));
    const f = Math.min(1, bordo[i] / 0.09), w = f * f * (3 - 2 * f);
    pos.push(x, y, T.c * Math.sqrt(Math.max(0, s * s - (x / T.a) ** 2)) + 0.006 + Math.max(-0.7 * rientro(x, y), v(i * 5 + 2) * H * w));
    uv.push(v(i * 5 + 3), 1 - v(i * 5 + 4));
    col.push(1, 1, 1, Math.min(1, bordo[i] / 0.07));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(TRIANGOLI);
  g.computeVertexNormals();
  return g;
}
export async function caricaImmagine(src) {
  const t = await new THREE.TextureLoader().loadAsync(src);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tela(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
// Nel busto l'angolo 0 è davanti (+z) e cresce verso +x: il davanti è ai bordi, la schiena al centro.
function maglia(a, numero, nome) {
  const [c, x] = tela(2048, 1024);
  x.fillStyle = a.colore1;
  x.fillRect(0, 0, 2048, 1024);
  x.fillStyle = a.colore2;
  if (a.maglia === 'strisce') for (let i = 0; i < 16; i += 2) x.fillRect(i * 128 + 64, 0, 128, 1024);
  if (a.maglia === 'banda') x.fillRect(0, 400, 2048, 170);
  const testo = contrasto(a.colore1);
  const scrivi = (s, px, y, dim, max) => {
    x.font = `800 ${dim}px "Barlow Condensed", sans-serif`;
    x.textAlign = 'center';
    x.lineJoin = 'round';
    x.lineWidth = dim * 0.16;
    x.strokeStyle = a.colore1;
    if (a.maglia !== 'unita') x.strokeText(s, px, y, max);
    x.fillStyle = testo;
    x.fillText(s, px, y, max);
  };
  scrivi(String(numero), 1024, 790, 470, 520);
  if (nome) scrivi(nome.toUpperCase(), 1024, 350, 120, 520);
  scrivi(String(numero), 0, 640, 200, 260);
  scrivi(String(numero), 2048, 640, 200, 260);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
export function contrasto(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 150 ? '#15151c' : '#ffffff';
}
function pallone() {
  // Colora ogni punto della sfera in base alla distanza dai 12 vertici di un icosaedro.
  const F = (1 + Math.sqrt(5)) / 2, n = Math.hypot(1, F), vs = [];
  for (const s of [-1, 1]) for (const u of [-F, F]) vs.push([0, s / n, u / n], [s / n, u / n, 0], [u / n, 0, s / n]);
  const [c, x] = tela(512, 256), img = x.createImageData(512, 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) {
    const f = (i / 512) * Math.PI * 2, t = (j / 256) * Math.PI;
    const p = [-Math.cos(f) * Math.sin(t), Math.cos(t), Math.sin(f) * Math.sin(t)];
    const m = Math.max(...vs.map(q => q[0] * p[0] + q[1] * p[1] + q[2] * p[2]));
    const g = m > 0.93 ? 24 : 250, k = (j * 512 + i) * 4;
    img.data.set([g, g, g + 4, 255], k);
  }
  x.putImageData(img, 0, 0);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
