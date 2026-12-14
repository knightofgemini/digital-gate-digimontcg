# Prova su emulatore della Fase 2 del brief "Rifinitura dell'app Android" (12 dicembre 2026): Home che riprende il
# lavoro dell'utente (mazzi, set da completare, soglie di prezzo raggiunte subito dopo la collezione). Stessa sequenza
# prima e dopo la modifica, su un profilo di prova creato da zero (APK appena installato).
# Foto in OUT con il prefisso "g"; esito in OUT/fase2_esito.txt (OK / NO / ? = dato riportato senza giudizio).
# Uso: python3 tools/rn_fase2.py OUT  (adb già collegato all'emulatore, APK appena installato)
import os, re, subprocess, sys, time, urllib.parse

OUT = sys.argv[1]
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, "fase2_esito.txt"), "w")


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def check(name, ok, info=""):
    log(("OK " if ok else ("?  " if ok is None else "NO ")) + name + (" · " + info if info else ""))


def adb(*a, t=40):
    # con un limite di tempo: se l'emulatore smette di rispondere la prova non resta ferma fino alla scadenza del flusso
    try:
        return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=t).stdout
    except subprocess.TimeoutExpired:
        log("   adb senza risposta:", " ".join(a[:3]))
        return ""


def diag(tag):
    # stato del sistema per capire eventuali blocchi: processi più attivi, memoria dell'app, ultime righe del registro
    with open(os.path.join(OUT, "diag_%s.txt" % tag), "w") as f:
        f.write(adb("shell", "top", "-b", "-n", "1", "-m", "12", t=20))
        f.write("\n---- meminfo\n" + adb("shell", "dumpsys", "meminfo", PKG, t=20)[:3000])
        f.write("\n---- logcat\n" + adb("logcat", "-d", "-t", "300", t=20))


def size():
    # a volte l'emulatore non risponde per qualche secondo (cambio di tema con lo schermo alto): si riprova
    for _ in range(20):
        out = adb("shell", "wm", "size")
        m = re.search(r"Override size: (\d+)x(\d+)", out) or re.search(r"(\d+)x(\d+)", out)
        if m:
            return int(m.group(1)), int(m.group(2))
        time.sleep(3)
    raise SystemExit("emulatore non raggiungibile (wm size)")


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
    try:
        png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=40).stdout
    except subprocess.TimeoutExpired:
        png = b""
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(png)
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



TITLES = ["carte? in collezione$", "^Riprendi il mazzo$", "^Deckbuilding$", "^Set da completare$", "^Inizia la collezione$", "^Soglia raggiunta$", "^Ultimi spoiler$", "^Usciti di recente$", "^All.orizzonte$"]
NAMES = ["collezione", "mazzi", "primo mazzo", "set", "inizia collezione", "soglie", "spoiler", "recenti", "orizzonte"]


LAST = []


def order():
    # sezioni della Home dall'alto in basso (lette sullo schermo alto, pagina intera)
    ns = LAST or nodes()
    got = []
    for pat, name in zip(TITLES, NAMES):
        h = [n for n in ns if re.search(pat, n["t"])]
        if h:
            got.append((min(n["b"][1] for n in h), name))
    return [n for _, n in sorted(got)]


def full(name):
    # pagina intera: schermo virtuale alto (come rn_home.py); restituisce l'ordine delle sezioni
    global W, H
    adb("shell", "wm", "size", "1080x7200")
    time.sleep(5)
    W, H = size()
    top()
    time.sleep(2)
    shot(name)
    global LAST
    LAST = nodes()
    o = order()
    adb("shell", "wm", "size", "reset")
    time.sleep(4)
    W, H = size()
    log("   ordine", name + ":", " → ".join(o))
    return o


def net(on):
    for k in ("wifi", "data"):
        adb("shell", "svc", k, "enable" if on else "disable")
    time.sleep(4 if on else 2)


def add_deck(word):
    for _ in range(3):
        if screen() == "Mazzi" and tap("^Nuovo mazzo$", wait=2.5):
            break
        home()
        tap("^Mazzi$", wait=2.5, ymin=0.85)
    tap("Cerca e aggiungi carte", wait=2.5)
    adb("shell", "input", "text", word)
    time.sleep(2.5)
    tap("^Una in più", wait=1.5, ymin=0.2)
    to_mazzi()


