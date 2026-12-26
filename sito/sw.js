// Il sito senza rete: i file del sito (pagine, dati delle carte, caratteri) si salvano a ogni pubblicazione, le immagini
// solo se scaricate da "Immagini offline" (rn/src/imgstore → sito/src/imgstore.web.ts, memoria "sito-img").
// La versione e l’elenco dei file li scrive sito/build.py. Sostituisce il vecchio sw.js, che chiudeva la vecchia app: le sue
// memorie ("dgm-…", "dg-…") si cancellano ancora qui.
const SHELL = "sito-__VER__", IMG = "sito-img", OCR = "sito-ocr";
const FILES = [/*FILE*/];
const BASE = new URL("./", self.location).href;
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.put(BASE, await fetch(BASE, { cache: "no-cache" }));
    // quelli già salvati dalla versione di prima non si riscaricano (il nome contiene l'impronta del contenuto)
    await Promise.all(FILES.map(async (f) => { const u = BASE + f, old = await caches.match(u); return old ? c.put(u, old) : c.add(u); }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const ks = await caches.keys(), shells = ks.filter((k) => /^sito-[0-9a-f]{12}$/.test(k) && k !== SHELL);
    // resta anche la versione precedente: una pagina aperta prima della pubblicazione trova ancora i suoi file
    for (const k of ks.filter((k) => /^dg/.test(k)).concat(shells.slice(0, -1))) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || !r.url.startsWith(BASE)) return;
  const p = r.url.slice(BASE.length).split("?")[0];
  if (p.startsWith("api/")) return; // account: sempre dal server
  if (r.mode === "navigate") return e.respondWith(fetch(r).catch(async () => (await caches.match(BASE)) || Response.error()));
  if (/^(_expo|assets)\//.test(p)) return e.respondWith(caches.match(BASE + p).then((c) => c || fetch(r)));
  if (/^(img\/[a-z]+|prod|banners)\//.test(p)) return e.respondWith(caches.open(IMG).then((c) => c.match(u.href)).then((c) => c || fetch(r)));
  if (/^ocr\//.test(p)) return e.respondWith((async () => { const c = await caches.open(OCR), h = await c.match(BASE + p); if (h) return h; const n = await fetch(r); if (n.ok) c.put(BASE + p, n.clone()); return n; })());
});
