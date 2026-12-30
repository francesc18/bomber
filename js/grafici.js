// Grafici in SVG, disegnati alla larghezza reale del contenitore.
import { TIPI, perMese, totali } from './stats.js';

const NS = 'http://www.w3.org/2000/svg';
const num = (n, d = 1) => n.toLocaleString('it-IT', { maximumFractionDigits: d });
const quanti = (n, uno, piu) => `${n} ${n === 1 ? uno : piu}`;

export function el(tag, attr = {}, testo) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
  if (testo !== undefined) e.textContent = testo;
  return e;
}
const colore = id => `var(--c-${id})`;

function scala(max, intero) {
  const passi = intero ? [1, 2, 5, 10, 20, 50, 100, 200, 500] : [0.25, 0.5, 1, 2, 5, 10, 20, 50];
  const p = passi.find(s => max / s <= 4) ?? 1000;
  return { p, cima: Math.max(p, Math.ceil(max / p - 1e-9) * p) };
}

export function disegna(svg, lettura, ps, tipo) {
  svg.replaceChildren();
  lettura.textContent = '';
  if (!ps.length) return;
  if (tipo === 'torta') return torta(svg, lettura, ps);

  const mesi = perMese(ps), linee = tipo === 'linee';
  const W = svg.clientWidth, H = 230, sx = 36, dx = 10, su = 22, giu = 26;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('height', H);
  const val = m => (linee ? m.media ?? 0 : m.gol);
  const { p, cima } = scala(Math.max(...mesi.map(val)), !linee);
  const passo = (W - sx - dx) / mesi.length;
  const X = i => sx + passo * (i + 0.5), Y = v => H - giu - (v / cima) * (H - giu - su);

  for (let v = 0; v <= cima + 1e-9; v += p) {
    svg.append(el('line', { x1: sx, x2: W - dx, y1: Y(v), y2: Y(v), class: v ? 'griglia' : 'asse' }));
    svg.append(el('text', { x: sx - 8, y: Y(v) + 4, 'text-anchor': 'end' }, num(v, 2)));
  }
  // Un'etichetta ogni tanti mesi quanti ne servono perché non si tocchino.
  const ogni = Math.ceil(34 / passo);
  mesi.forEach((m, i) => {
    if ((mesi.length - 1 - i) % ogni) return;
    svg.append(el('text', { x: X(i), y: H - 8, 'text-anchor': 'middle' }, mesi.length > 12 ? `${m.nome} ${String(m.anno).slice(2)}` : m.nome));
  });

  const guida = el('rect', { y: su - 8, height: H - giu - su + 8, width: passo, class: 'guida', visibility: 'hidden' });
  svg.append(guida);

  if (linee) {
    // Nei mesi senza partite non c'è una media: la linea lì si interrompe.
    let d = '', prima = false;
    mesi.forEach((m, i) => {
      if (m.media !== null) d += `${prima ? 'L' : 'M'}${X(i)},${Y(m.media)}`;
      prima = m.media !== null;
    });
    svg.append(el('path', { d, class: 'linea' }));
    if (passo > 14 || mesi.length < 3)
      mesi.forEach((m, i) => m.media !== null && svg.append(el('circle', { cx: X(i), cy: Y(m.media), r: 5, class: 'punto' })));
    const u = mesi.length - 1;
    // Se la linea scende verso l'ultimo punto, il numero va sotto, dove non la copre.
    const scende = u && mesi[u - 1].media > mesi[u].media && Y(mesi[u].media) < H - giu - 26;
    svg.append(el('text', { x: Math.min(X(u), W - dx - 12), y: Y(mesi[u].media) + (scende ? 21 : -11), 'text-anchor': 'middle', class: 'valore' }, num(mesi[u].media, 2)));
  } else {
    const w = Math.min(24, passo * 0.7);
    mesi.forEach((m, i) => {
      let base = 0;
      const pieni = TIPI.filter(t => m.tipi[t.id]);
      pieni.forEach((t, k) => {
        const n = m.tipi[t.id], ultimo = k === pieni.length - 1;
        const y1 = Y(base) - (k ? 2 : 0), y2 = Y(base + n), x = X(i) - w / 2, r = ultimo ? Math.min(4, w / 2, y1 - y2) : 0;
        svg.append(el('path', { d: `M${x},${y1}V${y2 + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y1}z`, fill: colore(t.id) }));
        base += n;
      });
    });
  }

  const leggi = i => {
    const m = mesi[i];
    guida.setAttribute('x', X(i) - passo / 2);
    guida.setAttribute('visibility', 'visible');
    const testa = `${m.nome} ${m.anno}: `;
    lettura.textContent = !m.partite ? testa + 'nessuna partita'
      : linee ? `${testa}${num(m.media, 2)} gol a partita (${m.gol} in ${quanti(m.partite, 'partita', 'partite')})`
      : testa + quanti(m.gol, 'gol', 'gol') + (m.gol ? ' (' + TIPI.filter(t => m.tipi[t.id]).map(t => `${t.nome.toLowerCase()} ${m.tipi[t.id]}`).join(', ') + ')' : '');
  };
  const zona = el('rect', { x: sx, y: 0, width: W - sx - dx, height: H, fill: 'transparent' });
  const tocco = e => {
    const x = e.clientX - svg.getBoundingClientRect().left - sx;
    leggi(Math.max(0, Math.min(mesi.length - 1, Math.floor(x / passo))));
  };
  zona.addEventListener('pointermove', tocco);
  zona.addEventListener('pointerdown', tocco);
  svg.append(zona);
  lettura.textContent = 'Tocca un mese per i dettagli.';
}

