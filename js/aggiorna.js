// Tiene aggiornata l'app installata: cerca la versione nuova all'apertura e ogni volta che si torna sull'app.
export async function tieniAggiornata(occupato, avvisa) {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' || window.claude) return;
  try {
    if (sessionStorage.getItem('bomber.nuova')) { sessionStorage.removeItem('bomber.nuova'); avvisa('App aggiornata all’ultima versione.'); }
    const sw = navigator.serviceWorker;
    let installata = !!sw.controller, attesa = null;
    // Non si ricarica mai mentre si sta scrivendo qualcosa: si aspetta che abbia finito.
    const prova = () => { if (occupato()) return; clearInterval(attesa); sessionStorage.setItem('bomber.nuova', '1'); location.reload(); };
    sw.addEventListener('controllerchange', () => {
      if (!installata) { installata = true; return; }
      if (attesa === null) { attesa = setInterval(prova, 1000); prova(); }
    });
    const r = await sw.register('sw.js', { updateViaCache: 'none' });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
  } catch { /* senza rete o senza service worker l'app funziona lo stesso */ }
}
