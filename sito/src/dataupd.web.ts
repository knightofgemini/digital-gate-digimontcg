// Carte nuove sul sito (al posto di rn/src/dataupd.ts, da cui riusa il confronto diffData). Il sito si rifà a ogni
// pubblicazione dei dati, quindi aprendolo le carte sono già le ultime: per l'elenco "Carte nuove" si confrontano con
// quelle viste l'ultima volta in questo browser (copia in "sito-dati"). Con la pagina lasciata aperta si ricontrolla dopo
// 30 minuti, come nell'app, e i dati nuovi si mettono in uso senza ricaricare.
import bundledVer from "../data/ver.json";
// @ts-ignore (estensione scritta: senza, Metro sul web tornerebbe a questo stesso file)
import { diffData, NEWKEYS } from "./dataupd.ts";
export { diffData, NEWKEYS };
export type NewsCard = { k: string; code: string; name: string; u: string; mark: string; colors: string[]; kind: "n" | "c" | "i"; what?: string };
export type NewsGroup = { id: string; code: string; name: string; date: string; soon: boolean; n: number; c: number; i?: number; cards: NewsCard[] };
export type News = { h: string; at: number; n: number; c: number; i?: number; groups: NewsGroup[]; seen?: number };
type Ver = { h: string; t: number };

const SITE = "https://knightofgemini.github.io/digital-gate-digimontcg/dati/";
const LAST = SITE + "viste.json", KN = "dg-news";
export let CURVER: Ver = bundledVer as any;
let USED: any = null, USEDP: any = null;
let APPLY: ((raw: any, products: any) => void) | null = null;
export const setApply = (f: (raw: any, products: any) => void) => { APPLY = f; };
export function pickData<D, P>(raw: D, products: P): { raw: D; products: P } {
  USED = raw; USEDP = products;
  return { raw, products };
}
export const dataInUse = () => !!USED;
export async function bgCheck(): Promise<News | null | false> { return null; }
export function notified() { return true; }

const read = (): News | null => { try { const n = JSON.parse(localStorage.getItem(KN) || "null"); return n && n.h === CURVER.h && n.groups && n.groups.length ? n : null; } catch { return null; } };
const write = (n: News) => { try { localStorage.setItem(KN, JSON.stringify(n)); } catch {} };
const remember = (n: News | null) => n && n.groups.forEach((g) => g.cards.forEach((x) => x.kind === "n" && NEWKEYS.add(x.k)));
export const savedNews = () => read();
export function startupNews(): News | null { const n = read(); remember(n); return n && !n.seen ? n : null; }
export function newsSeen(n: News) { if (n.h !== "img") { n.seen = Date.now(); write(n); } }

const box = () => ((globalThis as any).caches ? caches.open("sito-dati") : null);
async function keep(d: any) { const c = await box(); if (c) await c.put(LAST, new Response(JSON.stringify({ v: CURVER, d }))); }
function tell(old: any, onNew: (n: News) => void) {
  const n: News = { h: CURVER.h, ...diffData(old, USED) };
  if (!n.groups.length) return;
  write(n); remember(n); onNew(n);
}
// dall'ultima visita
async function sinceLast(onNew: (n: News) => void) {
  const c = await box(), r = c && (await c.match(LAST));
  const o = r ? await r.json().catch(() => null) : null;
  if (o && o.v && o.v.h === CURVER.h) return;
  if (o && o.d && o.d.cards && !(o.v.t > CURVER.t)) tell(o.d, onNew);
  await keep(USED);
}
// pagina rimasta aperta: dati pubblicati nel frattempo
let busy = false;
async function check(onNew: (n: News) => void) {
  if (busy) return; busy = true;
  try {
    const get = (f: string) => fetch(SITE + f, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));
    const v: Ver = await get("ver.json");
    if (!v || !v.h || v.h === CURVER.h || !(v.t > CURVER.t) || !APPLY) return;
    const [d, p] = await Promise.all([get("data.json"), get("products.json")]);
    if (!d || !d.cards || !d.cards.length || !d.sets || !p) return;
    const old = USED;
    try { APPLY(d, p); } catch (e) { APPLY(USED, USEDP); return; }
    CURVER = v; USED = d; USEDP = p;
    tell(old, onNew);
    await keep(d);
  } catch (e) {} finally { busy = false; }
}
export function whenFirstCheck(f: () => void) { f(); }
let started = false;
export function startDataUpdates(onNew: (n: News) => void) {
  if (started) return; started = true;
  setTimeout(() => sinceLast(onNew).catch(() => {}).then(() => check(onNew)), 600);
  let last = Date.now();
  const again = () => { if (document.visibilityState === "visible" && Date.now() - last > 30 * 60e3) { last = Date.now(); check(onNew); } };
  document.addEventListener("visibilitychange", again);
  setInterval(again, 5 * 60e3);
}
