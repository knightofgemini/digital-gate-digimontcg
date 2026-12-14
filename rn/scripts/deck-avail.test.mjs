// Prove della disponibilità del mazzo (src/deckAvail.ts, Fase 3 della rifinitura, 13 dicembre 2026).
// Uso (dalla cartella rn): node --experimental-strip-types --test scripts/deck-avail.test.mjs
// Le chiavi sono quelle vere del catalogo: stampa base "set|codice", alternative "set|codice~_Pn", doppioni "set|codice#2".
import { test } from "node:test";
import assert from "node:assert/strict";
import { buyExact, centsText, deckAvailability, euroCents, listText } from "../src/deckAvail.ts";

// catalogo di prova: Omnimon BT5-086 (base, RB1 = ~_P7, PB21 = ~_P9), Omnimon BT1-084 (stesso nome, altro numero),
// una Digi-Egg, un doppione "#2" e una stampa Pre-release (chiave del prodotto di provenienza)
const CAT = {
  "bt5|BT5-086": "BT5-086",
  "bt5|BT5-086~_P7": "BT5-086",
  "bt5|BT5-086~_P9": "BT5-086",
  "bt1|BT1-084": "BT1-084",
  "bt1|BT1-084~_P5": "BT1-084",
  "bt1|BT1-001": "BT1-001", // Digi-Egg
  "p|P-001": "P-001",
  "p|P-001#2": "P-001",
  "st24|ST24-01": "ST24-01",
  "st24|ST24-01~_P1": "ST24-01", // Pre-release
};
const BYCODE = {};
for (const k of Object.keys(CAT)) (BYCODE[CAT[k]] = BYCODE[CAT[k]] || []).push(k);
const codeOf = (k) => CAT[k];
const keysOf = (c) => BYCODE[c] || [];
const run = (deck, own) => deckAvailability(deck, codeOf, keysOf, (k) => own[k] || 0);

const RB1 = "bt5|BT5-086~_P7",
  PB21 = "bt5|BT5-086~_P9";

test("esempio del brief: due RB1 nel mazzo, una RB1 e una PB21 possedute → 2/2 per giocare, 1/2 versioni scelte", () => {
  const r = run({ [RB1]: 2 }, { [RB1]: 1, [PB21]: 1 });
  assert.equal(r.required, 2);
  assert.equal(r.playable, 2);
  assert.equal(r.exact, 1);
  assert.deepEqual(r.byCode, []);
  assert.deepEqual(r.byPrint, [{ k: RB1, code: "BT5-086", need: 2, have: 1 }]);
});

test("esempio del brief: una RB1 e una PB21 nel mazzo, una sola RB1 posseduta → 1/2 e 1/2", () => {
  const r = run({ [RB1]: 1, [PB21]: 1 }, { [RB1]: 1 });
  assert.equal(r.playable, 1);
  assert.equal(r.exact, 1);
  assert.deepEqual(r.byCode, [{ code: "BT5-086", need: 2, have: 1, missing: 1 }]);
});

test("un Omnimon BT1-084 non copre BT5-086 (stesso nome, numero diverso)", () => {
  const r = run({ [RB1]: 2 }, { "bt1|BT1-084": 4, "bt1|BT1-084~_P5": 1 });
  assert.equal(r.playable, 0);
  assert.equal(r.exact, 0);
});

test("Digi-Egg nel denominatore, doppione #2 e Pre-release contati come stampe dello stesso numero", () => {
  const r = run({ "bt1|BT1-001": 4, "p|P-001": 2, "st24|ST24-01": 1 }, { "bt1|BT1-001": 2, "p|P-001#2": 2, "st24|ST24-01~_P1": 1 });
  assert.equal(r.required, 7);
  assert.equal(r.playable, 2 + 2 + 1);
  assert.equal(r.exact, 2);
});

test("chiave sconosciuta: da verificare, nel denominatore, fuori dai conteggi e mai una conferma di completezza", () => {
  const r = run({ "zz|ZZ-001": 3, "bt5|BT5-086": 1 }, { "bt5|BT5-086": 1, "zz|ZZ-001": 3 });
  assert.equal(r.required, 4);
  assert.equal(r.unknown, 3);
  assert.deepEqual(r.unresolved, [{ k: "zz|ZZ-001", n: 3 }]);
  assert.equal(r.playable, 1);
  assert.equal(r.exact, 1);
  assert.ok(r.playable + r.unknown === r.required && r.unknown > 0); // la pagina non deve dire "hai tutto"
});

test("mazzo vuoto e quantità non valide ignorate", () => {
  assert.deepEqual(run({}, {}), { required: 0, playable: 0, exact: 0, unknown: 0, unresolved: [], byCode: [], byPrint: [] });
  const r = run({ [RB1]: 0, [PB21]: -2, "bt5|BT5-086": 1.5 }, { [RB1]: 9 });
  assert.equal(r.required, 0);
});

test("chiavi ripetute nel catalogo contate una volta sola; il risultato non cambia gli oggetti passati", () => {
  const deck = { [RB1]: 3 },
    own = { [RB1]: 1, [PB21]: 1 };
  const dup = (c) => [...(BYCODE[c] || []), ...(BYCODE[c] || [])];
  const r = deckAvailability(deck, codeOf, dup, (k) => own[k] || 0);
  assert.equal(r.playable, 2);
  assert.deepEqual(deck, { [RB1]: 3 });
  assert.deepEqual(own, { [RB1]: 1, [PB21]: 1 });
});

