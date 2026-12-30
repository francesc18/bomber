// Lettura e scrittura di file .xlsx, che sono archivi zip di file XML. Tutto sul dispositivo.
import { zipSync, unzipSync, strToU8, strFromU8 } from '../vendor/fflate.js';
import { COLONNE, VOCI_GOL } from './importa.js';

export class ErroreExcel extends Error {}
const RIGHE = 500;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lettera = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/* ---------- Modello ---------- */
// Stili: 0 normale, 1 titolo obbligatorio, 2 titolo facoltativo, 3 data, 4 voto, 5 grassetto, 6 testo a capo,
// 7 e 8 celle obbligatorie con il contorno rosso (data e numero), 9 e 10 suggerimento obbligatorio e facoltativo.
const STILI = `${XML}<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFC81E1E"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF4A4F5E"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC81E1E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B5FD0"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(l => `<${l} style="thin"><color rgb="FFC81E1E"/></${l}>`).join('')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>${[3, 4].map(f => `<xf numFmtId="0" fontId="${f}" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="bottom" wrapText="1"/></xf>`).join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normale" xfId="0" builtinId="0"/></cellStyles><dxfs count="1"><dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFFC7C7"/><bgColor rgb="FFFFC7C7"/></patternFill></fill></dxf></dxfs></styleSheet>`;
const cella = (c, r, v, s = 0) => (v === '' || v === null || v === undefined ? (s === 7 || s === 8 ? `<c r="${lettera(c)}${r}" s="${s}"/>` : '') : typeof v === 'number' ? `<c r="${lettera(c)}${r}" s="${s}"><v>${v}</v></c>` : `<c r="${lettera(c)}${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`);
const riga = (r, vs, st, alta) => `<row r="${r}"${alta ? ` ht="${alta}" customHeight="1"` : ''}>${vs.map((v, c) => cella(c, r, v, typeof st === 'function' ? st(c) : st)).join('')}</row>`;
const seriale = (g, m, a) => Math.round((Date.UTC(a, m - 1, g) - Date.UTC(1899, 11, 30)) / 864e5);

