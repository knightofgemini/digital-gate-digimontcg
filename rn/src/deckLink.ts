// Lista compatta di un mazzo per i collegamenti condivisi e i mazzi pubblicati (29 dicembre 2026): "BT1-010x4.BT5-086_P1x2" = numero di carta,
// versione alternativa e copie. Il server controlla lo stesso formato (LISTA in sito/server/_worker.js). Prove: scripts/deck-link.test.mjs
export type Pick = { code: string; img?: string; k: string }; // img manca nella versione base
const imgOf = (c: Pick) => c.img || c.code;
export function encodeList(cards: Record<string, number>, byKey: (k: string) => Pick | undefined): string {
  const n: Record<string, number> = {};
  Object.keys(cards).forEach((k) => {
    const c = byKey(k);
    if (c && cards[k] > 0) n[imgOf(c)] = (n[imgOf(c)] || 0) + cards[k];
  });
  return Object.keys(n)
    .sort()
    .map((x) => x + "x" + n[x])
    .join(".");
}
// versione che questo catalogo non ha: la prima di quel numero; numero sconosciuto: contato in unknown
export function findPick(img: string, byCode: (code: string) => Pick[] | undefined): Pick | null {
  const l = byCode(img.split("_")[0]) || [];
  return l.find((c) => imgOf(c) === img) || l[0] || null;
}
export function decodeList(s: string, byCode: (code: string) => Pick[] | undefined): { cards: Record<string, number>; unknown: number } {
  const cards: Record<string, number> = {};
  let unknown = 0;
  String(s || "")
    .split(".")
    .slice(0, 80)
    .forEach((x) => {
      const m = /^([A-Z]{1,3}\d{0,2}-\d{2,3}(?:_[A-Z0-9]{1,8})?)x([1-9]\d?)$/.exec(x);
      if (!m) return;
      const c = findPick(m[1], byCode);
      if (c) cards[c.k] = (cards[c.k] || 0) + +m[2];
      else unknown += +m[2];
    });
  return { cards, unknown };
}
