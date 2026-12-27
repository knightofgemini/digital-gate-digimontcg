// Lingua del sito: ogni testo dentro tx("…") di sito/src e di sito/build.py ha la traduzione (rn/src/en.ts o sito/src/en.sito.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { EN } from "../../rn/src/en.ts";
import { EN_SITO } from "../src/en.sito.ts";

const S = path.join(import.meta.dirname, "..");
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
const used = new Set();
for (const f of walk(path.join(S, "src"))) if (!/en\.sito\.ts$/.test(f)) for (const m of fs.readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "").matchAll(/\btx\(("(?:[^"\\]|\\.)*")/g)) used.add(JSON.parse(m[1]));
used.add("Online, nell'account: gli stessi dell'app Android. Senza accesso si perdono chiudendo il sito."); // sito/build.py
const T = { ...EN, ...EN_SITO }, holes = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
test("tutti i testi del sito hanno la traduzione", () => assert.deepEqual([...used].filter((k) => T[k] == null), []));
test("stesse parti che cambiano", () => assert.deepEqual(Object.keys(EN_SITO).filter((k) => holes(k) !== holes(EN_SITO[k])), []));
