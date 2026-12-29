# Prova dell'account nell'app sull'emulatore (27 dicembre 2026): accesso con Google finto e dal sito, copie che passano da un dispositivo
# all'altro, senza rete, riavvio, uscita. Server e Google finto girano sul computer (sito/prove/avvia.sh) e l'app li raggiunge con
# "adb reverse"; l'APK di prova ha extra.sito = https://localhost:8788 (https come il sito vero:
# con Chrome 113 i cookie "__Host-" su http non si salvano) e accetta il certificato di prova. Solo emulatore: cancella i dati dell'app.
# Uso: python3 tools/rn_account.py OUT   Esito: 0 a posto, 1 controlli non superati.
import http.client, json, os, re, ssl, subprocess, sys, time, urllib.parse, urllib.request
import websocket

PLAY = bool(os.environ.get("PLAY"))  # versione Play Store (rn/scripts/play.js): codice interno e collegamenti suoi
OUT, PKG, SCH, U = sys.argv[1], "app.digitalgate" if PLAY else "app.digimon.settracker", "app.digitalgate" if PLAY else "digitalgate", "https://localhost:8788"
os.makedirs(OUT, exist_ok=True)
LOG, FAILS = open(os.path.join(OUT, "account_esito.txt"), "w"), []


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


FILM = None


def film(n):  # registra lo schermo (per i video da mostrare): foto/film_<n>.mp4
    global FILM
    adb("shell", "settings", "put", "system", "show_touches", "1")
    FILM = (n, subprocess.Popen(["adb", "shell", "screenrecord", "--bit-rate", "10000000", "/sdcard/film.mp4"])); time.sleep(2)


def taglia():
    adb("shell", "pkill", "-2", "screenrecord"); time.sleep(3)
    try: FILM[1].wait(20)
    except Exception: FILM[1].kill()
    adb("pull", "/sdcard/film.mp4", os.path.join(OUT, "film_" + FILM[0] + ".mp4"), t=120); adb("shell", "settings", "put", "system", "show_touches", "0")


def bt27():  # pagina del prodotto, fino alla prima carta della griglia
    link("prodotto/bt27", 8)
    for i in range(6):
        l = [n for n in nodes() if n[1].startswith("Una in più") and 400 < n[2][1] and n[2][3] < 1900]  # non sotto la barra in basso
        if l: return l[0][2]
        adb("shell", "input", "swipe", "540", "1700", "540", "1000", "500"); time.sleep(2)
    return None


def piu(b):
    adb("shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)); time.sleep(1.5)


def casa(foto=""):  # Home; con foto anche l'ordine dei pulsanti in alto
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "'" + SCH + ":///'", PKG); time.sleep(6)
    if not foto: return
    l = sorted((n[2][0], n[1]) for n in nodes() if n[2][1] < 320 and re.match("Accedi$|Account |Impostazioni$|Novità", n[1]))
    shot(foto); ok([re.match("Imp|Nov", b) and b[:3] or "omino" for a, b in l] == ["omino", "Imp", "Nov"], "Home: omino, ingranaggio, campanella %s" % l)


# ---- Chrome dell'emulatore: le pagine si leggono e si toccano con gli strumenti per sviluppatori
def page(rx, tries=25):
    for i in range(tries):
        try:
            for p in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5)):
                if p.get("type") == "page" and re.search(rx, p["url"]): return p
        except Exception as e: last = e
        time.sleep(1)
    try: log("   pagine:", [p["url"][:90] for p in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5))])
    except Exception as e: log("   Chrome non risponde:", e)
    return None


def js(p, code):
    w = websocket.create_connection(p["webSocketDebuggerUrl"], timeout=20, suppress_origin=True)
    w.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": code, "userGesture": True, "awaitPromise": True, "returnByValue": True}}))
    try:
        while True:
            m = json.loads(w.recv())
            if m.get("id") == 1: return m.get("result", {}).get("result", {}).get("value")
    except Exception as e: return None
    finally: w.close()


def until(p, code, tries=20):
    for i in range(tries):
        if js(p, code): return True
        time.sleep(1)
    return False


