#!/usr/bin/env python3
"""Prodotti nuovi annunciati sul sito ufficiale (14 dicembre 2026, richiesta dell'utente: "aggiungere ai controlli periodici
l'uscita di nuovi prodotti con artwork, date di uscita e dettagli"; scelte: pubblicazione da sola, una volta a settimana).

Parte dall'indice del ramo set-assets (index.json, aggiornato ogni lunedì da set-assets.yml) e da src/products.json
(appena riscaricato da fetch_products.py: date per regione, pre-release, prezzo, contenuto, confezione).
  - prodotto ufficiale non ancora nell'app, con uscita futura (o senza data): nuova voce in tools/upcoming.json
    (nome, tipo, date, nota); i BT/EX/ST con una data prendono anche il nome per gli spoiler (make_data2.py);
  - voci "In arrivo" già presenti: date e nota aggiornate se il sito ufficiale ne dà di diverse o più precise
    (es. "gennaio 2027" → "22 gennaio 2027");
  - banner per la Home: per buste e mazzi (cartelle pack/deck del sito) il bnr.jpg con il taglio di sempre
    (via la fascia in basso con "In stores ..."); per Premium Bandai e Limited (immagini con testi in posizioni
    diverse ogni volta) solo segnalato, da scegliere a mano.
Aggiorna anche "upcoming" e "banners" di src/data.json, senza rigenerare il catalogo.
Uso: python3 tools/new_products.py INDEX.json [--apply] [--report FILE] [--out FILE]   (OGGI=AAAA-MM-GG per le prove)"""
import argparse, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import release as REL, merge_set as M

ROOT = pathlib.Path(__file__).resolve().parent.parent
UPF = ROOT / "tools" / "upcoming.json"
BANF = ROOT / "tools" / "banners.json"
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]
KIND = {"Booster": "Booster", "Extra / Theme Booster": "Extra Booster", "Starter / Advanced Deck": "Starter Deck",
        "Limited": "Limited Card Pack", "Premium Bandai": "Premium Bandai"}
PREFIXES = ["EXTRA BOOSTER", "THEME BOOSTER", "BOOSTER", "STARTER DECK", "ADVANCED DECK SET", "LIMITED CARD PACK"]
SMALL = {"of", "the", "a", "an", "and", "in", "to", "for", "at", "on", "with"}
ROMAN = re.compile(r"^(?=[IVXLC]+$)M*(C[MD]|D?C{0,3})(X[CL]|L?X{0,3})(I[XV]|V?I{0,3})$")


def nice_name(official, kind):
    n = official.replace("’", "'").replace("【", " [").replace("】", "]")
    n = re.sub(r"\s*\[[^\]]*\]\s*$", "", n).strip()
    n = re.sub(r"\s+-([^-]+)-$", r" \1", n)          # "CARD SET -NEXUS OF DIGIMON-"
    if kind != "Premium Bandai":
        for p in PREFIXES:
            if n.upper().startswith(p + " "): n = n[len(p) + 1:]; break
    out = []
    for i, w in enumerate(n.split()):
        core = re.sub(r"[^A-Za-z]", "", w)
        if core and core.isupper() and len(core) > 1 and not ROMAN.match(core):
            w = w.lower()
            if not (i and w in SMALL): w = re.sub(r"[a-z]", lambda m: m.group(0).upper(), w, count=1)
        out.append(w)
    return " ".join(out).strip(" -")


def it_day(d, prep=""):
    """"2027-01-22" → "22 gennaio 2027"; con prep="dal": "dal 22 gennaio 2027", "dall'11 giugno 2027"."""
    y, m, g = d.split("-"); t = "%d %s %s" % (int(g), MESI[int(m) - 1], y)
    if not prep: return t
    return (prep + "l'" if int(g) in (1, 8, 11) else prep + " ") + t


def it_month(d):
    y, m = d.split("-")[:2]; return "%s %s" % (MESI[int(m) - 1], y)


