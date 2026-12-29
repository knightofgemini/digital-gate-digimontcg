// Mazzi degli utenti (29 dicembre 2026, richiesta dell'utente): ultimi mazzi pubblicati (Home e Mazzi), pagina di un mazzo condiviso, pubblicazione.
// Un mazzo si pubblica solo su richiesta e resta com'era in quel momento finché non si aggiorna. Server: sito/server/_worker.js.
import { loc, tx } from "./i18n";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BYCODE, useData } from "./data";
import { decodeList, findPick } from "./deckLink";
import { deckStats, newDeck } from "./decks";
import { ONLINE, api, useMe } from "./net";
import { coverOf, listOf } from "./share";
import { Deck, saveDecks } from "./store";
import { toast } from "./toast";

// n nome, a nome pubblico dell'autore, l lista compatta, c copertina, t data
export type Pub = { id: string; n: string; a: string; l: string; c: string; t: number };
type List = { l: Pub[]; more: boolean; ph: "" | "load" | "ok" | "err" };
let L: List = { l: [], more: false, ph: "" },
  at = 0;
const subs = new Set<() => void>();
const put = (x: Partial<List>) => {
  L = { ...L, ...x };
  subs.forEach((f) => f());
};
const get = () => L;
const okPub = (x: any): x is Pub => !!x && typeof x.id === "string" && typeof x.n === "string" && typeof x.a === "string" && typeof x.l === "string" && x.t > 0;
export async function loadPubs(force = false) {
  if (!ONLINE || L.ph === "load" || (!force && L.ph === "ok" && Date.now() - at < 60e3)) return;
  put({ ph: "load" });
  try {
    const r = await api("mazzi");
    at = Date.now();
    put({ l: r.m.filter(okPub), more: !!r.altri, ph: "ok" });
  } catch (e) {
    put({ ph: "err" });
  }
}
export async function morePubs() {
  const last = L.l[L.l.length - 1];
  if (!last || !L.more || L.ph === "load") return;
  put({ ph: "load" });
  try {
    const r = await api("mazzi?prima=" + last.t);
    put({ l: L.l.concat(r.m.filter((x: any) => okPub(x) && !L.l.some((y) => y.id === x.id))), more: !!r.altri, ph: "ok" });
  } catch (e) {
    put({ ph: "ok" });
    toast(tx("Connessione non riuscita. Riprova."));
  }
}
export function usePubs() {
  useData();
  useEffect(() => void loadPubs(), []);
  return useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
}

export const pubDate = (t: number) => new Date(t).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" });
// mazzo da mostrare, con le stesse funzioni dei mazzi salvati (non entra in S.decks)
export function pubDeck(p: { id: string; n: string; l: string; c?: string; t?: number }): Deck & { unknown: number } {
  const { cards, unknown } = decodeList(p.l, (x) => BYCODE[x]),
    cv = p.c ? findPick(p.c, (x) => BYCODE[x]) : null;
  return { id: "p:" + p.id, name: p.n, cards, cover: cv ? cv.k : undefined, upd: p.t, unknown };
}
export function copyDeck(d: Deck): Deck {
  const n = newDeck(d.name, { ...d.cards });
  if (d.cover) {
    n.cover = d.cover;
    saveDecks();
  }
  toast(tx("Mazzo copiato."));
  return n;
}

