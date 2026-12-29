// Sul sito: stesso server delle pagine, sessione nel cookie. Senza account attivi (GitHub Pages) niente mazzi degli utenti, solo i link
import { CLOUD, SYNCED, type User, api, deckStamp, patchUser, synced, useCloud } from "./cloud";
import { SITE } from "./data";

export { SYNCED, api, deckStamp, patchUser, synced };
export const ONLINE = CLOUD;
export const useMe = (): User | null => useCloud().user;
const base = () => SITE.replace(/\/$/, "");
export const cardUrl = (k: string) => base() + "/carta/" + encodeURIComponent(k);
export const deckUrl = (id: string) => base() + "/condiviso/" + id;
export const openTerms = () => void window.open(base() + "/condizioni", "_blank", "noopener"); // il riquadro resta aperto
