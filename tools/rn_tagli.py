# prova leggera: niente gesti, solo collegamenti e foto (ogni comando ha un limite di tempo)
import os, subprocess, sys, time
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
PKG = "app.digimon.settracker"
def adb(*a, t=60):
    try: return subprocess.run(["adb", *a], capture_output=True, timeout=t).stdout
    except subprocess.TimeoutExpired: print("TEMPO SCADUTO", a, flush=True); return b""
def shot(n):
    b = adb("exec-out", "screencap", "-p", t=120)
    open(f"{OUT}/{n}.png", "wb").write(b); print(n, len(b), flush=True)
for k in ("animator_duration_scale", "transition_animation_scale", "window_animation_scale"): adb("shell", "settings", "put", "global", k, "0")
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
def go(u, w): adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", u, PKG, t=120); time.sleep(w)
go("digitalgate://", 60); shot("a_home1")
adb("shell", "am", "force-stop", PKG); go("digitalgate://", 45); shot("a_home2")
go("digitalgate://prodotti?tipo=BT", 25); shot("b_prodotti")
go("digitalgate://prodotti?tipo=EX", 20); shot("b_prodotti_ex")
go("digitalgate://?hz=1", 30); shot("c_orizzonte")
time.sleep(20); shot("c_orizzonte2")
adb("shell", "am", "force-stop", PKG); go("digitalgate://?hz=1", 60); shot("c_orizzonte3")
print(adb("logcat", "-d", "-s", "ReactNativeJS:E", "AndroidRuntime:E").decode(errors="replace")[-2500:])
