// Mazzi degli utenti e condivisione su computer (29 dicembre 2026): stessi dati e regole dell'app (community.ts, share.ts)
import { tx } from "../i18n";
import React, { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { COND, Pub, closeAsk, isBlocked, setBlocked, copyDeck, loadPubs, morePubs, openAsk, pubDate, pubDeck, reportDeck, saveProfile, setVisible, shown, startCommunity, unpublish, useMine, usePublic, usePubs, useShared, visNote } from "../community";
import { deckColors, deckCover, deckState, deckStats, dkGroups } from "../decks";
import { ONLINE, openTerms, useMe } from "../net";
import { toast } from "../toast";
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
  if (!l.length && !more) return <div className="emp"><p className="mut">{ph === "err" ? tx("Connessione non riuscita.") : ph === "ok" ? tx("Nessun mazzo pubblicato.") : tx("Caricamento…")}</p>{ph === "err" ? <div><Btn onClick={() => loadPubs(true)}>{tx("Riprova")}</Btn></div> : null}</div>;
  return <><div className="dgrid">{l.map((p) => <PubCard key={p.id} p={p} big />)}</div>{more ? <div className="emp"><div><Btn onClick={morePubs}>{tx("Mostra altri")}</Btn></div></div> : null}</>;
}
const Sw = ({ label, sub, on, set }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void }) => <label className="sw"><span><b>{label}</b>{sub ? <small>{sub}</small> : null}</span><input type="checkbox" role="switch" checked={on} onChange={() => set(!on)} /><i /></label>;
const NameF = ({ v, set, children }: any) => <label className="acf"><span>{tx("Nome pubblico")}</span><div className="pnm"><div className="fld"><input value={v} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => set(e.target.value)} /></div>{children}</div></label>;
function Visible({ d, close }: { d: any; close: () => void }) {
  const me = useMe(), { m } = usePublic(); useStore();
  if (!me) return <Btn className="w" onClick={() => go("/account")}>{tx("Accedi per pubblicare")}</Btn>;
  return <Sw label={tx("Visibile agli altri utenti")} sub={visNote(d, m) || (me.pub ? tx("Nome pubblico: {0}", me.pub) : "")} on={!!me.cond && shown(d, me.auto)} set={(v) => { if (v && (!me.pub || me.auto == null || !me.cond)) { close(); openAsk(); } else setVisible(d, v); }} />;
}
// campi della pagina Account (computer e telefono)
export function ProfileBox() {
  const me = useMe(), [a, setA] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => setA((me && me.pub) || ""), [me && me.pub]);
  if (!me || me.pub === undefined) return null;
  const save = async (x: any) => { if (busy) return; setBusy(true); const m = await saveProfile(x); setBusy(false); setMsg(m); if (!m && x.a) toast(tx("Nome pubblico modificato.")); };
  return <form className="pubx" onSubmit={(e) => { e.preventDefault(); if (a.trim() !== me.pub) save({ a: a.trim() }); }}><NameF v={a} set={setA}>{a.trim() !== me.pub ? <button type="submit" className="btn pri" disabled={busy}>{tx("Salva")}</button> : null}</NameF>{msg ? <p className="acm" role="alert">{msg}</p> : null}{me.pub ? <Sw label={tx("Mazzi completi visibili agli altri utenti")} on={me.auto === true && !!me.cond} set={(v) => (v && !me.cond ? openAsk() : save({ auto: v }))} /> : null}{me.via ? <p className="acm">{tx("Mazzi nascosti dopo le segnalazioni degli utenti.")}</p> : null}{me.bl && me.bl.length ? <div className="blk"><span>{tx("Utenti bloccati")}</span>{me.bl.map((b) => <p key={b.k}><b>{b.n}</b><Btn onClick={() => setBlocked({ k: b.k })}>{tx("Sblocca")}</Btn></p>)}</div> : null}</form>;
}
// avviso: finché non si preme Continua non si pubblica niente
export function CommunityDesk() {
  const me = useMe(), { ask } = usePublic(), [first, setFirst] = useState(false), [a, setA] = useState(""), [on, setOn] = useState(true), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(startCommunity, []);
  useEffect(() => { if (ask) { setFirst(!!me && !me.pub); setA((me && me.pub) || ""); setOn(true); setMsg(""); } }, [ask]);
  if (!ONLINE || !ask || !me) return null;
  const title = first ? tx("Scegli il nome pubblico") : tx("Mazzi pubblici");
  const send = async (e: any) => { e.preventDefault(); if (busy) return; setBusy(true); setMsg(await saveProfile(a.trim() === me.pub ? { auto: on, cond: COND } : { a: a.trim(), auto: on, cond: COND })); setBusy(false); };
  return <div className="modal" onClick={closeAsk}><div role="dialog" aria-modal="true" aria-label={title} className="acdl" onClick={(e) => e.stopPropagation()}><button className="ib acx" aria-label={tx("Chiudi")} onClick={closeAsk}><I n="x" /></button><h3>{title}</h3><p className="mut">{tx("I mazzi completi saranno visibili a tutti con il nome pubblico.")}</p><form className="pubx" onSubmit={send}><NameF v={a} set={setA} /><Sw label={tx("Mazzi completi visibili agli altri utenti")} on={on} set={setOn} />{msg ? <p className="acm" role="alert">{msg}</p> : null}<p className="mut sm">{tx("Continuando accetti le ")}<button type="button" className="lk" onClick={openTerms}>{tx("condizioni d'uso")}</button>.</p><button type="submit" className="btn pri w" disabled={busy}>{first ? tx("Salva") : tx("Continua")}</button></form></div></div>;
}
export function ShareBox({ d, close }: { d: any; close: () => void }) {
  return <div className="modal" onClick={close}><div role="dialog" aria-modal="true" aria-label={tx("Condividi il mazzo")} className="acdl" onClick={(e) => e.stopPropagation()}><button className="ib acx" aria-label={tx("Chiudi")} onClick={close}><I n="x" /></button><h3>{tx("Condividi il mazzo")}</h3><Btn pri icon="share" className="w" onClick={() => shareDeck(d)}>{tx("Condividi il link")}</Btn>{ONLINE ? <Visible d={d} close={close} /> : null}</div></div>;
}
export function Condiviso() {
  const q = useLocalSearchParams<any>(), { d, p, ph, retry } = useShared(q), { me, did } = useMine(p ? p.id : ""), [ask, setAsk] = useState<"" | "via" | "seg" | "chi" | "blo">("");
  useStore();
  const back = () => goBack("/mazzi"), to = (x: typeof ask) => (me ? setAsk(x) : go("/account")); // senza account si passa dall'accesso
  if (p && !did && isBlocked(me, p)) return <div className="wrap"><Head back={back} title={tx("Mazzo")} /><div className="emp"><p className="mut">{tx("Utente bloccato: {0}", p.a)}</p><div><Btn onClick={() => setBlocked({ k: p.k! })}>{tx("Sblocca")}</Btn></div></div></div>;
  if (!d) return <div className="wrap"><Head back={back} title={tx("Mazzo")} /><div className="emp"><p className="mut">{ph === "load" ? tx("Caricamento…") : ph === "err" ? tx("Connessione non riuscita.") : tx("Mazzo non trovato.")}</p>{ph === "err" ? <div><Btn onClick={retry}>{tx("Riprova")}</Btn></div> : null}</div></div>;
  const st = deckStats(d), [k, l] = deckState(st), gs = dkGroups(d), all = gs.flatMap((g) => g[1]);
  return (
    <div className="wrap pg-shr">
      <Head back={back} title={d.name} sub={p ? tx("di {0}", p.a) + " · " + pubDate(p.t) : ""}><Btn icon="share" onClick={() => shareDeck(d, p ? p.id : undefined)}>{tx("Condividi")}</Btn><Btn pri icon="copy" onClick={() => openDeck(copyDeck(d).id)}>{tx("Copia nei mazzi")}</Btn></Head>
      <p className="shi"><span className={"st " + k}>{l}</span><Dots colors={deckColors(d).map((x) => x[0])} /><small>{tx("Principale ")}{st.main}/50 · Digi-Egg {st.egg}/5{d.unknown ? tx(" · {0} non trovate", d.unknown) : ""}</small></p>
      {gs.map(([g, cs]) => <section className="dg1" key={g}><h3>{g}<small>{cs.reduce((m, c) => m + d.cards[c.k], 0)}</small></h3><div className="piles">{cs.map((c) => { const n = d.cards[c.k], x = Math.min(n, 4); return (
        <button key={c.k} className="pile" style={{ width: 104 + (x - 1) * 15 }} title={c.name} onClick={() => openCard(c, all)}><div className="pc">{Array.from({ length: x }).map((_, i) => <Img key={i} c={c} w={120} />)}<em>×{n}</em></div><b>{c.name}</b><small>{c.code}</small></button>); })}</div></section>)}
      {p ? <div className="rep">{did ? <button className="lk" onClick={() => setAsk("via")}>{tx("Nascondi agli altri utenti")}</button> : <><button className="lk" onClick={() => to("seg")}>{tx("Segnala il mazzo")}</button><button className="lk" onClick={() => to("chi")}>{tx("Segnala l'utente")}</button><button className="lk" onClick={() => to("blo")}>{tx("Blocca l'utente")}</button></>}</div> : null}
      {ask && p ? <Ask title={{ via: tx("Nascondere il mazzo agli altri utenti?"), seg: tx("Segnalare il mazzo?"), chi: tx("Segnalare l'utente {0}?", p.a), blo: tx("Bloccare l'utente {0}?", p.a) }[ask]} text={ask === "via" ? tx("Si può rendere di nuovo visibile da Condividi.") : ask === "blo" ? tx("I suoi mazzi non saranno più visibili. Si può sbloccare da Account.") : tx("Segnala solo nomi offensivi o spam.")} ok={ask === "via" ? tx("Nascondi") : ask === "blo" ? tx("Blocca") : tx("Segnala")} close={() => setAsk("")} go={() => (ask === "via" ? unpublish(did).then((ok) => ok && back()) : ask === "blo" ? setBlocked({ id: p.id }).then((ok) => ok && back()) : reportDeck(p.id, ask === "chi"))} /> : null}
    </div>
  );
}
