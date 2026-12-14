// Logica senza grafica del carosello principale della Home (Fase 1.1 del redesign immersivo, 13 dicembre 2026).
// Distanze in dp, tempi in ms. Prove: node --experimental-strip-types --test scripts/hero-pager.test.mjs
//
// Le schede stanno in fila e la fila si sposta (translateX) con animazioni eseguite dal telefono (thread UI).
// Dopo l'ultima scheda c'è una copia della prima (posizione n): il passaggio "ultima → prima" va avanti di una scheda
// fino alla copia e poi torna a 0 senza movimento visibile, invece di riavvolgere tutte le schede.

export const HERO_DWELL = 7000; // permanenza di una scheda
export const HERO_TRANSITION = 600; // passaggio automatico
export const HERO_SETTLE = 320; // assestamento dopo il dito
export const HERO_FLICK = 0.3; // velocità (dp/ms) oltre la quale un colpo breve cambia scheda

// posizione di arrivo dopo il dito. pos = scheda "frazionaria" sotto il dito (−x / larghezza della pagina),
// vx = velocità orizzontale (positiva verso destra, cioè verso la scheda precedente). Risultato fra 0 e n (n = copia).
export function settleTarget(pos: number, vx: number, n: number, from: number): number {
  if (!(n > 1) || !Number.isFinite(pos)) return 0;
  let k: number;
  if (vx <= -HERO_FLICK) k = Math.floor(pos) + 1;
  else if (vx >= HERO_FLICK) k = Math.ceil(pos) - 1;
  else k = Math.round(pos);
  // al massimo una scheda per gesto rispetto a quella di partenza
  k = Math.max(from - 1, Math.min(from + 1, k));
  return Math.max(0, Math.min(n, k));
}

// scheda vera (la copia n è la scheda 0)
export const wrap = (k: number, n: number) => (n > 0 ? ((k % n) + n) % n : 0);

// schede le cui immagini vanno caricate: quelle già caricate più la scheda in vista e le due vicine
export function nearSlides(loaded: readonly number[], idx: number, n: number): number[] {
  const s = new Set(loaded);
  if (n > 0) [idx, wrap(idx + 1, n), wrap(idx - 1, n)].forEach((k) => s.add(k));
  return [...s].sort((a, b) => a - b);
}

// tempo rimasto della permanenza, ripartendo dal punto raggiunto (0-1)
export const remaining = (p: number, dwell = HERO_DWELL) => Math.max(0, Math.round(dwell * (1 - Math.max(0, Math.min(1, p)))));

// trascinamento oltre i bordi (prima scheda verso destra senza giro, copia verso sinistra): resistenza elastica
export function rubber(x: number, min: number, max: number): number {
  if (x > max) return max + (x - max) * 0.35;
  if (x < min) return min + (x - min) * 0.35;
  return x;
}

// il carosello gira da solo solo se: più di una scheda, niente "Riduci movimento", Home in primo piano, app attiva,
// carosello in vista, dito non appoggiato e intro finita
export type AutoState = { n: number; reduce: boolean; focused: boolean; foreground: boolean; visible: boolean; touching: boolean; ready: boolean };
export const canAuto = (s: AutoState) => s.n > 1 && !s.reduce && s.focused && s.foreground && s.visible && !s.touching && s.ready;

// indicatori segmentati: larghezza di ogni segmento e stato (pieno, in corso, vuoto) rispetto alla scheda in vista
export function segments(total: number, n: number, gap: number) {
  if (!(n > 0)) return 0;
  return Math.max(0, (total - gap * (n - 1)) / n);
}
export const segState = (k: number, idx: number) => (k < idx ? "full" : k === idx ? "run" : "empty");

// soglia di visibilità del carosello ricavata dalla sua altezza (prima fissa a 320 dp con un banner di 420)
export const heroVisible = (y: number, h: number) => y < Math.max(120, h - 100);
