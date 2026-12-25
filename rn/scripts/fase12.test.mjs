// Prove della Fase 1.2 (13 dicembre 2026) senza grafica: misura delle copertine (homeLogic.ts), richiesta di mostrare "All'orizzonte" e vecchi collegamenti (horizon.ts).
// Uso (dalla cartella rn): node --experimental-strip-types --test scripts/fase12.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { coverSize } from "../src/homeLogic.ts";
import { hzOpen, hzRedirect, hzReq } from "../src/horizon.ts";

test("copertine: misura di Usciti di recente anche in Prodotti", () => {
  // finestra di 412 dp: larghezza utile della Home 412 − 28 = 384 → 177 × 248
  assert.deepEqual(coverSize(412 - 28), { w: 177, h: 248 });
  // 360 dp: (332 − 12) / 2,1 = 152,38 → 152; 152 × 91 / 65 = 212,8 → 213
  assert.deepEqual(coverSize(360 - 28), { w: 152, h: 213 });
  for (let W = 300; W <= 900; W++) {
    const { w, h } = coverSize(W - 28);
    assert.equal(w, Math.floor((W - 28 - 12) / 2.1));
    assert.equal(h, Math.round((w * 91) / 65));
  }
});

test("All'orizzonte: richiesta di mostrare la sezione", () => {
  const r0 = hzReq();
  hzOpen();
  hzOpen();
  assert.equal(hzReq(), r0 + 2);
});

test("vecchi collegamenti alle uscite: pagina Prodotti (dal 14 dicembre 2026 con la sezione In arrivo)", () => {
  const soon = (id) => (id === "ex14" ? "EX14" : null);
  assert.equal(hzRedirect("digitalgate://prodotti?seg=soon", soon), "/prodotti");
  assert.equal(hzRedirect("/prodotti?seg=soon", soon), "/prodotti");
  // le pagine dei prodotti in arrivo si aprono anche da Prodotti: i collegamenti restano com'erano
  assert.equal(hzRedirect("digitalgatetest://prodotto/up-PB25", soon), null);
  assert.equal(hzRedirect("digitalgate://prodotto/ex14", soon), null);
  assert.equal(hzRedirect("digitalgate://prodotto/bt27", soon), null);
  assert.equal(hzRedirect("digitalgate://prodotti?tipo=AL", soon), null);
  assert.equal(hzRedirect("digitalgate://prodotti?seg=sets", soon), null);
  assert.equal(hzRedirect("digitalgate://carta/ex6%7CEX6-013", soon), null);
});