// Riga 1 i suggerimenti, riga 2 i titoli, dalla 3 le partite.
const PRIMA = 3, ULTIMA = PRIMA + RIGHE - 1;
const AIUTI = {
  data: 'Obbligatorio. Es. 17/12/2026', campo: 'Obbligatorio. 6, 8 o 11', gol: 'Obbligatorio. Se non hai segnato scrivi 0', assist: 'Se vuoi',
  rete1: 'Come l’hai segnato? Scegli dal menu nella cella', avversario: 'Se vuoi', fatti: 'Gol segnati dalla tua squadra', subiti: 'Gol degli avversari', minuti: 'Se vuoi',
  voto: 'Lascia vuoto: lo decide l’app', tiri: 'Gol compresi', specchio: 'Gol compresi', pali: 'Se vuoi', rigoriSbagliati: 'Se vuoi', gialli: 'Da 0 a 2', rossi: '0 o 1',
};
function foglioPartite(dati) {
  const col = COLONNE.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.larga}" style="${c.id === 'data' ? 3 : c.id === 'voto' ? 4 : 0}" customWidth="1"/>`).join('');
  const zona = id => { const l = lettera(COLONNE.findIndex(c => c.id === id)); return `${l}${PRIMA}:${l}${ULTIMA}`; };
  const regola = (attr, sqref, f1, f2, titolo, testo, aiuto) => `<dataValidation ${attr} allowBlank="1"${aiuto ? ` showInputMessage="1" promptTitle="${esc(titolo)}" prompt="${esc(aiuto)}"` : ''} showErrorMessage="1" errorTitle="${esc(titolo)}" error="${esc(testo)}" sqref="${sqref}"><formula1>${f1}</formula1>${f2 === null ? '' : `<formula2>${f2}</formula2>`}</dataValidation>`;
  const intero = (id, max, titolo = 'Numero non valido', aiuto) => regola('type="whole" operator="between"', zona(id), 0, max, titolo, `Serve un numero intero da 0 a ${max}.`, aiuto);
  const v = [
    regola('type="date" operator="between"', zona('data'), 1, 80000, 'Data', 'Scrivi la data come 17/12/2026.', 'Obbligatoria. Giorno/mese/anno, per esempio 17/12/2026.'),
    regola('type="list"', zona('campo'), '"6,8,11"', null, 'Tipo di calcio', 'Scegli 6, 8 o 11.', 'Obbligatorio. Scegli dal menu: 6, 8 o 11.'),
    regola('type="list"', `${zona('rete1').split(':')[0]}:${zona('rete6').split(':')[1]}`, `Elenchi!$A$1:$A$${VOCI_GOL.length}`, null, 'Tipo di gol', 'Scegli una voce dal menu.', 'Apri il menu con la freccia e scegli come hai segnato. Una colonna per ogni gol.'),
    regola('type="decimal" operator="between"', zona('voto'), 1, 10, 'Voto', 'Da 1 a 10, anche con il mezzo punto.', 'Facoltativo. Se lo lasci vuoto lo decide l’app.'),
    intero('gol', 99, 'Gol', 'Obbligatorio. Se non hai segnato scrivi 0.'), intero('minuti', 130), intero('gialli', 2), intero('rossi', 1), ...['assist', 'fatti', 'subiti', 'tiri', 'specchio', 'pali', 'rigoriSbagliati'].map(id => intero(id, 99)),
  ];
  const st = c => ({ data: 7, campo: 8, gol: 8, voto: 4 })[COLONNE[c].id] ?? 0;
  // In rosso: un obbligatorio mancante in una riga già iniziata, o più gol descritti di quelli contati.
  const L = id => lettera(COLONNE.findIndex(c => c.id === id)), P = PRIMA, tutta = `$A${P}:$${lettera(COLONNE.length - 1)}${P}`;
  const avvisi = [[`A${P}:${L('gol')}${ULTIMA}`, `AND(COUNTA(${tutta})>0,ISBLANK(A${P}))`], [zona('gol'), `AND(ISNUMBER($${L('gol')}${P}),COUNTA($${L('rete1')}${P}:$${L('rete6')}${P})>$${L('gol')}${P})`]]
    .map(([z, f], i) => `<conditionalFormatting sqref="${z}"><cfRule type="expression" dxfId="0" priority="${i + 1}"><formula>${esc(f)}</formula></cfRule></conditionalFormatting>`).join('');
  const righe = Array.from({ length: dati.length || RIGHE }, (_, i) => riga(P + i, COLONNE.map(c => dati[i]?.[c.id] ?? ''), st)).join('');
  return `${XML}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"${dati.length ? '' : ' tabSelected="1"'}><pane xSplit="1" ySplit="2" topLeftCell="B3" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="B3" sqref="B3"/></sheetView></sheetViews><cols>${col}</cols><sheetData>${
    riga(1, COLONNE.map(c => AIUTI[c.id] ?? (c.id.startsWith('rete') ? 'Scegli dal menu' : '')), c => (COLONNE[c].obbligo ? 9 : 10), 56)}${
    riga(2, COLONNE.map(c => c.nome), c => (COLONNE[c].obbligo ? 1 : 2))}${righe}</sheetData>${dati.length ? '' : `${avvisi}<dataValidations count="${v.length}">${v.join('')}</dataValidations>`}</worksheet>`;
}
const ISTRUZIONI = [
  ['Come compilare', 5], ['Compila il foglio "Partite": una riga per ogni partita, partendo dalla riga 3.', 6],
  ['Le colonne con il contorno rosso sono obbligatorie: Data, Calcio a (6, 8 o 11) e Gol. Se in una riga ne manca una, la cella diventa rossa. Le colonne blu sono facoltative: se non ricordi un dato, lascia la cella vuota.', 6],
  ['Inserisci anche le partite in cui non hai segnato, scrivendo 0 nella colonna Gol: altrimenti la media viene più alta di quella vera.', 6],
  ['Colonne da Gol 1 a Gol 6: sono menu a tendina. Seleziona la cella, premi la freccia che compare e scegli come hai segnato. "Destro" da solo vuol dire su azione. I gol che non descrivi vengono contati lo stesso, come "non indicati".', 6],
  ['Scrivi le date come 17/12/2026 (giorno/mese/anno) e controlla che Excel non le abbia girate.', 6], ['Non cambiare i titoli delle colonne.', 6],
  ['Poi, nell\'app: Dati, Importa da Excel. Prima di salvare vedrai un riepilogo e le righe da correggere. Le partite già presenti vengono saltate.', 6],
];
const ESEMPI = [
  { data: seriale(12, 10, 2025), campo: 11, gol: 1, assist: 0, rete1: 'Testa', avversario: 'Virtus Oratorio', fatti: 2, subiti: 1, minuti: 90 },
  { data: seriale(18, 10, 2025), campo: 6, gol: 3, assist: 1, rete1: 'Destro', rete2: 'Sinistro su punizione', avversario: 'Dinamo Parco', fatti: 6, subiti: 4 },
  { data: seriale(25, 10, 2025), campo: 8, gol: 0 },
];
export function creaModello() {
  const fogli = [
    ['Partite', foglioPartite([])],
    ['Istruzioni', `${XML}<worksheet xmlns="${NS}"><cols><col min="1" max="1" width="95" customWidth="1"/></cols><sheetData>${ISTRUZIONI.map(([t, s], i) => riga(i + 1, [t], s)).join('')}</sheetData></worksheet>`],
    ['Esempi', foglioPartite(ESEMPI)],
    ['Elenchi', `${XML}<worksheet xmlns="${NS}"><sheetData>${VOCI_GOL.map((v, i) => riga(i + 1, [v], 0)).join('')}</sheetData></worksheet>`],
  ];
  const f = {
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${fogli.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${fogli.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}"${n === 'Elenchi' ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${fogli.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId9" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STILI,
  };
  fogli.forEach(([, x], i) => (f[`xl/worksheets/sheet${i + 1}.xml`] = x));
  return zipSync(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, strToU8(v)])));
}

