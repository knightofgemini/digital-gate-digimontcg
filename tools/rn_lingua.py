# Prova della lingua dell'app sull'emulatore (27 dicembre 2026). Il telefono di prova è in inglese: con la scelta automatica l'app parte in
# inglese; si passa a Italiano e a English da Impostazioni > Lingua (l'app riparte) e si torna ad Automatica. Foto delle pagine nelle due
# lingue. La Home si apre per ultima: sull'emulatore può spegnerlo (limite noto, CLAUDE.md).
# Uso: python3 tools/rn_lingua.py OUT   Esito: 0 a posto, 1 controlli non superati.
import os, re, subprocess, sys, time

PLAY = bool(os.environ.get("PLAY"))  # versione Play Store (rn/scripts/play.js): codice interno e collegamenti suoi
OUT, PKG, SCH = sys.argv[1], "app.digitalgate" if PLAY else "app.digimon.settracker", "app.digitalgate" if PLAY else "digitalgate"
os.makedirs(OUT, exist_ok=True)
LOG, FAILS = open(os.path.join(OUT, "lingua_esito.txt"), "w"), []


def log(*a):
    s = " ".join(map(str, a)); print(s, flush=True); LOG.write(s + "\n"); LOG.flush()


def ok(c, m):
    log("OK  " if c else "NO  ", m); c or FAILS.append(m); return bool(c)


def adb(*a, t=60):
    try: return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=t).stdout
    except subprocess.TimeoutExpired: log("adb lento:", a[:4]); return ""


def shot(n):
    open(os.path.join(OUT, n + ".png"), "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=60).stdout)


def nodes():
    for _ in range(3):
        adb("shell", "rm", "-f", "/sdcard/ui.xml"); adb("shell", "uiautomator", "dump", "/sdcard/ui.xml"); x = adb("shell", "cat", "/sdcard/ui.xml")
        if "<node" in x: break
        time.sleep(1.5)
    r = []
    for s in re.findall(r"<node [^>]*>", x):
        g = lambda k: (re.search(" " + k + r'="([^"]*)"', s) or [0, ""])[1]
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
        if b: r.append((g("text"), g("content-desc"), tuple(map(int, b.groups()))))
    return r


def find(p, tries=8, wait=1.5):
    for i in range(tries):
        l = [n for n in nodes() if re.search(p, n[0].replace("&#39;", "'")) or re.search(p, n[1].replace("&#39;", "'"))]
        if l: return l
        time.sleep(wait)
    return []


def tap(p, which=0, tries=8):
    l = find(p, tries)
    if not l: log("   non trovato:", p, "·", [n[0] or n[1] for n in nodes()][:40]); return False
    a, b, c, d = l[which][2]; adb("shell", "input", "tap", str((a + c) // 2), str((b + d) // 2)); time.sleep(1.5); return True


def link(p, wait=6):
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "'" + SCH + "://" + p + "'", PKG); time.sleep(wait)



# RAMO SOLO PER LE FOTO DELLA SCHEDA DELLO STORE: collezione e mazzi di esempio (rn/src/demo.json). Non unire.
def sh(*a): return adb("shell", *a)
def demo(c, **k): sh("am", "broadcast", "-a", "com.android.systemui.demo", "-e", "command", c, *[z for a, b in k.items() for z in ("-e", a, str(b))])
def bar():
    demo("enter"); demo("clock", hhmm="1000"); demo("battery", level=100, plugged="false"); demo("network", wifi="show", level=4, fully="true"); demo("network", mobile="hide"); demo("notifications", visible="false")
def conf(size, dens, lang):
    sh("am", "force-stop", PKG); sh("wm", "size", size); sh("wm", "density", str(dens)); sh("cmd", "locale", "set-app-locales", PKG, "--locales", lang); time.sleep(6)
    sh("settings", "put", "global", "sysui_demo_allowed", "1"); bar(); link("info", 22); log("info:", [n[0] for n in nodes() if n[0]][:6])
def swipe(f):
    w, hh = map(int, re.findall(r"(\d+)x(\d+)", sh("wm", "size"))[-1]); sh("input", "swipe", str(w // 2), str(int(hh * .7)), str(w // 2), str(int(hh * (.7 - f))), "900"); time.sleep(3)
def foto(n): bar(); time.sleep(1); shot(n); log("foto", n)
for k in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"): sh("settings", "put", "global", k, "0")
sh("settings", "put", "global", "hide_error_dialogs", "1")
sh("pm", "clear", PKG); sh("pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
link("info", 40)
def giro(p, tab=False):
    link("prodotti", 14); foto(p + "prodotti")
    link("prodotto/bt14", 14); foto(p + "prodotto"); swipe(.45); foto(p + "prodotto2")
    if not tab:
        link("carte?q=Omnimon", 14); foto(p + "carte"); link("carte?q=Agumon", 12); foto(p + "carte2")
        link("carta/bt5%7CBT5-086", 14); foto(p + "carta"); swipe(.4); foto(p + "carta2"); swipe(.45); foto(p + "carta3"); sh("input", "keyevent", "4"); time.sleep(2)
        link("prodotti?f=aly", 8); tap("^Alysion$", 0, 3); time.sleep(8); foto(p + "alysion"); tap("^(Physical|Cartaceo)$", 0, 3)
    link("carta/bt14%7CBT14-101", 14); foto(p + "cartaw"); sh("input", "keyevent", "4"); time.sleep(2)
    link("collezione", 10); foto(p + "collezione"); swipe(.4); foto(p + "collezione2")
    link("mazzi", 10); foto(p + "mazzi")
    link("mazzo/demo1", 14); foto(p + "mazzo"); tap("^(Statistics|Stats|Statistiche)$", 0, 4); time.sleep(4); foto(p + "stat"); swipe(.4); foto(p + "stat2")
CONF = [("en_", "1080x1800", 420, "en-US"), ("it_", "1080x1800", 420, "it-IT"), ("t7_", "1080x1920", 280, "en-US"), ("t10_", "1440x2560", 300, "en-US")]
for p, s, d, l in CONF: conf(s, d, l); giro(p, p[0] == "t")
# la Home per ultima: con il profilo pieno può bloccare l'emulatore
for p, s, d, l in CONF:
    conf(s, d, l); link("", 20); foto(p + "home")
LOG.close()
