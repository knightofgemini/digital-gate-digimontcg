// Mazzi degli utenti e condivisione su computer (29 dicembre 2026): stessi dati e regole dell'app (community.ts, share.ts)
import { tx } from "../i18n";
import React, { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Pub, copyDeck, loadPubs, morePubs, pubDate, pubDeck, reportDeck, unpublish, useMine, usePublish, usePubs, useShared } from "../community";
import { deckColors, deckCover, deckState, deckStats, dkGroups } from "../decks";
import { ONLINE } from "../net";
import { openCard, openDeck, openShared } from "../nav";
import { shareDeck } from "../share";
import { useStore } from "../store";
import { Ask, Btn, Dots, Head, I, Img, go, goBack } from "./kit";

export function PubCard({ p, big }: { p: Pub; big?: boolean }) {
  const d = pubDeck(p), c = deckCover(d);
  return (
    <button className={"dkc" + (big ? " big" : "")} onClick={() => openShared(p.id)}>
      <div className="im">{c ? <Img c={c} /> : null}</div>
      <div className="bd"><p><b>{p.n}</b><Dots colors={deckColors(d).slice(0, 4).map((x) => x[0])} /></p><p><small className="by">{tx("di {0}", p.a)}</small><small>{pubDate(p.t)}</small></p></div>
    </button>
  );
}
export function PubGrid() {
  const { l, more, ph } = usePubs();
  if (!l.length) return <div className="emp"><p className="mut">{ph === "err" ? tx("Connessione non riuscita.") : ph === "ok" ? tx("Nessun mazzo pubblicato.") : tx("Caricamento…")}</p>{ph === "err" ? <div><Btn onClick={() => loadPubs(true)}>{tx("Riprova")}</Btn></div> : null}</div>;
  return <><div className="dgrid">{l.map((p) => <PubCard key={p.id} p={p} big />)}</div>{more ? <div className="emp"><div><Btn onClick={morePubs}>{tx("Mostra altri")}</Btn></div></div> : null}</>;
}
function Publish({ d }: { d: any }) {
  const p = usePublish(d), wait = p.busy || p.on == null;
  return (
    <section className="pubx"><h4>{tx("Mazzi degli utenti")}</h4>
      {!p.me ? <Btn className="w" onClick={() => go("/account")}>{tx("Accedi per pubblicare")}</Btn> : <form onSubmit={(e) => { e.preventDefault(); if (!wait) p.send(); }}>
        <label className="acf"><span>{tx("Nome pubblico")}</span><div className="fld"><input value={p.a} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => p.setA(e.target.value)} /></div></label>
        {p.msg ? <p className="acm" role="alert">{p.msg}</p> : null}
        <div className="rb">{p.on ? <button type="button" className="btn dng" disabled={wait} onClick={p.remove}>{tx("Togli")}</button> : null}<button type="submit" className="btn" disabled={wait}>{p.on ? tx("Aggiorna") : tx("Pubblica")}</button></div></form>}
    </section>
  );
}
export function ShareBox({ d, close }: { d: any; close: () => void }) {
  return <div className="modal" onClick={close}><div role="dialog" aria-modal="true" aria-label={tx("Condividi il mazzo")} className="acdl" onClick={(e) => e.stopPropagation()}><button className="ib acx" aria-label={tx("Chiudi")} onClick={close}><I n="x" /></button><h3>{tx("Condividi il mazzo")}</h3><Btn pri icon="share" className="w" onClick={() => shareDeck(d)}>{tx("Condividi il link")}</Btn>{ONLINE ? <Publish d={d} /> : null}</div></div>;
}
export function Condiviso() {
  const q = useLocalSearchParams<any>(), { d, p, ph, retry } = useShared(q), { me, did } = useMine(p ? p.id : ""), [ask, setAsk] = useState(false);
  useStore();
  const back = () => goBack("/mazzi");
  if (!d) return <div className="wrap"><Head back={back} title={tx("Mazzo")} /><div className="emp"><p className="mut">{ph === "load" ? tx("Caricamento…") : ph === "err" ? tx("Connessione non riuscita.") : tx("Mazzo non trovato.")}</p>{ph === "err" ? <div><Btn onClick={retry}>{tx("Riprova")}</Btn></div> : null}</div></div>;
  const st = deckStats(d), [k, l] = deckState(st), gs = dkGroups(d), all = gs.flatMap((g) => g[1]);
  return (
    <div className="wrap pg-shr">
      <Head back={back} title={d.name} sub={p ? tx("di {0}", p.a) + " · " + pubDate(p.t) : ""}><Btn icon="share" onClick={() => shareDeck(d, p ? p.id : undefined)}>{tx("Condividi")}</Btn><Btn pri icon="copy" onClick={() => openDeck(copyDeck(d).id)}>{tx("Copia nei mazzi")}</Btn></Head>
      <p className="shi"><span className={"st " + k}>{l}</span><Dots colors={deckColors(d).map((x) => x[0])} /><small>{tx("Principale ")}{st.main}/50 · Digi-Egg {st.egg}/5{d.unknown ? tx(" · {0} non trovate", d.unknown) : ""}</small></p>
      {gs.map(([g, cs]) => <section className="dg1" key={g}><h3>{g}<small>{cs.reduce((m, c) => m + d.cards[c.k], 0)}</small></h3><div className="piles">{cs.map((c) => { const n = d.cards[c.k], x = Math.min(n, 4); return (
        <button key={c.k} className="pile" style={{ width: 104 + (x - 1) * 15 }} title={c.name} onClick={() => openCard(c, all)}><div className="pc">{Array.from({ length: x }).map((_, i) => <Img key={i} c={c} w={120} />)}<em>×{n}</em></div><b>{c.name}</b><small>{c.code}</small></button>); })}</div></section>)}
      {p && me ? <button className="lk rep" onClick={() => setAsk(true)}>{did ? tx("Togli dai mazzi degli utenti") : tx("Segnala")}</button> : null}
      {ask && p ? <Ask title={did ? tx("Togliere il mazzo dai mazzi degli utenti?") : tx("Segnalare il mazzo?")} text={did ? tx("Non sarà più visibile agli altri utenti.") : tx("Segnala solo nomi offensivi o spam.")} ok={did ? tx("Togli") : tx("Segnala")} close={() => setAsk(false)} go={() => (did ? unpublish(did).then((ok) => ok && back()) : reportDeck(p.id))} /> : null}
    </div>
  );
}
