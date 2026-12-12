# Prova su emulatore della Fase 1 del brief "Rifinitura dell'app Android" (12 dicembre 2026): griglia delle carte con il
# cuore delle preferite e contatori della Home (carte → Collezione, mazzi → Mazzi). Stessa sequenza prima e dopo la
# modifica, su un profilo di prova (APK appena installato: nessuna collezione vera viene toccata).
# Foto in OUT con il prefisso "f"; esito dei controlli in OUT/fase1_esito.txt (una riga per controllo: OK / NO / ?).
# Uso: python3 tools/rn_fase1.py OUT  (adb già collegato all'emulatore, APK appena installato)
import os, re, subprocess, sys, time

OUT = sys.argv[1]
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, "fase1_esito.txt"), "w")


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def check(name, ok, info=""):
    log(("OK " if ok else ("?  " if ok is None else "NO ")) + name + (" · " + info if info else ""))


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True).stdout


def size():
    out = adb("shell", "wm", "size")
    m = re.search(r"Override size: (\d+)x(\d+)", out) or re.search(r"(\d+)x(\d+)", out)
    return int(m.group(1)), int(m.group(2))


W, H = size()


def nodes():
    for _ in range(4):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        xml = adb("shell", "cat", "/sdcard/ui.xml")
        out = []
        for n in re.finditer(r"<node [^>]*>", xml):
            s = n.group(0)
            t = re.search(r' text="([^"]*)"', s)
            d = re.search(r' content-desc="([^"]*)"', s)
            sel = re.search(r' selected="(true|false)"', s)
            b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
            if b:
                out.append({"t": t.group(1) if t else "", "d": d.group(1) if d else "", "sel": bool(sel and sel.group(1) == "true"), "b": tuple(map(int, b.groups()))})
        if any(re.search(r"isn.t responding|non risponde", n["t"]) for n in out):
            for n in out:
                if n["t"] in ("Wait", "Attendi"):
                    x1, y1, x2, y2 = n["b"]
                    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
                    time.sleep(1.5)
                    break
            continue
        if out:
            return out
        time.sleep(1.5)
    return []


def finds(pat, ymin=0.0, ymax=1.0, ns=None, text=False):
    # text: solo le scritte (la tessera intera ha come descrizione tutte le sue scritte, nome compreso)
    hits = []
    for n in ns if ns is not None else nodes():
        x1, y1, x2, y2 = n["b"]
        if (re.search(pat, n["t"]) or (not text and re.search(pat, n["d"]))) and y1 >= H * ymin and y2 <= H * ymax and x2 > x1 and y2 > y1:
            hits.append(n)
    hits.sort(key=lambda n: (n["b"][1] // 40, n["b"][0]))
    return hits


def mid(n):
    x1, y1, x2, y2 = n["b"]
    return (x1 + x2) // 2, (y1 + y2) // 2


def tap_at(x, y, wait=1.5):
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)


def tap(pat, wait=1.5, ymin=0.0, ymax=1.0):
    h = finds(pat, ymin, ymax)
    if not h:
        log("   non trovato:", pat)
        return None
    tap_at(*mid(h[0]), wait)
    return h[0]


def shot(name):
    nodes()
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)
    log("   foto", name)


def back(wait=1.5):
    adb("shell", "input", "keyevent", "4")
    time.sleep(wait)


