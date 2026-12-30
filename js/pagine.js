// Pagine di analisi: forma, previsioni e confronti.
import * as S from './stats.js';
import * as A from './agenda.js';
import * as N from './analisi.js';
import { num, quanti, el } from './grafici.js';

export const NOMI_FORMA = { forma: 'In forma', stabile: 'Stabile', calo: 'In calo' };
export function avviaAnalisi({ $, h, stato, registra, filtro }) {
  const riga = (t, className = '') => h('p', { className, textContent: t }), tab = (...v) => h('tr', {}, ...v.map(x => h('td', { textContent: x })));
  // Qui conta il tempo, non l'anno o il mese scelti: vale solo il filtro sul tipo di calcio.
  const partite = () => S.filtra(stato.partite, { campo: filtro.campo });
  const perc = p => (p >= 0.995 ? 'oltre 99%' : p > 0 && p < 0.005 ? 'meno di 1%' : `${Math.round(p * 100)}%`);

  /* ---------- Forma ---------- */
  const R = { voto: 'Voto della partita', gol: 'Gol segnati', assist: 'Assist', minuti: `Minuti giocati, rispetto a ${N.FORMA.pieno.minuti}`, specchio: 'Tiri nello specchio' };
  $('forma-pesi').append(...Object.entries(N.FORMA.pesi).map(([k, v]) => h('div', {}, h('dt', { textContent: R[k] }), h('dd', { textContent: v + '%' }))));
  function mostraForma() {
    const ps = partite(), f = N.forma(ps), stop = A.fermo(stato.infortuni, S.oggi());
    $('forma-stato').textContent = NOMI_FORMA[f.stato] ?? 'Ancora pochi dati';
    $('forma-stato').className = 'forma-' + f.stato;
    $('forma-testo').textContent = f.stato === 'pochi' ? `Servono almeno 6 partite: ${f.mancano === 1 ? 'ne manca 1' : 'ne mancano ' + f.mancano}.`
      : `Nelle ultime ${f.n} partite il tuo indice è ${num(f.ora, 0)} su 100. Di solito, nelle ${f.prima} precedenti, era ${num(f.solito, 0)}.`;
    const note = [];
    if (stop) note.push('Adesso sei fermo per infortunio: l’indice è quello delle partite giocate prima.');
    else if (f.ultima) {
      const passati = A.giorni(f.ultima, S.oggi()), ripreso = stato.infortuni.find(i => i.stato === 'risolto' && i.rientro > f.piuVecchia && i.rientro <= f.ultima);
      if (passati > 30) note.push(`L’ultima partita è di ${passati} giorni fa: l’indice potrebbe non dire come stai adesso.`);
      if (ripreso) note.push(`Tra queste partite c’è stato il rientro da un infortunio (${S.dataItaliana(ripreso.rientro)}).`);
    }
    $('forma-note').replaceChildren(...note.map(t => riga(t, 'domanda')));
    graficoForma();
  }
  function graficoForma() {
    const svg = $('g-forma'), st = N.storiaForma(partite()).slice(-24), W = svg.clientWidth, H = 240, sx = 32, dx = 12, su = 22, giu = 28;
    svg.replaceChildren();
    $('g-forma-box').hidden = st.length < 3;
    if (!W || st.length < 3) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    const da = st[0].data, totale = Math.max(1, A.giorni(da, st.at(-1).data)), X = d => sx + (A.giorni(da, d) / totale) * (W - sx - dx), Y = v => H - giu - (v / 100) * (H - giu - su);
    // Periodi di stop, dietro a tutto.
    let stop = false;
    for (const f of stato.infortuni) {
      const fine = A.fineStop(f) ?? S.oggi(), a = Math.max(sx, X(f.data)), b = Math.min(W - dx, X(fine));
      if (b > a) { stop = true; svg.append(el('rect', { x: a, y: su, width: Math.max(3, b - a), height: H - giu - su, class: 'stop' })); }
    }
    $('leg-stop').hidden = !stop;
    for (const v of [0, 25, 50, 75, 100]) { svg.append(el('line', { x1: sx, x2: W - dx, y1: Y(v), y2: Y(v), class: v ? 'griglia' : 'asse' })); svg.append(el('text', { x: sx - 7, y: Y(v) + 4, 'text-anchor': 'end' }, v)); }
    // Un'etichetta all'inizio di ogni mese, se c'è posto.
    let ultimaX = -99, [a, m] = da.split('-').map(Number);
    for (;;) {
      if (++m > 12) { m = 1; a++; }
      const d = `${a}-${String(m).padStart(2, '0')}-01`;
      if (d > st.at(-1).data) break;
      const x = X(d);
      if (x - ultimaX > 40 && x < W - dx - 10) { svg.append(el('text', { x, y: H - 8, 'text-anchor': 'middle' }, S.MESI_INTERI[m - 1].slice(0, 3))); ultimaX = x; }
    }
    for (const x of st) svg.append(el('circle', { cx: X(x.data), cy: Y(x.singola), r: 3.5, class: 'singola' }));
    const linea = st.filter(x => x.indice !== null);
    svg.append(el('path', { d: linea.map((x, i) => `${i ? 'L' : 'M'}${X(x.data)},${Y(x.indice)}`).join(''), class: 'linea' }));
    const segna = el('circle', { r: 5, class: 'punto' }), asta = el('line', { y1: su, y2: H - giu, class: 'asta', visibility: 'hidden' });
    svg.append(asta, segna);
    const leggi = (x, tocco) => {
      segna.setAttribute('cx', X(x.data)); segna.setAttribute('cy', Y(x.indice ?? x.singola));
      asta.setAttribute('x1', X(x.data)); asta.setAttribute('x2', X(x.data)); if (tocco) asta.setAttribute('visibility', 'visible');
      $('lettura-forma').textContent = `${S.dataItaliana(x.data)}${x.p.avversario ? ', ' + x.p.avversario : ''}: ${x.indice === null ? '' : `indice ${num(x.indice, 0)}, `}partita da ${num(x.singola, 0)}`;
    };
    leggi(st.at(-1));
    const tocca = e => { const x = e.clientX - svg.getBoundingClientRect().left; leggi(st.reduce((m, s) => (Math.abs(X(s.data) - x) < Math.abs(X(m.data) - x) ? s : m)), true); };
    svg.onpointermove = svg.onpointerdown = tocca;
  }
  new ResizeObserver(() => graficoForma()).observe($('g-forma-box').parentElement);

  /* ---------- Previsioni ---------- */
  function mostraPrevisioni() {
    const ps = partite(), v = N.previsioni(ps);
    $('prev-poche').hidden = !!v;
    $('prev-dati').hidden = !v;
    if (!v) { const m = N.MINIMO_PREVISIONI - ps.length; $('prev-poche').textContent = `Per fare una stima servono almeno ${N.MINIMO_PREVISIONI} partite: ${m === 1 ? 'ne manca 1' : 'ne mancano ' + m}.`; return; }
    $('prev-numeri').replaceChildren(...[['Almeno un gol', perc(v.gol.prossima)], ['Almeno un assist', perc(v.assist.prossima)]].map(([k, n]) => h('div', {}, h('dt', { textContent: k }), h('dd', { textContent: n }))));
    $('prev-cinque').replaceChildren(...[['Gol', v.gol], ['Assist', v.assist]].map(([k, x]) => tab(k, 'circa ' + num(x.cinque), x.tra[0] === x.tra[1] ? x.tra[0] : `da ${x.tra[0]} a ${x.tra[1]}`)));
    $('prev-base').textContent = `Stima basata su ${quanti(ps.length, 'partita', 'partite')}${filtro.campo === 'tutti' ? '' : ' di calcio a ' + filtro.campo}. Le più recenti contano di più.`;
    mostraTraguardo();
  }
  let manuali = null;
  function annoObiettivo() {
    const [a] = S.oggi().split('-').map(Number), o = stato.profilo.obiettivo;
    // A fine anno ha più senso guardare al prossimo.
    return o && o.anno >= a ? o.anno : A.giorni(S.oggi(), `${a}-12-31`) < 30 ? a + 1 : a;
  }
  function mostraTraguardo() {
    const ps = partite(), a = Number(S.oggi().slice(0, 4)), anno = Number($('o-anno').value) || annoObiettivo(), attese = N.partiteAttese(ps, stato.infortuni, anno);
    $('o-anno').replaceChildren(new Option(a, a), new Option(a + 1, a + 1));
    $('o-anno').value = anno;
    const o = stato.profilo.obiettivo;
    if (document.activeElement !== $('o-gol')) $('o-gol').value = o?.anno === anno ? o.gol : '';
    if (manuali === null) $('o-partite').value = attese;
    const n = manuali ?? attese, gol = o?.anno === anno ? o.gol : null;
    if (!gol) { $('o-esito').textContent = 'Scrivi quanti gol vuoi fare e ti dico quanto è probabile.'; return; }
    const t = N.traguardo(ps, { gol, anno, partite: n }), stop = A.fermo(stato.infortuni, S.oggi());
    $('o-esito').textContent = !t.mancano ? `Traguardo raggiunto: ${t.fatti} gol nel ${anno}.` : `Probabilità di arrivare a ${gol} gol nel ${anno}: ${perc(t.probabilita)}. Ne hai fatti ${t.fatti}, ne mancano ${t.mancano} in ${quanti(n, 'partita', 'partite')}.`
      + (stop && !A.fineStop(stop) ? ' Sei fermo senza una data di rientro: il numero di partite potrebbe essere troppo alto.' : '');
  }
  $('o-gol').oninput = () => { stato.profilo.obiettivo = S.pulisciObiettivo({ gol: Number($('o-gol').value), anno: Number($('o-anno').value) }); registra(); mostraTraguardo(); };
  $('o-anno').onchange = () => { const g = Number($('o-gol').value); manuali = null; if (g) { stato.profilo.obiettivo = S.pulisciObiettivo({ gol: g, anno: Number($('o-anno').value) }); registra(); } mostraTraguardo(); };
  $('o-partite').oninput = () => { const v = $('o-partite').value, n = Number(v); manuali = v !== '' && Number.isInteger(n) && n >= 0 && n <= 300 ? n : null; if (v !== '') mostraTraguardo(); };
  $('o-partite').onchange = () => mostraTraguardo();

  /* ---------- Confronti ---------- */
  let scelti = [null, null], infortunio = null;
  $('a-uno').onchange = e => { scelti[0] = e.target.value; mostraConfronti(); };
  $('a-due').onchange = e => { scelti[1] = e.target.value; mostraConfronti(); };
  $('pd-scelta').onchange = e => { infortunio = e.target.value; mostraConfronti(); };
  const o = (v, d = 1) => (v === null ? '–' : num(v, d)), min = d => (d.n ? d.tot.toLocaleString('it-IT') : '–');
  function mostraConfronti() {
    const ps = partite(), an = S.anni(ps), oggi = S.oggi();
    $('anni-pochi').hidden = an.length > 1;
    $('anni-dati').hidden = an.length < 2;
    if (an.length > 1) {
      if (!an.includes(scelti[0])) scelti[0] = an[1];
      if (!an.includes(scelti[1])) scelti[1] = an[0];
      for (const [i, id] of ['a-uno', 'a-due'].entries()) { $(id).replaceChildren(...an.map(a => new Option(a, a))); $(id).value = scelti[i]; }
      const [x, y] = scelti.map(a => N.annoIntero(ps, S.filtra(stato.impegni, { campo: filtro.campo }), stato.infortuni, a));
      $('anni-tabella').replaceChildren(...[
        ['Partite giocate', x.partite, y.partite], ['Saltate per infortunio', x.saltate, y.saltate], ['Giorni di infortunio', x.giorniFermo, y.giorniFermo], ['Gol', x.gol, y.gol], ['Assist', x.assist, y.assist],
        ['Gol a partita', o(x.media, 2), o(y.media, 2)], ['Assist a partita', o(x.mediaAssist, 2), o(y.mediaAssist, 2)], ['Minuti giocati', min(x.minuti), min(y.minuti)], ['Gol ogni 60 minuti', o(x.ogni60, 2), o(y.ogni60, 2)],
        ['Voto medio', o(x.votoMedio), o(y.votoMedio)], ['Rendimento medio su 100', o(x.resa, 0), o(y.resa, 0)], ['Mese migliore', x.migliore ?? '–', y.migliore ?? '–'], ['Mese peggiore', x.peggiore ?? '–', y.peggiore ?? '–'],
      ].map(r => tab(...r)));
      const note = [];
      if (scelti.includes(oggi.slice(0, 4)) && oggi.slice(5) < '12-31') note.push(`Il ${oggi.slice(0, 4)} non è finito: per un confronto giusto guarda le medie, non i totali.`);
      if ([x, y].some(t => t.minuti.n < t.partite)) note.push('I minuti mancano in alcune partite: "Gol ogni 60 minuti" conta solo quelle in cui ci sono.');
      $('anni-note').replaceChildren(...note.map(t => riga(t)));
    }
    const finiti = stato.infortuni.map(f => [f, N.primaDopo(ps, f)]).filter(x => x[1]).sort((a, b) => b[0].data.localeCompare(a[0].data));
    $('pd-pochi').hidden = finiti.length > 0;
    $('pd-dati').hidden = !finiti.length;
    if (!finiti.length) return;
    const s = finiti.find(([f]) => f.id === infortunio) ?? finiti[0], { prima: p, dopo: d } = s[1];
    $('pd-scelta').replaceChildren(...finiti.map(([f]) => new Option(`${f.tipo}, ${f.zona.toLowerCase()} (${S.dataItaliana(f.data)})`, f.id)));
    $('pd-scelta').value = s[0].id;
    $('pd-tabella').replaceChildren(...[['Partite considerate', p.partite, d.partite], ['Rendimento medio su 100', o(p.resa, 0), o(d.resa, 0)], ['Gol a partita', p.partite ? o(p.media, 2) : '–', d.partite ? o(d.media, 2) : '–'],
      ['Assist a partita', p.partite ? o(p.mediaAssist, 2) : '–', d.partite ? o(d.mediaAssist, 2) : '–'], ['Minuti a partita', o(p.minutiMedi, 0), o(d.minutiMedi, 0)], ['Voto medio', o(p.votoMedio), o(d.votoMedio)]].map(r => tab(...r)));
    $('pd-nota').textContent = Math.min(p.partite, d.partite) < 3 ? 'Ci sono meno di 3 partite da una delle due parti: il confronto dice ancora poco.' : 'Confronto tra le ultime partite prima dell’infortunio e le prime dopo il rientro, 5 al massimo.';
  }
  return { mostra() { mostraForma(); mostraPrevisioni(); mostraConfronti(); } };
}
