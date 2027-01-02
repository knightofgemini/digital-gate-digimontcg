import { tx } from "../i18n";
import React, { useEffect, useMemo, useRef } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ALYCARDS, CARDS, Fmt, SETBY, normQ, relevance, useData } from "../data";
import { CardSortT, sortCards } from "../cardSort";
import { EMPTY, Filters, alyFlt, cardMatches, qmHolder, srcCards } from "../filters";
import { owned, useStore } from "../store";
import { ALYGROUPS, inAlyGroup } from "../items";
import { Active, Filt, Sort } from "./flt";
import { Btn, Field, Grid, HIST, Head, Seg, Size, go, it, useKept } from "./kit";

const S0: CardSortT = { k: "recent", d: 1 };
export const dateOf = (id: string) => (SETBY[id] ? SETBY[id].date : "");
export const qtyOf = (k: string) => owned({ k } as any);
export default function Carte() {
  const p = useLocalSearchParams<{ q?: string; flt?: string; t?: string }>();
  const init = () => { try { return { ...EMPTY, ...JSON.parse(p.flt || "{}") }; } catch { return EMPTY; } };
  const [q, setQ] = useKept("q", p.q || "");
  const [f, setF] = useKept<Filters>("f", init);
  const t0 = useRef(HIST.back ? p.t : undefined);
  useEffect(() => { if (p.t && p.t !== t0.current) { t0.current = undefined; setQ(p.q || ""); setF(init()); } }, [p.t]);
  const [own, setOwn] = useKept("own", false);
  const [sort, setSort] = useKept("sort", S0);
  const [fmt, setFmt] = useKept<Fmt>("fmt", ""), [grp, setGrp] = useKept("grp", "");
  const sv = useStore(), dv = useData();
  const list = useMemo(() => {
    const nq = normQ(q), l = (fmt ? ALYCARDS.filter((c) => inAlyGroup(c, grp)) : srcCards(f, CARDS)).filter((c) => cardMatches(c, nq, f));
    if (sort.k !== "recent") return sortCards(l, sort, dateOf, qtyOf);
    if (!nq || f.qm === "text") return l;
    return l.map((c, j) => ({ c, j, r: relevance(c, nq) })).sort((a, b) => a.r - b.r || a.j - b.j).map((o) => o.c);
  }, [q, f, dv, fmt, grp, sort, sort.k === "own" || sort.k === "miss" ? sv : 0]);
  return (
    <div className="wrap side">
      <Filt f={f} setF={setF} lockExp={!!fmt} aly={!!fmt} />
      <div>
        <Head title={tx("Ricerca carte")} sub={it(list.length) + (list.length === 1 ? tx(" carta") : tx(" carte"))}><Seg big v={fmt} set={(v: Fmt) => { setFmt(v); if (v) setF(alyFlt(f)); }} opts={[["", tx("Cartaceo")], ["aly", "Alysion"]]} /><Btn icon="cam" onClick={() => go("/scansiona")}>{tx("Scansiona")}</Btn></Head>
        <div className="tb"><Field q={q} setQ={setQ} ph={qmHolder(f.qm)} /><Sort s={sort} set={setSort} />{fmt ? null : <Seg v={own} set={setOwn} opts={[[false, tx("Tutte")], [true, tx("Possedute")]]} />}<Size /></div>
        {fmt ? <div className="fw alyg">{ALYGROUPS.map(([v, l]) => <button key={v} className={"fc" + (grp === v ? " on" : "")} aria-pressed={grp === v} onClick={() => setGrp(v)}>{l}</button>)}</div> : null}
        <Active f={f} setF={setF} />
        {list.length ? <Grid list={list} own={own && !fmt} aly={!!fmt} /> : <p className="mut c">{tx("Nessun risultato.")}</p>}
      </div>
    </div>
  );
}
export { router };
