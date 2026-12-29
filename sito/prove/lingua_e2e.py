# Lingua del sito nel browser: automatica, scelta a mano, dati non salvati che restano, testi italiani rimasti nelle pagine inglesi.
# Uso: python3 sito/prove/lingua_e2e.py [INDIRIZZO] [CARTELLA_FOTO]   (server: avvia.sh; CHROME = altro browser)
import os, re, sys
from playwright.sync_api import sync_playwright
U = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8788"; OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/lin"; os.makedirs(OUT, exist_ok=True); bad = []
IT = re.compile(r"\b(carte|carta|mazz[oi]|copi[ae]|della|delle|dei|degli|nessun[ao]?|prodott[oi]|prezz[oi]|uscita|mancant[ei]|possedut[ei]|aggiungi|togli|cerca|apri|chiudi|indietro|impostazioni|tutt[eio]|versioni|immagini|regole|livello|costo|colore|salva|elimina|accedi|nome|gennaio|febbraio|marzo|dicembre|dal|nel|con|per|di|non|una|che|sono)\b", re.I)
OKW = re.compile(r"cards? per|packs? per|per (deck|pack|turn|box|card|code|number|attack)|JavaScript|Garante", re.I)
PAGES = ["/", "/products", "/product/bt27", "/product/bt28", "/cards", "/card/bt12%7CBT12-072", "/collection", "/decks", "/offline", "/customization", "/edit-home", "/about", "/language", "/rules", "/scan", "/download", "/account", "/privacy", "/terms"]
def ok(c, m): print("OK  " if c else "NO  ", m, flush=True); c or bad.append(m)
def testi(p): return p.evaluate("()=>[...new Set([...document.body.querySelectorAll('*')].filter(e=>!/SCRIPT|STYLE|NOSCRIPT/.test(e.tagName)).flatMap(e=>[e.getAttribute('aria-label')||'',e.getAttribute('placeholder')||'',e.getAttribute('title')||'',...[...e.childNodes].filter(x=>x.nodeType==3).map(x=>x.data)]).filter(Boolean)),document.title]")
def lang(p): return p.evaluate("document.documentElement.lang")
def controlla(p, nome):
    x = [t for t in testi(p) if IT.search(t) and not OKW.search(t)]; ok(not x, "inglese: " + nome + (" · " + str(x[:6]) if x else ""))
