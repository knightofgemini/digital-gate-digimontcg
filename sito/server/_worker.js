// Account del sito su Cloudflare Pages: accesso con Google e salvataggio di collezione, preferite e mazzi nel database D1.
// Passano di qui solo gli indirizzi /api/* (_routes.json); il resto del sito sono file e non consuma richieste.
// Impostazioni (cloudflare.yml): DB = database D1, GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET = segreti. GOOGLE_PROVA solo nelle prove.
// Regole: l'utente si ricava SEMPRE dalla sessione, mai da quello che manda la pagina; ogni query filtra per uid.
const SESS = "__Host-dg-s", GIRO = "__Host-dg-g", DAY = 86400, LUNGA = 180 * DAY, KS = ["qty", "fav", "decks"], MAX = 900000;
const enc = new TextEncoder(), now = () => Math.floor(Date.now() / 1000);
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rnd = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (s) => b64(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const cookie = (n, v, age) => n + "=" + v + "; Path=/; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Lax";
const read = (q, n) => { for (const x of (q.headers.get("Cookie") || "").split(/;\s*/)) if (x.startsWith(n + "=")) return x.slice(n.length + 1); return ""; };
const BASE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { ...BASE, "Content-Type": "application/json", ...h } });

const google = (env) => (env.GOOGLE_PROVA ? { auth: env.GOOGLE_PROVA + "/auth", token: env.GOOGLE_PROVA + "/token" } : { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token" });

async function session(q, env) {
  const c = read(q, SESS);
  if (!/^[\w-]{43}$/.test(c)) return null;
  const h = await sha(c), s = await env.DB.prepare("SELECT s.h, s.scade, s.conf, u.id, u.sub, u.nome, u.mail FROM sessioni s JOIN utenti u ON u.id = s.uid WHERE s.h = ? AND s.scade > ?").bind(h, now()).first();
  return s ? { ...s, c } : null;
}

// ---- accesso: pagina di Google in una finestra, ritorno su /api/google
async function enter(q, env, u) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return end(u, "errore");
  const state = rnd(), ver = rnd(), nonce = rnd(), how = u.searchParams.get("come");
  const mode = (u.searchParams.get("conferma") ? "c" : "a") + (how === "pagina" ? "p" : "f");
  const g = new URL(google(env).auth);
  for (const [k, v] of Object.entries({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: u.origin + "/api/google", response_type: "code", scope: "openid email profile", state, nonce, code_challenge: await sha(ver), code_challenge_method: "S256", prompt: "select_account", hl: "it" })) g.searchParams.set(k, v);
  return new Response(null, { status: 302, headers: { ...BASE, Location: g.href, "Set-Cookie": cookie(GIRO, [state, ver, nonce, mode].join("."), 600) } });
}
// la finestra avvisa la pagina e si chiude; se l'accesso è nella pagina stessa (telefono con il sito sulla schermata Home) si torna ad Account
function end(u, esito, mode = "af", set = []) {
  const h = new Headers({ ...BASE, "Set-Cookie": cookie(GIRO, "", 0) });
  set.forEach((s) => h.append("Set-Cookie", s));
  if (mode[1] === "p") { h.set("Location", u.origin + "/account?accesso=" + esito); return new Response(null, { status: 302, headers: h }); }
  const n = rnd();
  h.set("Content-Type", "text/html; charset=utf-8");
  h.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" + n + "'; frame-ancestors 'none'");
  const t = { ok: "Accesso riuscito", confermato: "Identità confermata", altro: "Hai scelto un altro account Google", annullato: "Accesso annullato" }[esito] || "Accesso non riuscito";
  return new Response('<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Digital Gate</title><style>body{font:16px system-ui;background:#0b1220;color:#eaf0fa;display:grid;place-items:center;height:100vh;margin:0;text-align:center}a{color:#ff9a3c}</style><div><p>' + t + '</p><p><a href="/account">Torna a Digital Gate</a></p></div><script nonce="' + n + '">try{const b=new BroadcastChannel("dg-accesso");b.postMessage(' + JSON.stringify(esito) + ')}catch(e){}setTimeout(()=>close(),150)</script></html>', { headers: h });
}
async function back(q, env, u) {
  const [state, ver, nonce, mode] = read(q, GIRO).split("."), code = u.searchParams.get("code");
  if (!state || !mode || u.searchParams.get("state") !== state) return end(u, "errore");
  if (!code) return end(u, u.searchParams.get("error") === "access_denied" ? "annullato" : "errore", mode);
  const r = await fetch(google(env).token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: u.origin + "/api/google", grant_type: "authorization_code", code_verifier: ver }) });
  if (!r.ok) { console.log("google token", r.status, (await r.text()).slice(0, 200)); return end(u, "errore", mode); }
  // il documento d'identità arriva direttamente da Google su connessione protetta: si controllano destinatario, origine, scadenza e nonce
  let p;
  try { p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob((await r.json()).id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))); } catch { return end(u, "errore", mode); }
  if (p.aud !== env.GOOGLE_CLIENT_ID || !["https://accounts.google.com", "accounts.google.com"].includes(p.iss) || !(p.exp > now()) || p.nonce !== nonce || !p.sub) return end(u, "errore", mode);
  const s = await session(q, env), sub = String(p.sub);
  if (mode[0] === "c") {
    if (!s || s.sub !== sub) return end(u, "altro", mode);
    await env.DB.prepare("UPDATE sessioni SET conf = ? WHERE h = ?").bind(now(), s.h).run();
    return end(u, "confermato", mode);
  }
  const nome = String(p.name || "").slice(0, 80), mail = String(p.email || "").slice(0, 200), c = rnd();
  const w = await env.DB.prepare("INSERT INTO utenti (id, sub, nome, mail, creato) VALUES (?, ?, ?, ?, ?) ON CONFLICT (sub) DO UPDATE SET nome = excluded.nome, mail = excluded.mail RETURNING id").bind(rnd().slice(0, 22), sub, nome, mail, now()).first();
  const l = [env.DB.prepare("DELETE FROM sessioni WHERE uid = ? AND scade < ?").bind(w.id, now()), env.DB.prepare("INSERT INTO sessioni (h, uid, scade) VALUES (?, ?, ?)").bind(await sha(c), w.id, now() + LUNGA)];
  if (s) l.push(env.DB.prepare("DELETE FROM sessioni WHERE h = ?").bind(s.h)); // la sessione di prima in questo browser non serve più
  await env.DB.batch(l);
  return end(u, "ok", mode, [cookie(SESS, c, LUNGA)]);
}

