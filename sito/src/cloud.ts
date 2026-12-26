// Account del sito: collezione, preferite e mazzi stanno nel database dell'account (Cloudflare D1), non nel browser.
// store.ts resta quello dell'app: nella copia di lavoro sito/build.py gli dà questo modulo al posto di AsyncStorage
// (stesse multiGet e setItem), solo se in sito/account.json gli account sono attivi. Altrimenti il sito resta com'era.
// Senza accesso le modifiche restano nella pagina finché è aperta e si propone di accedere.
// Tre righe per utente (qty, fav, decks), ognuna con la sua versione. Si scrive solo se la versione è ancora quella letta;
// se no si rilegge, si unisce (cloudMerge.ts) e si riprova. Il server è sito/server/_worker.js.
import { useSyncExternalStore } from "react";
import CFG from "./account.json";
import { mergeDecks, mergeFav, mergeQty, same } from "./cloudMerge";
import { exportText, importText, loadStore } from "./store";
import { toast } from "./toast";

type K = "qty" | "fav" | "decks";
type Data = { qty: Record<string, number>; fav: any; decks: any[] };
export type User = { uid: string; name: string; mail: string };
export type Cloud = { ph: "guest" | "load" | "on"; user: User | null; dirty: boolean; err: "" | "net" | "full" | "no"; at: number; ask: boolean; old: Data | null };
const C: any = CFG;
export const CLOUD = !!C.attivo;
export const CONTACT: string = C.contatto || "";
const KS: K[] = ["qty", "fav", "decks"], KEY: Record<K, string> = { qty: "dgm-qty", fav: "dg-fav", decks: "dgm-decks" }, FLAG = "dg-account";
const empty = (): Data => ({ qty: {}, fav: { f: {}, l: [], a: {} }, decks: [] });
const MERGE: Record<K, (b: any, l: any, r: any) => any> = { qty: mergeQty, fav: mergeFav, decks: mergeDecks };
const parse = (s: any, d: any) => { try { const v = JSON.parse(s || "null"); return v && typeof v === "object" ? v : d; } catch { return d; } };
const fix = (k: K, v: any) => (k === "decks" ? (Array.isArray(v) ? v.filter((d) => d && d.id && d.cards) : []) : k === "fav" ? { f: v.f || {}, l: Array.isArray(v.l) ? v.l : [], a: v.a || {} } : v);

let cur = empty(), base = empty();
const ver: Record<K, number> = { qty: 0, fav: 0, decks: 0 };
let S: Cloud = { ph: "guest", user: null, dirty: false, err: "", at: 0, ask: false, old: null }, asked = false;
const subs = new Set<() => void>();
const put = (x: Partial<Cloud>) => { S = { ...S, ...x }; subs.forEach((f) => f()); };
const get = () => S;
export const useCloud = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
export const askLogin = (ask: boolean) => put({ ask });
export const forgetOld = () => put({ old: null });
const dirtyKeys = () => KS.filter((k) => !same(cur[k], base[k]));

// ---- al posto di AsyncStorage (solo per store.ts)
export default {
  multiGet: async (ks: string[]): Promise<[string, string | null][]> => ks.map((x) => { const k = KS.find((y) => KEY[y] === x); return [x, k ? JSON.stringify(cur[k]) : null]; }),
  setItem: async (x: string, s: string) => {
    const k = KS.find((y) => KEY[y] === x);
    if (!k) return;
    cur[k] = fix(k, parse(s, empty()[k]));
    const d = dirtyKeys().length > 0;
    if (d !== S.dirty) put({ dirty: d });
    if (!d) return;
    if (S.ph === "on") later(1200);
    else if (S.ph === "guest" && !asked) { asked = true; put({ ask: true }); }
  },
};

