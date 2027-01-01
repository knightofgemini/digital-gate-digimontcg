"""Prepara src/alysion.json (formato Digimon Alysion) dalla risposta di tools/fetch_alysion.py.

  python3 tools/make_alysion.py CARTELLA/grezzo.json

Le carte già in src/data.json restano quelle del catalogo; qui stanno solo l'elenco delle ammesse, le buste, il numero
usato nel gioco (BD1-005) per le carte che nel catalogo hanno quello stampato (BD01-05), le limitate e le carte che
esistono solo nel gioco, nello stesso formato di data.json.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# nessuna lista ufficiale trovata: fonte https://game8.co/games/Digimon-Alysion/archives/638252 (novembre 2026)
LIMITATE = ["BT2-047", "BT3-103"]
BUSTE = [("BD-01", "New Evolution", "2026-11-25"), ("BD-02", "Ultimate Power", "2026-11-25"), ("BD-03", "Union Impact", "2026-11-25"),
         ("BD-04", "Great Legend", "2026-11-25"), ("BD-05", "Battle of Omni", "2026-12-23")]

# testi dell'API diversi da quelli sulle carte (controllati sulle immagini il 1 gennaio 2027)
CORREZIONI = {"BD2-010": [("if you have a [Diaboromon]", "if you have any [Diaboromon]")],
              "BD5-004": [("[blocker]", "＜Blocker＞")]}  # BD5-005 dice davvero "Mukuro Kusakabe"

def nat(s): return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", s)]
def s(v): return "" if v is None else str(v).strip()

def main(src):
    D = json.load(open(os.path.join(ROOT, "src/data.json"), encoding="utf-8"))
    mine = {c[0]: c for c in D["cards"]}
    # parole chiave del catalogo: l'API scrive [Blocker], le carte hanno ＜Blocker＞
    kw = {re.sub(r"[ +\-−]*\d+$", "", k).strip() for c in D["cards"] for t in c[11:15] for k in re.findall(r"＜([^＞]+)＞", t)}
    def testo(t):
        def f(m):
            k = m[1]
            return "＜" + k + "＞" if re.sub(r"[ +\-−]*\d+$", "", k).strip() in kw else m[0]
        return re.sub(r"\[([^\[\]]+)\]", f, s(t)).replace("\r", "")
    pool, num, carte, img = [], {}, [], {}
    for c in json.load(open(src, encoding="utf-8")):
        n, g = s(c.get("card_number")).upper(), s(c.get("alysion_display_number")).upper()
        m = re.fullmatch(r"(BD|SD)0*(\d+)-0*(\d+)", n)
        std = f"{m[1]}{int(m[2]):02d}-{int(m[3]):02d}" if m else n
        if std in mine:
            # stesso numero ma nome diverso = la stampata e quella del gioco non sono la stessa carta
            a, b = (re.sub(r"\W", "", x).lower() for x in (mine[std][1], s(c["name"])))
            if a != b: sys.exit(f"{std}: nel catalogo è {mine[std][1]}, qui {c['name']}")
            pool.append(std)
            if g and g != std: num[std] = g
            continue
        if not m or not g: sys.exit(f"{n}: carta sconosciuta e senza numero del gioco")
        evo = "; ".join(f"Lv.{c.get('evolution_level' + x) or c['evolution_level']} {c['evolution_color' + x]}: {c['evolution_cost' + x]}"
                        for x in ("", "2") if c.get("evolution_color" + x) and c.get("evolution_cost" + x) is not None)
        d, u = c["type"] == "Digimon", c["type"] == "Digi-Egg"
        extra = "[Rule] " + testo(c["rule_text"]) if s(c.get("rule_text")) else ""
        inh, sec = (testo(c.get("source_effect")), testo(c.get("alt_effect")))
        carte.append([g, s(c.get("alysion_display_name")) or s(c["name"]), f"Lv.{c['level']}" if d or u else "", "/".join(x for x in (c["color"], c.get("color2")) if x), c["type"],
                      s(c.get("form")), s(c.get("attribute")), s(c.get("full_digi_type")), s(c["dp"]) if d else "", "" if u else s(c["play_cost"]), evo,
                      "\n".join(l for l in testo(c.get("main_effect")).split("\n") if not l.startswith("[Rule]")), inh, sec, extra, s(c["rarity"]).upper(), "alysion"])
        for a, b in CORREZIONI.get(g, []):
            if not any(a in t for t in carte[-1][11:15]): sys.exit(f"{g}: correzione da rivedere ({a})")
            carte[-1][11:15] = [t.replace(a, b) for t in carte[-1][11:15]]
        pool.append(g); img[g] = c["image_url"]
    pool.sort(key=nat); carte.sort(key=lambda c: nat(c[0]))
    assert len(pool) == len(set(pool)) and all(x in pool for x in LIMITATE)
    mazzi = json.load(open(os.path.join(ROOT, "tools/alysion_decks.json"), encoding="utf-8"))["mazzi"]
    for m in mazzi:
        fuori = [x for x in m[4] if x.split("x")[0] not in pool]
        if fuori: sys.exit(f"{m[0]}: carte non ammesse {fuori}")
    out = {"restricted": LIMITATE, "packs": [[a, b, d] for a, b, d in BUSTE], "decks": mazzi, "num": num, "pool": pool, "cards": carte}
    json.dump(out, open(os.path.join(ROOT, "src/alysion.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(img, open(os.path.join(os.path.dirname(src), "immagini.json"), "w"), indent=0)
    print("ammesse", len(pool), "- solo nel gioco", len(carte), "- numeri del gioco", num)

main(sys.argv[1])
