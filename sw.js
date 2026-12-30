// Tiene sul telefono una copia completa dell'app: si apre subito e anche senza rete.
// VERSIONE cambia a ogni modifica dei file (npm run versione): così i telefoni si accorgono della novità.
const VERSIONE = 'd164907413';
const CACHE = 'bomber-' + VERSIONE;
const FILE = [
  './', 'css/stile.css', 'manifest.webmanifest', 'icone/icona-192.png', 'icone/icona-512.png', 'icone/icona-maschera-512.png', 'icone/icona-apple-180.png', 'icone/icona.svg',
  'js/app.js', 'js/stats.js', 'js/store.js', 'js/grafici.js', 'js/omino.js', 'js/excel.js', 'js/importa.js', 'js/agenda.js', 'js/viste.js', 'js/analisi.js', 'js/pagine.js', 'js/campo.js', 'js/aggiorna.js',
  'vendor/fflate.js', 'vendor/three.module.js', 'vendor/three.core.js',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-800-normal.woff2',
];
// La versione nuova si scarica tutta intera, senza passare dalle copie del browser. Se manca un file resta quella vecchia.
const scarica = () => caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' }))));
self.addEventListener('install', e => e.waitUntil(scarica().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('bomber-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const pagina = e.request.mode === 'navigate';
  const copia = caches.open(CACHE).then(c => c.match(pagina ? './' : e.request, { ignoreSearch: true }));
  e.respondWith(copia.then(r => r ?? fetch(e.request)));
  // Un'altra app allo stesso indirizzo può svuotare le copie: se manca, si riscarica tutto.
  if (pagina) e.waitUntil(copia.then(r => r ?? scarica()).catch(() => {}));
});
