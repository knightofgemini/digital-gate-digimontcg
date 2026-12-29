// Account nell'app (27 dicembre 2026, richiesta dell'utente): facoltativo, lo stesso del sito digitalgate.app. I dati stanno SEMPRE nel telefono (store.ts);
// con l'account si salvano anche online appena c'è rete e si uniscono a quelli degli altri dispositivi: per ogni voce vince la
// modifica più recente (cloudMerge.ts). Le date si segnano anche senza account, così valgono dal primo accesso.
// Accesso: si apre il sito nel browser (Google o nome utente e password), che riporta nell'app con un codice da usare una volta; il
// segreto che lo rende valido (v) non esce dal telefono. La sessione sta nella memoria protetta (SecureStore), mai nel backup.
// Il server è sito/server/_worker.js. Sul sito questo file non si usa: lì c'è sito/src/cloud.ts.
import { tx } from "./i18n";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as Linking from "expo-linking";
import * as Network from "expo-network";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { type Doc, type K, edit, join, none, pack, same, shift, toDoc, unpack } from "./cloudMerge";
import { S, STORE_HOOK, loadOk, putStore } from "./store";
import { toast } from "./toast";

// pub = nome pubblico, auto = mazzi completi pubblicati da soli (null = avviso non ancora visto), cond = condizioni d'uso accettate, bl = utenti bloccati, via = mazzi nascosti dalle segnalazioni
export type User = { uid: string; name: string; pw: boolean; g: string; pub?: string; auto?: boolean | null; cond?: boolean; via?: boolean; bl?: { k: string; n: string }[] };
type Docs = Record<K, Doc>;
type Got = { u: User; d: Docs; v: Record<K, number> };
// ph: out = senza account, in = accesso in corso, on = dentro; ask = dati di un altro account nel telefono: decide l'utente
export type Sync = { ph: "out" | "in" | "on"; user: User | null; dirty: boolean; busy: boolean; err: "" | "net" | "full" | "no"; ask: { tok: string; got: Got } | null; msg: string };

export const SITO: string = (Constants.expoConfig?.extra as any)?.sito || "https://digitalgate.app";
const KS: K[] = ["qty", "fav", "decks"], TOK = "dg-sessione", GIRO = "dg-accesso", FILE = "dg-sync.json";
const clean = (): Docs => ({ qty: none(), fav: none(), decks: none() });
let cur = clean(), base = clean(), off = 0, last = "", tok = "";
const pend: Record<K, boolean> = { qty: false, fav: false, decks: false }, ver: Record<K, number> = { qty: 0, fav: 0, decks: 0 };
const now = () => Date.now() + off;

let A: Sync = { ph: "out", user: null, dirty: false, busy: false, err: "", ask: null, msg: "" };
const subs = new Set<() => void>();
const put = (x: Partial<Sync>) => {
  A = { ...A, ...x };
  subs.forEach((f) => f());
};
const get = () => A;
export const useSync = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
const dirty = () => KS.some((k) => pend[k]);

