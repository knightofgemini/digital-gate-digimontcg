// Lingua dell'app: ogni testo dentro tx("…") ha la sua traduzione in src/en.ts, con le stesse parti che cambiano
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { EN } from "../src/en.ts";
import { tx, dec, noteL, setLang } from "../src/i18n.ts";

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
const root = path.join(import.meta.dirname, "..");
const used = new Set();
for (const f of walk(path.join(root, "src"))) if (!/(i18n|en)\.ts$/.test(f)) for (const m of fs.readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "").matchAll(/\btx\(("(?:[^"\\]|\\.)*")/g)) used.add(JSON.parse(m[1]));
const holes = (s) => (s.match(/\{\d+\}/g) || []).sort().join();

test("tutti i testi hanno la traduzione", () => assert.deepEqual([...used].filter((k) => EN[k] == null), []));
test("stesse parti che cambiano", () => assert.deepEqual(Object.keys(EN).filter((k) => holes(k) !== holes(EN[k])), []));
test("italiano e inglese", () => {
  setLang("it");
  assert.equal(tx("Carta {0} di {1}", 3, 10), "Carta 3 di 10");
  assert.equal(dec("5.99"), "5,99");
  setLang("en");
  assert.equal(tx("Carta {0} di {1}", 3, 10), "Card 3 of 10");
  assert.equal(dec("5.99"), "5.99");
  setLang("it");
});
test("note dei prodotti in arrivo", () => {
  setLang("en");
  assert.equal(noteL("Pre-release dal 5 marzo 2027, in negozio dal 12 marzo 2027 (sito ufficiale)."), "Pre-release from 5 March 2027, in stores from 12 March 2027 (official site).");
  assert.equal(noteL("In negozio dall'11 aprile 2027 (sito ufficiale)."), "In stores from 11 April 2027 (official site).");
  assert.equal(noteL("Una frase nuova del sito."), "");
  const d = JSON.parse(fs.readFileSync(path.join(root, "../src/data.json"), "utf8"));
  assert.deepEqual(d.upcoming.filter((u) => u.note && !noteL(u.note)).map((u) => u.note), []);
  setLang("it");
});
