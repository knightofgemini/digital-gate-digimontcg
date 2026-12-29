// Account del sito su Cloudflare Pages: nome utente e password oppure Google, e salvataggio di collezione, preferite e mazzi nel database D1.
// Passano di qui solo gli indirizzi /api/* (_routes.json); il resto del sito sono file e non consuma richieste.
// Impostazioni (cloudflare.yml): DB = database D1, GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET = segreti (senza, l'accesso con Google risponde
// "errore"). GOOGLE_PROVA solo nelle prove. Chi dimentica la password usa il codice di recupero.
// Password: il browser manda "p" = PBKDF2 con 600.000 giri (sito/src/cloudKey.ts), perché il piano gratuito dà 10 ms di calcolo a
// richiesta; qui se ne salva solo l'impronta con un sale diverso per ognuno. La password vera non arriva mai al server.
// Regole: l'utente si ricava SEMPRE dalla sessione, mai da quello che manda la pagina; ogni query filtra per uid.
const SESS = "__Host-dg-s", GIRO = "__Host-dg-g", DAY = 86400, LUNGA = 180 * DAY, KS = ["qty", "fav", "decks"], MAX = 900000;
const enc = new TextEncoder(), now = () => Math.floor(Date.now() / 1000);
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rnd = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (s) => b64(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const eq = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return !d; };
const cookie = (n, v, age) => n + "=" + v + "; Path=/; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Lax";
const read = (q, n) => { for (const x of (q.headers.get("Cookie") || "").split(/;\s*/)) if (x.startsWith(n + "=")) return x.slice(n.length + 1); return ""; };
const BASE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { ...BASE, "Content-Type": "application/json", ...h } });

// sito: cookie che la pagina non legge. App: lo stesso codice nell'intestazione Authorization (mai tutti e due)
const bearer = (q) => { const m = /^Bearer ([\w-]{43})$/.exec(q.headers.get("Authorization") || ""); return m ? m[1] : ""; };
async function session(q, env) {
  const app = bearer(q), c = app || read(q, SESS);
  if (!/^[\w-]{43}$/.test(c)) return null;
  const h = await sha(c), s = await env.DB.prepare("SELECT s.h AS sh, s.scade, u.*, g.sub AS gsub, g.mail AS gmail, a.nome AS pub, a.auto, c.v AS cond FROM sessioni s JOIN utenti u ON u.id = s.uid LEFT JOIN google g ON g.uid = u.id LEFT JOIN autori a ON a.uid = u.id LEFT JOIN accettate c ON c.uid = u.id WHERE s.h = ? AND s.scade > ?").bind(h, now()).first();
  return s ? { ...s, c, app: !!app } : null;
}

