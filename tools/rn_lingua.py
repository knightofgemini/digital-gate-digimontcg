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


PAGES = [("prodotti", "prodotti", 9), ("carte", "carte", 7), ("collezione", "collezione", 5), ("mazzi", "mazzi", 5), ("prodotto", "prodotto/bt27", 8), ("carta", "carta/bt12%7CBT12-072", 8),
         ("offline", "offline", 5), ("personalizzazione", "personalizzazione", 4), ("modifica_home", "modifica-home", 4), ("info", "info", 4), ("regole", "regole", 6), ("account", "account", 4)]
IT = re.compile(r"\b(carte|carta|mazz[oi]|copi[ae]|della|delle|dei|nessun[ao]?|prodott[oi]|prezz[oi]|uscita|mancant[ei]|possedut[ei]|aggiungi|togli|cerca|apri|chiudi|indietro|impostazioni|tutt[ei]|versioni|immagini|regole)\b", re.I)


def pages(l):
    for name, path, w in PAGES:
        link(path, w); shot(l + "_" + name)
        if l == "en":
            bad = sorted({x for n in nodes() for x in n[:2] if IT.search(x)})
            ok(not bad, "testi in inglese: " + name + (" · " + str(bad[:6]) if bad else ""))


for k in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"): adb("shell", "settings", "put", "global", k, "0")
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("shell", "pm", "clear", PKG); adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
log("lingua del telefono:", adb("shell", "getprop", "persist.sys.locale").strip() or adb("shell", "getprop", "ro.product.locale").strip())
link("lingua", 30); link("lingua", 6)
ok(find("^Language$", 6), "telefono in inglese, app in inglese"); shot("l1_automatica")
pages("en")
link("lingua", 5); ok(tap("^Italiano$"), "scelta Italiano"); time.sleep(14); link("lingua", 5)
ok(find("^Lingua$", 6), "app ripartita in italiano"); shot("l2_italiano")
adb("shell", "am", "force-stop", PKG); link("lingua", 14); ok(find("^Lingua$", 6), "italiano anche dopo la chiusura")
pages("it")
link("lingua", 5); ok(tap("^English$"), "scelta English"); time.sleep(14); link("lingua", 5); ok(find("^Language$", 6), "app ripartita in inglese"); shot("l3_english")
ok(tap("^Automatic"), "scelta automatica"); time.sleep(3); ok(find("^Language$", 6), "automatica: resta in inglese"); shot("l4_automatica")
# telefono in italiano: con la scelta automatica l'app diventa italiana
adb("shell", "cmd", "locale", "set-app-locales", PKG, "--locales", "it-IT"); adb("shell", "am", "force-stop", PKG); link("lingua", 14)
ok(find("^Lingua$", 6), "lingua italiana impostata in Android, app in italiano"); shot("l5_android_italiano")
adb("shell", "cmd", "locale", "set-app-locales", PKG, "--locales", "en-US"); adb("shell", "am", "force-stop", PKG); link("lingua", 14)
tap("^Settings$"); time.sleep(2); shot("l6_impostazioni")
log("errori dell'app:", len(re.findall(r"FATAL EXCEPTION|ReactNativeJS: .*Error", adb("logcat", "-d", t=60))))
adb("shell", "am", "force-stop", PKG); link("", 14); shot("en_home")
log("controlli non superati:", len(FAILS)); LOG.close(); sys.exit(1 if FAILS else 0)