def swipe(frac, ms=700):
    y0 = int(H * 0.72)
    adb("shell", "input", "swipe", str(W // 2), str(y0), str(W // 2), str(y0 - int(H * frac)), str(ms))
    time.sleep(1.4)


def top():
    for _ in range(3):
        adb("shell", "input", "swipe", str(W // 2), str(int(H * 0.3)), str(W // 2), str(int(H * 0.9)), "250")
        time.sleep(0.5)
    time.sleep(0.8)


def popups():
    for _ in range(3):
        if not tap("^(Don.t allow|Allow|Non consentire|Consenti)$", wait=2):
            break
    if finds("^Carte nuove"):
        tap("^Chiudi$", wait=2)


def launch(wait=14):
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(wait)
    popups()


def open_url(path, wait=6):
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "'digitalgate://" + path + "'", PKG)
    time.sleep(wait)


def foreground():
    out = adb("shell", "dumpsys", "activity", "activities")
    m = re.search(r"topResumedActivity=\S+ \S+ (\S+)/", out) or re.search(r"mResumedActivity: \S+ \S+ (\S+)/", out)
    return m.group(1) if m else "?"


def screen():
    # pagina in vista: titolo nella barra in alto (o il marchio della Home), scheda carta
    ns = nodes()
    if finds("^Liste e avviso di prezzo$", ns=ns):
        return "scheda carta"
    for pat, name in (("^Deckbuilding$", "Mazzi"), ("^La mia collezione$", "Collezione"), ("(?i)^digital gate$", "Home")):
        if finds(pat, 0.0, 0.14, ns=ns):
            return name
    return "?"


def home():
    if foreground() != PKG:
        adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
        time.sleep(5)
    for _ in range(6):
        if screen() == "Home":
            break
        h = finds("^Home$", 0.85)
        if h:
            tap_at(*mid(h[0]), 2)
        else:
            back()
    top()


def grid_state():
    # stato delle carte in vista: quante preferite e i numeri delle copie (in ordine di lettura)
    ns = nodes()
    fav = len(finds("^Togli dalle preferite$", 0.1, 0.85, ns))
    qty = []
    for q in finds("^Scrivi il numero di copie$", 0.1, 0.85, ns):
        x1, y1, x2, y2 = q["b"]
        v = [n["t"] for n in ns if re.fullmatch(r"\d+", n["t"]) and n["b"][0] >= x1 - 4 and n["b"][2] <= x2 + 4 and n["b"][1] >= y1 - 4 and n["b"][3] <= y2 + 4]
        qty.append(v[0] if v else "?")
    return fav, qty


def counters(tag):
    # i due numeri della Home: tocco sull'etichetta sotto il numero dei mazzi e su quella delle carte
    home()
    shot("f%s_home" % tag)
    for pat, want, name in (("^mazz[oi]$", "Mazzi", "mazzi"), ("in collezione$", "Collezione", "carte"), ("^Collezione →$", "Collezione", "link")):
        home()
        n = tap(pat, wait=2.5, ymax=0.85)
        got = screen() if n else "non trovato"
        shot("f%s_tocco_%s" % (tag, name))
        check("Home (%s): tocco su %s apre %s" % (tag, name, want), got == want, "aperta: " + got)
        back(2)
        after = screen()
        check("Home (%s): Indietro dopo %s" % (tag, name), None, "pagina dopo Indietro: " + after)


adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
adb("shell", "cmd", "uimode", "night", "yes")
time.sleep(2)
launch(20)
log("schermo", W, "x", H, "px")

# 1) Home senza mazzi
counters("00_zero")

# 2) griglia EX14: VictoryGreymon e Barbamon, profilo nuovo
# con la ricerca del codice la pagina non ha l'intestazione: le carte sono subito in vista
open_url("prodotto/ex14?q=ex14")
shot("f10_ex14_iniziale")
f0, q0 = grid_state()
log("   EX14 iniziale: preferite", f0, "copie", q0)
# cuore della prima carta
hs = finds("^Aggiungi alle preferite$", 0.1, 0.85)
# la prima carta (VictoryGreymon, colonna di sinistra) anche se il suo cuore è più in basso di quello accanto
if hs:
    top_y = min(n["b"][1] for n in hs)
    hs = sorted([n for n in hs if n["b"][1] < top_y + W * 0.25], key=lambda n: n["b"][0]) + [n for n in hs if n["b"][1] >= top_y + W * 0.25]
nm0 = finds("^VictoryGreymon", 0.1, 0.85, text=True)
if hs and nm0:
    # il cuore deve stare sotto l'inizio del nome, cioè fuori dall'illustrazione (prima copriva i DP in alto a destra)
    check("cuore fuori dall'illustrazione (sotto il nome)", hs[0]["b"][1] >= nm0[0]["b"][1], "cuore y=%d, nome y=%d" % (hs[0]["b"][1], nm0[0]["b"][1]))
    x1, y1, x2, y2 = hs[0]["b"]
    check("area di tocco del cuore almeno 48 dp", None, "%d×%d px (48 dp = %d px a 420 dpi)" % (x2 - x1, y2 - y1, 126))
if hs:
    tap_at(*mid(hs[0]), 0.6)
    li = finds("^Liste e avviso$")
    shot("f11_ex14_cuore")
    check("avviso con «Liste e avviso» dopo il cuore", bool(li))
    f1, q1 = grid_state()
    check("tocco sul cuore: una preferita in più, copie invariate", f1 == f0 + 1 and q1 == q0, "preferite %d→%d, copie %s→%s" % (f0, f1, q0, q1))
    if li:
        tap_at(*mid(li[0]), 2)
        shot("f12_liste_e_avviso")
        back(2)
else:
    check("cuore nella griglia EX14", False, "non trovato")
f1, q1 = grid_state()
# + sulla prima carta due volte e sulla seconda una volta, − sulla prima
plus = finds("^Una in più", 0.1, 0.85)
if len(plus) >= 2:
    tap_at(*mid(plus[0]), 1.0)
    tap_at(*mid(plus[0]), 1.0)
    tap_at(*mid(plus[1]), 1.0)
    f2, q2 = grid_state()
    check("tocchi su +: copie 2 e 1, preferite invariate", q2[:2] == ["2", "1"] and f2 == f1, "copie %s, preferite %d" % (q2, f2))
    minus = finds("^Una in meno", 0.1, 0.85)
    if minus:
        tap_at(*mid(minus[0]), 1.0)
    f3, q3 = grid_state()
    check("tocco su −: prima carta da 2 a 1, preferite invariate", q3[:1] == ["1"] and f3 == f1, "copie %s, preferite %d" % (q3, f3))
else:
    check("pulsanti + nella griglia EX14", False, "trovati %d" % len(plus))
f4, q4 = grid_state()
shot("f13_ex14_stato")
# tocco sul nome e sull'immagine della prima carta: scheda, nessuna variazione
nm = finds("^VictoryGreymon", 0.1, 0.85, text=True)
if nm:
    x, y = mid(nm[0])
    tap_at(x, y, 3)
    got = screen()
    check("tocco sul nome apre la scheda", got == "scheda carta", got)
    back(2.5)
    tap_at(x, nm[0]["b"][1] - int(W * 0.18), 3)
    got = screen()
    shot("f14_scheda_da_immagine")
    check("tocco sull'immagine apre la scheda", got == "scheda carta", got)
    back(2.5)
    f5, q5 = grid_state()
    check("dopo nome e immagine: preferite e copie invariate", f5 == f4 and q5 == q4, "preferite %d→%d, copie %s→%s" % (f4, f5, q4, q5))
else:
    check("nome VictoryGreymon nella griglia", False, "non trovato")

# 3) prezzo: un prodotto con i prezzi (EX3), tocco su Cardmarket della prima carta
open_url("prodotto/ex3?q=ex3")
shot("f20_ex3")
fa, qa = grid_state()
pr = finds("^Apri la carta su (Cardmarket|CardTrader)$", 0.1, 0.85)
if pr:
    tap_at(*mid(pr[0]), 4)
    fg = foreground()
    check("tocco sul prezzo apre il negozio fuori dall'app", fg != PKG, "in primo piano: " + fg)
    for _ in range(4):
        if foreground() == PKG:
            break
        back(2)
    if foreground() != PKG:
        adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
        time.sleep(4)
    fb, qb = grid_state()
    check("dopo il prezzo: preferite e copie invariate", fa == fb and qa == qb, "preferite %d→%d, copie %s→%s" % (fa, fb, qa, qb))
else:
    check("prezzi nella griglia EX3", None, "nessun prezzo trovato in vista")

# 4) carte multicolori con nome lungo (BT27, X Antibody)
open_url("prodotto/bt27?q=Antibody")
shot("f21_bt27_nomi_lunghi")
swipe(0.45)
shot("f22_bt27_nomi_lunghi_2")

# 5) riapertura: preferite, copie e vista conservate
launch(16)
open_url("prodotto/ex14?q=ex14")
f6, q6 = grid_state()
shot("f30_ex14_riaperta")
check("riapertura: preferite e copie conservate", f6 == f4 and q6 == q4, "preferite %d→%d, copie %s→%s" % (f4, f6, q4, q6))
tap("^Vista a elenco$", wait=2)
shot("f31_ex14_elenco")
launch(16)
open_url("prodotto/ex14?q=ex14")
le = finds("^Vista a elenco$")
check("riapertura: vista a elenco conservata", bool(le and le[0]["sel"]), "selezionata" if le and le[0]["sel"] else "non selezionata")
shot("f32_ex14_elenco_riaperta")
tap("^Vista a immagini$", wait=2)

# 6) mazzo: griglia della ricerca con i controlli del mazzo (cuore nascosto) e vista elenco
home()
tap("^Mazzi$", wait=2, ymin=0.85)
tap("^Nuovo mazzo$", wait=2.5)
tap("Cerca e aggiungi carte", wait=2.5)
adb("shell", "input", "text", "Barbamon")
time.sleep(2.5)
tap("^Vista a immagini$", wait=2, ymin=0.2)
# breve trascinamento sui risultati: la tastiera si chiude (keyboardDismissMode on-drag)
adb("shell", "input", "swipe", str(W // 2), str(int(H * 0.55)), str(W // 2), str(int(H * 0.5)), "300")
time.sleep(1.5)
shot("f40_mazzo_griglia")
check("griglia del mazzo senza cuori", not finds("alle preferite$", 0.2, 0.95), "cuori in vista: %d" % len(finds("alle preferite$", 0.2, 0.95)))
tap("^Vista a elenco$", wait=2, ymin=0.2)
shot("f42_mazzo_elenco")
tap("^Vista a immagini$", wait=2, ymin=0.2)
tap("^Una in più", wait=1.5, ymin=0.2)
shot("f41_mazzo_griglia_aggiunta")
back()
back()
home()

# 7) Home con un mazzo e qualche carta
counters("01_uno")

# 8) larghezze (dp = 1080 px * 160 / densità), due temi, testo ingrandito
for dp, dens, fs in ((320, 540, "1.0"), (360, 480, "1.0"), (430, 402, "1.0"), (360, 480, "1.3")):
    adb("shell", "wm", "density", str(dens))
    adb("shell", "settings", "put", "system", "font_scale", fs)
    time.sleep(2)
    for theme in ("yes", "no"):
        adb("shell", "cmd", "uimode", "night", theme)
        time.sleep(2)
        launch(14)
        W, H = size()
        tag = "%ddp%s_%s" % (dp, "_testo130" if fs != "1.0" else "", "scuro" if theme == "yes" else "chiaro")
        top()
        shot("f5_home_" + tag)
        open_url("prodotto/ex14?q=ex14")
        shot("f6_ex14_" + tag)
        open_url("prodotto/bt27?q=Antibody")
        shot("f7_bt27_" + tag)
        log("   eseguita", tag)
adb("shell", "wm", "density", "reset")
adb("shell", "settings", "put", "system", "font_scale", "1.0")
adb("shell", "cmd", "uimode", "night", "yes")
log("fine")
