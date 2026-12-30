import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { calcola, elenco, scritta } from '../strumenti/versione.js';
test('la versione in sw.js è aggiornata (altrimenti: npm run versione)', () => assert.equal(scritta(), calcola()));
test('ogni file dell’app è nella copia sul telefono', () => {
  const e = elenco();
  for (const d of ['js', 'css', 'vendor', 'fonts', 'icone']) for (const f of readdirSync(new URL(`../${d}/`, import.meta.url))) if (!f.endsWith('.txt')) assert.ok(e.includes(`${d}/${f}`), `${d}/${f}`);
});
