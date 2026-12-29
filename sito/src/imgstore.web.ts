// Immagini offline sul sito (al posto di rn/src/imgstore.ts, da cui riusa indirizzi, versioni e conteggi): i file stanno
// nella memoria "sito-img" del browser, da cui li prende il service worker (sito/sw.js), quindi si vedono senza internet.
// @ts-ignore (estensione scritta: senza, Metro sul web tornerebbe a questo stesso file)
import { tx } from "./i18n";
import * as B from "./imgstore.ts";
export const HAVE: Set<string> = B.HAVE;
export const vurl: (u: string) => string = B.vurl;
export const fileOf: (u: string) => string = B.fileOf;
export const shown: (u: string) => string = B.shown;
export const haveStats = B.haveStats;
const box = () => ((globalThis as any).caches ? caches.open("sito-img") : Promise.reject(new Error(tx("memoria non disponibile"))));

let ready: Promise<void> | null = null;
export function loadImages(): Promise<void> {
  return (ready = ready || (async () => {
    try { localStorage.removeItem("dg-img-web"); } catch {}
    await B.loadImages();
    try { (await (await box()).keys()).forEach((r) => HAVE.add(fileOf(r.url))); } catch (e) {}
  })());
}
let asked = false, full = false;
export async function saveImg(u: string): Promise<"ok" | "miss" | "net"> {
  const f = fileOf(u);
  if (HAVE.has(f)) return "ok";
  if (!asked) { asked = true; try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {} }
  try {
    const r = await fetch(u, { cache: "force-cache" });
    if (!r.ok) return r.status >= 400 && r.status < 500 ? "miss" : "net";
    await (await box()).put(u, r);
    HAVE.add(f);
    return "ok";
  } catch (e: any) {
    if (e && e.name === "QuotaExceededError" && !full) { full = true; import("./offline").then((o) => o.pause()); import("./toast").then((t) => t.toast(tx("Scaricamento interrotto: spazio del browser esaurito."))); }
    return "net";
  }
}
// tiene nella memoria solo i file ancora in elenco
async function sweep() { try { const c = await box(); for (const r of await c.keys()) if (!HAVE.has(fileOf(r.url))) await c.delete(r); } catch (e) {} }
export async function dropImgs(urls: string[]) { full = false; urls.forEach((u) => HAVE.delete(fileOf(u))); await sweep(); }
export async function dropKind(sub: "t" | "o") { full = false; [...HAVE].forEach((f) => f.indexOf(sub + "/") === 0 && HAVE.delete(f)); await sweep(); }
export async function dropAll() { full = false; HAVE.clear(); try { await caches.delete("sito-img"); } catch {} }
export async function loadVersions(): Promise<boolean> { await loadImages(); const ch = await B.loadVersions(); if (ch) await sweep(); return ch; }
export const expire = (_ms?: number) => {}; // solo nell'app: nel browser le richieste rispondono sempre
