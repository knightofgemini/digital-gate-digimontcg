#!/usr/bin/env python3
"""Prodotti usciti (2 dicembre 2026, richiesta dell'utente: "quando un prodotto esce ufficialmente, fallo uscire").
Per ogni voce "In arrivo" di src/data.json il cui giorno di uscita (tools/release.py) è arrivato:
  - se il prodotto non è ancora nel catalogo, lo prende da una rigenerazione di make_data2.py (che dal giorno di uscita
    include le sue carte, anche senza nome in NAMES) con merge_set.py, senza toccare il resto;
  - se c'è, la data del prodotto non può essere dopo il giorno di uscita (es. EX14 "fine gennaio" uscito prima);
  - la voce sparisce da "In arrivo". Senza carte nella raccolta TakaOtaku resta "In arrivo" e si riprova al prossimo giro.
Uso: python3 tools/release_check.py [--apply] [--report FILE] [--out FILE]   (TAKA = raccolta TakaOtaku; OGGI per le prove)
Lanciato da .github/workflows/spoiler.yml dopo spoiler_check.py."""
import argparse, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import release as REL, merge_set as M

ap = argparse.ArgumentParser()
ap.add_argument("--apply", action="store_true"); ap.add_argument("--report"); ap.add_argument("--out")
a = ap.parse_args()
D = M.load(); P = REL.products(); OGGI = REL.today()
out = [(u, REL.release_day(u, P)) for u in D.get("upcoming", []) if REL.is_out(u, P, OGGI)]
have = {s["code"] for s in D["sets"]}
REP, uscito, attesa = [], [], []
need = [u["code"] for u, _ in out if u["code"] not in have]
if need:
    NEW = M.regenerate(); got = [c for c in need if c in {s["code"] for s in NEW["sets"]}]
    if got: D = M.merge(D, NEW, got); have |= set(got)
for u, day in out:
    c = u["code"]
    if c not in have: attesa.append(c); continue
    for s in D["sets"]:
        if s["code"] == c and s["date"][0] != "0" and s["date"] > day: s["date"] = day
    uscito.append((c, u.get("name", ""), day))
D["upcoming"] = [u for u in D["upcoming"] if u["code"] not in {c for c, _, _ in uscito}]
if uscito:
    REP.append("## Prodotti usciti")
    for c, n, day in uscito:
        k = sum(1 for r in D["cards"] if r[16] == c.lower()); s = next(x for x in D["sets"] if x["code"] == c)
        REP.append("- **%s %s** (uscita %s): tolto da \"In arrivo\", ora tra i prodotti usciti (%d carte nuove, %d versioni)" % (c, n, "/".join(reversed(day.split("-"))), k, len(s["v"])))
if attesa:
    REP.append("## Usciti ma ancora senza carte nella raccolta TakaOtaku")
    REP += ["- %s: resta \"In arrivo\" finché non arrivano le carte" % c for c in attesa]
txt = "\n".join(REP) or "Nessun prodotto uscito oggi (%s)." % OGGI
print(txt)
if a.apply and uscito: M.save(D)
if a.report and REP:
    with open(a.report, "a") as f: f.write("\n" + txt + "\n")
if a.out:
    with open(a.out, "a") as f: f.write("uscito=%d\nusciti=%s\n" % (1 if uscito else 0, ",".join(c for c, _, _ in uscito)))
