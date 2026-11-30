# Prova dello scorrimento della Home (29 novembre 2026, ramo home-virtualizzata: Home a elenco progressivo).
# Uso: python3 tools/rn_scroll.py OUT  (adb collegato, APK installato).
# 1) fluidità: 4 giri di scorrimento su e giù della Home, fotogrammi lenti (dumpsys gfxinfo) e CPU dei thread dell'app;
# 2) file orizzontali: In evidenza e Ultimi spoiler spostati di una scheda, poi Home fino in fondo e di nuovo in cima:
#    devono essere ancora sulla scheda scelta (niente ritorno alla prima). Prova anche col testo ingrandito (1,3),
#    che allunga la pagina. Scrive OUT/scroll.txt e le foto.
import os, re, subprocess, sys, time

OUT = sys.argv[1]
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, "scroll.txt"), "w")


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, text=True).stdout


def say(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


m = re.search(r"(\d+)x(\d+)", adb("shell", "wm", "size"))
W, H = int(m.group(1)), int(m.group(2))


def nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    xml = adb("shell", "cat", "/sdcard/ui.xml")
    out = []
    for n in re.finditer(r"<node [^>]*>", xml):
        s = n.group(0)
        t = re.search(r' text="([^"]*)"', s)
        d = re.search(r' content-desc="([^"]*)"', s)
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
        if b:
            out.append(((t.group(1) if t else ""), (d.group(1) if d else ""), tuple(map(int, b.groups()))))
    return out


def find(pat, ns=None):
    for t, d, b in ns if ns is not None else nodes():
        if re.search(pat, t) or re.search(pat, d):
            return t, d, b
    return None


def tap(pat):
    f = find(pat)
    if not f:
        return False
    x1, y1, x2, y2 = f[2]
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(2)
    return True


def shot(name):
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)


def pid():
    return adb("shell", "pidof", PKG).strip().split(" ")[0]


def threads(p):
    out = {}
    for tid in adb("shell", "ls", "/proc/%s/task" % p).split():
        s = adb("shell", "cat", "/proc/%s/task/%s/stat" % (p, tid))
        if ")" not in s:
            continue
        f = s[s.rfind(")") + 2:].split()
        out[tid] = (s[s.find("(") + 1:s.rfind(")")], int(f[11]) + int(f[12]))
    return out


def gfx():
    s = adb("shell", "dumpsys", "gfxinfo", PKG)
    r = {}
    for k in ("Total frames rendered", "Janky frames", "50th percentile", "90th percentile", "95th percentile", "99th percentile", "Number Slow UI thread", "Number Slow bitmap uploads", "Number Slow issue draw commands", "Number Frame deadline missed"):
        mm = re.search(re.escape(k) + r":\s*([^\n]+)", s)
        r[k] = mm.group(1).strip() if mm else "?"
    return r


