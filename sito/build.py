#!/usr/bin/env python3
"""Costruisce il sito di Digital Gate (l'app nel browser) dentro il deposito www/.

Il sito è l'app di rn/ con sopra i file di sito/: su telefono si vedono le pagine dell'app così come sono, su computer
(finestra larga almeno 1000 px) quelle di sito/src/desk/. L'app Android non cambia: niente di sito/ entra nell'APK, e i
file di sito/ non fanno partire una build dell'APK (build.yml guarda solo rn/, android-res/, android-keys/).
Passi: copia di rn/ in una cartella di lavoro, file di sito/ sopra, dati, illustrazioni larghe (art.py), `expo export`,
pagine .html per gli indirizzi (GitHub Pages apre prodotti.html come /prodotti; 404.html per tutti gli altri), sw.js.
Lo lancia tools/build.py. A mano: python3 sito/build.py [--work CARTELLA] [--senza-npm]

SITO_URL (variabile d'ambiente) = indirizzo a cui si pubblica, se non è quello di GitHub Pages (es. Cloudflare Pages,
cloudflare.yml). In quel caso gli indirizzi si riscrivono nella copia di lavoro (`addresses`): immagini, dati e pagine si
prendono dallo stesso sito, qualunque nome abbia (anche le anteprime), e si aggiungono `_headers` e `_redirects`. I sorgenti non cambiano.
SITO_PROVA=1: chiede ai motori di ricerca di non mostrare il sito."""
import hashlib, html, json, os, pathlib, re, shutil, subprocess, sys, time, urllib.parse, urllib.request
from testo import Testo, put

root = pathlib.Path(__file__).resolve().parent.parent
sito, www = root / "sito", root / "www"
GH_BASE = "/digital-gate-digimontcg"
GH = "https://knightofgemini.github.io" + GH_BASE
URL = (os.environ.get("SITO_URL") or GH).rstrip("/")
BASE = urllib.parse.urlparse(URL).path
RAW = "https://raw.githubusercontent.com/knightofgemini/digital-gate-digimontcg/"
args = sys.argv[1:]
# account: "attivo" (solo su Cloudflare: GitHub Pages non ha un server, lì il sito salva nel browser) e "contatto", l'email mostrata in
# Privacy. SITO_ACCOUNT = altro file (prove)
ACCOUNT = json.loads(pathlib.Path(os.environ.get("SITO_ACCOUNT") or sito / "account.json").read_text(encoding="utf-8"))
# il pulsante di Google compare solo se le sue chiavi ci sono (cloudflare.yml: SITO_GOOGLE)
if os.environ.get("SITO_GOOGLE"): ACCOUNT = {**ACCOUNT, "google": True}
if URL == GH: ACCOUNT = {**ACCOUNT, "attivo": False}
work = pathlib.Path(args[args.index("--work") + 1]) if "--work" in args else root / ".sito-build"

def run(cmd, **k):
    print("$", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True, **k)

def account(app):
    """Con gli account attivi collezione, preferite e mazzi passano da cloud.ts invece che dalla memoria del browser."""
    s, on = app / "src", bool(ACCOUNT.get("attivo"))
    (s / "account.json").write_text(json.dumps(ACCOUNT), encoding="utf-8")
    if not on: return
    def ed(f, a, b):
        x = (s / f).read_text(encoding="utf-8")
        if x.count(a) != 1: sys.exit("account: punto non trovato in rn/src/" + f + ": " + a[:60])
        (s / f).write_text(x.replace(a, b), encoding="utf-8")
    ed("store.ts", '"@react-native-async-storage/async-storage"', '"./cloud"')
    x = (s / "app" / "info.tsx").read_text(encoding="utf-8")
    y = re.sub(r'(\[tx\("Conservazione dei dati"\), )tx\("(?:[^"\\\\]|\\\\.)*"\)', lambda m: m[1] + "tx(" + json.dumps("Online, nell'account: gli stessi dell'app Android. Senza accesso si perdono chiudendo il sito.", ensure_ascii=False) + ")", x)
    if x == y: sys.exit("account: testo di Informazioni non trovato")
    (s / "app" / "info.tsx").write_text(y, encoding="utf-8")

