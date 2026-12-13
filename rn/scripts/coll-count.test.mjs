// Prove dei conteggi globali della collezione (src/collCount.ts), anche sul catalogo vero dell'APK (data/data.json).
// node --experimental-strip-types --test scripts/coll-count.test.mjs   (dalla cartella rn)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectionCounts } from "../src/collCount.ts";

// chiavi del catalogo costruite come build()/cardsOfSet() di data.ts: base "set|codice" (o "#n" per i doppi nello
// stesso set), versioni "chiave base~suffisso"; la stessa chiave in più prodotti è una voce sola
const raw = JSON.parse(readFileSync(new URL("../data/data.json", import.meta.url), "utf8"));
const BYKEY = {};
const baseKeys = [];
const seen = {};
raw.cards.forEach((a, i) => {
  const b = a[16] + "|" + a[0];
  seen[b] = (seen[b] || 0) + 1;
  const k = seen[b] > 1 ? b + "#" + seen[b] : b;
  baseKeys[i] = k;
  BYKEY[k] = { code: a[0] };
});
raw.sets.forEach((s) =>
  (s.v || []).forEach((x) => {
    if (typeof x === "number") return;
    BYKEY[baseKeys[x[0]] + "~" + x[1]] = { code: raw.cards[x[0]][0] };
  })
);

test("PB14: solo le due Alternative Art = 2 carte possedute, 2 versioni diverse, 2 codici", () => {
  const pb14 = raw.sets.find((s) => s.code === "PB14");
  const keys = pb14.v.map((x) => baseKeys[x[0]] + "~" + x[1]);
  assert.deepEqual(keys, ["st10|ST10-05~_P1", "st10|ST10-12~_P1"]);
  const qty = { [keys[0]]: 1, [keys[1]]: 1 };
  const c = collectionCounts(qty, BYKEY);
  assert.equal(c.copies, 2);
  assert.equal(c.versions, 2);
  assert.equal(c.codes, 2);
  assert.equal(c.dup, 0);
  // il vecchio conteggio (solo le carte Regular, CARDS) dava 0
  assert.equal(raw.cards.filter((a, i) => qty[baseKeys[i]]).length, 0);
});

test("totali del catalogo: tutte le versioni e tutti i codici", () => {
  const c = collectionCounts({}, BYKEY);
  assert.equal(c.versionsTotal, Object.keys(BYKEY).length);
  assert.ok(c.versionsTotal > raw.cards.length, "le versioni sono più delle sole carte Regular");
  assert.equal(c.codesTotal, new Set(raw.cards.map((a) => a[0])).size);
  assert.deepEqual([c.copies, c.versions, c.codes, c.dup], [0, 0, 0, 0]);
});

test("stessa stampa in più prodotti: una versione sola nel totale", () => {
  // una ristampa con arte nuova elencata in due prodotti ha la stessa chiave
  const by = {};
  const add = (k, code) => (by[k] = { code });
  add("bt5|BT5-086", "BT5-086");
  add("bt5|BT5-086~_P7", "BT5-086"); // in RB1
  add("bt5|BT5-086~_P7", "BT5-086"); // di nuovo in un altro prodotto
  add("bt5|BT5-086~_P9", "BT5-086");
  const c = collectionCounts({ "bt5|BT5-086~_P7": 3, "bt5|BT5-086~_P9": 1 }, by);
  assert.equal(c.versionsTotal, 3);
  assert.equal(c.versions, 2);
  assert.equal(c.codes, 1);
  assert.equal(c.codesTotal, 1);
  assert.equal(c.copies, 4);
  assert.equal(c.dup, 1);
});

test("doppioni, quantità zero e chiavi sconosciute", () => {
  const by = { "a|X-1": { code: "X-1" }, "a|X-1~_P1": { code: "X-1" }, "a|X-2": { code: "X-2" } };
  const c = collectionCounts({ "a|X-1": 2, "a|X-1~_P1": 0, "a|X-2": 1, "vecchio|Z-9": 4 }, by);
  assert.equal(c.copies, 7, "le copie salvate contano tutte, anche con chiave non più nel catalogo");
  assert.equal(c.versions, 2);
  assert.equal(c.codes, 2);
  assert.equal(c.dup, 2);
});

test("Pre-release e doppi nello stesso set (#2) contano come versioni distinte", () => {
  const by = { "st24|ST24-01": { code: "ST24-01" }, "st24|ST24-01~_P1": { code: "ST24-01" }, "p|P-001": { code: "P-001" }, "p|P-001#2": { code: "P-001" } };
  const c = collectionCounts({ "st24|ST24-01~_P1": 1, "p|P-001": 1, "p|P-001#2": 1 }, by);
  assert.equal(c.versions, 3);
  assert.equal(c.codes, 2);
});

test("i conteggi non modificano le quantità salvate", () => {
  const qty = { "st10|ST10-05~_P1": 1, "st10|ST10-12~_P1": 2 };
  const prima = JSON.stringify(qty);
  collectionCounts(qty, BYKEY);
  assert.equal(JSON.stringify(qty), prima);
});