// ---- accesso
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/, KEY = /^[\w-]{43}$/;
// codice di recupero: 100 bit in 20 lettere e cifre senza quelle che si confondono (0/O, 1/I/L, U)
const ABC = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const code = () => { let s = ""; while (s.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && s.length < 20) s += ABC[b % 30]; return s; };
const show = (c) => c.match(/.{4}/g).join("-");
const pass = async (p) => { const sale = rnd().slice(0, 22); return { sale, h: await sha(sale + "." + p) }; };
// chi è entrato solo con Google non ha password: h e rec sono vuoti e non corrispondono a niente
const right = async (u, p) => !!u.h && KEY.test(p || "") && eq(await sha(u.sale + "." + p), u.h);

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
  if (await env.DB.prepare("SELECT 1 FROM utenti WHERE chiave = ?1 UNION ALL SELECT 1 FROM autori WHERE chiave = ?1").bind(ch).first()) return json({ e: "nome" }, 409);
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
  if (!u || !u.rec || !eq(old, u.rec)) return json({ e: "credenziali" }, 403);
  if (!KEY.test(o.p || "")) return json({ e: "dati" }, 400);
  const x = await pass(o.p), c = code();
  const r = await env.DB.prepare("UPDATE utenti SET sale = ?, h = ?, rec = ? WHERE id = ? AND rec = ?").bind(x.sale, x.h, await sha(c), u.id, old).run();
  if (!r.meta.changes) return json({ e: "credenziali" }, 403); // codice appena usato altrove
  const h = await open(q, env, u.id, [env.DB.prepare("DELETE FROM sessioni WHERE uid = ?").bind(u.id)]); await b.undo();
  return json({ rec: show(c) }, 200, h);
}
// conferme che durano pochi minuti e valgono per una sessione sola: "l" = può collegare Google (ha dato la password), "c" = Google ha
// confermato chi è (per eliminare un account senza password)
const grant = async (env, s, cosa, sec) => env.DB.batch([env.DB.prepare("DELETE FROM conferme WHERE fine < ?").bind(now()), env.DB.prepare("INSERT INTO conferme (k, fine) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET fine = excluded.fine").bind(await sha(cosa + "|" + s.sh), now() + sec)]);
const granted = async (env, s, cosa) => !!(await env.DB.prepare("DELETE FROM conferme WHERE k = ? AND fine > ?").bind(await sha(cosa + "|" + s.sh), now()).run()).meta.changes;
// password, codice nuovo, Google ed eliminazione: sempre con la password di adesso (o.v)
async function guarded(q, env, s, p, o) {
  if (!s.h) { if (p !== "/api/elimina" || !(await granted(env, s, "c"))) return json({ e: "conferma" }, 403); }
  else {
    const b = await brake(env, tries(q, s.chiave));
    if (!b.ok) return json({ e: "attesa" }, 403);
    if (!(await right(s, o.v))) return json({ e: "credenziali" }, 403);
    await b.undo();
  }
  if (p === "/api/collega") { await grant(env, s, "l", 600); return json({}); }
  if (p === "/api/scollega") { await env.DB.prepare("DELETE FROM google WHERE uid = ?").bind(s.id).run(); return json({}); }
  if (p === "/api/elimina") {
    await env.DB.batch(["DELETE FROM sessioni WHERE uid = ?", "DELETE FROM dati WHERE uid = ?", "DELETE FROM google WHERE uid = ?", "DELETE FROM segnalazioni WHERE id IN (SELECT id FROM pubblici WHERE uid = ?)", "DELETE FROM segnalazioni WHERE uid = ?", "DELETE FROM segnalati WHERE uid = ?", "DELETE FROM segnalati WHERE di = ?", "DELETE FROM bloccati WHERE uid = ?", "DELETE FROM bloccati WHERE di = ?", "DELETE FROM accettate WHERE uid = ?", "DELETE FROM pubblici WHERE uid = ?", "DELETE FROM autori WHERE uid = ?", "DELETE FROM utenti WHERE id = ?"].map((x) => env.DB.prepare(x).bind(s.id)));
    return json({}, 200, { "Set-Cookie": cookie(SESS, "", 0) });
  }
  if (p === "/api/codice") { const c = code(); await env.DB.prepare("UPDATE utenti SET rec = ? WHERE id = ?").bind(await sha(c), s.id).run(); return json({ rec: show(c) }); }
  if (!KEY.test(o.p || "")) return json({ e: "dati" }, 400);
  const x = await pass(o.p);
  await env.DB.batch([env.DB.prepare("UPDATE utenti SET sale = ?, h = ? WHERE id = ?").bind(x.sale, x.h, s.id), env.DB.prepare("DELETE FROM sessioni WHERE uid = ? AND h <> ?").bind(s.id, s.sh)]);
  return json({});
}

