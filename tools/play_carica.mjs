// Carica DigitalGate.aab nel Test interno della Play Console (31 dicembre 2026, richiesta dell'utente). Lo avvia play.yml, solo dal
// ramo play-store. Nessuna dipendenza: la chiave dell'accesso di servizio non passa da librerie esterne.
// Uso: PLAY_ACCOUNT='<json della chiave>' node tools/play_carica.mjs DigitalGate.aab
// Con --controlla al posto del file: prova chiave e autorizzazioni e annulla tutto, non pubblica niente (play-prova.yml).
// Con --promuovi CANALI [versionCode]: porta la versione del Test interno in altri canali (alpha = Test chiuso, production = Produzione),
// senza ricostruirla; un canale rifiutato da Google dà solo un avviso. Con --prova in fondo Google controlla e non cambia niente.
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
  const promote = file === "--promuovi";
  const aab = check || promote ? null : readFileSync(file);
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

  if (promote) {
    const dry = process.argv.includes("--prova");
    const NAME = { alpha: "Test chiuso", beta: "Test aperto", production: "Produzione" };
    const list = String(process.argv[3] || "").split(",").filter((x) => x);
    if (!list.length || list.some((x) => !NAME[x])) throw new Error("Canali ammessi: alpha, beta, production.");
    for (const track of list) {
      const go = async (status, query = "") => {
        const { id } = await call("POST", API, {});
        let done = false;
        try {
          const { tracks = [] } = await call("GET", `${API}/${id}/tracks`);
          const codes = (t) => (((tracks.find((x) => x.track === t) || {}).releases || []).flatMap((x) => x.versionCodes || []).map(Number));
          const asked = /^\d+$/.test(process.argv[4] || "") ? Number(process.argv[4]) : 0;
          const code = asked || Math.max(0, ...codes(TRACK));
          if (!code) throw new Error("Nessuna versione nel Test interno.");
          if (codes(track).some((c) => c >= code)) return `${NAME[track]}: la versione 2.1.${code} (o una più recente) c'è già.`;
          await call("PUT", `${API}/${id}/tracks/${track}`, { track, releases: [{ name: `2.1.${code}`, versionCodes: [String(code)], status }] });
          if (dry) {
            await call("POST", `${API}/${id}:validate`);
            return `${NAME[track]}: Google accetterebbe la versione 2.1.${code}${status === "draft" ? " solo come bozza" : ""}. Niente è stato pubblicato.`;
          }
          await call("POST", `${API}/${id}:commit${query}`);
          done = true;
          return `${NAME[track]}: versione 2.1.${code} ${status === "draft" ? "caricata come bozza, da confermare nella Play Console" : query ? "caricata, da inviare alla revisione nella Play Console" : "inviata a Google"}.`;
        } finally {
          if (!done) await call("DELETE", `${API}/${id}`).catch(() => {});
        }
      };
      try {
        out(await go("completed").catch((e) => {
          if (/draft app/i.test(e.message)) return go("draft");
          if (/changesNotSentForReview/.test(e.message)) return go("completed", "?changesNotSentForReview=true");
          throw e;
        }));
      } catch (e) {
        console.log(`::warning::${NAME[track]} non aggiornato: ${String(e.message).replace(/\n/g, " ")}`);
        if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${NAME[track]} non aggiornato: ${e.message}\n\n`);
      }
    }
    return;
  }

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
