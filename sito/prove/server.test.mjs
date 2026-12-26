// Prove del server degli account (avviato con avvia.sh): sessioni, separazione fra utenti, versioni, password, codice di recupero, freno ai tentativi.
// Si parla con http diretto per poter mandare i cookie a mano. DG = indirizzo.
import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http"; import { createHash } from "node:crypto";
const U = new URL(process.env.DG || "http://localhost:8788"), O = U.origin;
const go = (path, { m = "GET", body, jar, h = {} } = {}) => new Promise((ok, no) => {
  const l = path.startsWith("http") ? new URL(path) : new URL(path, U), mine = l.origin === O;
  const q = http.request({ host: l.hostname, port: l.port, path: l.pathname + l.search, method: m, headers: { Host: l.host, ...(mine && jar ? { Cookie: [...jar].map(([a, b]) => a + "=" + b).join("; ") } : {}), ...(body !== undefined ? { "Content-Type": "application/json", Origin: O } : {}), ...h } }, (r) => {
    let t = ""; r.on("data", (x) => (t += x)).on("end", () => {
      if (mine && jar) (r.headers["set-cookie"] || []).forEach((c) => { const [a, b] = c.split(";")[0].split(/=(.*)/s); b ? jar.set(a, b) : jar.delete(a); });
      let j = null; try { j = JSON.parse(t); } catch {} ok({ s: r.statusCode, h: r.headers, t, j });
    });
  }).on("error", no); if (body !== undefined) q.write(typeof body === "string" ? body : JSON.stringify(body)); q.end();
});
let ip = 0; const casa = () => ({ "CF-Connecting-IP": "10.0.0." + ++ip }); // ogni prova da un indirizzo suo, per non incontrare il freno
const K = (x) => createHash("sha256").update(x).digest("base64url"), giro = Date.now().toString(36);
const post = (path, body, jar, h = {}) => go("/api/" + path, { m: "POST", body, jar, h });
const get = (jar) => go("/api/dati", { jar }), put = (jar, u, d) => post("dati", { u, d }, jar), q = (o, v) => ({ qty: { j: JSON.stringify(o), v } });
const nuovo = async (n, p = "uno") => { const jar = new Map(), r = await post("registra", { n: n + giro, p: K(p) }, jar, casa()); assert.equal(r.s, 200, r.t); return { jar, n: n + giro, rec: r.j.rec, u: (await get(jar)).j.u.uid }; };
const entra = async (n, p = "uno", h = casa()) => { const jar = new Map(), r = await post("entra", { n, p: K(p) }, jar, h); return { jar, ...r }; };

