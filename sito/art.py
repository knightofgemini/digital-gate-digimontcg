#!/usr/bin/env python3
"""Illustrazioni per gli schermi larghi: In evidenza (hero/) e copertine verticali (cover/), dal materiale ufficiale già
raccolto nel ramo set-assets. Uso: art.py CARTELLA_USCITA art.json. I tagli fatti nell'editor dell'app ("Tagli della
Home") hanno sempre la precedenza (rn/src/homeArt.tsx): qui c'è solo il ripiego. Un prodotto nuovo senza voce in HERO usa
il suo banner; aggiungere una voce = file del ramo set-assets e ritaglio x0,y0,x1,y1 in frazioni, senza scritte."""
import io, json, pathlib, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter
RAW = "https://raw.githubusercontent.com/knightofgemini/digital-gate-digimontcg/"
out, jout = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
HERO = {
    "EX14": ("set-assets/EX14/banner.jpg", .36, 0, 1, .655), "BT28": ("set-assets/BT28/banner.jpg", 0, 0, .66, .6),
    "ST27": ("set-assets/ST27/banner.jpg", .36, .1, 1, .7), "ST26": ("set-assets/ST26/banner.jpg", .31, 0, 1, .8),
    "ST25": ("set-assets/ST25/banner.jpg", .31, 0, 1, .8), "LM09": ("home-art/img/LM09.webp", 0, 0, 1, 1),
    "PB27": ("set-assets/PB27/promo.jpg", 0, .02, 1, .365), "PB25": ("set-assets/PB25/promo.jpg", 0, .12, 1, .73),
    "BT27": ("set-assets/BT27/keyvisual.webp", .62, 0, .985, 1), "BT26": ("set-assets/BT26/keyvisual.webp", .62, 0, 1, 1),
    "BT25": ("set-assets/BT25/keyvisual.jpg", .56, 0, 1, 1), "EX13": ("set-assets/EX13/keyvisual.webp", 0, 0, .40, 1),
    "EX12": ("set-assets/EX12/keyvisual.jpg", 0, 0, .42, 1),
}
# coppie di Starter con la stessa illustrazione, o scritte che uscirebbero dal riquadro: resta la copertina dell'app
NO_COVER = {"ST18", "ST19", "ST20", "ST21", "ST25", "ST26", "PB21", "BT26"}
def get(p):
    return urllib.request.urlopen(RAW + urllib.parse.quote(p), timeout=40).read()
def img(p):
    im = Image.open(io.BytesIO(get(p))); im.load(); return im.convert("RGB")
def hero(a):
    c, (p, x0, y0, x1, y1) = a
    try:
        im = img(p); W, H = im.size; im = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
        up = im.width < 1300; im = im.resize((1300, round(im.height * 1300 / im.width)), Image.LANCZOS)
        if up: im = im.filter(ImageFilter.UnsharpMask(1.6, 70, 2))
        im.save(out / "hero" / (c + ".webp"), "WEBP", quality=86); return c
    except Exception as e: print("In evidenza, manca", c, e)
def cover(a):
    c, p = a
    try:
        im = img("set-assets/" + p); W, H = im.size; y = round(H * (.73 if H < 900 else .785)); w = min(W, round(y * 65 / 91)); x = (W - w) // 2
        im.crop((x, 0, x + w, y)).resize((520, 728), Image.LANCZOS).save(out / "cover" / (c + ".webp"), "WEBP", quality=86); return c
    except Exception as e: print("copertina, manca", c, e)
for d in ("hero", "cover"): (out / d).mkdir(parents=True, exist_ok=True)
cov = {}
try:
    for e in json.loads(get("set-assets/index.json")):
        f = (e.get("file") or {}).get("keyvisual-verticale")
        if f and e["codice"] not in NO_COVER: cov[e["codice"]] = f["file"]
except Exception as e: print("indice di set-assets non disponibile:", e)
with ThreadPoolExecutor(6) as ex:
    r = {"hero": [c for c in ex.map(hero, HERO.items()) if c], "cover": [c for c in ex.map(cover, cov.items()) if c]}
jout.write_text(json.dumps(r)); print("illustrazioni larghe:", len(r["hero"]), "copertine:", len(r["cover"]))
