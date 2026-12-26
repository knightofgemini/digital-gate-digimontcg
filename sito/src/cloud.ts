// Account del sito: collezione, preferite e mazzi stanno nel database dell'account (Firestore), non nel browser.
// store.ts resta quello dell'app: nella copia di lavoro sito/build.py gli dà questo modulo al posto di AsyncStorage
// (stesse multiGet e setItem), solo se in sito/account.json ci sono i dati di Firebase. Altrimenti il sito resta com'era.
// Senza accesso le modifiche restano nella pagina finché è aperta e si propone di accedere.
// Tre documenti per utente, u/{uid}/d/{qty|fav|decks} = { j: testo JSON, t: ora del server }: 3 letture per apertura.
// Si scrive solo se il documento è ancora quello letto (updateTime); se no si rilegge, si unisce (cloudMerge.ts) e si riprova.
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
export const CLOUD = !!C.apiKey;
export const CONTACT: string = C.contatto || "";
const KS: K[] = ["qty", "fav", "decks"], KEY: Record<K, string> = { qty: "dgm-qty", fav: "dg-fav", decks: "dgm-decks" }, FLAG = "dg-account";
const empty = (): Data => ({ qty: {}, fav: { f: {}, l: [], a: {} }, decks: [] });
const MERGE: Record<K, (b: any, l: any, r: any) => any> = { qty: mergeQty, fav: mergeFav, decks: mergeDecks };
const parse = (s: any, d: any) => { try { const v = JSON.parse(s || "null"); return v && typeof v === "object" ? v : d; } catch { return d; } };
const fix = (k: K, v: any) => (k === "decks" ? (Array.isArray(v) ? v.filter((d) => d && d.id && d.cards) : []) : k === "fav" ? { f: v.f || {}, l: Array.isArray(v.l) ? v.l : [], a: v.a || {} } : v);

let cur = empty(), base = empty();
const ut: Record<K, string> = { qty: "", fav: "", decks: "" };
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

// ---- database (REST di Firestore: bastano due chiamate, senza la sua libreria)
const HOST = (C.emulatore && C.emulatore.db) || "https://firestore.googleapis.com";
const ROOT = "projects/" + C.projectId + "/databases/(default)/documents";
const doc = (k: K) => ROOT + "/u/" + S.user!.uid + "/d/" + k;
class Fail extends Error { constructor(public kind: "net" | "full" | "no" | "old") { super(kind); } }
async function call(op: string, body: any, again = true): Promise<any> {
  const A = await auth(), tk = await A.token(!again);
  if (!tk) throw new Fail("no");
  let r: Response;
  try { r = await fetch(HOST + "/v1/" + ROOT + ":" + op, { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(body) }); } catch { throw new Fail("net"); }
  if (r.ok) return r.json();
  if (r.status === 401 && again) return call(op, body, false);
  const t = await r.text().catch(() => "");
  throw new Fail(r.status === 429 ? "full" : /FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND|ABORTED/.test(t) ? "old" : r.status >= 500 ? "net" : "no");
}
async function read(ks: K[]) {
  const l = await call("batchGet", { documents: ks.map(doc) }), o: Partial<Data> = {};
  ks.forEach((k) => {
    const x = (l as any[]).find((y) => y.found && y.found.name === doc(k));
    ut[k] = x ? x.found.updateTime : "";
    (o as any)[k] = fix(k, parse(x && x.found.fields.j && x.found.fields.j.stringValue, empty()[k]));
  });
  return o as Data;
}
async function write(ks: K[]) {
  const sent: any = {}, uid = S.user!.uid;
  const writes = ks.map((k) => { sent[k] = JSON.stringify(cur[k]); return { update: { name: doc(k), fields: { j: { stringValue: sent[k] } } }, updateTransforms: [{ fieldPath: "t", setToServerValue: "REQUEST_TIME" }], currentDocument: ut[k] ? { updateTime: ut[k] } : { exists: false } }; });
  const r = await call("commit", { writes });
  if (!S.user || S.user.uid !== uid) return;
  ks.forEach((k, i) => { ut[k] = r.writeResults[i].updateTime || r.commitTime; (base as any)[k] = JSON.parse(sent[k]); });
}
// legge, unisce a quello che c'è qui e ridisegna
async function pull(ks: K[] = KS) {
  const uid = S.user!.uid, r = await read(ks);
  if (!S.user || S.user.uid !== uid) return;
  let ch = false;
  ks.forEach((k) => { const m = MERGE[k](base[k], cur[k], r[k]); ch = ch || !same(m, cur[k]); (cur as any)[k] = m; (base as any)[k] = r[k]; });
  if (ch) await loadStore();
}
let tm: any = 0, run: Promise<void> | null = null, wait = 0, seen = 0;
const later = (ms: number) => { clearTimeout(tm); tm = setTimeout(() => sync(), ms); };
// un giro alla volta: legge se serve, scrive ciò che è cambiato
export function sync(fresh = false): Promise<void> {
  if (run) return run.then(() => (fresh || dirtyKeys().length ? sync(fresh) : undefined));
  clearTimeout(tm);
  if (!S.user) return Promise.resolve();
  run = (async () => {
    try {
      if (fresh || S.ph !== "on") { await pull(); seen = Date.now(); }
      for (let i = 0; i < 6 && S.user; i++) {
        const ks = dirtyKeys();
        if (!ks.length) break;
        try { await write(ks); } catch (e: any) { if (e.kind !== "old") throw e; await pull(ks); }
      }
      wait = 0;
      if (S.user) put({ ph: "on", err: "", at: Date.now(), dirty: dirtyKeys().length > 0 });
      if (S.dirty) later(1500);
    } catch (e: any) {
      const err = e.kind === "full" || e.kind === "no" ? e.kind : "net";
      if (S.user) { put({ err, dirty: dirtyKeys().length > 0 }); wait = Math.min(300, wait ? wait * 2 : 8); later((err === "full" ? 900 : wait) * 1000); }
    }
  })().finally(() => { run = null; });
  return run;
}

