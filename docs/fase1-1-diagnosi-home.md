# Fase 1.1 · Diagnosi della Home (13 dicembre 2026)

Solo misure e osservazioni: la Home non è stata modificata. Ramo `fase1-1-griglia`, prova
`tools/rn_home_diag.py` lanciata da `prova-emulatore.yml` con l'opzione `fase11` (esecuzioni 49054100888,
49057714023, 49061078104; la prima con la finestra del launcher bloccato, i cui numeri non sono usati).

**Limiti della prova.** Emulatore Android 14 (pixel_6, 1080 × 2400, 420 dpi) senza scheda grafica, profilo vuoto
(con il profilo pieno l'emulatore si blocca: limite noto). Le animazioni di sistema sono state accese, altrimenti il
banner resta fermo. I tempi dei fotogrammi dell'emulatore servono a confrontare i gesti tra loro, non a dire se il
telefono è fluido: quasi tutti i fotogrammi risultano "lenti" in ogni prova, anche con la pagina ferma. Con banner e
nomi in movimento uiautomator non riesce a leggere la pagina: la posizione del banner è stata ricavata dalle
registrazioni dello schermo (posizione e riempimento della capsula arancione, 10 immagini al secondo).

## Risultati (emulatore)

| Prova | Esecuzione 2 | Esecuzione 3 | Esecuzione 4 |
| --- | --- | --- | --- |
| Avvio a freddo (am start -W, ms) | 1882 · 1777 · 1507 | 1919 · 2881 · 1407 | 1031 · 1154 · 1059 |
| Home ferma, banner in vista, 10 s (fotogrammi/s) | 4,9 | 5,2 | 5,1 |
| Home ferma, banner fuori vista, 10 s | 0 | 0 | 0 |
| Trascinamento verticale partendo dal banner (fotogrammi/s) | 13,6 | 15,0 | 16,5 |
| Scorrimento laterale del banner | 14,9 | 16,7 | 19,5 |
| Gesto diagonale dal banner | 14,3 | 17,3 | 16,4 |
| Cambi automatici, 40 s | 4,6 | 4,9 | 4,9 |

- **Indicatore.** Con il banner in vista la Home disegna circa 5 fotogrammi al secondo anche da ferma: sono i 4 passi al
  secondo della capsula (250 ms, 20 passi per banner) più i cambi. Fuori vista non disegna niente: la capsula si ferma
  davvero. Un indicatore a passi è visibile come tale, ma da solo non dimostra un blocco della pagina.
- **Durata di un banner.** Da un cambio al successivo passano 5,3-5,4 s invece di 5: i 20 passi del timer più il
  tempo dello scorrimento. Sull'emulatore lento; sul telefono è da misurare.
- **Dall'ultimo al primo.** Il passaggio automatico chiama `scrollTo` fino a zero e **attraversa tutte le schede
  precedenti** in 0,3-0,4 s: nelle immagini della registrazione si vedono passare LM09 e BT27 e la capsula salta
  4 → 3 → 2 → 1 (stesso esito in tutte e tre le esecuzioni). È l'effetto "riavvolgimento" segnalato nel documento 03.
- **Blocco dello schermo.** Il carosello **non si ferma** con lo schermo bloccato: in due prove, dopo 8 s di blocco
  il banner era andato avanti di quasi due schede. `Carousel` si ferma cambiando pagina, uscendo dalla vista o con il
  movimento ridotto, ma non ascolta lo stato dell'app (in primo piano / in secondo piano). Al ritorno il ritmo
  riprende regolare (5,3-5,4 s).
- **Trascinamento verticale dal banner.** La pagina scorre e il banner resta allineato; nessun blocco con il profilo
  vuoto.
- **Gesto diagonale.** Con un gesto più orizzontale che verticale vince il banner (cambia scheda, la pagina non
  scorre). È il comportamento atteso di una fila orizzontale; da provare sul telefono con gesti veri.
- **Barra di stato.** `Screen` mette il margine di sicurezza in alto a tutta la pagina: l'illustrazione comincia sotto
  la barra di stato (sull'emulatore il ritaglio della fotocamera alto 128 px, 49 dp), che resta a tinta unita. Ora,
  batteria e marchio sono leggibili in tema scuro e chiaro; in tema chiaro il marchio bianco "DIGITAL GATE" sta sopra
  l'illustrazione grazie alla sfumatura scura in alto. Per un'illustrazione a tutta altezza dietro la barra di stato
  servirà cambiare questo margine solo nella Home.
- **Soglia di visibilità.** `heroScroll` ferma la capsula oltre 320 dp di scorrimento con un banner alto 420 dp
  (`HERO_H`): se l'altezza del banner cambia (Immersiva/Galleria/Compatta della demo), la soglia va ricavata
  dall'altezza invece che fissa.

## Cosa resta da misurare sul telefono

- Gli stessi gesti con lo stesso profilo fittizio: avvio, trascinamento verticale dal banner, scorrimento laterale, un
  cambio automatico, passaggio dall'ultimo al primo, blocco e ritorno, gesto diagonale. Con il profilo pieno solo sul
  telefono.
- Solo se lì compare un rallentamento misurabile: un APK di prova (pacchetto separato) con l'indicatore staccato
  dall'avanzamento, per confrontare gli stessi gesti con e senza capsula e distinguere immagini, animazioni e ridisegni.
  Non preparato ora: cambia il codice della Home, quindi dopo la revisione.

## Registrazioni e foto

Il ramo `rn-shots` tiene solo l'ultima esecuzione (le prove successive della griglia l'hanno sostituita): le
registrazioni della Home sono state consegnate a parte nella conversazione del 13 dicembre 2026
(`fase1-1-home-ultimo-al-primo.png` e `.mp4`). Si rifanno con `prova-emulatore.yml` → `fase11` senza `griglia_sola`
(file `h_*.mp4`, foto `h00`-`h31`, `home_gfxinfo_*.txt`, `home_misure.json`, `home_esito.txt`).
