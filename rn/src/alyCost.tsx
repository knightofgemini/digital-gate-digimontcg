import { loc, tx } from "./i18n";
import { ALY_RESTR, BYKEY, Card, inAly } from "./data";
import { AlyCost, costOf, sumCost } from "./alyCostLogic";

const num = (v: number) => v.toLocaleString(loc(), { useGrouping: "always" } as any);
export const cpText = (v: number) => num(v) + " CP";
export const coinText = (v: number) => num(v) + tx(" monete");
// solo per le carte ammesse in Alysion, versione normale
export const alyCost = (c: Card): AlyCost | null => (inAly(c) ? costOf(c.code, c.rar, ALY_RESTR) : null);
export function costText(c: Card): string {
  const x = alyCost(c);
  return x ? (x.cp ? cpText(x.cp) : coinText(x.coins)) : "";
}
// mazzo: {chiave: copie}
export function deckCost(cards: Record<string, number>) {
  return sumCost(Object.keys(cards).filter((k) => BYKEY[k]).map((k) => ({ code: BYKEY[k].code, rar: BYKEY[k].rar, n: cards[k] })), ALY_RESTR);
}
export const totalText = (x: { cp: number; coins: number }) => [x.cp ? cpText(x.cp) : "", x.coins ? coinText(x.coins) : ""].filter(Boolean).join(" + ");
// righe "Synthesize / Disassemble" (termini del gioco, uguali nelle due lingue) oppure "Negozio" della scheda carta
export function costRows(c: Card): [string, string][] {
  const x = alyCost(c);
  return !x ? [] : x.cp ? [["Synthesize", cpText(x.cp)], ["Disassemble", cpText(x.back)]] : [[tx("Nel negozio"), coinText(x.coins)]];
}
