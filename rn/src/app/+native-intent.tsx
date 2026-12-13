// Collegamenti dall'esterno (digitalgate://…): le vecchie pagine delle prossime uscite (/prodotti?seg=soon,
// /prodotto/up-CODICE e la pagina di un prodotto non ancora uscito) aprono la Home su "All'orizzonte": le pagine dei
// prodotti in arrivo si aprono solo toccando il prodotto in Home
// (Fase 1.2 della rifinitura), senza passare da Prodotti né da pagine vuote. Gli altri collegamenti restano com'erano.
import { SETBY, soonSet } from "../data";
import { hzRedirect } from "../horizon";

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    return hzRedirect(path, (id) => (soonSet(SETBY[id]) ? SETBY[id].code : null)) || path;
  } catch {
    return path;
  }
}
