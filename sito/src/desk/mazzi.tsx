import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { BAN, BYCODE, BYKEY, CARDS, COLORS, Card, deckable, maxCopies, normQ, relevance, verName } from "../data";
import { banEffective, banNote, banSource, baseOf, codeTotal, deckAdd, deckById, deckColors, deckCurve, deckGroups, deckSet, deckState, deckStats, deckText, deleteDeck, dkGroups, inDeck, isEgg, newDeck, parseDeck } from "../decks";
import { buyExact, centsText, deckAvailability, euroCents, listText } from "../deckAvail";
import { EMPTY, Filters, cardMatches, fl, srcCards } from "../filters";
import { openCard, openDeck } from "../nav";
import { bestVal, cmDate, cmUrl, cmVal, ctDate, ctUrl, ctVal, eur, usePrices } from "../prices";
import { CmMark, CtMark } from "../shops";
import { S, owned, saveDecks, useStore } from "../store";
import { useTheme } from "../theme";
import { toast } from "../toast";
import { DeckCard } from "./home";
import { Btn, Field, Head, I, Img, Line, Qty, RARC, Seg, cx, go, it, useKept } from "./kit";

function Imp({ label, done, close }: any) {
  const [t, setT] = useState("");
  const r = useMemo(() => parseDeck(t), [t]), n = Object.values(r.cards).reduce((a, b) => a + b, 0);
  return <div className="modal" onClick={close}><div onClick={(e) => e.stopPropagation()}><h3>Importa una lista</h3><p className="mut">Incolla la lista: una carta per riga, es. “4 Agumon BT1-010”.</p><textarea autoFocus value={t} onChange={(e) => setT(e.target.value)} placeholder={"4 Dorumon EX13-049\n4 Ryudamon BT27-008"} /><p className="mut">{n ? n + " carte riconosciute" : " "}{r.unknown.length ? " · " + r.unknown.length + " non trovate" : ""}</p><div className="rb"><Btn onClick={close}>Annulla</Btn><Btn pri onClick={() => n && done(r.cards)}>{label}</Btn></div></div></div>;
}
export default function Mazzi() {
  useStore();
  const [imp, setImp] = useState(false), l = S.decks.slice().sort((a, b) => (b.upd || 0) - (a.upd || 0)), mk = () => openDeck(newDeck("Nuovo mazzo " + (S.decks.length + 1)).id);
  return (
    <div className="wrap">
      <Head title="Deckbuilding" sub={l.length + (l.length === 1 ? " mazzo" : " mazzi")}><Btn icon="up" onClick={() => setImp(true)}>Importa</Btn><Btn pri icon="plus" onClick={mk}>Nuovo mazzo</Btn></Head>
      <div className="dgrid">{l.map((d) => <DeckCard key={d.id} d={d} big />)}<button className="dkn big" onClick={mk}><I n="plus" s={30} c="var(--accent)" /><b>Nuovo mazzo</b><small>Parti da una carta o da un'idea</small></button></div>
      <div className="ban3"><div><b>50</b><span>carte esatte nel mazzo principale</span></div><div><b>0–5</b><span>Digi-Egg</span></div><div><b>4</b><span>copie al massimo per numero di carta</span></div><div><b>{BAN.banned.length}</b><span>bandite · {BAN.restricted.length} limitate · {BAN.pairs.length} coppie vietate</span></div><p>Lista ban in vigore dal {banEffective()}. <a href={banSource()} target="_blank" rel="noreferrer">Fonte ufficiale ↗</a></p></div>
      {imp ? <Imp label="Crea mazzo" close={() => setImp(false)} done={(c: any) => { setImp(false); openDeck(newDeck("Mazzo importato", c).id); }} /> : null}
    </div>
  );
}
// ricerca sempre aperta accanto al mazzo: si aggiunge con + oppure trascinando la carta
function Add({ d }: { d: any }) {
  const t = useTheme();
  const [q, setQ] = useKept("q", ""), [f, setF] = useKept<Filters>("f", () => ({ ...EMPTY, color: deckColors(d).slice(0, 2).map((x) => x[0]).join("|") })), [n, setN] = useKept("n", 30), [mine, setMine] = useKept("mine", false);
  // tornando dalla scheda di una carta anche l'elenco è al punto di prima
  const box = useRef<HTMLDivElement>(null), [top] = useState({ y: 0 }), [y0] = useKept("res", top);
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = y0.y; }, []);
  const l = useMemo(() => { const nq = normQ(q); let a = srcCards(f, CARDS).filter((c) => deckable(c) && cardMatches(c, nq, f) && (!mine || owned(c))); if (nq) a = a.map((c, j) => ({ c, j, r: relevance(c, nq) })).sort((x, y) => x.r - y.r || x.j - y.j).map((o) => o.c); return a; }, [q, f, mine]);
  const tg = (k: "color" | "lv" | "ct", v: string) => { if (k === "color") { const a = fl(f, k); setF({ ...f, color: (a.includes(v) ? a.filter((x) => x !== v) : a.concat(v)).join("|") }); } else setF({ ...f, [k]: f[k] === v ? "" : v }); };
  return (
    <aside className="dadd"><div className="fh"><h3>Aggiungi carte</h3><small>{it(l.length)}</small></div><Field q={q} setQ={setQ} ph="Cerca per nome, codice, testo…" />
      <div className="cl">{Object.keys(COLORS).map((x) => <button key={x} title={x} className={cx(fl(f, "color").includes(x) && "on")} onClick={() => tg("color", x)}><i style={{ background: t.cards[x] }} /></button>)}</div>
      <div className="fw">{["Lv.2", "Lv.3", "Lv.4", "Lv.5", "Lv.6", "Lv.7"].map((x) => <button key={x} className={cx("fc", f.lv === x && "on")} onClick={() => tg("lv", x)}>{x}</button>)}{["Tamer", "Option"].map((x) => <button key={x} className={cx("fc", f.ct === x && "on")} onClick={() => tg("ct", x)}>{x}</button>)}<button className={cx("fc", mine && "on")} onClick={() => setMine(!mine)}>Possedute</button></div>
      <div className="res" ref={box} onScroll={(e) => { const x = e.currentTarget; y0.y = x.scrollTop; if (x.scrollTop + x.clientHeight > x.scrollHeight - 300) setN((v) => Math.min(v + 30, l.length)); }}>{l.slice(0, n).map((c) => { const k = inDeck(d, c), mx = codeTotal(d, c.code) >= maxCopies(c); return (
        <article key={c.k} className={cx(k && "in")} draggable onDragStart={(e) => e.dataTransfer.setData("k", c.k)}><div className="im" onClick={() => openCard(c, l, d.id)}><Img c={c} w={140} />{k ? <em>×{k}</em> : null}</div><b>{c.name}</b><small>{c.code} · <i style={{ color: RARC[c.rar.trim()] }}>{c.rar}</i>{owned(c) ? " · ne hai " + owned(c) : ""}</small><Qty v={k} max={mx} set={(v) => { if (v < k) deckSet(d, c, v); else { const r = deckAdd(d, c, v - k); if (!r.a && r.er) toast(r.er); } }} /></article>); })}</div>
    </aside>
  );
}
const avail = (d: any) => deckAvailability(d.cards, (k) => (BYKEY[k] ? BYKEY[k].code : null), (c) => (BYCODE[c] || []).map((x) => x.k), (k) => S.qty[k] || 0);
export function Mazzo() {
  const { id } = useLocalSearchParams<any>(), t = useTheme();
  useStore();
  const d = deckById(id), [imp, setImp] = useState(false), [cv, setCv] = useState(false), [cf, setCf] = useState(""), [sel, setSel] = useKept("sel", ""), [name, setName] = useState(d ? d.name : ""), [ov, setOv] = useState(false);
  if (!d) return <div className="wrap"><p className="mut c">Mazzo non trovato.</p></div>;
  const st = deckStats(d), gs = dkGroups(d), cu = deckCurve(d), mxv = Math.max(1, ...cu.map((x) => x[1])), av = avail(d), cols = deckColors(d), tc = cols.reduce((a, b) => a + b[1], 0) || 1;
  const comp: any = { Digimon: 0, Tamer: 0, Option: 0, "Digi-Egg": 0 }; deckGroups(d).forEach(([, l]) => l.forEach((c) => (comp[isEgg(c) ? "Digi-Egg" : /^Digimon/.test(c.ct) ? "Digimon" : c.ct === "Tamer" ? "Tamer" : "Option"] += d.cards[c.k])));
  const oth = st.problems.filter((x) => !/ora ne mancano/.test(x)), all = gs.flatMap((g) => g[1]);
  const save = () => { const v = name.trim(); if (v && v !== d.name) { d.name = v; d.upd = Date.now(); saveDecks(); } };
  return (
    <div className="pg-deck">
      <Add d={d} />
      <div className={cx("dmain", ov && "ov")} onDragOver={(e) => { e.preventDefault(); setOv(true); }} onDragLeave={() => setOv(false)} onDrop={(e) => { setOv(false); const c = BYKEY[e.dataTransfer.getData("k")]; if (c) { const r = deckAdd(d, c, 1); if (!r.a) toast(r.er); } }}>
        <header className="dh"><button className="ib" aria-label="Indietro" onClick={() => router.navigate("/mazzi")}><I n="left" /></button><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label="Nome del mazzo" />
          <div className="rt"><Btn icon="copy" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(deckText(d)); toast("Lista copiata negli appunti."); }}>Esporta</Btn><Btn icon="up" onClick={() => setImp(true)}>Importa</Btn><button className="ib b" title="Modifica copertina" onClick={() => setCv(true)}><I n="img" /></button><button className="ib b" title="Svuota o elimina" onClick={() => setCf("del")}><I n="trash" c="var(--red)" /></button></div></header>
        {gs.map(([g, l]) => <section className="dg1" key={g} id={"g-" + g}><h3>{g}<small>{l.reduce((m, c) => m + d.cards[c.k], 0)}</small></h3><div className="piles">{l.map((c) => { const n = d.cards[c.k], k = Math.min(n, 4), have = owned(c); return (
          <div key={c.k} className={cx("pile", sel === c.k && "on")} style={{ width: 104 + (k - 1) * 15 }} onClick={() => setSel(sel === c.k ? "" : c.k)} title={c.name}><div className="pc">{Array.from({ length: k }).map((_, i) => <Img key={i} c={c} w={120} />)}<em>×{n}</em>{sel === c.k ? <div className="pb"><Qty v={n} max={codeTotal(d, c.code) >= maxCopies(c)} set={(v) => { if (v < n) deckSet(d, c, v); else { const r = deckAdd(d, c, v - n); if (!r.a) toast(r.er); } }} /><button className="lk" onClick={(e) => { e.stopPropagation(); openCard(c, all, d.id); }}>Scheda</button></div> : null}</div><b>{c.name}</b><small className={have >= n ? "okc" : ""}>{have >= n ? "✓ ce l'hai" : "ne hai " + have + " di " + n}</small></div>); })}</div></section>)}
        {!gs.length ? <p className="mut c">Il mazzo è vuoto. Trascina qui una carta dalla colonna a sinistra, oppure premi +.</p> : null}
      </div>
      <aside className="dst">
        <div className="two"><div><small>Principale</small><b className={st.main === 50 ? "okc" : ""}>{st.main} / 50</b><Line h={st.main} n={50} c={st.main > 50 ? "var(--red)" : "var(--accent)"} /></div><div><small>Digi-Egg</small><b className={st.egg <= 5 ? "okc" : ""}>{st.egg} / 5</b><Line h={st.egg} n={5} c="var(--accent)" /></div></div>
        {!st.problems.length ? <p className="msg ok">✓ Mazzo valido secondo le regole e la lista ban in vigore dal {banEffective()}.</p> : <>{st.main < 50 ? <p className="msg inc">Bozza · {50 - st.main === 1 ? "manca 1 carta" : "mancano " + (50 - st.main) + " carte"} al mazzo principale</p> : null}{oth.length ? <div className="msg bad">{oth.map((x) => <p key={x}>{x}</p>)}</div> : null}</>}
        <section><h5>Curva</h5><div className="curve">{cu.map(([g, n]) => <button key={g} onClick={() => { const e = document.getElementById("g-" + g); e && scrollTo({ top: e.offsetTop - 90, behavior: "smooth" }); }}><small>{n}</small><i style={{ height: Math.max(2, (n / mxv) * 64), background: /^Lv/.test(g) ? "var(--accent)" : "var(--cyan)" }} /><small>{g === "Tamer" ? "Tam." : g === "Option" ? "Opt." : g}</small></button>)}</div></section>
        <section><h5>Composizione</h5><div className="four">{Object.keys(comp).map((k) => <div key={k}><b>{comp[k]}</b><small>{k}</small></div>)}</div></section>
        <section><h5>Colori</h5><div className="cbar">{cols.map(([x, n]) => <i key={x} style={{ flex: n / tc, background: t.cards[x] }} />)}</div><p className="cleg">{cols.map(([x, n]) => <span key={x}><i style={{ background: t.cards[x] }} />{x} {n}</span>)}</p></section>
        <section><h5>Dalla tua collezione</h5><div className="av"><p>Per giocare<b>{av.playable} / {av.required}</b></p><Line h={av.playable} n={av.required} c="var(--accent)" /><p>Versioni scelte<b>{av.exact} / {av.required}</b></p><Line h={av.exact} n={av.required} c="var(--cyan)" /></div><Btn className="w" onClick={() => go("/lista/" + d.id)}>Lista degli acquisti<I n="arrow" s={16} /></Btn></section>
      </aside>
      {imp ? <Imp label="Sostituisci il contenuto" close={() => setImp(false)} done={(c: any) => { d.cards = c; d.upd = Date.now(); saveDecks(); setImp(false); }} /> : null}
      {cv ? <div className="modal" onClick={() => setCv(false)}><div className="w" onClick={(e) => e.stopPropagation()}><h3>Copertina del mazzo</h3><div className="covs">{all.map((c) => <button key={c.k} onClick={() => { d.cover = c.k; saveDecks(); setCv(false); }}><Img c={c} w={120} /></button>)}</div></div></div> : null}
      {cf ? <div className="modal" onClick={() => setCf("")}><div onClick={(e) => e.stopPropagation()}><h3>Svuotare o eliminare il mazzo?</h3><p className="mut">Svuotando togli tutte le carte dalla lista. Eliminando, il mazzo viene cancellato definitivamente.</p><div className="rb"><Btn onClick={() => setCf("")}>Annulla</Btn><Btn onClick={() => { d.cards = {}; saveDecks(); setCf(""); }}>Svuota</Btn><Btn pri onClick={() => { deleteDeck(d.id); router.navigate("/mazzi"); }}>Elimina</Btn></div></div></div> : null}
    </div>
  );
}
export function Lista() {
  const { id, m } = useLocalSearchParams<any>();
  useStore(); usePrices();
  const [mode, setMode] = useKept<"play" | "exact">("mode", m === "exact" ? "exact" : "play"), d = deckById(id);
  if (!d) return <div className="wrap"><p className="mut c">Mazzo non trovato.</p></div>;
  const av = avail(d), est = buyExact(av, (k) => (BYKEY[k] ? euroCents(bestVal(BYKEY[k])) : null));
  const rows = mode === "play" ? av.byCode.map((x) => ({ c: (baseOf(x.code) || BYCODE[x.code][0]) as Card, need: x.need, have: x.have, miss: x.missing, unit: null as any, total: null as any })) : est.rows.map((x) => ({ c: BYKEY[x.k], need: x.need, have: x.have, miss: x.missing, unit: x.unit, total: x.total }));
  const tot = rows.reduce((a, x) => a + x.miss, 0);
  const copy = () => { navigator.clipboard && navigator.clipboard.writeText(listText(d.name, mode, rows.map((x) => ({ n: x.miss, code: x.c.code, name: x.c.name, ver: mode === "exact" ? verName(x.c) : undefined, total: x.total })), av.unresolved, est)); toast("Lista copiata negli appunti."); };
  return (
    <div className="wrap pg-buy">
      <Head back={() => openDeck(d.id)} title="Lista degli acquisti" sub={d.name}><Seg big v={mode} set={setMode} opts={[["play", "Per giocare"], ["exact", "Versioni scelte"]]} /></Head>
      <div className="side r2"><div>
        <p className="mut">{mode === "play" ? "Copie che ti servono per giocare il mazzo: va bene qualsiasi stampa dello stesso numero di carta, quelle che hai già contano. La stampa da comprare la scegli tu." : "Copie che ti mancano nelle stampe precise scelte nel mazzo, con una stima del prezzo."}</p>
        <table className="buy"><thead><tr><th>Carta</th><th>{mode === "exact" ? "Versione" : "Ne hai"}</th>{mode === "exact" ? <><th><CmMark size={15} />Cardmarket</th><th><CtMark size={15} />CardTrader</th></> : null}<th className="n">Mancano</th>{mode === "exact" ? <th className="n">Totale</th> : null}</tr></thead><tbody>
          {rows.map((x) => <tr key={x.c.k} onClick={() => openCard(x.c, rows.map((y) => y.c))}><td><div className="bc"><Img c={x.c} w={44} /><span><b>{x.c.name}</b><small>{x.c.code} · <i style={{ color: RARC[x.c.rar.trim()] }}>{x.c.rar}</i></small></span></div></td><td>{mode === "exact" ? verName(x.c) : x.have + " di " + x.need}</td>{mode === "exact" ? <><td><a href={cmUrl(x.c) || undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{cmVal(x.c) == null ? "N/D" : eur(cmVal(x.c)) + " ↗"}</a></td><td><a href={ctUrl(x.c) || undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{ctVal(x.c) == null ? "N/D" : eur(ctVal(x.c)) + " ↗"}</a></td></> : null}<td className="n q">× {x.miss}</td>{mode === "exact" ? <td className="n"><b>{x.total == null ? "N/D" : centsText(x.total)}</b></td> : null}</tr>)}</tbody></table>
        {!rows.length ? <p className="msg ok">{mode === "play" ? "Hai già tutte le copie per giocare questo mazzo." : "Hai già tutte le versioni scelte."}</p> : null}
      </div><aside className="pset sum"><small>Copie da cercare</small><strong className="tot">{tot}</strong>{mode === "exact" ? <><small>{est.unpriced ? "Subtotale stimato" : "Stima"}</small><strong className="tot ac">{est.priced ? centsText(est.cents) : "Non disponibile"}</strong>{est.unpriced ? <small className="mut">{est.unpriced} copie senza quotazione, non conteggiate.</small> : null}<small className="mut">Senza spedizioni, al prezzo più basso tra Cardmarket ({cmDate()}) e CardTrader ({ctDate()}).</small></> : null}<Btn pri icon="copy" className="w" onClick={copy}>Copia lista</Btn></aside></div>
    </div>
  );
}
export { banNote, deckState };
