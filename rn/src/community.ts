// Mazzi degli utenti (29 dicembre 2026, richiesta dell'utente): ultimi mazzi pubblicati (Home e Mazzi), pagina di un mazzo condiviso, pubblicazione.
// Di base tutti i mazzi completi di chi ha un account sono pubblici, con un nome pubblico (vedi "pubblicazione automatica"). Server: sito/server/_worker.js.
import { loc, tx } from "./i18n";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BYCODE, useData } from "./data";
import { decodeList, findPick } from "./deckLink";
import { deckStats, newDeck } from "./decks";
import { ONLINE, SYNCED, api, deckStamp, patchUser, synced, useMe } from "./net";
import { coverOf, listOf } from "./share";
import { Deck, S, saveDecks } from "./store";
import { toast } from "./toast";

// n nome, a nome pubblico dell'autore, l lista compatta, c copertina, t data, k codice dell'autore (per bloccarlo)
export type Pub = { id: string; n: string; a: string; l: string; c: string; t: number; k?: string };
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
  if (!ONLINE || L.ph === "load" || (!force && L.ph === "ok" && Date.now() - at < (L.l.length ? 15e3 : 3e3))) return;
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
  const x = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get),
    me = useMe(),
    bl = me && me.bl;
  return useMemo(() => (bl && bl.length ? { ...x, l: x.l.filter((p) => !bl.some((b) => b.k === p.k)) } : x), [x, bl]);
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
  if (d.cover) n.cover = d.cover;
  n.src = listOf(n); // finché resta uguale non si ripubblica come proprio
  saveDecks();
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

const WHY: Record<string, string> = {
  nome: tx("Nome pubblico non disponibile. Scegline un altro."),
  autore: tx("Usa da 3 a 20 lettere e numeri, senza spazi."),
  attesa: tx("Troppi tentativi. Riprova domani."),
  limite: tx("Limite giornaliero raggiunto. Riprova domani."),
};
const why = (e: any) => WHY[e.why] || (e.kind === "out" ? tx("Accesso scaduto. Accedi di nuovo.") : e.kind === "net" ? tx("Connessione non riuscita. Riprova.") : tx("Operazione non riuscita. Riprova più tardi."));

// ---- pubblicazione automatica (scelta dell'utente, 29 dicembre 2026: tutti i mazzi condivisi di base, con la possibilità di dire di no).
// Un mazzo è pubblico se è completo e valido e non è stato escluso: d.vis 0 = mai, 1 = sempre, assente = scelta generale (auto dell'account).
// Prima serve l'avviso (Ask): finché l'utente non preme Continua non si pubblica niente. Un mazzo copiato da un altro (d.src) resta fuori finché è uguale.
// Si lavora solo con l'account tutto salvato; le date dei mazzi evitano che un dispositivo rimasto indietro copra una versione più nuova.
type Mine = Record<string, { id: string; n: string; l: string; c: string; g: number; x: number }>;
export const shown = (d: Deck, auto: any) => (d.vis === 0 ? false : d.vis === 1 ? true : auto === true);
const ready = (d: Deck) => !deckStats(d).problems.length;
type Pub1 = { ask: boolean; m: Mine | null };
let P: Pub1 = { ask: false, m: null },
  asked = "",
  sig = "",
  tm: any = 0,
  busy = false;
