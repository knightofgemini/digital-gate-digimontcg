# Confronto breve Fase 1 / Fase 2 della Home sull'emulatore (12 dicembre 2026, dopo la prova dell'utente sul telefono:
# "è andato tutto bene"). Stesso profilo fittizio delle istruzioni dell'utente (importato con Backup → Unisci), stessi
# gesti, risoluzione normale dall'inizio alla fine (niente schermo alto 1080×7200).
# Mentre gira registra su file, dal computer che ospita l'emulatore: stato del processo dell'emulatore e memoria libera
# (host_stato.txt), registro Android continuo (logcat.txt). Ogni passo controlla l'esito di adb e che la foto sia valida;
# se l'emulatore smette di rispondere la prova si ferma subito, conservando i registri.
# Solo per l'emulatore: si rifiuta di partire su un telefono vero (cancella i dati dell'app con pm clear).
# Uso: python3 tools/rn_confronto.py OUT
import os, re, subprocess, sys, threading, time

OUT = sys.argv[1]
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, "confronto_esito.txt"), "w")
PROFILO = '{"app":"digital-gate","v":1,"data":"2026-12-12","qty":{"st10|ST10-05~_P1":1},"fav":{"f":{"ex3|EX3-001":1797076800000,"ex3|EX3-002":1797076860000},"l":[],"a":{"ex3|EX3-001":99,"ex3|EX3-002":0.01}},"decks":[{"id":"dprova2barbamon","name":"Nuovo mazzo 2","cards":{"ex14|EX14-054":1},"upd":1797076980000},{"id":"dprova1agumon","name":"Nuovo mazzo 1","cards":{"ex12|EX12-005":1,"st24|ST24-01":1},"upd":1797077040000}]}'


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


FAILS = []


def check(name, ok, info=""):
    if ok is False:
        FAILS.append(name)
    log(("OK " if ok else ("?  " if ok is None else "NO ")) + name + (" · " + info if info else ""))


class Gone(Exception):
    pass


def adb(*a, t=40, must=False):
    try:
        r = subprocess.run(["adb", *a], capture_output=True, text=True, timeout=t)
        if must and r.returncode != 0:
            raise Gone("adb %s: codice %d %s" % (" ".join(a[:3]), r.returncode, r.stderr.strip()[:200]))
        return r.stdout
    except subprocess.TimeoutExpired:
        raise Gone("adb %s: nessuna risposta in %d s" % (" ".join(a[:3]), t))


def alive():
    try:
        return bool(re.search(r"\d+x\d+", adb("shell", "wm", "size", t=15)))
    except Gone:
        return False


# ---- registri sul computer ospite, di continuo (restano anche se l'emulatore sparisce)
STOP = False


def host_watch():
    with open(os.path.join(OUT, "host_stato.txt"), "w") as f:
        while not STOP:
            ps = subprocess.run("ps -eo pid,stat,rss,%cpu,etimes,comm | grep -E 'qemu|emulator' | grep -v grep", shell=True, capture_output=True, text=True).stdout
            mem = subprocess.run(["free", "-m"], capture_output=True, text=True).stdout
            f.write(time.strftime("%H:%M:%S") + "\n" + (ps or "NESSUN PROCESSO DELL'EMULATORE\n") + mem + "\n")
            f.flush()
            time.sleep(2)


threading.Thread(target=host_watch, daemon=True).start()
LC = subprocess.Popen(["adb", "logcat", "-v", "time"], stdout=open(os.path.join(OUT, "logcat.txt"), "w"), stderr=subprocess.DEVNULL)


def size():
    m = re.search(r"Override size: (\d+)x(\d+)", adb("shell", "wm", "size", must=True)) or re.search(r"(\d+)x(\d+)", adb("shell", "wm", "size", must=True))
    return int(m.group(1)), int(m.group(2))


def nodes():
    xml = ""
    for _ in range(3):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", t=40)
        xml = adb("shell", "cat", "/sdcard/ui.xml")
        if "<node" in xml:
            break
        time.sleep(1.5)
    out = []
    for n in re.finditer(r"<node [^>]*>", xml):
        s = n.group(0)
        t = re.search(r' text="([^"]*)"', s)
        d = re.search(r' content-desc="([^"]*)"', s)
        c = re.search(r' class="([^"]*)"', s)
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
        if b:
            out.append({"t": t.group(1) if t else "", "d": d.group(1) if d else "", "c": c.group(1) if c else "", "b": tuple(map(int, b.groups()))})
    return out