// ---- riferimento indipendente: la funzione `disponibilita` del prototipo HTML allegato al brief (stessa logica,
// scritta separatamente). I risultati devono coincidere su mazzi e collezioni casuali.
function disponibilita({ cards, deck, owned }) {
  const cat = new Map(),
    needCode = new Map(),
    haveCode = new Map();
  const unresolved = [];
  let required = 0,
    exact = 0,
    playable = 0;
  const qty = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
  for (const c of cards) cat.set(c.k, c.code);
  for (const [k, number] of Object.entries(owned)) {
    const code = cat.get(k);
    if (code) haveCode.set(code, (haveCode.get(code) || 0) + qty(number));
  }
  for (const [k, number] of Object.entries(deck)) {
    const n = qty(number);
    if (!n) continue;
    required += n;
    const code = cat.get(k);
    if (!code) {
      unresolved.push({ k, n });
      continue;
    }
    needCode.set(code, (needCode.get(code) || 0) + n);
    exact += Math.min(qty(owned[k]), n);
  }
  for (const [code, n] of needCode) playable += Math.min(haveCode.get(code) || 0, n);
  return { required, playable, exact, unknown: unresolved.reduce((s, x) => s + x.n, 0) };
}

test("uguale al riferimento del prototipo su 2000 casi casuali", () => {
  const keys = [...Object.keys(CAT), "zz|ZZ-001", "yy|YY-002~_P1"];
  let seed = 12345;
  const rnd = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  const cards = Object.keys(CAT).map((k) => ({ k, code: CAT[k] }));
  for (let i = 0; i < 2000; i++) {
    const deck = {},
      own = {};
    for (const k of keys) {
      if (rnd(3) === 0) deck[k] = rnd(5);
      if (rnd(2) === 0) own[k] = rnd(5);
    }
    const a = run(deck, own);
    const b = disponibilita({ cards, deck, owned: own });
    assert.deepEqual({ required: a.required, playable: a.playable, exact: a.exact, unknown: a.unknown }, b, JSON.stringify({ deck, own }));
  }
});

// ---- Fase 4: lista degli acquisti
test("stima: due copie da 1,15 € e una senza prezzo → subtotale 2,30 € e 1 copia senza quotazione", () => {
  const av = run({ [RB1]: 2, [PB21]: 1 }, {});
  const price = { [RB1]: euroCents(1.15), [PB21]: euroCents(null) };
  const e = buyExact(av, (k) => price[k] ?? null);
  assert.equal(e.cents, 230);
  assert.equal(centsText(e.cents), "2,30 €");
  assert.equal(e.unpriced, 1);
  assert.equal(e.priced, 2);
  assert.deepEqual(e.rows.map((r) => [r.k, r.missing, r.unit, r.total]), [[RB1, 2, 115, 230], [PB21, 1, null, null]]);
});
test("stima: nessun prezzo, zero esplicito, niente da comprare", () => {
  const av = run({ [RB1]: 2 }, {});
  const none = buyExact(av, () => null);
  assert.equal(none.priced, 0);
  assert.equal(none.unpriced, 2);
  assert.match(listText("M", "exact", [{ n: 2, code: "BT5-086", name: "Omnimon", total: null }], [], none), /Stima non disponibile/);
  const zero = buyExact(av, () => euroCents(0));
  assert.equal(zero.cents, 0);
  assert.equal(zero.priced, 2);
  const done = buyExact(run({ [RB1]: 1 }, { [RB1]: 3 }), () => 115);
  assert.deepEqual([done.missing, done.rows.length], [0, 0]);
});
test("centesimi calcolati una volta per copia (1,15 € × 3 = 3,45 €, non 3,449999)", () => {
  assert.equal(euroCents(1.15) * 3, 345);
  assert.equal(centsText(123456), "1.234,56 €");
  assert.equal(euroCents(-1), null);
  assert.equal(euroCents(NaN), null);
});
test("due stampe dello stesso numero: per giocare una riga sola, versioni scelte una riga per stampa", () => {
  const av = run({ [RB1]: 2, [PB21]: 2 }, { "bt5|BT5-086": 1 });
  assert.deepEqual(av.byCode, [{ code: "BT5-086", need: 4, have: 1, missing: 3 }]);
  assert.equal(buyExact(av, () => 100).rows.length, 2);
});
test("testo di Copia lista: mazzo, modalità, codici, quantità e carte da verificare", () => {
  const txt = listText("Draghi blu", "play", [{ n: 3, code: "BT5-086", name: "Omnimon" }], [{ k: "zz|ZZ-999", n: 2 }]);
  assert.equal(txt, "Digital Gate · Lista degli acquisti\nMazzo: Draghi blu\nModalità: Per giocare (va bene qualsiasi stampa dello stesso numero)\n3× BT5-086 Omnimon\nDa verificare: zz|ZZ-999 ×2");
  const av = run({ [RB1]: 2, [PB21]: 1 }, {});
  const e = buyExact(av, (k) => (k === RB1 ? 115 : null));
  assert.match(listText("D", "exact", [], [], e), /Stima: 2,30 € senza spedizioni \(1 copia senza quotazione\)/);
});
