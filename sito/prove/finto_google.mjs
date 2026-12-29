// Google finto per le prove (GOOGLE_PROVA): pagina con la scelta dell'account e scambio del codice con gli stessi controlli di quello vero.
import http from "node:http"; import { createHash, randomBytes } from "node:crypto";
const C = new Map(), WHO = { ada: "Ada Prova", bob: "Bob Prova", mario: "Mario Rossi", luca: "Luca Verdi" }, b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
let storto = ""; // /storto/aud|iss|exp|nonce: documento sbagliato al prossimo accesso
http.createServer((q, r) => {
  const u = new URL(q.url, "http://x"), P = u.searchParams; let t = "";
  q.on("data", (x) => (t += x)).on("end", () => {
    if (u.pathname.startsWith("/storto/")) { storto = u.pathname.slice(8); return r.end("ok"); }
    if (u.pathname === "/auth") {
      const who = P.get("chi"), back = new URL(P.get("redirect_uri"));
      if (who) {
        if (who === "no") back.searchParams.set("error", "access_denied"); else { const c = randomBytes(9).toString("hex"); C.set(c, { who, P }); back.searchParams.set("code", c); }
        back.searchParams.set("state", P.get("state")); r.writeHead(302, { Location: back.href }); return r.end();
      }
      r.setHeader("Content-Type", "text/html"); return r.end(["ada", "bob", "no"].map((x) => `<a id="${x}" href="${u.pathname}?${P}&chi=${x}">${x}</a>`).join("<br>"));
    }
    const B = new URLSearchParams(t), x = C.get(B.get("code")); C.delete(B.get("code"));
    const bad = !x || B.get("client_secret") !== "segreto" || B.get("client_id") !== x.P.get("client_id") || B.get("redirect_uri") !== x.P.get("redirect_uri") || createHash("sha256").update(B.get("code_verifier")).digest("base64url") !== x.P.get("code_challenge");
    r.setHeader("Content-Type", "application/json");
    if (bad) { r.writeHead(400); return r.end('{"error":"invalid_grant"}'); }
    const p = { iss: "https://accounts.google.com", aud: B.get("client_id"), sub: "g-" + x.who, name: WHO[x.who] || x.who, email: x.who + "@example.com", nonce: x.P.get("nonce"), exp: Math.floor(Date.now() / 1000) + 3600 };
    if (storto) { p[storto] = storto === "exp" ? 1 : "sbagliato"; storto = ""; }
    r.end(JSON.stringify({ id_token: b({}) + "." + b(p) + ".firma" }));
  });
}).listen(9099, "127.0.0.1");
