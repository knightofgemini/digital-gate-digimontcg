// Lingua dell'interfaccia: italiano o inglese (27 dicembre 2026, richiesta dell'utente). I testi delle carte restano sempre in inglese.
// Qui niente import di React Native, così le prove con node possono usarlo; chi sceglie la lingua è lang.ts, prima di tutto il resto.
// La lingua non cambia mentre l'app è aperta: scegliendone un'altra l'app riparte (molti testi stanno in elenchi preparati all'avvio).
import { EN } from "./en.ts";

export type Lang = "it" | "en";
let LANG: Lang = "it";
export const setLang = (l: Lang) => {
  LANG = l;
};
export const lang = () => LANG;
// tx("Carta {0} di {1}", n, tot): testo nella lingua in uso
export function tx(s: string, ...a: any[]): string {
  const x = LANG === "en" ? (EN[s] ?? s) : s;
  return a.length ? x.replace(/\{(\d+)\}/g, (_, i) => String(a[+i])) : x;
}
// numeri, date e prezzi: "1.234,50" in italiano, "1,234.50" in inglese
export const loc = () => (LANG === "en" ? "en-GB" : "it-IT");
export const dec = (s: string) => (LANG === "en" ? s : s.replace(".", ","));

// nota dei prodotti in arrivo (src/data.json, scritta in italiano da tools/new_products.py): in inglese si traducono le frasi
// che lo script usa; una nota scritta in un altro modo non si mostra
export function noteL(s: string): string {
  if (LANG !== "en" || !s) return s;
  const M = "gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre";
  const x = s
    .replace(new RegExp("\\b(" + M + ")\\b", "gi"), (m) => EN[m.toLowerCase()])
    .replace(/Pre-release dal(?:l')? ?(\d)/, "Pre-release from $1")
    .replace(/In negozio dal(?:l')? ?(\d)/, "In stores from $1")
    .replace(/in negozio dal(?:l')? ?(\d)/, "in stores from $1")
    .replace(/sito ufficiale\)/, "official site)")
    .replace("Annunciato sul sito ufficiale, data non ancora comunicata.", "Announced on the official site, date not yet known.")
    .replace("Annunciato, data non ancora comunicata.", "Announced, date not yet known.");
  return /\b(negozio|dal|dall|sito|data|uscita|non|del|della|annunciato|in arrivo)\b/i.test(x) ? "" : x;
}
