// Account del sito su Cloudflare Pages: nome utente e password, e salvataggio di collezione, preferite e mazzi nel database D1.
// Passano di qui solo gli indirizzi /api/* (_routes.json); il resto del sito sono file e non consuma richieste.
// Impostazioni (cloudflare.yml): DB = database D1. Nessuna email e nessun servizio esterno: chi dimentica la password usa il codice di recupero.
// Password: il browser manda "p" = PBKDF2 con 600.000 giri (sito/src/cloudKey.ts), perché il piano gratuito dà 10 ms di calcolo a
// richiesta; qui se ne salva solo l'impronta con un sale diverso per ognuno. La password vera non arriva mai al server.
// Regole: l'utente si ricava SEMPRE dalla sessione, mai da quello che manda la pagina; ogni query filtra per uid.
const SESS = "__Host-dg-s", DAY = 86400, LUNGA = 180 * DAY, KS = ["qty", "fav", "decks"], MAX = 900000;
const enc = new TextEncoder(), now = () => Math.floor(Date.now() / 1000);
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rnd = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (s) => b64(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const eq = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return !d; };
const cookie = (n, v, age) => n + "=" + v + "; Path=/; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Lax";
const read = (q, n) => { for (const x of (q.headers.get("Cookie") || "").split(/;\s*/)) if (x.startsWith(n + "=")) return x.slice(n.length + 1); return ""; };
const BASE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { ...BASE, "Content-Type": "application/json", ...h } });

async function session(q, env) {
  const c = read(q, SESS);
  if (!/^[\w-]{43}$/.test(c)) return null;
  const h = await sha(c), s = await env.DB.prepare("SELECT s.h AS sh, s.scade, u.* FROM sessioni s JOIN utenti u ON u.id = s.uid WHERE s.h = ? AND s.scade > ?").bind(h, now()).first();
  return s ? { ...s, c } : null;
}

// ---- accesso
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/, KEY = /^[\w-]{43}$/;
// codice di recupero: 100 bit in 20 lettere e cifre senza quelle che si confondono (0/O, 1/I/L, U)
const ABC = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const code = () => { let s = ""; while (s.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && s.length < 20) s += ABC[b % 30]; return s; };
const show = (c) => c.match(/.{4}/g).join("-");
const pass = async (p) => { const sale = rnd().slice(0, 22); return { sale, h: await sha(sale + "." + p) }; };
const right = async (u, p) => KEY.test(p || "") && eq(await sha(u.sale + "." + p), u.h);

// un tentativo in più per ogni chiave [nome, quanti, in quanti secondi]; false se uno dei limiti è superato
const who = (q) => { const a = q.headers.get("CF-Connecting-IP") || "-"; return a.includes(":") ? a.split(":").slice(0, 4).join(":") : a; };
async function brake(env, l) {
  const t = now(), ks = await Promise.all(l.map((x) => sha(x[0])));
  const r = await env.DB.batch([env.DB.prepare("DELETE FROM tentativi WHERE fine < ?").bind(t), ...l.map((x, i) => env.DB.prepare("INSERT INTO tentativi (k, n, fine) VALUES (?, 1, ?) ON CONFLICT (k) DO UPDATE SET n = n + 1 RETURNING n").bind(ks[i], t + x[2]))]);
  return { ok: l.every((x, i) => r[i + 1].results[0].n <= x[1]), undo: () => env.DB.batch(ks.map((k) => env.DB.prepare("UPDATE tentativi SET n = n - 1 WHERE k = ?").bind(k))) };
}
const tries = (q, chiave) => [["i|" + who(q), 30, 900], ["n|" + who(q) + "|" + chiave, 8, 900], ["u|" + chiave, 100, 3600]];

