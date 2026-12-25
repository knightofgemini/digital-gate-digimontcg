import React, { useMemo, useState } from "react";
import { router } from "expo-router";
import { SETS, TYPES, bannerUrl, cardsOfSet, daysTo, fold, monthLabel, normQ, numOf, soonSet, spoilerSet, typeOf, upBadge, upSorted, upWhen, useData } from "../data";
import { heroTint } from "../heroPalette";
import { artFor, useHomeArt } from "../homeArt";
import { COVERS } from "../covers";
import { SetArt } from "../home";
import { openSet, openUpcoming } from "../nav";
import { setStats, useStore } from "../store";
import { Field, Fit, Head, I, Line, Seg, cx, it, useKept } from "./kit";

const CH: [string, string][] = [["ALL", "Tutti"], ["BT", "Booster"], ["EX", "Extra"], ["ST", "Starter"], ["LM", "Limited"], ["PB", "Premium"], ["AL", "Altri"]];
function PTile({ s, up, hit }: any) {
  useHomeArt();
  const st = setStats()[s.id] || { h: 0, n: 0 }, c = heroTint(s.code).accent, ac = s.art || s.code;
  const cov = !!(artFor(ac, "tile") || artFor(ac, "cover") || COVERS[ac]), b = cov ? null : bannerUrl(ac);
  const nw = !up && s.date && daysTo(s.date) >= -60 && daysTo(s.date) <= 0, rev = up && spoilerSet(up.code) ? cardsOfSet(s.id).length : 0;
  return (
    <button className="pt" style={{ "--c": c } as any} onClick={() => (up ? openUpcoming(up.code, "sets") : openSet(s.id))}>
      <Fit ar={1.16} className="im">{(w, h) => (b ? <><div className="bl" style={{ backgroundImage: `url(${b})` }} /><img className="bn" src={b} alt="" loading="lazy" /></> : <SetArt code={ac} w={w} h={h} r={0} sec="tile" />)}</Fit>
      {nw ? <span className="gl ok">Nuovo</span> : up ? <span className="gl cy">In arrivo</span> : null}
      <div className="bd"><p className="eb">{s.code}{up ? " · " + upWhen(up) : s.date && s.date[0] !== "0" ? " · " + monthLabel(s.date) : ""}</p><b>{s.name}</b>
        {hit ? <small className="ac">{hit} {hit === 1 ? "carta trovata" : "carte trovate"}</small> : null}
        {up ? <small className={up.prec === "day" ? "ac" : "cy"}>{upBadge(up)}{rev ? " · " + rev + (rev === 1 ? " svelata" : " svelate") : ""}</small> : st.n ? <div className="pg"><Line h={st.h} n={st.n} s={3} c={st.h === st.n ? "var(--ok)" : c} /><small>{st.h} / {st.n} carte</small></div> : null}</div>
    </button>
  );
}
export default function Prodotti() {
  useStore();
  const dv = useData();
  const [ord, setOrd] = useState<"date" | "type">((typeof localStorage !== "undefined" && (localStorage.getItem("dg-pord") as any)) || "type");
  const [ty, setTy] = useKept("ty", "ALL");
  const [q, setQ] = useKept("q", "");
  const { groups, n, ns } = useMemo(() => {
    const nq = normQ(q), ups: any = {}, hits: any = {};
    const soon = upSorted().map((u) => { const s: any = spoilerSet(u.code) || { id: "up-" + u.code, code: u.code, name: u.name, type: typeOf(u.code), date: u.from || "", v: [] }; ups[s.id] = u; return s; });
    const dk = (s: any) => (ups[s.id] ? (ups[s.id].prec === "none" ? "9999" : ups[s.id].from) : s.date || "");
    const all = soon.concat(SETS.filter((x) => !soonSet(x))).filter((s: any) => {
      if (ty !== "ALL" && s.type !== ty) return false;
      if (!nq || normQ(s.code + " " + s.name).indexOf(nq) >= 0) return true;
      if (String(s.id).startsWith("up-")) return false;
      const k = cardsOfSet(s.id).filter((c) => nq.split(" ").every((p) => fold(c.name).indexOf(p) >= 0)).length;
      if (k) hits[s.id] = k;
      return !!k;
    }).sort((a: any, b: any) => (dk(a) < dk(b) ? 1 : dk(a) > dk(b) ? -1 : numOf(b.code) - numOf(a.code)));
    const g: [string, any[]][] = [];
    if (ord === "type") Object.keys(TYPES).forEach((k) => { const l = all.filter((s: any) => s.type === k); if (l.length) g.push([TYPES[k], l]); });
    else all.filter((s: any) => dk(s) && dk(s)[0] !== "0" && (ty !== "ALL" || (s.type !== "ST" && s.type !== "PB"))).forEach((s: any) => { const y = dk(s) === "9999" ? "2027" : dk(s).slice(0, 4); const h = g.find((x) => x[0] === y); h ? h[1].push(s) : g.push([y, [s]]); });
    return { groups: g.map(([l, a]) => [l, a.map((s) => ({ s, up: ups[s.id], hit: hits[s.id] }))] as [string, any[]]), n: all.filter((s: any) => !ups[s.id]).length, ns: all.filter((s: any) => ups[s.id]).length };
  }, [q, ty, ord, dv]);
  const pick = (v: any) => { setOrd(v); try { localStorage.setItem("dg-pord", v); } catch {} };
  return (
    <div className="wrap pg-prod">
      <Head title="Prodotti" sub={it(n) + " prodotti" + (ns ? " · " + ns + " in arrivo" : "")}><Field q={q} setQ={setQ} ph="Cerca per set, codice o Digimon…" /><Seg v={ord} set={pick} opts={[["date", <><I n="cal" s={17} />Per anno</>], ["type", <><I n="grid" s={17} />Per tipo</>]]} /></Head>
      <div className="chips">{CH.map(([k, l]) => <button key={k} className={cx("chip", ty === k && "on")} onClick={() => setTy(k)}>{l}</button>)}</div>
      {groups.map(([l, a]) => <section className="yr" key={l}><h2>{l}<small>{a.length}</small></h2><div className="pgrid">{a.map((x) => <PTile key={x.s.id} {...x} />)}</div></section>)}
      {!groups.length ? <p className="mut c">Nessun set corrisponde ai filtri.</p> : null}
    </div>
  );
}
export { router };
