// Scelta della lingua (27 dicembre 2026, richiesta dell'utente): automatica = quella del telefono (italiano, altrimenti inglese), oppure
// scelta a mano in Impostazioni > Lingua. index.js lo carica per primo: si legge in modo sincrono, prima che gli altri file preparino i testi.
import { I18nManager } from "react-native";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import { reloadAppAsync } from "expo";
import { Lang, setLang } from "./i18n";

export type LangPref = "" | Lang; // "" = automatica
export const CAN_PICK = true; // sul sito no (lang.web.ts)
const NAME = "dg-lang.txt";

export function phoneLang(): Lang {
  let id = "";
  try {
    id = String((I18nManager.getConstants() as any).localeIdentifier || "");
  } catch (e) {}
  if (!id)
    try {
      id = Intl.DateTimeFormat().resolvedOptions().locale;
    } catch (e) {}
  return /^it\b|^it_/i.test(id) ? "it" : "en";
}

let PREF: LangPref = "";
try {
  const f = new File(Paths.document, NAME);
  const v = f.exists ? f.textSync().trim() : "";
  if (v === "it" || v === "en") PREF = v;
} catch (e) {}
// extra.lingua in app.json: solo per le prove su emulatore, che cercano i testi in italiano su un telefono in inglese
const forced = (Constants.expoConfig?.extra as any)?.lingua;
const auto = (): Lang => (forced === "it" || forced === "en" ? forced : phoneLang());
let NOW: Lang = PREF || auto();
setLang(NOW);

export const langPref = () => PREF;
export const autoLang = auto;
// salva la scelta; se la lingua cambia l'app riparte
export async function pickLang(v: LangPref) {
  const f = new File(Paths.document, NAME);
  if (!f.exists) f.create();
  f.write(v);
  PREF = v;
  if ((v || auto()) === NOW) return;
  NOW = v || auto();
  await new Promise((r) => setTimeout(r, 250)); // il tempo di salvare quello che è in corso
  await reloadAppAsync("lingua");
}
