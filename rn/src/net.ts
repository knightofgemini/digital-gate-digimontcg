// Collegamento con digitalgate.app per i mazzi degli utenti e i link condivisi. Sul sito al suo posto c'è sito/src/net.ts.
import { SITO, api, useSync } from "./sync";

export { api };
export const ONLINE = true;
// chi è entrato: uid e nome da proporre come nome pubblico (mai quello di Google, che è il nome vero)
export function useMe(): { uid: string; name: string } | null {
  const u = useSync().user;
  return u ? { uid: u.uid, name: u.pw ? u.name : "" } : null;
}
export const cardUrl = (k: string) => SITO + "/card/" + encodeURIComponent(k);
export const deckUrl = (id: string) => SITO + "/shared/" + id;