# ---- un secondo dispositivo: il sito, con lo stesso account Google finto
class Web:
    def __init__(s, chi):
        s.ck = {}; l = s.get("/api/entra?scopo=accesso&come=pagina")[1]
        c = http.client.HTTPConnection("127.0.0.1", 9099); c.request("GET", l.split("9099", 1)[1] + "&chi=" + chi); s.get(c.getresponse().getheader("Location").split("8788", 1)[1])

    def get(s, p, body=None):
        c = http.client.HTTPSConnection("localhost", 8788, context=ssl._create_unverified_context()); h = {"Cookie": "; ".join(k + "=" + v for k, v in s.ck.items())}
        if body is not None: h.update({"Origin": U, "Content-Type": "application/json"})
        c.request("POST" if body is not None else "GET", p, json.dumps(body) if body is not None else None, h); r = c.getresponse()
        for k, v in r.getheaders():
            if k.lower() == "set-cookie": a, b = v.split(";")[0].split("=", 1); s.ck[a] = b
        return r.read().decode(), r.getheader("Location") or ""

    def dati(s): return json.loads(s.get("/api/dati")[0])

    def qty(s): d = s.dati()["d"].get("qty"); return json.loads(d["j"])["d"] if d else {}

    def cambia(s, k, n):
        x = s.dati(); d = json.loads(x["d"]["qty"]["j"]); d["d"][k] = n; d["t"][k] = x["ora"]
        return s.get("/api/dati", {"u": x["u"]["uid"], "d": {"qty": {"j": json.dumps(d), "v": x["d"]["qty"]["v"]}}})[0]


LC = subprocess.Popen(["adb", "logcat", "-v", "time"], stdout=open(os.path.join(OUT, "account_logcat.txt"), "w"), stderr=subprocess.DEVNULL)
for p in ("8788", "9099"): adb("reverse", "tcp:" + p, "tcp:" + p)
adb("forward", "tcp:9222", "localabstract:chrome_devtools_remote")
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("shell", "am", "set-debug-app", "--persistent", "com.android.chrome")
adb("shell", "echo '_ --ignore-certificate-errors --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line")
log("Chrome:", adb("shell", "dumpsys package com.android.chrome | grep -m1 versionName").strip())
adb("shell", "cmd", "uimode", "night", "yes")
def pulita():  # app come appena installata (l'emulatore salvato può contenere i dati di una prova precedente)
    adb("shell", "pm", "clear", PKG); adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")


pulita()
link("account", 30); adb("shell", "input", "tap", "540", "1200"); time.sleep(4)

K, W = "", None


def passo(f):
    try: f()
    except Exception as e: ok(False, "%s interrotto: %r" % (f.__name__, e)); shot("errore_" + f.__name__)


# copie prima di accedere
def copie():
    global K, W
    b = bt27()
    if ok(b, "prima carta di BT27"): piu(b); piu(b)
    ok(find("^2$", 3), "2 copie aggiunte senza account"); shot("a0_copie")
    link("account")
    ok(find("^Continua con Google$"), "pagina Account senza accesso"); ok(find("^Privacy$", 2), "pulsante Privacy"); shot("a1_senza_account")


