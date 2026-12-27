// Menu a tendina del sito su computer e tablet: uno solo per filtri, "Ordina per", mazzo e webcam, disegnato come quelli del
// foglio "Filtri" dell'app (mai <select>: lo disegna il dispositivo, e su tablet non somiglia al resto). L'elenco sta in fondo
// alla cornice (.dg) e non dentro la colonna dei filtri, che scorre e lo taglierebbe.
import { tx } from "../i18n";
import React, { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fold } from "../data";
import { I, cx } from "./kit";

export type Opt = { v: string; l: string; g?: string; pre?: ReactNode; sub?: string };
type P = {
  label: string; opts: Opt[]; sel: string[]; pick: (v: string) => void; shown?: ReactNode;
  all?: string; // prima voce: toglie la scelta
  multi?: boolean; clear?: () => void; find?: string; grid?: boolean;
  line?: boolean; // su una riga, per le barre dei comandi
  on?: boolean; className?: string;
};
const GAP = 6, EDGE = 12, BAR = 73, MAX = 480; // BAR: la barra in alto resta scoperta
export function Drop(p: P) {
  const [open, setOpen] = useState(false);
  const b = useRef<HTMLButtonElement>(null);
  const cur = p.shown ?? (p.opts.find((o) => o.v === p.sel[0]) || { l: p.all || "" }).l;
  const on = p.on ?? (!p.line && p.sel.length > 0);
  const close = () => { setOpen(false); b.current && b.current.focus({ preventScroll: true }); };
  return (
    <>
      <button ref={b} type="button" className={cx("drp", p.line && "ln1", on && "on", open && "opn", p.className)} aria-haspopup="listbox" aria-expanded={open} aria-label={p.label + ": " + (typeof cur === "string" ? cur : p.sel.join(", "))} onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); setOpen(true); } }}>
        <span><small>{p.label}</small><b>{cur}</b></span><I n="down" s={16} w={2.4} />
      </button>
      {open && b.current ? createPortal(<Pop {...p} at={b.current} close={close} />, b.current.closest(".dg") || document.body) : null}
    </>
  );
}
function Pop({ at, close, label, opts, sel, pick, all, multi, clear, find, grid }: P & { at: HTMLElement; close: () => void }) {
  const [q, setQ] = useState(""), [s, setS] = useState<any>({ opacity: 0 });
  const r = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null);
  // le voci già scelte in cima, com'erano all'apertura: toccandone altre l'elenco non si muove sotto il dito
  const [top0] = useState(() => (multi ? sel : []));
  const nq = fold(q).trim();
  const list = useMemo(() => {
    if (nq) return opts.filter((o) => fold(o.l + " " + (o.sub || "")).indexOf(nq) >= 0);
    if (!top0.length || opts.length < 12) return opts;
    return opts.filter((o) => top0.includes(o.v)).map((o) => ({ ...o, g: tx("Scelti") })).concat(opts.filter((o) => !top0.includes(o.v)).map((o) => ({ ...o, g: o.g || tx("Tutti") })));
  }, [opts, nq]);
  const place = () => {
    const a = at.getBoundingClientRect(), v = window.visualViewport, vh = v ? v.height : innerHeight, vt = v ? v.offsetTop : 0, vw = document.documentElement.clientWidth;
    const w = Math.min(vw - EDGE * 2, Math.max(a.width, find ? 320 : grid ? 264 : 220));
    const x = Math.max(EDGE, Math.min(a.left, vw - w - EDGE));
    // solo la parte che si vede davvero: con la tastiera aperta il pulsante può restarci sotto
    const lo = Math.max(vt, BAR) + 4, hi = vt + vh - EDGE, y0 = Math.max(lo, a.bottom + GAP), y1 = Math.min(hi, a.top - GAP), under = hi - y0, over = y1 - lo, want = Math.min(MAX, r.current ? r.current.scrollHeight + 2 : MAX);
    // con la tastiera del tablet aperta può non esserci posto né sotto né sopra: l'elenco copre il pulsante
    if (Math.max(under, over) < Math.min(want, 220)) return setS({ left: x, width: w, top: vt + EDGE, maxHeight: Math.min(MAX, vh - EDGE * 2) });
    const up = under < Math.min(want, 340) && over > under;
    setS(up ? { left: x, width: w, bottom: document.documentElement.clientHeight - y1, maxHeight: Math.min(MAX, over) } : { left: x, width: w, top: y0, maxHeight: Math.min(MAX, under) });
  };
  useLayoutEffect(() => {
    place();
    const f = (e?: any) => { if (!e || !r.current || !(e.target instanceof Node) || !r.current.contains(e.target)) place(); };
    const v = window.visualViewport;
    addEventListener("scroll", f, { passive: true, capture: true }); addEventListener("resize", f); v && (v.addEventListener("resize", f), v.addEventListener("scroll", f));
    return () => { removeEventListener("scroll", f, { capture: true } as any); removeEventListener("resize", f); v && (v.removeEventListener("resize", f), v.removeEventListener("scroll", f)); };
  }, []);
  useEffect(() => {
    // col mouse si scrive subito; col dito la tastiera si apre solo toccando il campo
    const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
    if (find && fine && inp.current) inp.current.focus({ preventScroll: true }); else r.current && r.current.focus({ preventScroll: true });
    const o = r.current && (r.current.querySelector('[aria-selected="true"]') as HTMLElement), l = r.current && (r.current.querySelector(".ddl") as HTMLElement);
    if (o && l && !multi) l.scrollTop = o.offsetTop - l.clientHeight / 2 + 20;
  }, []);
  const key = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // nella scheda di una carta frecce ed Esc hanno già un altro uso
    if (e.key === "Escape") { e.preventDefault(); return close(); }
    if (e.key === "Tab") { if (!multi && !find) { e.preventDefault(); close(); } return; }
    if (e.key === "Enter" && e.target === inp.current && list.length && nq) { e.preventDefault(); choose(list[0].v); return; }
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : grid && e.key === "ArrowRight" ? 1 : grid && e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const a = [...r.current!.querySelectorAll<HTMLElement>('[role="option"]')], i = a.indexOf(document.activeElement as HTMLElement);
    const n = i < 0 ? Math.max(0, d > 0 ? a.findIndex((x) => x.getAttribute("aria-selected") === "true") : a.length - 1) : i + d;
    if (a[n]) a[n].focus(); else if (n < 0 && inp.current) inp.current.focus();
  };
  const choose = (v: string) => { pick(v); if (!multi) close(); };
  const rows: ReactNode[] = [];
  let g: string | undefined;
  if (all && !nq && !multi) rows.push(<button type="button" key="·" role="option" aria-selected={!sel.length} className={cx("ddo all", !sel.length && "on")} onClick={() => choose("")}><span>{all}</span>{grid || sel.length ? null : <I n="check" s={17} w={2.6} />}</button>);
  list.forEach((o) => {
    if (o.g && o.g !== g) rows.push(<h6 key={"g" + o.g}>{o.g}</h6>);
    g = o.g;
    const on = sel.includes(o.v);
    rows.push(<button type="button" key={o.v} role="option" aria-selected={on} className={cx("ddo", on && "on")} onClick={() => choose(o.v)}>{o.pre}<span>{o.l}{o.sub ? <small>{o.sub}</small> : null}</span>{multi ? <i className="ck">{on ? <I n="check" s={13} w={3.4} /> : null}</i> : on && !grid ? <I n="check" s={17} w={2.6} /> : null}</button>);
  });
  return (
    <>
      <div className="ddv" onClick={close} />
      <div ref={r} className="ddp" style={s} tabIndex={-1} onKeyDown={key}>
        {find ? <label className="ddf"><I n="search" s={17} w={2.4} c="var(--accent)" /><input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder={find} aria-label={find} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" />{q ? <button type="button" aria-label={tx("Svuota")} onClick={() => { setQ(""); inp.current && inp.current.focus(); }}><I n="x" s={15} /></button> : null}</label> : null}
        <div className={cx("ddl", grid && "gr")} role="listbox" aria-label={label} aria-multiselectable={multi || undefined}>{rows}{list.length ? null : <p>{tx("Nessun risultato per “")}{q}”.</p>}</div>
        {multi ? <div className="ddb">{sel.length ? <button type="button" onClick={clear}>{sel.length === 1 ? tx("Togli la scelta") : tx("Togli le {0} scelte", sel.length)}</button> : <span />}<button type="button" className="ok" onClick={close}>{tx("Fatto")}</button></div> : null}
      </div>
    </>
  );
}
