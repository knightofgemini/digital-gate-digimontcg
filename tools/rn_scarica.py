# Prova di "Immagini offline" con il trasferimento avviato dall'utente di Android 14 (28 dicembre 2026, modules/bg-download BgDownloadJob):
# avvio con il pulsante, app in sottofondo, schermo spento e risparmio energetico profondo, rete che cade e torna, pausa, riapertura
# senza servizio automatico. L'avanzamento si misura contando i file salvati (serve "adb root": immagine google_apis).
# Uso: python3 tools/rn_scarica.py OUT   Esito: 0 a posto, 1 controlli non superati.
import os, re, subprocess, sys, time

PLAY = bool(os.environ.get("PLAY"))  # versione Play Store (rn/scripts/play.js): codice interno e collegamenti suoi
OUT, PKG, SCH = sys.argv[1], "app.digitalgate" if PLAY else "app.digimon.settracker", "app.digitalgate" if PLAY else "digitalgate"
os.makedirs(OUT, exist_ok=True)
LOG, FAILS = open(os.path.join(OUT, "scarica_esito.txt"), "w"), []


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


def files():
    return int(adb("shell", "find /data/data/" + PKG + "/files/img -type f | wc -l").strip() or 0)


def running():
    return "BgDownloadJob" in adb("shell", "dumpsys", "activity", "services", PKG)


def noti():
    x = adb("shell", "dumpsys", "notification", "--noredact")
    m = re.search(r"NotificationRecord\([^\n]*pkg=" + re.escape(PKG) + r"[^\n]*id=4271.*?(?=NotificationRecord\(|\Z)", x, re.S)
    return m and " · ".join(re.findall(r"android\.(?:title|text)=\w+ \(([^\n]*)\)", m[0])[:2])


def cresce(m, s=15, minimo=30):
    a = files(); time.sleep(s); b = files(); log("   file %d -> %d in %d s" % (a, b, s)); return ok(b - a >= minimo, m)


adb("root"); time.sleep(4); adb("wait-for-device")
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1"); adb("logcat", "-c")
adb("shell", "pm", "clear", PKG); adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
perm = adb("shell", "dumpsys", "package", PKG)
ok("FOREGROUND_SERVICE_DATA_SYNC" not in perm, "senza FOREGROUND_SERVICE_DATA_SYNC"); ok("RUN_USER_INITIATED_JOBS: granted=true" in perm, "RUN_USER_INITIATED_JOBS concesso")
link("offline", 30); link("offline", 6); shot("s1_pagina")
ok(not running(), "nessun lavoro prima del tocco")
ok(tap("^Scarica$", -1), "tocco su Scarica (Tutto in HD)"); time.sleep(8); shot("s2_avviato")
ok(running(), "lavoro attivo"); n = noti(); ok(n, "notifica con l'avanzamento: %s" % n)
cresce("scarica ad app aperta")
adb("shell", "input", "keyevent", "HOME"); time.sleep(5); ok(running(), "attivo con l'app in sottofondo"); cresce("scarica con l'app in sottofondo", 20)
adb("shell", "cmd", "statusbar", "expand-notifications"); time.sleep(3); shot("s3_notifica"); adb("shell", "cmd", "statusbar", "collapse")
adb("shell", "input", "keyevent", "SLEEP"); adb("shell", "dumpsys", "battery", "unplug"); time.sleep(2)
log("doze:", adb("shell", "dumpsys", "deviceidle", "force-idle").strip())
time.sleep(5); cresce("scarica a schermo spento e in risparmio energetico", 30); ok(running(), "attivo a schermo spento")
adb("shell", "dumpsys", "deviceidle", "unforce"); adb("shell", "dumpsys", "battery", "reset")
adb("shell", "svc", "wifi", "disable"); adb("shell", "svc", "data", "disable"); time.sleep(25)
a = files(); time.sleep(8); ok(files() == a, "senza rete non scarica"); log("   lavoro senza rete:", running(), "· notifica:", noti())
adb("shell", "svc", "wifi", "enable"); adb("shell", "svc", "data", "enable"); time.sleep(75)
ok(running(), "lavoro ripartito da solo con la rete"); cresce("riprende da solo, app ancora in sottofondo e schermo spento", 20)
adb("shell", "input", "keyevent", "WAKEUP"); adb("shell", "wm", "dismiss-keyguard"); time.sleep(2)
link("offline", 6); shot("s4_rientro")
# tocco a coordinate: mentre i numeri cambiano la lettura della pagina impiega minuti
adb("shell", "input", "tap", "208", "925"); time.sleep(12); ok(not running(), "in pausa: lavoro finito"); ok(not noti(), "in pausa: notifica tolta")
a = files(); time.sleep(6); ok(files() == a and a < 13000, "in pausa non scarica (%d)" % a); shot("s5_pausa"); ok(find("^In pausa"), "la pagina dice In pausa")
ok(tap("^Riprendi$"), "tocco su Riprendi"); time.sleep(8); ok(running(), "Riprendi: lavoro attivo")
# app chiusa da Android a meta: alla riapertura riprende ad app aperta, senza lavoro (non e un tocco dell'utente)
adb("shell", "am", "force-stop", PKG); time.sleep(3); link("offline", 25); cresce("alla riapertura riprende da dove era"); ok(not running(), "alla riapertura nessun lavoro automatico"); shot("s6_riaperta")
# fino in fondo, con una caduta della rete in mezzo: nessuna immagine deve restare bloccata
adb("shell", "svc", "wifi", "disable"); adb("shell", "svc", "data", "disable"); time.sleep(12); adb("shell", "svc", "wifi", "enable"); adb("shell", "svc", "data", "enable")
t0 = time.time(); u, q = -1, 0
while time.time() - t0 < 900 and q < 5:
    time.sleep(25); n = files(); q = q + 1 if n == u else 0; u = n
log("   file alla fine: %d dopo %d s" % (u, time.time() - t0)); ok(find("^Tutte salvate|^✓ Tutte|Completato"), "scaricamento completato"); ok(not find("^Scaricamento · ", 1), "niente bloccato a meta"); shot("s7_fine")
l = adb("logcat", "-d", t=60); log("registro:", *["\n   " + x[:200] for x in l.splitlines() if "DGBG" in x][:30])
ok(not re.search(r"FATAL EXCEPTION|ANR in " + re.escape(PKG), l), "nessuna chiusura inattesa")
log("controlli non superati:", len(FAILS)); LOG.close(); sys.exit(1 if FAILS else 0)
