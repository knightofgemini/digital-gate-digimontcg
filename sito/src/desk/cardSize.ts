// Grandezza delle carte negli elenchi del sito (cursore "Dimensione delle carte"), senza grafica: prove in sito/prove/card-size.test.mjs
export const CARD_W = 172; // misura di partenza
export const CARD_GAP = 20;
const MIN = 140;
const ROOM = 240; // sugli schermi molto densi resta comunque qualche scatto
// l'immagine grande è larga 480 px: oltre 528 pixel veri (480 × 1,1, come needsFull in data.ts) si vedrebbe sgranata
const SHARP = 528;
export const colsOf = (g: number, w: number) => Math.max(1, Math.floor((g + CARD_GAP) / (w + CARD_GAP)));
// larghezza minima della colonna che dà proprio n colonne in un elenco largo g
export const widthFor = (g: number, n: number) => Math.floor((g + CARD_GAP) / n) - CARD_GAP;
// [meno colonne = carte più grandi, più colonne = carte più piccole]
export function colsRange(g: number, dpr: number): [number, number] {
  const max = Math.max(ROOM, SHARP / Math.max(1, dpr));
  return [Math.max(1, Math.ceil((g + CARD_GAP) / (max + CARD_GAP))), colsOf(g, MIN)];
}
// la misura ricordata, adattata a un elenco largo g: in una pagina più stretta una colonna in meno darebbe carte sgranate
export const fitW = (w: number, g: number, dpr: number) => (g ? Math.min(w, widthFor(g, colsRange(g, dpr)[0])) : w);

// ---- pile dei mazzi: larghezza di una carta; le copie dietro sporgono di PILE_SHIFT
export const PILE_W = 104, PILE_STEP = 8, PILE_SHIFT = 15 / 104;
const PILE_MIN = 88, PILE_MAX = 304;
// la pila più larga (4 copie) sta sempre nella pagina; stessi limiti di nitidezza degli elenchi
export function pileRange(g: number, dpr: number): [number, number] {
  const m = Math.min(PILE_MAX, SHARP / Math.max(1, dpr), g ? g / (1 + 3 * PILE_SHIFT) : PILE_MAX);
  return [PILE_MIN, Math.max(PILE_W, PILE_MIN + Math.floor((m - PILE_MIN) / PILE_STEP) * PILE_STEP)];
}
