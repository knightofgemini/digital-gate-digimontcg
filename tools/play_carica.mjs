// Carica DigitalGate.aab nel Test interno della Play Console (31 dicembre 2026, richiesta dell'utente). Lo avvia play.yml, solo dal
// ramo play-store. Nessuna dipendenza: la chiave dell'accesso di servizio non passa da librerie esterne.
// Uso: PLAY_ACCOUNT='<json della chiave>' node tools/play_carica.mjs DigitalGate.aab
// Con --controlla al posto del file: prova chiave e autorizzazioni e annulla tutto, non pubblica niente (play-prova.yml).
// Scrive SOLO nel Test interno: Test chiuso e Produzione restano a mano nella Play Console.
import { createSign } from "node:crypto";
import { readFileSync, appendFileSync } from "node:fs";

const PKG = "app.digitalgate";
const TRACK = "internal";
const HOST = process.env.PLAY_HOST || "https://androidpublisher.googleapis.com"; // PLAY_HOST: solo per le prove
const API = `${HOST}/androidpublisher/v3/applications/${PKG}/edits`;

function out(s) {
  console.log(s);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + "\n\n");
}

async function token(k) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const aud = k.token_uri || "https://oauth2.googleapis.com/token";
  const body = b({ alg: "RS256", typ: "JWT" }) + "." + b({ iss: k.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud, iat: now, exp: now + 3000 });
  const sig = createSign("RSA-SHA256").update(body).sign(k.private_key, "base64url");
  const r = await fetch(aud, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: body + "." + sig }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error(`Google non accetta la chiave (${r.status} ${j.error || ""}): creane una nuova e aggiorna il segreto PLAY_ACCOUNT.`);
  return j.access_token;
}

async function main() {
  const file = process.argv[2];
  let k;
  try {
    k = JSON.parse(process.env.PLAY_ACCOUNT);
  } catch (e) {}
  if (!k || !k.client_email || !k.private_key) throw new Error("Il segreto PLAY_ACCOUNT non è il file JSON intero della chiave.");
  const check = file === "--controlla";
  const aab = check ? null : readFileSync(file);
  const auth = { Authorization: "Bearer " + (await token(k)) };
  const call = async (method, url, json, raw) => {
    const r = await fetch(url, {
      method,
      headers: { ...auth, ...(raw ? { "Content-Type": "application/octet-stream" } : json ? { "Content-Type": "application/json" } : {}) },
      body: raw || (json ? JSON.stringify(json) : undefined),
    });
    const t = await r.text();
    if (r.ok) return t ? JSON.parse(t) : {};
    let m = t.slice(0, 400);
    try {
      m = JSON.parse(t).error.message;
    } catch (e) {}
    throw Object.assign(new Error(`${r.status}: ${m}`), { status: r.status });
  };

  // un tentativo completo: finché non c'è il commit, nella Play Console non cambia niente
  const send = async (status, query = "") => {
    const { id } = await call("POST", API, {});
    try {
      const { versionCode } = await call("POST", `${HOST}/upload/androidpublisher/v3/applications/${PKG}/edits/${id}/bundles?uploadType=media`, null, aab);
      const release = { name: `2.1.${versionCode}`, versionCodes: [String(versionCode)], status };
      await call("PUT", `${API}/${id}/tracks/${TRACK}`, { track: TRACK, releases: [release] });
      await call("POST", `${API}/${id}:commit${query}`);
      return release.name;
    } catch (e) {
      await call("DELETE", `${API}/${id}`).catch(() => {});
      throw e;
    }
  };

  const denied = (e) => (e.status === 401 || e.status === 403 ? new Error(`${e.message}\nControlla che l'API sia attiva nel progetto Google Cloud e che l'account di servizio sia tra gli utenti della Play Console con il permesso per i canali di test.`) : e);

  if (check) {
    console.log("Chiave accettata da Google.");
    let id;
    try {
      id = (await call("POST", API, {})).id;
      console.log("Accesso all'app riuscito.");
      const { tracks = [] } = await call("GET", `${API}/${id}/tracks`);
      for (const t of tracks) console.log(`canale ${t.track}: ${(t.releases || []).map((x) => `${x.name || "?"} [${(x.versionCodes || []).join(",")}] ${x.status}`).join("; ") || "vuoto"}`);
      // stesse release di adesso, mai confermate: serve solo a sapere se il permesso di scrivere c'è
      const now = tracks.find((t) => t.track === TRACK);
      await call("PUT", `${API}/${id}/tracks/${TRACK}`, { track: TRACK, releases: (now && now.releases) || [] });
      out("Chiave e autorizzazioni a posto per il Test interno. Niente è stato pubblicato.");
    } catch (e) {
      throw denied(e);
    } finally {
      if (id) await call("DELETE", `${API}/${id}`).catch(() => {});
    }
    return;
  }

  try {
    out(`Versione ${await send("completed")} pubblicata nel Test interno.`);
  } catch (e) {
    // app mai pubblicata: Google può accettare solo bozze
    if (/draft app/i.test(e.message)) out(`Versione ${await send("draft")} caricata nel Test interno come bozza: confermala nella Play Console.`);
    else if (/changesNotSentForReview/.test(e.message)) out(`Versione ${await send("completed", "?changesNotSentForReview=true")} caricata: invia le modifiche alla revisione nella Play Console.`);
    else if (/already been used/i.test(e.message)) throw new Error("Questa versione è già nella Play Console: avvia una nuova esecuzione del flusso, non ripetere la stessa.");
    else throw denied(e);
  }
}

main().catch((e) => {
  console.log("::error::" + String(e.message).replace(/\n/g, "%0A"));
  process.exit(1);
});
