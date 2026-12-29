-- Database degli account (Cloudflare D1, sede UE). Lo applica cloudflare.yml a ogni pubblicazione: solo aggiunte, mai cancellare.
-- chiave = nome in minuscolo (unico); h = impronta con sale di ciò che manda il browser (mai la password); rec = impronta del codice di recupero
CREATE TABLE IF NOT EXISTS utenti (id TEXT PRIMARY KEY, nome TEXT NOT NULL, chiave TEXT NOT NULL UNIQUE, sale TEXT NOT NULL, h TEXT NOT NULL, rec TEXT NOT NULL, creato INTEGER NOT NULL);
-- h = impronta SHA-256 del codice nel cookie (il codice vero non è salvato)
CREATE TABLE IF NOT EXISTS sessioni (h TEXT PRIMARY KEY, uid TEXT NOT NULL, scade INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessioni_uid ON sessioni (uid);
-- k = qty (copie), fav (preferite), decks (mazzi), ognuno con la data di ogni voce (rn/src/cloudMerge.ts); v = versione, cresce a ogni salvataggio
CREATE TABLE IF NOT EXISTS dati (uid TEXT NOT NULL, k TEXT NOT NULL, j TEXT NOT NULL, v INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (uid, k)) WITHOUT ROWID;
-- freno a chi prova password o crea account a raffica: impronta di indirizzo e nome, quanti tentativi, fino a quando contano
CREATE TABLE IF NOT EXISTS tentativi (k TEXT PRIMARY KEY, n INTEGER NOT NULL, fine INTEGER NOT NULL) WITHOUT ROWID;
-- account Google collegato a un utente (uno solo): sub = codice di Google, mail = per mostrare quale. Chi entra solo con Google ha in utenti
-- chiave "g:…" e sale, h e rec vuoti (nessuna password)
CREATE TABLE IF NOT EXISTS google (sub TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE, mail TEXT NOT NULL) WITHOUT ROWID;
-- conferme di pochi minuti legate a una sessione (collegare Google, eliminare un account senza password)
CREATE TABLE IF NOT EXISTS conferme (k TEXT PRIMARY KEY, fine INTEGER NOT NULL) WITHOUT ROWID;
-- accesso dell'app: codici da usare una volta entro 2 minuti (k = impronta del codice, sfida = impronta del segreto che sta nel telefono)
CREATE TABLE IF NOT EXISTS consegne (k TEXT PRIMARY KEY, uid TEXT NOT NULL, sfida TEXT NOT NULL, fine INTEGER NOT NULL) WITHOUT ROWID;
-- mazzi pubblicati dagli utenti (29 dicembre 2026), uno per mazzo dell'account (did). l = lista compatta "BT1-010x4.BT5-086_P1x2" (rn/src/deckLink.ts),
-- cop = versione in copertina; via = 1 nascosto dalle segnalazioni; t = data mostrata, g = data della versione pubblicata (quella del mazzo nell'account)
CREATE TABLE IF NOT EXISTS pubblici (id TEXT PRIMARY KEY, uid TEXT NOT NULL, did TEXT NOT NULL, nome TEXT NOT NULL, l TEXT NOT NULL, cop TEXT NOT NULL, t INTEGER NOT NULL, g INTEGER NOT NULL, via INTEGER NOT NULL DEFAULT 0, UNIQUE (uid, did));
CREATE INDEX IF NOT EXISTS pubblici_t ON pubblici (via, t DESC);
-- nome pubblico: di base il nome utente; chi entra solo con Google lo sceglie (niente riga finché non lo fa). Modificabile, mai preso da Google. auto = mazzi completi pubblicati da soli:
-- vuoto = avviso non ancora visto (non si pubblica niente), 1 sì, 0 no
CREATE TABLE IF NOT EXISTS autori (uid TEXT PRIMARY KEY, nome TEXT NOT NULL, chiave TEXT NOT NULL UNIQUE, auto INTEGER) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS segnalazioni (id TEXT NOT NULL, uid TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (id, uid)) WITHOUT ROWID;
-- utenti bloccati (uid non vede più i mazzi di "di"), utenti segnalati (da 3 account diversi: i loro mazzi non si vedono più), condizioni d'uso accettate (v = versione)
CREATE TABLE IF NOT EXISTS bloccati (uid TEXT NOT NULL, di TEXT NOT NULL, PRIMARY KEY (uid, di)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS segnalati (di TEXT NOT NULL, uid TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (di, uid)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS accettate (uid TEXT PRIMARY KEY, v INTEGER NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID;