def addresses(app):
    """Indirizzi del sito nella copia di lavoro, quando non si pubblica su GitHub Pages."""
    here = 'location.origin + "' + BASE + "/"
    rx = r"/^https:\/\/knightofgemini\.github\.io\/digital-gate-digimontcg\//"
    n = 0
    for f in sorted([*(app / "src").rglob("*"), *(app / "public").rglob("*")]):
        if f.suffix not in (".ts", ".tsx", ".css", ".html", ".webmanifest") or not f.is_file() or f.parent.name == "editor": continue
        a = s = f.read_text(encoding="utf-8")
        if f.suffix in (".ts", ".tsx"):
            s = s.replace(rx, 'new RegExp("^" + (location.origin + "' + BASE + '/").replace(/[.]/g, "\\\\."))')
            s = s.replace('"' + GH + "/", here)
        elif f.suffix == ".css": s = s.replace(GH + "/", BASE + "/")
        else: s = s.replace(GH + "/", URL + "/")   # anteprime dei collegamenti condivisi: serve l'indirizzo intero
        s = s.replace('"' + GH_BASE + "/", '"' + BASE + "/")
        if "knightofgemini.github.io" in s or '"' + GH_BASE + "/" in s or "github\\.io" in s: sys.exit("indirizzo di GitHub Pages rimasto in " + str(f))
        if s != a: f.write_text(s, encoding="utf-8"); n += 1
    print("indirizzi riscritti per", URL, "in", n, "file")

# Indirizzi in inglese su digitalgate.app (27 dicembre 2026, richiesta dell'utente). Nel codice le pagine tengono i nomi dell'app: si cambiano
# solo nella copia di lavoro. Chi apre un indirizzo italiano di prima passa a quello nuovo (REDIRECTS). GitHub Pages resta com'era.
ROUTES = {"prodotti": "products", "prodotto": "product", "carte": "cards", "carta": "card", "collezione": "collection", "mazzi": "decks", "mazzo": "deck", "lista": "shopping-list", "condiviso": "shared",
    "regole": "rules", "scansiona": "scan", "personalizzazione": "customization", "modifica-home": "edit-home", "info": "about", "lingua": "language", "scarica": "download", "condizioni": "terms"}
def routes(app):
    src, O = app / "src", "|".join(sorted(ROUTES, key=len, reverse=True))
    # confronti con una parte sola dell'indirizzo: uno per uno, e la pubblicazione si ferma se nel codice cambiano
    ed = {"chrome.tsx": [("/^\\/(carta|scansiona)/", "/^\\/(card\\/|scan)/"), ('startsWith("/prodott")', 'startsWith("/product")'), ('startsWith("/mazz")', 'startsWith("/deck")'), ('startsWith("/condiviso")', 'startsWith("/shared")')],
        "app/(tabs)/collezione.tsx": [("/^\\/prodott/", "/^\\/product/")], "app/(tabs)/carte.tsx": [("/^\\/prodott/", "/^\\/product/")],
        "desk/shell.tsx": [("/^\\/prodott/", "/^\\/product/"), ("/^\\/cart/", "/^\\/card/"), ("/^\\/(mazz|lista|condiviso)/", "/^\\/(deck|shopping-list|shared)/")],
        "desk/carta.tsx": [("/\\/carta\\/[^/]*$/", "/\\/card\\/[^/]*$/")],
        "sito-app/_layout.tsx": [('a === "%s"' % x, 'a === "%s"' % ROUTES[x]) for x in ("prodotto", "carta", "mazzo", "lista", "condiviso")]}
    for f, l in ed.items():
        p = src / f; x = p.read_text(encoding="utf-8")
        for a, b in l:
            if a not in x: sys.exit("indirizzi in inglese: " + a + " non trovato in " + f)
            x = x.replace(a, b)
        p.write_text(x, encoding="utf-8")
    for p in [*src.rglob("*.ts"), *src.rglob("*.tsx")]:
        if p.parent.name == "editor": continue
        a = p.read_text(encoding="utf-8")
        s = re.sub(r'(["`])/(' + O + r')(?=["`/?])', lambda m: m[1] + "/" + ROUTES[m[2]], a)
        if p.name == "_layout.tsx": s = re.sub(r'(Screen name=")(' + O + r')(?=["/])', lambda m: m[1] + ROUTES[m[2]], s)
        m = re.search(r'(["`^]\\?/\(?)(prodott|carta|carte|collezione|mazz|lista|' + O + r')\b.*', s) if p.name != "+native-intent.tsx" else None
        if m: sys.exit("indirizzo italiano rimasto in " + str(p) + ": " + m[0][:80])
        if s != a: p.write_text(s, encoding="utf-8")
    pag = src / "sito-app"
    for p in sorted(pag.rglob("*"), key=lambda p: -len(p.parts)):
        n = ROUTES.get(p.name if p.is_dir() else p.stem)
        if n: p.rename(p.with_name(n + ("" if p.is_dir() else p.suffix)))

