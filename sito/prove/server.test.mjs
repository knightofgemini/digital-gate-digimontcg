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
  assert.equal((await go("/api/dati")).s, 401); for (const p of ["dati", "esci", "password", "codice", "collega", "scollega", "elimina"]) assert.equal((await post(p, { u: "x", d: q({ a: 1 }, 0), v: K("uno") }, new Map())).s, 401, p);
  assert.equal((await go("/api/dati", { jar: new Map([["__Host-dg-s", "a".repeat(43)]]) })).s, 401); assert.equal((await go("/api/altro")).s, 404); 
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
  assert.deepEqual(Object.keys((await get(a.jar)).j.u).sort(), ["auto", "bl", "cond", "g", "name", "pub", "pw", "uid", "via"], "niente impronte alla pagina");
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

// ---- Google (finto_google.mjs): si seguono i passaggi della finestra
const F = "http://127.0.0.1:9099", esito = (r) => (/postMessage\("(\w+)"\)/.exec(r.t) || [])[1];
const via = async (jar, chi, { scopo = "accesso", come = "finestra", h = casa(), cambia } = {}) => {
  const a = await go("/api/entra?scopo=" + scopo + "&come=" + come, { jar }); assert.equal(a.s, 302); assert.ok(a.h.location.startsWith(F + "/auth?"));
  const b = await go(a.h.location + "&chi=" + chi); let l = b.h.location; if (cambia) l = cambia(l); return go(l, { jar, h });
};
const conG = async (chi, o) => { const jar = new Map(), r = await via(jar, chi, o); return { jar, e: esito(r), u: ((await get(jar)).j || {}).u }; };
test("Google: accesso, stesso account al ritorno, niente password", async () => {
  const a = await conG("ada" + giro); assert.equal(a.e, "ok"); assert.equal(a.u.pw, false); assert.match(a.u.g, /@example\.com$/); await put(a.jar, a.u.uid, q({ x: 1 }, 0));
  const b = await conG("ada" + giro); assert.equal(b.u.uid, a.u.uid); assert.equal((await get(b.jar)).j.d.qty.j, '{"x":1}'); assert.notEqual((await conG("bob" + giro)).u.uid, a.u.uid);
  const n = "g:" + a.u.uid; for (const p of ["", K("x"), K("")]) assert.equal((await post("entra", { n, p }, new Map(), casa())).s, 403, "nessuno entra con una password vuota"); assert.equal((await post("recupera", { n, c: "", p: K("x") }, new Map(), casa())).s, 403);
  for (const p of ["password", "codice", "collega", "scollega"]) assert.equal((await post(p, { v: K("x"), p: K("y") }, a.jar)).s, 403, p);
  const r = await Promise.all([1, 2, 3].map(() => conG("gara" + giro))); assert.equal(new Set(r.map((x) => x.u && x.u.uid)).size, 1, "tre finestre insieme, un account");
});
test("Google: ritorni falsi o sbagliati", async () => {
  for (const cambia of [(l) => l.replace(/state=[^&]+/, "state=altro"), (l) => l.replace(/state=[^&]+/, "state="), (l) => l.replace(/code=[^&]+/, "code=inventato")]) { const x = await conG("eva" + giro, { cambia }); assert.equal(x.e, "errore"); assert.equal(x.u, undefined); }
  for (const k of ["aud", "iss", "exp", "nonce"]) { await go(F + "/storto/" + k); const x = await conG("eva" + giro); assert.equal(x.e, "errore", k); assert.equal(x.u, undefined); }
  assert.equal((await conG("no")).e, "annullato"); assert.equal(esito(await go("/api/google?code=x&state=y")), "errore", "senza essere partiti da qui");
  // il codice di un altro nel browser della vittima: manca il suo state
  const l = []; await via(new Map(), "ladro" + giro, { cambia: (x) => (l.push(x), x) }); assert.equal(esito(await go(l[0], { jar: new Map() })), "errore");
  const jar = new Map(), p = await via(jar, "pag" + giro, { come: "pagina" }); assert.equal(p.h.location, O + "/account?accesso=ok"); assert.equal((await get(jar)).s, 200);
});
test("Google collegato a nome utente e password", async () => {
  const a = await nuovo("gea"), chi = "gea" + giro; await put(a.jar, a.u, q({ x: 1 }, 0));
  assert.equal(esito(await via(a.jar, chi, { scopo: "collega" })), "errore", "serve la password"); assert.equal((await post("collega", { v: K("no") }, a.jar)).s, 403); assert.equal((await get(a.jar)).j.u.g, "");
  assert.equal((await post("collega", { v: K("uno") }, a.jar)).s, 200); assert.equal(esito(await via(a.jar, chi, { scopo: "collega" })), "collegato"); assert.equal(esito(await via(a.jar, "altro" + giro, { scopo: "collega" })), "errore", "la conferma vale una volta");
  const g = await conG(chi); assert.equal(g.u.uid, a.u); assert.equal(g.u.name, a.n, "tiene il nome utente"); assert.equal(g.u.pw, true); assert.equal((await entra(a.n)).s, 200, "la password vale ancora");
  const b = await nuovo("gil"); await post("collega", { v: K("uno") }, b.jar); assert.equal(esito(await via(b.jar, chi, { scopo: "collega" })), "occupato"); assert.equal((await get(b.jar)).j.u.g, "");
  assert.equal((await post("scollega", { v: K("no") }, a.jar)).s, 403); assert.equal((await post("scollega", { v: K("uno") }, a.jar)).s, 200); assert.equal((await get(a.jar)).j.u.g, ""); assert.notEqual((await conG(chi)).u.uid, a.u, "scollegato: con Google non si entra più lì");
});
test("eliminare un account senza password", async () => {
  const chi = "ezio" + giro, a = await conG(chi), b = await conG(chi); await put(a.jar, a.u.uid, q({ x: 1 }, 0));
  assert.equal((await post("elimina", {}, a.jar)).j.e, "conferma"); assert.equal(esito(await via(a.jar, "estraneo" + giro, { scopo: "conferma" })), "altro"); assert.equal((await post("elimina", {}, a.jar)).s, 403);
  assert.equal(esito(await via(a.jar, chi, { scopo: "conferma" })), "confermato"); assert.equal((await post("elimina", {}, b.jar)).s, 403, "vale solo per quel dispositivo"); assert.equal((await post("elimina", {}, a.jar)).s, 200);
  assert.equal((await get(b.jar)).s, 401); const c = await conG(chi); assert.notEqual(c.u.uid, a.u.uid); assert.deepEqual((await get(c.jar)).j.d, {}, "chi torna riparte da zero");
});
// ---- accesso dell'app: codice consegnato dalla pagina, sessione nell'intestazione Authorization
const hash = (x) => createHash("sha256").update(x).digest("base64url"), A = (s) => ({ Authorization: "Bearer " + s, Origin: "" });
const ritira = (c, v) => go("/api/ritira", { m: "POST", body: { c, v }, h: { Origin: "" } });
const app = async (jar) => { const v = K("segreto" + Math.random()), c = (await post("consegna", { s: hash(v) }, jar)).j.c, r = await ritira(c, v); assert.equal(r.s, 200, r.t); return { s: r.j.s, c, v }; };
test("app: consegna, dati in comune con il sito, uscita", async () => {
  const a = await nuovo("ape"), x = await app(a.jar), d = await go("/api/dati", { h: A(x.s) }); assert.equal(d.s, 200); assert.equal(d.j.u.uid, a.u); assert.ok(Math.abs(d.j.ora - Date.now()) < 5000); assert.equal(d.h["set-cookie"], undefined);
  assert.deepEqual((await go("/api/dati", { m: "POST", body: { u: a.u, d: q({ x: 1 }, 0) }, h: A(x.s) })).j.v, { qty: 1 }); assert.equal((await get(a.jar)).j.d.qty.j, '{"x":1}');
  assert.equal((await go("/api/esci", { m: "POST", body: {}, h: A(x.s) })).s, 200); assert.equal((await go("/api/dati", { h: A(x.s) })).s, 401); assert.equal((await get(a.jar)).s, 200, "il browser resta dentro");
});
test("app: codici rubati, ripetuti o falsi", async () => {
  const a = await nuovo("asa"), v = K("v" + giro), c = async () => (await post("consegna", { s: hash(v) }, a.jar)).j.c, x = await c();
  assert.equal((await ritira(x, K("altro"))).s, 403, "senza il segreto del telefono non serve"); assert.equal((await ritira(x, v)).s, 403, "e dopo un tentativo sbagliato è bruciato");
  const y = await c(); assert.equal((await ritira(y, v)).s, 200); assert.equal((await ritira(y, v)).s, 403, "vale una volta"); assert.equal((await ritira(K("inventato"), v)).s, 403); assert.equal((await ritira("", v)).s, 400);
  const z = await c(), g = await Promise.all([1, 2, 3].map(() => ritira(z, v))); assert.equal(g.filter((r) => r.s === 200).length, 1, "tre insieme, uno solo");
  assert.equal((await post("consegna", { s: hash(v) }, new Map())).s, 401); assert.equal((await post("consegna", { s: "corta" }, a.jar)).s, 400); assert.equal((await post("consegna", { s: hash(v) }, a.jar, { Origin: "https://altro.it" })).j.e, "origine");
  const s = await app(a.jar); assert.equal((await go("/api/consegna", { m: "POST", body: { s: hash(v) }, h: A(s.s) })).s, 403, "l'app non apre altre app");
  assert.equal((await post("dati", { u: a.u, d: q({ x: 1 }, 0) }, a.jar, { Origin: "https://altro.it", Authorization: "Bearer " + "a".repeat(43) })).s, 401, "un codice falso non fa valere il cookie");
  const t = await c(); await post("elimina", { v: K("uno") }, a.jar); assert.equal((await go("/api/dati", { h: A(s.s) })).s, 401, "account eliminato: fuori anche l'app"); await ritira(t, v).then(async (r) => r.s === 200 && assert.equal((await go("/api/dati", { h: A(r.j.s) })).s, 401));
});
test("app con Google: si torna nell'app con il codice", async () => {
  const v = K("g" + giro), stato = K("stato" + giro), via = "/api/entra?scopo=app&s=" + hash(v) + "&stato=" + stato, giroG = async (chi, jar = new Map(), da = "") => { const a = await go(via + da, { jar }), b = await go(a.h.location + "&chi=" + chi); return { jar, r: await go(b.h.location, { jar, h: casa() }) }; };
  const { jar, r } = await giroG("app" + giro), l = /href="(digitalgate:[^"]+)"/.exec(r.t)[1]; assert.equal(r.s, 200); assert.ok(l.endsWith("&stato=" + stato)); const c = /codice=([\w-]{43})&/.exec(l)[1];
  assert.ok(!r.t.includes("BroadcastChannel")); assert.equal((await get(jar)).s, 200, "anche il browser è dentro"); const t = await ritira(c, v); assert.equal((await go("/api/dati", { h: A(t.j.s) })).j.u.uid, (await get(jar)).j.u.uid);
  const pl = (await giroG("app" + giro, new Map(), "&da=play")).r, strano = (await giroG("app" + giro, new Map(), "&da=altro")).r; assert.match(pl.t, /href="app\.digitalgate:\/\/accesso\?codice=/, "versione Play Store"); assert.match(strano.t, /href="digitalgate:\/\/accesso\?codice=/);
  const no = (await giroG("no")).r; assert.match(no.t, /digitalgate:\/\/accesso\?esito=annullato&stato=/); assert.ok(!no.t.includes("codice="));
  for (const x of ["/api/entra?scopo=app", "/api/entra?scopo=app&s=" + hash(v) + "&stato=%22><script>", "/api/entra?scopo=app&s=x&stato=" + stato]) { const z = await go(x); assert.equal(esito(z), "errore"); assert.ok(!z.t.includes("digitalgate:")); }
});
// ---- mazzi pubblicati (29 dicembre 2026)
const LI = Array.from({ length: 12 }, (_, i) => "BT1-0" + (10 + i) + "x4").join(".") + ".BT5-086_P1x2.ST1-01x4", MZ = (x = {}) => ({ m: "d1", n: "Greymon", l: LI, c: "BT5-086_P1", g: 1000, ...x });
const elenco = async () => (await go("/api/mazzi")).j.m, uno = (id) => go("/api/mazzo?id=" + id), chi = async (jar) => (await get(jar)).j.u, si = async (n) => { const a = await nuovo(n); assert.equal((await post("profilo", { auto: true, cond: 1 }, a.jar)).s, 200); return a; };
test("nome pubblico: il nome utente, oppure da scegliere con Google", async () => {
  const a = await nuovo("nora"), b = await nuovo("nico"), u = await chi(a.jar); assert.equal(u.pub, a.n); assert.equal(u.auto, null, "avviso non ancora visto"); assert.equal((await chi(a.jar)).pub, u.pub, "resta lo stesso");
  const g = await conG("pub" + giro), v = await chi(g.jar); assert.equal(v.pub, "", "il nome di Google non esce"); assert.equal((await post("pubblica", MZ(), g.jar)).j.e, "consenso"); assert.equal((await post("profilo", { auto: true }, g.jar)).j.e, "autore", "prima il nome"); assert.deepEqual((await post("profilo", { a: "gio." + giro, auto: true }, g.jar)).j, { pub: "gio." + giro, auto: true, cond: false }); assert.equal((await chi(g.jar)).pub, "gio." + giro);
  const N = "Nora." + giro; assert.deepEqual((await post("profilo", { a: N }, a.jar)).j, { pub: N, auto: null, cond: false }); assert.equal((await post("profilo", { a: N.toUpperCase() }, b.jar)).j.e, "nome", "nome pubblico di un altro"); assert.equal((await post("profilo", { a: a.n }, b.jar)).j.e, "nome", "nome utente di un altro");
  assert.equal((await post("registra", { n: N, p: K("x") }, new Map(), casa())).j.e, "nome", "nessuno si registra col nome pubblico di un altro"); for (const x of [{ a: "a b" }, { a: "<b>" }, { a: 3 }, { a: "" }, { auto: "si" }, {}]) assert.equal((await post("profilo", x, a.jar)).s, 400, JSON.stringify(x)); assert.equal((await post("profilo", { a: "x" }, new Map())).s, 401);
});
test("mazzi: niente prima dell'avviso, poi pubblicare, aggiornare, nascondere", async () => {
  const a = await nuovo("pub"), b = await si("pab"); await get(a.jar); assert.equal((await post("pubblica", MZ(), new Map())).s, 401); assert.equal((await go("/api/pubblicati")).s, 401); assert.equal((await post("pubblica", MZ(), a.jar)).j.e, "consenso"); await post("profilo", { auto: true }, a.jar); assert.equal((await chi(a.jar)).cond, false); assert.equal((await post("pubblica", MZ(), a.jar)).j.e, "consenso", "senza condizioni d'uso niente"); assert.equal((await post("profilo", { cond: 2 }, a.jar)).s, 400); assert.equal((await post("profilo", { cond: 1 }, a.jar)).j.cond, true); assert.equal((await chi(a.jar)).cond, true);
  const r = await post("pubblica", MZ({ n: "  Grey\u202emon \n X " }), a.jar); assert.equal(r.s, 200, r.t); const t0 = Date.now();
  const x = (await uno(r.j.id)).j; assert.deepEqual(Object.keys(x).sort(), ["a", "c", "id", "k", "l", "n", "t"], "niente dati dell'account"); assert.equal(x.n, "Grey mon X"); assert.equal(x.a, (await chi(a.jar)).pub); assert.equal(x.t, 1000, "data del mazzo");
  assert.equal((await go("/api/pubblicati", { jar: a.jar })).j.m.d1.id, r.j.id);
  const k = await post("pubblica", MZ({ n: "Nuovo", g: 2000 }), a.jar); assert.equal(k.j.id, r.j.id); assert.equal((await uno(r.j.id)).j.n, "Nuovo"); assert.equal((await uno(r.j.id)).j.t, 1000, "aggiornare non riporta in cima");
  await post("pubblica", MZ({ n: "Vecchio", g: 1500 }), a.jar); assert.equal((await uno(r.j.id)).j.n, "Nuovo", "un dispositivo rimasto indietro non copre");
  const f = await post("pubblica", MZ({ m: "d2", g: Date.now() + 9e9 }), a.jar); assert.ok((await uno(f.j.id)).j.t <= Date.now() + 5, "niente date nel futuro"); assert.equal((await elenco())[0].id, f.j.id);
  const pb = (await post("pubblica", MZ(), b.jar)).j.id; await post("profilo", { auto: false }, b.jar); assert.equal((await uno(pb)).s, 404, "dire di no toglie subito tutto"); assert.equal((await uno(r.j.id)).s, 200, "ma solo i suoi");
  await post("nascondi", { m: "d1" }, b.jar); assert.equal((await uno(r.j.id)).s, 200, "ognuno nasconde solo i suoi"); await post("nascondi", { m: "d1" }, a.jar); assert.equal((await uno(r.j.id)).s, 404); await post("nascondi", { m: "d2" }, a.jar);
});
test("mazzi: dati sbagliati", async () => {
  const a = await si("sba"), bad = async (x) => (await post("pubblica", MZ(x), a.jar));
  for (const x of [{ l: "BT1-010x4" }, { l: LI + ".BT9-001x4" }, { l: "<b>" }, { l: 5 }, { l: null }, { n: "" }, { n: "x".repeat(61) }, { c: "<img>" }, { c: null }, { m: "" }, { m: 3 }, { g: "1" }, { g: -1 }, { g: null }]) assert.equal((await bad(x)).j.e, "dati", JSON.stringify(x));
  assert.equal((await bad({ n: "guarda www.sito.it" })).j.e, "link"); assert.equal((await post("pubblica", MZ(), a.jar, { Origin: "https://altro.it" })).j.e, "origine"); assert.equal((await uno("' OR 1=1")).s, 404);
});
test("mazzi: segnalazioni ed eliminazione dell'account", async () => {
  const a = await si("seg"), id = (await post("pubblica", MZ(), a.jar)).j.id, s = async (j) => assert.equal((await post("segnala", { id }, j)).s, 200);
  assert.equal((await post("segnala", { id }, new Map())).s, 401); await s(a.jar);
  const l = [await nuovo("se1"), await nuovo("se2"), await nuovo("se3")]; await s(l[0].jar); await s(l[0].jar); await s(l[1].jar); assert.equal((await uno(id)).s, 200, "ogni account conta una volta, l'autore no"); await s(l[2].jar); assert.equal((await uno(id)).s, 404);
  await post("nascondi", { m: "d1" }, a.jar); assert.equal((await post("pubblica", MZ({ g: 9000 }), a.jar)).j.e, "segnalato", "toglierlo e rimetterlo non lo fa tornare"); assert.equal((await go("/api/pubblicati", { jar: a.jar })).j.m.d1.x, 1);
  const z = await si("zoe"), i2 = (await post("pubblica", MZ(), z.jar)).j.id; assert.equal((await uno(i2)).s, 200); await post("elimina", { v: K("uno") }, z.jar); assert.equal((await uno(i2)).s, 404); assert.ok(!(await elenco()).some((x) => x.id === i2));
});
test("utenti: blocco e segnalazione", async () => {
  const a = await si("blo"), b = await nuovo("bl2"), id = (await post("pubblica", MZ(), a.jar)).j.id, k = (await uno(id)).j.k; await get(b.jar);
  assert.match(k, /^[\w-]{14}$/); assert.ok(!k.includes(a.u) && !a.u.includes(k)); assert.equal((await post("blocca", { id }, new Map())).s, 401); assert.equal((await post("blocca", { id: 3 }, b.jar)).s, 400);
  const r = await post("blocca", { id }, b.jar); assert.deepEqual(r.j.bl, [{ k, n: a.n }]); await post("blocca", { id }, b.jar); assert.deepEqual((await chi(b.jar)).bl, [{ k, n: a.n }]); assert.deepEqual((await post("blocca", { id }, a.jar)).j.bl, [], "non se stessi"); assert.deepEqual((await chi(a.jar)).bl, []);
  await post("profilo", { a: "Altro." + giro }, a.jar); assert.deepEqual((await chi(b.jar)).bl, [{ k, n: "Altro." + giro }], "cambiare nome non toglie il blocco");
  await post("sblocca", { k: "x" }, b.jar); assert.equal((await chi(b.jar)).bl.length, 1); assert.deepEqual((await post("sblocca", { k }, b.jar)).j.bl, []);
  const i2 = (await post("pubblica", MZ({ m: "d2" }), a.jar)).j.id, l = [b, await nuovo("bl3"), await nuovo("bl4")]; await post("segnala", { id, chi: true }, a.jar);
  for (const x of l) { assert.equal((await uno(i2)).s, 200); assert.equal((await chi(a.jar)).via, false); await post("segnala", { id, chi: true }, x.jar); await post("segnala", { id, chi: true }, x.jar); }
  assert.equal((await uno(id)).s, 404); assert.equal((await uno(i2)).s, 404, "tutti i suoi mazzi"); assert.ok(!(await elenco()).some((x) => x.k === k)); assert.equal((await chi(a.jar)).via, true);
  await post("blocca", { id }, b.jar); await post("elimina", { v: K("uno") }, a.jar); assert.deepEqual((await chi(b.jar)).bl, []);
});
