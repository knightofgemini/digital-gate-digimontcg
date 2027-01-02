// Dimensione delle carte sul sito (cursore "Dimensione delle carte"), senza grafica: prove in sito/prove/card-size.test.mjs
// Ogni tacca = una colonna. La misura si ricorda come tacche sotto il massimo, così si adatta a ogni schermo; di partenza una (scelta dell'utente)
export const BELOW = 1;
export const CARD_GAP = 20, PILE_GAP = 22;
// l'immagine grande è larga 480 px: oltre 528 pixel veri (480 × 1,1, come needsFull in data.ts) si vedrebbe sgranata
const SHARP = 528;
const MIN = 140;
const ROOM = 240; // sugli schermi molto densi resta comunque qualche tacca
type Range = [number, number]; // [meno colonne = carte più grandi, più colonne = carte più piccole]
export const colsAt = ([lo, hi]: Range, below: number) => Math.min(hi, lo + below);

// ---- elenchi
// larghezza minima della colonna che dà proprio n colonne in un elenco largo g
export const widthFor = (g: number, n: number) => Math.floor((g + CARD_GAP) / n) - CARD_GAP;
export function colsRange(g: number, dpr: number): Range {
  const max = Math.max(ROOM, SHARP / Math.max(1, dpr)), lo = Math.max(1, Math.ceil((g + CARD_GAP) / (max + CARD_GAP)));
  return [lo, Math.max(lo, Math.floor((g + CARD_GAP) / (MIN + CARD_GAP)))];
}

// ---- pile dei mazzi: colonne = pile da 4 copie per riga; le copie dietro sporgono di PILE_SHIFT
export const PILE_SHIFT = 15 / 104;
const FOUR = 1.433, PILE_MIN = 88, PILE_MAX = 304;
export const pileFor = (g: number, n: number) => Math.floor(((g + PILE_GAP) / n - PILE_GAP) / FOUR);
export function pileRange(g: number, dpr: number): Range {
  const max = Math.min(PILE_MAX, Math.max(ROOM, SHARP / Math.max(1, dpr))), lo = Math.max(1, Math.ceil((g + PILE_GAP) / (max * FOUR + PILE_GAP)));
  return [lo, Math.max(lo, Math.floor((g + PILE_GAP) / (PILE_MIN * FOUR + PILE_GAP)))];
}
