import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_DWELL, HERO_TRANSITION, canAuto, heroVisible, nearSlides, remaining, rubber, segState, segments, settleTarget, wrap } from "../src/heroPagerLogic.ts";

test("carosello: 7 s di permanenza e circa 600 ms di passaggio", () => {
  assert.equal(HERO_DWELL, 7000);
  assert.equal(HERO_TRANSITION, 600);
});

test("carosello: dopo il dito si resta sulla scheda più vicina, un colpo veloce cambia scheda", () => {
  assert.equal(settleTarget(1.2, 0, 5, 1), 1);
  assert.equal(settleTarget(1.6, 0, 5, 1), 2);
  assert.equal(settleTarget(1.1, -0.8, 5, 1), 2); // colpo verso sinistra = scheda dopo
  assert.equal(settleTarget(1.9, 0.8, 5, 1), 1); // colpo verso destra = scheda prima
  // mai più di una scheda per gesto
  assert.equal(settleTarget(3.4, -2, 5, 1), 2);
});

test("carosello: ultima → prima passa dalla copia in fondo (n) e non riavvolge", () => {
  assert.equal(settleTarget(4.6, -0.5, 5, 4), 5);
  assert.equal(wrap(5, 5), 0);
  // dalla prima verso destra si parte dalla copia: si arriva all'ultima
  assert.equal(settleTarget(4.7, 0.5, 5, 5), 4);
  assert.equal(settleTarget(-0.4, 0, 5, 0), 0);
});

test("carosello: una sola scheda o valori non validi restano sulla prima", () => {
  assert.equal(settleTarget(0.4, -3, 1, 0), 0);
  assert.equal(settleTarget(NaN, 0, 4, 2), 0);
});

test("carosello: immagini della scheda in vista e delle due vicine, le altre restano caricate", () => {
  assert.deepEqual(nearSlides([], 0, 5), [0, 1, 4]);
  assert.deepEqual(nearSlides([0, 1, 4], 1, 5), [0, 1, 2, 4]);
  assert.deepEqual(nearSlides([], 0, 1), [0]);
});

test("carosello: la permanenza riprende da dove era", () => {
  assert.equal(remaining(0), 7000);
  assert.equal(remaining(0.5), 3500);
  assert.equal(remaining(1.2), 0);
  assert.equal(remaining(-1), 7000);
});

test("carosello: elastico oltre i bordi", () => {
  assert.equal(rubber(-100, -400, 0), -100);
  assert.equal(rubber(100, -400, 0), 35);
  assert.equal(rubber(-500, -400, 0), -435);
});

test("carosello: gira da solo solo se tutto lo permette", () => {
  const ok = { n: 5, reduce: false, focused: true, foreground: true, visible: true, touching: false, ready: true };
  assert.equal(canAuto(ok), true);
  for (const k of ["focused", "foreground", "visible", "ready"]) assert.equal(canAuto({ ...ok, [k]: false }), false, k);
  assert.equal(canAuto({ ...ok, reduce: true }), false);
  assert.equal(canAuto({ ...ok, touching: true }), false);
  assert.equal(canAuto({ ...ok, n: 1 }), false);
});

test("carosello: indicatori segmentati", () => {
  assert.equal(segments(100, 5, 5), 16);
  assert.equal(segments(100, 0, 5), 0);
  assert.deepEqual([0, 1, 2].map((k) => segState(k, 1)), ["full", "run", "empty"]);
});

test("carosello: visibilità ricavata dall'altezza del banner", () => {
  assert.equal(heroVisible(310, 420), true);
  assert.equal(heroVisible(330, 420), false);
  assert.equal(heroVisible(500, 640), true);
  assert.equal(heroVisible(100, 150), true);
  assert.equal(heroVisible(130, 150), false);
});
