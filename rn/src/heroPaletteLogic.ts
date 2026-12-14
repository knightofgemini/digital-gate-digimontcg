// Colori delle schede di "In evidenza" (Fase 2 del redesign immersivo, 13 dicembre 2026). Senza import: provato da
// scripts/hero-palette.test.mjs. Le palette sono calcolate una volta (tools/hero_palette.py → heroPalette.json) e
// memorizzate; per i prodotti senza voce si usa il colore più frequente fra le carte del prodotto.

// colori delle carte (stessi nomi dei dati) in versione accento, leggibili su fondo scuro
export const CARD_TINT: Record<string, string> = {
  Red: "#ff6b5e",
  Blue: "#5fb2ff",
  Yellow: "#ffd34d",
  Green: "#4fd68a",
  Black: "#a9b6cc",
  Purple: "#b48cff",
  White: "#e8edf7",
};
// arancione di Digital Gate: ultimo ripiego (la barra in basso resta sempre arancione)
export const BRAND = "#ff7a3d";

export function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number) {
  const c = hexRgb(hex) || hexRgb(BRAND)!;
  return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
}
// luminanza relativa (WCAG)
export function luminance(hex: string) {
  const c = hexRgb(hex);
  if (!c) return 0;
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
export function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
// testo sul pulsante colorato: scuro o bianco, quello che si legge meglio
export const DARK_INK = "#140a02";
export const inkOn = (hex: string) => (contrast(hex, DARK_INK) >= contrast(hex, "#ffffff") ? DARK_INK : "#ffffff");

// colore più frequente fra le carte (colors = elenco dei colori di ogni carta); a parità l'ordine di CARD_TINT
export function tintFromCards(colors: string[][]): string | null {
  const n: Record<string, number> = {};
  for (const cs of colors) for (const c of cs || []) if (CARD_TINT[c]) n[c] = (n[c] || 0) + 1 / Math.max(1, cs.length);
  let best: string | null = null;
  for (const k of Object.keys(CARD_TINT)) if (n[k] && (!best || n[k] > n[best])) best = k;
  return best ? CARD_TINT[best] : null;
}

// palette di una scheda: accento (pulsante, indicatore), testo del pulsante, luce di sfondo
export type HeroTint = { accent: string; ink: string; glow: string };
export function paletteOf(accent: string | null | undefined): HeroTint {
  const a = accent && hexRgb(accent) ? accent : BRAND;
  return { accent: a, ink: inkOn(a), glow: rgba(a, 0.26) };
}
