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
