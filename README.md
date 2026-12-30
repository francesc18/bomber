# Bomber (nome provvisorio)

App web per tenere traccia delle proprie partite (calcio a 6, 8 e 11): gol, assist, tiri, minuti, cartellini e voto, con statistiche per mese e anno solare, omino 3D, grafici e carta d'identità sportiva.

- I dati restano nel browser (`localStorage`). Non c'è un server.
- Nessuna compilazione: sono file statici. Per provarla: `npm start` e apri http://localhost:8080
- Test dei calcoli: `npm test`

`js/stats.js` calcoli e backup, `js/store.js` salvataggio, `js/omino.js` 3D, `js/grafici.js` grafici, `js/excel.js` lettura e modello .xlsx, `js/importa.js` dalle righe alle partite, `js/agenda.js` calendario e infortuni, `js/campo.js` disegno del campo, `js/viste.js` calendario, infermeria e mappa, `js/analisi.js` forma, previsioni e confronti, `js/pagine.js` le loro pagine, `js/app.js` interfaccia, `sw.js` uso senza rete.
Se aggiungi un file, aggiungilo anche all'elenco in `sw.js`.

Librerie incluse: three.js (MIT), fflate (MIT) e i caratteri Barlow (OFL).

## Pubblicare una modifica

Prima di caricare: `npm run versione`, poi `npm test`. Il primo comando cambia la versione in `sw.js`; senza, i telefoni che hanno già l'app non ricevono la modifica (e il test lo segnala).
