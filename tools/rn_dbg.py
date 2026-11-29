# APK di prova "prova-fluidita": controlla che il pannello Prova della Home funzioni (foto con ogni interruttore).
import os, sys, time
OUT = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "rn_scroll.py")).read()
src = src[: src.index("try:\n    perf()")]
g = {"__name__": "rn_dbg"}
exec(compile(src, "rn_scroll.py", "exec"), g)
start, tap, shot, say, vswipe = g["start"], g["tap"], g["shot"], g["say"], g["vswipe"]
adb = g["adb"]
H = g["H"]
f = H / 2400.0
def at(y):
    adb("shell", "input", "tap", "540", str(int(y * f)))
    time.sleep(3)
# uiautomator non riesce a leggere la Home mentre la capsula si muove: tocchi a coordinate (Pixel 6, 1080x2400)
start("1")
shot("d0_home")
adb("shell", "input", "tap", "966", str(int(2092 * f)))
time.sleep(3)
shot("d1_pannello")
rows = [1528, 1633, 1738, 1843, 1843, 1948]
for k, y in enumerate(rows):
    at(y)
    shot("d%d_%d" % (2 + k, k))
for _ in range(3):
    vswipe(up=True)
    time.sleep(1)
shot("d9_scorsa")
say("app viva:", bool(g["pid"]()))