def finds(pat, ymin=0.0, ymax=1.0, ns=None):
    hits = [n for n in (ns if ns is not None else nodes()) if (re.search(pat, n["t"]) or re.search(pat, n["d"])) and n["b"][1] >= H * ymin and n["b"][3] <= H * ymax and n["b"][3] > n["b"][1]]
    return sorted(hits, key=lambda n: (n["b"][1] // 40, n["b"][0]))


def mid(n):
    return (n["b"][0] + n["b"][2]) // 2, (n["b"][1] + n["b"][3]) // 2


def tap_at(x, y, wait=1.5):
    adb("shell", "input", "tap", str(x), str(y), must=True)
    time.sleep(wait)


def tap(pat, wait=1.5, ymin=0.0, ymax=1.0):
    h = finds(pat, ymin, ymax)
    if not h:
        log("   non trovato:", pat)
        return None
    tap_at(*mid(h[0]), wait)
    return h[0]


def shot(name):
    # foto valida = file PNG vero e non vuoto; altrimenti l'emulatore non risponde e la prova si ferma
    try:
        png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=40).stdout
    except subprocess.TimeoutExpired:
        png = b""
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(png)
    ok = png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 20000
    log("   foto", name, "valida" if ok else "NON VALIDA (%d byte)" % len(png))
    if not ok:
        raise Gone("foto %s non valida" % name)


def swipe(x, y0, y1, ms=700):
    adb("shell", "input", "swipe", str(x), str(y0), str(x), str(y1), str(ms), must=True)
    time.sleep(1.4)


def gesture(name, fn):
    # un gesto: deve tornare, l'emulatore deve rispondere e la foto dopo deve essere valida
    t0 = time.time()
    fn()
    ok = alive()
    check("gesto: " + name, ok, "%.1f s" % (time.time() - t0))
    if not ok:
        raise Gone("emulatore non risponde dopo: " + name)
    shot("c_" + re.sub(r"[^a-z0-9]+", "_", name.lower()))


def back(wait=1.5):
    adb("shell", "input", "keyevent", "4", must=True)
    time.sleep(wait)


def top():
    for _ in range(4):
        swipe(W // 2, int(H * 0.3), int(H * 0.9), 250)


def popups():
    for _ in range(2):
        if not tap("^(Don.t allow|Allow|Non consentire|Consenti)$", wait=2):
            break
    if finds("^Carte nuove"):
        tap("^Chiudi$", wait=2)


def launch(wait=16):
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1", must=True)
    time.sleep(wait)
    popups()


def open_url(path, wait=6):
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "'digitalgate://" + path + "'", PKG, must=True)
    time.sleep(wait)


def home():
    for _ in range(5):
        if finds("(?i)^digital gate$", 0.0, 0.14):
            break
        h = finds("^Home$", 0.85)
        if h:
            tap_at(*mid(h[0]), 2)
        else:
            back()
    top()


def deck_row(ns):
    # schede della fila "Riprendi il mazzo" in vista, da sinistra a destra (posizione vera sullo schermo)
    cards = [n for n in ns if n["d"].startswith("Riprendi il mazzo ") and n["b"][2] > n["b"][0]]
    if not cards:
        return []
    y0 = min(n["b"][1] for n in cards)
    row = [n for n in cards if abs(n["b"][1] - y0) < 60]  # stessa fila
    return [re.match(r"Riprendi il mazzo (.*?):", n["d"]).group(1) for n in sorted(row, key=lambda n: n["b"][0]) if re.match(r"Riprendi il mazzo (.*?):", n["d"])]


def titles():
    # sezioni dall'alto in basso, tutte le descrizioni viste e la fila dei mazzi come appare la prima volta (con la
    # fila orizzontale ancora all'inizio, appena aperta la Home)
    pats = [("in collezione$", "collezione"), ("^Riprendi il mazzo$", "mazzi"), ("^Deckbuilding$", "primo mazzo"), ("^Set da completare$", "set"), ("^Inizia la collezione$", "inizia"), ("^Soglia raggiunta$", "soglie"), ("^Ultimi spoiler$", "spoiler"), ("^Usciti di recente$", "recenti"), ("^All.orizzonte$", "orizzonte")]
    seen = {}
    descs = set()
    decks = []
    home()
    for i in range(8):
        ns = nodes()
        for n in ns:
            descs.add(n["d"])
        if not decks:
            decks = deck_row(ns)
        for p, name in pats:
            if name not in seen and any(re.search(p, n["t"]) for n in ns):
                seen[name] = i * 10000 + min(n["b"][1] for n in ns if re.search(p, n["t"]))
        swipe(W // 2, int(H * 0.72), int(H * 0.72) - int(H * 0.4))
    home()
    return [k for k, _ in sorted(seen.items(), key=lambda x: x[1])], descs, decks


try:
    if "1" not in (adb("shell", "getprop", "ro.kernel.qemu") + adb("shell", "getprop", "ro.boot.qemu")):
        log("non è un emulatore: prova annullata")
        sys.exit(1)
    W, H = size()
    log("schermo", W, "x", H, "px · versione", open("sha.txt").read().strip() if os.path.exists("sha.txt") else "")
    adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
    adb("shell", "cmd", "uimode", "night", "yes")
    adb("shell", "pm", "clear", PKG)  # profilo vuoto (solo emulatore)
    time.sleep(2)

    # 1) profilo vuoto: Home e un trascinamento
    launch(24)
    home()
    shot("c00_vuota")
    gesture("vuota trascinamento dal banner", lambda: swipe(W // 2, int(H * 0.3), int(H * 0.15)))

    # 2) profilo fittizio importato con Backup → Unisci
    open_url("info", 8)
    ed = []
    for _ in range(4):
        ed = [n for n in nodes() if n["c"] == "android.widget.EditText"]
        if ed:
            break
        tap("^Importa backup$", wait=3)
    if not ed:
        raise Gone("foglio Backup non aperto: profilo non importato")
    # testo scritto a pezzi piccoli e lenti (a pezzi lunghi la casella ne perdeva una parte); poi Unisci: se l'app
    # risponde che non è un backup, si cancella la casella e si riscrive (al massimo 3 volte)
    imported = ""
    for tent in range(3):
        ed = [n for n in nodes() if n["c"] == "android.widget.EditText"]
        if not ed:
            raise Gone("casella del backup sparita")
        tap_at(*mid(ed[0]), 1.2)
        adb("shell", "input", "keycombination", "113", "29")  # Ctrl+A
        adb("shell", "input", "keyevent", "67")
        time.sleep(0.8)
        for i in range(0, len(PROFILO), 15):
            adb("shell", "input text '" + PROFILO[i : i + 15] + "'", must=True)
            time.sleep(0.6)
        time.sleep(1.5)
        shot("c01_incollato_%d" % (tent + 1))
        if not finds("^Unisci$"):
            back(1.5)  # chiude la tastiera (non il foglio)
        if not tap("^Unisci$", wait=2.5):
            raise Gone("pulsante Unisci non trovato: profilo non importato")
        res = [n["t"] for n in nodes() if re.search(r"^(Importate|Il testo incollato)", n["t"])]
        log("   tentativo %d:" % (tent + 1), res[0] if res else "nessun messaggio")
        if res and res[0].startswith("Importate"):
            imported = res[0]
            break
    shot("c01_importato")
    check("profilo importato con Unisci", bool(imported), imported or "non importato")
    if not imported:
        raise Gone("profilo non importato: confronto non valido")

    tap("^Chiudi$", wait=1.5)
    back()

    # 3) Home piena: sezioni, primo mazzo, PB14, soglia
    home()
    shot("c10_piena")
    order, descs, decks = titles()
    log("   sezioni:", " → ".join(order))
    # posizione vera: la prima scheda a sinistra della fila dei mazzi deve essere "Nuovo mazzo 1" (l'ultimo
    # modificato, anche se nel backup è salvato per secondo)
    check("primo mazzo a sinistra «Nuovo mazzo 1»", bool(decks) and decks[0] == "Nuovo mazzo 1", ("fila: " + " | ".join(decks)) if decks else "fila dei mazzi non vista")
    if "mazzi" in order:
        log("   posizione della sezione dei mazzi: %d di %d (dopo %s)" % (order.index("mazzi") + 1, len(order), order[order.index("mazzi") - 1] if order.index("mazzi") else "niente"))
    pb = [d for d in descs if d.startswith("PB14 ")]
    check("PB14 a 1 su 2", any(": 1 su 2." in d for d in pb), "; ".join(d[:70] for d in pb) or "non visto")
    sg = sorted(d for d in descs if d.startswith("Soglia raggiunta:"))
    check("soglia raggiunta: solo Bebydomon EX3-001", len(sg) == 1 and "EX3-001" in sg[0], "; ".join(d[:80] for d in sg) or "nessuna voce")

    # 4) gesti (gli stessi del telefono)
    home()
    shot("c20_cima")
    gesture("trascinamento breve dal banner", lambda: swipe(W // 2, int(H * 0.3), int(H * 0.15)))
    home()
    d = finds("^Riprendi il mazzo ", 0.1, 0.85)
    if d:
        gesture("trascinamento dalla scheda del mazzo", lambda: swipe(W // 2, mid(d[0])[1], mid(d[0])[1] - int(H * 0.3)))
    else:
        check("scheda del mazzo in vista nella prima schermata", None, "no: in questa versione è più in basso")
    home()
    gesture("scorrimento fino in fondo", lambda: [swipe(W // 2, int(H * 0.8), int(H * 0.25), 500) for _ in range(8)])
    gesture("ritorno in cima", top)
    hs = finds("^(nuovi spoiler|in arrivo|uscito di recente):", 0.0, 0.6)
    y = mid(hs[0])[1] if hs else int(H * 0.25)
    gesture("scorrimento laterale del banner", lambda: adb("shell", "input", "swipe", str(int(W * 0.85)), str(y), str(int(W * 0.15)), str(y), "350", must=True))

    # 5) se risponde: tema chiaro, ritorno da carta e mazzo, PB14 completato, riapertura senza rete
    adb("shell", "cmd", "uimode", "night", "no")
    time.sleep(4)
    home()
    gesture("tema chiaro, trascinamento dal banner", lambda: swipe(W // 2, int(H * 0.3), int(H * 0.15)))
    adb("shell", "cmd", "uimode", "night", "yes")
    time.sleep(4)
    for pat, name in (("^Soglia raggiunta:", "scheda della carta"), ("^Riprendi il mazzo Nuovo", "mazzo")):
        home()
        h = None
        for _ in range(8):
            h = finds(pat, 0.1, 0.85)
            if h:
                break
            swipe(W // 2, int(H * 0.72), int(H * 0.4))
        if not h:
            check("ritorno da " + name, None, "voce non presente in questa versione")
            continue
        tap_at(*mid(h[0]), 3)
        back(2.5)
        gesture("ritorno da " + name + " e trascinamento", lambda: swipe(W // 2, int(H * 0.6), int(H * 0.4)))
    open_url("prodotto/pb14")
    pl = []
    for _ in range(4):
        pl = finds("^Una in più", 0.1, 0.85)
        if len(pl) >= 2:
            break
        swipe(W // 2, int(H * 0.72), int(H * 0.42))
    if len(pl) >= 2:
        tap_at(*mid(pl[1]), 1.2)  # LadyDevimon, seconda carta di PB14
    shot("c30_pb14")
    order2, descs2, _ = titles()
    pb2 = [d for d in descs2 if d.startswith("PB14 ")]
    check("PB14 completato esce dai set da completare", not pb2, "; ".join(d[:60] for d in pb2) or "PB14 assente")
    log("   EX2:", "; ".join(d[:60] for d in descs2 if d.startswith("EX2 ")) or "non visto")
    for k in ("wifi", "data"):
        adb("shell", "svc", k, "disable")
    launch(18)
    home()
    shot("c40_senza_rete")
    gesture("senza rete, trascinamento dal banner", lambda: swipe(W // 2, int(H * 0.3), int(H * 0.15)))
    for k in ("wifi", "data"):
        adb("shell", "svc", k, "enable")
    log("fine")
    ESITO = 1 if FAILS else 0
except Gone as e:
    log("FERMATA: " + str(e))
    log("   emulatore ancora raggiungibile:", alive())
    ESITO = 2
finally:
    STOP = True
    time.sleep(3)
    LC.terminate()
# esito per GitHub Actions (13 dicembre 2026, richiesta dell'utente): prima l'emulatore che smetteva di rispondere
# lasciava la prova "riuscita". 0 = completa e tutti i controlli OK; 1 = completa con controlli NO; 2 = interrotta
# (emulatore non risponde, foto non valida, profilo non importato): il passo del flusso risulta fallito.
log("ESITO:", {0: "completa, controlli OK", 1: "completa con controlli non superati: " + "; ".join(FAILS), 2: "INTERROTTA (incompleta)"}[ESITO])
LOG.close()
sys.exit(ESITO)
