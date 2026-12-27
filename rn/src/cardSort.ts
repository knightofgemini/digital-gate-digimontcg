// "Ordina per" nei Filtri (16 dicembre 2026, Fase 3, richiesta dell'utente: "nei filtri aggiungi un ordinamento numerico
// per codice o per possedute"). Senza import: chi chiama passa le date dei prodotti e le copie possedute (prove in
// scripts/card-sort.test.mjs). k: recent = dal prodotto più recente (data del prodotto della carta), num = per codice,
// own = prima le possedute, miss = prima le mancanti. d: 1 = verso naturale (più recenti prima, codici crescenti),
// -1 = al contrario (per own/miss vale per l'ordine dei codici dentro i due gruppi).
import { tx } from "./i18n.ts";
export type SortKey = "recent" | "num" | "own" | "miss";
export type CardSortT = { k: SortKey; d: 1 | -1 };
export const SORT_NAMES: Record<SortKey, string> = { recent: tx("Più recenti"), num: tx("Numero (codice)"), own: tx("Possedute prima"), miss: tx("Mancanti prima") };
export const SORT_KEYS: SortKey[] = ["recent", "num", "own", "miss"];

type C = { code: string; k: string; set: string; suf?: string };

// codice spezzato in prefisso e numero ("BT12-034" → ["BT", 12, 34]; "P-035" → ["P", 0, 35])
function codeParts(code: string): [string, number, number] {
  const m = /^([A-Za-z]+)(\d*)-(\d+)/.exec(code);
  if (!m) return [code, 0, 0];
  return [m[1].toUpperCase(), m[2] ? +m[2] : 0, +m[3]];
}
export function cmpCode(a: C, b: C): number {
  const x = codeParts(a.code),
    y = codeParts(b.code);
  if (x[0] !== y[0]) return x[0] < y[0] ? -1 : 1;
  return x[1] - y[1] || x[2] - y[2] || ((a.suf || "") < (b.suf || "") ? -1 : (a.suf || "") > (b.suf || "") ? 1 : 0);
}

export function sortCards<T extends C>(list: T[], s: CardSortT, dateOf: (setId: string) => string, qty: (k: string) => number): T[] {
  const idx = new Map<T, number>();
  list.forEach((c, i) => idx.set(c, i));
  const base = (a: T, b: T) => (idx.get(a) as number) - (idx.get(b) as number);
  const num = (a: T, b: T) => s.d * cmpCode(a, b) || base(a, b);
  const out = list.slice();
  if (s.k === "recent")
    out.sort((a, b) => {
      const da = dateOf(a.set) || "",
        db = dateOf(b.set) || "";
      return (da < db ? 1 : da > db ? -1 : 0) * s.d || base(a, b) * s.d;
    });
  else if (s.k === "num") out.sort(num);
  else {
    const first = s.k === "own" ? 1 : 0;
    out.sort((a, b) => {
      const oa = qty(a.k) > 0 ? 1 : 0,
        ob = qty(b.k) > 0 ? 1 : 0;
      return oa !== ob ? (oa === first ? -1 : 1) : num(a, b);
    });
  }
  return out;
}
