// Unione dei dati dell'account quando sono cambiati sia qui sia su un altro dispositivo: si confrontano entrambi con l'ultima
// versione salvata insieme (base). Senza import: prove in sito/prove/cloud-merge.test.mjs.
export type Num = Record<string, number>;
const keys = (...o: any[]) => [...new Set(o.flatMap((x) => Object.keys(x || {})))];
const canon = (v: any): any => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
export const same = (a: any, b: any) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

// copie: se una versione è cambiata da tutte e due le parti contano le aggiunte (+1 qui e +1 là = +2)
export function mergeQty(b: Num, l: Num, r: Num): Num {
  const o: Num = {};
  keys(r, l).forEach((k) => {
    const B = b[k] || 0, L = l[k] || 0, R = r[k] || 0;
    const v = L === B ? R : R === B ? L : Math.max(0, Math.min(999, R + L - B));
    if (v > 0) o[k] = v;
  });
  return o;
}
// altri valori: vince chi ha cambiato; se hanno cambiato tutti e due vince questo dispositivo
export function mergeMap(b: Num, l: Num, r: Num): Num {
  const o: Num = {};
  keys(r, l).forEach((k) => { const v = l[k] === b[k] ? r[k] : l[k]; if (v !== undefined) o[k] = v; });
  return o;
}
// elenchi con id (mazzi, liste): uno tolto resta tolto, a meno che nel frattempo dall'altra parte sia stato modificato
function mergeById(b: any[], l: any[], r: any[], both: (b: any, l: any, r: any) => any): any[] {
  const m = (x: any[]) => new Map(x.map((d) => [d.id, d])), B = m(b), R = m(r), L = m(l), out: any[] = [];
  l.forEach((d) => {
    const x = R.get(d.id), y = B.get(d.id);
    if (x) out.push(same(d, y) ? x : same(x, y) ? d : both(y, d, x));
    else if (!y || !same(d, y)) out.push(d);
  });
  r.forEach((d) => { if (!L.has(d.id) && !(B.has(d.id) && same(d, B.get(d.id)))) out.push(d); });
  return out;
}
export const mergeDecks = (b: any[], l: any[], r: any[]) => mergeById(b, l, r, (_, x, y) => ((y.upd || 0) > (x.upd || 0) ? y : x));
export function mergeFav(b: any, l: any, r: any) {
  return { f: mergeMap(b.f, l.f, r.f), l: mergeById(b.l, l.l, r.l, (x, y, z) => ({ ...z, ...y, n: x && y.n === x.n ? z.n : y.n, k: mergeMap((x && x.k) || {}, y.k, z.k) })), a: mergeMap(b.a, l.a, r.a) };
}
