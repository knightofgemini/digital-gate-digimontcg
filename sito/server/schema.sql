-- Database degli account (Cloudflare D1, sede UE). Lo applica cloudflare.yml a ogni pubblicazione: solo aggiunte, mai cancellare.
CREATE TABLE IF NOT EXISTS utenti (id TEXT PRIMARY KEY, sub TEXT NOT NULL UNIQUE, nome TEXT NOT NULL, mail TEXT NOT NULL, creato INTEGER NOT NULL);
-- h = impronta SHA-256 del codice nel cookie (il codice vero non è salvato), conf = ultima conferma dell'identità
CREATE TABLE IF NOT EXISTS sessioni (h TEXT PRIMARY KEY, uid TEXT NOT NULL, scade INTEGER NOT NULL, conf INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS sessioni_uid ON sessioni (uid);
-- k = qty (copie), fav (preferite), decks (mazzi); v = versione, cresce a ogni salvataggio
CREATE TABLE IF NOT EXISTS dati (uid TEXT NOT NULL, k TEXT NOT NULL, j TEXT NOT NULL, v INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (uid, k)) WITHOUT ROWID;
