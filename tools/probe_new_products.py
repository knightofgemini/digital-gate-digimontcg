#!/usr/bin/env python3
"""Prova di tools/new_products.py senza pubblicare (via analysis.yml): scarica l'indice di set-assets, aggiorna
src/products.json dal sito ufficiale (solo nella copia di Actions) e stampa cosa verrebbe aggiunto o cambiato.
Esito in analysis/prodotti.md e analysis/products.json."""
import json, os, pathlib, subprocess, sys, urllib.request
root = pathlib.Path(__file__).resolve().parent.parent
an = root / "analysis"; an.mkdir(exist_ok=True)
idx = an / "index.json"
idx.write_bytes(urllib.request.urlopen("https://raw.githubusercontent.com/knightofgemini/digital-gate-digimontcg/set-assets/index.json", timeout=30).read())
old = json.load(open(root / "src" / "products.json"))
subprocess.run([sys.executable, str(root / "tools" / "fetch_products.py"), "--unisci"], check=True, stdout=subprocess.DEVNULL)
new = json.load(open(root / "src" / "products.json"))
diff = [k for k in sorted(set(old) | set(new)) if old.get(k) != new.get(k)]
print("prodotti con dettagli cambiati:", len(diff), " ".join(diff))
for k in diff: print(" ", k, "prima:", json.dumps(old.get(k), ensure_ascii=False)[:300], "\n    ora:", json.dumps(new.get(k), ensure_ascii=False)[:300])
subprocess.run([sys.executable, str(root / "tools" / "new_products.py"), str(idx), "--report", str(an / "prodotti.md")], check=True)