# Cloudflare Pages: quanto il browser tiene i file prima di richiederli. Le immagini cambiate hanno un indirizzo nuovo
# (?v= da img/v.json), i file del sito l'impronta nel nome; pagine, dati e sw.js si ricontrollano sempre (come di base).
HEADERS = """/img/t/*
  Cache-Control: public, max-age=2592000
/img/f/*
  Cache-Control: public, max-age=2592000
/img/pre/*
  Cache-Control: public, max-age=2592000
/prod/*
  Cache-Control: public, max-age=86400
/banners/*
  Cache-Control: public, max-age=86400
/site/*
  Cache-Control: public, max-age=86400
/ocr/*
  Cache-Control: public, max-age=86400
/_expo/*
  Cache-Control: public, max-age=31536000, immutable
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/deck/*
  X-Robots-Tag: noindex
/shopping-list/*
  X-Robots-Tag: noindex
/shared/*
  X-Robots-Tag: noindex
/account
  X-Robots-Tag: noindex
/open
  X-Robots-Tag: noindex
https://:progetto.pages.dev/*
  X-Robots-Tag: noindex
https://:anteprima.:progetto.pages.dev/*
  X-Robots-Tag: noindex
"""

# carte, mazzi e liste non hanno un file loro: si apre open.html, la pagina del sito senza il testo e l'indirizzo della Home (con GitHub Pages passano da 404.html)
REDIRECTS = "".join("/%s /%s 301\n" % x if x[0] not in ("prodotto", "carta", "mazzo", "lista", "condiviso") else "/%s/* /%s/:splat 301\n" % x for x in ROUTES.items()) + "/card/* /open 200\n/deck/* /open 200\n/shopping-list/* /open 200\n/shared/* /open 200\n"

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
    for f in ("data.json", "products.json", "prices.json", "qa.json", "alysion.json"):
        shutil.copy(root / "src" / f, work / "src" / f)
    try:  # prezzi del giorno, come nell'APK
        p = urllib.request.urlopen(RAW + "prezzi/prices.json", timeout=40).read(); json.loads(p)
        (work / "src" / "prices.json").write_bytes(p)
    except Exception as e:
        print("prezzi del giorno non disponibili, restano quelli del progetto:", e)

    account(app)
    if URL != GH: addresses(app); routes(app)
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
    if URL != GH:
        # il caricamento su Cloudflare salta le cartelle "node_modules": i caratteri e le icone di Expo stanno lì
        nm = dist / "assets" / "node_modules"
        if nm.exists():
            nm.rename(dist / "assets" / "nm")
            for f in dist.rglob("*"):
                if f.is_file() and f.suffix in (".js", ".css", ".html"):
                    a = f.read_text(encoding="utf-8")
                    if "assets/node_modules/" in a: f.write_text(a.replace("assets/node_modules/", "assets/nm/"), encoding="utf-8")
        www.mkdir(exist_ok=True)
        (www / "_headers").write_text(HEADERS + ("/*\n  X-Robots-Tag: noindex\n" if os.environ.get("SITO_PROVA") else ""), encoding="utf-8")
        (www / "_redirects").write_text(REDIRECTS, encoding="utf-8")
        # server degli account: solo /api/* passa dal programma, tutto il resto sono file (richieste gratuite e senza limite)
        for f in ("_worker.js", "_routes.json"): (www / f).unlink(missing_ok=True)
        if ACCOUNT.get("attivo"):
            shutil.copy(sito / "server" / "_worker.js", www / "_worker.js")
            (www / "_routes.json").write_text('{"version": 1, "include": ["/api/*"], "exclude": []}\n', encoding="utf-8")
    pages(dist)

def search(D):
    """Per i motori di ricerca: robots.txt e mappa del sito (pagine pubbliche e una riga per prodotto)."""
    P = ["", "products", "cards", "rules", "download", "about"] + ["product/" + urllib.parse.quote(s["id"]) for s in D["sets"]] + ["product/" + x[0] for x in D["aly"]]
    (www / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join("<url><loc>" + html.escape(URL + "/" + p) + "</loc></url>\n" for p in P) + "</urlset>\n", encoding="utf-8")
    (www / "robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: " + URL + "/sitemap.xml\n", encoding="utf-8")

