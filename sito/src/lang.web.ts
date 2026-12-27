// Lingua del sito (27 dicembre 2026, richiesta dell'utente), al posto di quella dell'app (rn/src/lang.ts): automatica = lingua del browser
// (italiano, altrimenti inglese) oppure scelta in Impostazioni > Lingua, ricordata in questo browser. Cambiandola la pagina si ricarica.
// I motori di ricerca vedono il sito in inglese, come indirizzi, titoli e descrizioni delle pagine (scelta dell'utente, 27 dicembre 2026).
import { EN } from "./en";
import { EN_SITO } from "./en.sito";
import { Lang, setLang } from "./i18n";

export type LangPref = "" | Lang; // "" = automatica
export const CAN_PICK = true;
const KEY = "dg-lang";
Object.assign(EN, EN_SITO);

export function phoneLang(): Lang {
  if (typeof navigator === "undefined") return "en";
  if (/bot|crawl|spider|slurp|Google-InspectionTool|facebookexternalhit/i.test(navigator.userAgent)) return "en";
  return /^it\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || "") ? "it" : "en";
}
export const autoLang = phoneLang;
let PREF: LangPref = "";
try {
  const v = localStorage.getItem(KEY);
  if (v === "it" || v === "en") PREF = v;
} catch {}
const NOW: Lang = PREF || phoneLang();
setLang(NOW);
if (typeof document !== "undefined") document.documentElement.lang = NOW;

export const langPref = () => PREF;
// cosa fare prima di ricaricare (cloud.ts: ciò che non è salvato online non deve andare perso)
let before: () => Promise<void> = async () => {};
export const beforeReload = (f: () => Promise<void>) => { before = f; };
export async function pickLang(v: LangPref) {
  v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY);
  PREF = v;
  if ((v || phoneLang()) === NOW) return;
  await before();
  location.reload();
}
