// Prove del server degli account (avviato con avvia.sh): sessioni, separazione fra utenti, versioni, conferma per eliminare.
// Si parla con http diretto per poter mandare i cookie a mano. DG = indirizzo.
import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http";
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
const login = async (jar, who, q = "") => { const a = await go("/api/entra?come=finestra" + q, { jar }); const g = await go(a.h.location + "&chi=" + who); return go(g.h.location, { jar }); };
const get = (jar) => go("/api/dati", { jar }), put = (jar, u, d) => go("/api/dati", { m: "POST", jar, body: { u, d } });
const q = (o, v) => ({ qty: { j: JSON.stringify(o), v } });
const fresh = async (who) => { const j = new Map(); assert.match((await login(j, who)).t, /Accesso riuscito/); await login(j, who, "&conferma=1"); await go("/api/elimina", { m: "POST", jar: j, body: {} }); j.clear(); await login(j, who); return j; };

test("senza accesso non si legge e non si scrive", async () => {
  assert.equal((await go("/api/dati")).s, 401); assert.equal((await put(new Map(), "x", q({ a: 1 }, 0))).s, 401);
  assert.equal((await go("/api/dati", { jar: new Map([["__Host-dg-s", "a".repeat(43)]]) })).s, 401); assert.equal((await go("/api/altro")).s, 404);
});
test("salvataggio, versioni e due dispositivi", async () => {
  const a = await fresh("ada"), b = new Map(); await login(b, "ada"); const u = (await get(a)).j.u.uid;
  assert.deepEqual((await get(a)).j.d, {}); assert.deepEqual((await put(a, u, q({ x: 1 }, 0))).j, { v: { qty: 1 }, vecchi: [] });
  assert.deepEqual((await put(b, u, q({ y: 1 }, 0))).j.vecchi, ["qty"], "versione vecchia rifiutata");
  assert.deepEqual((await put(b, u, q({ x: 2 }, 1))).j.v, { qty: 2 }); assert.equal((await get(a)).j.d.qty.j, '{"x":2}');
  const r = await Promise.all([1, 2, 3, 4].map((i) => put(i % 2 ? a : b, u, q({ x: i }, 2)))); assert.equal(r.filter((x) => x.j.v.qty).length, 1, "una sola scrittura contemporanea passa");
});
test("ognuno vede e scrive solo i suoi dati", async () => {
  const a = await fresh("ada"), b = await fresh("bob"), ua = (await get(a)).j.u.uid, ub = (await get(b)).j.u.uid; assert.notEqual(ua, ub);
  await put(a, ua, q({ x: 1 }, 0)); assert.deepEqual((await get(b)).j.d, {}); assert.equal((await put(b, ua, q({ x: 9 }, 1))).s, 401); assert.equal((await get(a)).j.d.qty.j, '{"x":1}');
});
test("richieste sbagliate o da altri siti", async () => {
  const a = await fresh("ada"), u = (await get(a)).j.u.uid, B = { u, d: q({ x: 1 }, 0) };
  for (const h of [{ Origin: "https://altro.pages.dev" }, { Origin: "null" }, { "Content-Type": "text/plain" }]) assert.equal((await go("/api/dati", { m: "POST", jar: a, body: B, h })).s, 403);
  for (const d of [{}, { altro: { j: "{}", v: 0 } }, { qty: { j: "non json", v: 0 } }, { qty: { j: "1", v: 0 } }, { qty: { j: "{}", v: -1 } }, { qty: { j: "{}", v: "0' OR 1=1" } }, { qty: { j: JSON.stringify("x".repeat(900001)), v: 0 } }]) assert.equal((await put(a, u, d)).s, 400);
  assert.equal((await go("/api/dati", { m: "POST", jar: a, body: "{" })).s, 400); assert.deepEqual((await get(a)).j.d, {});
  const big = { qty: { j: JSON.stringify({ a: "x".repeat(890000) }), v: 0 } }; assert.equal((await put(a, u, big)).s, 200); assert.equal((await get(a)).j.d.qty.j.length, big.qty.j.length);
});
test("accesso: codici, documento e cookie", async () => {
  const j = new Map(), a = await go("/api/entra", { jar: j }), g = await go(a.h.location + "&chi=ada");
  assert.match(a.h["set-cookie"][0], /HttpOnly; Secure; SameSite=Lax/);
  assert.match((await go(g.h.location, { jar: new Map() })).t, /non riuscito/, "ritorno in un altro browser"); assert.match((await go("/api/google?code=x&state=y", { jar: j })).t, /non riuscito/);
  for (const k of ["aud", "iss", "exp", "nonce"]) { await go("http://127.0.0.1:9099/storto/" + k); const x = new Map(); assert.match((await login(x, "ada")).t, /non riuscito/, k); assert.equal((await get(x)).s, 401); }
  assert.match((await login(new Map(), "no")).t, /annullato/);
});
test("uscita ed eliminazione", async () => {
  const a = await fresh("ada"), b = new Map(); await login(b, "ada"); const u = (await get(a)).j.u.uid; await put(a, u, q({ x: 1 }, 0));
  assert.equal((await go("/api/elimina", { m: "POST", jar: a, body: {} })).s, 403, "senza conferma no"); assert.match((await login(a, "bob", "&conferma=1")).t, /altro account/); assert.equal((await go("/api/elimina", { m: "POST", jar: a, body: {} })).s, 403);
  const copia = new Map(b); assert.equal((await go("/api/esci", { m: "POST", jar: b, body: {} })).s, 200); assert.equal((await get(copia)).s, 401, "il cookie di prima non vale più");
  const c = new Map(); await login(c, "ada"); assert.match((await login(a, "ada", "&conferma=1")).t, /confermata/); assert.equal((await go("/api/elimina", { m: "POST", jar: a, body: {} })).s, 200);
  assert.equal((await get(c)).s, 401, "chiuso su tutti i dispositivi"); assert.equal((await put(c, u, q({ x: 5 }, 1))).s, 401); await login(c, "ada"); assert.deepEqual((await get(c)).j.d, {}); assert.notEqual((await get(c)).j.u.uid, u);
});