// ---- dati
async function load(env, s) {
  const { results } = await env.DB.prepare("SELECT k, j, v FROM dati WHERE uid = ?").bind(s.id).all(), d = {};
  results.forEach((x) => (d[x.k] = { j: x.j, v: x.v }));
  const h = {};
  if (s.scade < now() + LUNGA - 30 * DAY) { await env.DB.prepare("UPDATE sessioni SET scade = ? WHERE h = ?").bind(now() + LUNGA, s.h).run(); h["Set-Cookie"] = cookie(SESS, s.c, LUNGA); }
  return json({ u: { uid: s.id, name: s.nome, mail: s.mail }, d }, 200, h);
}
// v = versione letta dalla pagina: se nel frattempo ha salvato un altro dispositivo non si scrive e il nome torna in "vecchi"
async function save(q, env, s) {
  const t = await q.text();
  if (t.length > MAX * 3 + 1000) return json({ e: "grande" }, 413);
  let o; try { o = JSON.parse(t); } catch { return json({ e: "dati" }, 400); }
  // in un'altra scheda può essere entrato un altro account: la pagina dice di chi sono i dati, e se non è lui non si scrive
  if (!o || o.u !== s.id) return json({ e: "accesso" }, 401);
  const ks = Object.keys(o.d || {});
  if (!ks.length || ks.some((k) => !KS.includes(k) || !o.d[k] || typeof o.d[k].j !== "string" || o.d[k].j.length > MAX || enc.encode(o.d[k].j).length > 1800000 || !Number.isInteger(o.d[k].v) || o.d[k].v < 0)) return json({ e: "dati" }, 400);
  try { ks.forEach((k) => { const v = JSON.parse(o.d[k].j); if (!v || typeof v !== "object") throw 0; }); } catch { return json({ e: "dati" }, 400); }
  // la sessione si ricontrolla dentro la scrittura: un account appena eliminato non può essere riscritto da un altro dispositivo
  const r = await env.DB.batch(ks.map((k) => {
    const { j, v } = o.d[k];
    return v ? env.DB.prepare("UPDATE dati SET j = ?, v = v + 1, t = ? WHERE uid = ? AND k = ? AND v = ?").bind(j, now(), s.id, k, v)
      : env.DB.prepare("INSERT INTO dati (uid, k, j, v, t) SELECT ?, ?, ?, 1, ? WHERE EXISTS (SELECT 1 FROM sessioni WHERE h = ?) ON CONFLICT (uid, k) DO NOTHING").bind(s.id, k, j, now(), s.h);
  }));
  const v = {}, vecchi = [];
  ks.forEach((k, i) => (r[i].meta.changes ? (v[k] = o.d[k].v + 1) : vecchi.push(k)));
  return json({ v, vecchi });
}
async function remove(env, s) {
  if (s.conf < now() - 300) return json({ e: "conferma" }, 403);
  await env.DB.batch(["DELETE FROM sessioni WHERE uid = ?", "DELETE FROM dati WHERE uid = ?", "DELETE FROM utenti WHERE id = ?"].map((x) => env.DB.prepare(x).bind(s.id)));
  return json({}, 200, { "Set-Cookie": cookie(SESS, "", 0) });
}

async function api(q, env, u) {
  const p = u.pathname, m = q.method;
  if (m === "GET" && p === "/api/entra") return enter(q, env, u);
  if (m === "GET" && p === "/api/google") return back(q, env, u);
  const get = m === "GET" && p === "/api/dati", post = m === "POST" && ["/api/dati", "/api/esci", "/api/elimina"].includes(p);
  if (!get && !post) return json({ e: "indirizzo" }, 404);
  // le modifiche si accettano solo dalle pagine di questo sito
  if (post && (q.headers.get("Origin") !== u.origin || !(q.headers.get("Content-Type") || "").startsWith("application/json"))) return json({ e: "origine" }, 403);
  const s = await session(q, env);
  if (!s) return json({ e: "accesso" }, 401);
  if (get) return load(env, s);
  if (p === "/api/dati") return save(q, env, s);
  if (p === "/api/elimina") return remove(env, s);
  await env.DB.prepare("DELETE FROM sessioni WHERE h = ?").bind(s.h).run();
  return json({}, 200, { "Set-Cookie": cookie(SESS, "", 0) });
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url);
    if (!u.pathname.startsWith("/api/")) return env.ASSETS.fetch(q);
    try { return await api(q, env, u); } catch (e) {
      const t = String((e && e.message) || e); console.error(t);
      if (u.pathname === "/api/google") return end(u, "errore", read(q, GIRO).split(".")[3] || "af");
      return /limit|exceeded|quota/i.test(t) ? json({ e: "limite" }, 429) : json({ e: "server" }, 503);
    }
  },
};
