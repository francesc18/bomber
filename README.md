# Bomber (nome provvisorio)

App web per tenere traccia delle proprie partite e dei propri gol, con omino 3D, grafici e figurina.

- I dati restano nel browser (`localStorage`). Non c'è un server.
- Nessuna compilazione: sono file statici. Per provarla: `npm start` e apri http://localhost:8080
- Test dei calcoli: `npm test`

`js/stats.js` calcoli e backup, `js/store.js` salvataggio, `js/omino.js` 3D, `js/grafici.js` grafici, `js/viso.js` viso dalla foto, `js/app.js` interfaccia, `sw.js` uso senza rete.
Se aggiungi un file, aggiungilo anche all'elenco in `sw.js`.

MediaPipe è ferma di proposito alla versione 0.10.21: la 1.5.0 contiene codice che invia statistiche d'uso a Google.

Librerie incluse: three.js (MIT), MediaPipe Tasks Vision 0.10.21 con il modello Face Landmarker (Apache 2.0) e i caratteri Barlow (OFL).
