import { tx } from "../i18n";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { BAN, BYCODE, BYKEY, Card, Fmt, alyNum, deckable, maxCopies, normQ, relevance, verName } from "../data";
import { costText, deckCost, totalText } from "../alyCost";
import { banEffective, banNote, banSource, baseOf, codeTotal, deckAdd, deckById, deckColors, deckCurve, deckGroups, deckSet, deckState, deckStats, deckText, deleteDeck, fmtOf, poolOf, dkGroups, inDeck, isEgg, newDeck, parseDeck } from "../decks";
import { buyExact, centsText, deckAvailability, euroCents, listText } from "../deckAvail";
import { EMPTY, Filters, Kind, alyFlt, cardMatches, srcCards } from "../filters";
import { openCard, openDeck } from "../nav";
import { bestVal, cmDate, cmUrl, cmVal, ctDate, ctUrl, ctVal, eur, usePrices } from "../prices";
import { CmMark, CtMark } from "../shops";
import { S, owned, saveDecks, useStore } from "../store";
import { useTheme } from "../theme";
import { toast } from "../toast";
import { Colors, FDrop, cnt } from "./flt";
import { DeckCard } from "./home";
import { ONLINE } from "../net";
import { PubGrid, ShareBox } from "./utenti";
import { Btn, Field, HIST, Head, I, Img, Line, Piles, Qty, RARC, Seg, cx, go, it, pileW, useKept } from "./kit";