// ---- server del sito (sito/server/_worker.js): la sessione è in un cookie che la pagina non può leggere
class Fail extends Error { constructor(public kind: "net" | "full" | "no" | "old" | "out") { super(kind); } }
async function call(path: string, body?: any): Promise<any> {
  let r: Response;
  try { r = await fetch("/api/" + path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); } catch { throw new Fail("net"); }
  if (r.ok) return r.json();
  throw new Fail(r.status === 401 ? "out" : r.status === 429 ? "full" : r.status >= 500 ? "net" : "no");
}
async function read(): Promise<{ u: User; d: Data; v: Record<K, number> }> {
  const x = await call("dati"), d: any = {}, v: any = {};
  KS.forEach((k) => { const y = x.d[k]; v[k] = y ? y.v : 0; d[k] = fix(k, parse(y && y.j, empty()[k])); });
  return { u: x.u, d, v };
}
async function write(ks: K[]) {
  const d: any = {}, uid = S.user!.uid;
  ks.forEach((k) => (d[k] = { j: JSON.stringify(cur[k]), v: ver[k] }));
  const r = await call("dati", { u: uid, d });
  if (!S.user || S.user.uid !== uid) return;
  ks.forEach((k) => { if (r.v[k]) { ver[k] = r.v[k]; (base as any)[k] = JSON.parse(d[k].j); } });
  if (r.vecchi.length) throw new Fail("old");
}
// legge, unisce a quello che c'è qui e ridisegna
async function pull(x?: { d: Data; v: Record<K, number> }) {
  const uid = S.user!.uid, r = x || (await read());
  if (!S.user || S.user.uid !== uid) return;
  if ((r as any).u && (r as any).u.uid !== uid) throw new Fail("out"); // in un'altra scheda è entrato un altro account
  let ch = false;
  KS.forEach((k) => { const m = MERGE[k](base[k], cur[k], r.d[k]); ch = ch || !same(m, cur[k]); (cur as any)[k] = m; (base as any)[k] = r.d[k]; ver[k] = r.v[k]; });
  if (ch) await loadStore();
}
let tm: any = 0, run: Promise<void> | null = null, wait = 0, seen = 0;
// sessione scaduta o chiusa: ciò che non è salvato resta nella pagina e si invita ad accedere di nuovo
async function expired() {
  if (!S.user) return;
  if (!dirtyKeys().length) { onUser(null); await enter(); if (!S.user) toast("L'accesso è scaduto: accedi di nuovo.", undefined, 5000); return; }
  clearTimeout(tm); flag(false); KS.forEach((k) => (ver[k] = 0)); lost = S.user.uid;
  put({ user: null, ph: "guest", err: "", old: null, ask: true });
}
let lost = "";
const later = (ms: number) => { clearTimeout(tm); tm = setTimeout(() => sync(), ms); };
// un giro alla volta: legge se serve, scrive ciò che è cambiato
export function sync(fresh = false, got?: any): Promise<void> {
  if (run) return run.then(() => (fresh || dirtyKeys().length ? sync(fresh) : undefined));
  clearTimeout(tm);
  if (!S.user) return Promise.resolve();
  run = (async () => {
    try {
      if (fresh || S.ph !== "on") { await pull(got); seen = Date.now(); }
      for (let i = 0; i < 6 && S.user; i++) {
        const ks = dirtyKeys();
        if (!ks.length) break;
        try { await write(ks); } catch (e: any) { if (e.kind !== "old") throw e; await pull(); }
      }
      wait = 0;
      if (S.user) put({ ph: "on", err: "", at: Date.now(), dirty: dirtyKeys().length > 0 });
      if (S.dirty) later(1500);
    } catch (e: any) {
      if (e.kind === "out") { expired(); return; }
      const err = e.kind === "full" || e.kind === "no" ? e.kind : "net";
      if (S.user) { put({ err, dirty: dirtyKeys().length > 0 }); wait = Math.min(300, wait ? wait * 2 : 8); later((err === "full" ? 900 : wait) * 1000); }
    }
  })().finally(() => { run = null; });
  return run;
}