// ---- date delle modifiche: confronto fra quello che c'è nel telefono e l'ultima situazione annotata
const local = (k: K) => pack(k, k === "decks" ? JSON.parse(JSON.stringify(S.decks)) : S[k]);
let ready: Promise<void> | null = null, wtm: any = 0, ctm: any = 0;
const chg: Partial<Record<K, number>> = {};
function collect() {
  clearTimeout(ctm);
  if (!loadOk()) return;
  let any = false;
  (Object.keys(chg) as K[]).forEach((k) => {
    const n = edit(k, cur[k], local(k), chg[k]!);
    delete chg[k];
    if (n === cur[k]) return;
    cur[k] = n;
    pend[k] = any = true;
  });
  if (!any) return;
  later();
  if (tok && !A.dirty) put({ dirty: true });
  if (tok) plan(1500);
}
function later() {
  clearTimeout(wtm);
  wtm = setTimeout(store, 800);
}
function store() {
  clearTimeout(wtm);
  try {
    const f = new File(Paths.document, FILE);
    f.write(JSON.stringify({ cur, base, pend, off, last, user: tok ? A.user : null }));
  } catch (e) {}
}
export function startSync() {
  if (!ready) ready = boot();
  return ready;
}
async function boot() {
  if (!loadOk()) return;
  let o: any = null;
  try {
    const f = new File(Paths.document, FILE);
    if (f.exists) o = JSON.parse(f.textSync());
  } catch (e) {}
  const empty = !Object.keys(S.qty).length && !S.decks.length && !Object.keys(S.fav.f).length && !S.fav.l.length;
  if (o && o.cur) {
    KS.forEach((k) => {
      cur[k] = toDoc(k, o.cur[k]);
      base[k] = toDoc(k, o.base && o.base[k]);
      pend[k] = !!(o.pend && o.pend[k]);
    });
    off = o.off || 0;
    last = o.last || "";
    // memoria del telefono svuotata per un guasto: non sono eliminazioni, si rimettono i dati annotati
    if (empty && KS.some((k) => Object.keys(cur[k].d).length)) putStore({ qty: unpack("qty", cur.qty.d), fav: unpack("fav", cur.fav.d), decks: unpack("decks", cur.decks.d) });
    KS.forEach((k) => (chg[k] = now()));
  } else
    KS.forEach((k) => {
      // prima volta: mazzi e preferite hanno già la loro data, le copie no
      cur[k] = toDoc(k, k === "decks" ? JSON.parse(JSON.stringify(S.decks)) : JSON.parse(JSON.stringify(S[k])));
      pend[k] = Object.keys(cur[k].d).length > 0;
    });
  STORE_HOOK.saved = (k) => {
    chg[k] = now();
    clearTimeout(ctm);
    ctm = setTimeout(collect, 250);
  };
  collect();
  store();
  tok = (await SecureStore.getItemAsync(TOK).catch(() => null)) || "";
  if (tok) {
    put({ ph: "on", user: (o && o.user) || null, dirty: dirty() });
    sync(true);
  }
  AppState.addEventListener("change", (s) => {
    if (s === "active") {
      if (tok && (dirty() || Date.now() - seen > 60e3)) sync(true);
    } else {
      collect();
      store();
      if (tok && dirty()) sync();
    }
  });
  Network.addNetworkStateListener((n) => {
    if (n.isConnected && tok && (A.err === "net" || dirty())) plan(1000);
  });
}

