"""Uscita dei prodotti "In arrivo" (2 dicembre 2026, richiesta dell'utente: "quando un prodotto esce ufficialmente, fallo uscire").
Giorno di uscita di una voce di `upcoming`:
  1. la prima data di uscita ufficiale in src/products.json (`rel`, dal sito Bandai; "2027-02" = solo il mese → ultimo giorno);
  2. altrimenti `from` se il giorno è esatto (`prec` "day"), `to` se si sa solo il mese ("month");
  3. senza data ("none") non esce mai da sola.
Il giorno di oggi è quello italiano (o OGGI=AAAA-MM-GG per le prove). Usato da make_data2.py e da release_check.py."""
import calendar, datetime, json, os, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent

def today():
    t = os.environ.get("OGGI")
    if t: return t
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("Europe/Rome")).date().isoformat()
    except Exception:
        return datetime.date.today().isoformat()

def _full(d):
    """"2027-02" → "2027-02-28"; date complete invariate; altro → None."""
    p = (d or "").split("-")
    try:
        if len(p) == 3: return datetime.date(int(p[0]), int(p[1]), int(p[2])).isoformat()
        if len(p) == 2: y, m = int(p[0]), int(p[1]); return datetime.date(y, m, calendar.monthrange(y, m)[1]).isoformat()
    except ValueError:
        return None
    return None

def products():
    try: return json.load(open(ROOT / "src" / "products.json", encoding="utf-8"))
    except Exception: return {}

def release_day(u, prods=None):
    prods = products() if prods is None else prods
    rel = [x for x in [_full(r[1]) for r in (prods.get(u["code"]) or {}).get("rel") or [] if len(r) > 1] if x]
    if rel: return min(rel)
    if u.get("prec") == "day": return _full(u.get("from"))
    if u.get("prec") == "month": return _full(u.get("to") or u.get("from"))
    return None

def is_out(u, prods=None, oggi=None):
    d = release_day(u, prods)
    return bool(d) and d <= (oggi or today())
