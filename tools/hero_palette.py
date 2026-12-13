# Palette delle schede di "In evidenza" (Fase 2 del redesign immersivo, 13 dicembre 2026).
# Per ogni prodotto un colore d'accento ricavato dall'illustrazione: quella scelta nell'editor dei tagli (ramo home-art,
# documento tagli.json → immagini), altrimenti la keyvisual o il banner del ramo set-assets. Calcolo una volta sola
# (qui, non sul telefono): rn/src/heroPalette.json = {CODICE: "#rrggbb"}. I prodotti senza voce prendono il colore più
# frequente delle loro carte (heroTint in rn/src/heroPalette.ts).
# Uso (dalla cartella del progetto, con i rami home-art e set-assets scaricati):
#   git fetch --depth=1 origin +home-art:refs/remotes/origin/home-art +set-assets:refs/remotes/origin/set-assets
#   python3 tools/hero_palette.py
import colorsys, io, json, subprocess, sys
from PIL import Image

OUT = "rn/src/heroPalette.json"


def git_bytes(ref, path):
    r = subprocess.run(["git", "show", ref + ":" + path], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def lum(c):
    f = lambda x: x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])


def contrast(a, b):
    x, y = lum(a), lum(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def accent(raw):
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    im.thumbnail((96, 96))
    bins = [[0.0, 0.0, 0.0, 0.0] for _ in range(24)]  # peso, r, g, b
    for r, g, b in (im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata()):
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if s < 0.28 or v < 0.22:
            continue
        w = s * s * v
        k = int(h * 24) % 24
        bins[k][0] += w
        bins[k][1] += r * w
        bins[k][2] += g * w
        bins[k][3] += b * w
    # colore che domina l'illustrazione (con i due vicini, per non dividere una tinta fra due caselle)
    best, bw = None, 0
    for k in range(24):
        w = bins[k][0] + 0.5 * (bins[k - 1][0] + bins[(k + 1) % 24][0])
        if w > bw:
            best, bw = k, w
    if best is None or bins[best][0] == 0:
        return None
    w = bins[best][0]
    r, g, b = bins[best][1] / w, bins[best][2] / w, bins[best][3] / w
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    # accento leggibile su fondo scuro: saturo e luminoso (testo scuro sopra il pulsante)
    s = max(0.55, min(0.85, s))
    v = max(0.88, v)
    r, g, b = colorsys.hsv_to_rgb(h, s, v)
    # schiarito finché si legge sul fondo scuro della Home (contrasto 5:1, così anche il testo scuro sul pulsante)
    while contrast((r, g, b), (11 / 255, 17 / 255, 32 / 255)) < 5 and s > 0.2:
        s -= 0.04
        r, g, b = colorsys.hsv_to_rgb(h, s, 1.0)
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


def main():
    out = {}
    src = {}
    idx = subprocess.run(["git", "ls-tree", "-r", "--name-only", "refs/remotes/origin/set-assets"], capture_output=True, text=True).stdout.split()
    codes = sorted({p.split("/")[0] for p in idx if "/" in p})
    for code in codes:
        for name in ("keyvisual.jpg", "banner.jpg"):
            raw = git_bytes("refs/remotes/origin/set-assets", code + "/" + name)
            if raw:
                c = accent(raw)
                if c:
                    out[code], src[code] = c, "set-assets/" + name
                    break
    tagli = git_bytes("refs/remotes/origin/home-art", "tagli.json")
    if tagli:
        imgs = json.loads(tagli).get("immagini", {})
        for key, im in imgs.items():
            if "@" in key:  # immagini solo per il banner o per il logo
                continue
            raw = git_bytes("refs/remotes/origin/home-art", "img/" + im["asset"])
            c = accent(raw) if raw else None
            if c:
                out[im.get("code") or key], src[im.get("code") or key] = c, "home-art"
    # colori scelti a mano (tools/hero_palette_fix.json) prima di tutto
    try:
        fix = json.load(open("tools/hero_palette_fix.json"))
    except FileNotFoundError:
        fix = {}
    for k, v in fix.items():
        if not k.startswith("_"):
            out[k], src[k] = v, "a mano"
    with open(OUT, "w") as f:
        json.dump(dict(sorted(out.items())), f, indent=0, separators=(",", ":"))
        f.write("\n")
    for k in ("BT24", "BT14"):
        print(k, out.get(k), src.get(k))
    print(len(out), "prodotti")


if __name__ == "__main__":
    sys.exit(main())
