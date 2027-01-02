# Digital Gate - Digimon TCG

Catalogo non ufficiale del Digimon Card Game (carte **in inglese**) con collezione, prossime uscite, deckbuilding, lista
ban, prezzi e scansione delle carte. Dal 3 novembre 2026 è **un'app Android** scritta in React Native/Expo (cartella
`rn/`). Su GitHub Pages c'è il **sito** (dal ramo `sito`, dicembre 2026: la stessa app nel browser, con pagine proprie per
computer, cartella `sito/`) e il **deposito** dei file che l'app prende da internet (carte nuove, immagini, prezzi, copia del
motore della scansione). La pagina per scaricare l'APK è `/scarica`.

- Pagina e deposito: https://knightofgemini.github.io/digital-gate-digimontcg/
- APK (sempre l'ultimo): https://github.com/knightofgemini/digital-gate-digimontcg/releases/download/latest/DigimonSetTracker.apk
- Repository: `knightofgemini/digital-gate-digimontcg` (pubblico)
- Vecchia app (HTML + Capacitor) in archivio: etichetta `vecchia-app`, release `vecchia-app`, note in `docs/vecchia-app.md`
  (riferimento per come funzionava ogni schermata e per le scelte dell'utente, che la nuova app ripete).

## Come lavorare con l'utente

- **Rispondere sempre in italiano.** Interfaccia di app e sito in italiano e inglese (`tx("…")`, vedi "Lingua dell'app").
- **Mostrare un'anteprima prima di pubblicare**: lavorare su un ramo (es. `feature-x`) e mostrare **le foto su
  emulatore** (`prova-emulatore.yml`). **Niente APK di prova di propria iniziativa** (scelta dell'utente, 11 novembre
  2026: "bastano le foto"): `apk-prova.yml` solo se lo chiede lui. Fondere in `main` e pubblicare **solo dopo l'ok**
  ("vai", "pubblica", "okay").
- Dopo la pubblicazione, aspettare che il flusso finisca e confermare (APK dal link sopra; l'app propone da sola
  l'aggiornamento).
  **Niente messaggi intermedi** ("è partita", "sto aspettando"): rispondere solo a lavoro finito (scelta dell'utente,
  11 novembre 2026).
- Spiegazioni semplici, senza gergo tecnico; l'utente non è uno sviluppatore.
- **Testi: regola mista** (27 dicembre 2026, sostituisce la forma tutta impersonale; ramo `testi-chiari`): impersonale per titoli, etichette,
  conferme e domande («Mazzo salvato», «Eliminare il mazzo?»); «tu» per istruzioni, errori da risolvere e dati a rischio («Riprova», «Usa una
  foto»). Mai «io» né «voi», mai «mio/tuo» nei titoli, una riga quando possibile, niente esclamazioni. **Ogni frase finisce con il punto**
  (descrizioni, avvisi, errori); non titoli, pulsanti, valori, domande e campi di ricerca. Parole fisse: **carta** = codice
  (BT1-010), **versione** = una sua stampa (mai «stampa» nelle etichette), **copie** = pezzi posseduti; «possedute» / «mancanti».
- **Niente testi di spiegazione nell'app e nel sito** (scelta dell'utente, 26 dicembre 2026, ramo `testi-puliti`): titoli, valori e
  pulsanti bastano. Niente frasi sotto i titoli o sotto le opzioni che raccontano a cosa servono. Restano, in poche parole: errori,
  conferme di ciò che si cancella, codice di recupero, Privacy, crediti e fonti dei dati.
- L'utente non può fare test qui: chiedere conferma quando qualcosa va provato su telefono (aggiornamento, gesti, scansione).
- Obiettivo dell'utente: **app autonoma**. Catalogo dentro l'APK; da internet solo ciò che è troppo pesante o cambia
  spesso (immagini HD, carte nuove, prezzi), e **solo dal suo GitHub**: niente siti esterni (scelta del 3 novembre 2026).

## Regole fisse sul contenuto

- **Non tradurre MAI il testo delle carte** (effetti, nomi, tratti, keyword, colori nei tag): resta in inglese esattamente come stampato.
- I nomi lunghi si **rimpiccioliscono per stare su una riga** (se non basta, su due righe).
- Prodotti ordinati **dal più recente al più vecchio** per data di uscita.
- Dentro un prodotto le carte sono in **ordine di numero**, raggruppate in: `Regular`, `Alternative Art`, `Ristampe`, `Ristampe · Alternative Art`.
- **PB (Premium Bandai)**: mostrano solo `Ristampe · Alternative Art`.
- **AD1 (Digimon Generation)**: ordine e sezioni speciali: `Regular`, `Alternative Art`, `Ristampe`, `Ristampe · Alternative Art` (arte nuova), `Ristampe · Gold Border`. Classificazione in `tools/ad1_class.json` (gold/new/same), verificata sulle immagini.
- Stelle/SP delle alternative art in `tools/alt_marks.json` (1 = ★, 2 = ★★, "SP").

## Struttura del progetto

- `rn/` – **l'app** (Expo Router, TypeScript; note in `rn/AGENTS.md` e in fondo a questo file). Dati delle carte copiati
  dentro l'APK da `rn/scripts/sync-data.js`; motore della scansione (Tesseract.js) preparato da `rn/scripts/ocr-files.js`
  e copiato negli asset da `rn/plugins/withOcrAssets.js`.
- `sito/` – **il sito** (note in fondo, "Sito"). Si appoggia a `rn/` senza modificarlo: non entra nell'APK.
- `android-res/` – icone Android di Digital Gate (adattive, rotonde, a tema), copiate sopra quelle di Expo.
- `android-keys/debug.keystore` – chiave **vecchia** dell'APK, pubblica (il repository è pubblico). **Non toglierla**: serve
  ancora per dichiarare il passaggio alla chiave nuova. La **chiave nuova** (26 dicembre 2026, richiesta dell'utente) sta solo
  nei segreti `ANDROID_KEY` (pfx in base64) e `ANDROID_KEY_PASSWORD` e sul PC dell'utente, che l'ha creata con
  `tools/nuova_chiave.ps1`: **non cambiarla né chiederla in chat**; persa quella, niente più aggiornamenti. Firma in
  `tools/firma_apk.sh` (da `apk.yml`): chiave nuova da Android 9, vecchia fino ad Android 8, ritorno alla vecchia vietato.
  Un APK firmato solo con la vecchia non si installa più sopra l'app. Prova su Android 9, 12 e 14 con chiave usa e getta:
  `firma-prova.yml` (dati conservati, chiave vecchia rifiutata).
- `src/` – dati: `data.json`, `products.json`, `prices.json` (ripiego dei prezzi), `banners/`, `logos/`, `errata/`,
  `icons/` (marchio Digivice, sorgente `digital-gate-mark.svg`), `sito/` (pagina di download, icone del sito e
  `sw.js` che chiude il service worker della vecchia app nei browser che l'avevano aperta).
- `tools/build.py` – prepara `www/`: il sito (`sito/build.py`; se non riesce resta la pagina di download di `src/sito/`), `dati/` (carte e prodotti + `ver.json`), `ocr/`.
- `src/data.json` – dati generati (non modificare a mano): carte, prodotti, versioni, prossime uscite, banner, lista ban, errata.
- `tools/merge_set.py CODICE…` – aggiorna in `src/data.json` **solo** i prodotti indicati (rigenera tutto con `make_data2.py` in un file a parte, `DATA_OUT`, e prende solo quei prodotti, rinumerando gli indici): il resto del catalogo non cambia. Da usare per gli **spoiler** (es. `python3 tools/merge_set.py BT27` ogni volta che TakaOtaku aggiunge carte svelate). Una rigenerazione completa porterebbe anche le modifiche di TakaOtaku alle altre carte (ottobre 2026: tolte le spiegazioni di ＜Alliance＞, testi cambiati di EX13-064 ecc., nuove versioni in BT14/ST7), da controllare prima.
- `tools/make_data2.py` – genera `src/data.json` dalla raccolta TakaOtaku (`PreparedDigimonCardsENG.json`, repo `TakaOtaku/Digimon-Card-App`, clonata in `/home/claude/TakaOtaku_Digimon-Card-App`). Contiene nomi set e prodotti PB; prossime uscite in `tools/upcoming.json`.
- `tools/fetch_images.py` – scarica immagini carte (ufficiali HD, ripiego TakaOtaku) in `www/img/f` (grandi) e `www/img/t` (miniature), con cache.
- `tools/fetch_banners.py` + `tools/banners.json` – banner HD dei prodotti per la Home (`W/` sito ufficiale, `L/` copia salvata in `src/banners/`), con ritaglio per togliere date/testi promo e tenere il logo.
- `tools/fetch_products.py` + `tools/product_fixes.json` – caratteristiche dei prodotti dal sito ufficiale (uscita anche per regione, pre-release, prezzo, numero di carte, contenuto, rarità, immagine della confezione) in `src/products.json`, una voce per codice set; parte dall'indice del ramo `set-assets`. Va rilanciato quando escono prodotti nuovi (anche via `analysis.yml`). L'app li legge da `src/products.json` (dentro l'APK) e da `www/dati/products.json` (carte nuove).
- `tools/fetch_product_images.py` – confezioni (`pk` in `products.json`) in `www/prod/CODICE.webp`.
- `tools/apply_errata_images.py` – mette le immagini post-errata (`src/errata/KEY.webp`) come principali e salva l'originale in `www/img/pre/`.
- **Link (Appmon)**: `make_data2.py` scrive in `extra` anche `LinkReq:` (requisito e costo, es. `[Link] [Appmon] trait: Cost 3`) e `LinkDP:` (es. `+3000 DP`) prima di `Link:` (effetto); la scheda carta mostra in "Regole Link" requisito e costo, poi l'effetto e **in fondo** l'etichetta verde "LINK DP" con il valore (`linkFx`, `.ldpa`; scelta dell'utente, scartata la striscia verticale a destra). Ottobre 2026: aggiunti ai dati esistenti (77 carte) senza rigenerare tutto.
- Formato carta in `data.json`: `[code,name,lv,colors,ct,form,attr,sp(trait),dp,play,evo,eff,inh,sec,extra,rar,setId,{x}]`; `x.d` = lato Option delle Digimon/Option, `x.o` = spiegazione Overflow.
- Formato set: `{id,code,name,type,n,date,v:[idx | [idx,suf,versionIdx,mark,cls]]}`.
- `tools/img_versions.py` – `www/img/v.json`: immagini cambiate dall'ultima pubblicazione (l'app le riscarica).
- `tools/rn_shots.py`, `rn_gestures.py`, `rn_mazzo.py`, `rn_scan.py` – prove su emulatore (foto delle carte, gesti, ricerca del mazzo con la tastiera, scansione senza rete).

### Correzioni ai dati (sopravvivono agli aggiornamenti TakaOtaku)

- **Spoiler (BT27 Ignition of X, ottobre 2026)**: TakaOtaku elenca tutti i numeri del set e le carte non ancora svelate hanno il nome `[[:Category:|]]`: `make_data2.py` le salta (`placeholder`), e salta anche i prodotti senza nome in `NAMES` (es. EX14, che ha già 5 carte svelate: aggiungerlo a `NAMES`/`DATES` quando lo si vuole). Il lato Option delle Digimon/Option non ancora trascritto in `official_extra.json` viene da TakaOtaku (`optionCardEffect`, colore `optionCardColourRequirement`, costo = costo della carta) con le spiegazioni stampate sulle carte BT27: Use Req. "(Specified conditions meet color requirements.)", Arts Digivolve. Carte BT27 controllate una per una sulle immagini di anteprima (`tools/probe_spoiler.py` via `analysis.yml` con gli id separati da virgola): corretti BT27-020 DP, BT27-051 livello/forma/digievoluzione, BT27-067 costo, BT27-082 attributo e testo; segni ★ delle alternative in `alt_marks.json`. `_hold_versions` in `card_fixes.json`: versioni annunciate ma ancora senza immagine (BT27-103_P2), da togliere quando l'immagine arriva. Immagini: `fetch_images.py` usa come ultimo ripiego l'anteprima `web-garage.takaotaku.de/CODICE-Sample.webp` (951×1295, con SAMPLE), la segna `spoiler` in `sample.json` e a ogni build riprova le fonti normali per sostituirla. L'anteprima ha un margine bianco e angoli arrotondati: `tools/spoiler_trim.py` ritaglia la sola carta (lati riconosciuti dalla cornice, altezza dalle proporzioni ufficiali 430×600 e carta centrata, perché sopra/sotto le carte dal fondo bianco si confondono col margine) e riempie gli angoli con i colori del bordo (24 ottobre 2026, segnalato dall'utente); `SPV` in `fetch_images.py` = versione del ritaglio (cambiandola le anteprime salvate nella cache di Actions si riscaricano) e nell'app `?sp=2` (cambiandolo il telefono riscarica le anteprime). Nell'app (`soonSet`, `spoilerSet`, `spoilerN`): un set con data futura non compare tra i prodotti usciti né tra i recenti; la sua voce "In arrivo" mostra "Spoiler · N carte svelate" e apre la pagina del set con le carte e il riquadro "In arrivo · data" (`.spnote`); le immagini delle sue carte hanno `?sp=1` nell'indirizzo (`imgQ`), così all'uscita il telefono riscarica quelle ufficiali.
- **BT28 Abyss of X (14 dicembre 2026, richiesta dell'utente "crea anche la sezione per BT28")**: aggiunto come EX14
  (`NAMES` e `DATES` in `make_data2.py`, data `2027-03-31`: si sa solo il mese, marzo 2027, da un resoconto della
  community). Le carte svelate (TakaOtaku: BT28-039 Magnamon (X Antibody) con l'alternativa _P1, BT28-101) entrano con il
  filtro automatico di `spoiler.yml` (immagine e testo completo), avviato a mano subito dopo.
- **EX14 Malevolent VII (24 ottobre 2026)**: aggiunto come BT27 (data `2027-01-31` in `DATES`: è noto solo il mese, l'ultimo giorno lo tiene "in arrivo" per tutto gennaio). Svelate 2 carte (EX14-012, EX14-054), controllate sulle immagini (corretto il testo di EX14-012: "until the end of your opponent's turn"); le 3 alternative art annunciate non hanno ancora immagine e sono in `_hold_versions`.
- **BT27, spoiler del 25 ottobre 2026**: pubblicate dopo il controllo sulle immagini BT27-008, 009, 013, 015, 015_P1 (★), 087, 101 (corretti: BT27-008 "[Kyokyomon]" nella Digievoluzione speciale, BT27-015 "trash their", BT27-087 spazio prima della virgola, con ` `). **`_hold` in `card_fixes.json`** ({codice: motivo}): carte svelate ma tenute da parte, saltate da `make_data2.py` come `_remove`; `spoiler_check.py` segnala quando arriva l'immagine (se il motivo contiene "sbagliata" conta solo l'immagine ufficiale). Tenute da parte: BT27-074, 078, 081, 083, 085 (senza immagine, testo incompleto), BT27-096 (senza immagine), BT27-097 (l'anteprima TakaOtaku `BT27-097-Sample` è in realtà Keenan Crier BT27-096); in `_hold_versions` anche BT27-035_P2.
- **BT27, spoiler del 3 novembre 2026**: il controllo automatico ha pubblicato 35 carte/alternative (tra cui le tenute da parte BT27-074, 078, 081, 083, 085, 096); ★ di BT27-034_P1, 052_P1, 085_P1 controllate sulle anteprime TakaOtaku (riquadro del numero: una stella) e aggiunte in `alt_marks.json` e, a mano, nelle voci del set in `src/data.json`. Tenute da parte: BT27-032 (senza immagine), BT27-052_P2 e 085_P2.
- **Controllo giornaliero degli spoiler, pubblicazione automatica con filtro** (31 ottobre 2026, scelta dell'utente: niente più "vai" per gli spoiler). `.github/workflows/spoiler.yml` (ogni giorno alle 05:37 UTC, o a mano; con "prova" i dati vanno solo nel ramo `spoiler-auto-prova`, senza pubblicazione né avviso) clona TakaOtaku in `$TAKA` e lancia `tools/spoiler_check.py --apply --auto`: per i prodotti con data futura entrano nel catalogo **solo** le carte con immagine (anteprima TakaOtaku o ufficiale) e testo che supera il controllo automatico (`incompleta`: nome/tipo/colore/rarità, livello/DP/costo/digievoluzione delle Digimon, Lv.3/4 senza effetti, segnaposto tipo `??`/TBA, parentesi non chiuse, righe che finiscono a metà). Le altre vanno in `_hold` con motivo e data ("senza immagine (dal AAAA-MM-GG)"), le alternative senza immagine in `_hold_versions`; ogni giorno si ricontrollano ed entrano da sole quando l'immagine c'è e il testo passa il controllo (con immagine ma testo "incompleto" da 5 giorni entrano comunque; con "sbagliata" nel motivo conta solo l'immagine ufficiale). Se cambia qualcosa: commit di `src/data.json` + `card_fixes.json` su **main** e avvio di `build.yml` (`gh workflow run`, perché i push fatti con il token di Actions non avviano altri workflow) → deposito del sito (`www/dati`), che l'app scarica da sola: niente APK nuovo. Avviso via mail: segnalazione "Spoiler del GG/MM/AAAA" con l'elenco (pubblicate, tenute da parte, entrate) aperta e subito chiusa; stato nel ramo `spoiler-stato` per non ripetere lo stesso avviso. Restano a mano: prodotti nuovi senza nome in `NAMES`, segni ★ in `alt_marks.json`, correzioni del testo segnalate dall'utente. Prova locale: `--noimg` / `--allimg` al posto delle immagini vere. Prima del 31 ottobre i dati andavano nel ramo `spoiler-nuove` e si pubblicavano dopo il controllo sulle immagini e il "vai".
- **Canale Telegram come fonte degli spoiler (7 novembre 2026, scelta dell'utente)**: https://t.me/DigimonExpanseTCG
  pubblica ogni carta svelata come "Nome [Alternative Art] (CODICE)" + "#PRODOTTO #NomeProdotto" + una foto (inglese,
  con SAMPLE), di solito verso l'1:30, le 7, le 13:30 e le 16 (ora italiana). `telegram.yml` (a mano) legge la pagina
  pubblica `t.me/s/…` con `tools/telegram_fetch.py` e salva `posts.json` + `foto/` nel ramo `telegram`.
  `tools/telegram_todo.py TGDIR [--apply]` (con `TAKA`): alternative art dei **Premium Bandai** (ristampe, testo già
  noto) aggiunte da sole in `tools/telegram_cards.json` con id `CODICE_PTnn` (nn = numero del PB) e foto in
  `src/telegram/`; foto alle carte tenute da parte "senza immagine"; carte nuove che TakaOtaku non ha ancora: foto
  copiata e carta **da trascrivere a mano** (Claude, dalla foto, testo esatto) in `telegram_cards.json` (formato
  TakaOtaku, modello stampato dallo script); alternative di BT/EX/ST solo segnalate. `make_data2.py` usa le voci di
  `telegram_cards.json` **solo finché TakaOtaku non ha la stessa carta** (le `_PTnn` finché TakaOtaku non elenca la carta
  in quel PB): poi vale il testo di TakaOtaku. `fetch_images.py` usa `src/telegram/CODICE.jpg` come ultimo ripiego
  (ritagliata con `spoiler_trim`, segnata `spoiler`, sostituita appena c'è l'immagine ufficiale); `spoiler_check.py`
  la conta come immagine (non come ufficiale). Prodotti aggiunti per questo: **ST25/ST26** (carte numerate BD01/BD02,
  `PREFIX` in `make_data2.py`, uscita 4 dicembre 2026), **PB27/PB28** (nella lista `PB`, data `2027-06-30`).
  **Attività programmata di Claude** "Spoiler Digital Gate" (4 volte al giorno: 2:00, 8:00, 14:00, 17:00 ora italiana,
  orari scelti dall'utente perché il cron di `spoiler.yml` partiva con 5-8 ore di ritardo): avvia `telegram.yml`,
  esegue `telegram_todo.py --apply`, trascrive le carte nuove, fa il commit su main e avvia `spoiler.yml` (filtro e
  pubblicazione automatica di sempre); `spoiler.yml` resta anche col suo orario come riserva.
- **LM09 Distancia Cero (2 dicembre 2026, richiesta dell'utente)**: uscito (USA 2 novembre, altre regioni 27 novembre); aggiunto con `merge_set.py LM09` (LM-063…068 → LM09 in `make_data2.py`, data `2026-11-02` come LM08 con la data USA, lista ufficiale delle 27 ristampe in `OFFICIAL`, tolto da "In arrivo"). Testi controllati sulle foto del canale Telegram: corretti in `card_fixes.json` LM-063/064/065 (TakaOtaku aveva "While you have don't have" e il testo del ＜Delay＞ diverso dallo stampato) e in `official_extra.json` il lato Option di LM-067 ("Specified cards let you ignore color requirements."). Stesse correzioni per le carte Training di LM08 (LM-057…062), controllate sulle immagini ufficiali (`probe_spoiler.py` via `analysis.yml`) e applicate con `merge_set.py LM08`.
- **Prodotti che escono da soli (2 dicembre 2026, richiesta dell'utente: "quando un prodotto esce ufficialmente, fallo uscire")**: `tools/release.py` dà il giorno di uscita di una voce "In arrivo" (prima data `rel` di `src/products.json`, "AAAA-MM" = ultimo giorno del mese; altrimenti `from` se `prec` "day", `to` se "month"; "none" mai) e il giorno di oggi in Italia (`OGGI=AAAA-MM-GG` per le prove). `make_data2.py` (lista `UPCOMING` ora in alto): dal giorno di uscita il prodotto prende il nome dalla sua voce se manca in `NAMES`, la data non può essere dopo il giorno di uscita, i PB non in lista `PB` entrano se qualche carta li nomina, le carte LM vanno nel prodotto scritto nelle note TakaOtaku ("LM-09: …"), e la voce esce da "In arrivo" solo se il prodotto è nel catalogo (senza carte resta, con "Uscito"). `tools/release_check.py --apply` (in `spoiler.yml` dopo `spoiler_check.py`, quindi ogni mattina e 4 volte al giorno con l'attività programmata): aggiunge i prodotti usciti con `merge_set`, corregge la data, toglie la voce da "In arrivo", pubblica e manda la mail ("Prodotti usciti"). Provato con OGGI=2026-12-04 (ST25/ST26 escono) e con i dati di prima di LM09 (entra con 6 carte e 33 versioni).
- **Prodotti nuovi dal sito ufficiale (14 dicembre 2026, richiesta dell'utente; scelte: ogni settimana, pubblicazione da
  sola)**: la lista "In arrivo" ora sta in `tools/upcoming.json` (prima `UPCOMING` dentro `make_data2.py`). In
  `set-assets.yml` (ogni lunedì), dopo loghi e artwork: `fetch_products.py out --unisci` (dettagli dal sito; con
  `--unisci` restano i dati di prima che la pagina non mostra più, perché dopo l'uscita Bandai toglie a volte data e
  contenuto; se le date scendono sotto il 90% si tengono i dettagli di prima) e `tools/new_products.py out/index.json
  --apply`: prodotti dell'indice non ancora nell'app con uscita futura → voce in `upcoming.json` (nome dal titolo
  ufficiale senza "BOOSTER"/"STARTER DECK"…, tipo, date e nota in italiano); voci già presenti → date e nota aggiornate
  se il sito ne dà di diverse; banner per buste e mazzi = `bnr.jpg` 800×600 col taglio `[0,0,1,0.8]` (toglie "In stores
  …"), per PB e LM solo segnalato (testi in posizioni diverse: taglio a mano). `make_data2.py` dà ai BT/EX/ST in arrivo
  con una data il nome per gli spoiler (`NAMES`) e la data (`DATES`), così le loro carte entrano da sole. Poi commit su
  main, `build.yml` e mail "Prodotti del GG/MM/AAAA". Restano a mano: loghi, tagli della Home (editor), nomi da
  ritoccare (es. "·" degli ST). Prova senza pubblicare: `analysis.yml` con `tools/probe_new_products.py`.
- `tools/card_fixes.json` – 96 correzioni verificate sulle immagini ufficiali (livello, costi, digievoluzioni, attribute, trait, rarità, DP…), testi delle **errata Bandai** (`text`: sostituzioni; attenzione agli spazi non separabili `\u00a0` della fonte) e voci da rimuovere (`_remove`; versioni alternative in `_remove_versions`, es. ST24-11_P2/_P3 in BT26, tolte su richiesta il 24 ottobre 2026 perché senza immagine).
- **Controllo delle rarità (4 dicembre 2026, richiesta dell'utente)**: tutte le 4606 carte confrontate con le liste ENG/JAP/wiki di TakaOtaku (diverse solo le 13 già corrette in `card_fixes.json`) e i conteggi per rarità con `src/products.json`. BT27 confrontato carta per carta con la lista ufficiale (world.digimoncard.com/cards/?search=true&category=522040): unico errore BT27-044 Gekkomon C → **U** (`card_fixes.json`). Verificati e giusti: P-035…040 Memory Boost in SR (stampato "P-035 SR"); in AD1 le ristampe BT12-002 (U), BT12-043 (SR), BT20-100 (U) hanno la rarità originale anche sulla lista ufficiale AD1 (category=522035): la dicitura TakaOtaku "Foil - Rare" di quelle versioni è sbagliata, non la rarità.
- `tools/official_extra.json` – dalla lista carte ufficiale EN: lato Option delle Digimon/Option (10 BT26/EX13 trascritti dalle immagini) e testo Overflow.
- `tools/banlist.json` – lista ban/restrizioni (in vigore dal 1 set 2026, fonte https://world.digimoncard.com/rule/restriction_card/). Va aggiornata a mano quando Bandai la cambia.
- Errore noto della fonte corretto in `make_data2.py`: tratto e costo invertiti (`w/[3] trait: Cost DS` → `w/[DS] trait: Cost 3`).

### Prezzi

- Dati: `tools/cardmarket_prices.py` (file pubblici Cardmarket, gioco 17: catalogo + guida prezzi giornaliera; API CardTrader, gioco 8, con il segreto `CARDTRADER_TOKEN` creato dall'utente). Abbinamento per prodotto: espansione Cardmarket con più carte del codice del prodotto; per numero ordine di inserimento (V1, V2…) = Regular, ★, ★★, SP solo se i prezzi salgono; le carte CardTrader indicano il prodotto Cardmarket (`card_market_ids`) e il tipo nel numero (`a` ★, `rp` ★★, `sp` SP) e correggono l'ordine (es. Gankoomon EX13-061). Senza prezzi per ora: PB, LM, Special Limited Set. Ottobre 2026: 5738/6172 versioni Cardmarket, 5608 CardTrader.
- `.github/workflows/prezzi.yml` ogni notte (03:17 UTC) (fino a 3 tentativi a 5 minuti di distanza; download Cardmarket con nuovi tentativi; se CardTrader non risponde si pubblicano comunque i prezzi Cardmarket) scrive `prices.json` e `report.txt` sul ramo `prezzi`; l'app all'avvio scarica `raw.githubusercontent.com/.../prezzi/prices.json` (salvato in `dg-prices`), così non serve un nuovo APK; `apk.yml` mette nell'APK i prezzi del ramo `prezzi` (ripiego `src/prices.json`). Loghi dei negozi nell'app: `rn/assets/cardmarket-mark.png` e `rn/src/shops.tsx`.

### Immagini

- **Scritta SAMPLE (23 ottobre 2026)**: Bandai stampa "SAMPLE" sulle immagini ufficiali dei prodotti da BT22 in poi (prova: 1324 su 1540 immagini recenti). `tools/sample_mark.py` la riconosce con la maschera `tools/sample_mask.png` (luminosità dentro le lettere meno il bordo intorno: con scritta 35-130, senza circa −6..17, soglia 25; solo immagini 430×600). In `fetch_images.py`, dopo lo scaricamento, ogni immagine con la scritta viene cercata in TakaOtaku e world.digimoncard.com e sostituita con la prima **senza scritta e uguale fuori dalla fascia della scritta** (`same`, differenza media < 7: le copie vere stanno a 1-6). **Mai en.digimoncard.com**: a volte dà la carta **giapponese** (con SAMPLE in un'altra posizione, che la maschera non vede); la prima versione (build 113) lo usava e ha messo ~21 immagini giapponesi, cancellate e riscaricate con `sample.json` versione 2 (`_v`); en resta solo ultimo ripiego per lo scaricamento normale; esito in `www/img/sample.json` (`ok`/`pulita`/`sample`; le `sample` si riprovano a ogni build, quindi quando una fonte pubblica la versione pulita entra da sola). Circa metà delle immagini recenti ha una versione pulita; le altre restano con la scritta finché non compare una fonte pulita (scelta: non si cancella la scritta ritoccando le immagini). La cache delle immagini di Actions ora si salva a ogni build (`key` con `run_id`). Nel telefono la cache delle immagini è passata a `dg-img-v3` (v1 e v2 vengono cancellate) per riscaricare le immagini pulite. Prova delle fonti: `tools/probe_sample.py` via `analysis.yml`.
- **Raccoglitore del materiale promozionale** (`set-assets.yml` + `tools/fetch_set_assets.py`, ogni lunedì o a mano): scarica **solo il nuovo**. Parte dalla raccolta già nel ramo `set-assets`: prodotti nuovi per intero; per quelli usciti da meno di 12 mesi o in arrivo solo i tipi di immagine che mancano; i più vecchi non vengono toccati e nessun file già salvato viene sostituito. Per rifare tutto: avvio manuale con l'opzione `tutto`. Per i file già salvati controlla, senza scaricarli, se sul sito Bandai sono stati sostituiti (dimensione diversa) e in quel caso apre una **issue** su GitHub (una sola volta per cambiamento; opzione `prova` per una segnalazione di prova). **Nessuna dipendenza da unacollezione.it** (scelta dell'utente, ottobre 2026): i loghi nuovi si aggiungono a mano in `src/logos/`; nel ramo `set-assets` restano le copie dei loghi presi lì in passato.

## Pubblicazione (GitHub Actions)

- `build.yml` (**Sito e APK**; il nome del file resta questo perché il numero di run è il numero di build): a ogni invio su
  `main` e quando lo avvia un altro flusso. Prepara e pubblica il **deposito** su GitHub Pages; **l'APK** (`apk.yml`) si
  costruisce e va nella release `latest` **solo se è cambiata l'app** (`rn/`, `android-res/`, `android-keys/`,
  `build.yml`, `apk.yml`) o se lo si chiede avviandolo a mano ("apk"): per le sole carte nuove l'app scarica i dati da
  sola, senza APK nuovo né avviso di aggiornamento. Con "prova" non pubblica il sito e mette l'APK nella release
  `rn-prova`. La prima pubblicazione della nuova app ha salvato l'ultimo APK della vecchia nella release `vecchia-app`.
- `apk.yml` (richiamato dagli altri): `npm ci`, controllo dei tipi (esito nel ramo `rn-check`: `tsc.txt`, `gradle.txt`,
  `esito.txt`), dati, motore della scansione, `expo prebuild`, icone e chiave, `assembleRelease` (solo arm64-v8a e
  armeabi-v7a), controlli (servizio di scaricamento, motore della scansione, firma con `apksigner`). Tipo `latest`:
  versionCode e build = numero di run di `build.yml` (release "APK più recente · build N", l'app confronta N con il suo
  `extra.build`). Tipo `prova`: versionCode della `latest` e build 0 (niente avviso di aggiornamento), dati di `main`.
- `apk-prova.yml` (a mano su un ramo): APK di prova nella release `rn-prova` (`DigitalGate-prova.apk`).
- `prova-emulatore.yml`: APK x86_64 su emulatore Android 14; foto delle schede in `tools/rn_shots.txt` e prova dei
  gesti a ogni invio sul ramo `rn-tag`; prova della scansione senza rete (`tools/rn_scan.py`) con "scansione" o
  inviando sul ramo `rn-scan`. Risultati nel ramo `rn-shots`.
- `qa.yml` (ogni notte: domande e risposte ufficiali di Bandai su main), `spoiler.yml` (ogni mattina, più l'attività programmata di Claude 4 volte al giorno), `telegram.yml` (canale Telegram, ramo `telegram`), `prezzi.yml` (ogni notte, ramo `prezzi`), `set-assets.yml` (ogni lunedì, ramo
  `set-assets`), `analysis.yml` (script a richiesta, risultati nel ramo `analysis-out`).
- Rami che devono restare: `main`, `prezzi`, `set-assets`, `spoiler-stato`, `telegram`, `home-art`, `diciture`, `analysis-out`, `rn-check`, `rn-shots`.
  Esperimenti scartati della vecchia app: etichette `archivio/<nome>` (pulizia del 3 novembre 2026: 75 rami già
  confluiti cancellati, 15 archiviati, con un flusso `pulizia.yml` usato una volta e poi tolto; si ritrova nella storia).
- Commit con autore `Claude <noreply@anthropic.com>`.

### Limiti dell'ambiente cloud

- Dalla sandbox i siti esterni (digimoncard.com, github.io, fandom…) e il registro npm di solito **non sono
  raggiungibili**: usare `.github/workflows/analysis.yml` (workflow_dispatch con `ids` e `script`), che esegue uno script
  in Actions e salva `analysis/` sul ramo orfano `analysis-out`:
  `git fetch origin +analysis-out:refs/remotes/origin/analysis-out && git archive refs/remotes/origin/analysis-out | tar -x -C DIR`
- Dispatch/monitoraggio via REST (`gh api ...`), GraphQL non disponibile; release e segreti non modificabili da qui.
- **Rami ed etichette non si cancellano da qui** (proxy): serve un flusso avviato dall'utente.
- Un flusso nuovo si avvia a mano (`workflow_dispatch`) solo dopo che è arrivato su `main` (o se ha anche un `push`).

## Idee in sospeso / possibili prossimi passi

- Banner mancanti o provvisori per PB24, EX14, BT28.
- Aggiornamento automatico dei dati TakaOtaku oltre agli spoiler (proposto, non fatto).

## App (`rn/`): note tecniche

- **Tag come l'app attuale (26 ottobre 2026)**: `rn/src/rich.tsx` → `Chip` disegna le icone di `[ ]`, `＜ ＞`, `⟦ ⟧` e i colori nel testo come `.ico` del sito: riquadri dentro il testo con sfumatura (SVG), bordino interno, angoli .35em, keyword esagonali in tre pezzi (punte + centro, senza misure: `onLayout` non arriva ai riquadri dentro un testo), Overflow metallizzato; `ICO_DY` = spostamento verticale. La spiegazione di una keyword si apre subito dopo la sua riga. Nella scheda carta (`rn/src/app/carta/[k].tsx`): "Altra Digievoluzione" rimpicciolita su una riga (`Evo one`), tratti che vanno a capo uno per uno, Use + colori, LINK DP con fondo, badge della lista ban (colori e "Coppia vietata con" del sito), ★/★★ sfalsate/SP (`Mark`, `VerName`) anche nei pulsanti delle versioni e nella barra in basso.
- **Anteprima con foto su emulatore**: `.github/workflows/prova-emulatore.yml` (prima `rn-shot.yml`) parte a ogni invio sul ramo `rn-tag` (riutilizzabile come ramo di prova): APK solo x86_64, emulatore Android 14 (pixel_6), `tools/rn_shots.py` apre le carte di `tools/rn_shots.txt` (`chiave@keyword`, chiave = `set|codice[~_P1]`) con `digitalgate://carta/…`, scorre, tocca la keyword e fotografa (anche tema chiaro). Foto nel ramo `rn-shots`. Le foto di confronto della vecchia app si fanno in locale con Playwright sul `www/index.html` di `main`.
- **Gesti come l'app attuale (27 ottobre 2026)**: scheda carta aperta sopra la pagina di partenza (`presentation: "transparentModal"`) e chiudibile tirandola giù dall'intestazione (PanResponder) o dal contenuto in cima; versione scelta di un altro prodotto → chiudendo si apre quel prodotto (`exitTo`, anche col tasto indietro); fila delle versioni centrata sulla scelta; foglio di ricerca del mazzo che segue il dito tra metà / alto / chiuso; pila scelta inquadrata con la sua barra; tendine dei Filtri, Salva in…, copertina e fogli della scansione tirati giù dal contenuto. **Su Android un elenco che scorre si prende il dito**: un PanResponder sopra di lui non riceve il gesto, quindi per tirare dal contenuto si usa `rn/src/pull.tsx` (`usePull`: spazio vuoto alto `PULL_S` sopra il contenuto che non conta nell'altezza, riposo a `PULL_S`, il foglio scende di `d` e l'elenco sale di `d`; nei fogli `SheetScrollView`, che somma lo spazio al margine interno in alto). Prova dei gesti: `tools/rn_gestures.py` (con `input motionevent`), lanciato da `prova-emulatore.yml` dopo `rn_shots.py`.
- **Ricerca del mazzo con la tastiera (4 novembre 2026, ramo `mazzo-tastiera`, segnalato dall'utente: con la tastiera il foglio arrivava quasi in cima)**: in `rn/src/app/mazzo/[id].tsx` → `AddSheet` l'altezza "metà" con la tastiera aperta è al massimo il 62% dello spazio sopra la tastiera (come nell'APK della vecchia app, dove la finestra si accorciava) e lascia sempre in vista sopra il foglio la prima fila del mazzo (`DK_SHOW`); "alto" lascia libera la barra in alto (`barH` = `bar.pad`, come i 52 px della vecchia app: prima il campo finiva sotto la barra); con il foglio aperto il mazzo ha in fondo uno spazio alto quanto la pagina, così anche l'ultimo gruppo si può portare sopra il foglio. Lo spazio disponibile si misura (`areaH`, vista trasparente a tutta pagina) così funziona sia se la tastiera copre la finestra sia se la accorcia. Regole della vecchia app riportate: tastiera aperta subito dalla barra "Cerca e aggiungi carte…" anche con filtri ricordati (`addK`; non da "+ Aggiungi" e Filtra), toccando il campo il mazzo torna alla prima carta (`toFirst`, ripetuto dopo 450 ms), carta aggiunta inquadrata sopra il foglio (`showNew`: il gruppo in cima, o la pila se resterebbe sotto il foglio), inquadrature calcolate con la copertura vera del foglio (`cov`), tastiera chiusa chiudendo il foglio, aprendo i Filtri e riducendo da alto a metà col dito. Prova: `tools/rn_mazzo.py` in `prova-emulatore.yml`. Sotto il campo, sopra i risultati, una striscia vuota (`DK_GAP`) e una sfumatura (`DK_FADE`, SVG sopra l'elenco) come `.dkbody` della vecchia app ma un po' più ampie (5 novembre 2026, richiesta dell'utente: le carte arrivavano a filo del campo).
- **Carte aggiornate senza APK nuovo (31 ottobre 2026)**: `rn/src/dataupd.ts`. `data.ts` chiama `pickData` prima di costruire carte e prodotti: se nel dispositivo ci sono dati scaricati (`dg-data.json`, `dg-products.json`, `dg-ver.json` nella cartella documenti, letti in modo sincrono con `File.textSync`) più recenti di quelli dell'APK (`rn/data/ver.json` di `scripts/sync-data.js`, `t` = `DATA_T` del workflow) usa quelli. `startDataUpdates` (da `_layout.tsx`, subito all'apertura e tornando nell'app dopo 3 ore) legge `www/dati/ver.json` del sito; se `h` è diverso e `t` più recente scarica i due file, li salva (ver.json per ultimo), li mette in uso subito e mostra il riquadro "Carte nuove" (sotto). `apk.yml` mette nell'APK i dati del commit pubblicato (APK di prova: quelli di `main`).
- **Carte nuove senza riavvio e riquadro "Carte nuove" (6 novembre 2026, ramo `carte-nuove`, richieste dell'utente: l'avviso di 10 s con "Aggiorna" non diceva quali carte, e niente riavvio dell'app "anche se c'è da rifare mezza app")**. Il controllo parte subito all'apertura (300 ms). **Catalogo sostituibile ad app aperta**: in `data.ts` `SETS`, `SETBY`, `CARDS`, `BYKEY`, `BYCODE`, `PRODUCTS`, `UPCOMING`, `BAN`, `PAIRS`, `BANNERS` sono sempre gli stessi oggetti, riempiti da `build()`; `setData(raw, products)` (registrata in `dataupd.ts` con `setApply`, per non avere import circolari) li svuota e li riempie con i dati scaricati, poi chiama le cache registrate con `onData` (`ALLV` dei filtri, `NAMES` della scansione, `NAVLIST` della scheda carta rimappato su `BYKEY`, elenchi e scaricamento automatico delle immagini di `offline.ts`, `changed()` dello store che ridisegna tutto ciò che usa `useStore`) e ridisegna chi usa `useData()`. **Regola**: un `useMemo` che legge il catalogo e non dipende già da `useStore`/oggetti del catalogo deve avere tra le dipendenze `useData()` (fatto in Ricerca carte, Prodotti, scheda carta, ricerca del mazzo, tendine dei Filtri, Immagini offline); una cache a livello di modulo costruita dal catalogo va svuotata con `onData`. Se `setData` fallisce si torna ai dati di prima (quelli nuovi restano salvati per la prossima apertura). `diffData` in `dataupd.ts` confronta i dati in uso (`USED`) con quelli scaricati, prodotto per prodotto, con le stesse chiavi di `data.ts`: "nuova" = versione che il prodotto prima non aveva (anche ristampe e alternative appena svelate), "corretta" = stessa versione con dati diversi, segnata solo nel suo prodotto, con cosa è cambiato (testo, DP, costo, stelle…). Riepilogo in `dg-news.json` (`h` dei dati, `seen` quando è stato visto). `rn/src/News.tsx` (foglio dal basso, intestazione e pulsanti fissi, dopo l'intro: `whenIntroDone`): prodotti dal più recente, miniatura, colori, codice, ★, nome, etichetta NUOVA/CORRETTA, al massimo 60 righe per prodotto; tocco su carta = scheda, su prodotto o "Vai a BT27" = pagina del prodotto. Se l'app si chiude senza guardarlo, compare alla prossima apertura. Nessun riquadro se non cambia nessuna carta (es. solo lista ban) o durante il recupero dei dati della vecchia app. **Prove**: `prova-emulatore.yml` con "novita" o sul ramo `rn-novita` (APK con i dati di prima del 3 novembre, `tools/rn_news.py`, controlla anche che il processo non cambi; il primo avvio dopo l'installazione o `pm clear` recupera i dati della vecchia app e lì il riquadro aspetta, quindi la prova fa prima un avvio senza rete. Esito del 6 novembre: riquadro in ~5 s sull'emulatore, `build()` 1,6 s, nessun riavvio); `apk-prova.yml` con "novita" fa un APK di prova con quei dati e `demo` in `ver.json`: alla prima apertura scarta i dati già scaricati (solo `dg-ver.json`), così sul telefono dell'utente il riquadro compare subito.
- **Avvisi delle novità più affidabili (12 novembre 2026, ramo `avvisi-novita`, segnalato dall'utente: a volte solo
  l'avviso in basso delle immagini e niente riquadro)**: (1) `dataupd.ts` → `check` dice se è riuscito; se no si riprova
  dopo 20 s, 1 e 3 minuti, e tornando nell'app si ricontrolla dopo **30 minuti** (prima 3 ore). (2) Lo scaricamento
  automatico delle immagini (`offline.ts`, fine del giro "upd") non mostra più l'avviso in basso ma lo stesso riquadro
  "Carte nuove" con titolo **"Immagini aggiornate"** e le carte con l'immagine nuova o aggiornata (`imageNews`, kind
  `"i"`, etichetta verde IMMAGINE NUOVA O AGGIORNATA; `h: "img"`, non si salva in `dg-news.json`); esclude le carte
  appena segnalate come nuove (`NEWKEYS`); se sono solo banner/confezioni/loghi resta l'avviso in basso. **Un riquadro
  solo** (richiesta dell'utente): se un riepilogo arriva mentre l'altro è aperto, `NewsHost` lo unisce (`mergeNews`:
  stessi prodotti insieme, niente carte ripetute, conteggi nuove/corrette/immagini). **Tutto nello stesso momento** (richiesta
  dell'utente): con lo scaricamento automatico attivo (`autoOn` in `offline.ts`) `showNews` tiene da parte il riepilogo
  delle carte (`held`) finché il giro delle immagini finisce (`NEWS_HOOK.show` con le immagini → un riquadro unico;
  `NEWS_HOOK.idle` se non c'era niente da scaricare), al massimo 2 minuti.
- **Controllo in sottofondo con notifica (12 novembre 2026, scelta dell'utente: "il controllo prima dell'apertura")**:
  `rn/src/bgTask.ts`, caricato prima dell'app da `rn/index.js` (`main` di `package.json`; il compito deve esistere anche
  quando Android lo avvia ad app chiusa). `expo-background-task` + `expo-task-manager` (WorkManager, `minimumInterval`
  30 minuti, solo con internet, il momento lo decide il telefono; iscritto da `startBackground` all'avvio): se i dati
  non sono ancora scelti fa `pickData` con quelli dell'APK, poi `bgCheck` (stesso `check` dell'apertura: scarica e salva
  dati e `dg-news.json`; con l'app viva in sottofondo li mette anche in uso) e, se ci sono carte e l'app non è davanti,
  notifica locale `expo-notifications` sul canale `novita` ("98 carte nuove e 2 carte corrette in 5 prodotti" o "12 carte
  nuove in BT27", sotto i primi nomi), una sola volta per versione dei dati (`dg-notified.txt`). Le immagini non si
  scaricano in sottofondo: all'apertura il riepilogo salvato (`startupNews`) passa da `showNews` e aspetta il giro delle
  immagini, così compare un riquadro solo. All'avvio si tolgono le notifiche già lette; il permesso (Android 13+) si
  chiede una volta dopo l'intro (`askNotifications`). Icona della notifica `rn/assets/notification-icon.png` (bianca,
  dal marchio monocromatico di `android-res`). **R8 toglieva il costruttore del database di WorkManager e l'app si
  chiudeva all'avvio**: regole in `rn/plugins/withKeepRules.js`. Prova: `tools/rn_news.py` (prova-emulatore "novita"),
  passo `n0`: app chiusa, compito forzato con `cmd jobscheduler run -f -n androidx.work.systemjobscheduler PKG ID`
  (Android 14 ha lo spazio dei nomi), notifica sullo schermo, tocco → riquadro (esito del 12 novembre: notifica e
  riquadro in ~9 s). Il ramo `deps-bg` (flusso provvisorio usato per aggiungere i pacchetti con `npx expo install`,
  perché il registro npm da qui non si raggiunge) si può cancellare.
- **Riquadro pronto alla fine dell'intro e nessun limite sui dati mobili (12 novembre 2026, ramo `riquadro-intro`,
  richieste dell'utente)**: il compito in sottofondo, dopo la notifica, scarica le immagini delle carte del riepilogo
  (`prefetch` in `bgTask.ts`: miniature sempre, grandi con lo scaricamento automatico in HD o per prodotto); all'apertura,
  se il riepilogo aspetta le immagini, `showNews` chiama `bootNow` (`offline.ts`) e il primo giro delle immagini parte
  subito invece che dopo 8 s. Prova: in `rn_news.py` il tocco sulla notifica è fatto senza rete (foto `n0t_2s…6s`): riquadro
  subito dopo l'intro con le miniature già salvate. Tolti tutti i limiti sui dati mobili: niente più aggiornamenti
  automatici fermati oltre 10 MB, ripresa degli scaricamenti interrotti anche con i dati mobili, nessuna domanda prima di
  scaricare dalla pagina Immagini offline (`cell()` resta in `offline.ts` ma non si usa).
- **Avvisi in fila (12 novembre 2026, ramo `avvisi-in-fila`, segnalato dall'utente: "Nuova versione disponibile"
  copriva il riquadro delle carte nuove)**: prima il riquadro, poi gli altri. `News.tsx` tiene lo stato "occupato"
  (`newsBusy`/`useNewsBusy`/`whenNewsIdle`: `showNews` in corso, riepilogo in attesa delle immagini, in coda o aperto;
  libero 450 ms dopo la chiusura). `Update.tsx` mostra l'avviso solo dopo l'intro e il primo controllo delle carte
  (`whenFirstCheck` in `dataupd.ts`, al massimo 15 s) e mai con il riquadro occupato: se il riquadro arriva mentre
  l'avviso è aperto, l'avviso si toglie e torna dopo. Anche la richiesta del permesso delle notifiche aspetta.
- **Nuova Home (6 novembre 2026, ramo `home-nuova`, dal mockup `home-proposta.html` preparato dall'utente)**: moduli in
  `rn/src/home.tsx`, scelte senza grafica in `rn/src/homeLogic.ts` (prove: `node --experimental-strip-types --test
  scripts/home-logic.test.mjs` dalla cartella `rn`). Ordine: titolo "Home" (Chakra Petch 25, non il `PageTitle` corsivo)
  con "Cerca una carta" (`goSearch` in `chrome.tsx`: scheda Carte con `kb`, `BottomBar` prop `focus` apre la tastiera
  sul campo); banner "In evidenza" = il primo di `upSorted()` come prima (stessa destinazione: `openUpcoming` se c'è
  in `PRODUCTS`, altrimenti calendario), alto almeno 276, illustrazione con sfumatura blu notte uguale nei due temi,
  data breve ("11 DIC", "NOV 2026", niente se da definire), riga "codice · tipo · conto alla rovescia di `upBadge`",
  pulsante "Scopri il set" (BT/EX) / "Scopri il prodotto" / "Vedi il calendario"; senza banner il ripiego confezione →
  logo → codice; "La tua collezione" con le carte diverse (stesso conto del menu Altro) → Collezione; "Un set da
  completare" (`pickGoal`: già uscito, `0 < h < n` di `setStats`, h/n più alto, a parità il più recente; "Ti mancano N
  carte" → pagina del prodotto con `miss=1`: etichetta "Mancanti" con ✕ e solo le carte non possedute; senza carte
  invito "Inizia la collezione", senza set incompleti niente modulo); "Usciti di recente" = `recentSets(2)` con
  "Nuovo" a 60 giorni; "All'orizzonte" al massimo due righe senza il prodotto in evidenza, stesso giorno esatto + stesso
  tipo + stesse uscite per regione in una riga (`upRows`, nome comune prima di " · ", tocco → calendario); "Riprendi
  il mazzo" (il più recente, copertina `deckCover`, conteggi e stato di `deckStats`/`deckState`) o "Il tuo primo
  mazzo". Prova su emulatore: `prova-emulatore.yml` con "home" (`tools/rn_home.py`).
- **Home scorrevole (6 novembre 2026, ramo `home-scorrevole`, richieste dell'utente)**: tolta la ricerca dal titolo;
  ordine: In evidenza, La tua collezione, Ultimi spoiler, Usciti di recente, All'orizzonte, Set da completare,
  Riprendi il mazzo; ogni sezione è una fila che scorre di lato (`Carousel` in `home.tsx`, scheda dopo che si intravede).
  **In evidenza** (`heroSlides` in `homeLogic.ts`, puntini sotto): prima il prodotto in arrivo con gli spoiler più
  recenti ("NUOVI SPOILER", "Vedi le N carte svelate"), poi uno per tipo (BT, EX, ST, LM, PB): il prossimo in arrivo se
  ha già carte, altrimenti l'ultimo uscito. **Ultimi spoiler** (`SpoilerRow`, scelta dell'utente tra due proposte;
  scartate le miniature dentro il banner): le carte dei prodotti in arrivo (16) nell'ordine in cui sono arrivate, dalla
  più recente, con codice e nome; la data non si mostra (scelta dell'utente). Le date di arrivo vengono da `tools/spoiler_dates.json` (`tools/spoiler_dates.py`:
  `stamp` da `merge_set.py`, `make_data2.py` e quindi `spoiler.yml`; storico ricostruito con `--storia` dai commit) →
  `sd` in `src/data.json` → `SPOILDATE`/`spoilDate` in `data.ts`. Set da completare = tutti (`goals`), dal più vicino
  al completamento; All'orizzonte fino a 20 righe, come **linea del tempo** (7 novembre 2026, scelta dell'utente tra 4
  proposte: copertina, confezione, locandina, linea del tempo): in alto una linea con un punto per data (arancione se il
  giorno è esatto, azzurro se si sa solo il mese), sotto l'immagine quadrata del prodotto (`ProdImg`: illustrazione,
  altrimenti confezione, logo o codice), codici, nome e conto alla rovescia (`HorizonLine`).
- **Taglio dei banner scelto a mano (9 novembre 2026, ramo `home-tagli`, segnalato dall'utente: le illustrazioni non
  combaciavano con i riquadri)**: i banner sono larghi (circa 16:9) e nei riquadri quadrati di "All'orizzonte" e in
  quelli formato carta di "Set da completare" ne resta una striscia. Scelta dell'utente tra tre proposte (riquadri a
  misura, immagine intera con sfondo sfocato, taglio a mano): per ogni banner `rn/src/bannerFocus.json` ha `x` = punto
  da tenere al centro (frazione della larghezza) e `r` = larghezza/altezza; `focusPos` in `homeLogic.ts` lo converte in
  `contentPosition` (prova in `home-logic.test.mjs`). Senza voce resta il taglio di prima. Banner nuovi: scaricarli con
  `analysis.yml` (`script` = `tools/probe_home_banners.py`, `ids` = `tutti` o i codici), guardarli e aggiungere la voce.
  **Copertine verticali** (9 novembre 2026, richiesta dell'utente, prima BT25 con un'immagine data da lui): in "Set da
  completare" `rn/src/covers.ts` (`COVERS`, immagini in `rn/assets/covers/CODICE.webp`, larghe circa 300 px, dentro
  l'APK) ha la precedenza sul banner tagliato.
  **Illustrazioni solo per "In evidenza"**: `HERO_ART` in `covers.ts` (immagini in `rn/assets/hero/CODICE.webp`,
  dentro l'APK): prima LM08 Final Crest con l'illustrazione senza scritte data dall'utente; nelle altre sezioni resta il
  banner del prodotto (scelta dell'utente).
  **Modello per i banner delle varie sezioni (9 novembre 2026, scelta dell'utente tra 3 proposte per sezione; da seguire
  per le prossime immagini)**: si preparano sempre **3 proposte con zoom diversi** come foto composte (foto vera
  dell'emulatore con l'immagine sostituita), senza rifare l'app, e si applica quella scelta.
  - "Set da completare" (riquadro formato carta 65×91): **zoom medio**, testa e busto del soggetto, **senza scritte né
    logo** (lo zoom minimo che toglie del tutto la scritta: mai scritte tagliate a metà). Prima: BT25 (zoom 1,62 rispetto
    all'immagine intera, ritaglio x 199-843, y 0-910 dell'originale 1044×1506).
  - "In evidenza" (riquadro grande, circa 1,31:1): **zoom forte, soggetto centrato e sollevato** (casco/viso a circa un
    terzo dell'altezza, sopra la sfumatura scura e il nome; non sotto le etichette in alto). Prima: LM08 (zoom 1,45,
    ritaglio x 488-1462, y 229-971 dell'originale 1462×1076).
  - Le immagini si salvano **già ritagliate** con l'inquadratura scelta (`rn/assets/covers/`, `rn/assets/hero/`),
    posizione 50%/50%.
  - "All'orizzonte" (riquadro quadrato): `HORIZON_ART` in `covers.ts`, immagini 600×600 in `rn/assets/horizon/`.
  - **Pagina "Tagli della Home" (10 novembre 2026, richiesta dell'utente: centrare a mano da sé)**:
    https://claude.ai/artifact/2cEEKREWpca3JhpVyXeeDX (sorgente nella sessione; capacità `db` + `assets`). L'utente
    sceglie il prodotto, trascina/ingrandisce l'immagine nei tre riquadri (stesse proporzioni dell'app, con nome,
    sfumatura e pulsante sopra) e preme "Salva". Database: `immagini/<CODICE>` (`asset` = id del file caricato, `w`,
    `h`, `name`), `tagli/<CODICE>__<cover|hero|square>` (`x0,y0,x1,y1` in frazioni, `px` in pixel, `asset`). Può anche
    caricare immagini nuove (codice + file). Per applicare: `ArtifactData list` di `tagli` con `out_dir`, originali in
    `tools/home_art/CODICE.webp` (le immagini nuove caricate dall'utente si scaricano con `Artifact read` + `path` =
    id dell'asset), poi `python3 tools/apply_home_cuts.py CARTELLA` e le voci mancanti in `covers.ts`.
    Versione 2 (10 novembre 2026, richiesta dell'utente): D-pad (un tocco = 0,4% dell'immagine, tenuto premuto ripete e
    accelera) e zoom − / + per ogni riquadro; per "In evidenza" scelta del telefono (360/411/448/600 dp) e anteprime
    di tutti e quattro. **Il riquadro "In evidenza" cambia forma col telefono** (larghezza schermo − 50 × 276; 411 dp
    = 1,31:1, 600 dp = 2:1); gli altri due no. Per questo `apply_home_cuts.py` prepara l'immagine di In evidenza più
    larga attorno allo stesso centro (fino a 2:1, senza uscire dall'originale): ogni telefono vede lo stesso centro e
    la stessa altezza, i più larghi vedono di più ai lati. Se il centro è vicino al bordo dell'originale (LM08) non si
    può allargare e sui telefoni larghi si perde un po' in alto e in basso: le anteprime della pagina lo mostrano.
    Versione 3 (10 novembre 2026, richiesta dell'utente): **catena** in "In evidenza". Di base i telefoni sono
    collegati (una posizione per tutti, documento `tagli/CODICE__hero`); sganciando la catena il telefono scelto ha
    la sua posizione (`tagli/CODICE__hero@s|m|l|f`, con `phone`, `dp`, `ar`), e "Salva" salva solo quella;
    ricollegandolo, al "Salva" successivo il suo documento si cancella. Nell'app: `HERO_ART[CODICE].by[x]` =
    `rn/assets/hero/CODICE@x.webp` (ritaglio esatto alla forma di quel telefono), scelto da `heroPhone(larghezza)`
    (< 385 dp s, < 430 m, < 524 l, altrimenti f); senza voce vale l'immagine comune.
  - **Editor dei tagli dentro l'app (10 novembre 2026, richiesta dell'utente: "senza passare da te ogni volta")**:
    schermata `rn/src/app/tagli.tsx` (da Altro: voce "Tagli della Home" visibile solo con la chiave; per la prima volta
    tenere premuta la riga del copyright in fondo ad Altro). Senza chiave: guida per creare su GitHub un
    *fine-grained token* (solo questo progetto, Contents: Read and write) e campo per incollarlo, salvato solo nel
    telefono (`gh-key.txt` nei documenti dell'app, `ghArt.ts`). Con la chiave: la stessa pagina della versione su
    claude.ai (`rn/src/editor/tagli.html`, testo dentro l'app in `src/editor/html.ts`: **dopo ogni modifica della
    pagina** `node scripts/editor-html.js` dalla cartella `rn`) in una WebView, con un ponte (`window.__recv`,
    `ReactNativeWebView.postMessage`: `ready`, `set`/`del` di `tagli/…` e `immagini/…`, `upload`) al posto di db e
    assets di claude.ai. L'app scrive con l'API di GitHub (`editArt`: rilegge, modifica, salva; una modifica alla
    volta) nel ramo **`home-art`**: `tagli.json` (`t` = ultimo salvataggio, `immagini`, `tagli` con lo stesso formato
    della pagina, `asset` = nome del file) e `img/` (originali; quelli nuovi ridotti a 1600 px e in WebP dalla pagina,
    nome nuovo a ogni caricamento). **Tutti i telefoni** scaricano `tagli.json` da raw.githubusercontent.com
    all'avvio e tornando nell'app (`homeArt.tsx`, `startArt`, salvato in `home-art.json`) e mostrano l'originale
    ritagliato al momento (`CutImg`, `fitRect`/`cutLayout` in `homeLogic.ts`: stesso centro e altezza, più o meno
    largo secondo il riquadro vero, come le anteprime della pagina); In evidenza usa prima il taglio del telefono
    (`__hero@s|m|l|f`, `heroPhone`). Precedenza: tagli di `home-art` → immagini dentro l'APK (`covers.ts`) → banner.
    Niente APK nuovo né passaggio da Claude per i tagli. Ramo creato con i 12 tagli e le 5 immagini della pagina su
    claude.ai (che resta, ma non è più la fonte).
  - **Editor senza tocco e pagina "Banner prodotti" (11 novembre 2026, richieste dell'utente)**: in Taglia niente più
    trascinamento né pizzico sui riquadri (solo frecce, − / + e cursore: così il dito sopra i riquadri fa scorrere la
    pagina). Nuova scheda **"Banner prodotti"** (pagina a parte, scelta dell'utente) per il riquadro 16:9 della pagina
    Prodotti e del dettaglio dell'edizione (`ProdVisual` in `visual.tsx`, stesso formato): taglio dell'immagine caricata
    con anteprima grande e piccola, **logo dell'espansione** in uno dei 9 punti (`tl tc tr ml mc mr bl bc br`) e
    grandezza `s` (15-90% della larghezza del banner, margine 5% della larghezza). Documento `tagli/CODICE__prod` con
    `logo: {p, s}`; i loghi arrivano dall'app (`logos` nel messaggio `data`, `NET.logo`). Nell'app `ProdVisual` usa
    prima `artFor(code, "prod")` (`CutImg` + `LogoLay` in `homeArt.tsx`), poi banner/logo/confezione come prima; il
    dettaglio dell'edizione mostra il riquadro anche se c'è solo il taglio. Nel Confronto la fila "Banner prodotti".
    **Immagini solo per il banner** (11 novembre 2026, richiesta dell'utente): nella pagina Banner prodotti si carica
    un'immagine che vale solo per il banner (`immagini/CODICE@ban`; nella pagina `BIMGS`/`bimg`, nell'app `artFor(…,
    "prod")` la preferisce a `immagini/CODICE`), così i tagli della Home restano validi.
    **Loghi caricati a mano** (12 novembre 2026, richiesta dell'utente: mancano i loghi di 32 prodotti su 102, quasi
    tutti PB e prodotti in arrivo): nella pagina Banner prodotti "Carica il logo dell'espansione" → `immagini/CODICE@logo`
    (pagina: `LIMGS`/`logoOf`, "Torna al logo ufficiale" cancella il documento; app: `logoArt` in `homeArt.tsx`, usato da
    `ProdVisual` prima di `logoUrl`). Loghi ufficiali (ramo `set-assets`, 68 file): con la scritta "Digimon Card Game"
    BT1-3, BT4-9, BT11, BT13-23, EX1-3, EX5-10, LM01-08, RB1 (PB21 è solo il marchio); senza: AD1, BT10, BT12, BT24-27,
    EX4, EX11-13 e tutti gli ST.
  - Immagini date dall'utente per un prodotto: metterle **in tutte le sezioni dove il prodotto può comparire** (scelta
    dell'utente "ovunque necessario"): uscito → Set da completare (e In evidenza se è l'ultimo del suo tipo); in arrivo →
    All'orizzonte, In evidenza e Set da completare (per dopo l'uscita). 9 novembre 2026: LM06, LM07 (Set da completare),
    LM09 (tutte e tre).
- **Logo nei tagli, In evidenza a carosello, codice degli spoiler (16 novembre 2026, ramo `home-logo-carosello`, richieste
  dell'utente)**: in Taglia ogni riquadro (In evidenza, Set da completare, All'orizzonte) ha il logo dell'espansione
  come in Banner prodotti ("Logo: sì/no", 9 punti, zoom 15-90%), salvato nel taglio come `logo: {p, s}` (o `null`); in
  In evidenza un logo solo per tutti i telefoni (al "Salva" va anche negli altri documenti `__hero` già salvati). App:
  `CutLogo` in `home.tsx` (logo caricato a mano → ufficiale, sopra la sfumatura). **In evidenza scorre da solo**
  (`Carousel` con `auto`, `HERO_AUTO` = 5 s, dall'ultima alla prima; fermo col dito sopra, riparte da capo dopo un
  cambio a mano, fermo con la pagina non in vista o con le animazioni spente nel telefono): la scheda in vista ha una
  **capsula con il contorno arancione che si riempie** fino al passaggio (`DOT_RUN`, `DOT_H`, scelta dell'utente).
  **Ultimi spoiler**: il collegamento in alto ("ST26 →") segue la prima carta a sinistra (`onIndex`). Prova:
  `rn_home.py` (`h19_auto_*`, `h20_spoiler_*`, `h21_barra_*`; per la prova riaccende le animazioni dell'emulatore e
  chiude la richiesta delle notifiche, che mette l'app in pausa).
- **Home leggera (17 novembre 2026, segnalato dall'utente: animazioni appesantite)**: misurato sull'emulatore con
  `tools/rn_perf.py` / `rn_diag2.py` (rami `perf-*`, foto e risultati nei rami `rn-shots-perf-*`: fotogrammi disegnati
  con la Home ferma da `dumpsys gfxinfo`, CPU per thread). Cause: (1) `CutImg` e `LogoLay` con misure a decimali e
  proporzioni del logo prese a ogni caricamento: immagini ricaricate e Home ridisegnata senza sosta (~26 fotogrammi/s
  anche col carosello fermo); ora misure a pixel interi, `source` memorizzato, proporzioni del logo prese una volta;
  (2) capsula di In evidenza animata con ritaglio (`overflow: hidden`). Ora la capsula si riempie in modo **continuo**
  (scelta dell'utente) con un'animazione nativa (`scaleX`, `transformOrigin: left`, senza ritaglio) che a fine giro
  passa alla scheda dopo, e si **ferma** quando In evidenza esce dallo schermo (`heroScroll` dalla Home, sopra 320 dp)
  o si lascia la pagina, riprendendo da dove era. Esito: Home ferma o scorsa in basso 0 fotogrammi; con In evidenza in
  vista la capsula ridisegna di continuo (sull'emulatore senza scheda grafica costa molto, sul telefono poco); a scatti
  di 0,4 s erano ~7 fotogrammi/s (ripiego se l'utente la sente ancora pesante).
  **28 novembre 2026** (ritocco grafico, In evidenza a tutta larghezza; segnalato dall'utente: "è tornato il lag"):
  capsula di nuovo **a passi** (`CAPS_STEP` = 250 ms, `setInterval` in `Carousel`): sull'emulatore Home ferma da ~29 a
  ~5 fotogrammi/s (rami `perf-main`, `perf-grafica`, `perf-passi`, `perf-strato` = In evidenza in uno strato, peggio).
  **Home a 10 fotogrammi/s sul telefono (29 novembre - 2 dicembre 2026, segnalato dall'utente con un video e il contatore
  FPS del telefono: scheda grafica al 7-16%, quindi il limite era il processore)**. **L'emulatore non serve per misurare la
  fluidità**: senza scheda grafica ogni versione va a scatti (90-97% di fotogrammi lenti, tempo quasi tutto nel tubo
  verso la scheda grafica finta: provato con `simpleperf`, ramo `perf-prof`); conta solo il telefono dell'utente.
  Metodo che ha funzionato: APK di prova con un pannello "Prova" che spegne un pezzo della Home alla volta (ramo
  `prova-fluidita`, da non pubblicare) e l'utente che guarda gli FPS. Esito dell'utente: la causa erano **le immagini dei
  tagli** (l'originale intero, fino a 1600 px, ingrandito fino a 3 volte e ritagliato dal riquadro) e in seconda battuta
  la **sfumatura SVG di In evidenza** (disegno grande quanto il riquadro). Correzioni (ramo `immagini-leggere`):
  (1) `CutImg` in `homeArt.tsx` la prima volta scarica l'originale (cache `tagli/o_*.img`), lo ritaglia col taglio
  adattato alla forma vera del riquadro (`fitRect`) e lo riduce ai pixel del riquadro con `expo-image-manipulator`
  (`tagli/<chiave>.webp`, al massimo 2 alla volta; `CUT_V` per rifarli); se non riesce torna al modo di prima
  (`CutImgOld`). **Ritagli pronti subito** (richiesta dell'utente): elenco dei ritagli salvati letto all'avvio durante
  l'intro (`loadCutIndex`, mostrati al primo disegno senza dissolvenza), misura del riquadro passata da chi la conosce
  (`size`: In evidenza, All'orizzonte, `SetArt`), misure annotate per sezione in `home-art-misure.json` (`noteSize`) e
  ritagli mancanti preparati in sottofondo uno alla volta dopo l'intro e all'arrivo di tagli nuovi (`prewarm`;
  `startArt(whenIntroDone)` da `_layout.tsx`, così `homeArt.tsx` non dipende da `Intro.tsx`). La prima volta dopo
  l'installazione le misure non si conoscono ancora e i ritagli si fanno mentre si guardano. (2) Sfumatura di In
  evidenza disegnata dalla vista (`backgroundImage: linear-gradient`, `heroFade`) con gli stessi colori. (3) Home a
  elenco progressivo (`FlatList` in `(tabs)/index.tsx`, file dato dall'utente: `removeClippedSubviews` spento per le file
  orizzontali, spoiler memorizzati, `extraData` = versione dello store); da sola non ha cambiato la fluidità ma le file
  orizzontali restano dove erano scorrendo. (4) Capsula: striscia che entra da sinistra (`translateX`) dentro la forma
  arrotondata ritagliata, contorno disegnato sopra (segnalati dall'utente: fessura in basso tra contorno e riempimento,
  poi riempimento che usciva dalla capsula con `scaleX`). Prove: `tools/rn_scroll.py` (rami `perf-scroll-*`, `perf-abl-*`
  a pezzi spenti, `perf-leggere*`) e `tools/rn_prof.py` vivono solo su quei rami.
- **Sezione segreta "Diciture" (4 dicembre 2026, ramo `diciture-sezione`, richiesta dell'utente)**: le diciture non
  ufficiali delle versioni (TakaOtaku: "Foil - Rare", "Textured - Special Rare", "Box Topper"…, tutte tranne Normal,
  Alternative Art e Pre Release) con le carte che le hanno. Voce "Diciture" in Altro solo con la chiave GitHub
  dell'editor (`hasKey`); schermata `rn/src/app/diciture.tsx` (elenco con ricerca e filtri Tutte / Da controllare /
  Controllate / Dicitura ≠ rarità; dettaglio con `?d=dicitura`). Decisioni (scelte dell'utente): per dicitura
  **Lascia com'è / Rinomina / Nascondi**, e **carta per carta** (Come la dicitura / Originale / Rinomina / Nascondi),
  più **Controllata** e **nota**; valgono **per tutti i telefoni**. Salvate da `editDic` (`ghArt.ts`, coda e nuovo
  tentativo come `editArt`) in `diciture.json` del ramo **`diciture`** (`{t, d: {dicitura: regola}, c: {chiave versione:
  regola}}`, regola `{a: keep|rename|hide, n, ok, note, at}`). `rn/src/diciture.ts`: letto in modo sincrono prima del
  catalogo, scaricato all'avvio e tornando nell'app (`startDiciture`, come i tagli); `applyLabel` in `mkEntry` di
  `data.ts` (precedenza: carta → dicitura → `DIC_DEFAULTS`, cioè la scelta del 14 ottobre Limited Common/Uncommon →
  "Foil"); `ver0` = dicitura originale, `verU` = rinominata a mano (la scheda carta la scrive così com'è, senza togliere
  le parole di rarità); quando le decisioni cambiano `onDic` ricostruisce il catalogo con gli stessi dati (`setData`).
  Le carte con dicitura che nomina un'altra rarità (`labelRarity`) sono segnate in arancione.
  **Capsula e Foil (4 dicembre 2026, richieste dell'utente)**: il nome della capsula sotto l'immagine (pulsanti delle
  versioni e barra in basso della scheda carta, `verName` in `data.ts`) si sceglie a parte, per dicitura o per carta
  (`cap` nella regola, `capOf` in `diciture.ts`, `Card.cap`): prende il posto di "Alt-Art"/dicitura, le ★/SP restano;
  vuoto = automatico. **"Foil" arcobaleno** come `.foil` della vecchia app (scelta dell'utente: "esattamente come nella
  vecchia app" e **solo nella scheda della carta**, riga sotto il nome; capsule ed elenchi senza colori): `Foil` in
  `rn/src/foil.tsx`, la parte della dicitura che contiene "foil" in grassetto come maschera (`@react-native-masked-view`)
  di una striscia SVG con la sfumatura ripetuta due volte, spostata di due larghezze in 3 s con animazione nativa.
- **Carte Pre-release (9 dicembre 2026, ramo `pre-release-anteprima`, scelte dell'utente)**: le versioni con dicitura
  "Pre Release" (carte con il timbro dorato, 58 carte: ST20/21, ST23/24, ST25/26 e P-035) stanno **solo** nel prodotto
  "Carte Pre-release" (id `prerel`, codice `PRE`, tipo AL, quindi in Altri), creato nell'app da `addPreRelease` in
  `data.ts` (non è in `src/data.json`): un solo elenco **dall'uscita più recente** (data del prodotto di provenienza, a
  parità numero di carta), **senza divisione per prodotto** (scartate la categoria "Pre-release" con un prodotto per
  evento e la divisione interna). Ogni carta una volta sola: i dati la mettono in entrambi gli Starter della stessa
  pre-release, si tiene quella del suo prodotto. Dagli Starter Deck le versioni timbrate sono **tolte** (copia del
  prodotto senza di loro: i dati scaricati restano intatti per le ricostruzioni del catalogo). Il prodotto di
  provenienza resta il proprietario della versione (`x[5]` → `from`: immagini, chiave della collezione, prezzi).
  Copertina = timbro ritagliato dall'immagine di ST24-01_P1 su fondo blu notte (`rn/assets/covers/PRE.webp`, `COVERS`).
  `CardSet.art` = codice da usare per le immagini di un prodotto (non usato ora). Prodotti apribili già filtrati con
  `digitalgate://prodotti?tipo=AL` (per le foto su emulatore). `tools/probe_stamp.py` (con `analysis.yml`) scarica le
  immagini grandi di alcune carte dal deposito.
- **Intro fluida (17 novembre 2026, segnalato dall'utente: la parte finale dell'intro andava a scatti)**: durante
  l'intro la Home rimanda il lavoro non visibile: la capsula di In evidenza parte 600 ms dopo la fine dell'intro e le
  sezioni sotto lo schermo (Usciti di recente, All'orizzonte, Set da completare, Riprendi il mazzo) si montano 200 ms
  dopo (`useAfterIntro` in `home.tsx`, da `whenIntroDone`); la sfumatura finale dell'intro ha
  `renderToHardwareTextureAndroid`. Sull'emulatore l'avvio è troppo lento per misurare l'intro (`tools/rn_intro.py`
  sui rami `perf-prima/ora/fix`: tutte a scatti): conta la prova sul telefono dell'utente.
- **Taglia e Banner prodotti collegati (16 novembre 2026, richiesta dell'utente)**: in Taglia compaiono anche i prodotti
  con la sola immagine del banner (`timg` = `immagini/CODICE` → `immagini/CODICE@ban`, "· dal banner" nell'elenco); i
  riquadri non ancora salvati partono dal centro (`cx`, `cy`) e dal logo del taglio `__prod` (In evidenza: logo in alto
  al centro, al massimo 40%). Nell'app `artFor` per hero/cover/square usa `immagini/CODICE`, altrimenti `@ban`.
- **Usciti di recente e In arrivo con le misure della Home nuova (11 novembre 2026, ramo `recenti-proposte`, segnalato
  dall'utente: le sezioni nate agli inizi non erano coerenti con la Home nuova)**: scelta dell'utente tra proposte fotografate
  sull'emulatore. "Usciti di recente" = **copertina** (`RecentCover` in `home.tsx`: formato carta 65:91 come "Set da
  completare" con gli stessi tagli dell'editor (`SetArt`: taglio cover → `COVERS` → banner), larga come le schede di
  All'orizzonte (1/2,3), etichetta in vetro NUOVO, sotto codice, nome e avanzamento; provata anche la locandina con la
  forma di In evidenza, poi scelta la copertina; scartato il quadrato). "In
  arrivo" della pagina Prodotti = **righe** senza riquadro (`SoonRow` in `prodotti.tsx`: immagine quadrata 84 con
  `SquareArt` di `home.tsx`, cioè tagli "All'orizzonte" dell'editor → APK → banner; codice e tipo in azzurro, nome,
  data arancione se il giorno è esatto o azzurra se solo il mese, conto alla rovescia di `upBadge`, carte svelate)
  **dentro la linea del tempo per mese di prima** (linea a sinistra, punto e titolo del mese; scartate le tessere su due
  colonne). `tools/rn_home.py` fotografa anche In arrivo a pagina intera (`h18_inarrivo_intera`).
- **Domande e risposte ufficiali (27 novembre 2026, ramo `faq-carte`, richieste dell'utente)**: Bandai non ha un PDF
  unico: la pagina delle regole (world.digimoncard.com/rule/) cerca le Q&A con un modulo (POST `is_card_search` +
  `prodid` per prodotto, `is_rule_search` + `category` per le regole; tutte le risposte nella stessa pagina, divise in
  pagine solo dal browser). `tools/fetch_qa.py CARTELLA` salva le pagine, `tools/parse_qa.py CARTELLA src/qa.json` le
  riscrive in `src/qa.json` (`c`: {codice: [[n, domanda, risposta, data]]}, `r`: [[categoria, voce, n, domanda,
  risposta, data]], `t`: data dell'ultima; non scrive se le domande scendono sotto il 95% di prima, `--forza`).
  Prima raccolta: 7216 domande su 2768 carte e 700 sulle regole (ultime del 20/11/2026). **`qa.yml` ogni notte (04:43
  UTC, o a mano)**: se cambia `src/qa.json` fa il commit su main e avvia `build.yml`; `build.py` mette `dati/qa.json` e
  `dati/qa-ver.json` (`t`, `h`) nel deposito. App: `rn/src/qa.tsx` (dati dell'APK in `rn/data/qa.json` via
  `sync-data.js`, letti solo quando servono; `startQA` da `_layout.tsx` 8 s dopo l'apertura e tornando dopo 3 ore
  scarica le domande se `h` è cambiato, `dg-qa.json` + `dg-qa-ver.json`), sezione **"Domande e risposte"** nella scheda
  carta dopo gli effetti (`QASection`: Q arancione / A verde, testo con le icone di `Rich`, `<Keyword>` del sito →
  `＜Keyword＞`, "[...]" → "(…)", data e NUOVA se degli ultimi 30 giorni, prime 3 + "Mostra tutte") e pagina
  **Regole** (`rn/src/app/regole.tsx`, voce "Regole" in Altro): sezioni con nomi italiani, voci che si aprono, ricerca
  in tutte. Domande e risposte restano in inglese. **Ritocchi del 27 novembre (richieste dell'utente)**: domande
  sempre dalla più recente alla più vecchia (`byRecent`, anche nelle voci e nella ricerca delle Regole); nella scheda
  carta la sezione è un riquadro chiuso come le voci delle Regole ("Risposte ufficiali di Bandai · N domande",
  NUOVA/N NUOVE) che si apre con tutte le domande, sempre aperte (provate e scartate le domande da aprire una per
  una). **Pagina Regole (27 novembre sera, richieste dell'utente)**: nomi delle voci con le capsule (`voce` in
  `regole.tsx`: Parole chiave e Alliance → ＜…＞, momenti e zone già tra [ ]; tolto il "?" di "[Your Turn]?"), "{Zona}"
  del sito → "[Zona]" (`tags`), domande **dalla più vecchia alla più recente** (`byOldest`, solo qui; la scheda carta
  resta dalla più recente); le voci seguono l'ordine del sito. `tools/rn_shots.txt` accetta anche `?parola` (scrive nel
  campo con la tastiera) e `pagina:regole@Voce+%x;y` (più tocchi, anche a un punto dello schermo) e
  `@~testo` (scritta che contiene il testo).
- **Ritocco grafico (28 novembre 2026, ramo `ritocco-grafica`, scelta dell'utente tra 6 direzioni fotografate e una
  proposta "Digital Archive" scartata)**: Home e Prodotti nello stile **"Galleria"**, il resto nello stile **"Carta
  protagonista"**, **niente angoli smussati a 45°**. Colori e font di sempre. Gettoni in `theme.ts` (`FS` testo, `SP`
  spazi, `R` raggi) da usare al posto dei numeri sparsi. **Una sola intestazione**: `Screen`/`AppBar` con `title` (titolo
  della pagina nella barra in alto, Chakra 24 dritto; `PageTitle` tolto dalle pagine), marchio solo in Home; Home con
  `overlay` (barra trasparente sopra In evidenza, piena con `solid` quando l'illustrazione esce). Barra in basso: lineetta
  arancione sopra la scheda attiva (niente pastiglia). **Home**: In evidenza a tutta larghezza alto `HERO_H` (420), sfumato
  verso lo sfondo, scritte sotto (etichetta · codice · tipo, titolo 34, pulsante non a tutta larghezza); `Carousel` con
  `gap`/`edge`; La tua collezione = numeri grandi (carte e mazzi); titoli di sezione Chakra 24; Ultimi spoiler 132 dp;
  Usciti di recente più larghi, nome sopra il codice. **Prodotti**: copertine verticali (1:1,4) con codice, mese e nome
  sopra l'immagine; con taglio "cover" dell'editor o `COVERS` l'immagine riempie tutto (`SetArt`), altrimenti banner
  intero su fondo dello stesso banner sfocato (mai scritte tagliate); avanzamento solo se hai carte del set. **Griglia
  carte** (`GridTile`) senza riquadro, cuore sopra l'immagine. **Scheda carta**: carta fino a 310 dp, fondo tinto col
  colore della carta dietro la fila (dal 28 novembre, richiesta dell'utente, parte dal bordo alto dello schermo, dietro barra di
  stato e intestazione trasparente, e scorre via con la pagina), dati (Tipo, Livello, Costo, DP, Colore) senza caselle,
  sezioni senza riquadri.
  **Resto delle pagine (28 novembre 2026, richiesta dell'utente "anche nelle rimanenti pagine")**: `Screen`/`AppBar` con
  `back` (freccia indietro accanto al titolo): dettaglio prodotto (titolo = codice, tolto `BackLink`) e dettaglio mazzo
  (titolo "Mazzo", nome modificabile sotto). Niente riquadri: voci di Informazioni, Regole, Domande e risposte, Dettagli
  del prodotto, opzioni e prodotti di Immagini offline, riepilogo e set della Collezione, numeri del mazzo diventano righe
  separate da fili; avvisi (spoiler in arrivo, risparmio energetico, opzione scelta) con il filo arancione a sinistra;
  `Panel` e `SecHead` di `visual.tsx` senza riquadro e con titolo Chakra; `Btn` secondario solo contorno; filtri scelti in
  azzurro tenue (Regole, liste delle preferite); titoli dei fogli (Altro, Carte nuove) Chakra 24 dritti; raggi dei fogli,
  pulsanti e campi dai gettoni `R`.
  **Contatore delle copie senza contenitore** (28 novembre 2026, richiesta dell'utente): `QtyControl` in `items.tsx` (usato
  anche dal mazzo con `DeckQty`) è solo − numero + affiancati, senza il riquadro arrotondato intorno.
- **Emulatore e Home piena: limite noto (12-13 dicembre 2026, Fasi 1-2 della rifinitura, ramo `fase2-home`)**: con un
  profilo pieno (mazzi, set iniziati, preferite con avviso) l'emulatore di `prova-emulatore.yml` (Android 14, pixel_6,
  `swiftshader_indirect`, senza scheda grafica) si blocca scorrendo la Home: `input swipe` non torna, `wm size` fallisce,
  il registro Android si ferma senza errori dell'app e il processo `qemu-system-x86` resta acceso al massimo del
  processore oppure si chiude da solo (porta 5554 rifiutata). Memoria del computer libera; con `-memory 4096` uguale.
  **Succede anche con la Home della Fase 1** a parità di profilo (profilo dell'utente importato con Backup → Unisci:
  prova 158 Fase 1, prova 157 Fase 2); sul telefono dell'utente la stessa Home (APK «Digital Gate Test», 13 dicembre)
  scorre senza problemi e tutti i controlli sono riusciti. **Decisione dell'utente**: è un limite dell'emulatore, non
  della Home; niente modifiche grafiche né ottimizzazioni per aggirarlo. Per le fasi successive: sull'emulatore solo
  profilo vuoto o pagine diverse dalla Home piena; lo scorrimento della Home piena si verifica sul telefono con un APK
  separato (`.github/workflows/apk-test-fase2.yml`, solo sul ramo: pacchetto `app.digimon.settracker.fase2`, nome
  «Digital Gate Test», collegamenti `digitalgatetest://`, build 0, solo allegato dell'esecuzione, nessuna release).
  Le prove devono fallire quando l'emulatore smette di rispondere: `tools/rn_confronto.py` esce con 2 (interrotta) o 1
  (controlli non superati) e registra dal computer ospite stato del processo e memoria (`host_stato.txt`) e il registro
  Android continuo (`logcat.txt`); `tools/rn_fase2.py` ha limiti di tempo su adb. Il primo mazzo si controlla per
  posizione (la prima scheda a sinistra della fila). Le foto 1080×7200 (schermo alto) vanno in un'esecuzione separata.
- **Disponibilità del mazzo (13 dicembre 2026, Fase 3 della rifinitura, ramo `fase3-disponibilita`)**: nelle Statistiche del
  mazzo (`Stats` in `rn/src/app/mazzo/[id].tsx`) "Dalla tua collezione" mostra due risultati sullo stesso totale (tutte
  le copie del mazzo, Digi-Egg comprese, scritto sotto): **Per giocare** (per ogni numero di carta il minimo fra copie
  richieste e copie possedute di tutte le stampe di quel numero) e **Versioni scelte** (stampa per stampa). Calcolo in
  `rn/src/deckAvail.ts` (senza import; chiavi risolte con `BYKEY`, stampe di un numero da `BYCODE`, ogni chiave una volta
  sola, mai codici ricavati tagliando le chiavi); chiavi che il catalogo non conosce = "Da verificare" (restano nel totale,
  fuori dai conteggi, e niente frase "hai tutto"); mazzo vuoto = invito ad aggiungere carte. Non cambia mazzi, collezione
  o wishlist e non dipende dalla validità del mazzo. Prove: `node --experimental-strip-types --test
  scripts/deck-avail.test.mjs` (esempi Omnimon BT5-086 RB1/PB21 del brief, BT1-084 che non copre BT5-086, uova, `#2`,
  Pre-release, chiavi sconosciute, e confronto su 2000 casi casuali con la funzione `disponibilita` del prototipo).
- **Lista degli acquisti (13 dicembre 2026, Fase 4 della rifinitura, ramo `fase4-acquisti`)**: pagina `rn/src/app/lista/[id].tsx`
  (aperta dal pulsante "Lista degli acquisti" nelle Statistiche del mazzo, nessuna scheda in più in basso), due
  alternative che non si sommano: **Per giocare** (numeri di carta con le copie ancora necessarie, la stampa la sceglie
  l'utente, nessun prezzo) e **Versioni scelte** (stampa, codice, copie mancanti, prezzo più basso tra Cardmarket e
  CardTrader con `bestVal` convertito in centesimi una volta per copia e poi moltiplicato, collegamenti ai negozi, date
  dei prezzi, "N/D" se manca la quotazione, "Subtotale stimato" + copie senza quotazione, "Stima non disponibile" se non
  c'è nessun prezzo, messaggio di completamento se non manca niente, stima "senza spedizioni"). Carte "da verificare" a
  parte, fuori da lista e stima. **Copia lista** = testo con nome del mazzo, modalità, codici e quantità (`listText`).
  Calcoli in `rn/src/deckAvail.ts` (`buyExact`, `euroCents`, `centsText`, `listText`), prove in
  `scripts/deck-avail.test.mjs` (2 copie da 1,15 € + 1 senza prezzo = 2,30 € con 1 copia senza quotazione, nessun prezzo,
  zero esplicito, due stampe dello stesso numero, testo copiato). Nessuna modifica a wishlist, collezione o mazzo, nessun
  prezzo nuovo raccolto.
- **Conteggi della collezione (13 dicembre 2026, correzione della Fase 1 della rifinitura, ramo `fase4-acquisti`)**:
  prima Home, Collezione e menu Altro contavano solo le carte Regular possedute (`CARDS`), quindi chi aveva solo
  Alternative Art vedeva 0. Ora un solo calcolo, `rn/src/collCount.ts` (`collectionCounts`, senza import) con la cache
  `collStats()` in `store.ts` (svuotata a ogni cambiamento): **copie** = somma delle quantità salvate (varianti e
  doppioni compresi, anche chiavi non più nel catalogo); **versioni** = chiavi di `BYKEY` possedute su tutte le chiavi
  del catalogo (Regular, Alternative Art, SP, ristampe, Pre-release; la stessa stampa in più prodotti ha la stessa
  chiave e conta una volta: nel catalogo di dicembre 6663 versioni, 2129 voci alternative elencate, 2055 diverse);
  **codici** = numeri di carta posseduti, qualunque stampa; **doppioni** = versioni con più di una copia. Home: numero
  delle copie ("carte in collezione"); Collezione: Versioni diverse, Copie totali, Codici diversi, Con doppioni,
  Prodotti completi (il quinto riquadro resta a metà larghezza); Altro: "N / M versioni" con la barra. L'avanzamento
  dei singoli prodotti (`setStats`) non cambia. Prove: `node --experimental-strip-types --test
  scripts/coll-count.test.mjs` (profilo PB14: solo ST10-05_P1 e ST10-12_P1 = 2 copie, 2 versioni, 2 codici).
- **Nomi nella griglia (13 dicembre 2026, Fase 1.1 della rifinitura, ramo `fase1-1-griglia`, patch dell'utente
  `DigitalGate-1.1.patch` applicata così com'è su `4340658`)**: pulsante **Aa ▾** accanto a elenco/immagini (solo in
  griglia, non nell'editor dei mazzi) con tre modi salvati nel telefono (`dg-grid-names-v1`, `gridNamePref.ts`):
  **Compatta** (una riga; dopo 2 s scorre a 24 dp/s solo il nome più lungo della colonna, 1,5 s ferma alla fine, poi
  dissolvenza e da capo), **Estesa** (due righe ferme, il `FitText` della Fase 1), **Essenziale** (una riga con i
  puntini). `GridNames.tsx` (`useGridNames`, `GridName`, `NameModeButton`), logica senza grafica in `gridNameLogic.ts`
  (prove `scripts/grid-names.test.mjs`): un coordinatore per elenco ferma i nomi durante lo scorrimento, fuori vista,
  lasciando la pagina o con l'app in secondo piano; con movimento ridotto, lettore di schermo o testo oltre il 120%
  Compatta diventa due righe ferme. Ricerca, Collezione, Preferite, Wishlist (`CardList`) e dettaglio prodotto.
  **Prove su emulatore** (`prova-emulatore.yml` → `fase11`, `tools/rn_griglia.py`; `griglia_sola` salta la diagnosi
  della Home `tools/rn_home_diag.py`): (1) le animazioni dell'emulatore spente valgono "movimento ridotto" e Compatta
  resta ferma: per vederla muovere si accendono `animator_duration_scale` e simili prima di aprire l'app; (2) **con
  nomi o banner in movimento uiautomator non legge la pagina** (risposta vuota): letture solo ad animazioni spente,
  il movimento si misura da foto e registrazioni (`screenrecord`); (3) all'accensione l'emulatore può mostrare
  "Pixel Launcher isn't responding" sopra tutto: `settings put global hide_error_dialogs 1` e `am force-stop` del
  launcher; (4) nella griglia la descrizione per Android è quella dell'intera carta (nome, dati, codice, pulsanti): i
  testi semplici della cella non sono voci a sé, il nome sì (ha la sua etichetta). Diagnosi della Home in
  `docs/fase1-1-diagnosi-home.md` (nessuna modifica alla Home).
- **Fase 1.2 della rifinitura (13 dicembre 2026, ramo `fase1-2-rifiniture`, istruzioni dell'utente
  `Digital-Gate-istruzioni-Claude.md`)**: (1) **solo griglia** delle carte: tolti `ViewToggle`, `ListRow`, il pulsante
  «Aa ▾» e `useView`/`setView`; `dgm-view` e `dg-dkview` restano nel telefono ma non si leggono (chi aveva l'elenco vede
  la griglia). Misure comuni in `items.tsx` (`GRID_SIDE` 16, `GRID_GAP` 12, `GRID_ROW` 20, `gridTileW`), anche nel
  dettaglio prodotto e nella ricerca del mazzo (che ora usa i nomi della griglia: visibilità calcolata dalle posizioni
  delle righe a scorrimento fermo). (2) **⋯ > Personalizzazione** (`src/app/personalizzazione.tsx`, `NameModeOptions` in
  `GridNames.tsx`): per ora solo «Nomi delle carte», stessa preferenza `dg-grid-names-v1`. Il menu Altro scorre
  (`SheetScrollView`) per il testo grande. (3) **Prossime uscite solo in Home**: tolti la scheda «In arrivo» di Prodotti,
  la voce del menu, la pagina `up-CODICE` e la pagina dei prodotti futuri (anche con spoiler: `openSet` e la pagina
  prodotto mandano ad «All'orizzonte»). Stato della sezione in `src/horizon.ts` (`hzOpen`/`hzToggle`/`hzClose`, `req` =
  richiesta di scorrere, `hzReq`). **Nessun calendario né elenco delle uscite** (scelte dell'utente, 13 dicembre 2026: "non
  voglio che il calendario delle uscite esista più" e poi "le singole pagine ci siano ancora, ma ci si possa arrivare solo
  cliccando il prodotto in home"): «All'orizzonte» ha una scheda per prodotto (niente più gruppi dello stesso giorno) e
  ogni scheda, come In evidenza e il collegamento di Ultimi spoiler, apre la pagina del prodotto (`openUpcoming` in
  `nav.ts`: pagina degli spoiler o scheda `up-CODICE`, con «In arrivo · data» e tutte le date annunciate). Da fuori
  della Home (`openSet` di un prodotto futuro, vecchi collegamenti) si torna alla Home su «All'orizzonte» (`openHorizon`,
  `HZ_SCROLL`, `CELL_Y` da `CellRendererComponent` in `(tabs)/index.tsx`). Vecchi collegamenti (`/prodotti?seg=soon`, `/prodotto/up-X`, prodotto futuro) riscritti da
  `src/app/+native-intent.tsx` (`hzRedirect`) in `/?hz=1`. Nella pagina di un prodotto già uscito niente date future (`ProdBox`), in
  «Carte nuove» niente etichetta «SPOILER · IN ARRIVO» né collegamento al prodotto futuro. Copertine: `coverSize` in
  `homeLogic.ts` (412 dp → 177 × 248) per «Usciti di recente» e per la griglia Prodotti (coppia centrata). (4) **Chiusura
  della scheda carta**: tolto `exitTo`/`hostSet` alla chiusura, sempre indietro alla pagina di partenza (o Ricerca carte);
  ritoccare la versione attiva non cambia nulla; aperta da «Carte nuove» il riepilogo torna aperto (`resumeNews`).
  (5) **Testo**: `TYPE` in `theme.ts` (pagina 24,
  sezioni 20 = `FS.sec`, testo 15/22, dettagli 13); titolo della scheda carta centrato sullo schermo (`HEAD_SIDE`), nome
  sempre intero (fino a 3 righe), «Altra Digievoluzione» va a capo, 16 dp fra le sezioni. Prove: `node
  --experimental-strip-types --test scripts/fase12.test.mjs`; emulatore `prova-emulatore.yml` con `fase12`
  (`tools/rn_fase12.py`: compila anche l'app di `base_fase12`, foto `prima_*`, poi installa sopra la 1.2 senza cancellare i
  dati, foto `dopo_*` e controlli). La lint di Expo non è configurata nel progetto: si prova con una configurazione
  temporanea (`eslint-config-expo`), senza aggiungerla.
- **Redesign immersivo, Fasi 1.1 e 2 (13 dicembre 2026, brief dell'utente `Digital-Gate-Immersive-Claude.md` con il
  riferimento `Digital-Gate-Immersive.png`, rami `fase1-1-nomi-fluidita` e `fase2-immersiva`, partiti da
  `fase1-2-rifiniture`; **uniti in `main` il 14 dicembre 2026 con l'ok dell'utente**, insieme alle Fasi 1-4 della
  rifinitura; tolti i flussi degli APK di prova `apk-test-*.yml`, che servivano solo sui rami)**. Resoconto, prove e ritorno indietro in
  `docs/redesign-immersivo.md`.
  **Fase 1.1** (nomi e fluidità, ramo `fase1-1-nomi-fluidita`): (1) griglia: contatore e prezzi in un blocco in fondo alla
  cella e prezzi alti quanto quelli della carta accanto (`PriceLines` con `peer`, righe vuote `PLine ghost`), così nomi
  su due righe, dati che vanno a capo o prezzi mancanti non spostano i contatori; il nome scorre solo se supera lo spazio
  di almeno 1 dp (`NAME_MIN_OVERFLOW` in `gridNameLogic.ts`). (2) **Carosello In evidenza** = `rn/src/HeroPager.tsx`
  (logica in `heroPagerLogic.ts`, prove `scripts/hero-pager.test.mjs`): fila spostata con `translateX` e avanzamento
  degli indicatori segmentati (`Segments`) con animazioni del telefono (`useNativeDriver`), 7 s per scheda
  (`HERO_DWELL`), passaggio 600 ms (`HERO_TRANSITION`), copia della prima scheda in fondo alla fila (ultima → prima va
  avanti di una scheda e torna a 0 senza movimento visibile, niente più riavvolgimento), dito con `PanResponder` (preso
  solo se il gesto è più orizzontale che verticale, elastico ai bordi, assestamento 320 ms, al massimo una scheda per
  gesto) e permanenza che riparte da capo sulla scheda raggiunta; pausa con Home non in primo piano, app in sottofondo o
  schermo bloccato (`AppState`, mancava), carosello fuori vista (`heroScroll(y, altezza)`, soglia ricavata dall'altezza)
  e "Riduci movimento"; immagini caricate solo per la scheda in vista e le due vicine (`nearSlides`). Stato React
  cambiato solo al cambio di scheda. Tolti da `Carousel` di `home.tsx` lo scorrimento automatico e la capsula a passi.
  **Fase 2** (Home immersiva, ramo `fase2-immersiva`): `Screen` con `immersive` (niente margine di sicurezza in alto:
  la Home arriva dietro la barra di stato; `AppBar` con `inset` = spazio della barra di stato e del foro della
  fotocamera) e `bell` (campanella: riapre l'ultimo riepilogo "Carte nuove" anche già visto, `openLastNews`/`savedNews`,
  pallino se non visto, altrimenti avviso "Nessuna novità per ora"). Barra di stato chiara sopra l'illustrazione, del tema
  con la barra piena o fuori dalla Home (`setStatusBarStyle` alla messa a fuoco). In evidenza = `rn/src/homeHero.tsx`
  (`HomeHero`): illustrazione (taglio dell'editor → `HERO_ART` → banner) un po' ingrandita con parallasse (scorrimento
  della pagina con `Animated.event` nativo in `(tabs)/index.tsx`, e passaggio fra schede), spenta con "Riduci movimento";
  con la Home scorsa (barra piena) una fascia del colore di fondo dietro ora e batteria (`Screen` immersive + `solid`);
  sfumatura scura in alto per ora, batteria e logo; in basso etichetta NUOVI SPOILER / IN ARRIVO, categoria · codice nel
  colore della scheda, titolo in corsivo marcato, riga dei dettagli (`meta` di `heroData`), pulsante "Esplora set"
  ("Esplora prodotto" fuori da BT/EX) e indicatori. **Colore per scheda**: `rn/src/heroPalette.json` precalcolato da
  `tools/hero_palette.py` (illustrazione dell'editor nel ramo `home-art`, poi keyvisual o banner di `set-assets`; colore
  dominante schiarito fino al contrasto 5:1 sul fondo scuro) con le scelte a mano di `tools/hero_palette_fix.json`
  (BT24 Time Stranger viola, BT14 Blast Ace ambra, dal brief: il calcolo dava arancione e blu); senza voce il colore più
  frequente delle carte del prodotto (`heroTint`, memorizzato, svuotato con `onData`), poi l'arancione. Cambiano con la
  scheda pulsante (testo scuro o bianco secondo il contrasto, `inkOn`) e indicatore attivo; la barra in basso resta
  arancione. **Niente luce colorata sotto il banner** (tolta dopo la prima prova, richiesta dell'utente). Pagina di un
  prodotto aperta dalla Home: nella barra in basso è acceso **Prodotti**, non più Home (`curTab` in `chrome.tsx`). Sfumatura
  dietro la barra di ricerca (`BottomBar`) e in fondo alle copertine di Prodotti disegnata dalla vista (`backgroundImage`):
  l'SVG a misura "100%" copriva solo una parte (ombra tagliata, segnalato dall'utente). Sotto il banner **contatori** "Carte in
  collezione" (copie, varianti comprese, `collStats`) e "Mazzi" in due riquadri con freccia (→ Collezione, → Mazzi), poi
  **Ultime uscite** (`Recent`/`RecentCover`: le **copertine verticali di prima** con le stesse misure, `coverSize`, e
  l'avanzamento; cambia solo il titolo, "Tutte →" verso Prodotti. Richiesta dell'utente dopo la prima prova: scartati i
  banner 16:9) e le sezioni di prima (`homeSections`: `recent` subito dopo `collection`). Prossime uscite solo in Home
  come prima. **Personalizzazioni** (⋯ > Personalizzazione > Home, `dg-home-preset-v1`, `homePreset.ts`, `heroLayout`
  e `releaseCard` in `homeLogic.ts`, prove in `home-logic.test.mjs`): **Immersiva** (predefinita, tutta larghezza,
  alta circa 2/3 dello schermo, 480-660 dp, titolo 38), **Galleria** (schede arrotondate larghe schermo − 48 dp con la
  successiva che si intravede, sotto la barra in alto che resta piena, indicatori sotto le schede), **Compatta** (tutta larghezza, 300-380 dp, titolo 28). "Nomi delle carte" resta com'era. Prove: test con
  `node --experimental-strip-types --test scripts/*.test.mjs`; emulatore `prova-emulatore.yml` con `immersiva`
  (`tools/rn_immersiva.py`: APK «prima» da `base_immersiva` e APK del ramo sullo stesso emulatore, profilo vuoto, file
  `prima_*`/`dopo_*`); APK «Digital Gate Test» per il telefono `.github/workflows/apk-test-immersiva.yml` (solo sul ramo,
  solo allegato dell'esecuzione).
- **Prossime uscite di nuovo in Prodotti (14 dicembre 2026, ramo `prodotti-arrivo`, richieste dell'utente: "metti i
  prodotti in arrivo dentro alla sezione prodotti", poi "in ordine di ipotetica uscita, non creare altre sotto sezioni.
  Basta il badge in arrivo")**: in `(tabs)/prodotti.tsx` le voci di `upSorted()` (con il prodotto spoiler se c'è, se no
  una voce `up-CODICE`) stanno **dentro i gruppi di sempre**: per tipo in cima al loro tipo, per anno nel loro anno, in
  ordine di data prevista dal più lontano (stesso verso dei prodotti usciti); senza data (PB24) in cima al gruppo, mai
  un gruppo a parte. Copertina come gli altri con l'etichetta azzurra **IN ARRIVO**, data annunciata (`upWhen`), conto
  alla rovescia (`upBadge`) e carte svelate; tocco → `openUpcoming(code, "sets")` (Prodotti acceso in basso).
  `openSet` di un prodotto futuro apre la sua pagina (non più la Home); `hzRedirect` manda `/prodotti?seg=soon` a
  `/prodotti` e lascia com'erano i collegamenti ai prodotti. "All'orizzonte" della Home non cambia.
- **Immagini delle carte nitide (14 dicembre 2026, ramo `carte-nitide`, segnalato dall'utente: carte di "Ultimi spoiler"
  sfocate)**: le miniature `img/t` sono larghe 120 px e in Ultimi spoiler (132 dp, circa 400 px veri) venivano
  ingrandite. `cardSrc(c, larghezza in dp)` in `data.ts` sceglie la miniatura solo se basta (`needsFull`: pixel veri
  oltre 132 = 120 × 1,1) e altrimenti l'immagine grande (`img/f`, 480 px), sempre con la miniatura come `placeholder`
  (si vede mentre arriva e resta se manca la rete). Usata in Ultimi spoiler, copertina e righe di Riprendi il mazzo,
  "Carte nuove", pile e scelte del mazzo, scansione, lista degli acquisti, Diciture, versioni della scheda carta e
  `CardCell`. La griglia (`GridTile`) e la scheda carta usavano già l'immagine grande. **Per ogni immagine di carta
  nuova usare `cardSrc` con la sua larghezza, non `thumbUrl`.**
- **Fase 3: Home e Prodotti (16 dicembre 2026, ramo `fase3-home-prodotti`, scelte dell'utente su tele di Claude Design;
  unita in `main` il 19 dicembre 2026)**: Home **Compatta + Galleria** (preset predefinito `compact`, chiave `dg-home-preset-v2`):
  contatori carte/mazzi a capsule compatte, Riprendi il mazzo a ventaglio di 3 carte con barre a blocchi (10 + 5 uova) e
  piccola scheda tratteggiata "Nuovo mazzo", Set da completare a copertine con anello %, Soglia raggiunta a carte intere
  con pastiglia del prezzo, All'orizzonte "banner sulla linea" (linea delle date sopra banner 16:9 larghi); tutte le file
  scorrono libere (niente scatti), In evidenza resta a pagine. **Modifica Home** (`src/app/modifica-home.tsx`, da
  Personalizzazione o tenendo premuto un titolo di sezione): maniglia ⋮⋮ per trascinare, occhio per nascondere, "Ordine
  automatico" (si spegne trascinando), ripristino; In evidenza sempre in cima; `homeOrder.ts` (`dg-home-order-v1`),
  `readOrder`/`orderedSections`/`moveSection` in `homeLogic.ts`. **Prodotti** "Scheda tecnica" (immagine, riga nel colore
  del set `heroTint`, codice · mese, nome, avanzamento "h / n carte"). **Pagina del prodotto** "Banner largo": scheda
  sopra il banner con tipo, codice, nome corsivo, linea della collezione e "Vedi le N mancanti →", tre numeri grandi,
  "Uscita e prezzo" richiudibile con la confezione, rarità dalla più rara in file fisse (Rare/Uncommon/Common insieme in
  fondo), piè di pagina; griglia delle carte invariata. **Tutte / Possedute** (`OwnToggle` in `items.tsx`, a destra del
  numero di carte, nel prodotto e in Ricerca carte; con Possedute le carte senza copie sono grigie, `GridTile own`).
  **Ordina per** nei Filtri (`cardSort.ts`, prove `scripts/card-sort.test.mjs`): Più recenti, Numero, Possedute prima,
  Mancanti prima e il verso; in Ricerca carte si parte dalle più recenti, nel prodotto dal numero (dentro le sezioni).
  Collezione lasciata com'è (scelta dell'utente). **Pubblicata il 19 dicembre 2026** con l'ok dell'utente.
- **Tagli per i banner nuovi e tick del logo (22 dicembre 2026, ramo `tagli-nuovi-banner`, richiesta dell'utente)**:
  l'editor segue i riquadri della Fase 3. In Taglia: **In evidenza** (anteprima con le misure vere di `heroLayout`, scelta
  Compatta/Galleria/Immersiva solo per guardare: il taglio salvato è uno e vale per tutti gli stili), **Copertine della
  Home** (`__cover`: Ultime uscite e Set da completare), **Griglia Prodotti** (`__tile`, 1:0,86; senza vale `__cover`),
  **All'orizzonte** (`__line`, 16:9; senza vale `__prod`, poi il vecchio `__square`, che non si modifica più). In
  Banner prodotti: **Pagina del prodotto** (`__prod`, con la scheda che copre il fondo). In ogni banner il tick
  **"Mostra il logo"** (`logo: {p, s}` oppure `null`), indipendente dagli altri. In evidenza e All'orizzonte: i 9 punti si contano nello
  spazio libero fra barra/etichette e scritte (`LogoLay` con `top`/`bottom`; `HeroLogo`, `HZ_LOGO`; nella pagina
  `insOf`, `LINE_INS`: tenerli uguali). `fromRect` legge l'**altezza** del taglio salvato, come `fitRect`: con la larghezza
  i tagli di In evidenza fatti prima del 28 novembre si vedevano (e si risalvavano) con uno zoom diverso dall'app.
- **Set da completare per conto suo, linea al posto dell'anello (22 dicembre 2026, ramo `set-da-completare`, richieste
  dell'utente)**: taglio e logo propri (`__goal`, senza vale `__cover`, che resta per Ultime uscite e, in mancanza di
  `__tile`, per la griglia Prodotti). Avanzamento = linea sotto il nome con carte mancanti e percentuale (scelta tra 3
  proposte; scartate la linea sul bordo e dentro la copertina). **Niente cerchi per i progressi: nell'app sempre linee
  che si riempiono.**
- **Righe del testo uniformi (25 dicembre 2026, ramo `righe-uniformi`, richieste dell'utente: tag troppo ravvicinati, poi
  "armonizzare la distanza tra le righe, siano di sole parole o parole e tag")**: in `Rich` (effetti, digievoluzioni,
  domande e risposte, Regole) **una sola interlinea**, 1,6 volte il testo (`richLH` in `src/richLogic.ts`: 15 → 24 dp);
  tolti i 4 dp di `capsGap` (Fase 1.2). Due regole di React Native su Android da ricordare: (1) una riga di **soli
  riquadri, senza nemmeno una lettera, perde l'interlinea** e si abbassa (＜Raid＞ da solo, "Use 5 White": toccava la riga
  sotto, 530 carte + 41 Digimon/Option); (2) i **margini dei riquadri dentro un testo sono ignorati**. Per questo
  `spaced` mette uno spazio fra due capsule attaccate e uno in fondo alle righe di sole capsule. Le capsule troppo larghe per
  una riga (＜Decode …＞ di EX12) vanno in un blocco loro (`isWide`), perché in una riga ad altezza fissa coprono le vicine.
  "{Hand}", "{Trash}", "{Breeding}", "{Security}" della fonte si mostrano come le altre zone (`zones`). Testi corretti in
  `card_fixes.json`: BT26-025, EX12-014, BT4-017. Prove: `scripts/rich-lines.test.mjs`. Emulatore: la prima prova si è
  spenta aprendo la Home; riuscita con `-no-snapshot -memory 4096` e il primo avvio su `digitalgate://regole` (ramo
  `prova-righe`, da non unire).
- **Impostazioni al posto di Altro (27 dicembre 2026, ramo `app-account`, richiesta dell'utente)**: i tre puntini sono un ingranaggio e il foglio
  si chiama **Impostazioni**, senza la barra delle versioni possedute. In alto nella Home, in quest'ordine: **omino** (`AccIcon`: contorno senza account,
  iniziale con l'account, pallino azzurro se qualcosa non è salvato online), **ingranaggio**, **campanella**; nelle altre pagine solo l'ingranaggio. Lo stesso
  sul sito, telefono e computer. Dove queste note dicono "Altro" o "⋯" si intende Impostazioni.
- **Prove più veloci (7 novembre 2026)**: in `apk.yml` e `prova-emulatore.yml` si conservano tra una build e l'altra i
  file di Gradle, i suoi risultati riutilizzabili (`org.gradle.caching=true`) e le parti in C++ (ccache, finora poche
  riuse); emulatore salvato dopo il primo avvio (cache `avd-…`). APK di prova da 18 a 11 minuti. `prova-emulatore.yml`
  con "home" fa la prova rapida della Home (tema scuro, pagina intera, banner); con "completa" anche il resto.
- **Scheda carta, gesti solo sull'immagine (27 ottobre 2026, ramo `rn-fluido`, scelta dell'utente)**: la fila a ventaglio non scorre da sola (`scrollEnabled={false}`); sopra la carta al centro c'è una zona trasparente **fuori dalla pagina che scorre** (`imgPan` in `CardPage`, segue la carta con `scrollY`) che: di lato sposta la fila col dito (`fanCtl` begin/move/end), giù con la pagina in cima fa scendere la scheda (chiusa solo oltre il 30% dello schermo o con un colpo veloce lungo almeno 80 px, `CLOSE_*`), altrimenti fa scorrere la pagina. Tolti il trascinamento dall'intestazione e `usePull` dalla scheda; niente effetto elastico (`overScrollMode="never"`); sotto la scheda un fondo pieno che svanisce solo scendendo davvero (prima si vedeva il logo della pagina sotto). Tocco sulle carte ai lati = carta precedente/successiva. **Prodotti** a elenco progressivo (`FlatList` a righe, larghezza dalla finestra) e riquadri con illustrazione senza sfondo SVG: prima all'apertura si bloccava.
- **Scansione senza internet (3 novembre 2026)**: prima Tesseract.js si scaricava da jsdelivr la prima volta. Ora
  `rn/scripts/ocr-files.js` prende da npm (versioni fisse: tesseract.js 5.1.1, core 5.1.1, eng 1.0.0 `4.0.0_best_int`)
  libreria, worker, motore solo LSTM con e senza SIMD e dati della lingua, e li scrive in `rn/ocr/` come script che
  mettono il contenuto in `window.__OCR` (circa 12 MB nell'APK). La pagina del motore (`rn/src/scan/engineHtml.ts`) ha
  come base `file:///android_asset/ocr/`, li carica con `<script>` e costruisce **un worker unico** (blob) con il motore
  già definito (`TesseractCore`, così Tesseract.js non lo cerca altrove) e un `fetch` che risponde alle richieste di
  "…traineddata…" con i dati già presenti (il passaggio dei dati come oggetto `{code, data}` non funziona in 5.1.1:
  `initialize` usa `l.data` come nome). Se dall'APK non parte entro 60 s prova la copia del deposito (`OCR_SITE`,
  `www/ocr/`). Provato in locale (Chrome, pagina file://): pronto in 0,5 s senza richieste esterne.
- **Deposito (3 novembre 2026)**: oltre a immagini e prezzi, l'app prende dal sito solo `dati/` (`rn/src/dataupd.ts`) e,
  come ripiego, `ocr/`. L'aggiornamento dell'app legge la release `latest` (`rn/src/Update.tsx`).

- **Versione Play Store (27 dicembre 2026, ramo `play-store`, richieste dell'utente)**: il nome resta **Digital Gate** (sa che esiste un'altra app con lo
  stesso nome: non riproporlo). Stesso codice dell'APK; le differenze stanno in `rn/scripts/play.js`, lanciato solo nella copia di lavoro dei flussi: codice
  interno **`app.digitalgate`** (non deve contenere «digimon»; dopo la prima pubblicazione non si cambia), collegamenti `app.digitalgate://` (il ritorno
  dall'accesso passa da `da=play` → modo `mg` in `_worker.js`), aggiornamenti con la libreria di Google (`src/UpdatePlay.tsx`, modulo
  `rn/play/modules/play-update`) al posto dell'avviso dell'APK, senza il permesso diretto sul risparmio energetico. `play.yml` fa `DigitalGate.aab`
  (allegato "play", firmato con la chiave dei segreti = chiave di caricamento). **L'APK di GitHub resta `app.digimon.settracker`**: cambiandolo i telefoni
  vedrebbero un'altra app, senza i dati. Le due app possono convivere; i dati passano con l'account o il backup. Prova: `prova-emulatore.yml` con "account" +
  "play". Gli aggiornamenti di Google si possono provare solo con l'app caricata nella Play Console. Simulatore, Ko-fi e PayPal fuori dalla versione Play.
- **Immagini offline con il trasferimento avviato dall'utente (28 dicembre 2026, ramo `scaricamento-android14`, richiesta dell'utente)**: da Android 14
  lo scaricamento fuori dall'app usa `BgDownloadJob` (JobScheduler, `setUserInitiated`), consigliato da Google, al posto del servizio in primo piano di tipo
  `dataSync`: **mai rimettere `FOREGROUND_SERVICE_DATA_SYNC`** né un `foregroundServiceType` nei nostri servizi (la Play Console chiede dichiarazione e video; `play.yml` lo
  controlla). Fino ad Android 13 resta `BgDownloadService`, senza tipo. Le immagini le scarica sempre `offline.ts`; parte **solo dopo un tocco** (Scarica,
  Riprendi): aggiornamenti automatici e riprese all'avvio (`quiet`) vanno ad app aperta. Senza rete Android ferma il lavoro e lo riavvia quando torna.
  Prova: `prova-emulatore.yml` con "scarica" (`tools/rn_scarica.py`).
- **Lingua dell'app (27 dicembre 2026, ramo `lingue`, richiesta dell'utente: rilevamento automatico e scelta a mano)**: italiano e inglese. Ogni testo dell'interfaccia
  si scrive **in italiano dentro `tx("…")`** (`rn/src/i18n.ts`; parti che cambiano `{0}`, `{1}`) e la traduzione va in `rn/src/en.ts`: **un testo nuovo senza voce fa fallire
  `scripts/lingue.test.mjs`**. Numeri e date con `loc()`, prezzi scritti a mano con `dec()`, note dei prodotti in arrivo con `noteL` (frasi di `tools/new_products.py`; frase sconosciuta =
  nota nascosta in inglese). `rn/src/lang.ts`, primo import di `index.js`: legge in modo sincrono `dg-lang.txt` (vuoto = automatica: telefono in italiano → italiano, ogni altra lingua →
  inglese). **Impostazioni > Lingua** (`app/lingua.tsx`): Automatica, Italiano, English; cambiando lingua l'app riparte (`reloadAppAsync`), perché molti testi stanno in elenchi preparati
  all'avvio. Restano in italiano Diciture e Tagli della Home. Il sito ha la sua (`sito/src/lang.web.ts`, vedi "Sito"). Il testo delle carte non si tocca. Prove su emulatore:
  `extra.lingua: "it"` in `app.json` (telefono di prova in inglese), `prova-emulatore.yml` con "lingua" (`tools/rn_lingua.py`).
- **Pagina Account (27 dicembre 2026, richiesta dell'utente)**: Privacy ed Elimina account sono pulsanti grandi come gli altri (scudo; rosso con cestino,
  `danger` di `Btn`), non scritte colorate. Lo stesso sul sito.

## Sito (`sito/`, 25-26 dicembre 2026, richiesta dell'utente: "portare tutta l'applicazione in un sito, stessa filosofia e impostazione")

- **Telefono = l'app così com'è** (react-native-web); **computer** (finestra da 1000 px, `DESK_MIN`) = pagine in React DOM e un
  solo foglio di stile (`sito/src/desk/`, `desk.css`) che usano dati, regole, colori e memoria dell'app: ogni modifica a
  quelli in `rn/src` vale anche per il sito. Una **pagina** nuova o cambiata nell'app va invece riportata a mano in `desk/`.
- `sito/build.py` copia `rn/` in una cartella di lavoro, ci mette sopra `sito/src` e cambia solo lì `app.json` (indirizzi in
  `/digital-gate-digimontcg`, pagine da `src/sito-app`). **Niente di `sito/` tocca `rn/`**, quindi cambiare il sito non fa
  partire un APK né l'avviso di aggiornamento. Lo lancia `tools/build.py` (così `build.yml` non è cambiato). Se non riesce, il
  deposito esce lo stesso con la vecchia pagina di download e un avviso nel flusso.
- `sito-app/` = una riga per pagina: `desk(PaginaTelefono, PaginaComputer)`. File `.web.ts` al posto di quelli dell'app:
  `dataupd` (carte nuove: confronto con i dati visti l'ultima volta in quel browser, memoria `sito-dati`; ricontrollo dopo 30
  minuti), `imgstore` (immagini offline nella memoria `sito-img`), `scan/Engine` (iframe scritto e non `srcdoc`, con cui
  Tesseract.js non parte).
- `sito/sw.js`: apre il sito senza rete e dà le immagini scaricate; tiene anche la versione precedente per le pagine rimaste
  aperte. Indirizzi: una pagina .html per sezione e per prodotto (titolo e immagine dei collegamenti condivisi), `404.html` per il
  resto (carte, mazzi).
- Illustrazioni larghe: `sito/art.py` (ritagli in `HERO`) dal ramo `set-assets`; prima vengono sempre i tagli dell'editor.
- Su computer: `router.back()` perde la pagina di partenza (la cornice ne tiene montata una alla volta), si usa `goBack`;
  `useKept` ricorda ricerca, filtri e scorrimento tornando indietro.
- **"Prodotto non trovato" chiudendo una carta (26 dicembre 2026, segnalato dall'utente)**: dalla seconda carta aperta in poi la
  scheda si disegna **prima** che il router cambi indirizzo, e il suo `replaceState` riscriveva l'indirizzo della pagina di
  partenza. Regola: `history.replaceState` solo da un'azione dell'utente (frecce della scheda), mai in un effetto all'apertura.
  Le prove di navigazione vanno fatte aprendo **più carte di fila** nella stessa visita, non una per pagina caricata.
- **Menu a tendina e filtri (26 dicembre 2026, ramo `sito-filtri`, richiesta dell'utente: filtri coerenti, su tablet uscivano le
  tendine del dispositivo e i tipi erano solo 8 esempi)**: su computer e tablet in orizzontale **un solo menu a tendina**,
  `desk/drop.tsx` (`Drop`), con l'aspetto di quelli del foglio Filtri dell'app: **mai `<select>`**. Ricerca nell'elenco (`find`),
  scelta multipla (`multi`), numeri a griglia (`grid`), una riga per le barre (`line`). `flt.tsx`: `FDrop` = una voce dei filtri
  (tutti i tipi, espansioni con il nome, rarità per esteso), `Colors` = pallini; usati in Ricerca carte, Collezione, prodotti e
  nella ricerca del mazzo (che ora ha tutti i filtri, con "Altri filtri"). Livello sempre a vista (`fix`), spento se non c'è.
  L'elenco si apre in fondo a `.dg` (`createPortal`): dentro la colonna dei filtri verrebbe tagliato. Prima di dare un nome a una classe di
  `desk.css` controllare che non esista già (`.dd` e `.op` c'erano).
- Non ci sono: Diciture e Tagli della Home (servono alla gestione, restano nell'app). Collezione e mazzi passano tra telefono e
  computer con il **backup** (niente account).
- **Lingua del sito (27 dicembre 2026, ramo `lingue-sito`, richiesta dell'utente: "la stessa cosa per il sito")**: come nell'app. Automatica = prima lingua del browser (italiano, altrimenti
  inglese), oppure scelta in Impostazioni > Lingua (`/lingua`), ricordata in quel browser (`dg-lang`). `sito/src/lang.web.ts` prende il posto di quello di `rn/`; i testi che ci sono solo sul sito
  stanno in `sito/src/en.sito.ts` (prova `sito/prove/lingue.test.mjs`: un testo senza traduzione la fa fallire). Cambiando lingua la pagina si ricarica: ciò che non è salvato online aspetta in
  `sessionStorage` (`beforeReload`, `ripresa` in `cloud.ts`). **I motori di ricerca vedono l'inglese** (scelta dell'utente, 27 dicembre 2026: "converti tutto in inglese, perderemo gli URL in italiano"): **indirizzi in inglese** su digitalgate.app (`/products`, `/product/bt27`, `/cards`…), con titoli e descrizioni in inglese in `sito/build.py` (`pages`). Nel codice le pagine tengono i nomi dell'app: `routes()` li cambia nella copia di lavoro con la tabella `ROUTES` e ferma la build se ne resta uno italiano; gli indirizzi italiani di prima portano ai nuovi (`_redirects`, 301). GitHub Pages tiene quelli di prima. **Pagina nuova: aggiungerla a `ROUTES` e ai titoli.** Le poche scritte del server (`end` in `_worker.js`) seguono
  la lingua del browser. **Se cambia la Privacy va cambiata in tutte e due le lingue.** Prova nel browser: `sito/prove/lingua_e2e.py`.
- **Pagine leggibili dai motori di ricerca (30 dicembre 2026, ramo `seo-pagine`, richiesta dell'utente)**: `sito/testo.py` mette nel file HTML di Home, Prodotti, Carte, Regole, App,
  Informazioni e di ogni prodotto il testo in inglese (nome, uscita, prezzo, elenco delle carte), i collegamenti fra le pagine e l'indirizzo ufficiale (`canonical`). Sta in `#root` sotto la schermata di
  caricamento e React lo sostituisce: **chi apre il sito non lo vede**; resta solo senza JavaScript. Deve dire le stesse cose della pagina vera. Solo su digitalgate.app. Carte, mazzi e liste si
  aprono con `open.html` (non più con la Home), senza testo né `canonical`. Una pagina per carta non c'è: con le immagini si arriverebbe vicino al limite di 20.000 file di Cloudflare.
- Prova: `python3 sito/build.py`, poi `www/` servito all'indirizzo vero (server locale + `--host-resolver-rules` di Chrome).
  In Actions, senza pubblicare: `build.yml` a mano sul ramo con "prova".
- **Cloudflare Pages (26 dicembre 2026, ramo `cloudflare`, scelta dell'utente: sito gratuito con più spazio di GitHub Pages)**:
  `cloudflare.yml` costruisce lo stesso sito con `SITO_URL` e lo carica nel progetto `digitalgate-app`, dominio **digitalgate.app** (scelto dall'utente il 26 dicembre 2026; il primo progetto
  si chiamava `digital-gate-prova`) (segreti
  `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`; senza, costruisce soltanto). `sito/build.py` → `addresses` riscrive gli
  indirizzi **solo nella copia di lavoro** (`location.origin`, quindi vale per qualunque nome o anteprima) e si ferma se ne
  resta uno di GitHub Pages; `assets/node_modules` diventa `assets/nm` perché wrangler salta le cartelle `node_modules`
  (caratteri mancanti); `_headers` = durata delle immagini, `_redirects` = carte, mazzi e liste. Limiti gratuiti: 20.000 file,
  25 MB l'uno. **GitHub Pages deve restare**: i telefoni prendono da lì carte e immagini. Tagli, diciture e prezzi arrivano
  ancora da raw.githubusercontent.com. Prova locale: `npx wrangler pages dev www`.
- **Carte nuove sul sito da sole (28 dicembre 2026, richiesta dell'utente)**: `cloudflare.yml` parte anche dopo ogni "Sito e APK" riuscito su
  main (`workflow_run`) e unisce main al ramo `cloudflare` solo dentro il flusso. Per quell'avvio vale la copia del file su **main**: ogni modifica va fatta in
  tutti e due i rami. Se i rami non si uniscono da soli il flusso fallisce e resta online il sito di prima.
- **Account e salvataggio online (26 dicembre 2026, ramo `sito-account`, richieste dell'utente: dati degli utenti online e non nel
  browser, gratis; prima Firebase, poi "vai su Cloudflare", poi "registrazione classica per ora")**: **nome utente e password**, dati nel
  database **D1** di Cloudflare (sede UE). Acceso il 26 dicembre 2026 su digitalgate.app (contatto info@digitalgate.app, Email Routing). Per ora niente
  recupero via email (idea: Resend, con email facoltativa): chi dimentica la password usa il **codice di recupero** (20 caratteri, mostrato una volta alla registrazione, rinnovabile da Account). La versione con
  "Accedi con Google" (completa e provata) è nel commit `8e81606`. Acceso solo con `"attivo": true` in `sito/account.json`
  (`contatto` = email mostrata in Privacy) e **solo su Cloudflare**: su GitHub Pages non c'è un server e il sito salva nel browser.
  **Server** `sito/server/_worker.js` (solo `/api/*`, `_routes.json`; il resto sono file, senza consumare le 100.000 richieste gratuite
  al giorno) + `schema.sql` (solo aggiunte). Il piano gratuito dà **10 ms di calcolo a richiesta**: la password si trasforma nel browser
  (`sito/src/cloudKey.ts`, PBKDF2 600.000 giri: **non cambiarlo mai**, nessuno entrerebbe più) e il server ne salva l'impronta con sale.
  Sessione in un cookie che la pagina non legge (nel database solo l'impronta), modifiche accettate solo dallo stesso sito, utente
  ricavato sempre dalla sessione, limite ai tentativi (`tentativi`: 8 per nome e indirizzo in 15 minuti, 10 registrazioni l'ora).
  Token Cloudflare anche con "D1: Edit"; `cloudflare.yml` crea il database, applica lo schema e controlla che risponda.
  **Pagina**: `sito/src/cloud.ts` prende il posto di AsyncStorage **solo in `store.ts`, solo nella copia di lavoro** (`account()` in
  `sito/build.py`, che aggiunge anche la voce nel menu Altro del telefono): nessuna modifica a `rn/`. Tre righe per utente (`qty`, `fav`,
  `decks`) con una versione ciascuna: se un altro dispositivo ha scritto nel frattempo si unisce (`cloudMerge.ts`: le copie si
  sommano). Senza accesso le modifiche restano nella pagina e si invita ad accedere; i dati di prima nel browser si offrono
  all'account. Moduli e pagine `/account` e `/privacy` in `desk/account.tsx`: **se cambiano i dati raccolti o i servizi usati, aggiornare la
  Privacy**. Prove: `account-prova.yml`; in locale `sito/prove/avvia.sh`, `server.test.mjs`, `account_e2e.py`.
- **Continua con Google (27 dicembre 2026, ramo `google-login`, pubblicato sul sito il 27 dicembre dal ramo `google-sito`, senza i testi nuovi di `testi-puliti`)**: accanto a nome utente e password, che
  restano. Segreti `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` creati dall'utente (**mai chiederli in chat**), ritorno su
  `https://digitalgate.app/api/google`; `sito/prove/google_vero.sh` controlla che Google li accetti senza mostrarli (flusso `google-prova.yml`: accettati
  il 27 dicembre). Il pulsante compare solo se i segreti ci sono (`SITO_GOOGLE` in `cloudflare.yml` → `google` in `account.json` → `GOOGLE`
  in `cloud.ts`). Database: tabelle `google` (codice di Google → utente, email) e `conferme` (permessi di pochi minuti legati a una sessione). Chi entra solo con
  Google ha in `utenti` chiave `g:…` e password vuota. Collegare e scollegare Google chiedono la password; eliminare un account senza password chiede la
  conferma a Google. Google si apre in una finestra e avvisa con `BroadcastChannel`; dal sito sulla schermata Home passa dalla stessa pagina
  (`/account?accesso=…`). Un primo accesso con Google crea un profilo nuovo: chi ha già un nome utente deve prima entrare con quello e premere «Collega
  Google». Marchio ufficiale in `sito/public/site/google.png` (da `tools/probe_google_button.py`). Prove con Google finto: `server.test.mjs`, `google_e2e.py`.
- **Account anche nell'app (27 dicembre 2026, ramo `app-account`, pubblicato lo stesso giorno con l'ok dell'utente; decisioni dell'utente)**: account facoltativo, lo
  stesso del sito; **fra dispositivi vince la modifica con la data più recente**, voce per voce, eliminazioni comprese (niente somma delle copie,
  niente copia dei mazzi scartati). Regola in `rn/src/cloudMerge.ts`, usata anche dal sito (`Doc` = `{d: valori, t: date}`; `edit` dà la data, `join` unisce,
  `shift` corregge le date non ancora salvate se l'orologio del dispositivo è sbagliato, con `ora` di `GET /api/dati`). Una sola data per voce, sostituita e mai
  accumulata: con tutto il catalogo circa 330.000 caratteri su 900.000. Unica eccezione: le copie segnate **sul sito prima di accedere** si aggiungono (`addGuest`).
  **App**: `rn/src/sync.ts` (dati sempre nel telefono, date in `dg-sync.json`, sessione in SecureStore, invio quando c'è rete; uscendo le carte restano nel
  telefono), pagina `app/account.tsx`, voce in Altro `AccRow.tsx` (sul sito la sostituisce `sito/src/AccRow.tsx`). Per chi ha un account l'app parla anche con
  digitalgate.app (`extra.sito` in `app.json` per le prove): è l'unica eccezione alla regola "solo dal suo GitHub". Accesso nel browser: Google direttamente
  (`scopo=app`) oppure `/account?app=SFIDA&stato=…` con «Continua nell'app»; ritorno su `digitalgate://accesso?codice=…&stato=…` (`+native-intent.tsx`), codice
  valido una volta e 2 minuti (`consegne`, `/api/consegna`, `/api/ritira`), poi `Authorization: Bearer`. Eliminazione dalla pagina del sito (`?elimina=1`).
  Prove: `sito/prove/app-sync.mjs` (vero `sync.ts` contro il server locale), `prova-emulatore.yml` con "account" (`tools/rn_account.py`; la Home per ultima, perché spegne l'emulatore anche con il profilo vuoto). **Ordine di pubblicazione:
  prima il sito (`cloudflare`), poi l'app.** Da fare: Google con un tocco (Credential Manager; registrare solo l'impronta della chiave nuova, mai quella vecchia,
  che è pubblica).
- **Condivisione e mazzi degli utenti (29 dicembre 2026, ramo `mazzi-utenti`, richiesta dell'utente)**: pulsante **Condividi** nella scheda carta e nei mazzi, app e sito
  (`rn/src/share.ts`: foglio di condivisione del telefono, su computer link negli appunti). Link: `/card/CHIAVE`, `/shared/list?n=nome&l=lista&c=copertina` (tutto il mazzo
  nell'indirizzo, senza account né server) e `/shared/CODICE` per i mazzi pubblicati. Lista compatta «BT1-010x4.BT5-086_P1x2» in `deckLink.ts`, **stesso formato controllato dal
  server** (`LISTA`; prova `scripts/deck-link.test.mjs`). Pagina `app/condiviso/[id].tsx` (computer: `desk/utenti.tsx`): si guarda, si copia nei mazzi.
  **Mazzi degli utenti pubblici di base** (scelta dell'utente, 29 dicembre 2026: in questa fase servono tanti mazzi; prima era solo a richiesta): i mazzi completi e validi di chi ha un
  account si pubblicano e si aggiornano da soli dopo ogni salvataggio (`reconcile` in `community.ts`). **Solo dopo l'avviso** «Mazzi pubblici» (`Profile.tsx`, `CommunityDesk`), con l'interruttore già
  acceso: finché non si preme Continua il server rifiuta (`auto` vuoto → «consenso»). **Non togliere l'avviso**: il GDPR (art. 25) chiede un gesto della persona prima di rendere pubblici i suoi dati. Si dice di no per tutti (Account,
  `auto`; il server toglie subito tutto) o per un mazzo (Condividi, `d.vis` 0/1). Copie di mazzi altrui (`d.src`) escluse finché uguali; `g` = data del mazzo, un dispositivo indietro non copre.
  **Nome account** (nome utente o Google) e **Nome pubblico** (tabella `autori`, modificabile da Account, mai uguale a quello di un altro; scelte dell'utente, 29 dicembre 2026): di base il nome utente; chi entra solo con Google
  lo sceglie in un riquadro appena entrato, e finché non lo fa non si pubblica niente. Scheda «Utenti» in Mazzi e sezione `users` «Ultimi mazzi degli
  utenti» nella Home (nascosta se non ce ne sono). Dati in `community.ts`; `net.ts` = come si parla col server (sul sito `sito/src/net.ts`). Server: `/api/mazzi`, `/api/mazzo`,
  `/api/pubblicati`, `/api/profilo`, `/api/pubblica`, `/api/nascondi`. Senza server (GitHub Pages) restano solo i link.
  **Condizioni d'uso (29 dicembre 2026, ramo `play-mazzi`; li chiede Google Play per i contenuti degli utenti, scelta dell'utente)**: pagina `/terms` (`TermsBody` in `desk/account.tsx`, italiano e
  inglese); si accettano nel riquadro «Mazzi pubblici» (`accettate`, `cond`) e senza il server non pubblica. Se cambiano in modo importante alzare `COND` in `community.ts` **e** `_worker.js`. **Niente segnalazione né
  blocco, di mazzi o di utenti** (scelta dell'utente, 29-30 dicembre 2026: non è un social, si pubblicano solo liste di carte; non riproporli). Se Google li chiede in revisione, il codice è nei commit
  `703f45d` (tutto) e `80c804a` (solo la segnalazione dell'utente).
  Prove: `server.test.mjs`, `mazzi_e2e.py`, `prova-emulatore.yml` con "account" (passo `mazzi`). **Pubblicare prima il sito, poi l'app.**
- **Formato Digimon Alysion (1 gennaio 2027, ramo `cloudflare`, richiesta dell'utente; solo sito per ora, app da fare)**: scelta "Cartaceo / Alysion" in Carte e Mazzi.
  Dati in `src/alysion.json`: `tools/fetch_alysion.py CARTELLA` (API di digimoncard.io, permesso ottenuto dall'utente), poi
  `tools/make_alysion.py CARTELLA/grezzo.json`. 790 carte ammesse: 734 sono del catalogo, 56 esistono solo nel gioco (prodotto `alysion`, in `BYKEY`/`BYCODE`
  ma **non** in `CARDS`, fuori dai conteggi della collezione); immagini in `src/alysion/`, copiate da `fetch_images.py`. `alyNum` = numero nel gioco (BD1-005; stampato
  BD01-05). Testi controllati sulle immagini, differenze in `CORREZIONI`. Limitate (2) da Game8, novembre 2026: nessuna lista ufficiale trovata. Mazzi con `fmt: "aly"`:
  si condividono con il link (`&f=aly`). **Mazzi degli utenti**: filtro Cartaceo / Digitale - Alysion, senza "Tutti" (scelta dell'utente; la Home li mostra insieme; `PUBF` in `community.ts`, `/api/mazzi?f=tutti|carta|aly`; colonna `via` = 2 digitale; senza `f`, cioè app di prima, solo cartaceo). **Niente collezione Alysion** (scelta dell'utente). **Prodotti digitali** (`ALYPRODS`, id `aly-bd-01`, `alyProducts.tsx` e `desk/alysion.tsx`): buste = carte di BTn più le esclusive, mazzi pronti in `tools/alysion_decks.json` (liste da Game8); copertina a ventaglio di 3 carte. **Costo nel gioco** (`alyCostLogic.ts`, `alyCost.tsx`, prove `aly-cost.test.mjs`): CP per rarità (40/80/200/800/2400, smontando un quarto), promo e carte limitate 500 monete nel negozio; solo versione normale; etichette **Sintesi / Smontaggio** in italiano, **Synthesize / Disassemble** in inglese (scelta dell'utente, 2 gennaio 2027). Compare in griglia Alysion, scheda carta, statistiche del mazzo e mazzi pronti. Da fare: immagini più grandi di BD-05 (183×256).
- **Dimensione delle carte (2 gennaio 2027, ramo `dimensione-carte`, richiesta dell'utente; solo sito su computer)**: cursore `Size` (`desk/kit.tsx`) nella riga della ricerca di Carte, prodotti (anche Alysion) e Collezione.
  Ogni tacca = una colonna in più o in meno (variabile CSS `--cw`; nei mazzi una pila da 4 copie in più o in meno per riga).
  **Adattiva** (2 gennaio 2027, scelta dell'utente): di partenza **una tacca sotto il massimo** che ci sta nello schermo (`BELOW`), e la scelta si ricorda come tacche sotto il massimo, non in pixel. Nei mazzi, propri e condivisi, un cursore a parte per le pile (`Piles`, `--pw`) accanto al primo titolo.
  **Le due misure stanno nell'account, non nel browser** (scelta dell'utente): `sito/src/pref.ts`, riga `pref` della tabella `dati` (`{lista, pile}`), unita da `cloud.ts` come le copie (vince la più recente). Senza accesso valgono
  finché la pagina è aperta e non fanno comparire l'invito ad accedere. Limiti in `desk/cardSize.ts` (prova `sito/prove/card-size.test.mjs`): mai oltre
  528 pixel veri, perché l'immagine grande è larga 480, anche passando a una pagina più stretta.
