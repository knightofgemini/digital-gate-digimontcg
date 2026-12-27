import { tx } from "../i18n";
import React, { useEffect, useMemo, useRef } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { CARDS, SETBY, normQ, relevance, useData } from "../data";
import { CardSortT, sortCards } from "../cardSort";
import { EMPTY, Filters, cardMatches, qmHolder, srcCards } from "../filters";
import { owned, useStore } from "../store";
import { Active, Filt, Sort } from "./flt";
import { Btn, Field, Grid, HIST, Head, Seg, go, it, useKept } from "./kit";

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
  const sv = useStore(), dv = useData();
  const list = useMemo(() => {
    const nq = normQ(q), l = srcCards(f, CARDS).filter((c) => cardMatches(c, nq, f));
    if (sort.k !== "recent") return sortCards(l, sort, dateOf, qtyOf);
    if (!nq || f.qm === "text") return l;
    return l.map((c, j) => ({ c, j, r: relevance(c, nq) })).sort((a, b) => a.r - b.r || a.j - b.j).map((o) => o.c);
  }, [q, f, dv, sort, sort.k === "own" || sort.k === "miss" ? sv : 0]);
  return (
    <div className="wrap side">
      <Filt f={f} setF={setF} />
      <div>
        <Head title={tx("Ricerca carte")} sub={it(list.length) + (list.length === 1 ? tx(" carta") : tx(" carte"))}><Btn icon="cam" onClick={() => go("/scansiona")}>{tx("Scansiona")}</Btn></Head>
        <div className="tb"><Field q={q} setQ={setQ} ph={qmHolder(f.qm)} /><Sort s={sort} set={setSort} /><Seg v={own} set={setOwn} opts={[[false, tx("Tutte")], [true, tx("Possedute")]]} /></div>
        <Active f={f} setF={setF} />
        {list.length ? <Grid list={list} own={own} /> : <p className="mut c">{tx("Nessun risultato.")}</p>}
      </div>
    </div>
  );
}
export { router };
