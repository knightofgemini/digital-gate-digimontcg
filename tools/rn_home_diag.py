# Diagnosi della Home sull'emulatore (13 dicembre 2026, Fase 1.1, documento 03 del pacchetto dell'utente).
# Solo misure e registrazioni, nessuna modifica all'app. Profilo vuoto: con il profilo pieno l'emulatore si blocca
# scorrendo la Home (limite noto, vedi CLAUDE.md); lo scorrimento con il profilo pieno si verifica sul telefono.
# L'emulatore non ha scheda grafica: i tempi dei fotogrammi servono a confrontare i gesti tra loro, non a dire se il
# telefono è fluido.
# Misure: avvio (am start -W, tre volte), fotogrammi (dumpsys gfxinfo) con la Home ferma e il banner in vista, trascinamento
# verticale dal banner, scorrimento laterale, gesto diagonale, cambi automatici e passaggio dall'ultimo banner al primo
# (registrazione), blocco schermo e ritorno, barra di stato (foto in alto).
# Solo per l'emulatore (pm clear). Esito: 0 completa; 2 interrotta.
# Uso: python3 tools/rn_home_diag.py OUT
import json, os, re, subprocess, sys, threading, time

OUT = sys.argv[1]
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, "home_esito.txt"), "w")
RES = {"avvio_ms": [], "fotogrammi": {}, "schede": []}
ANIM = ("animator_duration_scale", "transition_animation_scale", "window_animation_scale")


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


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
    with open(os.path.join(OUT, "home_host_stato.txt"), "w") as f:
        while not STOP:
            ps = subprocess.run("ps -eo pid,stat,rss,%cpu,etimes,comm | grep -E 'qemu|emulator' | grep -v grep", shell=True, capture_output=True, text=True).stdout
            f.write(time.strftime("%H:%M:%S") + "\n" + (ps or "NESSUN PROCESSO DELL'EMULATORE\n") + "\n")
            f.flush()
            time.sleep(3)


threading.Thread(target=host_watch, daemon=True).start()
LC = subprocess.Popen(["adb", "logcat", "-v", "time"], stdout=open(os.path.join(OUT, "home_logcat.txt"), "w"), stderr=subprocess.DEVNULL)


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
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
        if b:
            out.append({"t": t.group(1) if t else "", "d": d.group(1) if d else "", "b": tuple(map(int, b.groups()))})
    return out


def finds(pat, ns=None):
    return [n for n in (ns if ns is not None else nodes()) if (re.search(pat, n["t"]) or re.search(pat, n["d"])) and n["b"][3] > n["b"][1]]


def mid(n):
    return (n["b"][0] + n["b"][2]) // 2, (n["b"][1] + n["b"][3]) // 2


def tap(pat, wait=1.5):
    h = finds(pat)
    if h:
        adb("shell", "input", "tap", *map(str, mid(h[0])), must=True)
        time.sleep(wait)
    return bool(h)


T0 = time.time()


def shot(name):
    try:
        png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=40).stdout
    except subprocess.TimeoutExpired:
        png = b""
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(png)
    ok = png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 20000
    log("   foto", name, "valida" if ok else "NON VALIDA")
    if not ok:
        raise Gone("foto %s non valida" % name)


