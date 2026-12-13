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

## Prove

Vedi la sezione "Esito delle prove" in fondo (aggiornata con le esecuzioni).

## Tornare indietro

- **Solo la Fase 2**: non unire `fase2-immersiva`; se già unito, `git revert` dei commit della Fase 2 (d7d32fa e
  successivi su `fase2-immersiva` dopo 5e4e3a0). La preferenza `dg-home-preset-v1` resta nel telefono ma non si legge
  più; nessun dato dell'utente cambia.
- **Fase 1.1**: non unire `fase1-1-nomi-fluidita`; se già unito, `git revert` di 5e4e3a0, del commit successivo e di
  4d964d0 (carosello) e/o d072bd3 (griglia), separatamente. Nessun dato salvato da cancellare.
- In tutti i casi niente cambia nei dati del catalogo, nella collezione, nei mazzi o nel Backup.
