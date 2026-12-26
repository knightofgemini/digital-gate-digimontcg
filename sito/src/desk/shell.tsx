// Cornice del sito su computer: una sola barra in alto (la barra in basso dell'app diventa il menu), ricerca sempre a portata, piè di pagina
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Slot, router, usePathname } from "expo-router";
import { DgMark } from "../chrome";
import { BYKEY, CARDS, SETS, normQ, relevance, searchCards, soonSet } from "../data";
import { decksTodo } from "../decks";
import { useNameMode } from "../gridNamePref";
import { useHomePreset } from "../homePreset";
import { NEWS_HOOK } from "../offline";
import { CLOUD } from "../cloud";
import { AccBtn } from "./account";
import { Bell, deskNews } from "./news";
import { openCard, openSet } from "../nav";
import { collStats, useStore } from "../store";
import { setThemePref, useTheme } from "../theme";
import { ToastHost } from "../toast";
import { FavSheetHost } from "../FavSheet";
import { Cover, HIST, I, Img, KEEP, Line, RARC, cx, go, it } from "./kit";
import "./desk.css";

export const NAV: [string, string][] = [["/", "Home"], ["/prodotti", "Prodotti"], ["/carte", "Carte"], ["/collezione", "Collezione"], ["/mazzi", "Mazzi"]];
const active = (p: string) => (/^\/prodott/.test(p) ? "/prodotti" : /^\/cart/.test(p) ? "/carte" : /^\/(mazz|lista)/.test(p) ? "/mazzi" : /^\/coll/.test(p) ? "/collezione" : p === "/" ? "/" : "");

function Search() {
  const [q, setQ] = useState("");
  const [on, setOn] = useState(false);
  const r = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "/" && !/INPUT|TEXTAREA/.test((e.target as any).tagName)) { e.preventDefault(); r.current && r.current.focus(); }
      if (e.key === "Escape") { setOn(false); r.current && r.current.blur(); }
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);
  const nq = normQ(q);
  const { sets, cards, n } = useMemo(() => {
    if (nq.length < 2) return { sets: [], cards: [], n: 0 };
    const l = searchCards(CARDS, nq);
    return { sets: SETS.filter((s) => normQ(s.code + " " + s.name).indexOf(nq) >= 0).slice(0, 3), cards: l.slice(0, 6), n: l.length };
  }, [nq]);
  const all = () => { setOn(false); r.current && r.current.blur(); router.navigate({ pathname: "/carte", params: { q, flt: "{}", t: String(Date.now()) } } as any); };
  return (
    <div className={cx("srch", on && "on")}>
      <I n="search" s={18} w={2.4} c="var(--accent)" />
      <input ref={r} value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOn(true)} onBlur={() => setTimeout(() => setOn(false), 150)} onKeyDown={(e) => e.key === "Enter" && all()} placeholder="Cerca carte, set, codici…" />
      <kbd>/</kbd>
      {on && nq.length > 1 ? (
        <div className="pop sres">
          {sets.length ? <><h5>Prodotti</h5>{sets.map((s) => <button key={s.id} onMouseDown={() => openSet(s.id)}><div className="sc1"><Cover code={s.code} /></div><span><b>{s.name}</b><small>{s.code}{soonSet(s) ? " · in arrivo" : ""}</small></span></button>)}</> : null}
          {cards.length ? <><h5>Carte</h5>{cards.map((c) => <button key={c.k} onMouseDown={() => openCard(c, cards)}><Img c={c} w={38} /><span><b>{c.name}</b><small>{c.code} · <i style={{ color: RARC[c.rar.trim()] }}>{c.rar}</i> · {[c.ct, c.lv].filter(Boolean).join(" · ")}</small></span></button>)}</> : null}
          {n ? <button className="all" onMouseDown={all}>Vedi tutte le {it(n)} carte →</button> : <p className="mut">Nessuna carta trovata.</p>}
        </div>
      ) : null}
    </div>
  );
}