function Imp({ label, done, close }: any) {
  const [t, setT] = useState("");
  const r = useMemo(() => parseDeck(t), [t]), n = Object.values(r.cards).reduce((a, b) => a + b, 0);
  return <div className="modal" onClick={close}><div onClick={(e) => e.stopPropagation()}><h3>{tx("Importa una lista")}</h3><p className="mut">{tx("Una carta per riga, es. \"4 Agumon BT1-010\".")}</p><textarea autoFocus value={t} onChange={(e) => setT(e.target.value)} placeholder={"4 Dorumon EX13-049\n4 Ryudamon BT27-008"} /><p className="mut">{n ? tx("{0} carte riconosciute", n) : " "}{r.unknown.length ? tx(" · {0} non trovate", r.unknown.length) : ""}</p><div className="rb"><Btn onClick={close}>{tx("Annulla")}</Btn><Btn pri onClick={() => n && done(r.cards)}>{label}</Btn></div></div></div>;
}
export default function Mazzi() {
  useStore();
  const { v, t: at } = useLocalSearchParams<any>(), [users, setUsers] = useKept("ut", v === "utenti");
  useEffect(() => { if (v && !HIST.back) setUsers(v === "utenti"); }, [v, at]);
  const [fmt, setFmt] = useKept<Fmt>("fmt", "");
  const [imp, setImp] = useState(false), l = S.decks.filter((d) => fmtOf(d) === fmt).sort((a, b) => (b.upd || 0) - (a.upd || 0)), mk = () => openDeck(newDeck(tx("Nuovo mazzo {0}", (S.decks.length + 1)), undefined, fmt).id);
  return (
    <div className="wrap">
      <Head title="Deckbuilding" sub={users ? "" : l.length + (l.length === 1 ? tx(" mazzo") : tx(" mazzi"))}>{ONLINE ? <Seg big v={users} set={setUsers} opts={[[false, tx("Personali")], [true, tx("Utenti")]]} /> : null}{users && ONLINE ? null : <Seg big v={fmt} set={setFmt} opts={[["", tx("Cartaceo")], ["aly", "Alysion"]]} />}<Btn icon="up" onClick={() => setImp(true)}>{tx("Importa")}</Btn><Btn pri icon="plus" onClick={mk}>{tx("Nuovo mazzo")}</Btn></Head>
      {users && ONLINE ? <PubGrid /> : <><div className="dgrid">{l.map((d) => <DeckCard key={d.id} d={d} big />)}<button className="dkn big" onClick={mk}><I n="plus" s={30} c="var(--accent)" /><b>{tx("Nuovo mazzo")}</b></button></div>
      {fmt ? null : <div className="ban3"><div><b>50</b><span>{tx("carte esatte nel mazzo principale")}</span></div><div><b>0–5</b><span>Digi-Egg</span></div><div><b>4</b><span>{tx("copie al massimo per numero di carta")}</span></div><div><b>{BAN.banned.length}</b><span>{tx("bandite · ")}{BAN.restricted.length}{tx(" limitate · ")}{BAN.pairs.length}{tx(" coppie vietate")}</span></div><p>{tx("Lista ban in vigore dal ")}{banEffective()}. <a href={banSource()} target="_blank" rel="noreferrer">{tx("Fonte ufficiale ↗")}</a></p></div>}</>}
      {imp ? <Imp label={tx("Crea mazzo")} close={() => setImp(false)} done={(c: any) => { setImp(false); openDeck(newDeck(tx("Mazzo importato"), c, fmt).id); }} /> : null}
    </div>
  );
}
// ricerca sempre aperta accanto al mazzo: si aggiunge con + oppure trascinando la carta
function Add({ d }: { d: any }) {
  const aly = !!fmtOf(d);
  const [q, setQ] = useKept("q", ""), [f, setF] = useKept<Filters>("f", () => ({ ...EMPTY, color: deckColors(d).slice(0, 2).map((x) => x[0]).join("|") })), [n, setN] = useKept("n", 30), [mine, setMine] = useKept("mine", false);
  // tornando dalla scheda di una carta anche l'elenco è al punto di prima
  const box = useRef<HTMLDivElement>(null), [top] = useState({ y: 0 }), [y0] = useKept("res", top);
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = y0.y; }, []);
  const l = useMemo(() => { const nq = normQ(q); let a = (aly ? poolOf(d) : srcCards(f, poolOf(d))).filter((c) => deckable(c) && cardMatches(c, nq, f) && (aly || !mine || owned(c))); if (nq) a = a.map((c, j) => ({ c, j, r: relevance(c, nq) })).sort((x, y) => x.r - y.r || x.j - y.j).map((o) => o.c); return a; }, [q, f, mine]);
  const [alt, setAlt] = useKept("alt", false), hid = ["attr", "rar", "exp"].filter((k) => (f as any)[k]).length;
  return (
    <aside className="dadd"><div className="fh"><h3>{tx("Aggiungi carte")}</h3><small>{it(l.length)}</small></div><Field q={q} setQ={setQ} ph={tx("Cerca per nome, codice, testo…")} />
      <Colors f={f} setF={setF} />
      <div className="fds two2">{(["ct", "lv", "cost", "sp"].concat(alt ? (aly ? ["attr", "rar"] : ["attr", "rar", "exp"]) : []) as Kind[]).map((k) => <FDrop key={k} k={k} f={f} setF={(x) => setF(aly ? alyFlt(x) : x)} aly={aly} />)}</div>
      <div className="fw">{aly ? null : <button className={cx("fc", mine && "on")} aria-pressed={mine} onClick={() => setMine(!mine)}>{tx("Solo possedute")}</button>}<button className="lk mr" onClick={() => setAlt(!alt)}>{alt ? tx("Meno filtri") : tx("Altri filtri{0}", (hid ? " (" + hid + ")" : ""))}</button>{cnt(f) || mine ? <button className="lk" onClick={() => { setF(EMPTY); setMine(false); }}>{tx("Azzera")}</button> : null}</div>
      <div className="res" ref={box} onScroll={(e) => { const x = e.currentTarget; y0.y = x.scrollTop; if (x.scrollTop + x.clientHeight > x.scrollHeight - 300) setN((v) => Math.min(v + 30, l.length)); }}>{l.slice(0, n).map((c) => { const k = inDeck(d, c), mx = codeTotal(d, c.code) >= maxCopies(c, fmtOf(d)); return (
        <article key={c.k} className={cx(k && "in")} draggable onDragStart={(e) => e.dataTransfer.setData("k", c.k)}><div className="im" onClick={() => openCard(c, l, d.id)}><Img c={c} w={140} />{k ? <em>×{k}</em> : null}</div><b>{c.name}</b><small>{aly ? alyNum(c) : c.code} · <i style={{ color: RARC[c.rar.trim()] }}>{c.rar}</i>{aly ? " · " + costText(c) : ""}{owned(c) && !aly ? tx(" · ne hai {0}", owned(c)) : ""}</small><Qty v={k} max={mx} set={(v) => { if (v < k) deckSet(d, c, v); else { const r = deckAdd(d, c, v - k); if (!r.a && r.er) toast(r.er); } }} /></article>); })}</div>
    </aside>
  );
}
const avail = (d: any) => deckAvailability(d.cards, (k) => (BYKEY[k] ? BYKEY[k].code : null), (c) => (BYCODE[c] || []).map((x) => x.k), (k) => S.qty[k] || 0);
export function Mazzo() {
  const { id } = useLocalSearchParams<any>(), t = useTheme();
  useStore();
  const d = deckById(id), [imp, setImp] = useState(false), [cv, setCv] = useState(false), [cf, setCf] = useState(""), [shr, setShr] = useState(false), [sel, setSel] = useKept("sel", ""), [name, setName] = useState(d ? d.name : ""), [ov, setOv] = useState(false);
  if (!d) return <div className="wrap"><p className="mut c">{tx("Mazzo non trovato.")}</p></div>;
  const st = deckStats(d), gs = dkGroups(d), cu = deckCurve(d), mxv = Math.max(1, ...cu.map((x) => x[1])), av = avail(d), cols = deckColors(d), tc = cols.reduce((a, b) => a + b[1], 0) || 1;
  const comp: any = { Digimon: 0, Tamer: 0, Option: 0, "Digi-Egg": 0 }; deckGroups(d).forEach(([, l]) => l.forEach((c) => (comp[isEgg(c) ? "Digi-Egg" : /^Digimon/.test(c.ct) ? "Digimon" : c.ct === "Tamer" ? "Tamer" : "Option"] += d.cards[c.k])));
  const oth = st.problems.filter((x) => !/(carte richieste, \d+ mancant|cards required, \d+ missing)/.test(x)), all = gs.flatMap((g) => g[1]);
  const save = () => { const v = name.trim(); if (v && v !== d.name) { d.name = v; d.upd = Date.now(); saveDecks(); } };
  return (
    <div className="pg-deck">
      <Add d={d} />
      <div className={cx("dmain", ov && "ov")} onDragOver={(e) => { e.preventDefault(); setOv(true); }} onDragLeave={() => setOv(false)} onDrop={(e) => { setOv(false); const c = BYKEY[e.dataTransfer.getData("k")]; if (c) { const r = deckAdd(d, c, 1); if (!r.a) toast(r.er); } }}>
        <header className="dh"><button className="ib" aria-label={tx("Indietro")} onClick={() => router.navigate("/mazzi")}><I n="left" /></button><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label={tx("Nome del mazzo")} />
          <div className="rt"><Btn icon="share" onClick={() => setShr(true)}>{tx("Condividi")}</Btn><Btn icon="copy" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(deckText(d)); toast(tx("Lista copiata negli appunti.")); }}>{tx("Esporta")}</Btn><Btn icon="up" onClick={() => setImp(true)}>{tx("Importa")}</Btn><button className="ib b" title="Modifica copertina" onClick={() => setCv(true)}><I n="img" /></button><button className="ib b" title={tx("Svuota o elimina")} onClick={() => setCf("del")}><I n="trash" c="var(--red)" /></button></div></header>
        {gs.length ? <Piles>{(head) => gs.map(([g, l], i) => <section className="dg1" key={g} id={"g-" + g}>{head(i, <h3>{g}<small>{l.reduce((m, c) => m + d.cards[c.k], 0)}</small></h3>)}<div className="piles">{l.map((c) => { const n = d.cards[c.k], k = Math.min(n, 4), have = owned(c); return (
          <div key={c.k} className={cx("pile", sel === c.k && "on")} style={{ width: pileW(k) }} onClick={() => setSel(sel === c.k ? "" : c.k)} title={c.name}><div className="pc">{Array.from({ length: k }).map((_, i) => <Img key={i} c={c} w={120} />)}<em>×{n}</em>{sel === c.k ? <div className="pb"><Qty v={n} max={codeTotal(d, c.code) >= maxCopies(c, fmtOf(d))} set={(v) => { if (v < n) deckSet(d, c, v); else { const r = deckAdd(d, c, v - n); if (!r.a) toast(r.er); } }} /><button className="lk" onClick={(e) => { e.stopPropagation(); openCard(c, all, d.id); }}>{tx("Scheda")}</button></div> : null}</div><b>{c.name}</b><small className={have >= n && !d.fmt ? "okc" : ""}>{d.fmt ? alyNum(c) : have >= n ? tx("✓ posseduta") : tx("possedute {0} di {1}", have, n)}</small></div>); })}</div></section>)}</Piles> : <p className="mut c">{tx("Mazzo vuoto.")}</p>}
      </div>
      <aside className="dst">
        <div className="two"><div><small>{tx("Principale")}</small><b className={st.main === 50 ? "okc" : ""}>{st.main} / 50</b><Line h={st.main} n={50} c={st.main > 50 ? "var(--red)" : "var(--accent)"} /></div><div><small>Digi-Egg</small><b className={st.egg <= 5 ? "okc" : ""}>{st.egg} / 5</b><Line h={st.egg} n={5} c="var(--accent)" /></div></div>
        {!st.problems.length ? <p className="msg ok">{tx("✓ Mazzo valido.")}</p> : <>{st.main < 50 ? <p className="msg inc">{tx("Bozza · ")}{50 - st.main === 1 ? tx("manca 1 carta") : tx("mancano {0} carte", (50 - st.main))}{tx(" al mazzo principale.")}</p> : null}{oth.length ? <div className="msg bad">{oth.map((x) => <p key={x}>{x}</p>)}</div> : null}</>}
        <section><h5>{tx("Curva")}</h5><div className="curve">{cu.map(([g, n]) => <button key={g} onClick={() => { const e = document.getElementById("g-" + g); e && scrollTo({ top: e.offsetTop - 90, behavior: "smooth" }); }}><small>{n}</small><i style={{ height: Math.max(2, (n / mxv) * 64), background: /^Lv/.test(g) ? "var(--accent)" : "var(--cyan)" }} /><small>{g === "Tamer" ? "Tam." : g === "Option" ? "Opt." : g}</small></button>)}</div></section>
        <section><h5>{tx("Composizione")}</h5><div className="four">{Object.keys(comp).map((k) => <div key={k}><b>{comp[k]}</b><small>{k}</small></div>)}</div></section>
        <section><h5>{tx("Colori")}</h5><div className="cbar">{cols.map(([x, n]) => <i key={x} style={{ flex: n / tc, background: t.cards[x] }} />)}</div><p className="cleg">{cols.map(([x, n]) => <span key={x}><i style={{ background: t.cards[x] }} />{x} {n}</span>)}</p></section>
        {d.fmt && totalText(deckCost(d.cards)) ? <section><h5>{tx("Costo di sintesi")}</h5><p className="cpt">{totalText(deckCost(d.cards))}</p></section> : null}
        {d.fmt ? null : <section><h5>{tx("Copie in collezione")}</h5><div className="copq"><p>{tx("Per giocare")}<b>{av.playable} / {av.required}</b></p><Line h={av.playable} n={av.required} c="var(--accent)" /><p>{tx("Versioni scelte")}<b>{av.exact} / {av.required}</b></p><Line h={av.exact} n={av.required} c="var(--cyan)" /></div><Btn className="w" onClick={() => go("/lista/" + d.id)}>{tx("Lista degli acquisti")}<I n="arrow" s={16} /></Btn></section>}
      </aside>
      {imp ? <Imp label={tx("Sostituisci il contenuto")} close={() => setImp(false)} done={(c: any) => { d.cards = c; d.upd = Date.now(); saveDecks(); setImp(false); }} /> : null}
      {shr ? <ShareBox d={d} close={() => setShr(false)} /> : null}
      {cv ? <div className="modal" onClick={() => setCv(false)}><div className="w" onClick={(e) => e.stopPropagation()}><h3>{tx("Copertina del mazzo")}</h3><div className="covs">{all.map((c) => <button key={c.k} onClick={() => { d.cover = c.k; saveDecks(); setCv(false); }}><Img c={c} w={120} /></button>)}</div></div></div> : null}
      {cf ? <div className="modal" onClick={() => setCf("")}><div onClick={(e) => e.stopPropagation()}><h3>{tx("Svuotare o eliminare il mazzo?")}</h3><p className="mut">{tx("L'operazione è definitiva.")}</p><div className="rb"><Btn onClick={() => setCf("")}>{tx("Annulla")}</Btn><Btn onClick={() => { d.cards = {}; saveDecks(); setCf(""); }}>{tx("Svuota")}</Btn><Btn pri onClick={() => { deleteDeck(d.id); router.navigate("/mazzi"); }}>{tx("Elimina")}</Btn></div></div></div> : null}
    </div>
  );
}
export function Lista() {
  const { id, m } = useLocalSearchParams<any>();
  useStore(); usePrices();
  const [mode, setMode] = useKept<"play" | "exact">("mode", m === "exact" ? "exact" : "play"), d = deckById(id);
  if (!d) return <div className="wrap"><p className="mut c">{tx("Mazzo non trovato.")}</p></div>;
  const av = avail(d), est = buyExact(av, (k) => (BYKEY[k] ? euroCents(bestVal(BYKEY[k])) : null));
  const rows = mode === "play" ? av.byCode.map((x) => ({ c: (baseOf(x.code) || BYCODE[x.code][0]) as Card, need: x.need, have: x.have, miss: x.missing, unit: null as any, total: null as any })) : est.rows.map((x) => ({ c: BYKEY[x.k], need: x.need, have: x.have, miss: x.missing, unit: x.unit, total: x.total }));
  const tot = rows.reduce((a, x) => a + x.miss, 0);
  const copy = () => { navigator.clipboard && navigator.clipboard.writeText(listText(d.name, mode, rows.map((x) => ({ n: x.miss, code: x.c.code, name: x.c.name, ver: mode === "exact" ? verName(x.c) : undefined, total: x.total })), av.unresolved, est)); toast(tx("Lista copiata negli appunti.")); };
  return (
    <div className="wrap pg-buy">
      <Head back={() => openDeck(d.id)} title={tx("Lista degli acquisti")} sub={d.name}><Seg big v={mode} set={setMode} opts={[["play", tx("Per giocare")], ["exact", tx("Versioni scelte")]]} /></Head>
      <div className="side r2"><div>
        <p className="mut">{mode === "play" ? tx("Copie mancanti, qualsiasi versione.") : tx("Copie mancanti nelle versioni scelte.")}</p>
        <table className="buy"><thead><tr><th>{tx("Carta")}</th><th>{mode === "exact" ? tx("Versione") : tx("Possedute")}</th>{mode === "exact" ? <><th><CmMark size={15} />Cardmarket</th><th><CtMark size={15} />CardTrader</th></> : null}<th className="n">{tx("Mancano")}</th>{mode === "exact" ? <th className="n">{tx("Totale")}</th> : null}</tr></thead><tbody>
          {rows.map((x) => <tr key={x.c.k} onClick={() => openCard(x.c, rows.map((y) => y.c))}><td><div className="bc"><Img c={x.c} w={44} /><span><b>{x.c.name}</b><small>{x.c.code} · <i style={{ color: RARC[x.c.rar.trim()] }}>{x.c.rar}</i></small></span></div></td><td>{mode === "exact" ? verName(x.c) : x.have + tx(" di ") + x.need}</td>{mode === "exact" ? <><td><a href={cmUrl(x.c) || undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{cmVal(x.c) == null ? tx("N/D") : eur(cmVal(x.c)) + " ↗"}</a></td><td><a href={ctUrl(x.c) || undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{ctVal(x.c) == null ? tx("N/D") : eur(ctVal(x.c)) + " ↗"}</a></td></> : null}<td className="n q">× {x.miss}</td>{mode === "exact" ? <td className="n"><b>{x.total == null ? tx("N/D") : centsText(x.total)}</b></td> : null}</tr>)}</tbody></table>
        {!rows.length ? <p className="msg ok">{mode === "play" ? tx("Mazzo completo.") : tx("Versioni scelte complete.")}</p> : null}
      </div><aside className="pset sum"><small>{tx("Copie da cercare")}</small><strong className="tot">{tot}</strong>{mode === "exact" ? <><small>{est.unpriced ? tx("Subtotale stimato") : tx("Stima")}</small><strong className="tot ac">{est.priced ? centsText(est.cents) : tx("Non disponibile")}</strong>{est.unpriced ? <small className="mut">{est.unpriced}{tx(" copie senza quotazione, escluse dal totale.")}</small> : null}<small className="mut">{tx("Spedizioni escluse · Cardmarket ")}{cmDate()}, CardTrader {ctDate()}.</small></> : null}<Btn pri icon="copy" className="w" onClick={copy}>{tx("Copia lista")}</Btn></aside></div>
    </div>
  );
}
export { banNote, deckState };
