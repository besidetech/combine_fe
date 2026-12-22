# COMBINE frontend

React, TypeScript e Vite. Riprende da Electro la struttura applicativa e il login
Keycloak, con percorsi specifici WDP/BGP e dati reali delle API COMBINE.

Temporaneamente il backend è configurato con `AUTH_MODE=local`: il login è
**admin / admin**, senza chiamate a Keycloak, con sessione locale di 8 ore.
La schermata rileva la modalità dal backend. Ripristinando `AUTH_MODE=keycloak`
e ricreando API/worker viene riattivato il flusso Electro già presente.

L’avvio completo e la configurazione sono in [../combine_be/README.md](../combine_be/README.md).

```bash
npm ci
npm run dev    # localhost:8081, proxy API localhost:8001
npm run build # TypeScript e bundle statico
npm test      # Selezione carichi e trasformazione dell’orizzonte (Node 22+)
```

Schermate: login, dashboard, BGP quantità/prezzi e percorso completo, WDP,
catalogo offerte, storico, dettaglio con grafici/tabelle,
anteprima e conferma proposte, dati energetici e appartenenze alle aggregazioni.

La scheda iniziale **Nuovi dati** offre editor guidati per offerte, profili multigiorno, carichi, accumuli e prezzi. Il percorso Dati → Configurazione → Riepilogo prepara gli input attraverso API
native: non richiede file originali. Gli input supportano inoltre esempi inclusi
nell'immagine backend, Excel/.inc, dati salvati, selezione
dei carichi e aggiornamenti espliciti da risorse DB. Le richieste conservano una
copia immutabile dei dati usati e il collegamento ai file originali. Il risultato
WDP da catalogo conserva ID originali delle offerte e dei prosumer.

L’orizzonte predefinito parte dalla mezzanotte locale di domani. Gli indici delle
finestre dei carichi sono 1..T, come nei sorgenti; i grafici delle ore sono 0..T-1.
L'editor supporta fino a 1000 periodi e mantiene le etichette dei periodi esistenti.
Se si estende l’orizzonte oltre il profilo disponibile, questo viene ripetuto con
avviso esplicito. I dati non sono sostituiti con risultati dimostrativi.
Numero scenari energetici/prezzi, seed, dispersioni e probabilità sono configurabili.
Il primo giorno tipo e accumulo disponibile sono usati per i nuovi dati; selezionare
accumulo 0 consente di calcolare senza accumulo. Gli esempi originali suggeriscono
separatamente le proprie impostazioni.

`VITE_API_PROXY_TARGET` modifica il proxy di sviluppo; `VITE_KEYCLOAK_URL`,
`VITE_KEYCLOAK_REALM` e `VITE_KEYCLOAK_CLIENT_ID` sono configurabili in sviluppo.
Il target produzione serve il bundle con Nginx non root e proxy locali per API
e Keycloak Electro. Le dipendenze hanno un lockfile dedicato; `npm audit fix` ha
aggiornato le versioni compatibili ereditate da Electro (audit finale: 0 vulnerabilità).
Il Compose server in `combine_be/compose.deploy.yaml` usa soltanto immagini,
senza montare repository o directory del computer di sviluppo. Il backend comunica
realm/client Keycloak al frontend; il proxy legge `KEYCLOAK_URL` all'avvio.

La build e l’erogazione HTTP nei container sviluppo/produzione sono verificate.
Il collaudo browser usa Chrome headless. Il login con credenziali Keycloak reali resta da verificare.
Le funzioni correnti e le prove manuali sono descritte in [UI_USABILITA.md](../combine_be/docs/UI_USABILITA.md).
