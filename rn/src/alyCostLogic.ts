// Costo di una carta in Digimon Alysion (gennaio 2027, richiesta dell'utente), versione normale: CP per crearla e CP che si
// riprendono smontandola, secondo la rarità (Game8 e altre guide). Le promo P-001…040 e le due carte limitate non si creano: si
// comprano nel negozio del gioco a 500 monete. Finiture Shine e Alternative Art costano di più e non sono qui.
export type AlyCost = { cp: number; back: number; coins: number };
const CP: Record<string, number> = { C: 40, U: 80, R: 200, SR: 800, SEC: 2400 };
export const SHOP_COINS = 500;
export function costOf(code: string, rar: string, restricted: string[]): AlyCost | null {
  if (/^P-/.test(code) || restricted.indexOf(code) >= 0) return { cp: 0, back: 0, coins: SHOP_COINS };
  const v = CP[(rar || "").trim().toUpperCase()];
  return v ? { cp: v, back: v / 4, coins: 0 } : null;
}
export function sumCost(l: { code: string; rar: string; n: number }[], restricted: string[]) {
  const r = { cp: 0, coins: 0 };
  l.forEach((x) => {
    const c = costOf(x.code, x.rar, restricted);
    if (c) (r.cp += c.cp * x.n), (r.coins += c.coins * x.n);
  });
  return r;
}
