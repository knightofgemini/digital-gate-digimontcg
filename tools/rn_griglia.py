# Prova della Fase 1.1 sull'emulatore (13 dicembre 2026): nomi nella griglia (Compatta, Estesa, Essenziale).
# Solo la griglia: la diagnosi della Home è in tools/rn_home_diag.py (esecuzione separata).
# Fa foto a intervalli e brevi registrazioni dello schermo; l'analisi del movimento (quanto cambia la fascia del nome tra
# una foto e l'altra) si fa dopo, dalle foto e da griglia_misure.json.
# Profilo vuoto, poi carte aggiunte con i pulsanti dell'app (PB14 e ST10-05): niente dati veri dell'utente.
# Solo per l'emulatore: si rifiuta di partire su un telefono vero (cancella i dati dell'app con pm clear).
# Esito: 0 completa e controlli OK; 1 completa con controlli non superati; 2 interrotta.
# Uso: python3 tools/rn_griglia.py OUT
import json, os, re, subprocess, sys, threading, time

OUT = sys.argv[1]
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, "griglia_esito.txt"), "w")
MIS = {"foto": {}, "nodi": {}}
FAILS = []
ANIM = ("animator_duration_scale", "transition_animation_scale", "window_animation_scale")


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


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


STOP = False


def host_watch():
    with open(os.path.join(OUT, "griglia_host_stato.txt"), "w") as f:
        while not STOP:
            ps = subprocess.run("ps -eo pid,stat,rss,%cpu,etimes,comm | grep -E 'qemu|emulator' | grep -v grep", shell=True, capture_output=True, text=True).stdout
            f.write(time.strftime("%H:%M:%S") + "\n" + (ps or "NESSUN PROCESSO DELL'EMULATORE\n") + "\n")
            f.flush()
            time.sleep(3)


threading.Thread(target=host_watch, daemon=True).start()
LC = subprocess.Popen(["adb", "logcat", "-v", "time"], stdout=open(os.path.join(OUT, "griglia_logcat.txt"), "w"), stderr=subprocess.DEVNULL)


def size():
    o = adb("shell", "wm", "size", must=True)
    m = re.search(r"Override size: (\d+)x(\d+)", o) or re.search(r"(\d+)x(\d+)", o)
    return int(m.group(1)), int(m.group(2))


def nodes():
    xml = ""
    for _ in range(3):
        adb("shell", "rm", "-f", "/sdcard/ui.xml")
        o = adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", t=40)
        if "dumped" not in o:
            log("   uiautomator:", o.strip()[:120])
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
            out.append({"t": t.group(1) if t else "", "d": d.group(1) if d else "", "c": c.group(1) if c else "", "b": tuple(map(int, b.groups())), "ck": ' checked="true"' in s})
    return out


def finds(pat, ymin=0.0, ymax=1.0, ns=None, text=False):
    hits = [n for n in (ns if ns is not None else nodes()) if (re.search(pat, n["t"]) or (not text and re.search(pat, n["d"]))) and n["b"][1] >= H * ymin and n["b"][3] <= H * ymax and n["b"][3] > n["b"][1]]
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


T0 = time.time()


def shot(name, quiet=False):
    try:
        png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=40).stdout
    except subprocess.TimeoutExpired:
        png = b""
    MIS["foto"][name] = round(time.time() - T0, 2)
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(png)
    ok = png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 20000
    if not quiet or not ok:
        log("   foto", name, "valida" if ok else "NON VALIDA (%d byte)" % len(png))
    if not ok:
        raise Gone("foto %s non valida" % name)