// ---- server
class Fail extends Error {
  constructor(public kind: "net" | "full" | "no" | "old" | "out", public why = "") {
    super(kind);
  }
}
async function call(path: string, body?: any, t = tok): Promise<any> {
  const c = new AbortController(), tm = setTimeout(() => c.abort(), 25e3);
  try {
    let r: Response;
    try {
      r = await fetch(SITO + "/api/" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { ...(t ? { Authorization: "Bearer " + t } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "omit",
        cache: "no-store",
        signal: c.signal,
      });
      if (r.ok) return await r.json();
    } catch (e) {
      throw new Fail("net");
    }
    const why = await r.json().then((x: any) => String(x.e || ""), () => "");
    throw new Fail(r.status === 401 ? "out" : r.status === 429 ? "full" : r.status >= 500 ? "net" : "no", why);
  } finally {
    clearTimeout(tm);
  }
}
// per i mazzi degli utenti (net.ts): richieste, data di un mazzo nell'account, "tutto salvato"
export const api = (path: string, body?: any) => call(path, body);
export const SYNCED = { done: () => {} };
export const synced = () => (tok && A.ph === "on" && !A.err && !dirty() ? A.user : null);
export const deckStamp = (id: string): [number, boolean] => [cur.decks.t[id] || 0, !!cur.decks.d[id]];
export const patchUser = (x: Partial<User>) => {
  if (A.user) put({ user: { ...A.user, ...x } });
  store();
};
async function read(t = tok): Promise<Got> {
  const a = Date.now(), x = await call("dati", undefined, t), o = x.ora ? Math.round(x.ora - (a + Date.now()) / 2) : off;
  const d: any = {}, v: any = {};
  KS.forEach((k) => {
    const y = x.d[k];
    let j: any = null;
    try {
      j = y && JSON.parse(y.j);
    } catch (e) {}
    v[k] = y ? y.v : 0;
    d[k] = toDoc(k, j);
  });
  // sotto i 2 secondi è il tempo della rete, non un orologio sbagliato
  if (Math.abs(o - off) > 2000) {
    collect();
    KS.forEach((k) => (cur[k] = shift(cur[k], base[k], o - off)));
    off = o;
  }
  return { u: x.u, d, v };
}
// unisce quello che arriva a quello che c'è nel telefono
function merge(g: Got) {
  collect();
  const ch: any = {};
  KS.forEach((k) => {
    const m = join(cur[k], g.d[k]);
    if (!same(m.d, cur[k].d)) ch[k] = unpack(k, JSON.parse(JSON.stringify(m.d)));
    cur[k] = m;
    base[k] = g.d[k];
    ver[k] = g.v[k];
    pend[k] = !same(m, g.d[k]);
  });
  last = g.u.uid;
  if (Object.keys(ch).length) putStore(ch);
  later();
}
async function write() {
  const ks = KS.filter((k) => pend[k]), snap = { ...cur }, d: any = {};
  if (!ks.length) return;
  ks.forEach((k) => (d[k] = { j: JSON.stringify(snap[k]), v: ver[k] }));
  const r = await call("dati", { u: last, d });
  ks.forEach((k) => {
    if (!r.v[k]) return;
    ver[k] = r.v[k];
    base[k] = snap[k];
    pend[k] = cur[k] !== snap[k];
  });
  later();
  if (r.vecchi.length) throw new Fail("old");
}
let run: Promise<void> | null = null, stm: any = 0, wait = 0, seen = 0, first = true;
const plan = (ms: number) => {
  clearTimeout(stm);
  stm = setTimeout(() => sync(), ms);
};
// un giro alla volta: legge se serve, scrive ciò che è cambiato
export function sync(fresh = false): Promise<void> {
  if (run) return run.then(() => (tok && (fresh || dirty()) && !A.err ? sync(fresh) : undefined));
  clearTimeout(stm);
  if (!tok) return Promise.resolve();
  const mine = tok;
  put({ busy: true });
  run = (async () => {
    try {
      collect();
      if (fresh || first || A.err) {
        const g = await read();
        if (tok !== mine) return;
        merge(g);
        first = false;
        seen = Date.now();
        put({ user: g.u });
      }
      for (let i = 0; i < 6 && dirty(); i++) {
        try {
          await write();
        } catch (e: any) {
          if (e.kind !== "old") throw e;
          merge(await read());
        }
        if (tok !== mine) return;
      }
      wait = 0;
      put({ err: "", dirty: dirty() });
      if (dirty()) plan(1500);
      else SYNCED.done();
    } catch (e: any) {
      if (tok !== mine) return;
      if (e.kind === "out") {
        await leave();
        toast(tx("Accesso scaduto. Accedi di nuovo."), undefined, 5000);
        return;
      }
      const err = e.kind === "full" || e.kind === "no" ? e.kind : "net";
      put({ err, dirty: dirty() });
      wait = Math.min(600, wait ? wait * 2 : 10);
      plan((err === "full" ? 1800 : wait) * 1000);
    }
  })().finally(() => {
    run = null;
    put({ busy: false });
  });
  return run;
}

// ---- accesso
const b64u = (s: string) => s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
// 43 caratteri da 6 bit l'uno, tutti casuali
const secret = () => Array.from(Crypto.getRandomBytes(43) as Uint8Array, (b: number) => ABC[b & 63]).join("");
export async function openSite(path: string) {
  try {
    await WebBrowser.openBrowserAsync(SITO + path);
  } catch (e) {
    await Linking.openURL(SITO + path).catch(() => toast(tx("Browser non disponibile.")));
  }
}
export async function startLogin(google: boolean) {
  put({ msg: "" });
  const v = secret(), stato = secret();
  await SecureStore.setItemAsync(GIRO, JSON.stringify({ v, stato, at: Date.now() }));
  const s = b64u(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, v, { encoding: Crypto.CryptoEncoding.BASE64 }));
  // la versione Play Store ha collegamenti suoi (scripts/play.js): il sito deve sapere a quale app tornare
  await openSite((google ? "/api/entra?scopo=app&s=" : "/account?app=") + s + "&stato=" + stato + ((Constants.expoConfig?.extra as any)?.play ? "&da=play" : ""));
}
const NO = tx("Accesso non riuscito. Riprova.");
// ritorno dal browser: +native-intent.tsx, anche ad app chiusa nel frattempo
export async function finishLogin(q: string) {
  const p: Record<string, string> = {};
  q.split("&").forEach((x) => {
    const i = x.indexOf("=");
    if (i > 0) p[x.slice(0, i)] = x.slice(i + 1);
  });
  let g: any = null;
  try {
    g = JSON.parse((await SecureStore.getItemAsync(GIRO)) || "null");
  } catch (e) {}
  // un ritorno che non è partito da questo telefono non conta
  if (!g || !p.stato || p.stato !== g.stato || Date.now() - g.at > 3600e3) return;
  await SecureStore.deleteItemAsync(GIRO).catch(() => {});
  if (!p.codice) return put({ msg: p.esito === "annullato" ? "" : NO });
  if (tok) return;
  put({ ph: "in", msg: "" });
  try {
    await startSync();
    const t = (await call("ritira", { c: p.codice, v: g.v }, "")).s as string, got = await read(t);
    collect();
    const full = KS.some((k) => Object.keys(cur[k].d).length);
    if (last && last !== got.u.uid && full) return put({ ph: "out", ask: { tok: t, got } });
    await enter(t, got);
  } catch (e: any) {
    put({ ph: "out", msg: e.kind === "net" ? tx("Connessione non riuscita. Riprova.") : NO });
  }
}
async function enter(t: string, got: Got) {
  await SecureStore.setItemAsync(TOK, t);
  tok = t;
  first = false;
  seen = Date.now();
  merge(got);
  put({ ph: "on", user: got.u, ask: null, err: "", dirty: dirty() });
  store();
  await sync();
}
// nel telefono ci sono i dati di un altro account: aggiungerli a questo, sostituirli o rinunciare
export async function answer(how: "add" | "swap" | "no") {
  const a = A.ask;
  if (!a) return;
  put({ ask: null });
  if (how === "no") return void call("esci", {}, a.tok).catch(() => {});
  try {
    if (how === "swap") {
      collect();
      cur = clean();
      base = clean();
      putStore({ qty: {}, fav: { f: {}, l: [], a: {} }, decks: [] });
      KS.forEach((k) => delete chg[k]);
    }
    await enter(a.tok, a.got);
  } catch (e) {
    put({ ph: "out", msg: NO });
  }
}
// i dati restano nel telefono
async function leave() {
  tok = "";
  first = true;
  clearTimeout(stm);
  await SecureStore.deleteItemAsync(TOK).catch(() => {});
  put({ ph: "out", user: null, dirty: false, err: "", ask: null });
  store();
}
export async function logout() {
  if (dirty() && A.err !== "net") await sync();
  const t = tok;
  await leave();
  if (t) call("esci", {}, t).catch(() => {});
  toast(tx("Disconnessione effettuata. I dati restano su questo dispositivo."), undefined, 4000);
}
export function syncText(a: Sync): [string, string] {
  if (a.err === "full") return ["warn", tx("Limite giornaliero raggiunto. Nuovo tentativo automatico.")];
  if (a.err === "no") return ["warn", tx("Salvataggio online non riuscito. Esci e accedi di nuovo.")];
  if (a.err) return ["warn", a.dirty ? tx("Connessione assente. Le modifiche sono salvate sul dispositivo.") : tx("Connessione assente.")];
  return a.busy || a.dirty ? ["", tx("Salvataggio…")] : ["ok", tx("Dati salvati nell'account.")];
}