def vswipe(up=True, ms=300):
    y0, y1 = int(H * 0.72), int(H * 0.30)
    if not up:
        y0, y1 = y1, y0
    adb("shell", "input", "swipe", str(W // 2), str(y0), str(W // 2), str(y1), str(ms))


def hswipe(y):
    adb("shell", "input", "swipe", str(int(W * 0.8)), str(y), str(int(W * 0.2)), str(y), "300")
    time.sleep(1.5)


def start(anim):
    for k in ("animator_duration_scale", "transition_animation_scale", "window_animation_scale"):
        adb("shell", "settings", "put", "global", k, anim)
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(15)
    for _ in range(3):
        if not tap("^(Don.t allow|Allow|Non consentire|Consenti)$"):
            break
    for _ in range(2):
        if not tap("^Chiudi$"):
            break
    time.sleep(20)
    for _ in range(3):
        if not tap(r"^(Wait|Attendi)$"):
            break
    home()


def home():
    # scheda Home della barra in basso (la più in basso tra le scritte "Home"): se un tocco dell'avvio ha aperto
    # un'altra pagina si torna sulla Home
    hs = [n for n in nodes() if n[0] == "Home"]
    if hs:
        x1, y1, x2, y2 = max(hs, key=lambda n: n[2][1])[2]
        adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
        time.sleep(3)


def top():
    for _ in range(14):
        vswipe(up=False, ms=200)
    time.sleep(2)


def bottom():
    for _ in range(14):
        vswipe(up=True, ms=200)
    time.sleep(2)


HERO = r"^(uscito di recente|nuovi spoiler|in arrivo): "
LINK = r"^[A-Z]{2,3}\d+\s*→$"


def hero_in_view(ns):
    # scheda di In evidenza più in vista (le altre si intravedono ai lati)
    hs = [n for n in ns if re.search(HERO, n[1])]
    if not hs:
        return None
    return max(hs, key=lambda n: min(n[2][2], W) - max(n[2][0], 0))


def state():
    ns = nodes()
    h = hero_in_view(ns)
    s = find(LINK, ns)
    return (h[1].split(",")[0] if h else "?"), ((s[0] or s[1]) if s else "?"), ns


def perf():
    start("1")
    shot("s0_home")
    say("pagina all'inizio:", "Home" if hero_in_view(nodes()) else "NON è la Home")
    p = pid()
    for g in range(1, 5):
        top()
        adb("shell", "dumpsys", "gfxinfo", PKG, "reset")
        t0 = threads(p)
        for _ in range(6):
            vswipe(up=True)
            time.sleep(0.8)
        for _ in range(6):
            vswipe(up=False)
            time.sleep(0.8)
        t1 = threads(p)
        r = gfx()
        cpu = {}
        for tid, (name, v) in t1.items():
            d = v - t0.get(tid, (name, v))[1]
            if d > 0:
                cpu[name] = cpu.get(name, 0) + d
        topc = sorted(cpu.items(), key=lambda x: -x[1])[:4]
        say("giro %d: fotogrammi %s, lenti %s, 50/90/95/99 %s/%s/%s/%s, UI lenta %s, immagini lente %s, disegno lento %s, CPU (tick) %s" % (
            g, r["Total frames rendered"], r["Janky frames"], r["50th percentile"], r["90th percentile"], r["95th percentile"], r["99th percentile"],
            r["Number Slow UI thread"], r["Number Slow bitmap uploads"], r["Number Slow issue draw commands"], ", ".join("%s %d" % x for x in topc)))
    # Home ferma in cima per 10 s: fotogrammi disegnati senza toccare niente
    top()
    time.sleep(3)
    adb("shell", "dumpsys", "gfxinfo", PKG, "reset")
    t0 = threads(p)
    time.sleep(10)
    t1 = threads(p)
    r = gfx()
    rt = sum(v - t0.get(tid, (n, v))[1] for tid, (n, v) in t1.items() if n == "RenderThread")
    say("ferma 10 s: fotogrammi %s, CPU disegno (tick) %d" % (r["Total frames rendered"], rt))
    mem = adb("shell", "dumpsys", "meminfo", PKG)
    for k in ("Graphics:", "Native Heap:", "TOTAL PSS:"):
        mm = re.search(re.escape(k) + r"\s+(\d+)", mem)
        say("memoria %s %s kB" % (k, mm.group(1) if mm else "?"))
    shot("s1_dopo_giri")


def keep(tag):
    # animazioni spente: In evidenza non passa da solo alla scheda dopo, così si vede solo l'effetto dello scorrimento
    start("0")
    top()
    h0, s0, ns = state()
    say("[%s] all'inizio: In evidenza %s, Ultimi spoiler %s" % (tag, h0, s0))
    d = hero_in_view(ns)
    if d:
        hswipe((d[2][1] + d[2][3]) // 2)
    sp = find(LINK, ns)
    if sp:
        hswipe(sp[2][3] + int(H * 0.09))
        hswipe(sp[2][3] + int(H * 0.09))
    h1, s1, _ = state()
    say("[%s] dopo lo spostamento: In evidenza %s, Ultimi spoiler %s" % (tag, h1, s1))
    shot("k_%s_1_spostati" % tag)
    bottom()
    shot("k_%s_2_fondo" % tag)
    time.sleep(3)
    top()
    h2, s2, _ = state()
    shot("k_%s_3_ritorno" % tag)
    ok = h2 == h1 and s2 == s1 and h1 != h0
    say("[%s] tornati in cima: In evidenza %s, Ultimi spoiler %s -> %s" % (tag, h2, s2, "OK, file rimaste dove erano" if ok else "ATTENZIONE: cambiate (o spostamento non riuscito)"))


try:
    perf()
    if os.environ.get("SOLO_PERF") == "1":
        raise SystemExit(0)
    keep("testo_normale")
    adb("shell", "settings", "put", "system", "font_scale", "1.3")
    keep("testo_grande")
finally:
    adb("shell", "settings", "put", "system", "font_scale", "1.0")
    LOG.close()
