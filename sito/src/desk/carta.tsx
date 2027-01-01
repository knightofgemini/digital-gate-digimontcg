import { tx } from "../i18n";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { costRows } from "../alyCost";
import { BYCODE, BYKEY, Card, PAIRS, RARITY, SETBY, carVers, deckable, hasErrata, hostSet, isAce, maxCopies, onlyAly, preUrl, splitExtra, useData, verName } from "../data";
import { deckById, deckAdd, deckSet, inDeck } from "../decks";
import { NAVLIST, openSet } from "../nav";
import { cmCovered, cmDate, cmOf, cmUrl, cmVal, bestVal, ctCovered, ctDate, ctOf, ctUrl, ctVal, eur, eurT, usePrices } from "../prices";
import { QAItem, byRecent, qaFor, useQA } from "../qa";
import { Rich, iconClass, kwJoin, kwNoRem } from "../rich";
import { shareCard } from "../share";
import { FavSheet } from "../FavSheet";
import { CmMark, CtMark } from "../shops";
import { S, owned, setQty, useStore } from "../store";
import { useTheme } from "../theme";
import { toast } from "../toast";
import { Drop } from "./drop";
import { goBack, Fav, I, Img, Qty, RARC, cx, mkOf, useKept } from "./kit";

export default function Carta() {
  const { k, deck } = useLocalSearchParams<any>();
  const t = useTheme(), dv = useData();
  useStore(); usePrices(); useQA();
  // l'elenco da cui si è aperta la carta resta suo: aprendone un'altra dalla ricerca e tornando indietro si ritrova
  const [l0] = useKept<Card[]>("nav", () => (NAVLIST.some((x) => x.k === k) ? NAVLIST : BYKEY[k] ? [BYKEY[k]] : [])), d0 = useRef(dv);
  const list = useMemo(() => (dv === d0.current ? l0 : l0.map((x) => BYKEY[x.k] || x)), [l0, dv]);
  const [i, setI] = useKept("i", () => Math.max(0, list.findIndex((x) => x.k === k)));
  const [ver, setVer] = useState<Card | null>(null);
  const [qa, setQa] = useState(false), [det, setDet] = useState(false), [fl, setFl] = useState<Card | null>(null), [dk, setDk] = useState<string>(deck || (S.decks[0] || {}).id || "");
  // scorrendo tra le carte l'indirizzo segue la carta (si può copiare il collegamento). Solo qui, mai all'apertura: la pagina
  // si disegna prima che il router cambi indirizzo, e si riscriverebbe quello della pagina di partenza ("Prodotto non trovato")
  const mv = (d: number) => { const n = i + d; if (n >= 0 && n < list.length) { if (/\/carta\/[^/]*$/.test(location.pathname)) history.replaceState(history.state, "", location.pathname.replace(/[^/]*$/, encodeURIComponent(list[n].k)) + location.search); setI(n); setVer(null); setQa(false); scrollTo({ top: 0, behavior: "smooth" }); } };
  const close = () => goBack("/carte");
  useEffect(() => { const f = (e: KeyboardEvent) => { if (/INPUT|TEXTAREA|SELECT/.test((e.target as any).tagName)) return; if (e.key === "ArrowRight") mv(1); if (e.key === "ArrowLeft") mv(-1); if (e.key === "Escape") close(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); });
  useEffect(() => { const x = list[i]; if (x) document.title = x.name + " (" + x.code + ") · Digital Gate"; }, [i, list]);
  const base = list[i]; if (!base) return <div className="wrap"><p className="mut c">{tx("Carta non trovata.")}</p></div>;
  const c = ver || base, vs = carVers(c), hs = SETBY[hostSet(c)], r = (c.rar || "").trim(), mk = mkOf(c);
  const num = parseInt(c.code.split("-")[1] || "", 10), ex = splitExtra(c, iconClass), side: any = c.x && c.x.d;
  const ace = ex.ace.map((l) => { const m = l.match(/Overflow\s*＜(-\d+)＞/); return m ? "⟦Overflow " + m[1] + "⟧ " + ((c.x && c.x.o) || "") : l; });
  const fx: [string, string][] = [[tx("Effetto"), c.eff], [tx("Effetto ereditato"), c.inh], [tx("Effetto di sicurezza"), c.sec], [tx("Effetto Option"), side ? side.l.join("\n") : ""], [tx("Regole"), ex.rule.join("\n")], [tx("Regole Link"), ex.link.join("\n")], [tx("Regole Assembly"), ex.asm.join("\n")], [tx("Regole DigiXros"), ex.xros.join("\n")], [tx("Regole Ace Overflow"), ace.join("\n")], [tx("Altre regole"), ex.other.join("\n")]];
  const evo = (c.evo || "").split(";").map((x) => x.trim()).filter(Boolean).join(" • ");
  const ids = [[c.form], [c.attr], (c.sp || "").split("/")].map((g) => g.map((x) => (x || "").trim()).filter(Boolean)).filter((g) => g.length);
  const mx = deckable(c) ? maxCopies(c) : 4, prs = PAIRS[c.code], d = dk ? deckById(dk) : null, qs = byRecent(qaFor(c.code), (x) => x[3], (x) => x[0]);
  const cv = cmVal(c), tv = ctVal(c), low = cv != null && tv != null && cv !== tv ? (cv < tv ? "cm" : "ct") : "", tot = vs.reduce((n, a) => n + owned(a), 0), rs = { color: t.ink, fontSize: 15.5 };
  return (
    <div className="pg-card" style={{ "--c": t.cards[c.colors[0]] || t.line } as any}>
      <div className="wrap">
        <header className="ch"><button className="ib" aria-label={tx("Chiudi")} onClick={close}><I n="x" /></button><button className="sn" onClick={() => hs && openSet(hs.id)}><b>{hs ? hs.name : ""}</b>{hs && hs.n && num && num <= hs.n && c.code.split("-")[0] === hs.code ? <small>{tx("Carta ")}{num}{tx(" di ")}{hs.n}</small> : null}</button><span className="cnt">{list.length > 1 ? i + 1 + " / " + list.length : ""}</span><button className="ib shr" aria-label={tx("Condividi")} title={tx("Condividi")} onClick={() => shareCard(c)}><I n="share" /></button></header>
        <div className="cc">
          <div className="lft">
            <div className="fan">{list[i - 1] ? <button className="pv" onClick={() => mv(-1)} aria-label={tx("Carta precedente")}><Img c={list[i - 1]} /></button> : null}{list[i + 1] ? <button className="nx" onClick={() => mv(1)} aria-label={tx("Carta successiva")}><Img c={list[i + 1]} /></button> : null}<div className="mn"><Img c={c} w={400} /></div>
              {i ? <button className="ar l" onClick={() => mv(-1)} aria-label={tx("Precedente")}><I n="left" /></button> : null}{i < list.length - 1 ? <button className="ar r" onClick={() => mv(1)} aria-label={tx("Successiva")}><I n="right" /></button> : null}</div>
            <div className="mine">{onlyAly(c) ? null : <div className="q1"><span><b>{tx("Copie possedute")}</b><small>{verName(c)}{vs.length > 1 ? tx(" · {0} in tutto", tot) : ""}</small></span><Qty big v={owned(c)} set={(n) => setQty(c, n)} /></div>}
              {deckable(c) && S.decks.length ? <div className="q1"><Drop className="q1d" label={tx("Nel mazzo")} opts={S.decks.map((x) => ({ v: x.id, l: x.name }))} sel={[dk]} on={false} pick={setDk} find={S.decks.length > 8 ? tx("Cerca un mazzo") : undefined} /><Qty big v={inDeck(d, c)} set={(n) => { if (!d) return; if (n < inDeck(d, c)) deckSet(d, c, n); else { const e = deckAdd(d, c, n - inDeck(d, c)); if (!e.a && e.er) toast(e.er); } }} /></div> : null}
              <div className="q2"><Fav c={c} /><span>{tx("Preferita")}</span><button className="btn" onClick={() => setFl(c)}><I n="list" s={18} />{tx("Liste e avviso")}</button></div></div>
          </div>
          <div className="mid">
            <h1>{c.name}{isAce(c) ? <sup>ACE</sup> : null}</h1>
            <p className="hl">{c.code} · {mk ? mk + " " : ""}<b style={{ color: RARC[r] }}>{RARITY[r] || r}</b></p>
            <div className="dt">{([[tx("Tipo"), c.ct], [tx("Livello"), c.lv], [tx("Costo"), c.ct === "Digimon/Option" ? "" : c.play], ["DP", c.dp]] as any).filter((x: any) => x[1]).map(([l, v]: any) => <div key={l}><b>{v}</b><small>{l}</small></div>)}<div><b className="dots">{c.colors.map((x) => <i key={x} style={{ background: t.cards[x], width: 14, height: 14 }} />)}</b><small>{c.colors.length === 1 ? c.colors[0] : tx("Colore")}</small></div></div>
            <div className="ids">{ids.map((g, j) => <React.Fragment key={j}>{j ? <u /> : null}{g.map((x) => <span key={x}>{x}</span>)}</React.Fragment>)}</div>
            {deckable(c) && (mx < 2 || prs) ? <p className="bnl" style={{ background: mx === 0 ? "#c8102e" : mx === 1 ? "#d9661f" : "#8a4bd8" }}>{mx === 0 ? tx("Bandita") : mx === 1 ? tx("Limitata") : tx("Coppia vietata con {0}", prs.map((o) => o + " " + (BYCODE[o] ? BYCODE[o][0].name : "")).join(tx(" o ")))}</p> : null}
            {evo ? <section><h5>{tx("Digievoluzione")}</h5><Rich text={evo} style={{ ...rs, fontWeight: "600" }} /></section> : null}
            {ex.alt.length ? <section><h5>{tx("Altra Digievoluzione")}</h5><Rich text={ex.alt.join("\n")} style={{ ...rs, fontWeight: "600" }} /></section> : null}
            {ex.spec.length ? <section><h5>{tx("Digievoluzione speciale")}</h5><Rich text={ex.spec.join("\n")} style={{ ...rs, fontWeight: "600" }} /></section> : null}
            {fx.filter((x) => x[1]).map(([l, v]) => <section key={c.k + l}><h5>{l}</h5>{l === tx("Effetto Option") && side.c ? <p className="use"><span>Use {side.c}</span>{(side.col || "").split("/").map((x: string) => <i key={x} style={{ background: t.cards[x], color: x === "White" ? "#111" : "#fff" }}>{x}</i>)}</p> : null}<Rich text={kwJoin(kwNoRem(v))} style={rs} /></section>)}
            {hasErrata(c) ? <section><h5>Pre errata</h5><img className="pre" src={preUrl(c)} alt="" /></section> : null}
          </div>
          <aside className="rgt">
            {vs.length > 1 ? <section><h5>{tx("Versioni")}</h5><div className="vs">{vs.map((a) => <button key={a.k} className={cx(a.k === c.k && "on")} onClick={() => setVer(a)}><Img c={a} w={36} /><span><b>{verName(a)}</b><small>{owned(a) ? tx("ne hai {0}", owned(a)) : tx("non posseduta")}</small></span><strong>{bestVal(a) == null ? tx("N/D") : eurT(bestVal(a)!)}</strong></button>)}</div></section> : null}
            {!c.suf && costRows(c).length ? <section><h5>Digimon Alysion</h5><div className="cpr">{costRows(c).map(([l, v]) => <div key={l}><b>{v}</b><small>{l}</small></div>)}</div></section> : null}
            {cmCovered(c) || ctCovered(c) ? <section><h5>{tx("Prezzi")}</h5><div className="prs">{([["cm", "Cardmarket", CmMark, cv, cmUrl(c), cmCovered(c)], ["ct", "CardTrader", CtMark, tv, ctUrl(c), ctCovered(c)]] as any).filter((x: any) => x[5]).map(([s, n, M, v, u]: any) => <a key={s} href={u} target="_blank" rel="noreferrer" className={cx(low === s && "low")}><span><M size={16} />{n}</span><b>{v == null ? tx("N/D") : eur(v)}</b><small>{low === s ? tx("Il più basso ↗") : tx("Minimo ↗")}</small></a>)}</div>
              <button className="lk dd" onClick={() => setDet(!det)}>{tx("Dettagli dei prezzi")}<I n="down" s={15} /></button>
              {det && cmOf(c) ? <dl><dt>Trend</dt><dd>{eur(cmOf(c)![0])}</dd><dt>{tx("Media 7 giorni")}</dt><dd>{eur(cmOf(c)![3])}</dd><dt>{tx("Media 30 giorni")}</dt><dd>{eur(cmOf(c)![4])}</dd>{ctOf(c) ? <><dt>CardTrader</dt><dd>{tx("Inglese, Near Mint")}</dd></> : null}</dl> : null}
              <small className="mut">{tx("Aggiornati: Cardmarket ")}{cmDate()}, CardTrader {ctDate()}</small></section> : null}
            {qs.length ? <section><h5>{tx("Domande e risposte")}</h5><button className={cx("qah", qa && "on")} onClick={() => setQa(!qa)}><span><b>{tx("Risposte ufficiali di Bandai")}</b><small>{qs.length} {qs.length === 1 ? tx("domanda") : tx("domande")}</small></span><I n="down" s={18} /></button>{qa ? <div className="qas">{qs.map((x) => <QAItem key={x[0]} n={x[0]} q={x[1]} a={x[2]} d={x[3]} now={Date.now()} />)}</div> : null}</section> : null}
          </aside>
        </div>
      </div>
      <FavSheet c={fl} onClose={() => setFl(null)} />
    </div>
  );
}
