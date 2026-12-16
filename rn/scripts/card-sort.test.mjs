import { test } from "node:test";
import assert from "node:assert/strict";
import { sortCards, cmpCode } from "../src/cardSort.ts";

const C = (code, set, suf) => ({ code, set, suf, k: set + "|" + code + (suf ? "~" + suf : "") });
const L = [C("BT2-010", "bt2"), C("BT10-003", "bt10"), C("BT2-002", "bt2"), C("ST1-01", "st1"), C("BT2-002", "bt2", "_P1")];
const dates = { bt2: "2021-03-01", bt10: "2022-09-01", st1: "2021-01-01" };
const d = (id) => dates[id];

test("numero: prefisso, numero del set, numero della carta, alternative dopo", () => {
  const r = sortCards(L, { k: "num", d: 1 }, d, () => 0).map((c) => c.k);
  assert.deepEqual(r, ["bt2|BT2-002", "bt2|BT2-002~_P1", "bt2|BT2-010", "bt10|BT10-003", "st1|ST1-01"]);
  assert.equal(sortCards(L, { k: "num", d: -1 }, d, () => 0)[0].code, "ST1-01");
  assert.ok(cmpCode(C("P-035", "p"), C("P-100", "p")) < 0);
});

test("più recenti: data del prodotto, a parità l'ordine di partenza", () => {
  const r = sortCards(L, { k: "recent", d: 1 }, d, () => 0).map((c) => c.code);
  assert.deepEqual(r, ["BT10-003", "BT2-010", "BT2-002", "BT2-002", "ST1-01"]);
  assert.equal(sortCards(L, { k: "recent", d: -1 }, d, () => 0)[0].code, "ST1-01");
});

test("possedute prima / mancanti prima, poi per numero", () => {
  const q = (k) => (k === "st1|ST1-01" || k === "bt2|BT2-010" ? 1 : 0);
  assert.deepEqual(sortCards(L, { k: "own", d: 1 }, d, q).slice(0, 2).map((c) => c.code), ["BT2-010", "ST1-01"]);
  assert.deepEqual(sortCards(L, { k: "miss", d: 1 }, d, q).slice(-2).map((c) => c.code), ["BT2-010", "ST1-01"]);
  assert.equal(L[0].code, "BT2-010"); // l'elenco di partenza non cambia
});