test("senza accesso non si legge e non si scrive", async () => {
  assert.equal((await go("/api/dati")).s, 401); for (const p of ["dati", "esci", "password", "codice", "elimina"]) assert.equal((await post(p, { u: "x", d: q({ a: 1 }, 0), v: K("uno") }, new Map())).s, 401, p);
  assert.equal((await go("/api/dati", { jar: new Map([["__Host-dg-s", "a".repeat(43)]]) })).s, 401); assert.equal((await go("/api/altro")).s, 404); assert.equal((await go("/api/entra")).s, 404);
});
test("registrazione", async () => {
  const a = await nuovo("Ada"); assert.match(a.rec, /^([2-9A-Z]{4}-){4}[2-9A-Z]{4}$/);
  assert.equal((await post("registra", { n: a.n.toUpperCase(), p: K("x") }, new Map(), casa())).j.e, "nome", "maiuscole e minuscole sono lo stesso nome");
  for (const n of ["ab", "a b c", "ada@x.it", "-ada", "a".repeat(21), "<b>ada", "", 5, null]) assert.equal((await post("registra", { n, p: K("x") }, new Map(), casa())).s, 400, String(n));
  assert.equal((await post("registra", { n: "zed" + giro, p: "password in chiaro" }, new Map(), casa())).s, 400);
  const r = await Promise.all([1, 2, 3].map(() => post("registra", { n: "gara" + giro, p: K("x") }, new Map(), casa()))); assert.equal(r.filter((x) => x.s === 200).length, 1, "un nome, un account");
});
test("accesso e password sbagliata", async () => {
  const a = await nuovo("eva"); assert.equal((await entra(a.n.toUpperCase())).s, 200); const no = await entra(a.n, "due"), boh = await entra("nessuno" + giro, "due"); assert.equal(no.s, 403); assert.equal(no.t, boh.t, "non dice se il nome esiste"); assert.equal(no.jar.size, 0);
  assert.match((await entra(a.n)).h["set-cookie"][0], /^__Host-dg-s=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
});
test("freno ai tentativi", async () => {
  const a = await nuovo("ivo"), h = casa(); for (let i = 0; i < 8; i++) assert.equal((await entra(a.n, "no" + i, h)).j.e, "credenziali");
  assert.equal((await entra(a.n, "uno", h)).j.e, "attesa", "anche con la password giusta"); assert.equal((await post("recupera", { n: a.n, c: a.rec, p: K("x") }, new Map(), h)).j.e, "attesa"); assert.equal((await entra(a.n)).s, 200, "da casa sua entra");
  const k = casa(); for (let i = 0; i < 12; i++) assert.equal((await entra(a.n, "uno", k)).s, 200, "gli accessi riusciti non contano");
  const z = casa(), r = []; for (let i = 0; i < 11; i++) r.push((await post("registra", { n: "tanti" + i + giro, p: K("x") }, new Map(), z)).s); assert.deepEqual(r.slice(-2), [200, 403]);
});
test("salvataggio, versioni e due dispositivi", async () => {
  const { jar: a, n, u } = await nuovo("lia"), b = (await entra(n)).jar;
  assert.deepEqual((await get(a)).j.d, {}); assert.deepEqual((await put(a, u, q({ x: 1 }, 0))).j, { v: { qty: 1 }, vecchi: [] });
  assert.deepEqual((await put(b, u, q({ y: 1 }, 0))).j.vecchi, ["qty"], "versione vecchia rifiutata");
  assert.deepEqual((await put(b, u, q({ x: 2 }, 1))).j.v, { qty: 2 }); assert.equal((await get(a)).j.d.qty.j, '{"x":2}');
  const r = await Promise.all([1, 2, 3, 4].map((i) => put(i % 2 ? a : b, u, q({ x: i }, 2)))); assert.equal(r.filter((x) => x.j.v.qty).length, 1, "una sola scrittura contemporanea passa");
});
test("ognuno vede e scrive solo i suoi dati", async () => {
  const a = await nuovo("uno"), b = await nuovo("bob"); assert.notEqual(a.u, b.u);
  await put(a.jar, a.u, q({ x: 1 }, 0)); assert.deepEqual((await get(b.jar)).j.d, {}); assert.equal((await put(b.jar, a.u, q({ x: 9 }, 1))).s, 401); assert.equal((await get(a.jar)).j.d.qty.j, '{"x":1}');
  assert.deepEqual(Object.keys((await get(a.jar)).j.u).sort(), ["name", "uid"], "niente impronte alla pagina");
});
test("richieste sbagliate o da altri siti", async () => {
  const { jar: a, u, n } = await nuovo("teo"), B = { u, d: q({ x: 1 }, 0) };
  for (const h of [{ Origin: "https://altro.pages.dev" }, { Origin: "null" }, { "Content-Type": "text/plain" }]) { assert.equal((await post("dati", B, a, h)).j.e, "origine"); assert.equal((await post("entra", { n, p: K("uno") }, new Map(), h)).j.e, "origine"); }
  for (const d of [{}, { altro: { j: "{}", v: 0 } }, { qty: { j: "non json", v: 0 } }, { qty: { j: "1", v: 0 } }, { qty: { j: "{}", v: -1 } }, { qty: { j: "{}", v: "0' OR 1=1" } }, { qty: { j: JSON.stringify("x".repeat(900001)), v: 0 } }]) assert.equal((await put(a, u, d)).s, 400);
  for (const b of ["{", "null", "[]", '{"u":1}']) assert.ok([400, 401].includes((await post("dati", b, a)).s), b); assert.equal((await post("entra", { n, p: "x".repeat(3000) }, new Map())).s, 413); assert.deepEqual((await get(a)).j.d, {});
  const big = { qty: { j: JSON.stringify({ a: "x".repeat(890000) }), v: 0 } }; assert.equal((await put(a, u, big)).s, 200); assert.equal((await get(a)).j.d.qty.j.length, big.qty.j.length);
});
test("codice di recupero e cambio password", async () => {
  const a = await nuovo("noa"), b = (await entra(a.n)).jar; await put(a.jar, a.u, q({ x: 1 }, 0));
  const rec = (c, p, j = new Map()) => post("recupera", { n: a.n, c, p: K(p) }, j, casa());
  assert.equal((await rec("AAAA-AAAA-AAAA-AAAA-AAAA", "due")).s, 403); const j = new Map(), r = await rec(a.rec.toLowerCase().replaceAll("-", " "), "due", j); assert.equal(r.s, 200, "anche minuscolo e con spazi");
  assert.equal((await get(j)).j.d.qty.j, '{"x":1}', "i dati restano"); assert.equal((await get(a.jar)).s, 401); assert.equal((await get(b)).s, 401, "chiuso ovunque");
  assert.equal((await rec(a.rec, "tre")).s, 403, "il codice vale una volta"); assert.equal((await entra(a.n, "uno")).s, 403); const c = (await entra(a.n, "due")).jar;
  assert.equal((await post("password", { v: K("uno"), p: K("tre") }, j)).s, 403); assert.equal((await post("password", { v: K("due"), p: K("tre") }, j)).s, 200); assert.equal((await get(j)).s, 200); assert.equal((await get(c)).s, 401, "gli altri dispositivi escono"); assert.equal((await entra(a.n, "tre")).s, 200);
  assert.equal((await post("codice", { v: K("due") }, j)).s, 403); const n = await post("codice", { v: K("tre") }, j); assert.equal((await rec(r.j.rec, "x")).s, 403); assert.equal((await rec(n.j.rec, "x")).s, 200);
});
test("uscita ed eliminazione", async () => {
  const a = await nuovo("ugo"), b = (await entra(a.n)).jar; await put(a.jar, a.u, q({ x: 1 }, 0));
  const copia = new Map(b); assert.equal((await post("esci", {}, b)).s, 200); assert.equal((await get(copia)).s, 401, "il cookie di prima non vale più");
  const c = (await entra(a.n)).jar; assert.equal((await post("elimina", {}, a.jar)).s, 403, "serve la password"); assert.equal((await post("elimina", { v: K("no") }, a.jar)).s, 403); assert.equal((await post("elimina", { v: K("uno") }, a.jar)).s, 200);
  assert.equal((await get(c)).s, 401, "chiuso su tutti i dispositivi"); assert.equal((await put(c, a.u, q({ x: 5 }, 1))).s, 401); assert.equal((await entra(a.n)).s, 403);
  const d = new Map(); assert.equal((await post("registra", { n: a.n, p: K("x") }, d, casa())).s, 200); assert.deepEqual((await get(d)).j.d, {}, "chi riprende il nome non trova niente");
});
