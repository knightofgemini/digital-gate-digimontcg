#!/usr/bin/env python3
"""Prepara GitHub Pages (www/): il sito di Digital Gate e il deposito da cui l'app prende ciò che non sta nell'APK.

- il sito (sito/build.py): l'app di rn/ nel browser, con le pagine per computer di sito/. Se la sua costruzione non
  riesce, la pubblicazione va avanti lo stesso con la pagina per scaricare l'APK (src/sito/, con il sw.js che chiude i
  service worker): le carte nuove devono arrivare comunque ai telefoni;
- www/dati/: carte e prodotti pubblicati, che l'app scarica da sola (rn/src/dataupd.ts) senza bisogno di un APK nuovo;
  ver.json = impronta dei dati (h) e momento dell'ultimo commit (t), lo stesso usato per i dati dentro l'APK;
- www/ocr/: copia del motore di lettura della scansione (rn/ocr/, da rn/scripts/ocr-files.js), ripiego di quello nell'APK.
Immagini (img/), confezioni e loghi (prod/), banner (banners/) li aggiungono gli altri script di tools/ (vedi build.yml)."""
import hashlib, json, pathlib, shutil, subprocess, sys

root = pathlib.Path(__file__).resolve().parent.parent
src, www = root / "src", root / "www"
www.mkdir(exist_ok=True)

page = (src / "sito" / "index.html").read_text(encoding="utf-8")
mark = (src / "icons" / "digital-gate-mark.svg").read_text(encoding="utf-8").strip()
assert "<!--MARK-->" in page
(www / "index.html").write_text(page.replace("<!--MARK-->", mark), encoding="utf-8")
for f in ("favicon.ico", "favicon-32.png", "apple-touch-icon.png", "sw.js"):
    shutil.copy(src / "sito" / f, www / f)
# la vecchia app installata come app web cercava questo file: non c'è più
(www / "manifest.webmanifest").unlink(missing_ok=True)

dd = www / "dati"; dd.mkdir(exist_ok=True)
raw_d, raw_p = (src / "data.json").read_bytes(), (src / "products.json").read_bytes()
(dd / "data.json").write_bytes(raw_d); (dd / "products.json").write_bytes(raw_p)
try: t = int(subprocess.run(["git", "log", "-1", "--format=%ct"], cwd=root, capture_output=True, text=True).stdout.strip() or 0)
except Exception: t = 0
(dd / "ver.json").write_text(json.dumps({"h": hashlib.sha1(raw_d + raw_p).hexdigest()[:16], "t": t}), encoding="utf-8")
# domande e risposte ufficiali (src/qa.json, aggiornato ogni notte da qa.yml): l'app le scarica se qa-ver.json ha una
# data più recente delle sue (rn/src/qa.tsx)
if (src / "qa.json").exists():
    raw_q = (src / "qa.json").read_bytes()
    (dd / "qa.json").write_bytes(raw_q)
    (dd / "qa-ver.json").write_text(json.dumps({"t": json.loads(raw_q).get("t", ""), "h": hashlib.sha1(raw_q).hexdigest()[:16]}), encoding="utf-8")

ocr = root / "rn" / "ocr"
if (ocr / "v.json").exists():
    shutil.rmtree(www / "ocr", ignore_errors=True)
    shutil.copytree(ocr, www / "ocr")
else:
    print("rn/ocr mancante (node rn/scripts/ocr-files.js): niente copia del motore di lettura sul sito")
# il sito vero e proprio, sopra la pagina di ripiego. "--senza-sito": solo il deposito
if "--senza-sito" not in sys.argv:
    if subprocess.run([sys.executable, str(root / "sito" / "build.py")]).returncode:
        print("::warning title=Sito::costruzione del sito non riuscita: pubblicata la pagina per scaricare l'APK")
print("deposito pronto:", ", ".join(sorted(p.name for p in www.iterdir())))
