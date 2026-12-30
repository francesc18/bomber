// Permette di aprire l'app senza rete. Con la rete usa sempre la versione più recente.
const CACHE = 'bomber-2';
// Il riconoscimento del viso (vendor/mediapipe, 14 MB) si salva solo la prima volta che si usa.
const FILE = ['./', 'css/stile.css', 'js/app.js', 'js/stats.js', 'js/store.js', 'js/grafici.js', 'js/omino.js', 'js/viso.js', 'js/viso-geometria.js', 'js/viso-triangoli.js', 'vendor/three.module.js', 'vendor/three.core.js',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-800-normal.woff2',
  'manifest.webmanifest', 'icone/icona-192.png', 'icone/icona-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('bomber-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    try {
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch (err) {
      const r = (await c.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === 'navigate' && (await c.match('./')));
      if (r) return r;
      throw err;
    }
  }));
});