function More() {
  const t = useTheme();
  const [on, setOn] = useState(false);
  const c = collStats();
  const R = ({ i, l, p }: any) => <button onClick={() => { setOn(false); typeof p === "string" ? go(p) : p(); }}><I n={i} c="var(--ink2)" /><span>{l}</span></button>;
  return (
    <div className="mw">
      <button className="ib" aria-label="Altro" onClick={() => setOn(!on)}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></button>
      {on ? <><div className="veil" onClick={() => setOn(false)} /><div className="pop more">
        <R i="filter" l="Personalizzazione" p="/personalizzazione" /><R i="dl" l="Immagini offline" p="/offline" /><R i="book" l="Regole" p="/regole" /><R i="info" l="Informazioni e backup" p="/info" />{CLOUD ? <R i="user" l="Account" p="/account" /> : null}<R i="phone" l="App per Android" p="/scarica" />
        <R i={t.dark ? "sun" : "moon"} l={t.dark ? "Tema chiaro" : "Tema scuro"} p={() => setThemePref(t.dark ? "light" : "dark")} />
        <div className="prg"><p><b>{it(c.versions)}</b> / {it(c.versionsTotal)} versioni</p><Line h={c.versions} n={c.versionsTotal} c="var(--accent)" /></div></div></> : null}
    </div>
  );
}
function Bar({ over }: { over: boolean }) {
  const pn = usePathname(), p = active(pn), noS = pn === "/carte" || pn === "/prodotti";
  useStore();
  const [solid, setSolid] = useState(false);
  useEffect(() => { const f = () => setSolid(scrollY > 420); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  const todo = decksTodo();
  return (
    <div className={cx("bar", over && !solid && "clear")}>
      <div className="in">
        <button className="brand" onClick={() => router.navigate("/")} aria-label="Digital Gate, vai alla Home"><DgMark size={32} /><b>Digital Gate</b></button>
        <nav>{NAV.map(([h, l]) => <button key={h} className={cx(p === h && "on")} onClick={() => router.navigate(h as any)}>{l}{h === "/mazzi" && todo ? <i>{todo}</i> : null}</button>)}</nav>
        {noS ? <span className="sp1" /> : <Search />}
        <button className="ib" aria-label="Scansiona una carta" onClick={() => go("/scansiona")}><I n="cam" /></button><Bell /><More /><AccBtn />
      </div>
    </div>
  );
}
export function DeskRoot() {
  const t = useTheme();
  const p = usePathname();
  const nm = useNameMode(), hp = useHomePreset(), at = useRef(p);
  at.current = p; // subito: la pagina nuova, più corta, fa scattare uno scorrimento che non è di quella lasciata
  useEffect(() => { const f = () => KEEP.set("y|" + at.current, scrollY); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useLayoutEffect(() => {
    const y = HIST.back ? KEEP.get("y|" + p) || 0 : 0;
    window.scrollTo(0, y);
    if (!y) return;
    // le illustrazioni misurano il loro riquadro un attimo dopo: si riprova finché la pagina è abbastanza lunga
    let k = 0; const t = setInterval(() => { if (Math.abs(scrollY - y) > 2) window.scrollTo(0, y); if (++k > 14) clearInterval(t); }, 40);
    return () => clearInterval(t);
  }, [p]);
  // immagini scaricate da sé (Immagini offline): nello stesso riepilogo della campanella
  useEffect(() => { const o = { ...NEWS_HOOK }; NEWS_HOOK.show = deskNews; NEWS_HOOK.idle = null; return () => { Object.assign(NEWS_HOOK, o); }; }, []);
  useEffect(() => { const s = document.documentElement; s.classList.add("dghtml"); s.style.background = t.bg; return () => s.classList.remove("dghtml"); }, [t]);
  const v: any = { "--bg": t.bg, "--surface": t.surface, "--surface2": t.surface2, "--line": t.line, "--ink": t.ink, "--ink2": t.ink2, "--accent": t.accent, "--accentInk": t.accentInk, "--accentSoft": t.accentSoft, "--blue": t.blue, "--ok": t.ok, "--cyan": t.cyan, "--cyanSoft": t.cyanSoft, "--red": t.cards.Red, colorScheme: t.dark ? "dark" : "light" };
  return (
    <div className={cx("dg", t.dark ? "dk" : "lt", "nm-" + nm)} style={v}>
      <Bar over={p === "/" && hp !== "gallery"} />
      <main className={cx(p === "/" && "home")}><Slot /></main>
      <footer className="foot"><div><span><b>Digital Gate</b> · catalogo non ufficiale del Digimon Card Game</span><nav><button onClick={() => go("/regole")}>Regole</button><button onClick={() => go("/info")}>Informazioni</button><button onClick={() => go("/scarica")}>App per Android</button>{CLOUD ? <button onClick={() => go("/privacy")}>Privacy</button> : null}</nav><small>Immagini e marchi © Bandai, Akiyoshi Hongo, Toei Animation.</small></div></footer>
      <ToastHost /><FavSheetHost />
    </div>
  );
}
export { BYKEY };
