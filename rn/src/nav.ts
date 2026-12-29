// Aperture di pagine usate da più schermate.
import { router } from "expo-router";
import { BYKEY, Card, SETBY, onData, soonSet, spoilerSet } from "./data";
import { hzOpen } from "./horizon";

// elenco da cui è stata aperta la scheda carta: con il dito a destra/sinistra si passa alla precedente/successiva
export let NAVLIST: Card[] = [];
// carte nuove arrivate ad app aperta: l'elenco punta alle carte aggiornate (quelle tolte dal catalogo restano com'erano)
onData(() => (NAVLIST = NAVLIST.map((c) => BYKEY[c.k] || c)));

// Prossime uscite (13 dicembre 2026, Fase 1.2, scelte dell'utente): nessun calendario né elenco; ogni prodotto in
// arrivo ha la sua pagina (le carte spoiler, oppure solo la scheda "up-CODICE"), aperta solo toccando il prodotto in Home.
// from: "home" (Home) o "sets" (pagina Prodotti, sezione "In arrivo", dal 14 dicembre 2026)
export function openUpcoming(code: string, from = "home") {
  const sp = spoilerSet(code);
  router.push({ pathname: "/prodotto/[id]", params: { id: sp ? sp.id : "up-" + code, from } });
}
// da fuori della Home (vecchia scheda "In arrivo", prodotto futuro aperto da un'altra pagina): Home, sezione All'orizzonte
export function openHorizon() {
  hzOpen();
  if (router.canDismiss()) router.dismissAll();
  router.navigate("/");
}
export const openSoon = () => openHorizon();
// from "home": aperto dalla Home ("← Home"); miss: solo le carte che mancano (set da completare della Home)
// un prodotto ancora in arrivo apre la sua pagina (14 dicembre 2026: le prossime uscite sono anche in Prodotti)
export function openSet(id: string, from?: string, miss?: boolean) {
  const s = SETBY[id];
  if (soonSet(s)) return openUpcoming(s.code, from || "sets");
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
// mazzo condiviso o pubblicato da un utente (29 dicembre 2026)
export function openShared(id: string) {
  router.push({ pathname: "/condiviso/[id]", params: { id } });
}
// Mazzi, scheda "Utenti"
export function openUserDecks() {
  router.navigate({ pathname: "/mazzi", params: { v: "utenti", t: String(Date.now()) } } as any);
}
export function openDeck(id: string) {
  router.push({ pathname: "/mazzo/[id]", params: { id } });
}
