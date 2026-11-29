# Dove va il tempo della CPU mentre si scorre la Home (30 novembre 2026, segnalato dall'utente: sul telefono la Home
# scorre a 4-10 fotogrammi al secondo con la scheda grafica quasi ferma, quindi il collo di bottiglia è la CPU).
# Uso: python3 tools/rn_prof.py OUT (emulatore con adb root, APK installato). simpleperf registra l'app mentre si
# scorre e scrive in OUT i riepiloghi: tempo per thread, per libreria e le funzioni più costose di ogni thread.
import os, subprocess, sys, time
sys.argv = [sys.argv[0], sys.argv[1]]
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "rn_scroll.py")).read()
src = src[: src.index("try:\n    perf()")]
g = {"__name__": "rn_prof"}
exec(compile(src, "rn_scroll.py", "exec"), g)
adb, say, start, top, vswipe, shot, pid, hswipe = g["adb"], g["say"], g["start"], g["top"], g["vswipe"], g["shot"], g["pid"], g["hswipe"]
PKG = g["PKG"]


def rep(name, *args):
    out = adb("shell", "simpleperf", "report", "-i", "/data/local/tmp/p.data", *args)
    with open(os.path.join(OUT, name + ".txt"), "w") as f:
        f.write(out)
    return out


def record(tag, secs, action):
    p = pid()
    adb("shell", "rm", "-f", "/data/local/tmp/p.data")
    rec = subprocess.Popen(["adb", "shell", "simpleperf", "record", "-p", p, "--duration", str(secs), "-f", "1000", "--call-graph", "fp", "-o", "/data/local/tmp/p.data"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    time.sleep(1.5)
    action()
    o, _ = rec.communicate(timeout=secs + 60)
    say("[%s] simpleperf: %s" % (tag, o.strip()[-300:]))
    t = rep(tag + "_thread", "--sort", "comm")
    say("[%s] tempo per thread:\n%s" % (tag, "\n".join(t.splitlines()[:30])))
    rep(tag + "_dso", "--sort", "comm,dso", "--percent-limit", "0.5")
    for c in ("RenderThread", "mqt_v_js", "imon.settracker", "mqt_v_native"):
        rep(tag + "_sym_" + c.replace(".", "_"), "--comms", c, "--sort", "dso,symbol", "--percent-limit", "0.3")
        rep(tag + "_tree_" + c.replace(".", "_"), "--comms", c, "--children", "--sort", "symbol", "--percent-limit", "2", "-g", "caller", "--max-stack", "18")


adb("root")
time.sleep(4)
adb("wait-for-device")
start("1")
shot("p0")
say("pid", pid())


def scroll():
    for _ in range(7):
        vswipe(up=True)
        time.sleep(0.6)
    for _ in range(7):
        vswipe(up=False)
        time.sleep(0.6)


top()
record("scorre", 16, scroll)
top()
time.sleep(2)
record("ferma", 8, lambda: None)
shot("p1")