// nuova sessione; quella di prima in questo browser non serve più
async function open(q, env, uid, first = []) {
  const c = rnd(), old = read(q, SESS), l = [...first, env.DB.prepare("DELETE FROM sessioni WHERE scade < ?").bind(now()), env.DB.prepare("INSERT INTO sessioni (h, uid, scade) VALUES (?, ?, ?)").bind(await sha(c), uid, now() + LUNGA)];
  if (KEY.test(old)) l.push(env.DB.prepare("DELETE FROM sessioni WHERE h = ?").bind(await sha(old)));
  await env.DB.batch(l);
  return { "Set-Cookie": cookie(SESS, c, LUNGA) };
}
async function register(q, env, o) {
  if (!NAME.test(o.n || "") || !KEY.test(o.p || "")) return json({ e: "dati" }, 400);
  const ch = o.n.toLowerCase();
  if (await env.DB.prepare("SELECT 1 FROM utenti WHERE chiave = ?").bind(ch).first()) return json({ e: "nome" }, 409);
  if (!(await brake(env, [["r|" + who(q), 10, 3600]])).ok) return json({ e: "attesa" }, 403);
  const id = rnd().slice(0, 22), x = await pass(o.p), c = code();
  const r = await env.DB.prepare("INSERT INTO utenti (id, nome, chiave, sale, h, rec, creato) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (chiave) DO NOTHING").bind(id, o.n, ch, x.sale, x.h, await sha(c), now()).run();
  if (!r.meta.changes) return json({ e: "nome" }, 409);
  return json({ rec: show(c) }, 200, await open(q, env, id));
}
// stessa risposta se il nome non esiste o se la password è sbagliata
async function enter(q, env, o) {
  const ch = String(o.n || "").toLowerCase().slice(0, 40), b = await brake(env, tries(q, ch));
  if (!b.ok) return json({ e: "attesa" }, 403);
  const u = await env.DB.prepare("SELECT * FROM utenti WHERE chiave = ?").bind(ch).first();
  if (!u || !(await right(u, o.p))) return json({ e: "credenziali" }, 403);
  const h = await open(q, env, u.id); await b.undo();
  return json({}, 200, h);
}
// codice di recupero: password nuova, codice nuovo, chiuse le sessioni su tutti i dispositivi
async function recover(q, env, o) {
  const ch = String(o.n || "").toLowerCase().slice(0, 40), b = await brake(env, tries(q, ch));
  if (!b.ok) return json({ e: "attesa" }, 403);
  const u = await env.DB.prepare("SELECT * FROM utenti WHERE chiave = ?").bind(ch).first(), old = await sha(String(o.c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
  if (!u || !eq(old, u.rec)) return json({ e: "credenziali" }, 403);
  if (!KEY.test(o.p || "")) return json({ e: "dati" }, 400);
  const x = await pass(o.p), c = code();
  const r = await env.DB.prepare("UPDATE utenti SET sale = ?, h = ?, rec = ? WHERE id = ? AND rec = ?").bind(x.sale, x.h, await sha(c), u.id, old).run();
  if (!r.meta.changes) return json({ e: "credenziali" }, 403); // codice appena usato altrove
  const h = await open(q, env, u.id, [env.DB.prepare("DELETE FROM sessioni WHERE uid = ?").bind(u.id)]); await b.undo();
  return json({ rec: show(c) }, 200, h);
}
// password, codice nuovo ed eliminazione: sempre con la password di adesso (o.v)
async function guarded(q, env, s, p, o) {
  const b = await brake(env, tries(q, s.chiave));
  if (!b.ok) return json({ e: "attesa" }, 403);
  if (!(await right(s, o.v))) return json({ e: "credenziali" }, 403);
  await b.undo();
  if (p === "/api/elimina") {
    await env.DB.batch(["DELETE FROM sessioni WHERE uid = ?", "DELETE FROM dati WHERE uid = ?", "DELETE FROM utenti WHERE id = ?"].map((x) => env.DB.prepare(x).bind(s.id)));
    return json({}, 200, { "Set-Cookie": cookie(SESS, "", 0) });
  }
  if (p === "/api/codice") { const c = code(); await env.DB.prepare("UPDATE utenti SET rec = ? WHERE id = ?").bind(await sha(c), s.id).run(); return json({ rec: show(c) }); }
  if (!KEY.test(o.p || "")) return json({ e: "dati" }, 400);
  const x = await pass(o.p);
  await env.DB.batch([env.DB.prepare("UPDATE utenti SET sale = ?, h = ? WHERE id = ?").bind(x.sale, x.h, s.id), env.DB.prepare("DELETE FROM sessioni WHERE uid = ? AND h <> ?").bind(s.id, s.sh)]);
  return json({});
}

// ---- dati
async function load(env, s) {
  const { results } = await env.DB.prepare("SELECT k, j, v FROM dati WHERE uid = ?").bind(s.id).all(), d = {};
  results.forEach((x) => (d[x.k] = { j: x.j, v: x.v }));
  const h = {};
  if (s.scade < now() + LUNGA - 30 * DAY) { await env.DB.prepare("UPDATE sessioni SET scade = ? WHERE h = ?").bind(now() + LUNGA, s.sh).run(); h["Set-Cookie"] = cookie(SESS, s.c, LUNGA); }
  return json({ u: { uid: s.id, name: s.nome }, d }, 200, h);
}
// v = versione letta dalla pagina: se nel frattempo ha salvato un altro dispositivo non si scrive e il nome torna in "vecchi"
async function save(env, s, o) {
  // in un'altra scheda può essere entrato un altro account: la pagina dice di chi sono i dati, e se non è lui non si scrive
  if (o.u !== s.id) return json({ e: "accesso" }, 401);
  const ks = Object.keys(o.d || {});
  if (!ks.length || ks.some((k) => !KS.includes(k) || !o.d[k] || typeof o.d[k].j !== "string" || o.d[k].j.length > MAX || enc.encode(o.d[k].j).length > 1800000 || !Number.isInteger(o.d[k].v) || o.d[k].v < 0)) return json({ e: "dati" }, 400);
  try { ks.forEach((k) => { const v = JSON.parse(o.d[k].j); if (!v || typeof v !== "object") throw 0; }); } catch { return json({ e: "dati" }, 400); }
  // la sessione si ricontrolla dentro la scrittura: un account appena eliminato non può essere riscritto da un altro dispositivo
  const r = await env.DB.batch(ks.map((k) => {
    const { j, v } = o.d[k];
    return v ? env.DB.prepare("UPDATE dati SET j = ?, v = v + 1, t = ? WHERE uid = ? AND k = ? AND v = ?").bind(j, now(), s.id, k, v)
      : env.DB.prepare("INSERT INTO dati (uid, k, j, v, t) SELECT ?, ?, ?, 1, ? WHERE EXISTS (SELECT 1 FROM sessioni WHERE h = ?) ON CONFLICT (uid, k) DO NOTHING").bind(s.id, k, j, now(), s.sh);
  }));
  const v = {}, vecchi = [];
  ks.forEach((k, i) => (r[i].meta.changes ? (v[k] = o.d[k].v + 1) : vecchi.push(k)));
  return json({ v, vecchi });
}
async function api(q, env, u) {
  const p = u.pathname, m = q.method, free = { "/api/registra": register, "/api/entra": enter, "/api/recupera": recover };
  if (m === "GET" && p === "/api/dati") { const s = await session(q, env); return s ? load(env, s) : json({ e: "accesso" }, 401); }
  if (m !== "POST" || !(free[p] || ["/api/dati", "/api/esci", "/api/password", "/api/codice", "/api/elimina"].includes(p))) return json({ e: "indirizzo" }, 404);
  // le modifiche si accettano solo dalle pagine di questo sito
  if (q.headers.get("Origin") !== u.origin || !(q.headers.get("Content-Type") || "").startsWith("application/json")) return json({ e: "origine" }, 403);
  const t = await q.text();
  if (t.length > (p === "/api/dati" ? MAX * 3 + 1000 : 2000)) return json({ e: "grande" }, 413);
  let o; try { o = JSON.parse(t); } catch {}
  if (!o || typeof o !== "object") return json({ e: "dati" }, 400);
  for (const k of ["n", "p", "v", "c"]) if (o[k] !== undefined && typeof o[k] !== "string") return json({ e: "dati" }, 400);
  if (free[p]) return free[p](q, env, o);
  const s = await session(q, env);
  if (!s) return json({ e: "accesso" }, 401);
  if (p === "/api/dati") return save(env, s, o);
  if (p !== "/api/esci") return guarded(q, env, s, p, o);
  await env.DB.prepare("DELETE FROM sessioni WHERE h = ?").bind(s.sh).run();
  return json({}, 200, { "Set-Cookie": cookie(SESS, "", 0) });
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url);
    if (!u.pathname.startsWith("/api/")) return env.ASSETS.fetch(q);
    try { return await api(q, env, u); } catch (e) {
      const t = String((e && e.message) || e); console.error(t);
      return /limit|exceeded|quota/i.test(t) ? json({ e: "limite" }, 429) : json({ e: "server" }, 503);
    }
  },
};
