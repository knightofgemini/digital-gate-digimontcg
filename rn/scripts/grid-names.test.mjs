import { test } from "node:test";
import assert from "node:assert/strict";
import { createNameMotion, nameCycle, readNameMode, shownNameMode, visibleKeys, productRowKey } from "../src/gridNameLogic.ts";

test("griglia: prima apertura, preferenze salvate e valore non valido", () => {
  for (const value of ["compact", "extended", "ellipsis"]) assert.equal(readNameMode(value), value);
  for (const value of [null, "", "grid", "other"]) assert.equal(readNameMode(value), "compact");
});

test("griglia: riduzione movimento e caratteri grandi mantengono leggibile il nome", () => {
  assert.equal(shownNameMode("compact", false, 1), "compact");
  assert.equal(shownNameMode("compact", true, 1), "extended");
  assert.equal(shownNameMode("compact", false, 1.3), "extended");
  assert.equal(shownNameMode("ellipsis", true, 1), "ellipsis");
  assert.equal(shownNameMode("extended", false, 1), "extended");
});

test("griglia: nomi corti, al limite esatto o ancora da misurare restano fermi", () => {
  for (const [w, box] of [[0, 0], [120, 0], [0, 175], [110, 175], [175, 175], [NaN, 130]])
    assert.equal(nameCycle(w, box), null);
  // mezzo dp in più è un arrotondamento della misura, non un nome lungo
  assert.equal(nameCycle(175.5, 175), null);
  assert.equal(nameCycle(176, 175).distance, 1);
});

test("griglia: partenza dopo 2 s, 24 dp/s, sosta finale di 1,5 s e ripresa in dissolvenza", () => {
  const c = nameCycle(236, 164);
  assert.equal(c.distance, 72);
  assert.equal(c.start, 2000);
  assert.equal(c.end - c.start, 3000);
  assert.equal(c.fade - c.end, 1500);
  assert.equal(c.duration - c.fade, 400);
});

test("griglia: un cambio di larghezza aggiorna la distanza o elimina lo scorrimento", () => {
  assert.equal(nameCycle(185, 138).distance, 47);
  assert.equal(nameCycle(185, 174).distance, 11);
  assert.equal(nameCycle(185, 193), null);
});

test("griglia: riconosce le due colonne e le sezioni, distinguendo anche le varianti", () => {
  const a = { k: "st10|ST10-05" }, b = { k: a.k + "~_P1" };
  assert.deepEqual([...visibleKeys([{ item: a }, { item: b }])], [a.k, b.k]);
  assert.deepEqual([...visibleKeys([{ item: { title: "Alternative Art" } }, { item: [a, b] },
    { item: null }, { item: { k: "other" }, isViewable: false }])], [a.k, b.k]);
});

function setup() {
  const m = createNameMotion();
  const events = [];
  const show = (...keys) => m.onViewableItemsChanged({ viewableItems: keys.map((k) => ({ item: { k } })) });
  const watch = (k) => m.watch(k, (v) => events.push(k + (v ? "+" : "-")));
  m.foreground(true);
  m.focus(true);
  return { m, show, watch, events };
}

test("griglia: nessun avvio fuori schermo, nessun riavvio a visibilità invariata", () => {
  const { show, watch, events } = setup();
  watch("a"); watch("b");
  assert.deepEqual(events, []);
  show("b"); show("b"); show("a", "b"); show("a"); show();
  assert.deepEqual(events, ["b+", "a+", "b-", "a-"]);
});

test("griglia: un gesto ferma i nomi e alla fine riparte solo la nuova carta visibile", () => {
  const { m, show, watch, events } = setup();
  show("a"); watch("a"); watch("b");
  m.scrolling(true); m.scrolling(true); show("b");
  assert.deepEqual(events, ["a+", "a-"]);
  m.scrolling(false); m.scrolling(false);
  assert.deepEqual(events, ["a+", "a-", "b+"]);
});

test("griglia: ritorno da una scheda e riapertura dell'app rispettano entrambi i vincoli", () => {
  const { m, show, watch, events } = setup();
  show("a"); watch("a");
  m.focus(false); m.foreground(false); m.focus(true);
  assert.deepEqual(events, ["a+", "a-"]);
  m.foreground(true); m.foreground(false); m.focus(false); m.foreground(true);
  assert.deepEqual(events, ["a+", "a-", "a+", "a-"]);
});

test("griglia: smontaggio e riuso della cella azzerano il movimento precedente", () => {
  const { show, watch, events } = setup();
  show("a"); const dispose = watch("a"); dispose(); watch("b");
  show("b"); show("a");
  assert.deepEqual(events, ["a+", "a-", "b+", "b-"]);
});

test("griglia prodotto: intestazioni e sezioni vuote non sono righe di carte", () => {
  assert.equal(productRowKey([{ k: "A" }, { k: "B" }], 0), "A");
  assert.equal(productRowKey({ title: "Alternative Art", data: [] }, 1), "section-1");
  assert.equal(productRowKey([], 2), "section-2");
  assert.equal(productRowKey(null, 3), "section-3");
});
