import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BRAND, DARK_INK, contrast, inkOn, paletteOf, rgba, tintFromCards } from "../src/heroPaletteLogic.ts";

const PAL = JSON.parse(readFileSync(new URL("../src/heroPalette.json", import.meta.url)));

test("palette: viola per Time Stranger (BT24), ambra per Blast Ace (BT14)", () => {
  const v = PAL.BT24, a = PAL.BT14;
  assert.match(v, /^#[0-9a-f]{6}$/);
  const hue = (hex) => {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  assert.ok(hue(v) > 250 && hue(v) < 290, "viola " + hue(v));
  assert.ok(hue(a) > 30 && hue(a) < 50, "ambra " + hue(a));
});

test("palette: ogni colore precalcolato è valido e leggibile sul fondo scuro della Home", () => {
  for (const [k, v] of Object.entries(PAL)) {
    assert.match(v, /^#[0-9a-f]{6}$/, k);
    assert.ok(contrast(v, "#0b1120") >= 4.5, k + " " + v);
  }
});

test("palette: testo del pulsante leggibile (almeno 4,5:1)", () => {
  for (const c of [...Object.values(PAL), BRAND, "#5fb2ff", "#e8edf7"]) assert.ok(contrast(c, inkOn(c)) >= 4.5, c);
  assert.equal(inkOn("#ffb547"), DARK_INK);
});

test("palette: ripiego dal colore più frequente delle carte, poi l'arancione", () => {
  assert.equal(tintFromCards([["Purple"], ["Purple"], ["Purple", "Red"], ["Red"]]), "#b48cff");
  assert.equal(tintFromCards([]), null);
  assert.equal(paletteOf(null).accent, BRAND);
  assert.equal(paletteOf("rosso").accent, BRAND);
  assert.equal(paletteOf("#ffb547").glow, rgba("#ffb547", 0.26));
});
