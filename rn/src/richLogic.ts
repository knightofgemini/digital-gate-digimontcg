// Spazi fra le righe del testo delle carte (13 dicembre 2026, Fase 1.2), senza grafica: si prova con node
// (scripts/rich-gap.test.mjs). Il testo resta com'è: queste funzioni lo leggono soltanto.

// spazio in più (dp) sopra una frase che segue una riga di sole capsule (es. EX6-013: "[On Play] ＜Draw 1＞" e sotto
// "If played from digivolution cards…"): le capsule scendono di circa 3,5 dp (ICO_DY) e la frase sembrava attaccata
export const CAPS_GAP = 4;
const CAPS = /\[[^\]\n]+\]|＜[^＞\n]+＞|⟦[^⟧\n]+⟧/g;
// punti elenco ignorati solo per capire con cosa comincia la riga
const BULLET = /^[\s ]*(?:[・•●▪︎◦‧·][\s ]*)?/;

// la riga è fatta solo di capsule ([…], ＜…＞, ⟦…⟧), con almeno una keyword ＜…＞
export function capsOnly(line: string) {
  const s = String(line);
  if (!/＜[^＞\n]+＞/.test(s)) return false;
  return s.replace(CAPS, "").replace(/[\s ]+/g, "") === "";
}
// la riga comincia con una frase (non con una capsula), ignorando spazi e un eventuale punto elenco
export function startsWithText(line: string) {
  const s = String(line).replace(BULLET, "");
  return s.length > 0 && !/^[\[＜⟦]/.test(s);
}
// spazio da aggiungere sopra la riga next, che segue prev
export function capsGap(prev: string, next: string) {
  return capsOnly(prev) && startsWithText(next) ? CAPS_GAP : 0;
}
