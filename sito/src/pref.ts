// Preferenze di aspetto del sito (2 gennaio 2027, scelta dell'utente: nell'account, non nel browser). Per ora le dimensioni delle carte:
// "carte" = elenchi, "mazzi" = pile dei mazzi (pixel). Le salva cloud.ts nella riga "pref" dell'account; senza accesso valgono finché la pagina è
// aperta. Solo dove gli account non ci sono (GitHub Pages) stanno nel browser.
import { useSyncExternalStore } from "react";
import CFG from "./account.json";

type Pref = Record<string, number>;
let P: Pref = {};
const subs = new Set<() => void>(), LOCAL = !(CFG as any).attivo, KEY = "dg-pref";
export const PREF = { save: (_: Pref) => {} }; // cloud.ts
const clean = (o: any): Pref => { const r: Pref = {}; Object.keys(o || {}).forEach((k) => { const v = o[k]; if (typeof v === "number" && v >= 60 && v <= 600) r[k] = v; }); return r; };
if (LOCAL && typeof localStorage !== "undefined") try { P = clean(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
export const getPref = (k: string, d: number) => P[k] || d;
export const onPref = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const usePref = (k: string, d: number) => useSyncExternalStore(onPref, () => getPref(k, d), () => d);
// dall'account
export function loadPref(o: any) {
  const n = clean(o);
  if (JSON.stringify(n) === JSON.stringify(P)) return;
  P = n; subs.forEach((f) => f());
}
export function setPref(k: string, v: number) {
  if (P[k] === v) return;
  P = { ...P, [k]: v }; subs.forEach((f) => f());
  if (LOCAL) { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} } else PREF.save(P);
}
