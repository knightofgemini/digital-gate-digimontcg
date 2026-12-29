// Sul sito: stesso server delle pagine, sessione nel cookie. Senza account attivi (GitHub Pages) niente mazzi degli utenti, solo i link
import { CLOUD, api, useCloud } from "./cloud";
import { SITE } from "./data";

export { api };
export const ONLINE = CLOUD;
export function useMe(): { uid: string; name: string } | null {
  const u = useCloud().user;
  return u ? { uid: u.uid, name: u.pw ? u.name : "" } : null;
}
const base = () => SITE.replace(/\/$/, "");
export const cardUrl = (k: string) => base() + "/carta/" + encodeURIComponent(k);
export const deckUrl = (id: string) => base() + "/condiviso/" + id;
