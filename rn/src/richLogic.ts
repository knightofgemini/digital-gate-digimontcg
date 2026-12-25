// Righe del testo delle carte, senza grafica: si prova con node (scripts/rich-lines.test.mjs).
// 25 dicembre 2026 (richiesta dell'utente: "armonizzare la distanza tra le righe, siano di sole parole o parole e tag"):
// una sola interlinea per tutte le righe (RICH_LH), al posto dei 4 dp in più sopra alcune frasi (capsGap, Fase 1.2).
// Il testo stampato resta com'è: queste funzioni lo leggono soltanto.

// interlinea di ogni riga, in rapporto alla grandezza del testo (15 → 24 dp)
export const RICH_LH = 1.6;
export const richLH = (fs: number) => Math.round(fs * RICH_LH);
// una capsula in un blocco suo (troppo larga per una riga): spazio sopra e sotto come nelle righe normali, dove il
// riquadro (1,1 volte il testo) sta un po' sotto la metà della riga
export const WIDE_TOP = 0.35;
export const WIDE_BOTTOM = 0.15;

// "{Hand}", "{Trash}", "{Breeding}", "{Security}" della fonte: zone, da mostrare come le altre capsule
export const zones = (s: string) => String(s).replace(/\{(Hand|Trash|Breeding|Security)\}/g, "[$1]");
// righe del testo, senza gli spazi in testa che la fonte lascia a volte (" If played…" di EX6-013 rientrava)
export const textLines = (s: string) =>
  zones(s)
    .split("\n")
    .map((l) => l.replace(/^[ \u00a0]+/, ""));

// capsula che non sta di sicuro su una riga (es. ＜Decode (Lv.4 or lower w/[Agumon]/[Greymon] in name…)＞): va in un blocco
// suo, perché dentro una riga di altezza fissa coprirebbe quelle vicine. "em" = larghezza stimata in rapporto al testo
export const isWide = (em: number, fs: number, room: number) => room > 0 && em * fs > room * 0.9;

// pezzi di una riga già disegnati: uno spazio fra due capsule attaccate (Android ignora i margini dei riquadri dentro
// un testo) e uno in fondo alle righe di sole capsule (senza nemmeno una lettera la riga perde l'interlinea e si abbassa)
export function spaced<T>(items: { chip: boolean; node: T }[]): (T | string)[] {
  const out: (T | string)[] = [];
  items.forEach((x, i) => {
    if (i && x.chip && items[i - 1].chip) out.push(" ");
    out.push(x.node);
  });
  if (!items.length || items.every((x) => x.chip)) out.push(" ");
  return out;
}
