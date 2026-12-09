# scarica le immagini grandi di alcune carte (dal deposito del sito e dalle fonti ufficiali) in analysis/
import sys, os, urllib.request
os.makedirs("analysis", exist_ok=True)
for k in sys.argv[1].split(","):
    for name, url in [("site", "https://knightofgemini.github.io/digital-gate-digimontcg/img/f/%s.webp" % k),
                      ("taka", "https://raw.githubusercontent.com/TakaOtaku/Digimon-Card-App/main/src/assets/images/cards/eng/%s.webp" % k)]:
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
            open("analysis/%s_%s.webp" % (k, name), "wb").write(d); print(k, name, len(d))
        except Exception as e:
            print(k, name, "ERR", e)
