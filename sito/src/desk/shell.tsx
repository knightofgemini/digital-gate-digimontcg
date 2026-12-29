// Cornice del sito su computer: una sola barra in alto (la barra in basso dell'app diventa il menu), ricerca sempre a portata, piè di pagina
import { tx } from "../i18n";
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
import { CommunityDesk } from "./utenti";
import { Bell, deskNews } from "./news";
import { openCard, openSet } from "../nav";
import { useStore } from "../store";
import { setThemePref, useTheme } from "../theme";
import { ToastHost } from "../toast";
import { FavSheetHost } from "../FavSheet";
import { Cover, HIST, I, Img, KEEP, RARC, cx, go, it } from "./kit";
import "./desk.css";

export const NAV: [string, string][] = [["/", "Home"], ["/prodotti", tx("Prodotti")], ["/carte", tx("Carte")], ["/collezione", tx("Collezione")], ["/mazzi", tx("Mazzi")]];
const active = (p: string) => (/^\/prodott/.test(p) ? "/prodotti" : /^\/cart/.test(p) ? "/carte" : /^\/(mazz|lista|condiviso)/.test(p) ? "/mazzi" : /^\/coll/.test(p) ? "/collezione" : p === "/" ? "/" : "");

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
      <input ref={r} value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOn(true)} onBlur={() => setTimeout(() => setOn(false), 150)} onKeyDown={(e) => e.key === "Enter" && all()} placeholder={tx("Cerca carte, set, codici…")} />
      <kbd>/</kbd>
      {on && nq.length > 1 ? (
        <div className="pop sres">
          {sets.length ? <><h5>{tx("Prodotti")}</h5>{sets.map((s) => <button key={s.id} onMouseDown={() => openSet(s.id)}><div className="sc1"><Cover code={s.code} /></div><span><b>{s.name}</b><small>{s.code}{soonSet(s) ? tx(" · in arrivo") : ""}</small></span></button>)}</> : null}
          {cards.length ? <><h5>{tx("Carte")}</h5>{cards.map((c) => <button key={c.k} onMouseDown={() => openCard(c, cards)}><Img c={c} w={38} /><span><b>{c.name}</b><small>{c.code} · <i style={{ color: RARC[c.rar.trim()] }}>{c.rar}</i> · {[c.ct, c.lv].filter(Boolean).join(" · ")}</small></span></button>)}</> : null}
          {n ? <button className="all" onMouseDown={all}>{tx("Vedi tutte le ")}{it(n)}{tx(" carte →")}</button> : <p className="mut">{tx("Nessuna carta trovata.")}</p>}
        </div>
      ) : null}
    </div>
  );
}

function More() {
  const t = useTheme();
  const [on, setOn] = useState(false);
  const R = ({ i, l, p }: any) => <button onClick={() => { setOn(false); typeof p === "string" ? go(p) : p(); }}><I n={i} c="var(--ink2)" /><span>{l}</span></button>;
  return (
    <div className="mw">
      <button className="ib" aria-label={tx("Impostazioni")} aria-expanded={on} onClick={() => setOn(!on)}><I n="gear" /></button>
      {on ? <><div className="veil" onClick={() => setOn(false)} /><div className="pop more">
        <R i="filter" l={tx("Personalizzazione")} p="/personalizzazione" /><R i="dl" l={tx("Immagini offline")} p="/offline" /><R i="book" l={tx("Regole")} p="/regole" /><R i="info" l={tx("Informazioni e backup")} p="/info" /><R i="globe" l={tx("Lingua")} p="/lingua" />{CLOUD ? <R i="user" l="Account" p="/account" /> : null}<R i="phone" l={tx("App per Android")} p="/scarica" />
        <R i={t.dark ? "sun" : "moon"} l={t.dark ? tx("Tema chiaro") : tx("Tema scuro")} p={() => setThemePref(t.dark ? "light" : "dark")} /></div></> : null}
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
        <button className="brand" onClick={() => router.navigate("/")} aria-label={tx("Digital Gate, vai alla Home")}><DgMark size={32} /><b>Digital Gate</b></button>
        <nav>{NAV.map(([h, l]) => <button key={h} className={cx(p === h && "on")} onClick={() => router.navigate(h as any)}>{l}{h === "/mazzi" && todo ? <i>{todo}</i> : null}</button>)}</nav>
        {noS ? <span className="sp1" /> : <Search />}
        <button className="ib" aria-label={tx("Scansiona una carta")} onClick={() => go("/scansiona")}><I n="cam" /></button><AccBtn /><More /><Bell />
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
      <footer className="foot"><div><span><b>Digital Gate</b>{tx(" · catalogo non ufficiale del Digimon Card Game")}</span><nav><button onClick={() => go("/regole")}>{tx("Regole")}</button><button onClick={() => go("/info")}>{tx("Informazioni")}</button><button onClick={() => go("/scarica")}>{tx("App per Android")}</button>{CLOUD ? <><button onClick={() => go("/condizioni")}>{tx("Condizioni d'uso")}</button><button onClick={() => go("/privacy")}>Privacy</button></> : null}</nav><small>{tx("Immagini e marchi © Bandai, Akiyoshi Hongo, Toei Animation.")}</small></div></footer>
      <ToastHost /><FavSheetHost /><CommunityDesk />
    </div>
  );
}
export { BYKEY };
