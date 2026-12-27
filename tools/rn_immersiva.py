# Prova del redesign immersivo (Fasi 1.1 e 2, 13 dicembre 2026) sull'emulatore di prova-emulatore.yml ("immersiva").
# Stesso emulatore e stesso profilo (vuoto) per "prima" (app di base_immersiva) e "dopo" (questo ramo).
# Foto e registrazioni: Home (carosello, scorrimento, giro completo fino al ritorno alla prima scheda, ritorno dal
# sottofondo), griglia con nomi lunghi, movimento ridotto, schermo stretto; solo "dopo": le tre personalizzazioni della
# Home e il tema chiaro. Misure con dumpsys gfxinfo: sull'emulatore senza scheda grafica servono solo a confrontare prima e
# dopo fra loro, non a dire se il telefono è fluido (vedi le note "Home leggera" in CLAUDE.md).
# Solo emulatore (cancella i dati dell'app con pm clear). Esito: 0 completa; 1 controlli non superati; 2 interrotta.
# Uso: python3 tools/rn_immersiva.py OUT prima|dopo [parti]   parti = preset,home,griglia,ridotto,stretto (vuoto = tutte)
# L'emulatore senza scheda grafica a volte si chiude dopo molti gesti e registrazioni: le parti più importanti per
# prime (personalizzazioni), le altre si possono lanciare a parte.
import json, os, re, subprocess, sys, time

OUT = sys.argv[1]
V = sys.argv[2] if len(sys.argv) > 2 else "dopo"
PARTI = set(p for p in (sys.argv[3] if len(sys.argv) > 3 else "").split(",") if p) or {"preset", "home", "griglia", "ridotto", "stretto"}
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, V + "_esito.txt"), "w")
# registro Android continuo (errori dell'app, blocchi dell'emulatore)
LC = subprocess.Popen(["adb", "logcat", "-v", "time", "*:W"], stdout=open(os.path.join(OUT, V + "_logcat.txt"), "w"), stderr=subprocess.DEVNULL)
RES = {"variante": V, "fotogrammi": {}, "controlli": {}}
FAILS = []
ANIM = ("animator_duration_scale", "transition_animation_scale", "window_animation_scale")


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def check(name, ok, info=""):
    RES["controlli"][name] = ok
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


def size():
    o = adb("shell", "wm", "size", must=True)
    m = re.search(r"Override size: (\d+)x(\d+)", o) or re.search(r"(\d+)x(\d+)", o)
    return int(m.group(1)), int(m.group(2))


def density():
    o = adb("shell", "wm", "density")
    m = re.search(r"Override density: (\d+)", o) or re.search(r"(\d+)", o)
    return int(m.group(1)) / 160 if m else 2.625


def nodes():
    xml = ""
    for _ in range(3):
        adb("shell", "rm", "-f", "/sdcard/ui.xml")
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
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
        if b:
            out.append({"t": t.group(1) if t else "", "d": d.group(1) if d else "", "b": tuple(map(int, b.groups())), "ck": ' checked="true"' in s})
    return out