def official_dates(code, prods):
    """(from, to, prec, nota) dalla prima data di uscita ufficiale; None se il sito non ne dà."""
    p = prods.get(code) or {}
    rel = sorted((r[1] for r in p.get("rel") or [] if len(r) > 1 and re.match(r"\d{4}-\d{2}(-\d{2})?$", r[1])), key=REL._full)
    if not rel: return None
    d = rel[0]
    if len(d) == 10:
        note = "In negozio %s (sito ufficiale)." % it_day(d, "dal")
        if p.get("pre") and len(p["pre"]) == 10 and p["pre"] < d: note = "Pre-release %s, in negozio %s (sito ufficiale)." % (it_day(p["pre"], "dal"), it_day(d, "dal"))
        return d, d, "day", note
    last = REL._full(d)
    return d + "-01", last, "month", "%s (sito ufficiale)." % it_month(d).capitalize()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("index"); ap.add_argument("--apply", action="store_true"); ap.add_argument("--report"); ap.add_argument("--out")
    a = ap.parse_args()
    idx = json.load(open(a.index, encoding="utf-8"))
    prods = REL.products(); oggi = REL.today()
    U = json.load(open(UPF, encoding="utf-8")); byc = {u["code"]: u for u in U}
    B = json.load(open(BANF, encoding="utf-8"))
    D = M.load(); catalog = {s["code"] for s in D["sets"]}
    nuovi, date, banner, amano = [], [], [], []
    for e in idx:
        codes = e.get("codici_app") or [e["codice"]]
        if len(codes) != 1: continue          # prodotti con più set (Special Booster): già gestiti a mano
        c = codes[0]
        off = official_dates(c, prods)
        if c in byc:
            u = byc[c]
            if off and (u.get("from"), u.get("to"), u.get("prec")) != off[:3]:
                old = u.get("note", "")
                u["from"], u["to"], u["prec"], u["note"] = off
                date.append((c, u["name"], old, u["note"]))
        elif c not in catalog:
            day = REL._full(off[1]) if off else None
            if day and day < oggi: continue     # prodotti vecchi lasciati fuori di proposito (ST11, LM01-05 singoli, PB15...)
            y = re.search(r"(?<!\d)(?:19|20)\d\d(?!\d)", e.get("uscita") or "")
            if not off and y and y.group(0) < oggi[:4]: continue
            kind = KIND.get(e.get("tipo"), e.get("tipo") or "")
            u = {"code": c, "name": nice_name(e["nome"], kind), "kind": kind}
            if off: u["from"], u["to"], u["prec"], u["note"] = off
            else: u["prec"] = "none"; u["note"] = "Annunciato sul sito ufficiale, data non ancora comunicata."
            U.append(u); byc[c] = u
            nuovi.append(u)
        else:
            continue
        if c not in B:
            f = e.get("file", {}).get("banner")
            m = re.search(r"/images/products/((?:pack|deck)/[^?#]+/bnr\.(?:jpg|png|webp))$", (f or {}).get("url", ""))
            if m and f.get("w") == 800 and f.get("h") == 600:
                B[c] = {"url": "W/" + m.group(1), "crop": [0, 0, 1, 0.8]}; banner.append(c)
            else:
                amano.append(c)
    # in arrivo dalla più vicina; senza data in fondo
    U.sort(key=lambda u: REL.release_day(u, prods) or "9999")
    REP = []
    if nuovi:
        REP.append("## Prodotti nuovi annunciati (aggiunti a \"In arrivo\")")
        for u in nuovi:
            REP.append("- **%s %s** (%s): %s" % (u["code"], u["name"], u["kind"], u["note"]))
    if date:
        REP.append("## Date aggiornate dal sito ufficiale")
        REP += ["- **%s %s**: %s (prima: %s)" % (c, n, new, old or "-") for c, n, old, new in date]
    if banner:
        REP.append("## Banner aggiunti (immagine ufficiale, fascia con la data tolta)")
        REP += ["- %s" % c for c in banner]
    if amano:
        REP.append("## Banner da scegliere a mano")
        REP += ["- %s: sul sito non c'è un banner del formato solito (immagini nel ramo set-assets; tagli con l'editor dell'app)" % c for c in amano]
    txt = "\n".join(REP) or "Nessun prodotto nuovo né data cambiata (%s)." % oggi
    print(txt)
    cambiato = bool(nuovi or date or banner)
    if a.apply and cambiato:
        UPF.write_text("[\n" + ",\n".join(" " + json.dumps(u, ensure_ascii=False) for u in U) + "\n]\n", encoding="utf-8")
        BANF.write_text(json.dumps(B, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        D["upcoming"] = [u for u in U if not (REL.is_out(u, prods, oggi) and u["code"] in catalog)]
        D["banners"] = sorted(k for k in B if not k.startswith("_"))
        M.save(D)
    if a.report and REP:
        with open(a.report, "a") as f: f.write("\n" + txt + "\n")
    if a.out:
        with open(a.out, "a") as f:
            f.write("cambiato=%d\nnuovi=%s\n" % (1 if cambiato else 0, ",".join(u["code"] for u in nuovi)))


main()
