// costi di Alysion: prove sui mazzi pronti, con i totali pubblicati da altre fonti (Game8 e digimon-alysion.dev)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { costOf, sumCost } from "../src/alyCostLogic.ts";
const J = (p) => JSON.parse(readFileSync(new URL("../../" + p, import.meta.url), "utf8"));
const A = J("src/alysion.json"), R = {};
[J("src/data.json"), A].forEach((d) => d.cards.forEach((c) => (R[c[0]] ??= c[15])));
const tot = (code) => sumCost(A.decks.find((d) => d[0] === code)[4].map((x) => { const [c, n] = x.split("x"); return { code: c, rar: R[c], n: +n }; }), A.restricted);
test("totali dei mazzi pronti", () => {
  assert.deepEqual(tot("ST-07"), { cp: 7600, coins: 0 });
  assert.deepEqual(tot("ST-08"), { cp: 7440, coins: 0 });
  assert.deepEqual(tot("SD-01"), { cp: 9600, coins: 0 });
  assert.deepEqual(tot("SD-02"), { cp: 9600, coins: 0 });
  const E = { "EN-01": [7040, 0], "EN-02": [6680, 2000], "EN-03": [7440, 4000], "EN-04": [7280, 0], "EN-05": [5600, 2000], "EN-06": [7040, 4000], "EN-07": [7200, 1000], "EN-08": [5400, 6500], "EN-09": [6440, 5000] };
  for (const k in E) assert.deepEqual(tot(k), { cp: E[k][0], coins: E[k][1] }, k);
});
test("ogni carta ammessa ha un costo; promo e limitate solo nel negozio", () => {
  A.pool.forEach((c) => assert.ok(costOf(c, R[c], A.restricted), c));
  assert.equal(costOf("P-035", "SR", A.restricted).coins, 500);
  assert.equal(costOf("BT3-103", R["BT3-103"], A.restricted).cp, 0);
  assert.deepEqual(costOf("BT5-111", "SEC", A.restricted), { cp: 2400, back: 600, coins: 0 });
});