def finds(pat, ns=None):
    hits = [n for n in (ns if ns is not None else nodes()) if (re.search(pat, n["t"]) or re.search(pat, n["d"])) and n["b"][3] > n["b"][1]]
    return sorted(hits, key=lambda n: (n["b"][1] // 40, n["b"][0]))


def mid(n):
    return (n["b"][0] + n["b"][2]) // 2, (n["b"][1] + n["b"][3]) // 2


def tap_at(x, y, wait=1.5):
    adb("shell", "input", "tap", str(x), str(y), must=True)
    time.sleep(wait)


def tap(pat, wait=1.5):
    h = finds(pat)
    if not h:
        log("   non trovato:", pat)
        return None
    tap_at(*mid(h[0]), wait)
    return h[0]


def shot(name):
    try:
        png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=40).stdout
    except subprocess.TimeoutExpired:
        png = b""
    with open(os.path.join(OUT, V + "_" + name + ".png"), "wb") as f:
        f.write(png)
    ok = png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 20000
    log("   foto", V + "_" + name, "valida" if ok else "NON VALIDA (%d byte)" % len(png))
    if not ok:
        raise Gone("foto %s non valida" % name)


def record(name, secs, rate="3000000"):
    adb("shell", "rm", "-f", "/sdcard/%s.mp4" % name)
    return subprocess.Popen(["adb", "shell", "screenrecord", "--time-limit", str(secs), "--bit-rate", rate, "/sdcard/%s.mp4" % name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def pull_rec(p, name):
    try:
        p.wait(timeout=200)
    except subprocess.TimeoutExpired:
        p.kill()
    time.sleep(1.5)
    dst = os.path.join(OUT, V + "_" + name + ".mp4")
    adb("pull", "/sdcard/%s.mp4" % name, dst, t=90)
    log("   registrazione", V + "_" + name, "salvata" if os.path.exists(dst) and os.path.getsize(dst) > 10000 else "non riuscita")


def gfx_reset():
    adb("shell", "dumpsys", "gfxinfo", PKG, "reset")


def gfx(name, secs):
    o = adb("shell", "dumpsys", "gfxinfo", PKG)
    with open(os.path.join(OUT, V + "_gfxinfo_" + name + ".txt"), "w") as f:
        f.write(o)
    r = {"secondi": round(secs, 1)}
    for key, pat in (("fotogrammi", r"Total frames rendered: (\d+)"), ("lenti", r"Janky frames: (\d+)"), ("p50_ms", r"50th percentile: (\d+)ms"), ("p90_ms", r"90th percentile: (\d+)ms"), ("p99_ms", r"99th percentile: (\d+)ms")):
        m = re.search(pat, o)
        r[key] = int(m.group(1)) if m else None
    if r.get("fotogrammi") and secs:
        r["al_secondo"] = round(r["fotogrammi"] / secs, 1)
    RES["fotogrammi"][name] = r
    log("   fotogrammi · %s:" % name, r)


def measure(name, fn, settle=1.0):
    gfx_reset()
    t = time.time()
    fn()
    time.sleep(settle)
    if not alive():
        raise Gone("emulatore non risponde dopo: " + name)
    gfx(name, time.time() - t)


def swipe(x0, y0, x1, y1, ms=500):
    adb("shell", "input", "swipe", str(x0), str(y0), str(x1), str(y1), str(ms), must=True)


def anim(on):
    for k in ANIM:
        adb("shell", "settings", "put", "global", k, "1" if on else "0")


def popups():
    for _ in range(3):
        if not tap("^(Don.t allow|Allow|Non consentire|Consenti)$", wait=2):
            break
    if finds("^Carte nuove"):
        tap("^Chiudi$", wait=2)


def launch(wait=16):
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    comp = [l for l in adb("shell", "cmd", "package", "resolve-activity", "--brief", PKG).split() if "/" in l]
    o = adb("shell", "am", "start", "-W", "-n", comp[-1] if comp else PKG + "/.MainActivity", t=90)
    m = re.search(r"TotalTime: (\d+)", o)
    time.sleep(wait)
    return int(m.group(1)) if m else None


def open_url(path, wait=6):
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "'digitalgate://" + path + "'", PKG, must=True)
    time.sleep(wait)


def dp(v):
    return int(round(v * D))


def set_preset(label):
    # pagina statica: le scritte si leggono anche con le animazioni accese
    open_url("personalizzazione", 5)
    h = tap("^" + label + r"\. ", 2)
    ok = bool(h) and any(n["ck"] for n in finds("^" + label + r"\. "))
    check("personalizzazione " + label + " scelta", ok)
    # Home riaperta da capo (app chiusa e riaperta): la scelta deve restare salvata, e l'emulatore senza scheda grafica
    # non deve ridisegnare la Home piena mentre cambia forma
    launch(14)


try:
    if "1" not in (adb("shell", "getprop", "ro.kernel.qemu") + adb("shell", "getprop", "ro.boot.qemu")):
        log("non è un emulatore: prova annullata")
        sys.exit(1)
    W, H = size()
    D = density()
    log("variante", V, "schermo", W, "x", H, "densità", D)
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("shell", "am", "force-stop", "com.google.android.apps.nexuslauncher")
    adb("shell", "pm", "clear", PKG)
    adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
    # prima apertura (recupero dati, intro): animazioni spente per leggere e chiudere gli avvisi
    anim(False)
    launch(20)
    popups()
    anim(True)
    t0 = launch(14)
    RES["avvio_ms"] = t0
    log("avvio a freddo (ms):", t0)
    shot("home_inizio")
    time.sleep(3.5)
    shot("home_3s")

    hero_y = dp(220)
    if "preset" in PARTI:
        if V == "dopo":
            open_url("", 5)
            for label, name in (("Galleria", "galleria"), ("Compatta", "compatta"), ("Immersiva", "immersiva")):
                set_preset(label)
                time.sleep(2.5)
                shot("preset_" + name)
                swipe(W // 2, int(H * 0.7), W // 2, int(H * 0.35), 450)
                time.sleep(1.5)
                shot("preset_" + name + "_sotto")
                swipe(W // 2, int(H * 0.3), W // 2, int(H * 0.85), 450)
                time.sleep(1.2)
            r = record("galleria_gesti", 12)
            set_preset("Galleria")
            swipe(int(W * 0.85), dp(260), int(W * 0.15), dp(260), 300)
            time.sleep(2)
            shot("preset_galleria_seconda")
            pull_rec(r, "galleria_gesti")
            set_preset("Immersiva")
            # campanella e tema chiaro: animazioni spente per leggere la pagina
            anim(False)
            time.sleep(1)
            b = finds("^Novità")
            check("campanella in Home", bool(b))
            if b:
                tap_at(*mid(b[0]), 2.5)
                shot("campanella")
                adb("shell", "input", "keyevent", "4")
                time.sleep(1.5)
            # l'altro tema (l'emulatore parte dal tema del sistema), poi si torna a quello di prima
            if tap("^Impostazioni$", 2) and tap("^Tema (chiaro|scuro)$", 2.5):
                anim(True)
                time.sleep(2)
                shot("immersiva_altro_tema")
                anim(False)
                if tap("^Impostazioni$", 2):
                    tap("^Tema (chiaro|scuro)$", 2)
            anim(True)

    if "home" in PARTI:
        open_url("", 5)
        # carosello: 20 s (almeno due passaggi automatici da 7 s), poi un giro completo fino al ritorno alla prima scheda
        r = record("carosello", 20)
        measure("home_ferma_banner", lambda: time.sleep(10))
        pull_rec(r, "carosello")
        r = record("giro_completo", 50, "2000000")
        time.sleep(51)
        pull_rec(r, "giro_completo")

        # dito sul banner: scheda dopo, scheda prima, poi trascinamento verticale partendo dal banner
        r = record("gesti_banner", 16)
        measure("banner_laterale", lambda: (swipe(int(W * 0.85), hero_y, int(W * 0.15), hero_y, 300), time.sleep(1.5), swipe(int(W * 0.15), hero_y, int(W * 0.85), hero_y, 300), time.sleep(1.5)))
        measure("verticale_dal_banner", lambda: (swipe(W // 2, hero_y + dp(120), W // 2, hero_y - dp(120), 400), time.sleep(1.2), swipe(W // 2, hero_y - dp(60), W // 2, hero_y + dp(260), 400), time.sleep(1.2)))
        measure("diagonale", lambda: (swipe(int(W * 0.7), hero_y + dp(60), int(W * 0.3), hero_y - dp(40), 350), time.sleep(1.5)))
        pull_rec(r, "gesti_banner")

        # scorrimento della pagina (registrazione breve) e foto della pagina scorsa
        r = record("scorrimento", 14)
        measure("scorrimento_giu", lambda: [swipe(W // 2, int(H * 0.78), W // 2, int(H * 0.28), 450) or time.sleep(1.1) for _ in range(3)])
        shot("home_scorsa")
        measure("home_ferma_fuori_vista", lambda: time.sleep(6))
        measure("scorrimento_su", lambda: [swipe(W // 2, int(H * 0.3), W // 2, int(H * 0.8), 450) or time.sleep(1.1) for _ in range(4)])
        pull_rec(r, "scorrimento")
        shot("home_ritorno_in_cima")

        # sottofondo: tasto Home per 10 s, poi di nuovo l'app (il carosello non deve essere andato avanti)
        shot("prima_del_sottofondo")
        adb("shell", "input", "keyevent", "3")
        time.sleep(10)
        adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
        time.sleep(0.8)
        shot("ritorno_dal_sottofondo")

    if "griglia" in PARTI:
        # griglia con nomi lunghi e prezzi (BT14: nomi lunghi, prezzi Cardmarket e CardTrader)
        open_url("prodotto/bt14", 7)
        swipe(W // 2, int(H * 0.75), W // 2, int(H * 0.25), 500)
        time.sleep(1)
        swipe(W // 2, int(H * 0.6), W // 2, int(H * 0.4), 400)
        time.sleep(3.5)
        shot("griglia")
        r = record("griglia_nomi", 10)
        time.sleep(10.5)
        pull_rec(r, "griglia_nomi")
        measure("griglia_scorrimento", lambda: [swipe(W // 2, int(H * 0.78), W // 2, int(H * 0.3), 450) or time.sleep(1.0) for _ in range(4)])
        shot("griglia_scorsa")

    # Fase 3 (16 dicembre 2026): Home Compatta + Galleria, Modifica Home, Prodotti, pagina del prodotto, Tutte/Possedute,
    # Ordina per. Animazioni spente: pagine ferme e scritte leggibili
    if "fase3" in PARTI:
        anim(False)
        open_url("", 5)
        shot("f3_home")
        for k in range(1, 5):
            swipe(W // 2, int(H * 0.78), W // 2, int(H * 0.3), 500)
            time.sleep(1.5)
            shot("f3_home_%d" % k)
        open_url("modifica-home", 5)
        shot("f3_modifica")
        open_url("prodotti", 6)
        shot("f3_prodotti")
        swipe(W // 2, int(H * 0.78), W // 2, int(H * 0.3), 500)
        time.sleep(1.5)
        shot("f3_prodotti_2")
        for code in ("bt24", "st20", "bt14"):
            open_url("prodotto/" + code, 7)
            shot("f3_" + code)
            swipe(W // 2, int(H * 0.75), W // 2, int(H * 0.35), 500)
            time.sleep(1.5)
            shot("f3_" + code + "_2")
        open_url("prodotto/bt24", 7)
        swipe(W // 2, int(H * 0.75), W // 2, int(H * 0.35), 500)
        time.sleep(1.5)
        check("uscita e prezzo", bool(tap("^Uscita e prezzo$", 2)))
        shot("f3_bt24_uscita")
        check("possedute nel prodotto", bool(tap("^Possedute$", 2)))
        swipe(W // 2, int(H * 0.75), W // 2, int(H * 0.4), 500)
        time.sleep(1.5)
        shot("f3_bt24_possedute")
        open_url("carte", 6)
        check("possedute in carte", bool(tap("^Possedute$", 2)))
        shot("f3_carte_possedute")
        if tap("Filtri", 2.5):
            swipe(W // 2, int(H * 0.8), W // 2, int(H * 0.5), 400)
            time.sleep(1.2)
            shot("f3_filtri")
        anim(True)

    # movimento ridotto (animazioni del telefono spente): banner fermo, nomi su due righe
    if "ridotto" in PARTI:
        anim(False)
        open_url("", 5)
        time.sleep(3)
        shot("home_movimento_ridotto")
        open_url("prodotto/bt14", 7)
        swipe(W // 2, int(H * 0.75), W // 2, int(H * 0.25), 500)
        time.sleep(2)
        shot("griglia_movimento_ridotto")
        anim(True)

    # schermo stretto (360 dp di larghezza)
    if "stretto" in PARTI:
        adb("shell", "wm", "density", str(int(W / 360 * 160)))
        time.sleep(3)
        launch(10)
        shot("home_stretto")
        open_url("prodotto/bt14", 7)
        swipe(W // 2, int(H * 0.75), W // 2, int(H * 0.25), 500)
        time.sleep(2)
        shot("griglia_stretta")
        adb("shell", "wm", "density", "reset")
        time.sleep(2)
    ESITO = 1 if FAILS else 0
except Gone as e:
    log("INTERROTTA:", e)
    ESITO = 2
finally:
    try:
        adb("shell", "wm", "density", "reset", t=15)
    except Gone:
        pass
    RES["esito"] = locals().get("ESITO", 2)
    with open(os.path.join(OUT, V + "_misure.json"), "w") as f:
        json.dump(RES, f, indent=1, ensure_ascii=False)
log("esito", RES["esito"], "controlli non superati:", FAILS)
LC.terminate()
sys.exit(RES["esito"])
