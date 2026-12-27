// Unione dei dati dell'account fra più dispositivi: ogni voce ha la data dell'ultima modifica e vince la più recente (scelta
// dell'utente, 27 dicembre 2026), eliminazioni comprese. Si tiene UNA data per voce, sostituita a ogni modifica: niente cronologia,
// quindi lo spazio dipende da quante voci diverse si sono toccate e non da quante volte. Senza import: prove in sito/prove/cloud-merge.test.mjs.
// Doc = {d: {voce: valore}, t: {voce: quando}}; una voce tolta manca in d e resta in t. Voci:
//   copie     "bt27|BT27-001" → numero            mazzi "id" → tutto il mazzo
//   preferite "f|carta" → quando, "a|carta" → soglia, "e|lista" → 1 (c'è), "n|lista" → nome, "k|lista|carta" → quando
export type K = "qty" | "fav" | "decks";
export type Doc = { d: Record<string, any>; t: Record<string, number> };
export const none = (): Doc => ({ d: {}, t: {} });
const obj = (v: any) => !!v && typeof v === "object" && !Array.isArray(v);
const canon = (v: any): any => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const str = (v: any) => JSON.stringify(canon(v)) || "";
export const same = (a: any, b: any) => a === b || str(a) === str(b);
const keys = (a: any, b: any) => new Set([...Object.keys(a), ...Object.keys(b)]);

// dal formato dell'app alle voci e ritorno
export function pack(k: K, v: any): Record<string, any> {
  if (k === "qty") return { ...v };
  const o: Record<string, any> = {};
  if (k === "decks") { (v as any[]).forEach((d) => (o[d.id] = d)); return o; }
  Object.keys(v.f).forEach((c) => (o["f|" + c] = v.f[c]));
  Object.keys(v.a).forEach((c) => (o["a|" + c] = v.a[c]));
  v.l.forEach((L: any) => { o["e|" + L.id] = 1; o["n|" + L.id] = L.n; Object.keys(L.k || {}).forEach((c) => (o["k|" + L.id + "|" + c] = L.k[c])); });
  return o;
}
export function unpack(k: K, d: Record<string, any>): any {
  if (k === "qty") return { ...d };
  // ordine uguale su tutti i dispositivi: gli id di liste e mazzi cominciano con il momento della creazione
  if (k === "decks") return Object.keys(d).sort().map((x) => d[x]);
  const o: any = { f: {}, l: [], a: {} }, L: Record<string, any> = {};
  Object.keys(d).filter((x) => x.startsWith("e|")).sort().forEach((x) => { const id = x.slice(2); o.l.push((L[id] = { id, n: d["n|" + id] || "Lista", k: {} })); });
  Object.keys(d).forEach((x) => {
    const c = x.slice(2), i = c.indexOf("|");
    if (x.startsWith("f|")) o.f[c] = d[x]; else if (x.startsWith("a|")) o.a[c] = d[x];
    else if (x.startsWith("k|") && L[c.slice(0, i)]) L[c.slice(0, i)].k[c.slice(i + 1)] = d[x];
  });
  return o;
}
// dati letti dal server; quelli di prima delle date valgono come molto vecchi (mazzi e preferite hanno già la loro)
export function toDoc(k: K, v: any): Doc {
  if (obj(v) && obj(v.d) && obj(v.t)) return { d: v.d, t: v.t };
  const p = k === "decks" ? (Array.isArray(v) ? v.filter((d) => d && d.id && d.cards) : []) : !obj(v) ? null : k === "fav" ? { f: v.f || {}, l: Array.isArray(v.l) ? v.l : [], a: v.a || {} } : v;
  const o: Doc = { d: p ? pack(k, p) : {}, t: {} };
  Object.keys(o.d).forEach((x) => { const y = k === "decks" ? o.d[x].upd : /^[fk]\|/.test(x) ? o.d[x] : 0; if (y > 0) o.t[x] = y; });
  return o;
}
// una modifica fatta qui: data nuova solo alle voci cambiate, e sempre dopo quella che si vedeva (anche con l'orologio indietro).
// Toccare una lista la tiene in vita: se altrove era stata tolta prima, ritorna
export function edit(k: K, old: Doc, d: Record<string, any>, now: number): Doc {
  const t = { ...old.t }, ch: string[] = [];
  keys(old.d, d).forEach((x) => { if (!same(old.d[x], d[x])) ch.push(x); });
  if (k === "fav") ch.slice().forEach((x) => { const m = /^[nk]\|([^|]+)/.exec(x); if (m && d["e|" + m[1]]) ch.push("e|" + m[1]); });
  ch.forEach((x) => (t[x] = Math.max(now, (old.t[x] || 0) + 1)));
  return ch.length ? { d, t } : old;
}
// vince la data più recente; a parità, lo stesso valore su tutti i dispositivi (il numero più alto, o quello che c'è)
const top = (a: any, b: any) => (a === undefined ? b : b === undefined ? a : typeof a === "number" && typeof b === "number" ? Math.max(a, b) : str(a) >= str(b) ? a : b);
export function join(a: Doc, b: Doc): Doc {
  const o = none(), put = (x: string) => {
    const A = a.t[x] || 0, B = b.t[x] || 0, v = A > B ? a.d[x] : B > A ? b.d[x] : top(a.d[x], b.d[x]);
    if (v !== undefined) o.d[x] = v;
    if (A || B) o.t[x] = Math.max(A, B);
  };
  keys(a.d, b.d).forEach(put); keys(a.t, b.t).forEach((x) => { if (!(x in o.t)) put(x); });
  return o;
}
// orologio del dispositivo sbagliato: quando si conosce l'ora del server si correggono le date non ancora salvate
export function shift(cur: Doc, base: Doc, ms: number): Doc {
  if (!ms) return cur;
  const t = { ...cur.t };
  Object.keys(t).forEach((x) => { if (t[x] !== base.t[x]) t[x] = Math.max(1, (base.t[x] || 0) + 1, t[x] + ms); });
  return { d: cur.d, t };
}
// copie segnate sul sito prima di accedere, senza vedere quelle dell'account: si aggiungono
export function addGuest(cur: Doc, acc: Doc, now: number): Doc {
  const o = { d: { ...cur.d }, t: { ...cur.t } };
  Object.keys(cur.d).forEach((x) => { if (acc.d[x]) { o.d[x] = Math.min(999, cur.d[x] + acc.d[x]); o.t[x] = Math.max(now, (acc.t[x] || 0) + 1); } });
  return o;
}
