// "All'orizzonte" della Home: l'unico posto dell'app con le prossime uscite (13 dicembre 2026, Fase 1.2 della rifinitura).
// Stato della sezione condiviso tra Home (che scorre fino alla sezione), la sezione stessa (calendario espanso e prodotti
// scelti) e nav.ts (openHorizon: banner di un prodotto futuro, vecchi collegamenti /prodotti?seg=soon e /prodotto/up-…).
// Nessun import da React Native: si prova con node (scripts/horizon.test.mjs).
export type HzState = {
  open: boolean; // calendario completo aperto dentro la sezione
  sel: string[]; // codici dei prodotti scelti (un gruppo dello stesso giorno = più codici), con i dettagli aperti
  req: number; // cresce a ogni richiesta di mostrare la sezione: la Home ci scorre
};
let st: HzState = { open: false, sel: [], req: 0 };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const hzState = () => st;
export function hzSubscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
// apre il calendario con i prodotti indicati (nessuno = solo il calendario) e chiede alla Home di mostrarlo
// (scroll false: aperto dal collegamento della sezione stessa, che è già in vista)
export function hzOpen(codes?: string[], scroll = true) {
  st = { open: true, sel: codes && codes.length ? codes.slice() : [], req: st.req + (scroll ? 1 : 0) };
  emit();
}
// richiude il calendario (tasto indietro, "Chiudi calendario"): la Home resta sulla sezione
export function hzClose() {
  if (!st.open && !st.sel.length) return;
  st = { open: false, sel: [], req: st.req };
  emit();
}
// tocco su una voce del calendario: dettagli aperti o chiusi sul posto, senza scorrere
export function hzToggle(code: string) {
  const on = st.sel.indexOf(code) >= 0;
  st = { ...st, open: true, sel: on ? st.sel.filter((c) => c !== code) : st.sel.concat(code) };
  emit();
}

// collegamenti di sistema (digitalgate://…) delle vecchie pagine delle uscite → Home con la sezione aperta.
// soonCode: codice del prodotto se l'id è un prodotto ancora in arrivo (con le sole carte spoiler), altrimenti null.
// Restituisce il nuovo percorso, o null se il collegamento resta com'è.
export function hzRedirect(path: string, soonCode: (id: string) => string | null): string | null {
  const m = path.replace(/^[a-z][a-z0-9+.-]*:\/\/\/?/i, "/").replace(/^\/*/, "/");
  const [p, qs = ""] = m.split("?");
  const q = new URLSearchParamsLite(qs);
  if (/^\/(\(tabs\)\/)?prodotti\/?$/.test(p) && q.get("seg") === "soon") return "/?hz=1";
  const pm = p.match(/^\/prodotto\/([^/]+)\/?$/);
  if (pm) {
    const id = decodeURIComponent(pm[1]);
    if (/^up-/.test(id)) return "/?hz=" + encodeURIComponent(id.slice(3));
    const c = soonCode(id);
    if (c) return "/?hz=" + encodeURIComponent(c);
  }
  return null;
}
// lettura minima dei parametri (URLSearchParams non c'è in tutte le versioni di Hermes)
class URLSearchParamsLite {
  m: Record<string, string> = {};
  constructor(s: string) {
    s.split("&").forEach((kv) => {
      if (!kv) return;
      const i = kv.indexOf("=");
      const k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
      this.m[k] = i < 0 ? "" : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " "));
    });
  }
  get(k: string) {
    return k in this.m ? this.m[k] : null;
  }
}