// ---- accesso: la libreria di Google si carica solo se serve (chi guarda le carte senza account non contatta Google)
let AU: Promise<typeof import("./cloudAuth")> | null = null;
const auth = () => (AU = AU || import("./cloudAuth").then((m) => { m.start(C, onUser); return m; }).catch((e) => { AU = null; throw new Fail("net"); }));
export const preload = () => { if (CLOUD) auth().catch(() => {}); };
const flag = (on: boolean) => { try { on ? localStorage.setItem(FLAG, "1") : localStorage.removeItem(FLAG); } catch {} };
const oldData = (): Data | null => {
  try {
    const o: any = {}; KS.forEach((k) => (o[k] = fix(k, parse(localStorage.getItem(KEY[k]), empty()[k]))));
    return Object.keys(o.qty).length || o.decks.length || Object.keys(o.fav.f).length ? o : null;
  } catch { return null; }
};
function onUser(u: User | null) {
  if ((u && u.uid) === (S.user && S.user.uid)) return;
  KS.forEach((k) => (ut[k] = ""));
  if (u) {
    // quello che si è toccato prima di accedere si somma a quello che c'è nell'account
    base = empty(); flag(true);
    put({ user: u, ph: "load", ask: false, err: "", old: oldData() });
    sync(true);
  } else {
    cur = empty(); base = empty(); clearTimeout(tm); flag(false);
    put({ user: null, ph: "guest", dirty: false, err: "", old: null });
    loadStore();
  }
}
export async function login() {
  try { const A = await auth(); await A.login(); } catch (e: any) {
    const c = String((e && e.code) || "");
    if (/popup-closed|cancelled-popup|user-cancelled/.test(c)) return;
    toast(/popup-blocked/.test(c) ? "Il browser ha bloccato la finestra di accesso: consentila e riprova." : "Accesso non riuscito. Controlla la connessione e riprova.", undefined, 5000);
  }
}
export async function logout() {
  await sync();
  if (S.dirty) return toast("Ci sono modifiche non ancora salvate: aspetta di avere internet, poi esci.", undefined, 5000);
  await (await auth()).logout();
  toast("Sei uscito dall'account.");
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
export async function removeAccount(): Promise<boolean> {
  try {
    const A = await auth();
    await A.confirm(); // Google chiede di nuovo l'accesso: nessuno può cancellarlo da un computer lasciato aperto
    clearTimeout(tm); if (run) await run;
    await call("commit", { writes: KS.map((k) => ({ delete: doc(k) })) });
    cur = empty(); base = empty();
    await A.remove();
    toast("Account e dati eliminati."); return true;
  } catch (e: any) {
    if (!/popup-closed|cancelled-popup|user-cancelled/.test(String((e && e.code) || ""))) toast(/user-mismatch/.test(String(e && e.code)) ? "Hai scelto un altro account Google: non ho eliminato niente." : "Eliminazione non riuscita. Riprova fra poco.", undefined, 5000);
    if (S.user) sync(true);
    return false;
  }
}
export function saveCopy() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([exportText()], { type: "application/json" })); a.download = "digital-gate-backup.json"; a.click();
}
let started = false;
export function startCloud() {
  if (!CLOUD || started) return; started = true;
  try { if (localStorage.getItem(FLAG)) { put({ ph: "load" }); auth().catch(() => put({ err: "net" })); } } catch {}
  addEventListener("online", () => { if (S.user) sync(S.ph !== "on"); else if (S.ph === "load") preload(); });
  document.addEventListener("visibilitychange", () => {
    if (!S.user) return;
    if (document.visibilityState === "hidden") { if (S.dirty) sync(); } else if (Date.now() - seen > 60e3) sync(true);
  });
  addEventListener("beforeunload", (e) => { if (S.dirty) { if (S.user) sync(); e.preventDefault(); e.returnValue = ""; } });
}