DESK, TEL = dict(viewport={"width": 1440, "height": 900}), dict(viewport={"width": 412, "height": 892}, is_mobile=True, has_touch=True, device_scale_factor=2)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox", "--no-proxy-server"]); errs = []
    def ctx(**k):
        c = b.new_context(color_scheme="dark", **k); c.set_default_timeout(15000); c.on("dialog", lambda d: d.accept()); c.on("weberror", lambda e: errs.append(str(e.error)[:200])); return c
    for dove, k in (("computer", DESK), ("telefono", TEL)):
        c = ctx(locale="en-US", **k); p = c.new_page()
        for u in PAGES:
            p.goto(U + u); p.wait_for_timeout(5500 if u == "/" else 2500); controlla(p, dove + " " + u)
            p.screenshot(path=f"{OUT}/{dove}_en_{re.sub('[^a-z0-9]', '_', u.lower()) or 'home'}.png")
        ok(lang(p) == "en", dove + ": browser in inglese, sito in inglese")
        # mazzo con carte, statistiche e lista degli acquisti
        p.goto(U + "/decks"); p.wait_for_timeout(2500); p.get_by_role("button", name=re.compile("^Import")).first.click(); p.wait_for_timeout(700)
        p.locator("textarea").first.fill("4 Dorumon EX13-049\n4 Ryudamon BT27-008\n4 Agumon BT1-010"); p.wait_for_timeout(500); controlla(p, dove + " importa mazzo")
        p.get_by_text("Create deck", exact=True).first.click(); p.wait_for_timeout(2500)
        x = p.get_by_role("dialog").get_by_label("Close"); x.count() and x.first.click(); p.wait_for_timeout(500); controlla(p, dove + " mazzo"); p.screenshot(path=f"{OUT}/{dove}_en_mazzo.png")
        if dove == "telefono": p.get_by_text("Stats", exact=True).first.click(); p.wait_for_timeout(700); controlla(p, "telefono statistiche")
        p.get_by_text("Shopping list", exact=True).first.click(); p.wait_for_timeout(1500); controlla(p, dove + " lista degli acquisti"); p.screenshot(path=f"{OUT}/{dove}_en_lista.png")
        # carta segnata senza account, poi cambio di lingua: la copia deve restare
        p.goto(U + "/product/bt27"); p.wait_for_timeout(3500); p.get_by_label(re.compile("^One more")).first.click(); p.wait_for_timeout(1200)
        x = p.get_by_role("dialog").get_by_label("Close"); x.count() and x.first.click(); p.wait_for_timeout(400)
        p.get_by_label("Settings", exact=True).first.dispatch_event("click"); p.wait_for_timeout(600); p.get_by_role("button", name=re.compile("^Language")).first.click(); p.wait_for_timeout(1200)
        p.screenshot(path=f"{OUT}/{dove}_en_scelta.png")
        with p.expect_navigation(): p.get_by_role("radio", name="Italiano", exact=True).click()
        p.wait_for_timeout(4500); ok(lang(p) == "it" and p.get_by_text("Automatica").count() > 0, dove + ": scelta Italiano"); p.screenshot(path=f"{OUT}/{dove}_it_scelta.png")
        p.get_by_role("button", name=re.compile("^Collezione")).first.click() if dove == "computer" else p.get_by_text("Collezione", exact=True).last.click()
        p.wait_for_timeout(2000); t = " ".join(testi(p)); ok("Nessuna carta in collezione" not in t and "Carte possedute" in t, dove + ": la carta segnata prima è rimasta"); p.screenshot(path=f"{OUT}/{dove}_it_collezione.png")
        c.close(); c = ctx(locale="it-IT", **k); p = c.new_page(); p.goto(U + "/language"); p.wait_for_timeout(4000); ok(lang(p) == "it", dove + ": browser in italiano, sito in italiano")
        with p.expect_navigation(): p.get_by_role("radio", name="English", exact=True).click()
        p.wait_for_timeout(3500); p.goto(U + "/products"); p.wait_for_timeout(2500); ok(lang(p) == "en", dove + ": la scelta vale anche dopo")
        p.goto(U + "/language"); p.wait_for_timeout(2500)
        with p.expect_navigation(): p.get_by_role("radio", name=re.compile("^Automatic")).click()
        p.wait_for_timeout(3000); ok(lang(p) == "it", dove + ": di nuovo automatica"); c.close()
    c = ctx(locale="it-IT", user_agent="Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", **DESK); p = c.new_page(); p.goto(U + "/products"); p.wait_for_timeout(3000); ok(lang(p) == "en" and p.title().startswith("Digimon TCG Sets"), "motori di ricerca: inglese")
    # indirizzi in inglese: quelli italiani di prima portano ai nuovi, e muovendosi nel sito non ne compaiono altri
    for v, n in {"/prodotti": "/products", "/prodotto/bt27": "/product/bt27", "/carte": "/cards", "/carta/bt12%7CBT12-072": "/card/bt12%7CBT12-072", "/collezione?v=wish": "/collection?v=wish", "/mazzi": "/decks", "/mazzo/x1": "/deck/x1",
                 "/lista/x1": "/shopping-list/x1", "/regole": "/rules", "/scansiona": "/scan", "/personalizzazione": "/customization", "/modifica-home": "/edit-home", "/info": "/about", "/lingua": "/language", "/scarica": "/download"}.items():
        r = c.request.get(U + v, max_redirects=0); ok(r.status == 301 and r.headers.get("location", "").replace(U, "") == n and c.request.get(U + v).status == 200, "da " + v + " a " + n + ("" if r.status == 301 else " " + str(r.status)))
    for dove, k in (("computer", DESK), ("telefono", TEL)):
        d = ctx(locale="it-IT", **k); q = d.new_page(); q.goto(U + "/"); q.wait_for_timeout(6000); path = lambda: q.evaluate("location.pathname"); viste = []
        for t in ("Prodotti", "Carte", "Collezione", "Mazzi"):
            (q.locator("nav button", has_text=t).first if dove == "computer" else q.get_by_text(t, exact=True).last).click(); q.wait_for_timeout(1500); viste.append(path())
        ok(viste == ["/products", "/cards", "/collection", "/decks"], dove + ": menu " + str(viste))
        q.goto(U + "/product/bt27"); q.wait_for_timeout(4500)
        # due carte di fila nella stessa visita, e ritorno alla pagina di partenza
        for i in (0, 1):
            if dove == "telefono": q.get_by_label(("Gurimon", "Chapmon")[i], exact=True).first.evaluate("e => e.scrollIntoView({block: 'center'})"); q.wait_for_timeout(700)
            (q.locator("article.tile .im").nth(i) if dove == "computer" else q.get_by_label(("Gurimon", "Chapmon")[i], exact=True).first).click(force=dove == "telefono"); q.wait_for_timeout(1800); a = path()
            q.get_by_label("Chiudi").first.click(); q.wait_for_timeout(1500); ok(a.startswith("/card/") and path() == "/product/bt27" and "Prodotto non trovato" not in " ".join(testi(q)), dove + ": carta %d e ritorno (%s, %s)" % (i + 1, a, path()))
        d.close()
    # account: registrazione, codice di recupero e pagina in inglese
    c = ctx(locale="en-US", **DESK); p = c.new_page(); p.goto(U + "/account"); p.wait_for_timeout(3000); p.get_by_role("tab", name="Sign up").click(); import time
    p.get_by_label("Username").fill("eng" + str(int(time.time()))[-8:]); p.get_by_label("Password", exact=True).fill("una-Password-lunga-42"); p.get_by_role("button", name="Create account").click(); p.wait_for_timeout(4000)
    controlla(p, "codice di recupero"); p.screenshot(path=OUT + "/account_codice.png"); p.get_by_role("button", name="I've saved it").click(); p.wait_for_timeout(1200); controlla(p, "pagina account"); p.screenshot(path=OUT + "/account.png")
    p.get_by_role("button", name="Delete account").click(); p.wait_for_timeout(500); controlla(p, "eliminazione account"); p.screenshot(path=OUT + "/account_elimina.png")
    ok(not errs, "nessun errore nelle pagine " + str(errs[:3])); b.close()
print("controlli non superati:", len(bad)); sys.exit(1 if bad else 0)