def pages(dist):
    www.mkdir(exist_ok=True)
    shutil.rmtree(www / "_expo", ignore_errors=True)
    idx = (dist / "index.html").read_text(encoding="utf-8")
    for x in dist.iterdir():
        if x.name in ("index.html", "metadata.json", "favicon.ico", "sw.js"): continue
        shutil.copytree(x, www / x.name, dirs_exist_ok=True) if x.is_dir() else shutil.copy(x, www / x.name)
    def page(path, title=None, desc=None, img=None, body=None):
        s = idx
        if title: s = re.sub(r"<title>.*?</title>", lambda m: "<title>" + html.escape(title) + "</title>", s); s = re.sub(r'(property="og:title" content=")[^"]*', lambda m: m[1] + html.escape(title, True), s)
        if desc: s = re.sub(r'((?:name="description"|property="og:description") content=")[^"]*', lambda m: m[1] + html.escape(desc, True), s)
        if img: s = re.sub(r'(property="og:image" content=")[^"]*', lambda m: m[1] + img, s)
        if body and URL != GH: s = put(s, body, URL + "/" + ("" if path == "index" else urllib.parse.quote(path)), path == "index")
        f = www / (path + ".html"); f.parent.mkdir(parents=True, exist_ok=True); f.write_text(s, encoding="utf-8")
    D = json.loads((root / "src" / "data.json").read_text(encoding="utf-8"))
    T = Testo(D, json.loads((root / "src" / "products.json").read_text(encoding="utf-8")))
    page("index", body=T.index("Digital Gate", html.unescape(re.search(r'name="description" content="([^"]*)', idx)[1]))); page("404")
    if URL != GH: page("open")
    G, R = " · Digital Gate", (lambda p: ROUTES.get(p, p)) if URL != GH else (lambda p: p)
    W = "Digimon Card Game"
    for p, t, d in (("prodotti", "Digimon TCG Sets and Products", "Every " + W + " booster, starter deck and special product: release dates, prices, card lists and upcoming sets."),
        ("carte", "Digimon TCG Card Search", "Search every " + W + " card by name, code, effect, color, level, type and rarity, with prices and alternative arts."),
        ("regole", "Digimon TCG Rules and Official Q&A", "Official " + W + " rulings and answers from Bandai, by keyword and topic, with search."),
        ("scarica", "Digimon TCG App for Android", "Download the free Digital Gate app for Android: card scanner, collection, decks, prices and offline images for the " + W + "."),
        ("info", "About", "Data sources, ban list, credits and backup of Digital Gate, an unofficial " + W + " catalog."),
        ("collezione", "Collection", None), ("mazzi", "Deckbuilding", None), ("scansiona", "Card Scanner", None), ("personalizzazione", "Customization", None), ("modifica-home", "Edit Home", None),
        ("offline", "Offline Images", None), ("lingua", "Language", None)) + ((("account", "Account", None), ("privacy", "Privacy", None), ("condizioni", "Terms of Use", None)) if ACCOUNT.get("attivo") else ()):
        page(R(p), t + G, d, body=(T.index if p in ("prodotti", "carte") else T.simple)(t, d) if d else None)
    # una pagina per prodotto: titolo e immagine giusti quando si condivide il collegamento
    def prod(s):
        try: return T.product(s)
        except Exception as x: print("::warning title=Testo per i motori di ricerca::" + s["code"] + ":", repr(x))   # la pagina esce lo stesso, senza testo
    for s in D["sets"]:
        page(R("prodotto") + "/" + s["id"], s["code"] + " " + s["name"] + " Card List" + G, s["name"] + " (" + s["code"] + ") card list for the Digimon Card Game: all cards, versions, prices and collection progress.", URL + "/banners/" + s["code"] + ".webp" if s["code"] in D["banners"] else None, prod(s))
    # prodotti digitali di Alysion
    A = json.loads((root / "src" / "alysion.json").read_text(encoding="utf-8"))
    D["aly"] = [["aly-" + x[0].lower(), x[0], x[1]] for x in A["packs"] + A["decks"]]
    for i, c, n in D["aly"]:
        page(R("prodotto") + "/" + i, "Digimon Alysion " + c + " " + n + " Card List" + G, n + " (" + c + ") card list for Digimon Alysion, the digital " + W + " app.")
    if URL != GH: search(D)
    # service worker: elenco dei file del sito (per aprirlo senza rete) e impronta che cambia a ogni pubblicazione
    files = sorted(str(p.relative_to(www)).replace(os.sep, "/") for d in ("_expo", "assets") if (www / d).exists() for p in (www / d).rglob("*") if p.is_file() and p.suffix in (".js", ".css", ".ttf", ".png", ".webp") and str(p.relative_to(www)).replace(os.sep, "/") in {str(q.relative_to(dist)).replace(os.sep, "/") for q in dist.rglob("*")})
    ver = hashlib.sha1((idx + "".join(files)).encode()).hexdigest()[:12]
    (www / "sw.js").write_text((sito / "sw.js").read_text(encoding="utf-8").replace("__VER__", ver).replace("[/*FILE*/]", json.dumps(files)), encoding="utf-8")
    print("sito pronto:", len(files), "file,", sum((www / f).stat().st_size for f in files) // 1024, "KB, versione", ver)

if __name__ == "__main__":
    main()
