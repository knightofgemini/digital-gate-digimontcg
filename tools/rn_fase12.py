# Prova della Fase 1.2 sull'emulatore (13 dicembre 2026): solo griglia, ⋯ > Personalizzazione, prossime uscite solo dalla
# Home (senza calendario, ogni prodotto apre la sua pagina), copertine dei prodotti, ritorno alla chiusura della scheda carta, spazio fra capsule e frase negli effetti.
# Uso: python3 tools/rn_fase12.py OUT prima|dopo [parti]
#   parti (facoltativo, separate da virgole): agg, menu, effetti, lunghi, copertine, uscite, link, chiusura
#   (vuoto = tutte tranne "lunghi", che rifà solo le foto degli effetti lunghi)
#   prima = app della Fase 1.1 (foto "prima"; alla fine sceglie la vista a elenco e «Estesa», per provare l'aggiornamento)
#   dopo  = app della Fase 1.2 installata SOPRA la prima senza cancellare i dati (adb install -r): foto "dopo" e controlli
# Le foto hanno il prefisso della fase (prima_/dopo_). Solo emulatore (cancella i dati dell'app con pm clear in "prima").
# Esito: 0 completa e controlli OK; 1 completa con controlli non superati; 2 interrotta.
import json, os, re, subprocess, sys, time

OUT = sys.argv[1]
FASE = sys.argv[2] if len(sys.argv) > 2 else "dopo"
DOPO = FASE == "dopo"
PARTI = set(sys.argv[3].split(",")) if len(sys.argv) > 3 and sys.argv[3] else {"agg", "menu", "effetti", "copertine", "uscite", "link", "chiusura"}
PKG = "app.digimon.settracker"
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, FASE + "_esito.txt"), "w")
MIS = {}
FAILS = []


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


W = H = 0


def size():
    global W, H
    o = adb("shell", "wm", "size", must=True)
    m = re.search(r"Override size: (\d+)x(\d+)", o) or re.search(r"(\d+)x(\d+)", o)
    W, H = int(m.group(1)), int(m.group(2))
    return W, H


def dens():
    o = adb("shell", "wm", "density")
    m = re.search(r"Override density: (\d+)", o) or re.search(r"(\d+)", o)
    return int(m.group(1)) if m else 420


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
            out.append({"t": t.group(1) if t else "", "d": d.group(1) if d else "", "b": tuple(map(int, b.groups())), "ck": ' checked="true"' in s, "sel": ' selected="true"' in s})
    return out


