// Filtri: colonna sempre a vista in Ricerca carte, riquadro in Collezione e nei prodotti, colonna del mazzo. Stesse voci e
// stesse regole del foglio "Filtri" dell'app: colori a pallini, tutto il resto menu a tendina uguali (drop.tsx)
import { tx } from "../i18n";
import React, { ReactNode, useMemo } from "react";
import { COLORS, RARITY, SETBY, useData } from "../data";
import { CARDTYPES, DDN, EMPTY, Filters, Kind, MARKV, MULTI, ddFix, ddOptions, ddShown, ddValues, fl } from "../filters";
import { CardSortT, SORT_KEYS, SORT_NAMES } from "../cardSort";
import { useTheme } from "../theme";
import { Drop, Opt } from "./drop";
import { I, RARC, Seg, cx } from "./kit";

// come nell'app, ma il livello si può scegliere anche senza la tipologia (come già nella ricerca del mazzo)
export const fix = (f: Filters): Filters => { const n = ddFix(f); return f.lv && ddValues("lv", f).includes(f.lv) ? { ...n, lv: f.lv } : n; };
export const cnt = (f: Filters, lockExp?: boolean) => (["color", "ct", "lv", "cost", "attr", "sp", "rar"] as Kind[]).reduce((n, k) => n + fl(f, k).length, 0) + (f.qm ? 1 : 0) + (!lockExp && f.exp ? 1 : 0);
const ALL: Partial<Record<Kind, string>> = { ct: tx("Tutte le tipologie"), lv: tx("Tutti i livelli"), cost: tx("Tutti i costi"), rar: tx("Tutte le rarità"), exp: tx("Tutte le espansioni") };
const FIND: Partial<Record<Kind, string>> = { sp: tx("Cerca un tipo, es. Royal Knight"), exp: tx("Cerca per codice o nome") };

export function Colors({ f, setF }: { f: Filters; setF: (f: Filters) => void }) {
  const th = useTheme(), a = fl(f, "color");
  return <div className="cl" role="group" aria-label={tx("Colore")}>{Object.keys(COLORS).map((x) => <button key={x} title={x} aria-label={x} aria-pressed={a.includes(x)} className={cx(a.includes(x) && "on")} onClick={() => setF({ ...f, color: (a.includes(x) ? a.filter((y) => y !== x) : a.concat(x)).join("|") })}><i style={{ background: th.cards[x] }} /></button>)}</div>;
}
export function FDrop({ k, f, setF, aly }: { aly?: boolean; k: Kind; f: Filters; setF: (f: Filters) => void }) {
  const dv = useData(), multi = !!MULTI[k], sel = fl(f, k);
  const opts = useMemo<Opt[]>(() => {
    if (k === "exp") { let g = ""; return ddOptions("exp", f).flatMap(([v, l]) => (v == null ? ((g = l), []) : v ? [{ v, l, g, sub: SETBY[v].name }] : [])); }
    if (k === "ct") return CARDTYPES.map((v) => ({ v, l: v }));
    if (k === "rar") { const l = ddValues(k, f), a = l.filter((v) => MARKV[v] == null), b = aly ? [] : l.filter((v) => MARKV[v] != null); return a.map((v) => ({ v, l: RARITY[v] || v, g: tx("Rarità"), pre: <em style={{ color: RARC[v] }}>{v}</em> }) as Opt).concat(b.map((v) => ({ v, l: v, g: "Alternative Art" }))); }
    return ddValues(k, f).map((v) => ({ v, l: v }));
  }, [k, f.ct, dv, aly]);
  const put = (v: string) => setF(fix({ ...f, [k]: multi ? (sel.includes(v) ? sel.filter((x) => x !== v) : sel.concat(v)).join("|") : v }));
  // niente livello per Tamer e Option: la casella resta al suo posto, spenta
  if (!opts.length) return <div className="drp no" aria-disabled><span><small>{DDN[k]}</small><b>—</b></span></div>;
  return <Drop label={DDN[k]} opts={opts} sel={sel} pick={put} shown={k === "rar" ? RARITY[f.rar] || f.rar || tx("Tutte") : ddShown(k, f)} multi={multi} clear={() => setF(fix({ ...f, [k]: "" }))} all={ALL[k]} find={FIND[k]} grid={k === "lv" || k === "cost"} />;
}
export function Filt({ f, setF, lockExp, aly }: { aly?: boolean; f: Filters; setF: (f: Filters) => void; lockExp?: boolean }) {
  const ks: Kind[] = ["ct", "lv", "cost", "rar", "attr", "sp"];
  if (!lockExp) ks.push("exp");
  return (
    <aside className="flt">
      <div className="fh"><h3><I n="filter" s={18} />{tx("Filtri")}</h3>{cnt(f, lockExp) ? <button className="lk" onClick={() => setF({ ...EMPTY, exp: lockExp ? f.exp : "" })}>{tx("Azzera")}</button> : null}</div>
      <section className="fg"><h5>{tx("Colore")}</h5><Colors f={f} setF={setF} /></section>
      <section className="fg"><h5>{tx("Cerca in")}</h5><Seg v={f.qm || "all"} set={(v) => setF({ ...f, qm: v === "all" ? "" : v })} opts={[["all", tx("Tutto")], ["name", tx("Nome")], ["text", tx("Testo")]]} /></section>
      <div className="fds">{ks.map((k) => <FDrop key={k} k={k} f={f} setF={setF} aly={aly} />)}</div>
    </aside>
  );
}
export function Sort({ s, set }: { s: CardSortT; set: (s: CardSortT) => void }) {
  return <Drop line label={tx("Ordina per")} opts={SORT_KEYS.map((k) => ({ v: k, l: SORT_NAMES[k] }))} sel={[s.k]} pick={(v) => set({ k: v as any, d: 1 })} />;
}
// filtri scelti, da togliere uno per uno
export function Active({ f, setF, extra, lockExp }: { f: Filters; setF: (f: Filters) => void; extra?: ReactNode; lockExp?: boolean }) {
  const th = useTheme();
  const l: [Kind, string][] = [];
  (["color", "ct", "lv", "cost", "rar", "attr", "sp"] as Kind[]).forEach((k) => fl(f, k).forEach((v) => l.push([k, v])));
  if (!lockExp && f.exp && SETBY[f.exp]) l.push(["exp", f.exp]);
  if (!l.length && !extra) return null;
  return <div className="act">{extra}{l.map(([k, v]) => <button key={k + v} onClick={() => setF(fix({ ...f, [k]: fl(f, k).filter((x) => x !== v).join("|") }))}>{k === "color" ? <i style={{ background: th.cards[v] }} /> : null}{k === "cost" ? tx("Costo {0}", v) : k === "exp" ? SETBY[v].code : k === "rar" ? RARITY[v] || v : v}<b>✕</b></button>)}</div>;
}
