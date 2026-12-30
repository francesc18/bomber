// Il campo visto dall'alto, con la porta avversaria in alto. Misure di un campo a 11: 68 x 105 metri.
const NS = 'http://www.w3.org/2000/svg', B = 3;
function el(t, a, testo) {
  const e = document.createElementNS(NS, t);
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
  if (testo !== undefined) e.textContent = testo;
  return e;
}
export function disegnaCampo(svg) {
  svg.setAttribute('viewBox', `${-B} ${-B} ${68 + 2 * B} ${105 + 2 * B}`);
  const linee = el('g', { class: 'linee' });
  linee.append(el('rect', { x: 0, y: 0, width: 68, height: 105 }), el('path', { d: 'M0 52.5H68' }), el('circle', { cx: 34, cy: 52.5, r: 9.15 }));
  // Area grande, area piccola, lunetta, dischetto e porta: la metà in basso è la stessa, capovolta.
  for (const giro of ['', 'rotate(180 34 52.5)']) {
    const g = el('g', giro ? { transform: giro } : {});
    g.append(el('path', { d: 'M13.84 0V16.5H54.16V0M24.84 0V5.5H43.16V0M26.69 16.5A9.15 9.15 0 0 0 41.31 16.5M30.34 0V-2H37.66V0' }), el('circle', { cx: 34, cy: 11, r: 0.5 }));
    linee.append(g);
  }
  svg.replaceChildren(linee);
}
export function segno(d, tipo, n, scelto) {
  const g = el('g', { class: `segno segno-${tipo}${scelto ? ' scelto' : ''}`, transform: `translate(${d.x * 68} ${d.y * 105})` });
  g.append(el('circle', { r: n === null ? 1.7 : 3 }));
  if (n !== null) g.append(el('text', { y: 1.25, 'text-anchor': 'middle' }, n));
  return g;
}
export function cerchioPosizione(p, n, massimo, abituale) {
  const r = n ? 3.2 + 2.6 * (n / massimo) : 3.2, g = el('g', { class: `posizione${abituale ? ' abituale' : ''}${n ? '' : ' mai'}`, transform: `translate(${p.x * 68} ${p.y * 105})` });
  g.append(el('circle', { r }), el('text', { y: 1.3, 'text-anchor': 'middle', class: 'quante' }, n || ''), el('text', { y: r + 3.6, 'text-anchor': 'middle' }, p.nome));
  return g;
}
export function puntoToccato(svg, e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), lim = v => Math.max(0, Math.min(1, v));
  return { x: lim(p.x / 68), y: lim(p.y / 105) };
}