// ---- accesso con Google: la sua pagina in una finestra, ritorno su /api/google. modo = scopo (a accesso, l collegamento, c conferma)
// + dove (f finestra, p nella pagina stessa)
const google = (env) => (env.GOOGLE_PROVA ? { auth: env.GOOGLE_PROVA + "/auth", token: env.GOOGLE_PROVA + "/token" } : { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token" });
// scopo "app" (m): accesso chiesto dall'app nel browser; si torna nell'app con un codice (consegna) e il browser resta dentro
// mp = APK, mg = versione Play Store, che ha collegamenti suoi (rn/scripts/play.js)
const APP = { mp: "digitalgate://accesso?", mg: "app.digitalgate://accesso?" }, MODE = /^([alc][fp]|m[pg])$/;
async function toGoogle(env, u) {
  const sfida = u.searchParams.get("s") || "", stato = u.searchParams.get("stato") || "", app = u.searchParams.get("scopo") === "app";
  if (app && (!KEY.test(sfida) || !KEY.test(stato))) return end(u, "errore", "af");
  const mode = app ? (u.searchParams.get("da") === "play" ? "mg" : "mp") : ({ collega: "l", conferma: "c" }[u.searchParams.get("scopo")] || "a") + (u.searchParams.get("come") === "pagina" ? "p" : "f");
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return end(u, "errore", mode, {}, stato);
  const state = rnd(), ver = rnd(), nonce = rnd(), g = new URL(google(env).auth);
  for (const [k, v] of Object.entries({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: u.origin + "/api/google", response_type: "code", scope: "openid email profile", state, nonce, code_challenge: await sha(ver), code_challenge_method: "S256", prompt: "select_account", hl: u.en ? "en" : "it" })) g.searchParams.set(k, v);
  return new Response(null, { status: 302, headers: { ...BASE, Location: g.href, "Set-Cookie": cookie(GIRO, [state, ver, nonce, mode, ...(app ? [sfida, stato] : [])].join("."), 600) } });
}
// la finestra avvisa la pagina e si chiude; se l'accesso è nella pagina stessa (sito sulla schermata Home) si torna ad Account
const ESITI = { ok: "Accesso effettuato", collegato: "Google collegato", confermato: "Identità confermata", altro: "Account Google diverso", occupato: "Account Google già in uso", attesa: "Troppi tentativi. Riprovare più tardi.", annullato: "Accesso annullato", errore: "Accesso non riuscito" };
const ESITI_EN = { ok: "Signed in", collegato: "Google linked", confermato: "Identity confirmed", altro: "Different Google account", occupato: "Google account already in use", attesa: "Too many attempts. Try again later.", annullato: "Sign-in canceled", errore: "Sign-in failed" };
function end(u, esito, mode, set = {}, stato = "", codice = "") {
  const h = new Headers({ ...BASE, "Set-Cookie": cookie(GIRO, "", 0) });
  if (set["Set-Cookie"]) h.append("Set-Cookie", set["Set-Cookie"]);
  if (mode[1] === "p" && !APP[mode]) { h.set("Location", u.origin + "/account?accesso=" + esito); return new Response(null, { status: 302, headers: h }); }
  const n = rnd();
  h.set("Content-Type", "text/html; charset=utf-8");
  const app = !!APP[mode], to = app ? APP[mode] + (codice ? "codice=" + codice : "esito=" + esito) + "&stato=" + stato : "/account";
  h.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" + n + "'; frame-ancestors 'none'");
  return new Response('<!doctype html><html lang="' + (u.en ? "en" : "it") + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Digital Gate</title><style>.b{display:inline-block;margin-top:8px;padding:14px 26px;border-radius:10px;background:#ff7d3c;color:#0b1120;font-weight:600;text-decoration:none}body{font:16px system-ui;background:#0b1120;color:#e8edf7;display:grid;place-items:center;height:100vh;margin:0;text-align:center}a{color:#ff7d3c}</style><div><p>' + (u.en ? ESITI_EN : ESITI)[esito] + '</p><p><a href="' + to + '"' + (app ? ' class="b"' : "") + '>' + (u.en ? (app ? "Back to the app" : "Back to Digital Gate") : app ? "Torna nell'app" : "Torna a Digital Gate") + '</a></p></div><script nonce="' + n + '">' + (app ? (codice ? 'try{localStorage.setItem("dg-account","1")}catch(e){};' : "") + "location.replace(" + JSON.stringify(to) + ")" : 'try{new BroadcastChannel("dg-accesso").postMessage(' + JSON.stringify(esito) + ')}catch(e){}setTimeout(()=>close(),150)') + '</script></html>', { headers: h });
}
async function fromGoogle(q, env, u) {
  const [state, ver, nonce, mode, sfida, stato] = read(q, GIRO).split("."), code = u.searchParams.get("code");
  if (!state || !MODE.test(mode || "") || !eq(u.searchParams.get("state") || "", state)) return end(u, "errore", "af");
  if (!code) return end(u, u.searchParams.get("error") === "access_denied" ? "annullato" : "errore", mode, {}, stato);
  const r = await fetch(google(env).token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: u.origin + "/api/google", grant_type: "authorization_code", code_verifier: ver }) });
  if (!r.ok) { console.log("google token", r.status); return end(u, "errore", mode, {}, stato); }
  // il documento d'identità arriva direttamente da Google su connessione protetta: si controllano destinatario, origine, scadenza e nonce
  let p;
  try { p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob((await r.json()).id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))); } catch { return end(u, "errore", mode, {}, stato); }
  if (!p || p.aud !== env.GOOGLE_CLIENT_ID || !["https://accounts.google.com", "accounts.google.com"].includes(p.iss) || !(p.exp > now()) || p.nonce !== nonce || !p.sub) return end(u, "errore", mode, {}, stato);
  const sub = String(p.sub), mail = String(p.email || "").slice(0, 200), nome = String(p.name || p.email || "Account").trim().slice(0, 60) || "Account";
  const find = () => env.DB.prepare("SELECT g.uid, u.h FROM google g JOIN utenti u ON u.id = g.uid WHERE g.sub = ?").bind(sub).first();
  if (mode[0] !== "a" && !APP[mode]) {
    const s = await session(q, env);
    if (!s) return end(u, "errore", mode);
    if (mode[0] === "c") { if (s.gsub !== sub) return end(u, "altro", mode); await grant(env, s, "c", 300); return end(u, "confermato", mode); }
    if (!(await granted(env, s, "l"))) return end(u, "errore", mode);
    await env.DB.prepare("INSERT INTO google (sub, uid, mail) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(sub, s.id, mail).run();
    const x = await find();
    return end(u, x && x.uid === s.id ? "collegato" : "occupato", mode);
  }
  let x = await find();
  if (x) {
    const l = [env.DB.prepare("UPDATE google SET mail = ? WHERE sub = ?").bind(mail, sub)];
    if (!x.h) l.push(env.DB.prepare("UPDATE utenti SET nome = ? WHERE id = ?").bind(nome, x.uid)); // chi ha un nome utente tiene il suo
    await env.DB.batch(l);
  } else {
    if (!(await brake(env, [["r|" + who(q), 10, 3600]])).ok) return end(u, "attesa", mode, {}, stato);
    // "g:" non può stare in un nome utente: la chiave non si scontra con nessuno. Le due righe entrano insieme o nessuna
    const id = rnd().slice(0, 22);
    try { await env.DB.batch([env.DB.prepare("INSERT INTO utenti (id, nome, chiave, sale, h, rec, creato) VALUES (?, ?, ?, '', '', '', ?)").bind(id, nome, "g:" + id, now()), env.DB.prepare("INSERT INTO google (sub, uid, mail) VALUES (?, ?, ?)").bind(sub, id, mail)]); x = { uid: id }; }
    catch (e) { x = await find(); if (!x) throw e; } // due finestre insieme: l'altra è arrivata prima
  }
  return APP[mode] ? end(u, "ok", mode, await open(q, env, x.uid), stato, await ticket(env, x.uid, sfida)) : end(u, "ok", mode, await open(q, env, x.uid));
}

