"""Scarica l'elenco delle carte di Digimon Alysion dall'API di digimoncard.io (uso autorizzato dal sito, 1 gennaio 2027).

  python3 tools/fetch_alysion.py CARTELLA

Salva CARTELLA/grezzo.json (risposta così com'è) e CARTELLA/riepilogo.txt: carte per serie e carte che mancano in
src/data.json. Non modifica il catalogo. Si ferma senza scrivere se una pagina non arriva: mai un elenco a metà.
"""
import collections, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

API = os.environ.get("ALYSION_API", "https://digimoncard.io/api/cards/database")
PAUSA = float(os.environ.get("ALYSION_PAUSA", "1"))  # limite noto del sito: 15 richieste ogni 10 secondi
UA = "DigitalGate/1.0 (+https://digitalgate.app)"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def codice(s):
    """BD1-006, BD1-06 e BD01-06 sono la stessa carta: nel catalogo è BD01-06. Gli altri codici non cambiano."""
    s = str(s or "").strip().upper()
    m = re.fullmatch(r"(BD|SD)0*(\d+)-0*(\d+)", s)
    return f"{m[1]}{int(m[2]):02d}-{int(m[3]):02d}" if m else s


def pagina(n):
    url = API + "?" + urllib.parse.urlencode({"alysion": 1, "page": n})
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    for prova in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            # 401/403 = accesso negato: non si insiste
            if e.code not in (429, 500, 502, 503, 504) or prova == 2:
                raise
        except (urllib.error.URLError, TimeoutError):
            if prova == 2:
                raise
        time.sleep(PAUSA * 10 * (prova + 1))


def scarica():
    carte, n = [], 1
    while True:
        d = pagina(n)
        righe = d.get("data") or []
        carte += righe
        if not righe or n >= int(d.get("last_page") or n):
            return carte
        if n >= 200:
            raise SystemExit("Troppe pagine: risposta inattesa.")
        n += 1
        time.sleep(PAUSA)


def main(out):
    carte = scarica()
    per = {}
    for c in carte:
        per.setdefault(codice(c.get("card_number")), c)
    per.pop("", None)
    if not per:
        raise SystemExit("Nessuna carta: risposta inattesa.")
    mie = {c[0] for c in json.load(open(os.path.join(ROOT, "src/data.json"), encoding="utf-8"))["cards"]}
    mancano = sorted(set(per) - mie)
    serie = collections.Counter(k.split("-")[0] for k in per)
    os.makedirs(out, exist_ok=True)
    json.dump(carte, open(os.path.join(out, "grezzo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    testo = "\n".join([f"righe {len(carte)}, carte {len(per)}, già nel catalogo {len(per) - len(mancano)}, mancanti {len(mancano)}",
                       "serie: " + ", ".join(f"{k} {v}" for k, v in sorted(serie.items())),
                       "campi: " + ", ".join(sorted({k for c in carte for k in c})),
                       *(f"{k} {per[k].get('name', '')}" for k in mancano)])
    open(os.path.join(out, "riepilogo.txt"), "w", encoding="utf-8").write(testo + "\n")
    print(testo)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "analysis")