def record(name, secs):
    # registrazione dello schermo in sottofondo (si scarica con pull_rec)
    adb("shell", "rm", "-f", "/sdcard/%s.mp4" % name)
    return subprocess.Popen(["adb", "shell", "screenrecord", "--time-limit", str(secs), "--bit-rate", "4000000", "/sdcard/%s.mp4" % name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def pull_rec(p, name):
    try:
        p.wait(timeout=60)
    except subprocess.TimeoutExpired:
        p.kill()
    time.sleep(1.5)
    adb("pull", "/sdcard/%s.mp4" % name, os.path.join(OUT, name + ".mp4"), t=60)
    ok = os.path.exists(os.path.join(OUT, name + ".mp4")) and os.path.getsize(os.path.join(OUT, name + ".mp4")) > 10000
    log("   registrazione", name, "salvata" if ok else "non riuscita")


def swipe(x, y0, y1, ms=700):
    adb("shell", "input", "swipe", str(x), str(y0), str(x), str(y1), str(ms), must=True)
    time.sleep(1.4)


def back(wait=1.5):
    adb("shell", "input", "keyevent", "4", must=True)
    time.sleep(wait)


def popups():
    for _ in range(3):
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


def anim(on):
    for k in ANIM:
        adb("shell", "settings", "put", "global", k, "1" if on else "0")


def is_card(ns=None):
    return bool(finds("^Liste e avviso di prezzo$", ns=ns))


def grid_on():
    # dal 13 dicembre 2026 (Fase 1.2) c'è solo la griglia: niente da scegliere
    g = finds("^Vista a immagini$")
    if g:
        tap_at(*mid(g[0]), 2)


MODES = ("Compatta", "Estesa", "Essenziale")


def mode_button(ns=None):
    # Fase 1.2: la scelta dei nomi è in ⋯ > Personalizzazione (niente più pulsante «Aa ▾» nella griglia). Si apre la
    # pagina, si legge la voce scelta e si torna indietro.
    open_url("personalizzazione", 3)
    ns = nodes()
    cur = next((m for m in MODES for n in ns if n["ck"] and n["d"].startswith(m + ".")), "")
    back(1.5)
    return (True if cur else None, cur)


def name_nodes(tag, pats):
    # nome di ciascuna carta (solo testo) e altezza della sua fascia, per vedere se cambia mentre scorre
    ns = nodes()
    res = {}
    for p in pats:
        h = finds(p, 0.08, 0.92, ns=ns, text=True)
        if h:
            res[p] = h[0]["b"]
    MIS["nodi"][tag] = {k: list(v) for k, v in res.items()}
    log("   nomi (%s):" % tag, "; ".join("%s %s h=%d" % (k, v, v[3] - v[1]) for k, v in res.items()) or "nessuno")
    return res, ns


def set_mode(label):
    open_url("personalizzazione", 3)
    shot("g_menu_%s" % label.lower())
    opt = finds("^" + label + "$", text=True)
    if not opt:
        check("voce «%s» in Personalizzazione" % label, False)
        back()
        return False
    tap_at(*mid(opt[0]), 1.8)
    back(1.5)
    _, now = mode_button()
    check("modalità scelta: " + label, now == label, "pulsante: " + (now or "non trovato"))
    return now == label


def coll_counts(tag):
    open_url("collezione", 5)
    ns = nodes()
    txt = [n["t"] for n in sorted(ns, key=lambda n: (n["b"][1] // 20, n["b"][0])) if n["t"]]
    shot("g_coll_" + tag)
    out = {}
    # il numero sta sotto la sua etichetta, nella stessa colonna (13 dicembre 2026: leggendo in ordine di riga si
    # prendeva il numero del riquadro accanto)
    for lab in ("Versioni diverse", "Copie totali", "Codici diversi", "Con doppioni"):
        l = [n for n in ns if n["t"] == lab]
        if not l:
            continue
        x0, y0, x1, y1 = l[0]["b"]
        v = [n for n in ns if n["t"] and n["b"][1] >= y1 - 4 and n["b"][1] < y1 + 160 and abs(n["b"][0] - x0) < 30 and re.match(r"^[\d.]+", n["t"])]
        v.sort(key=lambda n: n["b"][1])
        out[lab] = int(re.match(r"^([\d.]+)", v[0]["t"]).group(1).replace(".", "")) if v else None
    i = next((j for j, t in enumerate(txt) if t.startswith("Tamer Goods Set Angewomon")), -1)
    out["PB14"] = next((t for t in txt[i + 1 : i + 6] if re.search(r"^\d+/\d+$", t)), None) if i >= 0 else None
    log("   collezione (%s):" % tag, out)
    return out


def plus_find(code_pat):
    # scorre la pagina del prodotto finché il + della carta è in vista (le carte sono sotto i dettagli del prodotto)
    for k in range(6):
        ns = nodes()
        p = plus_under(code_pat, ns)
        if p:
            return p
        if k == 0:
            json.dump(ns, open(os.path.join(OUT, "griglia_nodi_%s.json" % re.sub(r"\W", "", code_pat)), "w"), indent=0)
        swipe(W // 2, int(H * 0.75), int(H * 0.45))
    return None


def plus_under(code_pat, ns):
    # pulsante «Una in più» della carta il cui codice corrisponde (stessa colonna, subito sotto). Il codice è nella
    # descrizione dell'intera carta (i testi semplici della cella non sono voci a sé per Android)
    c = [n for n in finds(code_pat, 0.0, 1.0, ns=ns) if n["d"]]
    if not c:
        return None
    x0, y0, x1, _ = c[0]["b"]
    ps = [n for n in finds("^Una in più", 0.08, 0.95, ns=ns) if n["b"][1] >= y0 and n["b"][0] < x1 and n["b"][2] > x0 and not n["d"].startswith(c[0]["d"][:12])]
    return min(ps, key=lambda n: n["b"][1]) if ps else None


def prep():
    # finestra "Pixel Launcher isn't responding" all'accensione dell'emulatore (13 dicembre 2026: copriva tutte le foto)
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("shell", "am", "force-stop", "com.google.android.apps.nexuslauncher")
    adb("shell", "input", "keyevent", "3")
    time.sleep(2)


def fresh():
    adb("shell", "pm", "clear", PKG)
    time.sleep(2)
    # niente richiesta del permesso delle notifiche (copre la pagina e ferma i movimenti)
    adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")


def series(prefix, n):
    for i in range(n):
        shot("%s_%02d" % (prefix, i), quiet=True)


EX14 = "prodotto/ex14?q=ex14"
PATS = ["^VictoryGreymon", "^Barbamon"]

try:
    if "1" not in (adb("shell", "getprop", "ro.kernel.qemu") + adb("shell", "getprop", "ro.boot.qemu")):
        log("non è un emulatore: prova annullata")
        sys.exit(1)
    W, H = size()
    dens = adb("shell", "wm", "density")
    log("schermo", W, "x", H, "px ·", dens.strip().replace("\n", " "), "· versione", open("sha.txt").read().strip() if os.path.exists("sha.txt") else "")
    prep()
    adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
    adb("shell", "settings", "put", "system", "font_scale", "1.0")
    adb("shell", "cmd", "uimode", "night", "yes")
    fresh()

    # A) animazioni spente = "movimento ridotto" per Android. Qui uiautomator legge la pagina (con nomi che si muovono
    # non risponde: aspetta che lo schermo stia fermo). Compatta diventa due righe ferme.
    anim(False)
    launch(26)
    open_url(EX14, 5)
    grid_on()
    shot("g_a_ridotto_compatta")
    b, cur = mode_button()
    check("prima apertura: modalità Compatta", cur == "Compatta", cur or "pulsante non trovato")
    r, ns = name_nodes("ridotto", PATS)
    vg, bb = r.get("^VictoryGreymon"), r.get("^Barbamon")
    check("movimento ridotto: VictoryGreymon su due righe ferme, Barbamon su una", bool(vg and bb) and (vg[3] - vg[1]) > 1.6 * (bb[3] - bb[1]), "%s / %s" % (vg, bb))
    for label in ("Estesa", "Essenziale"):
        if set_mode(label):
            time.sleep(1)
            shot("g_a_%s" % label.lower())
            name_nodes(label.lower(), PATS)
    launch(16)
    open_url(EX14, 5)
    _, cur = mode_button()
    check("preferenza ricordata dopo la riapertura (Essenziale)", cur == "Essenziale", cur or "non trovata")
    ns = nodes()
    full = [n for n in ns if n["d"].startswith("VictoryGreymon/Dramon Breaker") or n["t"].startswith("VictoryGreymon/Dramon Breaker")]
    check("Essenziale: nome completo per il lettore di schermo", bool(full), (full[0]["d"] or full[0]["t"]) if full else "non trovato")
    r, _ = name_nodes("essenziale_riaperta", PATS)
    MIS["fascia_nomi"] = {k: list(v) for k, v in r.items()}

    # tocchi nella cella: cuore, +, −, tieni premuto, numero scritto: la scheda della carta non deve aprirsi
    hs = finds("^Aggiungi alle preferite$", 0.1, 0.9)
    if hs:
        tap_at(*mid(hs[0]), 1.2)
        check("cuore: la scheda non si apre", not is_card())
        tap("^Chiudi$", wait=0.8)
    pl = finds("^Una in più", 0.1, 0.95)
    if pl:
        for _ in range(3):
            tap_at(*mid(pl[0]), 0.4)
        time.sleep(1)
        check("tre tocchi su +: la scheda non si apre", not is_card())
        x, y = mid(pl[0])
        adb("shell", "input", "swipe", str(x), str(y), str(x), str(y), "900", must=True)
        time.sleep(1.2)
        check("+ tenuto premuto: la scheda non si apre", not is_card())
        mi = finds("^Una in meno", 0.1, 0.95)
        if mi:
            for _ in range(2):
                tap_at(*mid(mi[0]), 0.4)
            time.sleep(1)
            check("tocchi su −: la scheda non si apre", not is_card())
        nb = finds("^Scrivi il numero di copie$", 0.1, 0.95)
        if nb:
            tap_at(*mid(nb[0]), 1.5)
            shot("g_a_numero")
            check("tocco sul numero: la scheda non si apre", not is_card())
            adb("shell", "input", "keyevent", "66")  # Invio: conferma il numero (con Indietro restava in modifica)
            time.sleep(1.2)
            if is_card():
                back(1.5)
            c = finds(r"^\d+ carte$", 0.0, 0.3)
            if c:
                tap_at(*mid(c[0]), 1.2)  # tocco neutro: il numero smette di essere in modifica
    else:
        check("pulsanti + nella griglia", False)
    shot("g_a_tocchi_fine")
    # tocco sull'immagine: la scheda si apre (controllo che il tocco arrivi)
    im = finds("^VictoryGreymon", 0.1, 0.9, text=True)  # il nome (non la descrizione dell'intera carta)
    if im:
        x0, y0, x1, y1 = im[0]["b"]
        # al centro dell'illustrazione, sopra il nome; se il numero era ancora in modifica il primo tocco lo chiude
        tap_at((x0 + x1) // 2, y0 - int((x1 - x0) * 0.6), 3)
        if not is_card():
            log("   primo tocco sull'immagine senza scheda (numero ancora in modifica?): secondo tocco")
            tap_at((x0 + x1) // 2, y0 - int((x1 - x0) * 0.6), 3)
        check("tocco sull'immagine: la scheda si apre", is_card())
        shot("g_a_scheda")
        back(2.5)
    set_mode("Compatta")

    # B) animazioni accese: Compatta si muove. Solo foto e registrazioni (uiautomator non legge pagine in movimento).
    fresh()
    anim(True)
    launch(24)
    open_url(EX14, 0.3)
    rec = record("g_compatta_ex14", 16)
    MIS["apertura_compatta"] = round(time.time() - T0, 2)
    series("g_c", 14)
    pull_rec(rec, "g_compatta_ex14")
    # gesto verticale durante il movimento: il nome deve fermarsi e ripartire da capo dopo la pausa
    rec = record("g_compatta_gesto", 16)
    time.sleep(4.5)
    MIS["gesto_inizio"] = round(time.time() - T0, 2)
    swipe(W // 2, int(H * 0.75), int(H * 0.5), 900)
    swipe(W // 2, int(H * 0.5), int(H * 0.75), 900)
    MIS["gesto_fine"] = round(time.time() - T0, 2)
    series("g_gesto", 6)
    pull_rec(rec, "g_compatta_gesto")
    # ritorno da una carta (tocco sull'immagine in alto a sinistra) e app in secondo piano
    tap_at(int(W * 0.25), int(H * 0.38), 3)
    shot("g_b_scheda")
    back(2)
    series("g_ritorno", 5)
    adb("shell", "input", "keyevent", "3")
    time.sleep(3)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(1)
    series("g_primo_piano", 5)
    for path, tag in (("prodotto/bt17?q=BT17-077", "ace_bt17"), ("prodotto/pb14", "varianti_pb14"), ("carte?q=EX14", "ricerca_ex14"), ("collezione", "collezione")):
        open_url(path, 1)
        time.sleep(2.5)
        shot("g_b_" + tag + "_a")
        time.sleep(3)
        shot("g_b_" + tag + "_b")
    adb("shell", "cmd", "uimode", "night", "no")
    launch(16)
    open_url(EX14, 3)
    series("g_chiaro", 4)
    adb("shell", "cmd", "uimode", "night", "yes")
    adb("shell", "settings", "put", "system", "font_scale", "1.3")
    launch(16)
    open_url(EX14, 5)
    shot("g_b_testo130")
    adb("shell", "settings", "put", "system", "font_scale", "1.0")

    # C) conteggi con il profilo PB14 (animazioni spente per leggere la pagina; carte aggiunte con i pulsanti dell'app)
    anim(False)
    fresh()
    launch(20)
    open_url("prodotto/pb14", 5)
    grid_on()
    p = plus_find("ST10-05")
    if not p:
        shot("g_c_pb14_senza_piu")
        raise Gone("PB14: + di Angewomon non trovato")
    tap_at(*mid(p), 1.5)
    c1 = coll_counts("1_angewomon")
    check("Angewomon PB14: 1 copia, 1 versione, 1 codice", (c1.get("Copie totali"), c1.get("Versioni diverse"), c1.get("Codici diversi")) == (1, 1, 1), str(c1))
    check("PB14 a 1/2", c1.get("PB14") == "1/2", str(c1.get("PB14")))
    open_url("prodotto/pb14", 5)
    p = plus_find("ST10-12")
    if p:
        tap_at(*mid(p), 1.5)
    c2 = coll_counts("2_ladydevimon")
    check("con LadyDevimon PB14: 2 copie, 2 versioni, PB14 2/2", (c2.get("Copie totali"), c2.get("Versioni diverse"), c2.get("PB14")) == (2, 2, "2/2"), str(c2))
    open_url("prodotto/pb14", 5)
    p = plus_find("ST10-05")
    if p:
        tap_at(*mid(p), 1.5)
    c3 = coll_counts("3_copia_in_piu")
    check("copia in più della stessa stampa: solo le copie salgono", (c3.get("Copie totali"), c3.get("Versioni diverse"), c3.get("Codici diversi")) == (3, 2, 2), str(c3))
    open_url("prodotto/st10?q=ST10-05", 5)
    grid_on()
    p = plus_find("ST10-05")
    if p:
        tap_at(*mid(p), 1.5)
    shot("g_c_st10_regular")
    c4 = coll_counts("4_altra_illustrazione")
    check("altra illustrazione dello stesso codice: versioni +1, codici invariati", (c4.get("Copie totali"), c4.get("Versioni diverse"), c4.get("Codici diversi")) == (4, 3, 2), str(c4))
    log("fine")
    ESITO = 1 if FAILS else 0
except Gone as e:
    log("FERMATA: " + str(e))
    log("   emulatore ancora raggiungibile:", alive())
    ESITO = 2
finally:
    STOP = True
    try:
        anim(False)
        adb("shell", "settings", "put", "system", "font_scale", "1.0")
    except Exception:
        pass
    json.dump(MIS, open(os.path.join(OUT, "griglia_misure.json"), "w"), indent=1)
    time.sleep(2)
    LC.terminate()
log("ESITO:", {0: "completa, controlli OK", 1: "completa con controlli non superati: " + "; ".join(FAILS), 2: "INTERROTTA (incompleta)"}[ESITO])
LOG.close()
sys.exit(ESITO)