// ---- accesso dell'app: si entra nella pagina del sito aperta nel browser, che consegna all'app un codice da usare una volta entro 2 minuti.
// L'app ha mandato prima una sfida (impronta di un segreto che resta nel telefono): chi intercettasse il codice non saprebbe usarlo
async function handOver(env, s, o) {
  if (s.app) return json({ e: "origine" }, 403);
  if (!KEY.test(o.s || "")) return json({ e: "dati" }, 400);
  return json({ c: await ticket(env, s.id, o.s) });
}
async function ticket(env, uid, sfida) {
  const c = rnd();
  await env.DB.batch([env.DB.prepare("DELETE FROM consegne WHERE fine < ?").bind(now()), env.DB.prepare("INSERT INTO consegne (k, uid, sfida, fine) VALUES (?, ?, ?, ?)").bind(await sha(c), uid, sfida, now() + 120)]);
  return c;
}
async function takeOver(q, env, o) {
  if (!KEY.test(o.c || "") || !KEY.test(o.v || "")) return json({ e: "dati" }, 400);
  const x = await env.DB.prepare("DELETE FROM consegne WHERE k = ? RETURNING uid, sfida, fine").bind(await sha(o.c)).first();
  if (!x || x.fine <= now() || !eq(await sha(o.v), x.sfida)) return json({ e: "credenziali" }, 403);
  const c = rnd();
  await env.DB.batch([env.DB.prepare("DELETE FROM sessioni WHERE scade < ?").bind(now()), env.DB.prepare("INSERT INTO sessioni (h, uid, scade) SELECT ?, id, ? FROM utenti WHERE id = ?").bind(await sha(c), now() + LUNGA, x.uid)]);
  return json({ s: c });
}

