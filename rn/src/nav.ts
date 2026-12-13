// Aperture di pagine usate da più schermate.
import { router } from "expo-router";
import { BYKEY, Card, SETBY, onData, soonSet } from "./data";
import { hzOpen } from "./horizon";

// elenco da cui è stata aperta la scheda carta: con il dito a destra/sinistra si passa alla precedente/successiva
export let NAVLIST: Card[] = [];
// carte nuove arrivate ad app aperta: l'elenco punta alle carte aggiornate (quelle tolte dal catalogo restano com'erano)
onData(() => (NAVLIST = NAVLIST.map((c) => BYKEY[c.k] || c)));

// Prossime uscite (13 dicembre 2026, Fase 1.2): si vedono solo in Home, nella sezione "All'orizzonte" (senza calendario).
// Queste aperture tornano alla Home (chiudendo le pagine sopra) e aprono lì le informazioni dei prodotti indicati.
// Nessuna pagina a sé per i prodotti futuri, nemmeno quella con le carte spoiler.
export function openHorizon(codes?: string | string[]) {
  hzOpen(codes == null ? [] : Array.isArray(codes) ? codes : [codes]);
  if (router.canDismiss()) router.dismissAll();
  router.navigate("/");
}
export const openUpcoming = (code: string) => openHorizon(code);
export const openSoon = () => openHorizon();
// from "home": aperto dalla Home ("← Home"); miss: solo le carte che mancano (set da completare della Home)
// un prodotto ancora in arrivo (con le sole carte spoiler) non ha pagina: si apre "All'orizzonte" della Home
export function openSet(id: string, from?: string, miss?: boolean) {
  const s = SETBY[id];
  if (soonSet(s)) return openHorizon(s.code);
  const params: Record<string, string> = { id };
  if (from) params.from = from;
  if (miss) params.miss = "1";
  router.push({ pathname: "/prodotto/[id]", params: params as { id: string } });
}
// deck: scheda aperta dall'editor di un mazzo (mostra anche le copie nel mazzo)
export function openCard(c: Card, list?: Card[], deck?: string) {
  NAVLIST = list && list.indexOf(c) >= 0 ? list : [c];
  router.push({ pathname: "/carta/[k]", params: deck ? { k: c.k, deck } : { k: c.k } });
}
export function openDeck(id: string) {
  router.push({ pathname: "/mazzo/[id]", params: { id } });
}
