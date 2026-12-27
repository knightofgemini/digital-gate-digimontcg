"""Pulsanti ufficiali "Accedi con Google" (developers.google.com/identity/branding-guidelines): scarica il pacchetto di Google. Con analysis.yml."""
import io, pathlib, re, urllib.request, zipfile
out = pathlib.Path("analysis"); out.mkdir(exist_ok=True)
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
log = []
page = get("https://developers.google.com/identity/branding-guidelines").decode("utf-8", "replace")
links = sorted(set(re.findall(r'(?:https:)?//?[^"\' ]*signin-assets[^"\' ]*|[^"\' ]*\.zip', page)))
log.append("collegamenti: " + repr(links))
for u in links + ["https://developers.google.com/static/identity/images/signin-assets.zip"]:
    u = "https:" + u if u.startswith("//") else "https://developers.google.com" + u if u.startswith("/") else u
    try:
        z = zipfile.ZipFile(io.BytesIO(get(u))); log.append(u + " ok"); log += z.namelist()
        for n in z.namelist():
            if n.endswith(".svg") and "MACOSX" not in n and re.search("web", n, re.I): p = out / re.sub(r"[^\w.-]+", "_", n); p.write_bytes(z.read(n))
        break
    except Exception as e: log.append(u + " " + repr(e))
(out / "log.txt").write_text("\n".join(log), encoding="utf-8")
