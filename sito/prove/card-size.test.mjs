// node --experimental-strip-types --test sito/prove/card-size.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BELOW, CARD_GAP, PILE_GAP, colsAt, colsRange, pileFor, pileRange, widthFor } from "../src/desk/cardSize.ts";

const DPR = [1, 1.25, 1.5, 2, 3];
test("elenchi: ogni tacca dà proprio quel numero di colonne e carte mai sgranate", () => {
  for (const d of DPR) for (let g = 300; g <= 1700; g++) {
    const [lo, hi] = colsRange(g, d);
    assert.ok(g < 640 || d > 2 ? lo <= hi : lo < hi, g + "@" + d);
    for (let n = lo; n <= hi; n++) {
      assert.equal(Math.floor((g + CARD_GAP) / (widthFor(g, n) + CARD_GAP)), n);
      assert.ok(((g + CARD_GAP) / n - CARD_GAP) * d <= Math.max(528, 240 * d) + 0.01);
    }
  }
});
test("pile: n pile da 4 stanno in una riga, nitide", () => {
  for (const d of DPR) for (let g = 300; g <= 2800; g++) {
    const [lo, hi] = pileRange(g, d);
    for (let n = lo; n <= hi; n++) {
      const w = pileFor(g, n);
      assert.ok(n * w * 1.433 + (n - 1) * PILE_GAP <= g + 0.01 && w * d <= Math.max(528, 240 * d) && (w >= 88 || n === 1), [g, d, n, w].join());
    }
  }
});
test("di partenza una tacca sotto il massimo; oltre l'ultima si ferma alla più piccola", () => {
  assert.equal(BELOW, 1); assert.equal(colsAt([3, 8], BELOW), 4); assert.equal(colsAt([3, 8], 0), 3); assert.equal(colsAt([3, 5], 9), 5); assert.equal(colsAt([2, 2], 1), 2);
});
