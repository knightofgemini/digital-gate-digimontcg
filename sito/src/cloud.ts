// Account del sito: collezione, preferite e mazzi stanno nel database dell'account (Cloudflare D1), non nel browser.
// store.ts resta quello dell'app: nella copia di lavoro sito/build.py gli dà questo modulo al posto di AsyncStorage
// (stesse multiGet e setItem), solo se in sito/account.json gli account sono attivi. Altrimenti il sito resta com'era.
// Senza accesso le modifiche restano nella pagina finché è aperta e si propone di accedere.
// Quattro righe per utente (qty, fav, decks, e pref = dimensione delle carte, pref.ts), ognuna con la sua versione. Si scrive solo se la versione è ancora quella letta;
// se no si rilegge, si unisce (cloudMerge.ts: ogni voce ha la sua data, vince la modifica più recente) e si riprova. Il server è sito/server/_worker.js.
import { tx } from "./i18n";
import { beforeReload } from "./lang.web";
import { useSyncExternalStore } from "react";
import CFG from "./account.json";
import { type Doc, type K, addGuest, edit, join, none, pack, same, shift, toDoc, unpack } from "./cloudMerge";
import { passKey } from "./cloudKey";
import { PREF, loadPref } from "./pref";
import { exportText, importText, loadStore } from "./store";
import { toast } from "./toast";

type Data = { qty: Record<string, number>; fav: any; decks: any[] };
// pw = ha nome utente e password; g = email dell'account Google collegato ("" = nessuno)
// pub = nome pubblico, auto = mazzi completi pubblicati da soli (null = avviso non ancora visto), cond = condizioni d'uso accettate
export type User = { uid: string; name: string; pw: boolean; g: string; pub?: string; auto?: boolean | null; cond?: boolean };
export type Cloud = { ph: "guest" | "load" | "on"; user: User | null; dirty: boolean; err: "" | "net" | "full" | "no"; at: number; ask: boolean; old: Data | null; rec: string };
const C: any = CFG;
export const CLOUD = !!C.attivo;
export const GOOGLE = CLOUD && !!C.google;
export const CONTACT: string = C.contatto || "";
// KA = anche le preferenze di aspetto, che si uniscono come le copie (una voce = un numero). Da sole non fanno chiedere l'accesso
type KK = K | "pref";
const KS: K[] = ["qty", "fav", "decks"], KA: KK[] = [...KS, "pref"], kindOf = (k: KK): K => (k === "pref" ? "qty" : k), KEY: Record<K, string> = { qty: "dgm-qty", fav: "dg-fav", decks: "dgm-decks" }, FLAG = "dg-account";
const empty = (): Data => ({ qty: {}, fav: { f: {}, l: [], a: {} }, decks: [] });
const parse = (s: any, d: any) => { try { const v = JSON.parse(s || "null"); return v && typeof v === "object" ? v : d; } catch { return d; } };
const fix = (k: K, v: any) => (k === "decks" ? (Array.isArray(v) ? v.filter((d) => d && d.id && d.cards) : []) : k === "fav" ? { f: v.f || {}, l: Array.isArray(v.l) ? v.l : [], a: v.a || {} } : v);

// cur = quello che c'è qui, base = l'ultima versione uguale a quella del server
const clean = (): Record<KK, Doc> => ({ qty: none(), fav: none(), decks: none(), pref: none() });
let cur = clean(), base = clean(), off = 0, guest = true; // off = ora del server meno ora di qui; guest = niente ancora letto da un account
const now = () => Date.now() + off;
const ver: Record<KK, number> = { qty: 0, fav: 0, decks: 0, pref: 0 };
let S: Cloud = { ph: "guest", user: null, dirty: false, err: "", at: 0, ask: false, old: null, rec: "" }, asked = false;
const subs = new Set<() => void>();
const put = (x: Partial<Cloud>) => { S = { ...S, ...x }; subs.forEach((f) => f()); };
const get = () => S;
export const useCloud = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
export const askLogin = (ask: boolean) => put({ ask });
export const forgetRec = () => { put({ rec: "" }); SYNCED.done(); };
export const forgetOld = () => { put({ old: null }); SYNCED.done(); };
const dirtyKeys = () => (S.user ? KA : KS).filter((k) => !same(cur[k], base[k]));
if (CLOUD) PREF.save = (p) => {
  cur.pref = edit("qty", cur.pref, p, now());
  if (!S.user) return;
  const d = dirtyKeys().length > 0;
  if (d !== S.dirty) put({ dirty: d });
  if (d && S.ph === "on") later(1200);
};