def to_mazzi():
    # tastiera, foglio di ricerca e pagina del mazzo chiusi; poi la scheda Mazzi
    for _ in range(4):
        if screen() in ("Mazzi", "Home"):
            break
        back()
    home()
    tap("^Mazzi$", wait=2.5, ymin=0.85)


adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
adb("shell", "cmd", "uimode", "night", "yes")
# profilo davvero vuoto anche se l'emulatore salvato ha già i dati di una prova precedente
adb("shell", "pm", "clear", PKG)
time.sleep(2)

# 1) primo avvio senza rete, profilo vuoto
net(False)
launch(28)
log("schermo", W, "x", H, "px")
o = full("g00_vuota_senza_rete")
net(True)
# 2) profilo vuoto con la rete
launch(16)
o0 = full("g01_vuota")
check("profilo vuoto: spoiler prima degli inviti a cominciare", None, " → ".join(o0))

# 3) profilo pieno: PB14 a metà (1 su 2), due preferite di EX3 (una con soglia 99 €, una con la soglia proposta
#    dall'app, sotto il prezzo), due mazzi e poi una modifica al primo
open_url("prodotto/pb14")
pl = []
for _ in range(4):
    pl = finds("^Una in più", 0.1, 0.85)
    if len(pl) >= 2:
        break
    swipe(0.3)
if pl:
    tap_at(*mid(pl[0]), 1.2)
check("PB14: una carta su due", len(pl) == 2, "pulsanti + trovati: %d" % len(pl))
shot("g02_pb14")
# soglie dalla scheda carta (pulsante "Liste e avviso di prezzo" in alto): l'interruttore propone una soglia sotto il
# prezzo (non raggiunta); per la prima carta si scrive 99 € (raggiunta)
for i, (key, thr) in enumerate((("ex3|EX3-001", "99"), ("ex3|EX3-002", None))):
    open_url("carta/" + urllib.parse.quote(key, safe=""), 9)
    for _ in range(3):
        if finds("^Salva in"):
            break
        tap("^Liste e avviso di prezzo$", wait=3)
    if not finds("^Salva in"):
        check("foglio Liste e avviso per " + key, False, "foglio non aperto")
        back(2)
        continue
    # l'interruttore (descrizione "Avviso di prezzo"), non la scritta accanto
    sw = [n for n in nodes() if n["d"] == "Avviso di prezzo"]
    if sw:
        tap_at(*mid(sw[0]), 1.5)
    if thr:
        tap("^Soglia di prezzo in euro$", wait=1.2)
        adb("shell", "input", "keyevent", "123")
        adb("shell", "input", "keyevent", *(["67"] * 10))
        adb("shell", "input", "text", thr)
        adb("shell", "input", "keyevent", "66")
        time.sleep(1.2)
    shot("g03_soglia_%d" % (i + 1))
    check("avviso di prezzo attivo per " + key, bool(finds("^Soglia di prezzo in euro$")), "campo della soglia in vista" if finds("^Soglia di prezzo in euro$") else "campo della soglia assente")
    back(1.5)
    back(2)
to_mazzi()
add_deck("Agumon")
time.sleep(1.5)
add_deck("Barbamon")
time.sleep(1.5)
tap("^Nuovo mazzo 1$", wait=2.5)
tap("Cerca e aggiungi carte", wait=2.5)
adb("shell", "input", "text", "Koromon")
time.sleep(2.5)
tap("^Una in più", wait=1.5, ymin=0.2)
to_mazzi()
shot("g04_mazzi")
home()

# 4) Home piena: prima lo scorrimento a schermo normale (con lo stato del sistema dopo ogni passo), poi la pagina intera
# registro di sistema e processi più attivi scritti di continuo su file (restano anche se l'emulatore si blocca)
LC = subprocess.Popen(["adb", "logcat", "-v", "time"], stdout=open(os.path.join(OUT, "logcat_scorri.txt"), "w"), stderr=subprocess.DEVNULL)
TP = subprocess.Popen(["adb", "shell", "top", "-b", "-d", "2", "-m", "8", "-o", "PID,%CPU,RES,ARGS"], stdout=open(os.path.join(OUT, "top_scorri.txt"), "w"), stderr=subprocess.DEVNULL)
home()
shot("g11_scorri_1")
diag("scorri_1")


