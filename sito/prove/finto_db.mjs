// finto Firestore: batchGet e commit con updateTime e regole essenziali (le regole vere si provano in Actions)
import http from "node:http"; const D = new Map(); let n = 0; const log = []; let mode = "";
http.createServer((q, r) => {
  const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
  let b = ""; q.on("data", (x) => (b += x)).on("end", () => {
    const send = (c, o) => { r.writeHead(c, h); r.end(JSON.stringify(o)); };
    if (q.method === "OPTIONS") return send(200, {});
    if (q.url === "/log") return send(200, { log, docs: Object.fromEntries(D) });
    if (q.url.startsWith("/mode/")) { mode = q.url.slice(6); return send(200, {}); }
    if (mode) return send(+mode, { error: { status: "RESOURCE_EXHAUSTED" } });
    const o = JSON.parse(b), op = q.url.split(":").pop(), uid = JSON.parse(Buffer.from(q.headers.authorization.split(".")[1], "base64").toString()).user_id;
    const bad = (x) => x.split("/u/")[1].split("/")[0] !== uid; log.push(op);
    if (op === "batchGet") { if (o.documents.some(bad)) return send(403, {}); return send(200, o.documents.map((x) => (D.has(x) ? { found: D.get(x) } : { missing: x }))); }
    for (const w of o.writes) { const k = w.delete || w.update.name; if (bad(k)) return send(403, {}); const c = w.currentDocument, x = D.get(k); if (c && (c.updateTime ? !x || x.updateTime !== c.updateTime : c.exists === false && x)) return send(x ? 409 : 400, { error: { status: "FAILED_PRECONDITION" } }); }
    send(200, { writeResults: o.writes.map((w) => { const t = "2026-01-01T00:00:00." + String(++n).padStart(6, "0") + "Z"; if (w.delete) D.delete(w.delete); else D.set(w.update.name, { name: w.update.name, fields: w.update.fields, updateTime: t }); return { updateTime: t }; }) });
  });
}).listen(8080);