// ---- al posto di AsyncStorage (solo per store.ts)
export default {
  multiGet: async (ks: string[]): Promise<[string, string | null][]> => ks.map((x) => { const k = KS.find((y) => KEY[y] === x); return [x, k ? JSON.stringify(unpack(k, cur[k].d)) : null]; }),
  setItem: async (x: string, s: string) => {
    const k = KS.find((y) => KEY[y] === x);
    if (!k) return;
    cur[k] = edit(k, cur[k], pack(k, fix(k, parse(s, empty()[k]))), now());
    const d = dirtyKeys().length > 0;
    if (d !== S.dirty) put({ dirty: d });
    if (!d) return;
    if (S.ph === "on") later(1200);
    else if (S.ph === "guest" && !asked) { asked = true; put({ ask: true }); }
  },
};

// ---- server del sito (sito/server/_worker.js): la sessione è in un cookie che la pagina non può leggere
class Fail extends Error { constructor(public kind: "net" | "full" | "no" | "old" | "out", public why = "") { super(kind); } }
async function call(path: string, body?: any): Promise<any> {
  let r: Response;
  try { r = await fetch("/api/" + path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); } catch { throw new Fail("net"); }
  if (r.ok) return r.json();
  const why = await r.json().then((x) => String(x.e || ""), () => "");
  throw new Fail(r.status === 401 ? "out" : r.status === 429 ? "full" : r.status >= 500 ? "net" : "no", why);
}
// per i mazzi degli utenti (net.ts): richieste, data di un mazzo nell'account, "tutto salvato"
export const api = call;
export const SYNCED = { done: () => {} };
export const synced = () => (S.user && S.ph === "on" && !S.err && !S.dirty && !S.rec && !S.old ? S.user : null);
export const deckStamp = (id: string): [number, boolean] => [cur.decks.t[id] || 0, !!cur.decks.d[id]];
export const patchUser = (x: Partial<User>) => { if (S.user) put({ user: { ...S.user, ...x } }); };
type Got = { u: User; d: Record<KK, Doc>; v: Record<KK, number> };
async function read(): Promise<Got> {
  const a = Date.now(), x = await call("dati"), o = x.ora ? Math.round(x.ora - (a + Date.now()) / 2) : off, d: any = {}, v: any = {};
  KA.forEach((k) => { const y = x.d[k]; v[k] = y ? y.v : 0; d[k] = toDoc(kindOf(k), parse(y && y.j, null)); });
  // sotto i 2 secondi è il tempo della rete, non un orologio sbagliato
  if (Math.abs(o - off) > 2000) { KA.forEach((k) => (cur[k] = shift(cur[k], base[k], o - off))); off = o; }
  return { u: x.u, d, v };
}
async function write(ks: KK[]) {
  const d: any = {}, uid = S.user!.uid;
  ks.forEach((k) => (d[k] = { j: JSON.stringify(cur[k]), v: ver[k] }));
  const r = await call("dati", { u: uid, d });
  if (!S.user || S.user.uid !== uid) return;
  ks.forEach((k) => { if (r.v[k]) { ver[k] = r.v[k]; (base as any)[k] = JSON.parse(d[k].j); } });
  if (r.vecchi.length) throw new Fail("old");
}
// legge, unisce a quello che c'è qui e ridisegna
async function pull(x?: Got) {
  const uid = S.user!.uid, r = x || (await read());
  if (!S.user || S.user.uid !== uid) return;
  if ((r as any).u && (r as any).u.uid !== uid) throw new Fail("out"); // in un'altra scheda è entrato un altro account
  if ((r as any).u && !same((r as any).u, S.user)) put({ user: (r as any).u });
  let ch = false;
  if (guest) cur.qty = addGuest(cur.qty, r.d.qty, now());
  ch = guest; guest = false;
  KA.forEach((k) => { const m = join(cur[k], r.d[k]); if (k !== "pref") ch = ch || !same(m.d, cur[k].d); cur[k] = m; base[k] = r.d[k]; ver[k] = r.v[k]; });
  loadPref(cur.pref.d);
  if (ch) await loadStore();
}
let tm: any = 0, run: Promise<void> | null = null, wait = 0, seen = 0;
// sessione scaduta o chiusa: ciò che non è salvato resta nella pagina e si invita ad accedere di nuovo
async function expired() {
  if (!S.user) return;
  if (!dirtyKeys().some((k) => k !== "pref")) { onUser(null); await enter(); if (!S.user) toast(tx("Sessione scaduta. Accedi di nuovo."), undefined, 5000); return; }
  clearTimeout(tm); flag(false); KA.forEach((k) => (ver[k] = 0)); lost = S.user.uid;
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
      if (S.dirty) later(1500); else SYNCED.done();
    } catch (e: any) {
      if (e.kind === "out") { expired(); return; }
      const err = e.kind === "full" || e.kind === "no" ? e.kind : "net";
      if (S.user) { put({ err, dirty: dirtyKeys().length > 0 }); wait = Math.min(300, wait ? wait * 2 : 8); later((err === "full" ? 900 : wait) * 1000); }
    }
  })().finally(() => { run = null; });
  return run;
}

