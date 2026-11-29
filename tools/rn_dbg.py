# APK di prova "prova-fluidita": controlla che il pannello Prova della Home funzioni (foto con ogni interruttore).
import os, sys, time
OUT = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "rn_scroll.py")).read()
src = src[: src.index("try:\n    perf()")]
g = {"__name__": "rn_dbg"}
exec(compile(src, "rn_scroll.py", "exec"), g)
start, tap, shot, say, vswipe = g["start"], g["tap"], g["shot"], g["say"], g["vswipe"]
start("1")
shot("d0_home")
say("pulsante Prova:", tap("^Prova$"))
shot("d1_pannello")
for i, k in enumerate(["^In evidenza$", "^Sfumatura di In evidenza$", "^Capsula che si riempie$", "^Immagini tagliate", "^Immagini tagliate", "^Tutte le immagini"]):
    say(k, tap(k))
    time.sleep(2)
    shot("d%d_%d" % (2 + i, i))
tap("^In evidenza$")
tap("^Tutte le immagini")
tap("^Chiudi$")
time.sleep(3)
for _ in range(3):
    vswipe(up=True)
    time.sleep(1)
shot("d9_scorsa")
say("app viva:", bool(g["pid"]()))
