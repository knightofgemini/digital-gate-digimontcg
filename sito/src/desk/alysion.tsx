// Prodotti digitali di Digimon Alysion su computer: stessi dati e regole di rn/src/alyProducts.tsx
import { tx } from "../i18n";
import React, { useMemo } from "react";
import { AlyFan, alyGroups, alyInk, alyMeta, alyTint } from "../alyProducts";
import { ALYT, AlyProd, monthLabel, normQ } from "../data";
import { EMPTY, cardMatches } from "../filters";
import { openSet } from "../nav";
import { useTheme } from "../theme";
import { Field, Fit, Grid, I, Size, goBack, it, useKept } from "./kit";

function ATile({ p, hit }: { p: AlyProd; hit: number }) {
  const t = useTheme();
  return (
    <button className="pt" style={{ "--c": t.cards[alyTint(p)] } as any} onClick={() => openSet(p.id)}>
      <Fit ar={1.16} className="im">{(w, h) => <AlyFan fan={p.fan} w={w} h={h} />}</Fit>
      <div className="bd"><p className="eb" style={{ color: alyInk(p, t) }}>{p.code}{p.date ? " · " + monthLabel(p.date) : ""}</p><b>{p.name}</b><small className={hit > 0 ? "ac" : "mut"}>{hit > 0 ? hit + " " + (hit === 1 ? tx("carta trovata") : tx("carte trovate")) : p.cards.length + tx(" carte")}</small></div>
    </button>
  );
}
export function AlySections({ q, t }: { q: string; t: string }) {
  const gs = alyGroups(q, t);
  return <>{gs.map(([l, a]) => <section className="yr" key={l}><h2>{l}<small>{a.length}</small></h2><div className="pgrid">{a.map((x) => <ATile key={x.p.id} {...x} />)}</div></section>)}{!gs.length ? <p className="mut c">{tx("Nessun risultato.")}</p> : null}</>;
}
export function AlyDesk({ p }: { p: AlyProd }) {
  const t = useTheme(), [q, setQ] = useKept("q", ""), col = t.cards[alyTint(p)];
  const l = useMemo(() => p.cards.filter((c) => cardMatches(c, normQ(q), EMPTY)), [p, q]);
  return (
    <div className="wrap pg-aly" style={{ "--c": col } as any}>
      <button className="bk" onClick={() => goBack("/prodotti")}><I n="left" s={18} />{tx("Prodotti")}</button>
      <header className="alyh"><div className="alyf"><AlyFan fan={p.fan} w={360} h={230} /></div><div><p className="eb" style={{ color: alyInk(p, t) }}>Alysion · {ALYT[p.t]} · {p.code}</p><h1>{p.name}</h1><p className="mut">{alyMeta(p)}</p></div></header>
      <div className="tb"><Field q={q} setQ={setQ} ph={tx("Cerca in {0}, es. Agumon", p.code)} /><small className="mut">{it(l.length)}{l.length === 1 ? tx(" carta") : tx(" carte")}</small><Size /></div>
      {l.length ? <Grid list={l} aly extra={(c) => (p.qty[c.k] ? <em className="xn">×{p.qty[c.k]}</em> : null)} /> : <p className="mut c">{tx("Nessun risultato.")}</p>}
    </div>
  );
}
