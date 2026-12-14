// Palette di un prodotto per "In evidenza" (Fase 2 del redesign immersivo): precalcolata (heroPalette.json), poi colore
// più frequente delle carte, poi l'arancione di Digital Gate. Memorizzata: si calcola una volta per prodotto e si
// rifà solo quando cambia il catalogo (carte nuove arrivate ad app aperta).
import PAL from "./heroPalette.json";
import { SETS, cardsOfSet, onData } from "./data";
import { type HeroTint, paletteOf, tintFromCards } from "./heroPaletteLogic";

const MEMO = new Map<string, HeroTint>();
onData(() => MEMO.clear());

export function heroTint(code: string): HeroTint {
  let p = MEMO.get(code);
  if (p) return p;
  let a: string | null = (PAL as Record<string, string>)[code] || null;
  if (!a) {
    const s = SETS.find((x) => x.code === code);
    if (s) a = tintFromCards(cardsOfSet(s.id).filter((c) => !c.suf).map((c) => c.colors));
  }
  p = paletteOf(a);
  MEMO.set(code, p);
  return p;
}
