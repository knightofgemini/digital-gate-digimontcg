// Filtri sempre a vista, nella colonna di sinistra (nell'app sono nel foglio "Filtri"): stesse voci e stesse regole
import React, { ReactNode, useMemo, useState } from "react";
import { COLORS } from "../data";
import { EMPTY, Filters, Kind, ddFix, ddOptions, ddValues, fl } from "../filters";
import { CardSortT, SORT_KEYS, SORT_NAMES } from "../cardSort";
import { useTheme } from "../theme";
import { I, Seg, cx } from "./kit";

function G({ t, children, n }: { t: string; children: ReactNode; n?: number }) {
  return <section className="fg"><h5>{t}{n ? <i>{n}</i> : null}</h5>{children}</section>;
}
export function Filt({ f, setF, sort, setSort, lockExp, n }: { f: Filters; setF: (f: Filters) => void; sort?: CardSortT; setSort?: (s: CardSortT) => void; lockExp?: boolean; n: number }) {
  const th = useTheme();
  const [tq, setTq] = useState("");
  const up = (p: Partial<Filters>) => setF(ddFix({ ...f, ...p }));
  const one = (k: Kind, v: string) => up({ [k]: f[k] === v ? "" : v } as any);
  const many = (k: Kind, v: string) => { const a = fl(f, k); up({ [k]: (a.includes(v) ? a.filter((x) => x !== v) : a.concat(v)).join("|") } as any); };
  const vals = (k: Kind) => useMemo(() => ddValues(k, f), [f.ct]);
  const cost = vals("cost"), rar = vals("rar"), attr = vals("attr"), sp = vals("sp"), lv = vals("lv");
  const exp = useMemo(() => ddOptions("exp", f), []);
  const any = (Object.keys(f) as Kind[]).some((k) => f[k] && k !== "exp") || (!lockExp && f.exp);
  const spSel = fl(f, "sp"), spL = sp.filter((x) => (tq ? x.toLowerCase().includes(tq.toLowerCase()) : ["Royal Knight", "X Antibody", "DATA SQUAD", "CS", "ADVENTURE", "TS", "Dragonkin", "Chronicle"].includes(x)) && !spSel.includes(x)).slice(0, 8);
  const C = ({ k, v, m, l }: { k: Kind; v: string; m?: boolean; l?: ReactNode }) => <button className={cx("fc", (m ? fl(f, k).includes(v) : f[k] === v) && "on")} onClick={() => (m ? many(k, v) : one(k, v))}>{l || v}</button>;
  return (
    <aside className="flt">
      <div className="fh"><h3><I n="filter" s={18} />Filtri</h3>{any ? <button className="lk" onClick={() => setF({ ...EMPTY, exp: lockExp ? f.exp : "" })}>Azzera</button> : null}</div>
      <G t="Colore" n={fl(f, "color").length}><div className="cl">{Object.keys(COLORS).map((x) => <button key={x} title={x} className={cx(fl(f, "color").includes(x) && "on")} onClick={() => many("color", x)}><i style={{ background: th.cards[x] }} /></button>)}</div></G>
      <G t="Tipologia"><div className="fw">{["Digimon", "Digi-Egg", "Tamer", "Option", "Digimon/Option"].map((x) => <C key={x} k="ct" v={x} />)}</div></G>
      {/^Digimon/.test(f.ct) ? <G t="Livello"><div className="fw">{lv.map((x) => <C key={x} k="lv" v={x} />)}</div></G> : null}
      <G t="Costo"><div className="fw nm">{cost.map((x) => <C key={x} k="cost" v={x} />)}</div></G>
      <G t="Rarità"><div className="fw">{rar.map((x) => <C key={x} k="rar" v={x} />)}</div></G>
      <G t="Attributo" n={fl(f, "attr").length}><div className="fw">{attr.map((x) => <C key={x} k="attr" v={x} m />)}</div></G>
      <G t="Tipo" n={spSel.length}><input className="inp" value={tq} onChange={(e) => setTq(e.target.value)} placeholder="Cerca un tipo, es. Royal Knight" /><div className="fw">{spSel.concat(spL).map((x) => <C key={x} k="sp" v={x} m />)}</div></G>
      {!lockExp ? <G t="Espansione"><select className="inp" value={f.exp} onChange={(e) => up({ exp: e.target.value })}>{exp.map(([v, l], i) => (v == null ? <option key={i} disabled>— {l} —</option> : <option key={i} value={v}>{l}</option>))}</select></G> : null}
      <G t="Cerca in"><Seg v={f.qm || "all"} set={(v) => up({ qm: v === "all" ? "" : v })} opts={[["all", "Tutto"], ["name", "Nome"], ["text", "Testo"]]} /></G>
      {n < 0 && sort && setSort ? null : null}
    </aside>
  );
}
export function Sort({ s, set }: { s: CardSortT; set: (s: CardSortT) => void }) {
  return <label className="srt"><span>Ordina per</span><select value={s.k} onChange={(e) => set({ k: e.target.value as any, d: 1 })}>{SORT_KEYS.map((k) => <option key={k} value={k}>{SORT_NAMES[k]}</option>)}</select><I n="down" s={16} /></label>;
}
export function Active({ f, setF, extra }: { f: Filters; setF: (f: Filters) => void; extra?: ReactNode }) {
  const th = useTheme();
  const l: [Kind, string][] = [];
  (["color", "ct", "lv", "cost", "attr", "sp", "rar"] as Kind[]).forEach((k) => fl(f, k).forEach((v) => l.push([k, v])));
  if (!l.length && !extra) return null;
  return <div className="act">{extra}{l.map(([k, v]) => <button key={k + v} onClick={() => setF(ddFix({ ...f, [k]: fl(f, k).filter((x) => x !== v).join("|") }))}>{k === "color" ? <i style={{ background: th.cards[v] }} /> : null}{k === "cost" ? "Costo " + v : v}<b>✕</b></button>)}</div>;
}