def swipe_from(y, frac):
    adb("shell", "input", "swipe", str(W // 2), str(y), str(W // 2), str(max(5, y - int(H * frac))), "700")
    time.sleep(1.4)


def alive(tag):
    ok = bool(adb("shell", "wm", "size", t=15))
    check("emulatore risponde dopo " + tag, ok)
    return ok


# 12 dicembre 2026: con la Fase 2 l'emulatore si bloccava al primo trascinamento, partito sopra la scheda del mazzo.
# Qui si separano i casi: trascinamento che parte da In evidenza, poi uno che parte dalla scheda del mazzo
swipe_from(int(H * 0.3), 0.15)
shot("g11_da_evidenza")
alive("trascinamento da In evidenza")
top()
dk = [n for n in nodes() if n["d"].startswith("Riprendi il mazzo ")]
if dk:
    x, y = mid(dk[0])
    log("   scheda del mazzo a y =", y)
    swipe_from(y, 0.3)
    shot("g11_da_mazzo")
    alive("trascinamento dalla scheda del mazzo")
for i in range(2, 6):
    swipe(0.55)
    shot("g11_scorri_%d" % i)
    diag("scorri_%d" % i)
for p_ in (LC, TP):
    p_.terminate()
o1 = full("g10_piena_scura")
check("profilo pieno: mazzi, set e soglie subito dopo la collezione", o1[1:4] == ["mazzi", "set", "soglie"], " → ".join(o1))
dk = [n for n in LAST if n["d"].startswith("Riprendi il mazzo ")]
xs = sorted(dk, key=lambda n: (n["b"][1] // 100, n["b"][0]))
check("primo mazzo = l'ultimo modificato (Nuovo mazzo 1)", bool(xs) and "Nuovo mazzo 1:" in xs[0]["d"], xs[0]["d"][:60] if xs else "nessun mazzo in vista")
diag("dopo_intera")
# tema chiaro a schermo normale (12 dicembre 2026: con lo schermo alto l'emulatore si è chiuso due volte qui)
adb("shell", "cmd", "uimode", "night", "no")
time.sleep(4)
home()
shot("g12_chiara_1")
for i in range(2, 5):
    swipe(0.55)
    shot("g12_chiara_%d" % i)
with open(os.path.join(OUT, "logcat_chiaro.txt"), "w") as f:
    f.write(adb("logcat", "-d", "-t", "600"))
adb("shell", "cmd", "uimode", "night", "yes")
time.sleep(4)

# 5) ritorno da un dettaglio: soglia raggiunta → scheda → indietro; mazzo → indietro
home()
for pat, name in (("^Soglia raggiunta:", "soglia"), ("^Riprendi il mazzo Nuovo", "mazzo")):
    home()
    hit = None
    for _ in range(9):
        hit = finds(pat, 0.1, 0.85)
        if hit:
            break
        swipe(0.35)
    if not hit:
        check("ritorno da %s" % name, None, "voce non presente in questa versione")
        continue
    tap_at(*mid(hit[0]), 3)
    got = screen()
    shot("g13_%s_aperto" % name)
    back(2.5)
    shot("g13_%s_ritorno" % name)
    check("tocco su %s apre il dettaglio e Indietro torna alla Home" % name, screen() == "Home", "aperta: %s, dopo Indietro: %s" % (got, screen()))
o2 = full("g14_dopo_ritorno")
check("ordine invariato dopo il ritorno", o2 == o1, " → ".join(o2))

# 6) completamento di un set: PB14 dalle carte mancanti
home()
g = None
for _ in range(9):
    g = finds("^PB14 ", 0.1, 0.85)
    if g:
        break
    swipe(0.35)
if g:
    tap_at(*mid(g[0]), 3)
    shot("g15_pb14_mancanti")
    pl = []
    for _ in range(3):
        pl = finds("^Una in più", 0.1, 0.85)
        if pl:
            break
        swipe(0.3)
    if pl:
        tap_at(*mid(pl[0]), 1.2)
    back(2.5)
o3 = full("g16_set_completato")
check("set completato: PB14 esce da Set da completare", not [n for n in LAST if n["d"].startswith("PB14 ")], " → ".join(o3))

# 7) profilo pieno senza rete
net(False)
launch(18)
o4 = full("g17_piena_senza_rete")
net(True)
check("senza rete: stesse sezioni", None, " → ".join(o4))
log("fine")