def record(name, secs):
    adb("shell", "rm", "-f", "/sdcard/%s.mp4" % name)
    return subprocess.Popen(["adb", "shell", "screenrecord", "--time-limit", str(secs), "--bit-rate", "4000000", "/sdcard/%s.mp4" % name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def pull_rec(p, name):
    try:
        p.wait(timeout=200)
    except subprocess.TimeoutExpired:
        p.kill()
    time.sleep(1.5)
    adb("pull", "/sdcard/%s.mp4" % name, os.path.join(OUT, name + ".mp4"), t=90)
    log("   registrazione", name, "salvata" if os.path.exists(os.path.join(OUT, name + ".mp4")) else "non riuscita")


def gfx_reset():
    adb("shell", "dumpsys", "gfxinfo", PKG, "reset")


def gfx(name, secs):
    o = adb("shell", "dumpsys", "gfxinfo", PKG)
    with open(os.path.join(OUT, "home_gfxinfo_%s.txt" % name), "w") as f:
        f.write(o)
    r = {"secondi": round(secs, 1)}
    for key, pat in (("fotogrammi", r"Total frames rendered: (\d+)"), ("lenti", r"Janky frames: (\d+)"), ("p50_ms", r"50th percentile: (\d+)ms"), ("p90_ms", r"90th percentile: (\d+)ms"), ("p95_ms", r"95th percentile: (\d+)ms"), ("p99_ms", r"99th percentile: (\d+)ms")):
        m = re.search(pat, o)
        r[key] = int(m.group(1)) if m else None
    if r.get("fotogrammi") and secs:
        r["al_secondo"] = round(r["fotogrammi"] / secs, 1)
    RES["fotogrammi"][name] = r
    log("   fotogrammi · %s:" % name, r)
    return r


def measure(name, fn, settle=1.0):
    gfx_reset()
    t = time.time()
    fn()
    time.sleep(settle)
    if not alive():
        raise Gone("emulatore non risponde dopo: " + name)
    return gfx(name, time.time() - t)


def swipe(x0, y0, x1, y1, ms):
    adb("shell", "input", "swipe", str(x0), str(y0), str(x1), str(y1), str(ms), must=True)


def slide_idx(ns=None):
    h = finds(r"^Scheda \d+ di \d+$", ns)
    if not h:
        return None
    m = re.match(r"Scheda (\d+) di (\d+)", h[0]["d"] or h[0]["t"])
    return int(m.group(1)), int(m.group(2))


def launch(wait=16):
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    comp = [l for l in adb("shell", "cmd", "package", "resolve-activity", "--brief", PKG).split() if "/" in l]
    o = adb("shell", "am", "start", "-W", "-n", comp[-1] if comp else PKG + "/.MainActivity", t=90)
    m = re.search(r"TotalTime: (\d+)", o)
    time.sleep(wait)
    for _ in range(3):
        if not tap("^(Don.t allow|Allow|Non consentire|Consenti)$", 2):
            break
    if finds("^Carte nuove"):
        tap("^Chiudi$", 2)
    return int(m.group(1)) if m else None


try:
    if "1" not in (adb("shell", "getprop", "ro.kernel.qemu") + adb("shell", "getprop", "ro.boot.qemu")):
        log("non è un emulatore: diagnosi annullata")
        sys.exit(1)
    W, H = size()
    log("schermo", W, "x", H, "px ·", adb("shell", "wm", "density").strip().replace("\n", " "), "· versione", open("sha.txt").read().strip() if os.path.exists("sha.txt") else "")
    log("ritaglio del display:", re.findall(r"(?:DisplayCutout|cutout)[^\n]{0,160}", adb("shell", "dumpsys", "display"))[:2])
    # finestra "Pixel Launcher isn't responding" all'accensione dell'emulatore e richiesta delle notifiche: coprivano la Home
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("shell", "am", "force-stop", "com.google.android.apps.nexuslauncher")
    adb("shell", "input", "keyevent", "3")
    adb("shell", "cmd", "uimode", "night", "yes")
    adb("shell", "pm", "clear", PKG)
    time.sleep(2)
    adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
    for k in ANIM:
        adb("shell", "settings", "put", "global", k, "1")
    # 1) avvio: il primo dopo pm clear recupera i dati della vecchia app e salva la cache; poi due avvii a freddo
    for i in range(3):
        ms = launch(20 if i == 0 else 14)
        RES["avvio_ms"].append(ms)
        log("   avvio %d: %s ms (am start -W, fino al primo disegno)" % (i + 1, ms))
    shot("h00_avvio")
    ns = nodes()
    log("   sezioni in vista:", [n["t"] for n in ns if n["t"] in ("Ultimi spoiler", "Usciti di recente", "All'orizzonte", "Set da completare", "Riprendi il mazzo", "Deckbuilding", "Inizia la collezione")])
    si = slide_idx(ns)
    log("   banner:", si)

    # 2) Home ferma con il banner in vista (capsula che avanza a passi di 250 ms)
    measure("ferma_banner_10s", lambda: time.sleep(10), 0)
    # 3) trascinamento verticale partendo dal banner, e ritorno
    measure("trascinamento_dal_banner", lambda: (swipe(W // 2, int(H * 0.35), W // 2, int(H * 0.12), 600), time.sleep(1.2), swipe(W // 2, int(H * 0.2), W // 2, int(H * 0.6), 600)))
    shot("h10_dopo_trascinamento")
    # 4) Home ferma con il banner fuori vista (la capsula si ferma sopra 320 dp di scorrimento)
    swipe(W // 2, int(H * 0.8), W // 2, int(H * 0.2), 600)
    time.sleep(1.5)
    measure("ferma_banner_fuori_vista_10s", lambda: time.sleep(10), 0)
    shot("h11_fuori_vista")
    for _ in range(3):
        swipe(W // 2, int(H * 0.3), W // 2, int(H * 0.9), 250)
        time.sleep(0.6)
    time.sleep(1.5)
    # 5) scorrimento laterale del banner e gesto diagonale
    y = int(H * 0.28)
    measure("scorrimento_laterale", lambda: swipe(int(W * 0.85), y, int(W * 0.15), y, 350))
    log("   banner dopo lo scorrimento:", slide_idx())
    measure("gesto_diagonale", lambda: swipe(int(W * 0.8), int(H * 0.32), int(W * 0.3), int(H * 0.16), 450))
    shot("h12_dopo_diagonale")
    for _ in range(3):
        swipe(W // 2, int(H * 0.3), W // 2, int(H * 0.9), 250)
        time.sleep(0.6)

    # 6) cambi automatici: registrazione lunga e posizione del banner a intervalli (dall'ultimo al primo compreso)
    si = slide_idx()
    n = si[1] if si else 5
    secs = min(170, 5.6 * (n + 1) + 8)
    rec = record("h_cambi_automatici", int(secs))
    gfx_reset()
    t = time.time()
    # la posizione del banner si legge poi dalla registrazione (uiautomator non legge di sicuro una pagina in movimento)
    while time.time() - t < secs - 2:
        time.sleep(0.5)
    gfx("cambi_automatici_%ds" % int(secs), time.time() - t)
    pull_rec(rec, "h_cambi_automatici")
    log("   posizione del banner nel tempo:", RES["schede"])
    # passaggio dall'ultimo al primo: foto ravvicinate quando la capsula dell'ultimo è quasi piena
    # una seconda registrazione lunga, per avere di sicuro almeno un passaggio dall'ultimo al primo
    rec = record("h_ultimo_al_primo", int(secs))
    time.sleep(secs + 1)
    pull_rec(rec, "h_ultimo_al_primo")

    # 7) blocco dello schermo e ritorno in primo piano
    # (la posizione del banner si legge dalle registrazioni prima e dopo)
    rec = record("h_prima_del_blocco", 4)
    time.sleep(4.5)
    pull_rec(rec, "h_prima_del_blocco")
    adb("shell", "input", "keyevent", "26")
    time.sleep(8)
    adb("shell", "input", "keyevent", "224")
    time.sleep(0.5)
    adb("shell", "wm", "dismiss-keyguard")
    rec = record("h_dopo_il_blocco", 16)
    time.sleep(16.5)
    pull_rec(rec, "h_dopo_il_blocco")
    shot("h20_dopo_blocco")
    # 8) barra di stato: foto in alto con tema scuro e chiaro
    shot("h30_barra_stato_scuro")
    adb("shell", "cmd", "uimode", "night", "no")
    time.sleep(4)
    shot("h31_barra_stato_chiaro")
    adb("shell", "cmd", "uimode", "night", "yes")
    log("fine")
    ESITO = 0
except Gone as e:
    log("FERMATA: " + str(e))
    log("   emulatore ancora raggiungibile:", alive())
    ESITO = 2
finally:
    STOP = True
    try:
        for k in ANIM:
            adb("shell", "settings", "put", "global", k, "0")
    except Exception:
        pass
    json.dump(RES, open(os.path.join(OUT, "home_misure.json"), "w"), indent=1)
    time.sleep(2)
    LC.terminate()
log("ESITO:", {0: "completa", 2: "INTERROTTA (incompleta)"}[ESITO])
LOG.close()
sys.exit(ESITO)
