// node --experimental-strip-types --test sito/prove/card-size.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CARD_GAP, colsOf, colsRange, fitW, pileRange, widthFor } from "../src/desk/cardSize.ts";

test("ogni scatto dà proprio quel numero di colonne e carte mai sgranate", () => {
  for (const dpr of [1, 1.25, 1.5, 2, 3]) for (let g = 600; g <= 1700; g += 7) {
    const [lo, hi] = colsRange(g, dpr);
    assert.ok(g < 640 || dpr > 2 ? lo <= hi : lo < hi, g + "@" + dpr);
    for (let n = lo; n <= hi; n++) {
      assert.equal(colsOf(g, widthFor(g, n)), n);
      assert.ok(((g + CARD_GAP) / n - CARD_GAP) * dpr <= Math.max(528, 240 * dpr) + 0.01);
    }
  }
});
test("la misura più grande scelta in una pagina larga non sgrana in una più stretta", () => {
  for (const dpr of [1, 1.5, 2]) for (let g = 600; g <= 1700; g += 7) assert.ok(colsOf(g, fitW(480, g, dpr)) >= colsRange(g, dpr)[0]);
});
test("pile dei mazzi: nitide e mai più larghe della pagina", () => {
  for (const dpr of [1, 1.5, 2, 3]) for (let g = 300; g <= 1700; g += 7) {
    const [lo, hi] = pileRange(g, dpr);
    assert.ok(lo <= 104 && hi >= 104 && (hi - lo) % 8 === 0);
    assert.ok(hi === 104 || (hi * dpr <= 528 && hi * (1 + 45 / 104) <= g));
  }
});
