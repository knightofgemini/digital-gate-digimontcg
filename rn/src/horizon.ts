// "All'orizzonte" della Home: l'unico posto dell'app con le prossime uscite (13 dicembre 2026, Fase 1.2 della rifinitura).
// Nessun calendario delle uscite (scelta dell'utente, 13 dicembre 2026): solo la fila della sezione e, sotto, le
// informazioni sull'uscita dei prodotti toccati (anche dal banner di un prodotto futuro o da un vecchio collegamento).
// Stato condiviso tra Home (che scorre fino alla sezione), la sezione stessa e nav.ts (openHorizon).
// Nessun import da React Native: si prova con node (scripts/fase12.test.mjs).
export type HzState = {
  sel: string[]; // codici dei prodotti con le informazioni aperte (un gruppo dello stesso giorno = più codici)
  req: number; // cresce a ogni richiesta di mostrare la sezione: la Home ci scorre
};
let st: HzState = { sel: [], req: 0 };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const hzState = () => st;
export function hzSubscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
// apre le informazioni dei prodotti indicati (nessuno = solo la sezione) e chiede alla Home di mostrarla
export function hzOpen(codes?: string[]) {
  st = { sel: codes && codes.length ? codes.slice() : [], req: st.req + 1 };
  emit();
}
// richiude le informazioni (tasto indietro, "Chiudi", nuovo tocco sulla stessa scheda): la Home resta sulla sezione
export function hzClose() {
  if (!st.sel.length) return;
  st = { sel: [], req: st.req };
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