// ---- accesso
const flag = (on: boolean) => { try { on ? localStorage.setItem(FLAG, "1") : localStorage.removeItem(FLAG); } catch {} };
const oldData = (): Data | null => {
  try {
    const o: any = {}; KS.forEach((k) => (o[k] = fix(k, parse(localStorage.getItem(KEY[k]), empty()[k]))));
    return Object.keys(o.qty).length || o.decks.length || Object.keys(o.fav.f).length ? o : null;
  } catch { return null; }
};
function onUser(u: User | null, got?: any) {
  if ((u && u.uid) === (S.user && S.user.uid)) return;
  KA.forEach((k) => (ver[k] = 0));
  if (u) {
    // le copie segnate prima di accedere si aggiungono a quelle dell'account
    // (dopo un accesso scaduto valgono le date come fra due dispositivi; se entra un altro account si riparte da zero)
    if (lost !== u.uid) { base = clean(); guest = true; if (lost) { cur = clean(); loadPref({}); loadStore(); } }
    lost = ""; flag(true);
    put({ user: u, ph: "load", ask: false, err: "", old: oldData() });
    sync(true, got);
  } else {
    cur = clean(); base = clean(); guest = true; lost = ""; clearTimeout(tm); flag(false);
    put({ user: null, ph: "guest", dirty: false, err: "", old: null, rec: "" });
    loadPref({}); loadStore();
  }
}
const WHY: Record<string, string> = { credenziali: tx("Nome utente o password non corretti."), nome: tx("Nome utente non disponibile. Scegline un altro."), attesa: tx("Troppi tentativi. Riprova tra 15 minuti."), limite: tx("Limite giornaliero raggiunto. Riprova domani.") };
const why = (e: any) => WHY[e.why] || (e.kind === "full" ? WHY.limite : e.kind === "net" ? tx("Connessione non riuscita. Riprova.") : tx("Operazione non riuscita. Riprova più tardi."));
let tabs: BroadcastChannel | null = null;
// ---- Google: la sua pagina si apre in una finestra e al ritorno (/api/google) avvisa questa pagina con BroadcastChannel
type Scopo = "accesso" | "collega" | "conferma";
const HOLD = "dg-attesa", ALONE = () => matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
const ESITI: Record<string, string> = { errore: tx("Accesso con Google non riuscito. Riprova."), altro: tx("L'account Google scelto non corrisponde."), occupato: tx("Account Google già usato da un altro profilo."), attesa: tx("Troppi tentativi. Riprova più tardi.") };
let win: Window | null = null, back: ((e: string) => void) | null = null, leaving = false, sure = 0;
// pagina aperta dall'app per accedere (rn/src/sync.ts): /account?app=SFIDA&stato=…. Dopo l'accesso si torna nell'app con un codice da usare una volta
const KEY43 = /^[\w-]{43}$/;
export const APP: { s: string; stato: string; play: boolean } | null = (() => {
  if (typeof location === "undefined") return null;
  try {
    const q = new URLSearchParams(location.search), a = { s: q.get("app") || "", stato: q.get("stato") || "", play: q.get("da") === "play" };
    if (KEY43.test(a.s) && KEY43.test(a.stato)) return a;
  } catch {}
  return null;
})();
export async function backToApp(): Promise<string> {
  try { const x = await call("consegna", { s: APP!.s }); location.href = (APP!.play ? "app." : "") + "digitalgate://accesso?codice=" + x.c + "&stato=" + APP!.stato; return ""; } catch (e) { return why(e); }
}
// risponde "ok" | "collegato" | "confermato" | "annullato" o uno di ESITI. prima = da fare prima di mandare a Google (la finestra si apre
// subito, altrimenti il browser la blocca)
async function google(scopo: Scopo, prima?: () => Promise<any>): Promise<string> {
  const q = "/api/entra?scopo=" + scopo + "&come=";
  try { if (win && !win.closed) win.close(); } catch {} // quella di prima, se è ancora aperta: con lo stesso nome verrebbe riusata mentre si chiude
  const pop = ALONE() ? null : window.open(prima ? "about:blank" : q + "finestra", "_blank", "popup,width=480,height=640");
  if (prima) { try { await prima(); if (pop) pop.location.href = q + "finestra"; } catch (e) { if (pop) pop.close(); throw e; } }
  if (!pop) {
    // sito aperto dalla schermata Home, o finestra bloccata: si passa da questa pagina, e ciò che non è salvato aspetta qui
    if (S.user) await sync();
    try { if (S.dirty) sessionStorage.setItem(HOLD, JSON.stringify({ uid: S.user ? S.user.uid : lost, cur })); } catch {}
    leaving = true; location.href = q + "pagina";
    return new Promise(() => {});
  }
  if (back) back("annullato");
  win = pop;
  return new Promise((ok) => { back = (e) => { back = null; ok(e); }; });
}
// rispondono "" se è andato tutto bene (o se la finestra è stata chiusa), altrimenti la frase da mostrare
export async function googleLogin(): Promise<string> {
  if (APP) { leaving = true; location.href = "/api/entra?scopo=app&s=" + APP.s + "&stato=" + APP.stato + (APP.play ? "&da=play" : ""); return ""; }
  const e = await google("accesso");
  if (e === "ok") await entered();
  return ESITI[e] || "";
}
export async function linkGoogle(pass: string): Promise<string> {
  try {
    const e = await google("collega", async () => call("collega", { v: await old(pass) }));
    if (e === "collegato") { await sync(true); toast(tx("Account Google collegato.")); }
    return e === "annullato" ? tx("Collegamento annullato.") : ESITI[e] || "";
  } catch (e) { return wrong(e); }
}
export async function unlinkGoogle(pass: string): Promise<string> {
  try { await call("scollega", { v: await old(pass) }); await sync(true); toast(tx("Account Google scollegato.")); return ""; } catch (e) { return wrong(e); }
}
const entered = async (rec = "") => { if (rec) put({ rec }); await enter(); try { tabs && tabs.postMessage("ok"); } catch {} };
// rispondono "" se è andato tutto bene, altrimenti la frase da mostrare
export async function login(n: string, pass: string): Promise<string> {
  try { await call("entra", { n: n.trim(), p: await passKey(n, pass) }); await entered(); return ""; } catch (e) { return why(e); }
}
export async function register(n: string, pass: string): Promise<string> {
  try { const x = await call("registra", { n: n.trim(), p: await passKey(n, pass) }); await entered(x.rec); return ""; } catch (e) { return why(e); }
}
export async function recover(n: string, c: string, pass: string): Promise<string> {
  try { const x = await call("recupera", { n: n.trim(), c, p: await passKey(n, pass) }); await entered(x.rec); return ""; } catch (e: any) { return e.why === "credenziali" ? tx("Nome utente o codice non corretti.") : why(e); }
}
const old = (pass: string) => passKey(S.user!.name, pass), wrong = (e: any) => (e.why === "credenziali" ? tx("La password attuale non è corretta.") : e.kind === "out" ? tx("Sessione scaduta. Accedi di nuovo.") : e.why === "conferma" ? tx("Conferma scaduta. Riprova.") : why(e));
export async function changePass(a: string, b: string): Promise<string> {
  try { await call("password", { v: await old(a), p: await old(b) }); toast(tx("Password modificata. Gli altri dispositivi sono stati disconnessi."), undefined, 6000); return ""; } catch (e) { return wrong(e); }
}
export async function newCode(a: string): Promise<string> {
  try { const x = await call("codice", { v: await old(a) }); put({ rec: x.rec }); return ""; } catch (e) { return wrong(e); }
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
  if (S.dirty) return toast(tx("Modifiche non salvate. Esci quando torna la connessione."), undefined, 5000);
  try { await call("esci", {}); } catch (e: any) { if (e.kind !== "out") return toast(tx("Uscita non riuscita. Controlla la connessione."), undefined, 5000); }
  onUser(null); toast(tx("Disconnessione effettuata."));
}
// dati rimasti nel browser da prima degli account: si aggiungono (per ogni versione il numero più alto) e si tolgono da lì
export async function importOld() {
  const o = S.old;
  if (!o || S.ph !== "on") return;
  if (!importText(JSON.stringify(o), false).ok) return;
  await sync();
  if (S.dirty) return toast(tx("Salvataggio non riuscito. I dati restano nel browser."), undefined, 5000);
  try { KS.forEach((k) => localStorage.removeItem(KEY[k])); } catch {}
  put({ old: null }); toast(tx("Dati aggiunti all'account."));
}
export async function removeAccount(pass: string): Promise<string> {
  try {
    // senza password è Google a confermare chi è: nessuno può eliminare l'account da un computer lasciato aperto
    let v: string | undefined;
    if (S.user!.pw) v = await old(pass);
    else if (Date.now() - sure > 240e3) { const e = await google("conferma"); if (e !== "confermato") return e === "annullato" ? tx("Conferma annullata.") : ESITI[e] || ""; }
    clearTimeout(tm); if (run) await run;
    await call("elimina", { v });
    cur = clean(); base = clean(); onUser(null);
    toast(tx("Account e dati eliminati.")); return "";
  } catch (e) { if (S.user) sync(true); return wrong(e); }
}
export function saveCopy() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([exportText()], { type: "application/json" })); a.download = "digital-gate-backup.json"; a.click();
}
// ciò che non è salvato online aspetta nella scheda mentre la pagina si ricarica (Google fatto qui, cambio di lingua)
const LANGF = "dg-lingua";
function ripresa() {
  try {
    const h = parse(sessionStorage.getItem(HOLD), null); sessionStorage.removeItem(HOLD); sessionStorage.removeItem(LANGF);
    if (h && h.cur) { KA.forEach((k) => (cur[k] = toDoc(kindOf(k), h.cur[k]))); loadPref(cur.pref.d); lost = h.uid || ""; if (lost) { base = clean(); guest = false; } put({ dirty: dirtyKeys().length > 0 }); loadStore(); }
  } catch {}
}
let started = false;
export function startCloud() {
  if (!CLOUD || started) return; started = true;
  // accesso fatto in un'altra scheda
  try { tabs = new BroadcastChannel("dg-accesso"); tabs.onmessage = (m) => {
    if (back) return back(m.data);
    if (m.data === "ok" || m.data === "collegato") S.user ? sync(true) : enter();
  }; } catch {}
  // ritorno da Google fatto in questa pagina
  const esito = new URLSearchParams(location.search).get("accesso") || "";
  if (esito) {
    ripresa();
    // l'indirizzo si pulisce dopo che il router ha finito di aprire la pagina, che altrimenti ce lo rimette
    const pulisci = (n: number) => setTimeout(() => { if (/[?&]accesso=/.test(location.search)) { history.replaceState(history.state, "", location.pathname); if (n) pulisci(n - 1); } }, 800);
    pulisci(3);
    if (esito === "confermato") { sure = Date.now(); toast(tx("Identità confermata. Premi di nuovo Elimina account."), undefined, 6000); }
    else if (esito === "collegato") toast(tx("Account Google collegato.")); else if (ESITI[esito]) toast(ESITI[esito], undefined, 5000);
  }
  else { let l = ""; try { l = sessionStorage.getItem(LANGF) || ""; } catch {} if (l) ripresa(); }
  beforeReload(async () => {
    if (S.user) await sync();
    if (S.dirty) { sessionStorage.setItem(HOLD, JSON.stringify({ uid: S.user ? S.user.uid : lost, cur })); sessionStorage.setItem(LANGF, "1"); }
    leaving = true;
  });
  let on = esito === "ok" || !!APP; try { on = on || !!localStorage.getItem(FLAG); } catch {}
  if (on) { put({ ph: "load" }); enter(); }
  addEventListener("online", () => { if (S.user) sync(S.ph !== "on"); else if (S.ph === "load") enter(); });
  document.addEventListener("visibilitychange", () => {
    if (!S.user) return;
    if (document.visibilityState === "hidden") { if (S.dirty) sync(); } else if (Date.now() - seen > 60e3) sync(true);
  });
  // finestra chiusa senza che sia arrivato l'avviso: si guarda se l'accesso c'è stato
  addEventListener("focus", () => { if (back) setTimeout(async () => {
    const f = back; if (!f || !win || !win.closed) return;
    if (S.user) return f("annullato");
    try { await call("dati"); f("ok"); } catch { f("annullato"); }
  }, 1200); });
  addEventListener("beforeunload", (e) => { if (S.dirty && !leaving) { if (S.user) sync(); e.preventDefault(); e.returnValue = ""; } });
}
