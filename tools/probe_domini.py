# Domini liberi, dai registri ufficiali (RDAP): 404 = libero, 200 = preso. analysis.yml, ids = nomi separati da virgola
import json, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
def get(u):
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"Accept": "application/rdap+json", "User-Agent": "curl/8"}), timeout=20) as r: return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500: return e.code, b""
        except Exception as e: pass
        time.sleep(3 * (k + 1))
    return 0, b""
B = {t: s[1][0] for s in json.loads(get("https://data.iana.org/rdap/dns.json")[1])["services"] for t in s[0]}
T = ["com", "app", "cards", "net"]
def one(d):
    c, b = get(B[d.split(".")[1]].rstrip("/") + "/domain/" + d); x = ""
    if c == 200: x = next((e["eventDate"][:10] for e in json.loads(b).get("events", []) if e["eventAction"] == "registration"), "")
    return {404: "LIBERO", 200: "preso " + x}.get(c, "? " + str(c))
print({t: B[t] for t in T})
for n in sys.argv[1].split(","):
    with ThreadPoolExecutor(4) as p: print(f"{n:20}", " | ".join(f"{t}: {r:17}" for t, r in zip(T, p.map(one, [n + "." + t for t in T]))), flush=True)
