// Scrive in sw.js una versione ricavata dal contenuto dei file dell'app.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const qui = f => new URL('../' + f, import.meta.url);
export function calcola() {
  const sw = readFileSync(qui('sw.js'), 'utf8').replace(/VERSIONE = '.*?'/, ''), h = createHash('sha256').update(sw);
  for (const f of elenco()) h.update(readFileSync(qui(f === './' ? 'index.html' : f)));
  return h.digest('hex').slice(0, 10);
}
export const elenco = () => [...readFileSync(qui('sw.js'), 'utf8').match(/const FILE = \[([^]*?)\];/)[1].matchAll(/'(.+?)'/g)].map(x => x[1]);
export const scritta = () => readFileSync(qui('sw.js'), 'utf8').match(/VERSIONE = '(.*?)'/)[1];
if (process.argv[1]?.endsWith('versione.js')) { const v = calcola(); writeFileSync(qui('sw.js'), readFileSync(qui('sw.js'), 'utf8').replace(/VERSIONE = '.*?'/, `VERSIONE = '${v}'`)); console.log('Versione', v); }