// ---- accesso: la pagina di Google si apre in una finestra e al ritorno (/api/google) avvisa questa pagina
let win: Window | null = null, wait2: ((e: string) => void) | null = null;
const ALONE = () => matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true, HOLD = "dg-attesa";
// "ok" | "confermato" | "altro" | "annullato" | "errore"
function google(conferma = false): Promise<string> {
  const q = "/api/entra?" + (conferma ? "conferma=1&" : "");
  const pop = ALONE() ? null : window.open(q + "come=finestra", "dg-accesso", "popup,width=480,height=640");
  if (!pop) {
    // sito aperto dalla schermata Home, o finestra bloccata: si passa da questa pagina, e ciò che non è salvato aspetta qui
    try { if (!S.user && S.dirty) sessionStorage.setItem(HOLD, JSON.stringify(cur)); } catch {}
    leaving = true; location.href = q + "come=pagina";
    return new Promise(() => {});
  }
  win = pop;
  if (wait2) wait2("annullato");
  return new Promise((ok) => { wait2 = (e) => { wait2 = null; ok(e); }; });
}
let leaving = false;
const flag = (on: boolean) => { try { on ? localStorage.setItem(FLAG, "1") : localStorage.removeItem(FLAG); } catch {} };
const oldData = (): Data | null => {
  try {
    const o: any = {}; KS.forEach((k) => (o[k] = fix(k, parse(localStorage.getItem(KEY[k]), empty()[k]))));
    return Object.keys(o.qty).length || o.decks.length || Object.keys(o.fav.f).length ? o : null;
  } catch { return null; }
};
function onUser(u: User | null, got?: any) {
  if ((u && u.uid) === (S.user && S.user.uid)) return;
  KS.forEach((k) => (ver[k] = 0));
  if (u) {
    // quello che si è toccato prima di accedere si somma a quello che c'è nell'account
    // (dopo un accesso scaduto si confronta ancora con l'ultima versione letta; se entra un altro account si riparte da zero)
    if (lost !== u.uid) { base = empty(); if (lost) { cur = empty(); loadStore(); } }
    lost = ""; flag(true);
    put({ user: u, ph: "load", ask: false, err: "", old: oldData() });
    sync(true, got);
  } else {
    cur = empty(); base = empty(); lost = ""; clearTimeout(tm); flag(false);
    put({ user: null, ph: "guest", dirty: false, err: "", old: null });
    loadStore();
  }
}
const WHY: Record<string, string> = { errore: "Accesso non riuscito. Riprova fra poco.", altro: "Hai scelto un altro account Google: non ho eliminato niente." };
export async function login() {
  const e = await google();
  if (e === "ok") return enter();
  if (WHY[e]) toast(WHY[e], undefined, 5000);
}
// chiede al server chi è entrato e carica i suoi dati
let ent: Promise<void> | null = null;
function enter(): Promise<void> {
  return (ent = ent || (async () => {
    try { const r = await read(); onUser(r.u, r); } catch (e: any) {
      if (e.kind === "out") { flag(false); put({ ph: "guest", err: "" }); }
      else { put({ ph: "load", err: e.kind === "full" ? "full" : "net" }); clearTimeout(tm); tm = setTimeout(enter, 15e3); }
    }
  })().finally(() => { ent = null; }));
}
export const retry = () => (S.user ? sync(S.ph !== "on") : enter());
export async function logout() {
  await sync();
  if (S.dirty) return toast("Ci sono modifiche non ancora salvate: aspetta di avere internet, poi esci.", undefined, 5000);
  try { await call("esci", {}); } catch (e: any) { if (e.kind !== "out") return toast("Non sono riuscito a uscire: controlla la connessione e riprova.", undefined, 5000); }
  onUser(null); toast("Sei uscito dall'account.");
}
// dati rimasti nel browser da prima degli account: si aggiungono (per ogni versione il numero più alto) e si tolgono da lì
export async function importOld() {
  const o = S.old;
  if (!o || S.ph !== "on") return;
  if (!importText(JSON.stringify(o), false).ok) return;
  await sync();
  if (S.dirty) return toast("Non sono riuscito a salvarli online: restano anche nel browser.", undefined, 5000);
  try { KS.forEach((k) => localStorage.removeItem(KEY[k])); } catch {}
  put({ old: null }); toast("Collezione e mazzi sono nel tuo account.");
}
let sure = 0; // ora dell'ultima conferma fatta passando da questa pagina
export async function removeAccount(): Promise<boolean> {
  // Google chiede di nuovo l'accesso: nessuno può cancellarlo da un computer lasciato aperto
  const e = Date.now() - sure < 240e3 ? "confermato" : await google(true);
  if (e !== "confermato") { if (WHY[e]) toast(WHY[e], undefined, 5000); return false; }
  try {
    clearTimeout(tm); if (run) await run;
    await call("elimina", {});
    cur = empty(); base = empty(); onUser(null);
    toast("Account e dati eliminati."); return true;
  } catch { toast("Eliminazione non riuscita. Riprova fra poco.", undefined, 5000); if (S.user) sync(true); return false; }
}
export function saveCopy() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([exportText()], { type: "application/json" })); a.download = "digital-gate-backup.json"; a.click();
}
let started = false;
export function startCloud() {
  if (!CLOUD || started) return; started = true;
  try { const b = new BroadcastChannel("dg-accesso"); b.onmessage = (m) => { if (wait2) wait2(m.data); else if (m.data === "ok") S.user ? sync(true) : enter(); }; } catch {}
  // ritorno dall'accesso fatto in questa pagina
  const back = new URLSearchParams(location.search).get("accesso");
  if (back) {
    try { const h = sessionStorage.getItem(HOLD); sessionStorage.removeItem(HOLD); if (h) { const o = parse(h, {}); KS.forEach((k) => ((cur as any)[k] = fix(k, o[k] || empty()[k]))); put({ dirty: dirtyKeys().length > 0 }); loadStore(); } } catch {}
    history.replaceState(history.state, "", location.pathname);
    if (back === "confermato") { sure = Date.now(); toast("Identità confermata: ora premi di nuovo Elimina account.", undefined, 6000); } else if (WHY[back]) toast(WHY[back], undefined, 5000);
  }
  let on = back === "ok" || back === "confermato"; try { on = on || !!localStorage.getItem(FLAG); } catch {}
  if (on) { put({ ph: "load" }); enter(); }
  addEventListener("online", () => { if (S.user) sync(S.ph !== "on"); else if (S.ph === "load") enter(); });
  document.addEventListener("visibilitychange", () => {
    if (!S.user) return;
    if (document.visibilityState === "hidden") { if (S.dirty) sync(); } else if (Date.now() - seen > 60e3) sync(true);
  });
  // finestra chiusa senza che sia arrivato l'avviso (alcuni browser la isolano): si guarda se l'accesso c'è stato
  addEventListener("focus", () => { if (wait2) setTimeout(async () => { if (!wait2 || !win || !win.closed) return; const f = wait2; if (S.user) return f("annullato"); try { await call("dati"); f("ok"); } catch { f("annullato"); } }, 1200); });
  addEventListener("beforeunload", (e) => { if (S.dirty && !leaving) { if (S.user) sync(); e.preventDefault(); e.returnValue = ""; } });
}
