#!/usr/bin/env python3
"""Costruisce il sito di Digital Gate (l'app nel browser) dentro il deposito www/.

Il sito è l'app di rn/ con sopra i file di sito/: su telefono si vedono le pagine dell'app così come sono, su computer
(finestra larga almeno 1000 px) quelle di sito/src/desk/. L'app Android non cambia: niente di sito/ entra nell'APK, e i
file di sito/ non fanno partire una build dell'APK (build.yml guarda solo rn/, android-res/, android-keys/).
Passi: copia di rn/ in una cartella di lavoro, file di sito/ sopra, dati, illustrazioni larghe (art.py), `expo export`,
pagine .html per gli indirizzi (GitHub Pages apre prodotti.html come /prodotti; 404.html per tutti gli altri), sw.js.
Lo lancia tools/build.py. A mano: python3 sito/build.py [--work CARTELLA] [--senza-npm]"""
import hashlib, html, json, os, pathlib, re, shutil, subprocess, sys, time, urllib.request

root = pathlib.Path(__file__).resolve().parent.parent
sito, www = root / "sito", root / "www"
BASE = "/digital-gate-digimontcg"
URL = "https://knightofgemini.github.io" + BASE
RAW = "https://raw.githubusercontent.com/knightofgemini/digital-gate-digimontcg/"
args = sys.argv[1:]
work = pathlib.Path(args[args.index("--work") + 1]) if "--work" in args else root / ".sito-build"

def run(cmd, **k):
    print("$", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True, **k)

def main():
    app = work / "rn"
    app.mkdir(parents=True, exist_ok=True)
    # sorgenti puliti a ogni giro (node_modules resta, se c'è)
    for x in app.iterdir():
        if x.name not in ("node_modules", ".expo"):
            shutil.rmtree(x) if x.is_dir() else x.unlink()
    shutil.copytree(root / "rn", app, dirs_exist_ok=True, ignore=shutil.ignore_patterns("node_modules", "data", "ocr", ".expo", "dist"))
    shutil.copytree(sito / "src", app / "src", dirs_exist_ok=True)
    shutil.copytree(sito / "public", app / "public", dirs_exist_ok=True)
    (work / "src").mkdir(exist_ok=True)
    for f in ("data.json", "products.json", "prices.json", "qa.json"):
        shutil.copy(root / "src" / f, work / "src" / f)
    try:  # prezzi del giorno, come nell'APK
        p = urllib.request.urlopen(RAW + "prezzi/prices.json", timeout=40).read(); json.loads(p)
        (work / "src" / "prices.json").write_bytes(p)
    except Exception as e:
        print("prezzi del giorno non disponibili, restano quelli del progetto:", e)

    j = json.loads((app / "app.json").read_text(encoding="utf-8")); x = j["expo"]
    x["experiments"] = {**x.get("experiments", {}), "baseUrl": BASE}
    x["web"] = {**x.get("web", {}), "output": "single", "bundler": "metro"}
    x["plugins"] = [["expo-router", {"root": "src/sito-app"}] if p == "expo-router" else p for p in x["plugins"]]
    (app / "app.json").write_text(json.dumps(j, indent=2, ensure_ascii=False), encoding="utf-8")

    run([sys.executable, str(sito / "art.py"), str(www / "site"), str(app / "src" / "desk" / "art.json")])
    env = {**os.environ, "CI": "1", "EXPO_NO_TELEMETRY": "1", "EXPO_OFFLINE": "1"}
    if not env.get("DATA_T"):
        env["DATA_T"] = subprocess.run(["git", "log", "-1", "--format=%ct"], cwd=root, capture_output=True, text=True).stdout.strip() or "0"
    if "--senza-npm" not in args:
        for k in range(3):
            try: run(["npm", "ci", "--no-audit", "--no-fund"], cwd=app, env=env); break
            except subprocess.CalledProcessError:
                if k == 2: raise
                time.sleep(20)
    run(["node", "scripts/sync-data.js"], cwd=app, env=env)
    dist = work / "dist"; shutil.rmtree(dist, ignore_errors=True)
    run(["npx", "expo", "export", "--platform", "web", "--output-dir", str(dist)], cwd=app, env=env)
    pages(dist)

def pages(dist):
    www.mkdir(exist_ok=True)
    shutil.rmtree(www / "_expo", ignore_errors=True)
    idx = (dist / "index.html").read_text(encoding="utf-8")
    for x in dist.iterdir():
        if x.name in ("index.html", "metadata.json", "favicon.ico", "sw.js"): continue
        shutil.copytree(x, www / x.name, dirs_exist_ok=True) if x.is_dir() else shutil.copy(x, www / x.name)
    def page(path, title=None, desc=None, img=None):
        s = idx
        if title: s = re.sub(r"<title>.*?</title>", lambda m: "<title>" + html.escape(title) + "</title>", s); s = re.sub(r'(property="og:title" content=")[^"]*', lambda m: m[1] + html.escape(title, True), s)
        if desc: s = re.sub(r'((?:name="description"|property="og:description") content=")[^"]*', lambda m: m[1] + html.escape(desc, True), s)
        if img: s = re.sub(r'(property="og:image" content=")[^"]*', lambda m: m[1] + img, s)
        f = www / (path + ".html"); f.parent.mkdir(parents=True, exist_ok=True); f.write_text(s, encoding="utf-8")
    page("index"); page("404")
    G = " · Digital Gate"
    for p, t in (("prodotti", "Prodotti"), ("carte", "Ricerca carte"), ("collezione", "La mia collezione"), ("mazzi", "Deckbuilding"), ("regole", "Regole"), ("scansiona", "Scansiona"), ("personalizzazione", "Personalizzazione"), ("modifica-home", "Modifica Home"), ("offline", "Immagini offline"), ("info", "Informazioni"), ("scarica", "App per Android")):
        page(p, t + G)
    # una pagina per prodotto: titolo e immagine giusti quando si condivide il collegamento
    D = json.loads((root / "src" / "data.json").read_text(encoding="utf-8"))
    for s in D["sets"]:
        page("prodotto/" + s["id"], s["code"] + " " + s["name"] + G, "Le carte di " + s["name"] + " (" + s["code"] + ") del Digimon Card Game: elenco, versioni, prezzi e avanzamento della collezione.", URL + "/banners/" + s["code"] + ".webp" if s["code"] in D["banners"] else None)
    # service worker: elenco dei file del sito (per aprirlo senza rete) e impronta che cambia a ogni pubblicazione
    files = sorted(str(p.relative_to(www)).replace(os.sep, "/") for d in ("_expo", "assets") if (www / d).exists() for p in (www / d).rglob("*") if p.is_file() and p.suffix in (".js", ".css", ".ttf", ".png", ".webp") and str(p.relative_to(www)).replace(os.sep, "/") in {str(q.relative_to(dist)).replace(os.sep, "/") for q in dist.rglob("*")})
    ver = hashlib.sha1((idx + "".join(files)).encode()).hexdigest()[:12]
    (www / "sw.js").write_text((sito / "sw.js").read_text(encoding="utf-8").replace("__VER__", ver).replace("[/*FILE*/]", json.dumps(files)), encoding="utf-8")
    print("sito pronto:", len(files), "file,", sum((www / f).stat().st_size for f in files) // 1024, "KB, versione", ver)

if __name__ == "__main__":
    main()
