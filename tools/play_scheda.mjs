// Scheda dello store nella Play Console (2 gennaio 2027, richiesta dell'utente): testi e immagini di store/<lingua>/. Lo avvia scheda.yml.
// Uso: PLAY_ACCOUNT='<json>' node tools/play_scheda.mjs --leggi | --prova | --salva
//   --leggi dice cosa c'è già; --prova fa controllare tutto a Google e annulla; --salva lo scrive. Le versioni dell'app non si toccano mai.
// Immagini: store/<lingua>/{icon,featureGraphic}.png e cartelle phoneScreenshots, sevenInchScreenshots, tenInchScreenshots (ordine alfabetico).
import { createSign } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const PKG = "app.digitalgate", HOST = "https://androidpublisher.googleapis.com", API = `${HOST}/androidpublisher/v3/applications/${PKG}/edits`;
const LINGUE = ["en-US", "it-IT"], NOME = "Digital Gate", ONE = ["icon", "featureGraphic"], MORE = ["phoneScreenshots", "sevenInchScreenshots", "tenInchScreenshots"];
const MODO = process.argv[2];

async function token(k) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), now = Math.floor(Date.now() / 1000), aud = "https://oauth2.googleapis.com/token";
  const body = b({ alg: "RS256", typ: "JWT" }) + "." + b({ iss: k.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud, iat: now, exp: now + 3000 });
  const r = await fetch(aud, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: body + "." + createSign("RSA-SHA256").update(body).sign(k.private_key, "base64url") }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error("Google non accetta la chiave: " + r.status);
  return j.access_token;
}

async function main() {
  if (!["--leggi", "--prova", "--salva"].includes(MODO)) throw new Error("Modo non valido.");
  const auth = { Authorization: "Bearer " + (await token(JSON.parse(process.env.PLAY_ACCOUNT))) };
  const call = async (method, url, json, raw) => {
    const r = await fetch(url, { method, headers: { ...auth, ...(raw ? { "Content-Type": "image/png" } : json ? { "Content-Type": "application/json" } : {}) }, body: raw || (json ? JSON.stringify(json) : undefined) });
    const t = await r.text();
    if (r.ok) return t ? JSON.parse(t) : {};
    let m = t.slice(0, 500);
    try { m = JSON.parse(t).error.message; } catch (e) {}
    throw Object.assign(new Error(`${method} ${url.split("/edits/")[1] || ""}: ${r.status} ${m}`), { status: r.status });
  };
  const { id } = await call("POST", API, {});
  let fatto = false;
  try {
    const E = `${API}/${id}`;
    const stato = async () => {
      const { listings = [] } = await call("GET", `${E}/listings`);
      for (const l of listings) {
        const n = {};
        for (const t of [...ONE, ...MORE]) n[t] = ((await call("GET", `${E}/listings/${l.language}/${t}`)).images || []).length;
        console.log(l.language, "· nome:", l.title || "-", "· breve:", (l.shortDescription || "").length, "· completa:", (l.fullDescription || "").length, "·", JSON.stringify(n));
      }
      if (!listings.length) console.log("nessuna scheda");
    };
    const det = await call("GET", `${E}/details`);
    console.log("lingua predefinita:", det.defaultLanguage, "· email:", !!det.contactEmail, "· sito:", det.contactWebsite || "-");
    console.log("PRIMA"); await stato();
    if (MODO === "--leggi") return;
    for (const l of LINGUE) {
      const D = `store/${l}`, txt = (f) => readFileSync(`${D}/${f}.txt`, "utf8").trim();
      const x = { language: l, title: NOME, shortDescription: txt("breve"), fullDescription: txt("completa") };
      if (x.shortDescription.length > 80 || x.fullDescription.length > 4000) throw new Error("Testo troppo lungo: " + l);
      await call("PUT", `${E}/listings/${l}`, x);
      for (const t of [...ONE, ...MORE]) {
        const files = ONE.includes(t) ? [`${D}/${t}.png`].filter((f) => existsSync(f)) : existsSync(`${D}/${t}`) ? readdirSync(`${D}/${t}`).filter((f) => f.endsWith(".png")).sort().map((f) => `${D}/${t}/${f}`) : [];
        if (!files.length) continue;
        await call("DELETE", `${E}/listings/${l}/${t}`);
        for (const f of files) await call("POST", `${HOST}/upload/androidpublisher/v3/applications/${PKG}/edits/${id}/listings/${l}/${t}?uploadType=media`, null, readFileSync(f));
      }
    }
    // contatti: solo se mancano
    const c = {};
    if (!det.contactEmail) c.contactEmail = "info@digitalgate.app";
    if (!det.contactWebsite) c.contactWebsite = "https://digitalgate.app";
    if (Object.keys(c).length) await call("PATCH", `${E}/details`, c);
    console.log("DOPO"); await stato();
    if (MODO === "--prova") { await call("POST", `${E}:validate`); console.log("Google accetta la scheda. Niente è stato salvato."); return; }
    try { await call("POST", `${E}:commit`); }
    catch (e) { if (!/changesNotSentForReview/.test(e.message)) throw e; await call("POST", `${E}:commit?changesNotSentForReview=true`); }
    fatto = true;
    console.log("Scheda salvata nella Play Console.");
  } finally {
    if (!fatto) await call("DELETE", `${API}/${id}`).catch(() => {});
  }
}
main().catch((e) => { console.log("::error::" + String(e.message).replace(/\n/g, "%0A")); process.exit(1); });
