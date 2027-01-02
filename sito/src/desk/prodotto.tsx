import { dec, noteL, tx } from "../i18n";
import React, { useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { PRODUCTS, SETBY, TYPES, UPCOMING, cardsOfSet, daysTo, itDate, normQ, packUrl, logoUrl, relevance, setGroups, soonSet, typeOf, upBadge, upWhen, alyProd, useData } from "../data";
import { AlyDesk } from "./alysion";
import { CardSortT, sortCards } from "../cardSort";
import { EMPTY, Filters, anyFlt, cardMatches } from "../filters";
import { heroTint } from "../heroPalette";
import { owned, setStats, useStore } from "../store";
import { dateOf, qtyOf } from "./carte";
import { Active, Filt, Sort, cnt } from "./flt";
import { goBack, Btn, Cut, Field, Grid, I, Line, Seg, Size, cx, hasCut, it, useKept, wideArt, wideSrc } from "./kit";

const REG: Record<string, string> = { Europe: tx("Europa"), "North America": tx("Nord America"), "Latin America": tx("America Latina"), Oceania: "Oceania", "United States": tx("Stati Uniti"), "Other regions": tx("Altre regioni") };
const back = () => goBack("/prodotti");
function Info({ code, type, col }: { code: string; type: string; col: string }) {
  const p: any = PRODUCTS[code];
  if (!p) return null;
  const big: [string, string][] = [], oth: string[] = [];
  const tm = p.types && p.types.match(/^([\d+]+) types?(?: in total)? ?(\+ ?\d+)?(?: types?)?$/);
  if (tm) big.push([tm[1] + (tm[2] ? tm[2].replace(" ", "") : ""), tx("carte diverse")]);
  (p.cont || []).forEach((x: string) => { let m = x.match(/^1 Booster Pack contains (\d+) cards/i); if (m) return big.push([m[1], tx("carte per busta")]); if ((m = x.match(/^1 Box contains (\d+) Booster Packs/i))) return big.push([m[1], tx("buste per box")]); if ((m = x.match(/^Pre-Constructed Deck x1 \((\d+) cards\)/i))) return big.push([m[1], tx("carte nel mazzo")]); oth.push(x); });
  const soon = !!UPCOMING.find((u) => u.code === code), rel = (p.rel || []).filter((x: any) => soon || daysTo(x[1].length === 7 ? x[1] + "-01" : x[1]) <= 0);
  const booster = (p.cont || []).some((x: string) => /^1 Booster Pack contains/i.test(x));
  const pk = packUrl(code);
  return (
    <aside className="pinfo">
      {pk ? <div className="pk"><img src={pk} alt={tx("Confezione di {0}", code)} /></div> : null}
      {big.length ? <div className="nums">{big.slice(0, 3).map(([v, l]) => <div key={l}><b>{v}</b><small>{l}</small></div>)}</div> : null}
      <dl>
        {rel.length ? <><dt>{tx("Uscita")}</dt><dd>{rel.map((x: any, i: number) => <p key={i}>{itDate(x[1])}{x[0] ? <small>{x[0].split("/").map((r: string) => REG[r] || r).join(", ")}</small> : null}</p>)}</dd></> : null}
        {p.pre && (soon || daysTo(p.pre) <= 0) ? <><dt>Pre-release</dt><dd>{itDate(p.pre)}</dd></> : null}
        {p.price ? <><dt>{tx("Prezzo")}</dt><dd>{dec(p.price[1])}{p.price[0] === "USD" ? " $" : " ¥"}{type === "ST" ? tx(" a mazzo") : booster ? tx(" a busta") : ""}</dd></> : null}
        {oth.length ? <><dt>{tx("Contenuto")}</dt><dd>{oth.map((x) => <p key={x}>{x}</p>)}</dd></> : null}
      </dl>
      {p.rar && p.rar.length ? <><h5>{tx("Rarità")}</h5><ul className="rar">{p.rar.slice().reverse().map((x: any, i: number) => <li key={x[0]}>{x[0]}<b style={{ color: i < 2 ? col : undefined }}>{x[1]}</b></li>)}</ul></> : null}
      <p className="off"><small>{tx("Dati ufficiali Bandai")}{p.price && p.price[0] === "USD" ? tx(" · prezzo consigliato USA") : ""}.</small>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{tx("Pagina ufficiale ↗")}</a> : null}</p>
    </aside>
  );
}
export default function Pagina() {
  const { id } = useLocalSearchParams<any>(), dv = useData(), p = useMemo(() => alyProd(id), [id, dv]);
  return p ? <AlyDesk key={p.id} p={p} /> : <Prodotto />;
}
function Prodotto() {
  const { id, q: q0, qm, miss: m0 } = useLocalSearchParams<any>();
  const sv = useStore();
  const up0 = String(id).startsWith("up-") ? UPCOMING.find((u) => u.code === id.slice(3)) : undefined;
  const s = SETBY[id], code = s ? s.code : up0 ? up0.code : "";
  const up = up0 || (s && soonSet(s) ? UPCOMING.find((u) => u.code === code) : undefined);
  const [q, setQ] = useKept("q", q0 || ""), [f, setF] = useKept<Filters>("f", { ...EMPTY, qm: qm || "" }), [fo, setFo] = useKept("fo", false), [own, setOwn] = useKept("own", false), [miss, setMiss] = useKept("miss", m0 === "1"), [sort, setSort] = useKept<CardSortT>("sort", { k: "num", d: 1 });
  const { gs, flat } = useMemo(() => {
    if (!s) return { gs: [], flat: [] as any[] };
    const nq = normQ(q);
    let l = cardsOfSet(s.id).filter((c) => cardMatches(c, nq, f) && (!miss || !owned(c)));
    if (nq && f.qm !== "text") l = l.map((c, j) => ({ c, j, r: relevance(c, nq) })).sort((a, b) => a.r - b.r || a.j - b.j).map((o) => o.c);
    let g = setGroups(s.id, l, !nq).filter((x) => x[1].length);
    if (sort.k !== "num") g = g.map(([t, a]) => [t, sortCards(a, sort, dateOf, qtyOf)] as any);
    return { gs: g, flat: l };
  }, [id, q, f, miss, sort, miss || sort.k !== "num" ? sv : 0]);
  if (!s && !up0) return <div className="wrap"><p className="mut c">{tx("Prodotto non trovato.")}</p></div>;
  const st = s ? setStats()[s.id] : { h: 0, n: 0 }, type = s ? s.type : typeOf(code), col = heroTint(code).accent, name = s ? s.name : up0!.name;
  const lg = logoUrl(code), cut = hasCut(code, "prod"), nS = s ? cardsOfSet(s.id).filter((c) => !c.suf).length : 0;
  return (
    <div className="pg-set" style={{ "--c": col, "--tint": col } as any}>
      <div className="ban"><div className="bg" style={{ backgroundImage: "url(" + wideArt(code) + ")" }} /><div className="art">{wideSrc(code) || !cut ? <img src={wideArt(code) || packUrl(code) || ""} alt="" /> : <Cut code={code} sec="prod" />}</div><div className="fade" />
        <div className="wrap"><button className="bk" onClick={back}><I n="left" s={18} />{tx("Prodotti")}</button>
          <div className="tl"><span className="tag c">{TYPES[type]}</span><span className="tag">{code}</span></div><h1>{name}</h1>
          {up ? <p className="soon"><b>{tx("In arrivo · ")}{upWhen(up)}</b><span>{upBadge(up)}{s ? tx(" · {0} carte{1} svelate.", nS, (cardsOfSet(s.id).length - nS ? tx(" e {0} alternative art", (cardsOfSet(s.id).length - nS)) : "")) : ""}</span></p> : null}
          {!up && st.n ? <div className="own"><Line h={st.h} n={st.n} s={6} c={st.h === st.n ? "var(--ok)" : col} /><p><span><b>{st.h}</b> / {st.n}{tx(" carte · ")}{Math.floor((st.h / st.n) * 100)}%</span>{st.h < st.n ? <button className="lk" style={{ color: col }} onClick={() => setMiss(!miss)}>{miss ? tx("Mostra tutte") : tx("Vedi le {0} mancanti →", (st.n - st.h))}</button> : <b className="okc">{tx("Completo")}</b>}</p></div> : null}
        </div>{lg && !up ? <img className="lg" src={lg} alt="" /> : null}</div>
      <div className="wrap side r">
        <Info code={code} type={type} col={col} />
        <div>
          {s ? <>
            <div className="tb"><Field q={q} setQ={setQ} ph={tx("Cerca in {0}, es. Agumon", code)} /><Btn icon="filter" className={cx(fo && "on")} onClick={() => setFo(!fo)}>{tx("Filtri")}{cnt(f, true) ? <i className="nb">{cnt(f, true)}</i> : null}</Btn><Sort s={sort} set={setSort} /><Seg v={own} set={setOwn} opts={[[false, tx("Tutte")], [true, tx("Possedute")]]} /><Size /></div>
            {fo ? <div className="finl"><Filt f={f} setF={setF} lockExp /></div> : null}
            <Active f={f} setF={setF} lockExp extra={miss ? <button onClick={() => setMiss(false)}>{tx("Mancanti")}<b>✕</b></button> : null} />
            {gs.map(([t, l]) => <section key={t} className="grp"><h3>{t}<small>{it(l.length)}</small></h3><Grid list={l} own={own} step={48} kn={"n" + t} /></section>)}
            {!flat.length ? <p className="mut c">{miss && !q && !anyFlt(f) ? tx("Prodotto completo.") : tx("Nessun risultato.")}</p> : null}
          </> : <p className="mut c">{noteL(up0!.note || "")}<br />{tx("Nessuna carta svelata.")}</p>}
        </div>
      </div>
    </div>
  );
}
