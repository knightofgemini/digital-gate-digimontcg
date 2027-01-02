import { tx } from "../i18n";
import React, { useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Card, SETBY, SETS, cardsOfSet, hostSet, monthLabel, normQ, relevance, soonSet, logoUrl } from "../data";
import { EMPTY, Filters, allVers, anyFlt, cardMatches } from "../filters";
import { heroTint } from "../heroPalette";
import { openSet } from "../nav";
import { bestVal, cmVal, ctVal, eurN, eurT, usePrices } from "../prices";
import { CmMark, CtMark } from "../shops";
import { S, collStats, favCards, favCount, listById, listDelete, listNew, owned, setStats, useStore } from "../store";
import { Drop } from "./drop";
import { Active, Filt, cnt } from "./flt";
import { Btn, Field, Grid, Head, I, Line, Seg, Size, cx, it, useKept, go } from "./kit";

const FS: [string, string][] = [["recent", tx("Aggiunte di recente")], ["price", tx("Prezzo più alto")], ["cheap", tx("Prezzo più basso")], ["name", tx("Nome")], ["num", tx("Numero")]];
function Stats() {
  const c = collStats(), st = setStats(), str = SETS.filter((x) => !soonSet(x) && st[x.id] && st[x.id].h), done = str.filter((x) => st[x.id].h === st[x.id].n).length;
  const T: [string, string, string, string][] = [[tx("Carte totali"), it(c.copies), "", tx("Doppioni inclusi.")], [tx("Carte diverse"), it(c.codes), it(c.codesTotal), tx("Una per codice, es. BT1-010.")], [tx("Versioni"), it(c.versions), it(c.versionsTotal), tx("Alternative Art, SP, ristampe e Pre-release incluse.")], [tx("Doppioni"), it(c.dup), "", tx("Versioni con più di una copia.")], [tx("Prodotti completi"), it(done), it(str.length), tx("Sui prodotti iniziati.")]];
  return <div className="stats">{T.map(([l, v, s, n]) => <div key={l}><p>{l}</p><b>{v}{s ? <i> / {s}</i> : null}</b><small>{n}</small></div>)}</div>;
}
function PerSet({ exp, set }: { exp: string; set: (s: string) => void }) {
  const [all, setAll] = useState(false);
  const st = setStats(), l = SETS.filter((x) => !soonSet(x) && st[x.id] && st[x.id].h).sort((a, b) => st[b.id].h / st[b.id].n - st[a.id].h / st[a.id].n || (a.date < b.date ? 1 : -1));
  return (
    <aside className="pset"><div className="fh"><h3>{tx("Prodotti iniziati")}</h3>{l.length > 8 ? <button className="lk" onClick={() => setAll(!all)}>{all ? tx("Mostra meno") : tx("Tutti ({0})", l.length)}</button> : null}</div>
      {(all ? l : l.slice(0, 8)).map((x) => { const s = st[x.id], f = s.h === s.n, lg = logoUrl(x.code); return (
        <button key={x.id} className={cx("psr", exp === x.id && "on")} onClick={() => set(exp === x.id ? "" : x.id)}><span className="lo">{lg ? <img src={lg} alt="" /> : <b>{x.code}</b>}</span><span className="nm"><b>{x.name}</b><small>{x.code}{x.date[0] !== "0" ? " · " + monthLabel(x.date) : ""}</small></span><strong style={{ color: f ? "var(--ok)" : undefined }}>{Math.floor((s.h / s.n) * 100)}%</strong><Line h={s.h} n={s.n} c={f ? "var(--ok)" : heroTint(x.code).accent} /><small className="hn">{s.h}/{s.n}</small></button>); })}
      {exp ? <button className="btn" onClick={() => openSet(exp, "coll")}>{tx("Apri ")}{SETBY[exp].code}<I n="arrow" s={16} /></button> : null}
    </aside>
  );
}
function Lists({ v, set }: { v: string; set: (s: string) => void }) {
  const [nw, setNw] = useState<string | null>(null), [del, setDel] = useState(false), L = v ? listById(v) : null;
  const n = (l: any) => Object.keys(l.k).filter((k) => S.fav.f[k]).length;
  return (
    <aside className="pset ls"><div className="fh"><h3>{tx("Liste")}</h3></div>
      <button className={cx("lsr", !v && "on")} onClick={() => set("")}><I n="heart" s={17} fill c="var(--accent)" />{tx("Tutte le preferite")}<i>{favCount()}</i></button>
      {S.fav.l.map((l) => <button key={l.id} className={cx("lsr", v === l.id && "on")} onClick={() => { set(l.id); setDel(false); }}><I n="list" s={17} />{l.n}<i>{n(l)}</i></button>)}
      {nw == null ? <button className="lsr new" onClick={() => setNw("")}><I n="plus" s={17} c="var(--accent)" />{tx("Nuova lista")}</button> : <form onSubmit={(e) => { e.preventDefault(); if (nw.trim()) set(listNew(nw.trim()).id); setNw(null); }}><input className="inp" autoFocus value={nw} onChange={(e) => setNw(e.target.value)} placeholder={tx("Nome della lista")} /></form>}
      {L ? <button className="lk del" onClick={() => { if (!del) return setDel(true); listDelete(L.id); set(""); }}>{del ? tx("Conferma: elimina la lista “{0}”", L.n) : tx("Elimina la lista “{0}”", L.n)}</button> : null}
    </aside>
  );
}
function Wish({ list }: { list: Card[] }) {
  let a = 0, b = 0, m = 0, na = 0, nb = 0, nm = 0;
  list.forEach((c) => { const x = cmVal(c), y = ctVal(c), z = bestVal(c); x != null ? (a += x) : na++; y != null ? (b += y) : nb++; z != null ? (m += z) : nm++; });
  const nn = (n: number) => (n ? (n === 1 ? tx("1 carta senza prezzo") : tx("{0} carte senza prezzo", n)) : "");
  return (
    <aside className="pset wi"><div className="fh"><h3>{tx("Costo totale")}</h3></div><p className="mut">{it(list.length)} {list.length === 1 ? tx("preferita non posseduta") : tx("preferite non possedute")}</p><strong className="tot">{eurT(m)}</strong><small className="mut">{tx("Al prezzo più basso tra i due negozi.")}</small>
      <div className="sh2"><p><CmMark size={16} />Cardmarket<b>{eurT(a)}</b><small>{nn(na)}</small></p><p><CtMark size={16} />CardTrader<b>{eurT(b)}</b><small>{nn(nb)}</small></p></div>{nm ? <small className="mut">{nn(nm)}{nm === 1 ? tx(", esclusa") : tx(", escluse")}{tx(" dal totale.")}</small> : null}</aside>
  );
}
export default function Collezione() {
  const p = useLocalSearchParams<any>();
  const sv = useStore(), pv = usePrices();
  const [view, setV] = useKept<"all" | "fav" | "wish">("v", p.v || "all"), [q, setQ] = useKept("q", ""), [f, setF] = useKept<Filters>("f", EMPTY), [fo, setFo] = useState(false), [fl, setFl] = useKept("fl", ""), [so, setSo] = useKept("so", "");
  const L = fl ? listById(fl) : null, sort = so || (view === "wish" ? "price" : "recent");
  const { list, scope } = useMemo(() => {
    const nq = normQ(q); let src: Card[];
    if (view === "all") src = (f.exp && SETBY[f.exp] ? cardsOfSet(f.exp) : allVers()).filter((c) => owned(c) > 0);
    else { src = favCards().filter((c) => (L && view === "fav" ? !!L.k[c.k] : true) && (!f.exp || hostSet(c) === f.exp)); if (view === "wish") src = src.filter((c) => !owned(c)); }
    let l = src.filter((c) => cardMatches(c, nq, f));
    if (nq) l = l.map((c, j) => ({ c, j, r: relevance(c, nq) })).sort((a, b) => a.r - b.r || a.j - b.j).map((o) => o.c);
    else if (view !== "all") { const by: any = { recent: (a: Card, b: Card) => (S.fav.f[b.k] || 0) - (S.fav.f[a.k] || 0), price: (a: Card, b: Card) => (bestVal(b) || -1) - (bestVal(a) || -1), cheap: (a: Card, b: Card) => (bestVal(a) ?? 1e9) - (bestVal(b) ?? 1e9), name: (a: Card, b: Card) => (a.name < b.name ? -1 : 1), num: (a: Card, b: Card) => (a.code < b.code ? -1 : 1) }; l = l.slice().sort(by[sort]); }
    return { list: l, scope: src };
  }, [q, f, view, fl, sort, sv, pv]);
  const miss = favCards().filter((c) => !owned(c)).length;
  const al = (c: Card) => { const a = S.fav.a[c.k]; if (a == null) return null; const v = bestVal(c), h = v != null && v <= a; return <span className={cx("alb", h && "hit")}>{h ? tx("↓ Sceso sotto ") : tx("Avviso a ")}{eurN(a)} €</span>; };
  return (
    <div className="wrap pg-coll">
      <Head title={tx("Collezione")}><Seg big v={view} set={(v) => { setV(v); setFl(""); setF(EMPTY); }} opts={[["all", tx("Possedute")], ["fav", tx("Preferite")], ["wish", <>Wishlist{miss ? <i>{miss}</i> : null}</>]]} /></Head>
      {view === "all" ? <Stats /> : null}
      <div className="side l">
        {view === "all" ? <PerSet exp={f.exp} set={(e) => setF({ ...f, exp: e })} /> : view === "fav" ? <Lists v={fl} set={setFl} /> : <Wish list={scope} />}
        <div>
          <div className="tb"><h2>{view === "all" ? (f.exp ? SETBY[f.exp].name : tx("Carte possedute")) : view === "wish" ? tx("Carte mancanti") : L ? L.n : tx("Preferite")}<small>{it(list.length)}{view === "all" ? (list.length === 1 ? tx(" versione") : tx(" versioni")) : ""}</small></h2><Field q={q} setQ={setQ} ph={view === "all" ? tx("Cerca nella collezione…") : view === "fav" ? tx("Cerca nelle preferite…") : tx("Cerca nella wishlist…")} />{view !== "all" ? <Drop line label={tx("Ordina per")} opts={FS.map(([v, l]) => ({ v, l }))} sel={[sort]} pick={setSo} /> : null}<Btn icon="filter" className={cx(fo && "on")} onClick={() => setFo(!fo)}>{tx("Filtri")}{cnt(f, true) ? <i className="nb">{cnt(f, true)}</i> : null}</Btn><Size /></div>
          {fo ? <div className="finl"><Filt f={f} setF={setF} lockExp /></div> : null}
          <Active f={f} setF={setF} lockExp extra={f.exp ? <button onClick={() => setF({ ...f, exp: "" })}>{SETBY[f.exp].code}<b>✕</b></button> : null} />
          {list.length ? <Grid list={list} extra={view === "all" ? undefined : al} /> : anyFlt(f) || q || view !== "all" ? <p className="mut c">{anyFlt(f) || q ? tx("Nessun risultato.") : !favCount() ? tx("Nessuna carta preferita. Premi il cuore su una carta per aggiungerla.") : view === "wish" ? tx("Nessuna preferita mancante.") : tx("Lista vuota.")}</p> : <div className="emp"><h3>{tx("Nessuna carta in collezione")}</h3><p className="mut">{tx("Premi + sotto una carta per aggiungerla.")}</p><div><Btn pri icon="search" onClick={() => go("/carte")}>{tx("Cerca carte")}</Btn><Btn icon="up" onClick={() => go("/info")}>{tx("Importa il backup")}</Btn></div></div>}
        </div>
      </div>
    </div>
  );
}
export { router };
