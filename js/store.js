// Tutto resta nel browser: nessun dato viene inviato in rete.
import { pulisciPartita, pulisciProfilo } from './stats.js';
import { pulisciAgenda } from './agenda.js';
const K = 'bomber.v1';

export function carica() {
  let d = null, problema = null;
  try {
    const s = localStorage.getItem(K);
    if (s) {
      try { d = JSON.parse(s); } catch {
        // Meglio conservare una copia che perdere i dati al prossimo salvataggio.
        localStorage.setItem(K + '.rovinato', s);
        problema = 'I dati salvati sono illeggibili. Importa un backup per recuperarli.';
      }
    }
  } catch { problema = 'Questo browser non permette di salvare dati: chiudendo la pagina si perdono.'; }
  const partite = Array.isArray(d?.partite) ? d.partite.map(pulisciPartita).filter(Boolean) : [];
  return { stato: { partite, ...pulisciAgenda(d), profilo: pulisciProfilo(d?.profilo), backup: typeof d?.backup === 'string' ? d.backup : null, salvate: Array.isArray(d?.salvate) ? d.salvate.filter(x => typeof x === 'string') : [] }, problema };
}
export function salva(stato) {
  try { localStorage.setItem(K, JSON.stringify(stato)); return true; } catch { return false; }
}
export const bozza = {
  leggi() { try { return JSON.parse(sessionStorage.getItem(K + '.bozza')); } catch { return null; } },
  scrivi(b) { try { b ? sessionStorage.setItem(K + '.bozza', JSON.stringify(b)) : sessionStorage.removeItem(K + '.bozza'); } catch { /* solo una comodità */ } },
};
