import { tx } from "../i18n";
import React, { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { SETS, SETBY, cardsOfSet, daysTo, recentSets, soonSet, spoilerSet, typeOf, upBadge, upSorted, upWhen, TYPES, verName } from "../data";
import { deckColors, deckCover, deckState, deckStats, newDeck } from "../decks";
import { alertHits, heroData, spoilers } from "../home";
import { useHomeArt } from "../homeArt";
import { HomeSection, dateParts, goals, orderedSections } from "../homeLogic";
import { useHomeOrder } from "../homeOrder";
import { useHomePreset } from "../homePreset";
import { heroTint } from "../heroPalette";
import { usePubs } from "../community";
import { PubCard } from "./utenti";
import { openCard, openDeck, openSet, openUpcoming, openUserDecks } from "../nav";
import { eur, usePrices } from "../prices";
import { S, collStats, setStats, useStore } from "../store";
import { Cover, Cut, Dots, I, Img, Line, Row, Sec, cx, go, hasCut, it, mkOf, wideArt } from "./kit";

export function Hero() {
  useHomeArt();
  const pre = useHomePreset(), still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const list = useMemo(() => heroData(spoilers()), []);
  const [i, setI] = useState(0);
  const [stop, setStop] = useState(false);
  useEffect(() => { if (stop || still || list.length < 2) return; const t = setTimeout(() => setI((x) => (x + 1) % list.length), 7000); return () => clearTimeout(t); }, [i, stop]);
  const h = list[i];
  if (!h) return null;
  const tint = heroTint(h.code), v = { "--tint": tint.accent, "--tink": tint.ink } as any;
  const sg = <div className="sg">{list.map((x, k) => <button key={x.key} aria-label={tx("Mostra {0}", x.name)} className={cx(k === i && "on", (stop || still) && "st")} onClick={() => setI(k)}><i><u /></i><span>{x.code}</span></button>)}</div>;
  // Galleria: schede affiancate che scorrono, la successiva si intravede
  if (pre === "gallery") return (
    <div className="hgal" style={v} onMouseEnter={() => setStop(true)} onMouseLeave={() => setStop(false)}>
      <div className="trk" style={{ "--i": i } as any}>{list.map((x, k) => { const c = heroTint(x.code); return (
        <div key={x.key} className={cx("gs", k === i && "on")} style={{ "--tint": c.accent, "--tink": c.ink } as any} onClick={() => k !== i && setI(k)}>
          <div className="art">{hasCut(x.code, "hero") ? <Cut code={x.code} sec="hero" /> : <img src={wideArt(x.code) || ""} alt="" />}</div><div className="fade" />
          <div className="tx">{x.spoil || x.badge === tx("IN ARRIVO") ? <span className="bdg">{x.spoil ? tx("Nuovi spoiler") : tx("In arrivo")}</span> : null}<p className="eb">{x.kind} · {x.code}</p><h1>{x.name}</h1><p className="me">{x.meta}</p><button className="cta" tabIndex={k === i ? 0 : -1} onClick={(e) => { if (k === i) { e.stopPropagation(); x.go(); } }}>{x.cta}<I n="arrow" s={18} w={2.2} /></button></div>
        </div>); })}</div>
      <div className="wrap">{sg}</div>
    </div>
  );
  return (
    <div className={cx("hero", pre === "immersive" && "imm")} style={v} onMouseEnter={() => setStop(true)} onMouseLeave={() => setStop(false)}>
      {list.map((x, k) => (
        <div key={x.key} className={cx("sl", k === i && "on")} aria-hidden={k !== i}>
          <div className="bg" style={{ backgroundImage: "url(" + wideArt(x.code) + ")" }} />
          <div className="art">{hasCut(x.code, "hero") ? <Cut code={x.code} sec="hero" /> : <img src={wideArt(x.code) || ""} alt="" />}</div>
        </div>
      ))}
      <div className="fade" />
      <div className="tx">
        {h.spoil || h.badge === tx("IN ARRIVO") ? <span className="bdg">{h.spoil ? tx("Nuovi spoiler") : tx("In arrivo")}</span> : null}
        <p className="eb">{h.kind} · {h.code}</p>
        <h1>{h.name}</h1>
        <p className="me">{h.meta}</p>
        <button className="cta" onClick={h.go}>{h.cta}<I n="arrow" s={18} w={2.2} /></button>
        {sg}
      </div>
    </div>
  );
}
function Counts() {
  const n = collStats().copies, d = S.decks.length;
  return (
    <div className="pills">
      <button onClick={() => go("/collezione")}><b>{it(n)}</b> {n === 1 ? tx("carta") : tx("carte")}<I n="right" s={16} /></button>
      <button onClick={() => go("/mazzi")}><b>{d}</b> {d === 1 ? tx("mazzo") : tx("mazzi")}<I n="right" s={16} /></button>
    </div>
  );
}
function Recent() {
  const st = setStats();
  return (
    <Sec title={tx("Ultime uscite")} link={tx("Tutte →")} onLink={() => router.navigate("/prodotti")}>
      <Row w={196}>{recentSets(12).map((x) => { const s = st[x.id]; return (
        <button className="cv" key={x.id} onClick={() => openSet(x.id, "home")}><Cover code={x.code} />{daysTo(x.date) >= -60 ? <span className="gl ok">{tx("Nuovo")}</span> : null}<b>{x.name}</b><small>{x.code}</small>{s && s.h ? <><Line h={s.h} n={s.n} c={s.h === s.n ? "var(--ok)" : "var(--cyan)"} /><small>{s.h} / {s.n}{tx(" carte")}</small></> : null}</button>); })}</Row>
    </Sec>
  );
}
function Goals() {
  const st = setStats(), g = goals(SETS, st, (s) => !soonSet(s)).slice(0, 8);
  if (!g.length) return null;
  return (
    <Sec title={tx("Set da completare")} link={tx("Collezione →")} onLink={() => router.navigate("/collezione")}>
      <Row w={172} gap={18}>{g.map((x) => { const s = st[x.id], c = heroTint(x.code).accent, m = s.n - s.h; return (
        <button className="cv" key={x.id} onClick={() => openSet(x.id, "home", true)}><Cover code={x.code} sec="goal" /><span className="gl">{x.code}</span><b>{x.name}</b><Line h={s.h} n={s.n} c={c} /><small className="sp"><span>{s.h} / {s.n} · <i style={{ color: c }}>{m === 1 ? tx("manca 1") : tx("mancano {0}", m)}</i></span><strong>{Math.floor((s.h / s.n) * 100)}%</strong></small></button>); })}</Row>
    </Sec>
  );
}
export function DeckCard({ d, big }: { d: any; big?: boolean }) {
  const s = deckStats(d), [k, l] = deckState(s), c = deckCover(d);
  return (
    <button className={cx("dkc", big && "big")} onClick={() => openDeck(d.id)}>
      <div className="im">{c ? <Img c={c} /> : null}</div>
      <div className="bd"><p><b>{d.name}</b><Dots colors={deckColors(d).slice(0, 4).map((x) => x[0])} /></p><p><span className={"st " + k}>{l}</span><small>{tx("Principale ")}{s.main}/50 · Digi-Egg {s.egg}/5</small></p><Line h={s.main} n={50} c="var(--accent)" /></div>
    </button>
  );
}
function Decks() {
  const l = S.decks.slice().sort((a, b) => (b.upd || 0) - (a.upd || 0)).slice(0, 3);
  return (
    <Sec title={tx("Riprendi il mazzo")} link={tx("Tutti →")} onLink={() => router.navigate("/mazzi")}>
      <div className="dks">{l.map((d) => <DeckCard key={d.id} d={d} />)}{l.length < 3 ? <button className="dkn" onClick={() => openDeck(newDeck(tx("Nuovo mazzo {0}", (S.decks.length + 1))).id)}><I n="plus" c="var(--accent)" />{tx("Nuovo mazzo")}</button> : null}</div>
    </Sec>
  );
}
function Users() {
  const { l } = usePubs();
  if (!l.length) return null;
  return <Sec title={tx("Ultimi mazzi degli utenti")} link={tx("Tutti →")} onLink={openUserDecks}><Row w={330} gap={18} className="ud">{l.slice(0, 12).map((p) => <PubCard key={p.id} p={p} />)}</Row></Sec>;
}
function Spoil() {
  const sp = spoilers().slice(0, 18), cs = sp.map((x) => x.c);
  if (!sp.length) return null;
  return (
    <Sec title={tx("Ultimi spoiler")} link={sp[0].u.code + " →"} onLink={() => openUpcoming(sp[0].u.code)}>
      <Row w={176} gap={18}>{sp.map((x) => <button key={x.c.k} className="spo" onClick={() => openCard(x.c, cs)}><Img c={x.c} /><b>{x.c.name}</b><small>{x.c.code} {mkOf(x.c)}</small></button>)}</Row>
    </Sec>
  );
}
function Horizon() {
  const l = upSorted();
  return (
    <Sec title={tx("All'orizzonte")} className="hz">
      <Row w={330} gap={18} className="tl">{l.map((u) => { const dp = dateParts(u), day = u.prec === "day", sp = spoilerSet(u.code), n = sp ? cardsOfSet(sp.id).length : 0; return (
        <button key={u.code} className={cx("hzc", day && "day")} onClick={() => openUpcoming(u.code)}>
          <span className="dt"><b>{dp ? dp.big : "—"}</b>{dp ? dp.small : tx("da definire")}</span><span className="pnt" />
          <div className="im">{hasCut(u.code, "line") ? <Cut code={u.code} sec="line" /> : <img src={wideArt(u.code) || ""} alt="" />}<em>{upBadge(u)}</em><div><small>{u.code} · {TYPES[typeOf(u.code)] || u.kind}</small><b>{u.name}</b></div></div>
          <small className="nt">{n ? n + (n === 1 ? tx(" carta svelata") : tx(" carte svelate")) : upWhen(u)}</small>
        </button>); })}</Row>
    </Sec>
  );
}
function Alerts() {
  usePrices();
  const h = alertHits();
  if (!h.length) return null;
  return (
    <Sec title={tx("Soglia raggiunta")} link="Wishlist →" onLink={() => go("/collezione?v=wish")}>
      <div className="alr">{h.slice(0, 4).map((x) => <button key={x.key} onClick={() => openCard(x.c, h.map((y) => y.c))}><Img c={x.c} w={52} /><span><b>{x.c.name}</b><small>{x.c.code} · {verName(x.c)}</small><small className="v"><strong>{eur(x.price)}</strong>{tx(" sotto ")}{eur(x.limit)}</small></span></button>)}</div>
    </Sec>
  );
}
export const SECT: Record<HomeSection, () => any> = { hero: () => <Hero />, collection: Counts, recent: Recent, goal: Goals, deck: Decks, spoilers: Spoil, users: Users, horizon: Horizon, alerts: Alerts };
export default function Home() {
  const st = useStore(), pv = usePrices(), ho = useHomeOrder();
  const o = useMemo(() => orderedSections(ho, { decks: S.decks.length, cards: collStats().copies, goals: goals(SETS, setStats(), (s) => !soonSet(s)).length, alerts: alertHits().length }), [st, pv, ho]);
  return <>{o.map((k) => { const C = SECT[k]; return k === "hero" ? <Hero key={k} /> : <div className={"wrap s-" + k} key={k}><C /></div>; })}</>;
}
export { SETBY };
