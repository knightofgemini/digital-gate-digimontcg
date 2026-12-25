// Prove delle righe del testo delle carte (25 dicembre 2026, richLogic.ts): interlinea unica, spazio fra capsule attaccate,
// zone fra graffe, capsule troppo larghe per una riga.
// Uso (dalla cartella rn): node --experimental-strip-types --test scripts/rich-lines.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isWide, richLH, spaced, textLines, zones } from "../src/richLogic.ts";

const DATA = JSON.parse(readFileSync(new URL("../../src/data.json", import.meta.url), "utf8"));
const byCode = Object.fromEntries(DATA.cards.map((c) => [c[0], c]));
const c = (node) => ({ chip: true, node });
const w = (node) => ({ chip: false, node });

test("una sola interlinea, uguale per ogni riga", () => {
  assert.equal(richLH(15), 24);
});

test("spazio fra due capsule attaccate, mai doppio", () => {
  assert.deepEqual(spaced([c("Your Turn"), c("Once Per Turn"), w(" When")]), ["Your Turn", " ", "Once Per Turn", " When"]);
  assert.deepEqual(spaced([c("On Play"), w(" "), c("Main"), w(" Delete")]), ["On Play", " ", "Main", " Delete"]);
  assert.deepEqual(spaced([c("ME"), w("/"), c("VB"), w(" trait")]), ["ME", "/", "VB", " trait"]);
});

test("le righe di sole capsule hanno sempre del testo (altrimenti si abbassano)", () => {
  assert.deepEqual(spaced([c("Raid")]), ["Raid", " "]);
  assert.deepEqual(spaced([c("Use 5"), c("White")]), ["Use 5", " ", "White", " "]);
  assert.deepEqual(spaced([]), [" "]);
});

test("zone fra graffe come le altre", () => {
  assert.equal(zones("{Hand} [Main] If"), "[Hand] [Main] If");
  assert.equal(zones("{Security} [Opponent's Turn]"), "[Security] [Opponent's Turn]");
  assert.equal(zones("{altro}"), "{altro}");
});

test("righe senza spazi in testa", () => {
  assert.deepEqual(textLines("[On Play] ＜Draw 1＞\n If played"), ["[On Play] ＜Draw 1＞", "If played"]);
});

test("capsula troppo larga: in un blocco suo solo quando la larghezza si conosce", () => {
  assert.ok(isWide(29, 15, 356));
  assert.ok(!isWide(10, 15, 356));
  assert.ok(!isWide(29, 15, 0));
});

test("testi corretti nei dati", () => {
  assert.ok(byCode["BT26-025"][12].includes("[Once Per Turn] You may"));
  assert.ok(!byCode["EX12-014"][12].includes("}"));
  assert.ok(byCode["BT4-017"][11].includes("yellow\n[Main]"));
});
