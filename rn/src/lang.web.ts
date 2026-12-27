// Sul sito l'interfaccia resta in italiano: le pagine per computer (sito/src/desk) non sono tradotte
import type { Lang } from "./i18n";
export type LangPref = "" | Lang;
export const CAN_PICK = false;
export const phoneLang = (): Lang => "it";
export const autoLang = phoneLang;
export const langPref = (): LangPref => "";
export async function pickLang(_: LangPref) {}
