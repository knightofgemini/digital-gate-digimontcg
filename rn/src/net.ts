// Collegamento con digitalgate.app per i mazzi degli utenti e i link condivisi. Sul sito al suo posto c'è sito/src/net.ts.
import { SITO, SYNCED, type User, api, deckStamp, patchUser, synced, openSite, useSync } from "./sync";

export { SYNCED, api, deckStamp, patchUser, synced };
export const ONLINE = true;
export const useMe = (): User | null => useSync().user;
export const cardUrl = (k: string) => SITO + "/card/" + encodeURIComponent(k);
export const deckUrl = (id: string) => SITO + "/shared/" + id;
export const openTerms = () => void openSite("/terms");
