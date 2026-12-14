// "All'orizzonte" della Home: l'unico punto di partenza per le prossime uscite (13 dicembre 2026, Fase 1.2 della
// rifinitura, scelte dell'utente). Nessun calendario né elenco delle uscite: ogni prodotto in arrivo ha la sua pagina, a
// cui si arriva solo toccando il prodotto in Home. Qui c'è solo la richiesta alla Home di scorrere fino alla sezione
// (vecchi collegamenti alle uscite, prodotti futuri aperti da altre pagine). Nessun import da React Native.
let req = 0;
const subs = new Set<() => void>();
export const hzReq = () => req;
export function hzSubscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
// chiede alla Home di mostrare la sezione All'orizzonte
export function hzOpen() {
  req += 1;
  subs.forEach((f) => f());
}

// collegamenti di sistema (digitalgate://…) alle vecchie pagine delle uscite → Home, sezione All'orizzonte (le pagine
// dei prodotti in arrivo si aprono solo dalla Home).
// soonCode: codice del prodotto se l'id è un prodotto ancora in arrivo (con le sole carte spoiler), altrimenti null.
// Restituisce il nuovo percorso, o null se il collegamento resta com'è.
export function hzRedirect(path: string, soonCode: (id: string) => string | null): string | null {
  const m = path.replace(/^[a-z][a-z0-9+.-]*:\/\/\/?/i, "/").replace(/^\/*/, "/");
  const [p, qs = ""] = m.split("?");
  const q = new URLSearchParamsLite(qs);
  // 14 dicembre 2026 (richiesta dell'utente): le prossime uscite sono di nuovo nella pagina Prodotti (sezione "In arrivo")
  // e le loro pagine si aprono anche da lì: la vecchia scheda porta a Prodotti, le pagine dei prodotti restano com'erano
  void soonCode;
  if (/^\/(\(tabs\)\/)?prodotti\/?$/.test(p) && q.get("seg") === "soon") return "/prodotti";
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