# Google
def google():
    global K, W
    tap("^Continua con Google$"); p = page("9099")
    if ok(p, "si apre il browser sulla pagina di Google"):
        shot("a2_google_finto"); js(p, "document.getElementById('ada').click()")
        auto = bool(find(r"^(Dati salvati nell'account\.|Ada Prova)$", 10)); log("   ritorno da solo nell'app:", auto)
        if not auto: shot("a3_ritorno"); tap("^Torna nell'app$")
    if ok(find("^Scegli il nome pubblico$", 14), "entrati con Google: si sceglie il nome pubblico"):
        time.sleep(1); shot("m4_nome"); film("nome"); b = find("^Nome pubblico$")[-1][2]; adb("shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)); time.sleep(2)
        for x in ("Ada", ".", "P"): adb("shell", "input", "text", x); time.sleep(.4)
        time.sleep(1); tap("^Salva$"); time.sleep(1)
        if find("^Scegli il nome pubblico$", 1): tap("^Salva$")
        time.sleep(3); taglia()
    ok(find("^Ada Prova$"), "dentro con Google"); ok(find(r"^Dati salvati nell'account\.", 12), "dati salvati"); time.sleep(1); shot("a4_account")
    h = {x: [n[2][3] - n[2][1] for n in nodes() if x in (n[0], n[1])] for x in ("Gestisci account", "Privacy", "Esci", "Elimina account")}; ok(all(h.values()), "quattro pulsanti %s" % h)
    W = Web("ada"); q = W.qty(); ok(len(q) == 1 and list(q.values()) == [2], "le 2 copie sono online: %s" % q); K = list(q)[0] if q else ""
    adb("shell", "input", "keyevent", "4"); link("info", 4); tap("^Impostazioni$"); time.sleep(1); shot("a5_menu"); ok(find("^Ada Prova", 3), "nome nelle Impostazioni"); adb("shell", "input", "keyevent", "4")


# mazzi degli utenti e condivisione (29 dicembre 2026): due mazzi pubblicati da altri, uno copiato, condiviso e pubblicato dall'app
def lista(st, col):
    D = json.load(open("src/data.json")); no = set(D["ban"]["banned"]) | set(D["ban"]["restricted"]) | set(re.findall(r"[A-Z]+\d*-\d+", json.dumps(D["ban"]["pairs"])))
    l = [c[0] for c in D["cards"] if c[0].startswith(st + "-") and col in c[3].split("/") and c[4] != "Digi-Egg" and c[0] not in no][-13:]
    return ".".join([l[0] + "x2"] + [c + "x4" for c in l[1:]] + [[c[0] for c in D["cards"] if c[4] == "Digi-Egg" and c[3] == col and c[0] not in no][-1] + "x4"])


def condivide(foto):  # si apre il foglio di condivisione di Android
    time.sleep(2); c = bool(re.search(r"Chooser|ResolverActivity|intentresolver", adb("shell", "dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity'"))); shot(foto); adb("shell", "input", "keyevent", "4"); time.sleep(2); return c


def mazzi():
    on = lambda: [(x["n"], x["a"]) for x in json.loads(W.get("/api/mazzi")[0])["m"]]
    for chi, a, n, st, col in (("carla", "Kari_88", "SkullGreymon Control", "BT24", "Purple"), ("bruno", "Takuya", "Dual Revolution Rush", "BT25", "Red")):
        w = Web(chi); w.dati(); w.get("/api/profilo", {"a": a, "auto": True, "cond": 1})
        log("   pubblicato:", w.get("/api/pubblica", {"m": "d1", "n": n, "l": lista(st, col), "c": lista(st, col).split(".")[-2][:-2], "g": int(time.time() * 1000)})[0])
    link("mazzi", 10); film("utenti"); tap("^Utenti$"); ok(find("^Dual Revolution Rush, di Takuya"), "scheda Utenti di Mazzi"); time.sleep(5); shot("m1_utenti")
    tap("^Dual Revolution Rush, di Takuya"); ok(find("^Copia nei mazzi$"), "pagina del mazzo"); time.sleep(4); shot("m2_mazzo")
    for i in range(2): adb("shell", "input", "swipe", "540", "1700", "540", "900", "600"); time.sleep(1)
    for i in range(3): adb("shell", "input", "swipe", "540", "700", "540", "1900", "400"); time.sleep(1)
    tap("^Condividi$"); ok(condivide("m3_condividi_link"), "foglio di condivisione del mazzo"); taglia()
    # un mazzo di Ada fatto sul sito: arriva nell'app e si pubblica da solo con il nome scelto
    x = W.dati(); D = json.load(open("src/data.json")); ids = {c[0]: c[16] + "|" + c[0] for c in D["cards"]}; cs = {ids[k.rsplit("x", 1)[0]]: int(k.rsplit("x", 1)[1]) for k in lista("BT26", "Green").split(".")}
    log("   mazzo dal sito:", W.get("/api/dati", {"u": x["u"]["uid"], "d": {"decks": {"j": json.dumps({"d": {"d9": {"id": "d9", "name": "Foresta", "cards": cs, "upd": x["ora"]}}, "t": {"d9": x["ora"]}}), "v": x["d"].get("decks", {"v": 0})["v"]}}})[0], x["u"].get("pub"))
    adb("shell", "input", "keyevent", "3"); time.sleep(63); link("mazzi", 24); l = on(); ok(x["u"]["pub"] == "Ada.P" and ("Foresta", "Ada.P") in l and len(l) == 3, "pubblicato da solo: %s" % l)
    link("mazzo/d9", 8); film("condividi"); tap("^Condividi$"); ok(find("^Condividi il mazzo$"), "riquadro Condividi"); time.sleep(3); shot("m5_riquadro"); tap("^Visibile agli altri utenti$"); time.sleep(5); ok(len(on()) == 2, "interruttore spento: nascosto"); shot("m6_nascosto"); taglia()
    for i in range(3):
        if not find("^Condividi il mazzo$", 1): break
        adb("shell", "input", "keyevent", "4"); time.sleep(1.5)
    link("account", 5); ok(find("^Nome account$") and find("^Nome pubblico$"), "nomi nella pagina Account"); shot("m7_account")
    link("carta/bt25%7CBT25-020", 9); shot("m8_carta"); film("carta"); tap("^Condividi$", -1)  # il primo può essere quello della pagina sotto la scheda
    ok(condivide("m9_condividi_carta"), "foglio di condivisione della carta"); taglia()
    # blocco di un utente: i suoi mazzi spariscono, da Account si sblocca
    link("mazzi", 8); tap("^Utenti$"); tap("^SkullGreymon Control, di Kari_88"); time.sleep(3)
    for i in range(8):
        if find("^Blocca l'utente$", 1): break
        adb("shell", "input", "swipe", "540", "1800", "540", "700", "400"); time.sleep(1)
    for i in range(2): adb("shell", "input", "swipe", "540", "1800", "540", "700", "400"); time.sleep(1.5)  # fino in fondo: prima il pulsante può stare dietro la barra in basso
    ok(find("^Segnala l'utente$", 1) and not find("^Segnala il mazzo$", 1), "si segnala solo l'utente"); shot("m11_segnala_blocca"); tap("^Segnala l'utente$"); time.sleep(1); tap("^Segnala$"); ok(find("^Segnalazione inviata", 3), "utente segnalato"); time.sleep(4); tap("^Blocca l'utente$"); time.sleep(1); shot("m12_conferma"); tap("^Blocca$"); time.sleep(4)
    ok(W.dati()["u"]["bl"][0]["n"] == "Kari_88", "utente bloccato"); link("mazzi", 6); tap("^Utenti$"); time.sleep(2); ok(not find("^SkullGreymon Control", 2) and find("^Dual Revolution Rush", 2), "i suoi mazzi spariscono"); shot("m13_senza_bloccato")
    link("account", 5); ok(find("^Utenti bloccati$"), "elenco dei bloccati in Account"); shot("m14_bloccati"); tap("^Sblocca$"); time.sleep(3); ok(not W.dati()["u"]["bl"], "sbloccato")


# da un altro dispositivo, poi senza rete
def altro_dispositivo():
    global K, W
    log("   dal sito:", W.cambia(K, 5)); adb("shell", "input", "keyevent", "3"); time.sleep(63); link("account"); b = bt27(); ok(find("^5$", 3), "nell'app le 5 copie segnate sul sito"); shot("a6_dal_sito")
    adb("reverse", "--remove", "tcp:8788"); piu(b); time.sleep(4); link("account"); ok(find("salvate sul dispositivo", 6), "senza rete: avviso"); shot("a7_senza_rete")
    adb("reverse", "tcp:8788", "tcp:8788"); tap("Sincronizza ora"); time.sleep(5); ok(W.qty().get(K) == 6, "tornata la rete: 6 copie online"); ok(find(r"^Dati salvati nell'account\.", 6), "di nuovo tutto salvato")


# chiusa e riaperta
def riapertura():
    global K, W
    adb("shell", "am", "force-stop", PKG); link("account", 14); adb("shell", "input", "tap", "540", "300"); time.sleep(3); ok(find("^Ada Prova$"), "riaperta: ancora dentro")
    tap("^Impostazioni$"); tap("^Tema chiaro"); adb("shell", "input", "keyevent", "4"); link("account", 4); shot("a8_chiaro"); tap("^Impostazioni$"); tap("^Tema scuro"); adb("shell", "input", "keyevent", "4"); link("account", 4)


# uscita e accesso dal sito (nel browser si è già dentro: si tocca Continua nell'app)
def uscita():
    global K, W
    tap("^Esci$"); ok(find("^Continua con Google$", 6), "uscita"); bt27(); ok(find("^6$", 3), "le copie restano nel telefono")
    link("account"); tap("^Nome utente e password$"); p = page(r"/account\?app=")
    if ok(p, "si apre la pagina Account del sito"):
        B = "[...document.querySelectorAll('button')].find((b)=>/^(Continua nell'app|Continue in the app)$/.test(b.textContent))"
        ok(until(p, "!!" + B, 40), "pulsante Continua nell'app"); time.sleep(6); shot("a9_sito"); js(p, B + ".click()")
    ok(find("^Ada Prova$", 12), "rientrati dal sito"); ok(find(r"^Dati salvati nell'account\.", 8), "dati salvati"); shot("a10_rientrati")


# account eliminato dal sito
def eliminazione():
    global K, W
    W.get("/api/entra?scopo=conferma&come=pagina"); l = W.get("/api/entra?scopo=conferma&come=pagina")[1]
    c = http.client.HTTPConnection("127.0.0.1", 9099); c.request("GET", l.split("9099", 1)[1] + "&chi=ada"); W.get(c.getresponse().getheader("Location").split("8788", 1)[1]); log("   eliminato:", W.get("/api/elimina", {})[0])
    tap("Sincronizza ora"); ok(find("^Continua con Google$", 8), "account eliminato: l'app esce"); bt27(); ok(find("^6$", 3), "e tiene le copie")


# la Home per ultima: sull'emulatore, senza scheda grafica, a volte lo spegne (limite noto, CLAUDE.md)
def home():
    adb("shell", "am", "force-stop", "com.android.chrome"); pulita(); link("regole", 30); adb("shell", "input", "tap", "540", "1200"); time.sleep(4)  # profilo vuoto: è la Home più leggera
    casa("a1_home"); tap("^Accedi$"); ok(find("^Continua con Google$", 4), "omino in Home: pagina Account")
    casa(); tap("^Impostazioni$"); time.sleep(1); shot("a1_impostazioni"); ok(find("^Personalizzazione$", 3) and not find(r"\d versioni$", 1), "Impostazioni senza la barra delle carte"); adb("shell", "input", "keyevent", "4")
    link("account"); tap("^Continua con Google$"); p = page("9099"); js(p, "document.getElementById('ada').click()"); find("^Scegli il nome pubblico$", 12) and adb("shell", "input", "keyevent", "4"); ok(find("^Ada Prova$", 12), "di nuovo dentro")
    for i in range(14):
        if find("^Ultimi mazzi degli utenti$", 1): break
        adb("shell", "input", "swipe", "540", "1700", "540", "1100", "400"); time.sleep(1)
    ok(find("^Ultimi mazzi degli utenti$", 2), "sezione nella Home"); time.sleep(4); shot("m10_home")
    casa("a5_home"); ok(find("^Account Ada Prova", 3), "iniziale in Home"); tap("^Impostazioni$"); time.sleep(1); shot("a5_impostazioni"); tap("^Tema chiaro"); adb("shell", "input", "keyevent", "4"); casa("a8_home_chiaro")
    adb("shell", "wm", "density", "480"); time.sleep(3); casa("a1_home_360")


for f in (copie, google, mazzi, altro_dispositivo, riapertura, uscita, eliminazione, home):
    log("--", f.__name__)
    if ok("x" in adb("shell", "wm", "size", t=20), "emulatore acceso"): passo(f)
    else: break
LC.terminate(); e = open(os.path.join(OUT, "account_logcat.txt"), errors="replace").read(); PLAY and ok("DGPLAY" in e, "aggiornamenti di Google interrogati: %s" % re.findall(r"DGPLAY[^:]*: (.*)", e)[:1]); ok("FATAL EXCEPTION" not in e.split(PKG, 1)[-1] or PKG not in "".join(re.findall(r"FATAL EXCEPTION[\s\S]{0,300}", e)), "nessuna chiusura improvvisa")
log("ESITO", len(FAILS), FAILS); sys.exit(1 if FAILS else 0)