function torta(svg, lettura, ps) {
  const t = totali(ps), W = svg.clientWidth, H = 230, cx = W / 2, cy = H / 2, R = 104, r = 62;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('height', H);
  if (!t.gol) {
    svg.append(el('circle', { cx, cy, r: (R + r) / 2, 'stroke-width': R - r, class: 'vuota' }));
  }
  let a = -Math.PI / 2;
  const P = (g, ra) => `${cx + Math.cos(g) * ra},${cy + Math.sin(g) * ra}`;
  const pieni = TIPI.filter(x => t.tipi[x.id]);
  for (const x of pieni) {
    const n = t.tipi[x.id], giro = (n / t.gol) * Math.PI * 2;
    let s;
    if (pieni.length === 1) s = el('circle', { cx, cy, r: (R + r) / 2, fill: 'none', stroke: colore(x.id), 'stroke-width': R - r });
    else {
      const b = a + giro, g = giro > Math.PI ? 1 : 0;
      s = el('path', { d: `M${P(a, R)}A${R},${R} 0 ${g} 1 ${P(b, R)}L${P(b, r)}A${r},${r} 0 ${g} 0 ${P(a, r)}z`, fill: colore(x.id), class: 'fetta' });
      a = b;
    }
    const leggi = () => (lettura.textContent = `${x.nome}: ${n} su ${t.gol} (${num((n / t.gol) * 100, 0)}%)`);
    s.addEventListener('pointermove', leggi);
    s.addEventListener('pointerdown', leggi);
    svg.append(s);
  }
  svg.append(el('text', { x: cx, y: cy + 10, 'text-anchor': 'middle', class: 'grande' }, t.gol));
  svg.append(el('text', { x: cx, y: cy + 30, 'text-anchor': 'middle' }, 'gol'));
  lettura.textContent = t.gol ? 'Tocca una fetta per i dettagli.' : 'Ancora nessun gol in questo periodo.';
}

// Gol e assist affiancati, un gruppo per mese (o per anno).
export function disegnaGruppi(svg, lettura, gruppi, scelto) {
  svg.replaceChildren();
  const W = svg.clientWidth, H = 210, sx = 30, dx = 4, su = 14, giu = 26;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('height', H);
  const { p, cima } = scala(Math.max(1, ...gruppi.flatMap(g => [g.gol, g.assist])), true);
  const passo = (W - sx - dx) / gruppi.length, Y = v => H - giu - (v / cima) * (H - giu - su);
  const guida = el('rect', { y: 0, height: H - giu, width: passo, class: 'guida', visibility: 'hidden' });
  svg.append(guida);
  for (let v = 0; v <= cima; v += p) {
    svg.append(el('line', { x1: sx, x2: W - dx, y1: Y(v), y2: Y(v), class: v ? 'griglia' : 'asse' }));
    svg.append(el('text', { x: sx - 8, y: Y(v) + 4, 'text-anchor': 'end' }, v));
  }
  const w = Math.min(18, (passo - 6) / 2), ogni = Math.ceil(27 / passo);
  gruppi.forEach((g, i) => {
    const c = sx + passo * (i + 0.5);
    if (i % ogni === 0) svg.append(el('text', { x: c, y: H - 8, 'text-anchor': 'middle' }, g.nome));
    [['gol', c - w - 1], ['assist', c + 1]].forEach(([k, x]) => {
      if (!g[k]) return;
      const y = Y(g[k]), r = Math.min(4, w / 2);
      svg.append(el('path', { d: `M${x},${Y(0)}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${Y(0)}z`, fill: `var(--c-${k})` }));
    });
  });
  const leggi = i => {
    const g = gruppi[i];
    guida.setAttribute('x', sx + passo * i);
    guida.setAttribute('visibility', 'visible');
    lettura.textContent = `${g.esteso}: ` + (g.partite ? `${g.gol} gol e ${g.assist} assist in ${quanti(g.partite, 'partita', 'partite')}` : 'nessuna partita');
  };
  const tocco = e => leggi(Math.max(0, Math.min(gruppi.length - 1, Math.floor((e.clientX - svg.getBoundingClientRect().left - sx) / passo))));
  const zona = el('rect', { x: sx, y: 0, width: W - sx - dx, height: H, fill: 'transparent' });
  zona.addEventListener('pointermove', tocco);
  zona.addEventListener('pointerdown', tocco);
  svg.append(zona);
  if (scelto >= 0) leggi(scelto); else lettura.textContent = 'Tocca una colonna per i dettagli.';
}
export { num, quanti };
