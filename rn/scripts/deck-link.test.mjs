// Lista compatta dei mazzi condivisi: andata e ritorno su tutto il catalogo, dati sbagliati, stesso formato del server
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { decodeList, encodeList } from "../src/deckLink.ts";

const R = path.join(import.meta.dirname, "../.."), D = JSON.parse(fs.readFileSync(R + "/src/data.json", "utf8")), K = {}, C = {};
const add = (code, img, k) => { if (!K[k]) { K[k] = img === code ? { code, k } : { code, img, k }; (C[code] = C[code] || []).push(K[k]); } };
D.cards.forEach((c) => add(c[0], c[0], "s|" + c[0]));
D.sets.forEach((s) => s.v.forEach((v) => { if (Array.isArray(v)) { const c = D.cards[v[0]][0]; add(c, c + v[1], "s|" + c + "~" + v[1]); } }));
const byK = (k) => K[k], byC = (c) => C[c], LISTA = eval(/const LISTA = (\/.*?\/), VERS/.exec(fs.readFileSync(R + "/sito/server/_worker.js", "utf8"))[1]);

test("tutte le versioni del catalogo, andata e ritorno", () => {
  const ks = Object.keys(K);
  for (let i = 0; i < ks.length; i += 20) {
    const m = Object.fromEntries(ks.slice(i, i + 20).map((k, j) => [k, (j % 4) + 1])), s = encodeList(m, byK);
    assert.match(s, LISTA);
    assert.equal(encodeURIComponent(s), s, "va in un indirizzo così com'è");
    assert.deepEqual(decodeList(s, byC), { cards: m, unknown: 0 });
  }
});
test("versioni e numeri sconosciuti, testo a caso", () => {
  assert.deepEqual(decodeList("BT1-010_P99x2.BT1-010x1.ZZ9-999x3", byC), { cards: { "s|BT1-010": 3 }, unknown: 3 });
  for (const x of ["", "<b>", "BT1-010", "BT1-010x0", "BT1-010x-4", null, undefined]) assert.deepEqual(decodeList(x, byC), { cards: {}, unknown: 0 });
  assert.equal(encodeList({ boh: 4, "s|BT1-010": 0 }, byK), "");
});
