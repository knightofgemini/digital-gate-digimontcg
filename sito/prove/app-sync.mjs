// La sincronizzazione dell'app (rn/src/sync.ts e store.ts veri) contro il server locale (avvia.sh), con più telefoni simulati.
// node sito/prove/app-sync.mjs CARTELLA_CON_WRANGLER [INDIRIZZO]   (esbuild è fra i pacchetti di wrangler)
import { createRequire } from "node:module"; import { createHash, randomBytes } from "node:crypto"; import path from "node:path"; import assert from "node:assert/strict";
const W = path.resolve(process.argv[2] || "/tmp/wr"), U = process.argv[3] || "http://localhost:8788", R = path.resolve(import.meta.dirname, "../../rn/src");
const esbuild = createRequire(W + "/package.json")("esbuild");
const MOCK = {
  "react-native": "export const AppState={addEventListener:(_,f)=>{D.app=f}};", "expo-constants": "export default {expoConfig:{extra:{sito:D.sito}}};",
  "expo-crypto": "export const getRandomBytes=(n)=>D.rnd(n);export const digestStringAsync=async(_,v)=>D.sha(v);export const CryptoDigestAlgorithm={SHA256:1},CryptoEncoding={BASE64:1};",
  "expo-file-system": "export const Paths={document:''};export class File{constructor(a,b){this.n=b}get exists(){return this.n in D.files}textSync(){return D.files[this.n]}write(t){D.files[this.n]=t}};",
  "expo-linking": "export const openURL=async()=>{};", "expo-network": "export const addNetworkStateListener=(f)=>{D.net=f};", "expo-web-browser": "export const openBrowserAsync=async(u)=>{D.url=u};",
  "expo-secure-store": "export const getItemAsync=async(k)=>D.sec[k]??null;export const setItemAsync=async(k,v)=>{D.sec[k]=v};export const deleteItemAsync=async(k)=>{delete D.sec[k]};",
  "@react-native-async-storage/async-storage": "export default {multiGet:async(ks)=>{if(D.rotto)throw 1;return ks.map(k=>[k,D.mem[k]??null])},setItem:async(k,v)=>{D.mem[k]=v}};",
  react: "export const useEffect=()=>{},useState=(x)=>[x,()=>{}],useSyncExternalStore=(s,g)=>g();", "./data": "export const BYKEY={},SETS=[],cardsOfSet=()=>[],onData=()=>{};", "./toast": "export const toast=(m)=>{D.toast.push(m)};",
};
const out = await esbuild.build({ stdin: { contents: 'export * from "./sync"; export * as store from "./store";', resolveDir: R, loader: "ts" }, bundle: true, write: false, format: "iife", globalName: "X", footer: { js: "return X;" }, plugins: [{ name: "finti", setup(b) { b.onResolve({ filter: /.*/ }, (a) => (a.path in MOCK && a.importer ? { path: a.path, namespace: "m" } : undefined)); b.onLoad({ filter: /.*/, namespace: "m" }, (a) => ({ contents: MOCK[a.path] })); } }] });
const code = out.outputFiles[0].text, pausa = (ms) => new Promise((r) => setTimeout(r, ms));
// un telefono: memoria, orologio (ore = di quanto è sbagliato) e rete propri; riavvia = app chiusa e riaperta
function tel(o = {}) {
  const D = { sito: U, files: {}, mem: {}, sec: {}, toast: [], rete: true, ore: o.ore || 0, rnd: (n) => new Uint8Array(randomBytes(n)), sha: (v) => createHash("sha256").update(v).digest("base64"), ...o };
  class Ora extends Date { constructor(...a) { a.length ? super(...a) : super(Ora.now()); } static now() { return Date.now() + D.ore * 3600e3; } }
  const f = (u, x) => (D.rete ? fetch(u, x) : Promise.reject(new Error("senza rete")));
  D.avvia = async () => { D.X = new Function("D", "Date", "fetch", "setTimeout", code)(D, Ora, f, (g, ms) => { const t = setTimeout(g, ms); t.unref(); return t; }); await D.X.store.loadStore(); await D.X.startSync(); };
  D.set = (k, n) => D.X.store.setQty({ k }, n); D.qty = () => D.X.store.S.qty; D.st = () => D.X.useSync();
  D.fermo = async () => { for (let i = 0; i < 100; i++) { await pausa(60); const s = D.st(); if (!s.busy && !s.dirty) { await pausa(320); if (!D.st().busy && !D.st().dirty) return; } } throw new Error("non finisce: " + JSON.stringify(D.st())); };
  D.apri = async () => { await D.X.sync(true); await D.fermo(); };
  return D;
}
let ip = 0; const giro = Date.now().toString(36), K = (x) => createHash("sha256").update(x).digest("base64url");
const web = async (p, body, ck = "") => { const r = await fetch(U + "/api/" + p, { method: "POST", headers: { "Content-Type": "application/json", Origin: U, Cookie: ck, "CF-Connecting-IP": "10.1.0." + ++ip }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json(), ck: (r.headers.get("set-cookie") || "").split(";")[0] }; };
const nuovo = async (n) => (await web("registra", { n: n + giro, p: K("x") })).ck;
// il giro vero: l'app apre il sito, la pagina consegna il codice, si torna nell'app
const entra = async (t, ck) => { await t.X.startLogin(false); const q = new URL(t.url).searchParams, c = (await web("consegna", { s: q.get("app") }, ck)).j.c; await t.X.finishLogin("codice=" + c + "&stato=" + q.get("stato")); };
let n = 0; const prova = async (t, f) => { try { await f(); console.log("OK  ", t); } catch (e) { n++; console.log("NO  ", t, "\n", e); } };
const eq = assert.deepEqual;

await prova("due telefoni: dati in comune, vince la modifica più recente, eliminazioni comprese", async () => {
  const ck = await nuovo("sia"), a = tel(), b = tel(); await a.avvia(); await b.avvia(); a.set("x", 2); a.set("y", 1); await pausa(300);
  await entra(a, ck); eq(a.st().ph, "on"); await a.fermo(); await entra(b, ck); await b.fermo(); eq(b.qty(), { x: 2, y: 1 });
  a.rete = b.rete = false; a.set("x", 5); a.set("z", 1); await pausa(400); b.set("x", 3); b.set("y", 0); await pausa(1900); eq(a.st().err, "net"); eq(b.st().dirty, true); eq(b.qty(), { x: 3 }, "senza rete l'app va avanti");
  b.rete = true; await b.apri(); a.rete = true; await a.apri(); await b.apri(); eq(a.qty(), { x: 3, z: 1 }); eq(b.qty(), { x: 3, z: 1 });
});
await prova("app chiusa a metà: niente perso, niente ritorna", async () => {
  const ck = await nuovo("tea"), a = tel(); await a.avvia(); a.set("x", 2); await entra(a, ck); await a.fermo();
  a.rete = false; a.set("x", 7); a.mem["dgm-qty"] = JSON.stringify(a.qty()); const c = tel({ files: { ...a.files }, mem: { ...a.mem }, sec: { ...a.sec } }); await c.avvia(); await c.fermo(); eq(c.qty(), { x: 7 }); eq(c.st().user.name, "tea" + giro);
  const b = tel(); await b.avvia(); await entra(b, ck); await b.fermo(); eq(b.qty(), { x: 7 });
});
await prova("memoria del telefono illeggibile o svuotata: l'account non si cancella", async () => {
  const ck = await nuovo("ugo"), a = tel(); await a.avvia(); a.set("x", 2); await entra(a, ck); await a.fermo();
  const b = tel({ files: { ...a.files }, sec: { ...a.sec }, mem: {} }); await b.avvia(); await b.fermo(); eq(b.qty(), { x: 2 }, "svuotata");
  const c = tel({ files: { ...a.files }, sec: { ...a.sec }, mem: { ...a.mem }, rotto: true }); await c.avvia(); await pausa(600); await a.apri(); eq(a.qty(), { x: 2 }, "illeggibile");
});
await prova("orologio avanti di 5 ore", async () => {
  const ck = await nuovo("ivo"), a = tel(), b = tel({ ore: 5 }); await a.avvia(); await b.avvia(); await entra(a, ck); await entra(b, ck); a.set("x", 1); await a.fermo(); await b.apri();
  a.rete = b.rete = false; b.set("x", 9); await pausa(400); a.set("x", 4); await pausa(400); a.rete = b.rete = true; await b.apri(); await a.apri(); await b.apri(); eq(a.qty(), { x: 4 }); eq(b.qty(), { x: 4 });
});
await prova("mazzi e liste: stesso oggetto mentre la pagina è aperta", async () => {
  const ck = await nuovo("lea"), a = tel(), b = tel(); await a.avvia(); await b.avvia(); await entra(a, ck); await entra(b, ck); const S = a.X.store.S, d = { id: "d1", name: "Uno", cards: { q: 1 }, upd: 1 }; S.decks.unshift(d); a.X.store.saveDecks(); const L = a.X.store.listNew("Cerco", { k: "x" }); await a.fermo();
  await b.apri(); const D2 = b.X.store.S.decks[0]; D2.cards.q = 3; D2.nota = 1; b.X.store.saveDecks(); b.X.store.listToggle(b.X.store.S.fav.l[0], { k: "y" }, true); await b.fermo(); await a.apri(); assert.equal(a.X.store.S.decks[0], d); eq(d.cards, { q: 3 }); assert.equal(a.X.store.S.fav.l[0], L); eq(Object.keys(L.k).sort(), ["x", "y"]);
  d.cards.q = 4; a.X.store.saveDecks(); await a.fermo(); await b.apri(); eq(b.X.store.S.decks[0].cards.q, 4); b.X.store.S.decks = []; b.X.store.saveDecks(); await b.fermo(); await a.apri(); eq(a.X.store.S.decks, []);
});
await prova("uscita: i dati restano; poi un altro account chiede cosa fare", async () => {
  const c1 = await nuovo("ada"), c2 = await nuovo("bob"), a = tel(); await a.avvia(); a.set("x", 2); await entra(a, c1); await a.fermo(); const s = a.sec["dg-sessione"]; await a.X.logout(); await pausa(300); eq(a.qty(), { x: 2 }); eq(a.sec, {}); eq((await fetch(U + "/api/dati", { headers: { Authorization: "Bearer " + s } })).status, 401);
  await entra(a, c2); eq(a.st().ph, "out"); eq(a.st().ask.got.u.name, "bob" + giro); await a.X.answer("no"); eq(a.st().ask, null); eq(a.sec, {});
  await entra(a, c2); await a.X.answer("swap"); await a.fermo(); eq(a.qty(), {}); a.set("k", 1); await a.fermo(); await a.X.logout(); await entra(a, c1); await a.X.answer("add"); await a.fermo(); eq(a.qty(), { x: 2, k: 1 });
  const b = tel(); await b.avvia(); await entra(b, c2); await b.fermo(); eq(b.qty(), { k: 1 }, "i dati di Ada non sono finiti da Bob");
});
await prova("account eliminato dal sito: l'app esce e tiene i dati", async () => { const ck = await nuovo("eva"), a = tel(); await a.avvia(); a.set("x", 2); await entra(a, ck); await a.fermo(); await web("elimina", { v: K("x") }, ck); await a.X.sync(true); eq(a.st().ph, "out"); eq(a.qty(), { x: 2 }); assert.match(a.toast.at(-1), /Accesso scaduto/); });
await prova("ritorni falsi, vecchi o annullati", async () => {
  const ck = await nuovo("zoe"), a = tel(); await a.avvia(); await a.X.finishLogin("codice=" + "a".repeat(43) + "&stato=" + "b".repeat(43)); eq(a.st().ph, "out"); eq(a.st().msg, "");
  await a.X.startLogin(true); assert.match(a.url, /\/api\/entra\?scopo=app&s=[\w-]{43}&stato=[\w-]{43}$/); const st = new URL(a.url).searchParams.get("stato"); await a.X.finishLogin("esito=annullato&stato=" + st); eq(a.st().msg, ""); await a.X.finishLogin("codice=" + "a".repeat(43) + "&stato=" + st); eq(a.st().ph, "out", "vale una volta");
  await a.X.startLogin(false); const q = new URL(a.url).searchParams; await a.X.finishLogin("codice=" + "a".repeat(43) + "&stato=" + q.get("stato")); assert.match(a.st().msg, /non riuscito/); await entra(a, ck); eq(a.st().ph, "on");
});
await prova("collezione intera (6.900 versioni)", async () => { const ck = await nuovo("max"), a = tel(), b = tel(); await a.avvia(); await b.avvia(); for (let i = 0; i < 6900; i++) a.X.store.S.qty["bt" + (i % 30) + "|BT" + (i % 30) + "-" + i + "_P1"] = 1 + (i % 4); a.set("x", 1); await pausa(400); await entra(a, ck); await a.fermo(); await entra(b, ck); await b.fermo(); eq(b.qty(), a.qty()); const t = performance.now(); a.set("x", 2); const ms = performance.now() - t; await a.fermo(); await b.apri(); eq(b.qty().x, 2); console.log("     tocco:", ms.toFixed(1), "ms"); });
console.log("ESITO", n); process.exit(n ? 1 : 0);