// pagina di un mazzo condiviso: "list" = tutto nel link, altrimenti il codice di un mazzo pubblicato
export function useShared(q: { id?: string; n?: string; l?: string; c?: string }) {
  const inl = q.id === "list",
    dv = useData();
  const [p, setP] = useState<Pub | null>(() => (inl ? null : L.l.find((x) => x.id === q.id) || null)),
    [ph, setPh] = useState<"load" | "ok" | "none" | "err">(inl || p ? "ok" : "load"),
    [go, setGo] = useState(0);
  useEffect(() => {
    if (inl || !q.id) return;
    if (!ONLINE) return setPh("none");
    let on = true;
    api("mazzo?id=" + encodeURIComponent(q.id)).then(
      (x) => on && (okPub(x) ? (setP(x), setPh("ok")) : setPh("none")),
      (e) => on && (e.why === "mazzo" ? (setP(null), setPh("none")) : setPh((v) => (v === "ok" ? v : "err")))
    );
    return () => void (on = false);
  }, [q.id, go]);
  void dv;
  const d = inl ? pubDeck({ id: "list", n: String(q.n || tx("Mazzo")).slice(0, 60), l: String(q.l || ""), c: q.c }) : p ? pubDeck(p) : null;
  return { d: d && Object.keys(d.cards).length ? d : null, p, ph, retry: () => (setPh("load"), setGo((x) => x + 1)) };
}

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/;
const WHY: Record<string, string> = {
  nome: tx("Nome pubblico non disponibile. Scegline un altro."),
  autore: tx("Usa da 3 a 20 lettere e numeri, senza spazi."),
  link: tx("Togli il link dal nome del mazzo."),
  attesa: tx("Troppi tentativi. Riprova domani."),
  segnalato: tx("Mazzo rimosso dopo le segnalazioni degli utenti."),
  limite: tx("Limite giornaliero raggiunto. Riprova domani."),
};
const why = (e: any) => WHY[e.why] || (e.kind === "out" ? tx("Accesso scaduto. Accedi di nuovo.") : e.kind === "net" ? tx("Connessione non riuscita. Riprova.") : tx("Operazione non riuscita. Riprova più tardi."));
// mazzo pubblicato da chi guarda: il suo codice nell'account, per toglierlo anche se qui non c'è più
export function useMine(id: string) {
  const me = useMe(),
    uid = me ? me.uid : "",
    [did, setDid] = useState("");
  useEffect(() => {
    setDid("");
    if (!uid || !id) return;
    let on = true;
    api("pubblicati").then(
      (x) => on && setDid(Object.keys(x.m).find((k) => x.m[k] === id) || ""),
      () => {}
    );
    return () => void (on = false);
  }, [uid, id]);
  return { me, did };
}
export async function unpublish(did: string) {
  try {
    await api("nascondi", { m: did });
    toast(tx("Mazzo tolto dai mazzi degli utenti."));
    loadPubs(true);
    return true;
  } catch (e) {
    toast(why(e));
    return false;
  }
}
// mazzo eliminato: si toglie anche da quelli pubblicati (in silenzio; se non riesce resta il pulsante nella sua pagina)
export function dropPub(did: string) {
  if (ONLINE) api("nascondi", { m: did }).then(() => loadPubs(true), () => {});
}
// segnalazione: risponde true se è stata mandata
export async function reportDeck(id: string) {
  try {
    await api("segnala", { id });
    toast(tx("Segnalazione inviata."));
    return true;
  } catch (e) {
    toast(why(e));
    return false;
  }
}
// pubblicazione di un mazzo dal riquadro Condividi (app e sito)
export function usePublish(d: Deck) {
  const me = useMe(),
    uid = me ? me.uid : "";
  const [on, setOn] = useState<boolean | null>(null),
    [a, setA] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!uid || !ONLINE) return;
    let ok = true;
    setOn(null);
    api("pubblicati").then(
      (x) => ok && (setOn(!!x.m[d.id]), setA((v) => v || x.a || (me && NAME.test(me.name) ? me.name : ""))),
      (e) => ok && setMsg(why(e))
    );
    return () => void (ok = false);
  }, [uid, d.id]);
  const run = async (f: () => Promise<any>, done: boolean, txt: string) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await f();
      setOn(done);
      toast(txt);
      loadPubs(true);
    } catch (e) {
      setMsg(why(e));
    }
    setBusy(false);
  };
  const send = () => {
    if (deckStats(d).problems.length) return setMsg(tx("Completa il mazzo per pubblicarlo."));
    if (!NAME.test(a.trim())) return setMsg(WHY.autore);
    run(() => api("pubblica", { m: d.id, n: d.name, a: a.trim(), l: listOf(d), c: coverOf(d) }), true, on ? tx("Mazzo aggiornato.") : tx("Mazzo pubblicato."));
  };
  const remove = () => run(() => api("nascondi", { m: d.id }), false, tx("Mazzo tolto dai mazzi degli utenti."));
  return { me, on, a, setA, msg, busy, send, remove };
}
