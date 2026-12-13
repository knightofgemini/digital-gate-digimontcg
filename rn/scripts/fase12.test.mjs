// Prove della Fase 1.2 (13 dicembre 2026) senza grafica: misura delle copertine (homeLogic.ts), spazio fra una riga di
// capsule e la frase sotto (richLogic.ts), stato di "All'orizzonte" e vecchi collegamenti alle uscite (horizon.ts).
// Uso (dalla cartella rn): node --experimental-strip-types --test scripts/fase12.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coverSize } from "../src/homeLogic.ts";
import { CAPS_GAP, capsGap, capsOnly, startsWithText } from "../src/richLogic.ts";
import { hzClose, hzOpen, hzRedirect, hzState, hzToggle } from "../src/horizon.ts";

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

// testi veri delle carte di prova (src/data.json), già passati da kwJoin come nella scheda
const DATA = JSON.parse(readFileSync(new URL("../../src/data.json", import.meta.url), "utf8"));
const byCode = Object.fromEntries(DATA.cards.map((c) => [c[0], c]));
function kwJoin(text) {
  const out = [];
  let run = [];
  String(text)
    .split("\n")
    .forEach((l) => {
      if (/^\s*(＜[^＞]+＞\s*)+$/.test(l)) return void run.push(l.trim());
      if (run.length) out.push(run.join(" ")), (run = []);
      out.push(l);
    });
  if (run.length) out.push(run.join(" "));
  return out.join("\n");
}
const gaps = (code, i) => {
  const lines = kwJoin(byCode[code][i]).split("\n");
  return lines.map((l, j) => (j ? capsGap(lines[j - 1], l) : 0));
};

test("effetti: 4 dp tra una riga di sole capsule e la frase sotto", () => {
  assert.equal(CAPS_GAP, 4);
  assert.deepEqual(gaps("EX6-013", 11), [0, 4]); // [On Play] ＜Draw 1＞ / If played…
  assert.deepEqual(gaps("EX6-067", 13), [0, 4]); // sicurezza: ＜Recovery +1 (Deck)＞ / Then…
  assert.deepEqual(gaps("BT2-076", 12), [0, 4]); // ereditato: ＜Draw 2＞ / Then trash…
  const lm = gaps("LM-063", 11); // [Main] ＜Delay＞ / ・1 of your Digimon…
  assert.equal(lm[lm.length - 1], 4);
  assert.equal(lm.filter(Boolean).length, 1);
});

test("effetti: controprove senza spazio in più", () => {
  // EX14-012: le keyword unite su una riga, poi una riga che comincia con un'altra capsula
  assert.ok(gaps("EX14-012", 11).every((g) => g === 0));
  // BT4-026: dopo il punto elenco un'altra capsula
  assert.ok(gaps("BT4-026", 11).every((g) => g === 0));
  // BT13-078: una riga sola che va a capo da sé (nessuno spazio dentro la frase)
  assert.deepEqual(gaps("BT13-078", 12), [0]);
  assert.equal(capsGap("If played from digivolution cards.", "Then trash 1 card."), 0); // fra frasi
  assert.equal(capsGap("[On Play] [Once Per Turn]", "Gain 1 memory."), 0); // senza keyword
  assert.equal(capsGap("＜Draw 1＞", ""), 0); // in fondo / riga vuota
  assert.equal(capsGap("＜Draw 1＞", " ・＜Blocker＞"), 0);
});

test("effetti: righe di sole capsule e inizio con una frase", () => {
  assert.ok(capsOnly("[On Play] ＜Draw 1＞"));
  assert.ok(capsOnly("[Security] ＜Recovery +1 (Deck)＞ "));
  assert.ok(!capsOnly("[On Play] ＜Draw 1＞ Then trash 1 card."));
  assert.ok(!capsOnly("[On Play]"));
  assert.ok(startsWithText(" If played"));
  assert.ok(startsWithText("・1 of your Digimon"));
  assert.ok(!startsWithText("・＜Draw 1＞"));
  assert.ok(!startsWithText("[Main] Reveal"));
});

test("All'orizzonte: apri, scegli, richiudi", () => {
  const r0 = hzState().req;
  hzOpen(["EX14"]);
  assert.deepEqual(hzState(), { open: true, sel: ["EX14"], req: r0 + 1 });
  hzToggle("PB25");
  assert.deepEqual(hzState().sel, ["EX14", "PB25"]);
  hzToggle("EX14");
  assert.deepEqual(hzState().sel, ["PB25"]);
  assert.equal(hzState().req, r0 + 1); // un tocco nel calendario non fa scorrere la Home
  hzOpen([], false);
  assert.equal(hzState().req, r0 + 1);
  hzClose();
  assert.deepEqual(hzState(), { open: false, sel: [], req: r0 + 1 });
});

test("vecchi collegamenti alle uscite: Home con il calendario", () => {
  const soon = (id) => (id === "ex14" ? "EX14" : null);
  assert.equal(hzRedirect("digitalgate://prodotti?seg=soon", soon), "/?hz=1");
  assert.equal(hzRedirect("/prodotti?seg=soon", soon), "/?hz=1");
  assert.equal(hzRedirect("digitalgatetest://prodotto/up-PB25", soon), "/?hz=PB25");
  assert.equal(hzRedirect("digitalgate://prodotto/ex14", soon), "/?hz=EX14");
  assert.equal(hzRedirect("digitalgate://prodotto/ex14?q=ex14", soon), "/?hz=EX14");
  // gli altri restano com'erano
  assert.equal(hzRedirect("digitalgate://prodotto/bt27", soon), null);
  assert.equal(hzRedirect("digitalgate://prodotti?tipo=AL", soon), null);
  assert.equal(hzRedirect("digitalgate://prodotti?seg=sets", soon), null);
  assert.equal(hzRedirect("digitalgate://carta/ex6%7CEX6-013", soon), null);
});
