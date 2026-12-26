-- Database degli account (Cloudflare D1, sede UE). Lo applica cloudflare.yml a ogni pubblicazione: solo aggiunte, mai cancellare.
-- chiave = nome in minuscolo (unico); h = impronta con sale di ciò che manda il browser (mai la password); rec = impronta del codice di recupero
CREATE TABLE IF NOT EXISTS utenti (id TEXT PRIMARY KEY, nome TEXT NOT NULL, chiave TEXT NOT NULL UNIQUE, sale TEXT NOT NULL, h TEXT NOT NULL, rec TEXT NOT NULL, creato INTEGER NOT NULL);
-- h = impronta SHA-256 del codice nel cookie (il codice vero non è salvato)
CREATE TABLE IF NOT EXISTS sessioni (h TEXT PRIMARY KEY, uid TEXT NOT NULL, scade INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessioni_uid ON sessioni (uid);
-- k = qty (copie), fav (preferite), decks (mazzi); v = versione, cresce a ogni salvataggio
CREATE TABLE IF NOT EXISTS dati (uid TEXT NOT NULL, k TEXT NOT NULL, j TEXT NOT NULL, v INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (uid, k)) WITHOUT ROWID;
-- freno a chi prova password o crea account a raffica: impronta di indirizzo e nome, quanti tentativi, fino a quando contano
CREATE TABLE IF NOT EXISTS tentativi (k TEXT PRIMARY KEY, n INTEGER NOT NULL, fine INTEGER NOT NULL) WITHOUT ROWID;
