// node --experimental-strip-types --test sito/prove/cloud-merge.test.mjs
import test from "node:test"; import assert from "node:assert/strict";
import { mergeDecks, mergeFav, mergeQty, same } from "../src/cloudMerge.ts";
const eq = assert.deepEqual, d = (id, upd, cards = {}) => ({ id, name: id, cards, upd });
test("copie: cambia una parte sola", () => { eq(mergeQty({ a: 1 }, { a: 2 }, { a: 1 }), { a: 2 }); eq(mergeQty({ a: 1 }, { a: 1 }, { a: 3 }), { a: 3 }); eq(mergeQty({ a: 1 }, {}, { a: 1 }), {}); eq(mergeQty({ a: 1 }, { a: 1 }, {}), {}); });
test("copie: cambiano tutte e due, contano le aggiunte", () => { eq(mergeQty({ a: 1 }, { a: 2 }, { a: 3 }), { a: 4 }); eq(mergeQty({ a: 2 }, { a: 0 }, { a: 1 }), {}); eq(mergeQty({}, { a: 900 }, { a: 900 }), { a: 999 }); });
test("copie: toccate prima di accedere, si sommano all'account", () => eq(mergeQty({}, { a: 1, b: 2 }, { a: 3 }), { a: 4, b: 2 }));
test("mazzi: nuovi da entrambe le parti", () => eq(mergeDecks([], [d("x", 1)], [d("y", 1)]).map((x) => x.id), ["x", "y"]));
test("mazzi: tolto resta tolto, se modificato altrove torna", () => { const x = d("x", 1); eq(mergeDecks([x], [], [x]), []); eq(mergeDecks([x], [x], []), []); eq(mergeDecks([x], [], [d("x", 2)]), [d("x", 2)]); eq(mergeDecks([x], [d("x", 3)], []), [d("x", 3)]); });
test("mazzi: modificato da entrambe, vale il più recente", () => { const x = d("x", 1); eq(mergeDecks([x], [d("x", 5)], [d("x", 3)]), [d("x", 5)]); eq(mergeDecks([x], [d("x", 2)], [d("x", 3)]), [d("x", 3)]); });
test("preferite, liste e soglie", () => {
  const b = { f: { a: 1 }, l: [{ id: "l", n: "Lista", k: { a: 1 } }], a: { a: 2 } };
  const l = { f: { a: 1, b: 2 }, l: [{ id: "l", n: "Nuovo nome", k: { a: 1, b: 2 } }], a: {} }, r = { f: { c: 3 }, l: [{ id: "l", n: "Lista", k: { a: 1, c: 3 } }], a: { a: 2, c: 5 } };
  eq(mergeFav(b, l, r), { f: { b: 2, c: 3 }, l: [{ id: "l", n: "Nuovo nome", k: { a: 1, b: 2, c: 3 } }], a: { c: 5 } });
});
test("unire due volte non cambia più niente", () => {
  const R = () => Math.floor(Math.random() * 4), q = () => Object.fromEntries("abcdef".split("").map((k) => [k, R()]).filter((x) => x[1]));
  for (let i = 0; i < 3000; i++) { const b = q(), l = q(), r = q(), m = mergeQty(b, l, r); eq(mergeQty(r, m, r), m); assert(same(mergeQty(m, m, m), m)); }
});
