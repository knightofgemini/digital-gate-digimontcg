// node --experimental-strip-types --test sito/prove/cloud-merge.test.mjs
import test from "node:test"; import assert from "node:assert/strict";
import { addGuest, edit, join, none, pack, same, shift, toDoc, unpack } from "../../rn/src/cloudMerge.ts";
const eq = assert.deepEqual, both = (a, b) => { const x = join(a, b); assert(same(x, join(b, a)), "stesso risultato da tutte e due le parti"); return x; };
const Q = (o, d, t) => edit("qty", o, d, t), D = (o, l, t) => edit("decks", o, pack("decks", l), t), F = (o, v, t) => edit("fav", o, pack("fav", v), t), m = (id, n) => ({ id, name: n, cards: {}, upd: 1 });
test("copie: vince la modifica più recente, voce per voce", () => {
  const s = Q(none(), { a: 2, b: 1 }, 10);
  eq(both(Q(s, { a: 3, b: 1 }, 20), Q(s, { a: 3, b: 1 }, 30)).d, { a: 3, b: 1 }); eq(both(Q(s, { a: 5, b: 1 }, 20), Q(s, { a: 1, b: 1 }, 30)).d.a, 1);
  eq(both(Q(s, { a: 5, b: 1 }, 20), Q(s, { a: 2, b: 4 }, 30)).d, { a: 5, b: 4 }, "carte diverse: restano entrambe");
});
test("eliminare vale come ogni altra modifica", () => { const s = Q(none(), { a: 2 }, 10); eq(both(Q(s, {}, 30), Q(s, { a: 3 }, 20)).d, {}); eq(both(Q(s, {}, 20), Q(s, { a: 3 }, 30)).d, { a: 3 }); eq(both(Q(s, {}, 20), s).d, {}, "non ritorna da un dispositivo rimasto indietro"); });
test("conta quando si modifica, non quando si invia", () => { const s = Q(none(), { a: 1 }, 10), senzaRete = Q(s, { a: 9 }, 20); let server = join(s, Q(s, { a: 2 }, 30)); server = join(server, senzaRete); eq(server.d.a, 2); });
test("una sola data per voce, anche dopo mille modifiche", () => { let s = none(); for (let i = 1; i <= 1000; i++) s = Q(s, { a: i }, i); eq(s, { d: { a: 1000 }, t: { a: 1000 } }); assert.equal(Q(s, { a: 1000 }, 2000), s, "stesso valore: nessuna modifica"); });
test("orologio sbagliato", () => {
  const s = Q(none(), { a: 1 }, 1000); eq(join(s, Q(s, { a: 7 }, 5)).d.a, 7, "indietro: la modifica di ciò che si vede vince comunque");
  const avanti = Q(s, { a: 7 }, 99999), giusto = shift(avanti, s, -98799); eq(giusto.t.a, 1200); eq(join(giusto, Q(s, { a: 3 }, 1500)).d.a, 3); eq(shift(s, s, 500), s, "le date già salvate non si toccano");
});
test("mazzi", () => { const s = D(none(), [m("x", "A")], 10); eq(both(D(s, [m("x", "B")], 20), D(s, [m("x", "C"), m("y", "D")], 30)).d, { x: m("x", "C"), y: m("y", "D") }); eq(unpack("decks", both(D(s, [], 40), D(s, [m("x", "C")], 30)).d), []); });
test("preferite, liste e soglie", () => {
  const v = { f: { a: 1 }, l: [{ id: "l1", n: "Lista", k: { a: 1 } }], a: { a: 2 } }, s = F(none(), v, 10); eq(unpack("fav", s.d), v);
  const x = both(F(s, { f: { a: 1, b: 2 }, l: [{ id: "l1", n: "Nuovo nome", k: { a: 1, b: 2 } }], a: {} }, 20), F(s, { f: { a: 1, c: 3 }, l: [{ id: "l1", n: "Lista", k: { a: 1, c: 3 } }], a: { a: 2, c: 5 } }, 30));
  eq(unpack("fav", x.d), { f: { a: 1, b: 2, c: 3 }, l: [{ id: "l1", n: "Nuovo nome", k: { a: 1, b: 2, c: 3 } }], a: { c: 5 } });
  const via = { ...v, l: [] }, tocca = { ...v, l: [{ id: "l1", n: "Lista", k: { a: 1, z: 9 } }] };
  eq(unpack("fav", both(F(s, via, 30), F(s, tocca, 20)).d).l, [], "tolta dopo: resta tolta"); eq(unpack("fav", both(F(s, via, 20), F(s, tocca, 30)).d).l, [{ id: "l1", n: "Lista", k: { z: 9 } }], "toccata dopo: ritorna");
});
test("dati di prima delle date", () => { eq(toDoc("qty", { a: 2 }), { d: { a: 2 }, t: {} }); eq(join(toDoc("qty", { a: 5 }), Q(none(), { a: 1 }, 10)).d.a, 1); eq(both(toDoc("qty", { a: 5 }), toDoc("qty", { a: 1 })).d.a, 5); eq(toDoc("decks", [m("x", "A")]).t, { x: 1 }); eq(toDoc("fav", null), none()); eq(toDoc("decks", null), none()); eq(toDoc("qty", { d: { a: 1 }, t: { a: 3 } }).t.a, 3); });
test("copie segnate prima di accedere: si aggiungono", () => { const x = addGuest(Q(none(), { a: 1, b: 2 }, 5), Q(none(), { a: 3 }, 100), 50); eq(x.d, { a: 4, b: 2 }); eq(join(x, Q(none(), { a: 3 }, 100)).d, { a: 4, b: 2 }); });
test("in qualunque ordine si sincronizzi, tutti arrivano allo stesso risultato", () => {
  const R = (n) => Math.floor(Math.random() * n), P = "abcd".split("");
  for (let g = 0; g < 1500; g++) {
    let srv = none(), T = 0; const dev = [none(), none(), none()], vero = {};
    for (let i = 0; i < 25; i++) { const j = R(3); T++; if (R(3)) { const k = P[R(4)], n = R(4), d = { ...dev[j].d }; if (d[k] === (n || undefined)) continue; n ? (d[k] = n) : delete d[k]; dev[j] = Q(dev[j], d, T); vero[k] = [T, n]; } else srv = dev[j] = join(dev[j], srv); }
    for (let r = 0; r < 2; r++) for (let j = 0; j < 3; j++) srv = dev[j] = join(dev[j], srv);
    dev.forEach((x) => assert(same(x, srv))); eq(srv.d, Object.fromEntries(Object.keys(vero).sort().filter((k) => vero[k][1]).map((k) => [k, vero[k][1]]).concat([])), "vale l'ultima modifica di ognuna");
  }
});