/* ---------- Lettura ---------- */
// Restituisce { fogli: [{ nome, righe }], da1904 }.
export function leggiExcel(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new ErroreExcel('Questo è un file Excel vecchio (.xls) o protetto da password. Salvalo come .xlsx, senza password, e riprova.');
  let z;
  try { z = unzipSync(b, { filter: f => /\.(xml|rels)$/.test(f.name) && f.originalSize < 6e7 }); } catch { throw new ErroreExcel('Questo non sembra un file Excel (.xlsx).'); }
  const xml = p => {
    if (!z[p]) return null;
    const d = new DOMParser().parseFromString(strFromU8(z[p]), 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new ErroreExcel('Il file Excel è rovinato.');
    return d;
  };
  const tutti = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const wb = xml('xl/workbook.xml');
  if (!wb) throw new ErroreExcel('Questo non sembra un file Excel (.xlsx).');
  const rels = Object.fromEntries(tutti(xml('xl/_rels/workbook.xml.rels') ?? wb, 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  // Un testo può essere spezzato in più pezzi; le guide di pronuncia (rPh) non contano.
  const testo = n => tutti(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const comuni = xml('xl/sharedStrings.xml'), stringhe = comuni ? tutti(comuni, 'si').map(testo) : [];
  const fogli = tutti(wb, 'sheet').flatMap(s => {
    const t = rels[s.getAttributeNS(REL, 'id') || s.getAttribute('r:id')], d = t && xml(t.startsWith('/') ? t.slice(1) : 'xl/' + t);
    if (!d) return [];
    const righe = [];
    let r = 0;
    for (const rg of tutti(d, 'row')) {
      r = Number(rg.getAttribute('r')) || r + 1;
      if (r > 20000) break;
      const vs = (righe[r - 1] = []);
      let c = -1;
      for (const ce of tutti(rg, 'c')) {
        const l = ce.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        c = l ? [...l].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : c + 1;
        const v = tutti(ce, 'v')[0]?.textContent, k = ce.getAttribute('t');
        vs[c] = k === 's' ? stringhe[Number(v)] ?? null : k === 'inlineStr' ? testo(ce) : v === undefined || v === '' ? null : k === 'str' || k === 'e' || k === 'd' ? v : Number(v);
      }
    }
    return [{ nome: s.getAttribute('name'), righe }];
  });
  return { fogli, da1904: ['1', 'true'].includes(tutti(wb, 'workbookPr')[0]?.getAttribute('date1904')) };
}
