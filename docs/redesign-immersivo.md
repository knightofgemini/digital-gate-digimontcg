# Redesign immersivo · Fasi 1.1 e 2 (13 dicembre 2026)

Brief: `Digital-Gate-Immersive-Claude.md` (ricostruito dalla conversazione del 12 dicembre 2026). Il riferimento
visivo `Digital-Gate-Immersive.png` non era allegato a questa sessione: la grafica segue la descrizione scritta del
brief (Home a tutta altezza dietro la barra di stato, logo a sinistra e notifiche a destra, categoria e codice, titolo
in corsivo marcato, "Esplora set", indicatori, gradiente, viola di Time Stranger e ambra di Blast Ace).

Base: ramo `fase1-2-rifiniture` (994afa6), che contiene già Fasi 1, 1.1 (patch dei nomi), 1.2, 2, 3 e 4 della
rifinitura del 12-13 dicembre. Nessuna modifica ad Asset Studio, firma, dati o logiche della collezione.

## Rami e commit

| Ramo | Commit | Contenuto |
| --- | --- | --- |
| `fase1-1-nomi-fluidita` | d072bd3 | Griglia: contatori e prezzi allineati tra carte vicine, scorrimento del nome solo oltre 1 dp |
| | 4d964d0 | Carosello In evidenza con `HeroPager` (7 s, 600 ms, indicatori segmentati, pausa in sottofondo) |
| | 5e4e3a0, ultimo | Correzioni del gesto e dell'avanzamento (posizione seguita dal tempo trascorso) |
| `fase2-immersiva` (= Fase 1.1 + Fase 2) | d7d32fa | Home immersiva, palette, campanella, contatori, Ultime uscite, personalizzazioni |
| | altri | Prove (`tools/rn_immersiva.py`, `prova-emulatore.yml` → `immersiva`), APK di prova, ritocchi |

Interventi sulla fluidità (HeroPager, Fase 1.1) e sul design (homeHero, Fase 2) sono in commit separati.

## File modificati

Fase 1.1: `rn/src/items.tsx`, `rn/src/gridNameLogic.ts`, `rn/src/app/prodotto/[id].tsx`, `rn/src/home.tsx`,
`rn/src/HeroPager.tsx` (nuovo), `rn/src/heroPagerLogic.ts` (nuovo), `rn/scripts/grid-names.test.mjs`,
`rn/scripts/hero-pager.test.mjs` (nuovo).

Fase 2: `rn/src/homeHero.tsx` (nuovo), `rn/src/home.tsx`, `rn/src/app/(tabs)/index.tsx`, `rn/src/chrome.tsx`,
`rn/src/News.tsx`, `rn/src/dataupd.ts`, `rn/src/homeLogic.ts`, `rn/src/homePreset.ts` (nuovo),
`rn/src/heroPalette.ts`, `rn/src/heroPaletteLogic.ts`, `rn/src/heroPalette.json` (nuovi),
`rn/src/app/personalizzazione.tsx`, `rn/scripts/home-logic.test.mjs`, `rn/scripts/hero-palette.test.mjs` (nuovo),
`tools/hero_palette.py`, `tools/hero_palette_fix.json` (nuovi).

Prove e consegna: `tools/rn_immersiva.py`, `.github/workflows/prova-emulatore.yml` (opzione `immersiva`),
`.github/workflows/apk-test-immersiva.yml`, `CLAUDE.md`, questo file.

## Prove eseguite

**Su computer (sandbox):** controllo dei tipi (`npx tsc --noEmit`) senza errori; lint temporanea con
`eslint-config-expo` sui file toccati (nessun errore nuovo, solo regole del nuovo compilatore React che segnalano anche
il codice già esistente); 7 file di test (`node --experimental-strip-types --test scripts/*.test.mjs`) tutti superati,
nuovi `hero-pager.test.mjs` (10) e `hero-palette.test.mjs` (4), `home-logic.test.mjs` (22).