def finds(pat, ymin=0.0, ymax=1.0, ns=None, text=False, flags=0):
    hits = [n for n in (ns if ns is not None else nodes()) if (re.search(pat, n["t"], flags) or (not text and re.search(pat, n["d"], flags))) and n["b"][1] >= H * ymin and n["b"][3] <= H * ymax and n["b"][3] > n["b"][1]]
    return sorted(hits, key=lambda n: (n["b"][1] // 40, n["b"][0]))


def mid(n):
    return (n["b"][0] + n["b"][2]) // 2, (n["b"][1] + n["b"][3]) // 2


def tap_at(x, y, wait=1.5):
    adb("shell", "input", "tap", str(x), str(y), must=True)
    time.sleep(wait)


def tap(pat, wait=1.5, ymin=0.0, ymax=1.0, text=False):
    h = finds(pat, ymin, ymax, text=text)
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
    with open(os.path.join(OUT, FASE + "_" + name + ".png"), "wb") as f:
        f.write(png)
    if not (png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 20000):
        raise Gone("foto %s non valida" % name)
    log("   foto", FASE + "_" + name)


def swipe(y0, y1, ms=700, x=None):
    x = x if x is not None else W // 2
    adb("shell", "input", "swipe", str(x), str(int(y0)), str(x), str(int(y1)), str(ms), must=True)
    time.sleep(1.4)


def back(wait=1.5):
    adb("shell", "input", "keyevent", "4", must=True)
    time.sleep(wait)


def popups():
    for _ in range(3):
        if not tap("^(Don.t allow|Allow|Non consentire|Consenti)$", wait=2):
            break
    if finds("^Carte nuove$|^Immagini aggiornate$"):
        tap("^Chiudi$", wait=2)


def launch(wait=18):
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1", must=True)
    time.sleep(wait)
    popups()


def open_url(path, wait=6):
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "'digitalgate://" + path + "'", PKG, must=True)
    time.sleep(wait)
    popups()


def screen(w_dp, scale=1.0, night=True):
    # larghezza della finestra in dp con la densità dell'emulatore (420): 412 dp = 1082 px, 360 dp = 945 px
    d = dens()
    px = int(round(w_dp * d / 160.0))
    adb("shell", "wm", "size", "%dx%d" % (px, int(round(px * 2400 / 1080))))
    adb("shell", "settings", "put", "system", "font_scale", str(scale))
    adb("shell", "cmd", "uimode", "night", "yes" if night else "no")
    time.sleep(3)
    size()


def to_dp(px):
    return round(px * 160.0 / dens(), 1)


# ---- effetti: sezione portata in alto e foto
def card(key):
    open_url("carta/" + key.replace("|", "%7C"), 6)


def to_section(title, name):
    for _ in range(8):
        h = finds("^" + title + "$", 0.12, 0.9, text=True, flags=re.I)
        if h:
            y = h[0]["b"][1]
            if y > H * 0.3:
                swipe(y, H * 0.22, 900)
            shot(name)
            return True
        swipe(H * 0.75, H * 0.35, 700)
    log("   sezione non trovata:", title)
    shot(name)
    return False


EFFETTI = [
    ("ex6|EX6-013", "Effetto", "ex6_013"),
    ("ex6|EX6-067", "Effetto di sicurezza", "ex6_067_sicurezza"),
    ("bt2|BT2-076", "Effetto ereditato", "bt2_076_ereditato"),
    ("lm09|LM-063", "Effetto", "lm_063_punto"),
    ("ex14|EX14-012", "Effetto", "ex14_012_controprova"),
    ("bt4|BT4-026", "Effetto", "bt4_026_controprova"),
    ("bt13|BT13-078", "Effetto ereditato", "bt13_078_a_capo"),
]


# effetti lunghi: anche una seconda foto più in basso (la riga con il punto elenco o le capsule unite)
LUNGHI = ["lm_063_punto", "ex14_012_controprova", "bt4_026_controprova"]


def effetti(tag, which=None):
    for key, sec, name in EFFETTI:
        if which and name not in which:
            continue
        card(key)
        to_section(sec, "e_%s_%s" % (tag, name))
        if name in LUNGHI:
            swipe(H * 0.7, H * 0.4, 900)
            shot("e_%s_%s_2" % (tag, name))
        if name == "ex6_013":
            # spiegazione di ＜Draw 1＞ aperta
            if tap("^Draw 1", 2, 0.12, 0.88, text=True):
                shot("e_%s_%s_spiegazione" % (tag, name))
        back(2)


# ---- PB14: chiusura della scheda e ritorno allo stesso punto
def pb14_tile(ns=None, ymax=0.98):
    # la cella della griglia (descrizione con nome e codice, larga meno di metà schermo): non il titolo del prodotto
    h = [n for n in finds("Angewomon", 0.05, ymax, ns=ns) if "ST10-05" in n["d"] and n["b"][2] - n["b"][0] < W * 0.6]
    return h[0] if h else None


def pb14_pos(ns=None):
    h = pb14_tile(ns)
    return h["b"] if h else None


def pb14_close(label, how, prep=None):
    open_url("prodotto/pb14", 6)
    swipe(H * 0.7, H * 0.45, 800)  # un po' più in basso: la posizione deve restare uguale
    ns = nodes()
    before = pb14_pos(ns)
    a = pb14_tile(ns, 0.85)
    if not a:
        check("PB14 %s: Angewomon in vista" % label, False)
        shot("c_pb14_%s_senza_carta" % label)
        return
    x0, y0, x1, y1 = a["b"]
    tap_at((x0 + x1) // 2, y0 + (x1 - x0) // 2, 3.5)
    # nella scheda la scritta "Foil" arcobaleno si muove sempre e uiautomator non legge la pagina: tocchi a posizioni
    # fisse (412 dp), controllate sulle foto
    if prep:
        prep()
    shot("c_pb14_%s_scheda" % label)
    if how == "x":
        tap_at(*X_BTN, 2.5)
    elif how == "back":
        back(2.5)
    else:  # scheda tirata giù dall'immagine
        swipe(H * 0.28, H * 0.92, 450)
        time.sleep(1.5)
    shot("c_pb14_%s_chiusa" % label)
    ns = nodes()
    after = pb14_pos(ns)
    MIS["pb14_" + label] = {"prima": before, "dopo": after}
    check("PB14 %s: di nuovo PB14 allo stesso punto" % label, before is not None and before == after, "%s → %s" % (before, after))


# posizioni (px, finestra 1082 × 2405, 412 dp) nella scheda di Angewomon PB14: X, pulsante "Regular", pulsante della
# versione già attiva ("EX2 Alt-Art", la stampa di PB14)
X_BTN = (95, 210)
VER_REGULAR = (350, 1623)
VER_ATTIVA = (693, 1623)


def ver(pos):
    def f():
        tap_at(*pos, 2.5)
    return f


def neighbour():
    # carta vicina con il dito sull'immagine e ritorno alla prima
    swipe_h(W * 0.75, W * 0.2)
    shot("c_pb14_vicina")
    swipe_h(W * 0.25, W * 0.8)


def swipe_h(x0, x1):
    y = int(H * 0.33)
    adb("shell", "input", "swipe", str(int(x0)), str(y), str(int(x1)), str(y), "350", must=True)
    time.sleep(2)


def cover_sizes(tag):
    # copertine: "Usciti di recente" della Home e la griglia di Prodotti (larghezza del riquadro, in dp)
    out = {}
    open_url("prodotti", 5)
    ns = nodes()
    ps = [n for n in ns if re.match(r"^[A-Z]{2,3}\d", n["d"]) and n["b"][1] > H * 0.1 and n["b"][3] < H * 0.95]
    if ps:
        b = ps[0]["b"]
        out["prodotti"] = [to_dp(b[2] - b[0]), to_dp(b[3] - b[1])]
    shot("p_prodotti_%s" % tag)
    open_url("", 6)
    for _ in range(6):
        r = finds(", nuovo|carte$", 0.1, 0.95)
        r = [n for n in r if re.match(r"^[A-Z]{2,3}\d+ ", n["d"])]
        if r:
            b = r[0]["b"]
            out["home"] = [to_dp(b[2] - b[0])]
            shot("p_home_recenti_%s" % tag)
            break
        swipe(H * 0.75, H * 0.4)
    MIS["copertine_" + tag] = out
    log("   copertine %s (dp):" % tag, out)
    return out


try:
    if "1" not in (adb("shell", "getprop", "ro.kernel.qemu") + adb("shell", "getprop", "ro.boot.qemu")):
        raise Gone("non è un emulatore: prova fermata")
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("shell", "am", "force-stop", "com.google.android.apps.nexuslauncher")
    adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
    if not DOPO:
        adb("shell", "pm", "clear", PKG)
        time.sleep(2)
    adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
    screen(412)
    launch(28 if not DOPO else 22)
    shot("a_home")

    if DOPO and "agg" in PARTI:
        # 1) aggiornamento dalla Fase 1.1 con la vista a elenco salvata: ora griglia, nessun interruttore, nomi «Estesa»
        open_url("prodotto/pb14", 6)
        shot("g_pb14_dopo_aggiornamento")
        ns = nodes()
        check("nessuna scelta elenco/griglia né «Aa»", not finds("^Vista a (elenco|immagini)$|^Nomi nella griglia", ns=ns))
        swipe(H * 0.7, H * 0.4, 800)
        ns = nodes()
        cells = [n for n in finds("ST10-0[5]|ST10-12", 0.05, 0.98, ns=ns) if n["b"][2] - n["b"][0] < W * 0.6]
        check("griglia a due colonne (Angewomon e LadyDevimon affiancate)", len({n["b"][0] // 100 for n in cells}) >= 2, str([n["b"] for n in cells]))
        shot("g_pb14_griglia_dopo_aggiornamento")
        open_url("personalizzazione", 4)
        shot("m_personalizzazione_dopo_aggiornamento")
        ns = nodes()
        cur = [n["d"].split(".")[0] for n in ns if n["ck"] and re.match(r"^(Compatta|Estesa|Essenziale)\.", n["d"])]
        check("nomi: scelta della 1.1 conservata (Estesa)", cur == ["Estesa"], str(cur))
        back()

    if "menu" in PARTI:
        # 2) menu ⋯ (anche con testo grande)
        tap("^Impostazioni$", 2)
        shot("m_menu")
        ns = nodes()
        if DOPO:
            check("menu senza «Prossime uscite»", not finds("^Prossime uscite$", ns=ns, text=True))
            check("menu con «Personalizzazione»", bool(finds("^Personalizzazione$", ns=ns, text=True)))
            tap("^Personalizzazione$", 3, text=True)
            shot("m_personalizzazione")
            for m in ("Essenziale", "Compatta"):
                tap("^" + m + "$", 1.5, text=True)
                ns = nodes()
                check("scelta «%s» evidente" % m, any(n["ck"] and n["d"].startswith(m + ".") for n in ns))
            tap("^Essenziale$", 1.5, text=True)
            launch(18)
            open_url("personalizzazione", 4)
            ns = nodes()
            check("«Essenziale» ricordata dopo il riavvio", any(n["ck"] and n["d"].startswith("Essenziale.") for n in ns))
            open_url("prodotto/ex14?q=ex14", 6)
            shot("g_ex14_essenziale")
            open_url("personalizzazione", 4)
            tap("^Compatta$", 1.5, text=True)
            back()
        else:
            back()
        screen(412, 1.3)
        launch(18)
        tap("^Impostazioni$", 2)
        shot("m_menu_testo130")
        if DOPO:
            swipe(H * 0.85, H * 0.5, 600)
            shot("m_menu_testo130_scorso")
            check("menu con testo grande: «Tema» raggiungibile", bool(finds("^Tema (chiaro|scuro)$", text=True)))
        back()

    if "effetti" in PARTI:
        # 3) effetti (prima e dopo): 412 dp e 360 dp, testo 100% e 130%, tema scuro e chiaro
        screen(412)
        launch(18)
        effetti("412_100_scuro")
        screen(360, 1.3)
        launch(18)
        effetti("360_130_scuro")
        screen(360, 1.0)
        launch(18)
        effetti("360_100_scuro", ["ex6_013", "lm_063_punto", "bt13_078_a_capo"])
        screen(412, 1.3)
        launch(18)
        effetti("412_130_scuro", ["ex6_013", "lm_063_punto", "bt4_026_controprova"])
        screen(412, 1.0, night=False)
        launch(18)
        effetti("412_100_chiaro", ["ex6_013", "lm_063_punto", "bt4_026_controprova", "ex14_012_controprova"])

    if "lunghi" in PARTI:
        for tag, wdp, sc in (("412_100_scuro", 412, 1.0), ("360_130_scuro", 360, 1.3)):
            screen(wdp, sc)
            launch(18)
            effetti(tag, LUNGHI)

    if "copertine" in PARTI:
        # 4) copertine: Home e Prodotti, due larghezze
        for wdp in (412, 360):
            screen(wdp)
            launch(18)
            c = cover_sizes(str(wdp))
            if DOPO and c.get("prodotti") and c.get("home"):
                check("copertine uguali a %d dp" % wdp, abs(c["prodotti"][0] - c["home"][0]) < 1.5, str(c))
            if DOPO and wdp == 412 and c.get("prodotti"):
                check("412 dp: copertina 177 × 248", abs(c["prodotti"][0] - 177) <= 1 and abs(c["prodotti"][1] - 248) <= 1, str(c["prodotti"]))
        screen(412)
        launch(18)
        open_url("prodotti", 5)
        if DOPO:
            check("Prodotti senza «In arrivo»", not finds("In arrivo"))

    screen(412)
    if "uscite" in PARTI:
        # 5) prossime uscite: niente calendario; ogni scheda di All'orizzonte apre la pagina del suo prodotto
        launch(18)
        for _ in range(8):
            if finds("^All.orizzonte$", 0.1, 0.8, text=True):
                break
            swipe(H * 0.75, H * 0.35)
        shot("u_home_orizzonte")
        if DOPO:
            check("nessun calendario delle uscite", not finds("Calendario", text=True))
        for code, name in (("EX14", "ex14_con_carte"), ("PB25", "pb25_senza_carte")):
            for _ in range(4):
                if finds(code + ", ", 0.1, 0.92):
                    break
                card0 = finds(r"^(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|Data da definire)", 0.1, 0.92)
                if not card0:
                    break
                y = mid(card0[0])[1]
                adb("shell", "input", "swipe", str(int(W * 0.8)), str(y), str(int(W * 0.3)), str(y), "400", must=True)
                time.sleep(2)
            if tap(code + ", ", 3.5, 0.1, 0.92):
                shot("u_pagina_" + name)
                if DOPO:
                    ns = nodes()
                    check("%s: si apre la sua pagina (In arrivo)" % code, bool(finds("^In arrivo", ns=ns, text=True)) and not finds("^All.orizzonte$", ns=ns, text=True))
                back(2.5)
                shot("u_ritorno_" + name)
                if DOPO:
                    check("%s: indietro torna alla Home su All'orizzonte" % code, bool(finds("^All.orizzonte$", text=True)))
            elif DOPO:
                check("%s in All'orizzonte" % code, False)

    if "link" in PARTI:
        # vecchi collegamenti alle uscite
        for path, name in (("prodotti?seg=soon", "seg_soon"), ("prodotto/up-PB25", "up_pb25"), ("prodotto/ex14", "ex14_futuro")):
            launch(16)
            open_url(path, 7)
            shot("u_link_" + name)
            if DOPO:
                ns = nodes()
                # Home su All'orizzonte: le pagine dei prodotti in arrivo si aprono solo dalla Home
                ok = bool(finds("^All.orizzonte$", ns=ns, text=True)) and not finds("^In arrivo|Calendario", ns=ns, text=True)
                check("collegamento %s → Home, All'orizzonte" % path, ok)

    if "chiusura" in PARTI:
        # 6) chiusura della scheda carta da PB14
        launch(16)
        pb14_close("senza_cambi", "x")
        pb14_close("regular", "x", ver(VER_REGULAR))
        pb14_close("ritocco_attiva", "back", ver(VER_ATTIVA))
        pb14_close("vicina", "drag", neighbour)
        # ricerca: posizione e testo restano
        open_url("carte?q=Angewomon&t=1", 6)
        b0 = [n["b"] for n in finds("Angewomon", 0.1, 0.95)][:3]
        a = [n for n in finds("Angewomon", 0.15, 0.9) if n["b"][2] - n["b"][0] < W * 0.6]
        if a:
            x0, y0, x1, y1 = a[0]["b"]
            tap_at((x0 + x1) // 2, y0 + (x1 - x0) // 2, 3)
            shot("c_ricerca_scheda")
            back(2.5)
            b1 = [n["b"] for n in finds("Angewomon", 0.1, 0.95)][:3]
            check("Ricerca: stessa posizione e stessa ricerca dopo la chiusura", b0 == b1, "%s → %s" % (b0, b1))
        shot("c_ricerca_dopo")

    if not DOPO and "agg" in PARTI:
        # per l'aggiornamento: vista a elenco e nomi «Estesa» salvati dall'app della Fase 1.1
        open_url("prodotto/pb14", 6)
        tap("^Nomi nella griglia", 2)
        tap("^Estesa$", 2, text=True)
        tap("^Vista a elenco$", 2)
        shot("g_elenco_salvato")
        # (in vista a elenco la 1.1 nasconde «Aa»: la scelta «Estesa» si controlla dopo l'aggiornamento)
        el = finds("^Vista a elenco$")
        check("1.1: vista a elenco scelta", bool(el and el[0]["sel"]))
    log("fine")
    ESITO = 1 if FAILS else 0
except Gone as e:
    log("FERMATA: " + str(e))
    ESITO = 2
finally:
    try:
        adb("shell", "settings", "put", "system", "font_scale", "1.0")
        adb("shell", "wm", "size", "reset")
        adb("shell", "cmd", "uimode", "night", "yes")
    except Exception:
        pass
    with open(os.path.join(OUT, FASE + "_misure.json"), "w") as f:
        json.dump(MIS, f, indent=1, ensure_ascii=False)
    log("esito", ESITO, "controlli non superati:", FAILS)
    sys.exit(ESITO)