// ---- dati
async function load(env, s) {
  if (!s.pub) s.pub = await alias(env, s);
  const { results } = await env.DB.prepare("SELECT k, j, v FROM dati WHERE uid = ?").bind(s.id).all(), d = {};
  results.forEach((x) => (d[x.k] = { j: x.j, v: x.v }));
  const h = {};
  if (s.scade < now() + LUNGA - 30 * DAY) { await env.DB.prepare("UPDATE sessioni SET scade = ? WHERE h = ?").bind(now() + LUNGA, s.sh).run(); if (!s.app) h["Set-Cookie"] = cookie(SESS, s.c, LUNGA); }
  return json({ u: { uid: s.id, name: s.nome, pw: !!s.h, g: s.gsub ? s.gmail || "Google" : "", pub: s.pub, auto: s.auto == null ? null : !!s.auto, cond: s.cond >= COND, bl: await blocked(env, s), via: !!(await env.DB.prepare("SELECT 1 FROM segnalati WHERE di = ? GROUP BY di HAVING COUNT(*) >= " + SEGNALI).bind(s.id).first()) }, d, ora: Date.now() }, 200, h);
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

// ---- mazzi pubblicati (29 dicembre 2026): si leggono senza accesso, si pubblicano (da soli, se l'utente non dice di no) e si segnalano solo con un account.
// Escono solo nome del mazzo, nome pubblico, lista e data: mai uid, nome utente o nome di Google
const LISTA = /^[A-Z]{1,3}\d{0,2}-\d{2,3}(_[A-Z0-9]{1,8})?x[1-9]\d?(\.[A-Z]{1,3}\d{0,2}-\d{2,3}(_[A-Z0-9]{1,8})?x[1-9]\d?){0,59}$/, VERS = /^([A-Z]{1,3}\d{0,2}-\d{2,3}(_[A-Z0-9]{1,8})?)?$/;
// nome pubblico (scelta dell'utente, 29 dicembre 2026): chi si è registrato con un nome utente ha quello; chi entra solo con Google lo sceglie
// (pub vuoto = da chiedere), perché quello di Google è il nome vero e non deve uscire
async function alias(env, s) {
  if (!s.h) return "";
  await env.DB.prepare("INSERT INTO autori (uid, nome, chiave) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM sessioni WHERE h = ?) ON CONFLICT DO NOTHING").bind(s.id, s.nome, s.chiave, s.sh).run();
  const x = await env.DB.prepare("SELECT nome FROM autori WHERE uid = ?").bind(s.id).first(); // anche se un altro dispositivo è arrivato prima
  return x ? x.nome : "";
}
// nome pubblico e scelta sulla pubblicazione automatica
async function profile(q, env, s, o) {
  const l = [];
  if (o.a !== undefined) {
    if (typeof o.a !== "string" || !NAME.test(o.a)) return json({ e: "autore" }, 400);
    const ch = o.a.toLowerCase();
    if (await env.DB.prepare("SELECT 1 FROM utenti WHERE chiave = ?1 AND id <> ?2 UNION ALL SELECT 1 FROM autori WHERE chiave = ?1 AND uid <> ?2").bind(ch, s.id).first()) return json({ e: "nome" }, 409);
    if (!(await brake(env, [["a|" + s.id, 20, DAY]])).ok) return json({ e: "attesa" }, 403);
    l.push(env.DB.prepare("INSERT INTO autori (uid, nome, chiave) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM sessioni WHERE h = ?) ON CONFLICT (uid) DO UPDATE SET nome = excluded.nome, chiave = excluded.chiave").bind(s.id, o.a, ch, s.sh));
  }
  if (o.auto !== undefined) {
    if (typeof o.auto !== "boolean") return json({ e: "dati" }, 400); 
    l.push(env.DB.prepare("UPDATE autori SET auto = ? WHERE uid = ?").bind(o.auto ? 1 : 0, s.id));
    // dire di no toglie subito tutto, senza aspettare i dispositivi (i mazzi nascosti dalle segnalazioni restano segnati)
    if (!o.auto) l.push(env.DB.prepare("DELETE FROM segnalazioni WHERE id IN (SELECT id FROM pubblici WHERE uid = ? AND via = 0)").bind(s.id), env.DB.prepare("DELETE FROM pubblici WHERE uid = ? AND via = 0").bind(s.id));
  }
  // condizioni d'uso: senza, non si pubblica niente (regola di Google Play per i contenuti degli utenti)
  if (o.cond !== undefined) {
    if (o.cond !== COND) return json({ e: "dati" }, 400);
    l.push(env.DB.prepare("INSERT INTO accettate (uid, v, t) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM sessioni WHERE h = ?) ON CONFLICT (uid) DO UPDATE SET v = excluded.v, t = excluded.t").bind(s.id, COND, now(), s.sh));
  }
  if (!l.length) return json({ e: "dati" }, 400);
  if (!s.pub) s.pub = await alias(env, s);
  if (!s.pub && o.a === undefined) return json({ e: "autore" }, 400);
  try { await env.DB.batch(l); } catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return json({ e: "nome" }, 409); throw e; }
  const x = await env.DB.prepare("SELECT nome, auto FROM autori WHERE uid = ?").bind(s.id).first();
  return x ? json({ pub: x.nome, auto: x.auto == null ? null : !!x.auto, cond: s.cond >= COND || o.cond === COND }) : json({ e: "accesso" }, 401);
}
// COND = versione delle condizioni d'uso (pagina /terms, desk/account.tsx): alzarla le fa accettare di nuovo
const COND = 1, QUANTI = 24, SEGNALI = 3, PUB = "SELECT p.id, p.nome AS n, a.nome AS a, p.l, p.cop AS c, p.t, p.uid AS u FROM pubblici p JOIN autori a ON a.uid = p.uid WHERE p.via = 0 AND p.uid NOT IN (SELECT di FROM segnalati GROUP BY di HAVING COUNT(*) >= " + SEGNALI + ")";
// codice pubblico di un autore, per bloccarlo: dall'uid non si torna indietro e resta uguale se cambia nome
const author = async (uid) => (await sha("autore|" + uid)).slice(0, 14), out = async ({ u, ...x }) => ({ ...x, k: await author(u) });
async function blocked(env, s) {
  const { results } = await env.DB.prepare("SELECT b.di, a.nome AS n FROM bloccati b JOIN autori a ON a.uid = b.di WHERE b.uid = ? ORDER BY a.chiave").bind(s.id).all();
  return Promise.all(results.map(async (x) => ({ k: await author(x.di), n: x.n })));
}
// si blocca dal mazzo (id), si sblocca dal codice dell'autore (k)
async function block(q, env, s, o) {
  if (typeof o.id !== "string") return json({ e: "dati" }, 400);
  if (!(await brake(env, [["b|" + s.id, 100, DAY]])).ok) return json({ e: "attesa" }, 403);
  await env.DB.prepare("INSERT INTO bloccati (uid, di) SELECT ?1, uid FROM pubblici WHERE id = ?2 AND uid <> ?1 AND EXISTS (SELECT 1 FROM sessioni WHERE h = ?3) ON CONFLICT DO NOTHING").bind(s.id, o.id, s.sh).run();
  return json({ bl: await blocked(env, s) });
}
async function unblock(q, env, s, o) {
  if (typeof o.k !== "string") return json({ e: "dati" }, 400);
  const { results } = await env.DB.prepare("SELECT di FROM bloccati WHERE uid = ?").bind(s.id).all();
  for (const { di } of results) if ((await author(di)) === o.k) await env.DB.prepare("DELETE FROM bloccati WHERE uid = ? AND di = ?").bind(s.id, di).run();
  return json({ bl: await blocked(env, s) });
}
const CORTA = { "Cache-Control": "public, max-age=30" };
async function decks(env, u) {
  const p = +u.searchParams.get("prima") || 0;
  const { results } = await env.DB.prepare(PUB + (p > 0 ? " AND p.t < ?1" : "") + " ORDER BY p.t DESC LIMIT " + QUANTI).bind(...(p > 0 ? [p] : [])).all();
  return json({ m: await Promise.all(results.map(out)), altri: results.length === QUANTI }, 200, CORTA);
}
async function deck(env, u) {
  const x = await env.DB.prepare(PUB + " AND p.id = ?").bind(u.searchParams.get("id") || "").first();
  return x ? json(await out(x), 200, CORTA) : json({ e: "mazzo" }, 404);
}
// i mazzi pubblicati da chi chiede, per codice del mazzo nell'account; x = nascosto dalle segnalazioni
async function mine(env, s) {
  const { results } = await env.DB.prepare("SELECT did, id, nome AS n, l, cop AS c, g, via AS x FROM pubblici WHERE uid = ?").bind(s.id).all();
  return json({ m: Object.fromEntries(results.map(({ did, ...x }) => [did, x])) });
}
// pubblica o aggiorna: la fa l'app o il sito da sé quando un mazzo completo cambia, ma solo dopo che l'utente ha visto l'avviso (auto non vuoto).
// g = data del mazzo nell'account: una versione più vecchia, da un dispositivo rimasto indietro, non ne copre una più nuova
async function publish(q, env, s, o) {
  const did = o.m, nome = typeof o.n === "string" ? o.n.replace(/[\p{C}\s]+/gu, " ").trim() : "", tot = LISTA.test(o.l) ? o.l.split(".").reduce((n, x) => n + +x.slice(x.lastIndexOf("x") + 1), 0) : 0;
  if (typeof did !== "string" || !/^[\w-]{1,40}$/.test(did) || !nome || nome.length > 60 || tot < 50 || tot > 55 || typeof o.c !== "string" || !VERS.test(o.c) || !Number.isInteger(o.g) || o.g < 0) return json({ e: "dati" }, 400);
  if (/:\/\/|www\.|\.(com|net|org|it|gg|app)\b/i.test(nome)) return json({ e: "link" }, 400);
  if (!s.pub || s.auto == null || !(s.cond >= COND)) return json({ e: "consenso" }, 403);
  const t = Date.now(), old = await env.DB.prepare("SELECT id, via FROM pubblici WHERE uid = ? AND did = ?").bind(s.id, did).first();
  if (old && old.via) return json({ e: "segnalato" }, 403);
  if (!(await brake(env, [old ? ["w|" + s.id, 300, DAY] : ["p|" + s.id, 60, DAY]])).ok) return json({ e: "attesa" }, 403);
  // la sessione si ricontrolla nella scrittura: un account appena eliminato non lascia mazzi pubblicati
  await env.DB.prepare("INSERT INTO pubblici (id, uid, did, nome, l, cop, t, g) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM sessioni WHERE h = ?) ON CONFLICT (uid, did) DO UPDATE SET nome = excluded.nome, l = excluded.l, cop = excluded.cop, g = excluded.g WHERE excluded.g > pubblici.g AND pubblici.via = 0")
    .bind(old ? old.id : rnd().slice(0, 12), s.id, did, nome, o.l, o.c, o.g ? Math.min(t, o.g) : t, o.g, s.sh).run();
  const x = await env.DB.prepare("SELECT id FROM pubblici WHERE uid = ? AND did = ?").bind(s.id, did).first();
  return x ? json({ id: x.id }) : json({ e: "accesso" }, 401);
}
// un mazzo nascosto dalle segnalazioni si svuota ma la riga resta, così non torna ripubblicandolo
async function unpublish(q, env, s, o) {
  if (typeof o.m !== "string") return json({ e: "dati" }, 400);
  await env.DB.batch([
    env.DB.prepare("UPDATE pubblici SET nome = '', l = '', cop = '' WHERE uid = ? AND did = ? AND via = 1").bind(s.id, o.m),
    env.DB.prepare("DELETE FROM segnalazioni WHERE id IN (SELECT id FROM pubblici WHERE uid = ? AND did = ? AND via = 0)").bind(s.id, o.m),
    env.DB.prepare("DELETE FROM pubblici WHERE uid = ? AND did = ? AND via = 0").bind(s.id, o.m),
  ]);
  return json({});
}
// una segnalazione per account; alla terza il mazzo sparisce dagli elenchi. chi = true: si segnala l'utente, e alla terza spariscono tutti i suoi mazzi
async function report(q, env, s, o) {
  if (typeof o.id !== "string") return json({ e: "dati" }, 400);
  if (!(await brake(env, [["s|" + s.id, 20, DAY]])).ok) return json({ e: "attesa" }, 403);
  if (o.chi === true) {
    await env.DB.prepare("INSERT INTO segnalati (di, uid, t) SELECT uid, ?, ? FROM pubblici WHERE id = ? AND uid <> ? ON CONFLICT DO NOTHING").bind(s.id, now(), o.id, s.id).run();
    return json({});
  }
  await env.DB.batch([
    env.DB.prepare("INSERT INTO segnalazioni (id, uid, t) SELECT id, ?, ? FROM pubblici WHERE id = ? AND uid <> ? ON CONFLICT DO NOTHING").bind(s.id, now(), o.id, s.id),
    env.DB.prepare("UPDATE pubblici SET via = 1 WHERE id = ?1 AND (SELECT COUNT(*) FROM segnalazioni WHERE id = ?1) >= ?2").bind(o.id, SEGNALI),
  ]);
  return json({});
}
const PUBBLICI = { "/api/pubblica": publish, "/api/nascondi": unpublish, "/api/segnala": report, "/api/blocca": block, "/api/sblocca": unblock, "/api/profilo": profile };
async function api(q, env, u) {
  const p = u.pathname, m = q.method, free = { "/api/registra": register, "/api/entra": enter, "/api/recupera": recover, "/api/ritira": takeOver };
  if (m === "GET" && p === "/api/dati") { const s = await session(q, env); return s ? load(env, s) : json({ e: "accesso" }, 401); }
  if (m === "GET" && p === "/api/mazzi") return decks(env, u);
  if (m === "GET" && p === "/api/mazzo") return deck(env, u);
  if (m === "GET" && p === "/api/pubblicati") { const s = await session(q, env); return s ? mine(env, s) : json({ e: "accesso" }, 401); }
  if (m === "GET" && p === "/api/entra") return toGoogle(env, u);
  if (m === "GET" && p === "/api/google") return fromGoogle(q, env, u);
  if (m !== "POST" || !(free[p] || PUBBLICI[p] || ["/api/dati", "/api/esci", "/api/password", "/api/codice", "/api/collega", "/api/scollega", "/api/consegna", "/api/elimina"].includes(p))) return json({ e: "indirizzo" }, 404);
  // le modifiche si accettano solo dalle pagine di questo sito, o dall'app: un altro sito non può mandare il suo codice
  const app = !!bearer(q) || p === "/api/ritira";
  if ((!app && q.headers.get("Origin") !== u.origin) || !(q.headers.get("Content-Type") || "").startsWith("application/json")) return json({ e: "origine" }, 403);
  const t = await q.text();
  if (t.length > (p === "/api/dati" ? MAX * 3 + 1000 : 2000)) return json({ e: "grande" }, 413);
  let o; try { o = JSON.parse(t); } catch {}
  if (!o || typeof o !== "object") return json({ e: "dati" }, 400);
  for (const k of ["n", "p", "v", "c", "s"]) if (o[k] !== undefined && typeof o[k] !== "string") return json({ e: "dati" }, 400);
  if (free[p]) return free[p](q, env, o);
  const s = await session(q, env);
  if (!s) return json({ e: "accesso" }, 401);
  if (p === "/api/dati") return save(env, s, o);
  if (PUBBLICI[p]) return PUBBLICI[p](q, env, s, o);
  if (p === "/api/consegna") return handOver(env, s, o);
  if (p !== "/api/esci") return guarded(q, env, s, p, o);
  await env.DB.prepare("DELETE FROM sessioni WHERE h = ?").bind(s.sh).run();
  return json({}, 200, { "Set-Cookie": cookie(SESS, "", 0) });
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url);
    if (!u.pathname.startsWith("/api/")) return env.ASSETS.fetch(q);
    u.en = !/^it\b/i.test(q.headers.get("Accept-Language") || "it"); // lingua delle poche scritte che vengono da qui (end)
    try { return await api(q, env, u); } catch (e) {
      const t = String((e && e.message) || e); console.error(t);
      if (u.pathname === "/api/google") { const g = read(q, GIRO).split("."); return end(u, "errore", MODE.test(g[3] || "") ? g[3] : "af", {}, g[5]); }
      return /limit|exceeded|quota/i.test(t) ? json({ e: "limite" }, 429) : json({ e: "server" }, 503);
    }
  },
};