const psubs = new Set<() => void>();
const pput = (x: Partial<Pub1>) => {
  P = { ...P, ...x };
  psubs.forEach((f) => f());
};
const pget = () => P;
export const usePublic = () => useSyncExternalStore((f) => (psubs.add(f), () => void psubs.delete(f)), pget, pget);
export function planPublish(ms = 8000) {
  clearTimeout(tm);
  tm = setTimeout(reconcile, ms);
}
export function startCommunity() {
  if (!ONLINE) return;
  SYNCED.done = () => planPublish(askName() ? 400 : 8000); // appena entrati con Google si chiede subito il nome
  planPublish(3000);
}
const askName = () => {
  const me = synced();
  return !!me && me.pub === "" && asked !== me.uid;
};
async function reconcile() {
  const me = synced();
  if (!me || me.auto === undefined) return;
  if (busy) return planPublish(3000);
  if (me.pub === "") {
    if (askName()) (asked = me.uid), pput({ ask: true });
    return;
  }
  if (me.auto === null || !me.cond) {
    if (asked !== me.uid && S.decks.some((d) => ready(d) && d.vis !== 0 && shown(d, me.auto === null || me.auto) && d.src !== listOf(d))) (asked = me.uid), pput({ ask: true });
    return;
  }
  const now = me.uid + me.auto + S.decks.map((d) => d.id + deckStamp(d.id)[0]).join();
  if (now === sig) return;
  busy = true;
  let ch = 0,
    fresh = 0;
  try {
    const m: Mine = (await api("pubblicati")).m;
    for (const d of S.decks.slice()) {
      const p = m[d.id];
      if (p && p.x) continue;
      if (!shown(d, me.auto)) {
        if (p) await api("nascondi", { m: d.id }), delete m[d.id], ch++;
        continue;
      }
      if (!ready(d)) continue;
      const l = listOf(d),
        c = coverOf(d),
        g = Math.round(deckStamp(d.id)[0]);
      if (p ? g <= p.g || (p.n === d.name && p.l === l && p.c === c) : d.src === l && d.vis !== 1) continue;
      try {
        const r = await api("pubblica", { m: d.id, n: d.name, l, c, g });
        m[d.id] = { id: r.id, n: d.name, l, c, g, x: 0 };
        ch++;
        if (!p) fresh++;
      } catch (e: any) {
        if (e.why !== "link" && e.why !== "dati" && e.why !== "segnalato") throw e; // problema di questo mazzo: gli altri vanno avanti
      }
    }
    // mazzi eliminati dall'account (la data resta, il mazzo no)
    for (const did of Object.keys(m)) if (!m[did].x && deckStamp(did)[0] && !deckStamp(did)[1]) await api("nascondi", { m: did }), delete m[did], ch++;
    sig = now;
    pput({ m });
    if (fresh) toast(fresh === 1 ? tx("Mazzo pubblicato.") : tx("{0} mazzi pubblicati.", fresh));
  } catch (e) {
    // si riprova al prossimo salvataggio o alla prossima apertura
  }
  busy = false;
  if (ch) loadPubs(true);
}
// nome pubblico e scelta generale: avviso e pagina Account. Risponde "" oppure la frase da mostrare
export async function saveProfile(x: { a?: string; auto?: boolean; cond?: number }): Promise<string> {
  try {
    patchUser(await api("profilo", x));
  } catch (e) {
    return why(e);
  }
  if (x.auto === false && S.decks.some((d) => d.vis === 1)) {
    S.decks.forEach((d) => d.vis === 1 && delete d.vis); // dire di no vale per tutti; poi si può riaccendere un mazzo solo
    saveDecks();
  }
  pput({ ask: false });
  if (x.auto === false) loadPubs(true);
  sig = "";
  if (x.a) loadPubs(true);
  planPublish(500);
  return "";
}
export const COND = 1; // versione delle condizioni d'uso, uguale a quella del server
export const closeAsk = () => pput({ ask: false });
export const openAsk = () => pput({ ask: true });
// un mazzo solo: visibile o no
export function setVisible(d: Deck, on: boolean) {
  d.vis = on ? 1 : 0;
  saveDecks();
  if (on) return;
  toast(tx("Mazzo nascosto agli altri utenti."));
  api("nascondi", { m: d.id }).then(() => loadPubs(true), () => {}); // subito; se manca la rete ci pensa reconcile
}
// riga di stato sotto l'interruttore di un mazzo: solo se serve
export function visNote(d: Deck, m: Mine | null) {
  return m && m[d.id] && m[d.id].x ? tx("Rimosso dopo le segnalazioni degli utenti.") : ready(d) ? "" : tx("Visibile quando il mazzo è completo.");
}

// ---- pagina di un mazzo pubblicato
export function useMine(id: string) {
  const me = useMe(),
    uid = me ? me.uid : "",
    [did, setDid] = useState("");
  useEffect(() => {
    setDid("");
    if (!uid || !id) return;
    let on = true;
    api("pubblicati").then(
      (x) => on && setDid(Object.keys(x.m).find((k) => x.m[k].id === id) || ""),
      () => {}
    );
    return () => void (on = false);
  }, [uid, id]);
  return { me, did };
}
export async function unpublish(did: string) {
  try {
    await api("nascondi", { m: did });
  } catch (e) {
    toast(why(e));
    return false;
  }
  const d = S.decks.find((x) => x.id === did);
  if (d) (d.vis = 0), saveDecks(); // altrimenti tornerebbe da solo
  toast(tx("Mazzo nascosto agli altri utenti."));
  loadPubs(true);
  return true;
}
// segnalazione dell'autore di un mazzo (i singoli mazzi non si segnalano): risponde true se è stata mandata
export async function reportUser(id: string) {
  try {
    await api("segnala", { id, chi: true });
    toast(tx("Segnalazione inviata."));
    return true;
  } catch (e) {
    toast(why(e));
    return false;
  }
}
// utenti bloccati (29 dicembre 2026): i loro mazzi non si vedono più, su ogni dispositivo dell'account
export const isBlocked = (me: any, p: Pub | null) => !!(p && p.k && me && me.bl && me.bl.some((b: any) => b.k === p.k));
export async function setBlocked(x: { id: string } | { k: string }) {
  const on = "id" in x;
  try {
    patchUser(await api(on ? "blocca" : "sblocca", x));
    toast(on ? tx("Utente bloccato.") : tx("Utente sbloccato."));
    return true;
  } catch (e) {
    toast(why(e));
    return false;
  }
}