**Su emulatore** (`prova-emulatore.yml` → `immersiva`, Android 14 pixel_6 1080×2400, senza scheda grafica, profilo
vuoto, stesso emulatore per prima e dopo; esecuzione 49139151032 per il confronto, 49123161212 e 49126498370 per
personalizzazioni e griglia; foto e video nel ramo `rn-shots` dell'ultima esecuzione):

| Misura (fotogrammi al secondo dell'emulatore) | Prima (fase1-2) | Dopo |
| --- | --- | --- |
| Home ferma, banner in vista, 11 s | 4,9 | 10,4 |
| Dito sul banner (avanti e indietro) | 8,9 | 10,1 |
| Trascinamento verticale dal banner | 10,0 | 10,2 |
| Gesto diagonale | 6,4 | 11,2 |
| Scorrimento in giù / in su | 7,5 / 12,0 | 7,6 / 10,9 |
| Home ferma, banner fuori vista | 0 | 0 |
| Avvio a freddo (ms, una misura) | 1753 | 5127 (altra esecuzione: 2042-3621) |

Obiettivo: 60 fps su schermo a 60 Hz. **Misurato: nessun dato valido sul telefono finora.** L'emulatore senza scheda
grafica non arriva mai sopra ~12 fps (vedi "Home leggera" in CLAUDE.md): i numeri servono solo al confronto. Con il
banner in vista il dopo disegna circa il doppio dei fotogrammi del prima perché l'indicatore ora avanza in modo
continuo (animazione del telefono, come chiesto dal brief) invece che a passi di 250 ms; fuori vista entrambi zero.
Verificati sulle registrazioni: passaggio automatico, scheda dopo e scheda prima col dito, ultima → prima in avanti,
scorrimento verticale che parte dal banner, griglia con contatori e prezzi allineati, ripiego senza illustrazione
sotto la barra, movimento ridotto, schermo stretto (360 dp), foro della fotocamera dell'emulatore.

**Limiti:** (1) con la personalizzazione **Compatta** l'emulatore si è bloccato tre volte su tre subito dopo
l'apertura della Home (registro Android fermo, nessun errore dell'app; come il blocco noto della Home piena):
**nessuna foto di Compatta**, da provare sul telefono. (2) Ritorno dal sottofondo: dopo 10 s la scheda era ancora la
stessa nella prima versione della prova; nell'ultima la scheda successiva compare 0,8 s dopo il rientro (indicatore
quasi pieno al momento dell'uscita): da confermare sul telefono. (3) Tema chiaro/scuro: le foto sono nel tema
dell'emulatore (chiaro); campanella e tema alternativo non fotografati per lo stesso blocco. (4) Nessuna prova sul
telefono eseguita da me: l'APK «Digital Gate Test» (esecuzione 49139152699 di `apk-test-immersiva.yml`, allegato 7
giorni) è pronto per questo.

## Tornare indietro

- **Solo la Fase 2**: non unire `fase2-immersiva`; se già unito, `git revert` dei commit della Fase 2 (d7d32fa e
  successivi su `fase2-immersiva` dopo 5e4e3a0). La preferenza `dg-home-preset-v1` resta nel telefono ma non si legge
  più; nessun dato dell'utente cambia.
- **Fase 1.1**: non unire `fase1-1-nomi-fluidita`; se già unito, `git revert` di 5e4e3a0, del commit successivo e di
  4d964d0 (carosello) e/o d072bd3 (griglia), separatamente. Nessun dato salvato da cancellare.
- In tutti i casi niente cambia nei dati del catalogo, nella collezione, nei mazzi o nel Backup.

## Correzioni dopo la prima prova sul telefono (13 dicembre 2026, sera)

Richieste dell'utente: tolta la luce colorata che scendeva sotto il carosello; l'indicatore della scheda nuova parte
vuoto (prima restava pieno per tutto il passaggio e poi si svuotava; correzione anche su `fase1-1-nomi-fluidita`);
"Ultime uscite" con le copertine verticali di prima (stesse misure, `coverSize`, con l'avanzamento), al posto dei banner
16:9. In più: con la Home scorsa, fondo pieno dietro ora e batteria (il titolo del banner passava sotto la barra di
stato). Emulatore: esecuzione 49144213994 (Home, indicatori controllati fotogramma per fotogramma); APK di prova:
esecuzione 49144213456.
