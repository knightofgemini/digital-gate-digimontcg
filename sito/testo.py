"""Testo e collegamenti delle pagine già nel file HTML, per i motori di ricerca e per chi non ha JavaScript (sito/build.py, solo digitalgate.app).
Sta dentro #root, sotto la schermata di caricamento: appena il sito parte React lo sostituisce, e nessuno lo vede. Deve dire le stesse cose
della pagina vera, in inglese (indirizzi e titoli sono in inglese). Niente numeri di carte: la pagina conta le versioni, qui ci sono i codici."""
import datetime, html, json, urllib.parse

CSS = """<style id="testo">
      #root { position: relative; overflow: hidden; }
      #root > .via { width: 44px; height: 4px; border-radius: 2px; margin: auto; background: #ff7a3d; animation: dgw 1s ease-in-out infinite alternate; }
      #root > .testo { position: absolute; top: 100%; left: 0; right: 0; }
    </style>
    <noscript><style>
      html, body, #root { height: auto !important; overflow: visible !important; }
      #root { display: block !important; }
      #root > .via { display: none; }
      #root > .testo { position: static; max-width: 900px; margin: 0 auto; padding: 24px 16px; font: 16px/1.6 system-ui, sans-serif; color: #e8edf6; }
      .testo a { color: #6cc5ff; } .testo nav a { margin-right: 14px; } .testo table { border-collapse: collapse; width: 100%; } .testo td, .testo th { text-align: left; padding: 4px 10px 4px 0; } .testo td:first-child { white-space: nowrap; }
      @media (prefers-color-scheme: light) { #root > .testo { color: #16202f; } .testo a { color: #0b62a8; } }
    </style></noscript>
  </head>"""
KIND = (("BT", "Boosters"), ("EX", "Extra Boosters"), ("ST", "Starter Decks"), ("LM", "Limited"), ("PB", "Premium Bandai"))
RAR = {"C": "Common", "U": "Uncommon", "R": "Rare", "SR": "Super Rare", "UR": "Ultimate Rare", "SEC": "Secret Rare", "P": "Promo"}
e = lambda s: html.escape(str(s))

def day(x):
    """"2026-12-11" → December 11, 2026; "2027-06" → June 2027."""
    try:
        p = [int(n) for n in x.split("-")]
        d = datetime.date(p[0], p[1], p[2] if len(p) > 2 else 1)
    except (ValueError, IndexError): return ""   # i prodotti senza data hanno "0000-…"
    return d.strftime("%B ") + (str(d.day) + ", " if len(p) > 2 else "") + str(d.year)

class Testo:
    def __init__(self, D, P): self.D, self.P = D, P
    href = staticmethod(lambda s: "/product/" + urllib.parse.quote(s["id"]))
    def link(self, s): return '<a href="' + self.href(s) + '">' + e(s["code"] + " " + s["name"]) + "</a>"
    def wrap(self, body):
        nav = "".join('<a href="/' + p + '">' + t + "</a> " for p, t in (("", "Home"), ("products", "Products"), ("cards", "Cards"), ("rules", "Rules"), ("download", "Android App"), ("about", "About")))
        return '<div class="via"></div><div class="testo"><nav>' + nav + "</nav><main>" + body + "</main></div>"
    def simple(self, title, desc): return self.wrap("<h1>" + e(title) + "</h1><p>" + e(desc) + "</p>")
    def lists(self):
        done, out = set(), ""
        for k, t in KIND + (("", "Other Products"),):
            l = [s for s in self.D["sets"] if s["id"] not in done and (s["type"] == k or not k)]
            done |= {s["id"] for s in l}
            if l: out += "<h2>" + t + "</h2><ul>" + "".join("<li>" + self.link(s) + "</li>" for s in l) + "</ul>"
        return out
    def index(self, title, desc): return self.wrap("<h1>" + e(title) + "</h1><p>" + e(desc) + "</p>" + self.lists())
    def product(self, s):
        p, sets = self.P.get(s["code"]) or {}, self.D["sets"]
        # la data del catalogo può essere un segnaposto (fine mese): vale solo se il sito ufficiale non ne dà una e il prodotto non è futuro
        rel = [(r[0], day(r[1])) for r in p.get("rel") or [] if len(r) > 1 and r[1]]
        if not rel and s["date"] <= datetime.date.today().isoformat(): rel = [("", day(s["date"]))]
        rel = [r for r in rel if r[1]]
        info = [("Release date" + (" (" + a + ")" if a else ""), b) for a, b in rel]
        if p.get("price"): info.append(("Price", " ".join(p["price"][:2]) + (" per " + p["price"][2] if len(p["price"]) > 2 else "")))
        rows, seen = "", set()
        for v in s["v"]:
            c = self.D["cards"][v if isinstance(v, int) else v[0]]
            if c[0] in seen: continue
            seen.add(c[0])
            rows += "<tr>" + "".join("<td>" + e(x) + "</td>" for x in (c[0], c[1], c[4], c[2] or "", c[3], RAR.get(c[15], c[15]))) + "</tr>"
        b = "<h1>" + e(s["code"] + " " + s["name"]) + " Card List</h1><ul>" + "".join("<li>" + e(a) + ": " + e(x) + "</li>" for a, x in info) + "".join("<li>" + e(x) + "</li>" for x in p.get("cont") or []) + "</ul>"
        if rows: b += "<table><thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Level</th><th>Color</th><th>Rarity</th></tr></thead><tbody>" + rows + "</tbody></table>"
        same = [x for x in sets if x["type"] == s["type"]]; i = same.index(s)
        near = [x for x in same[max(0, i - 3):i + 4] if x is not s]
        return self.wrap(b + ("<h2>More Products</h2><ul>" + "".join("<li>" + self.link(x) + "</li>" for x in near) + "</ul>" if near else ""))

def put(page, body, canon, home=False):
    """Mette testo, stile e indirizzo ufficiale nella pagina; si ferma se il file di partenza è cambiato."""
    root = '<div id="root"></div>'
    if page.count(root) != 1 or page.count("</head>") != 1: raise SystemExit("testo.py: punto non trovato in index.html")
    head = '<link rel="canonical" href="' + e(canon) + '" />\n    <meta property="og:url" content="' + e(canon) + '" />\n    '
    if home: head += '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@type": "WebSite", "name": "Digital Gate", "alternateName": "digitalgate.app", "url": canon}) + "</script>\n    "
    return page.replace("</head>", head + CSS, 1).replace(root, '<div id="root">' + body + "</div>")
