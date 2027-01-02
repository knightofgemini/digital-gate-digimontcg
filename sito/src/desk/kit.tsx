// Pezzi comuni della versione computer del sito (stessi dati, colori e regole dell'app: qui cambia solo la disposizione)
import { loc, tx } from "../i18n";
import React, { ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { router, usePathname } from "expo-router";
import { costText } from "../alyCost";
import { BYKEY, Card, alyNum, SITE, bannerUrl, cardSrc, fullUrl, isAce, logoUrl, packUrl, thumbUrl } from "../data";
import { SetArt } from "../home";
import { artFor, useHomeArt } from "../homeArt";
import { cutLayout, fitRect } from "../homeLogic";
import { openCard } from "../nav";
import { bestVal, cmCovered, cmOf, cmUrl, cmVal, ctCovered, ctUrl, ctVal, eur, usePrices } from "../prices";
import { CmMark, CtMark } from "../shops";
import { favSet, isFav, owned, setQty, useStore } from "../store";
import { getPref, onPref, setPref, usePref } from "../pref";
import { useTheme } from "../theme";
import ART from "./art.json";
import { BELOW, PILE_SHIFT, colsAt, colsRange, pileFor, pileRange, widthFor } from "./cardSize";

export const DESK_MIN = 1000;
export function useDesk() {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= DESK_MIN;
}
export function desk(Phone: any, Desk: any) {
  return function Page(p: any) {
    const k = usePathname();
    return useDesk() ? <Desk key={k} {...p} /> : <Phone {...p} />;
  };
}
export const APK = "https://github.com/knightofgemini/digital-gate-digimontcg/releases/download/latest/DigimonSetTracker.apk";
// tornando indietro si ritrova la pagina com'era: ricerca, filtri, quante carte erano caricate e punto dello scorrimento
export const KEEP = new Map<string, any>();
export const HIST = { back: false };
if (typeof window !== "undefined" && window.addEventListener) {
  let tm: any = 0;
  const mark = () => { HIST.back = true; clearTimeout(tm); tm = setTimeout(() => { HIST.back = false; }, 700); };
  try { history.scrollRestoration = "manual"; } catch {}
  window.addEventListener("popstate", mark, true);
  window.addEventListener("pointerdown", () => { HIST.back = false; }, true);
}
// "indietro" su computer = quello del browser: la cornice tiene montata una pagina alla volta e, col solo router, da una
// carta si tornava alla Home invece che alla pagina di partenza
export const goBack = (alt: string) => (router.canGoBack() || cameFromSite() ? history.back() : router.replace(alt as any));
// dopo aver ricaricato la pagina il router non ricorda più da dove si arrivava: lo dice il browser
function cameFromSite() {
  try { const n = (window as any).navigation, i = n.currentEntry.index; return i > 0 && n.entries()[i - 1].url.indexOf(SITE) === 0; } catch { return false; }
}
export function useKept<T>(name: string, init: T | (() => T)) {
  const key = useRef(usePathname() + "|" + name).current;
  const s = useState<T>(() => (HIST.back && KEEP.has(key) ? KEEP.get(key) : typeof init === "function" ? (init as any)() : init));
  useEffect(() => { KEEP.set(key, s[0]); }, [s[0]]);
  return s;
}
export const go = (p: string) => router.push(p as any);
export const cx = (...a: any[]) => a.filter(Boolean).join(" ");
export const it = (n: number) => n.toLocaleString(loc());
export const pl = (n: number, a: string, b: string) => it(n) + " " + (n === 1 ? a : b);

export const P: Record<string, string> = {
  search: "M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.2-4.2",
  arrow: "M5 12h14M13 6l6 6-6 6",
  right: "M9 6l6 6-6 6",
  left: "M15 6l-6 6 6 6",
  down: "M6 9l6 6 6-6",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  gear: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4zM10 20.5a2.2 2.2 0 0 0 4 0",
  cam: "M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 10a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z",
  filter: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  heart: "M12 20.5S3.5 15.6 3.5 9.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.6c0 6-8.5 10.9-8.5 10.9z",
  cal: "M3.5 5h17v15h-17zM3.5 10h17M8 3v4M16 3v4",
  grid: "M3.5 4h7v7h-7zM13.5 4h7v7h-7zM4 15.5h16M4 19.5h16",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  img: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5h.01",
  copy: "M8 8V4h12v12h-4M4 8h12v12H4z",
  dl: "M12 4v11M7 10l5 5 5-5M5 20h14",
  share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  up: "M12 20V9M7 14l5-5 5 5M5 4h14",
  book: "M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5zM9 7h7M9 11h5",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  phone: "M7 2.5h10v19H7zM11 18.5h2",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  tag: "M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM8 8h.01",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c.8-3.8 3.8-5.5 7.5-5.5s6.7 1.7 7.5 5.5",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.6 2.5 3.8 5.6 3.8 9s-1.2 6.5-3.8 9c-2.6-2.5-3.8-5.6-3.8-9S9.4 5.5 12 3z",
  crop: "M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14",
  check: "M5 12.5l4.5 4.5L19 7",
  priv: "M12 3l7.5 2.8v5.4c0 4.6-3.1 8-7.5 9.8-4.4-1.8-7.5-5.2-7.5-9.8V5.8zM8.8 12l2.3 2.3 4.2-4.5",
  out: "M10 4H5.5v16H10M15 8l4 4-4 4M19 12H9.5",
};
export function I({ n, s = 20, w = 2, c, fill }: { n: string; s?: number; w?: number; c?: string; fill?: boolean }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ color: c, flex: "none", display: "block" }} aria-hidden>
      <path d={P[n]} />
    </svg>
  );
}

// riquadro che conosce la sua larghezza (serve ai tagli delle immagini scelti nell'editor)
export function Fit({ ar, h, className, children }: { ar?: number; h?: number; className?: string; children: (w: number, h: number) => ReactNode }) {
  const r = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    if (!r.current) return;
    const f = () => r.current && setS([Math.ceil(r.current.clientWidth), Math.ceil(r.current.clientHeight)]);
    f();
    const o = new ResizeObserver(f);
    o.observe(r.current);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={r} className={cx("fit", className)} style={{ aspectRatio: ar ? String(ar) : undefined, height: h }}>
      {s[0] ? children(s[0], s[1]) : null}
    </div>
  );
}
const siteArt = (kind: "hero" | "cover", code: string) => ((ART as any)[kind].indexOf(code) >= 0 ? SITE + "site/" + kind + "/" + code + ".webp" : null);
// copertina verticale: taglio dell'editor, poi illustrazione verticale ufficiale, poi quella dell'app
export function Cover({ code, sec = "cover" }: { code: string; sec?: "cover" | "goal" }) {
  useHomeArt();
  const a = (sec === "goal" && artFor(code, "goal")) || artFor(code, "cover");
  const s = a ? null : siteArt("cover", code);
  return <Fit ar={65 / 91} className="cover">{(w, h) => (s ? <img src={s} alt="" /> : <SetArt code={code} w={w} h={h} r={0} sec={sec} />)}</Fit>;
}
// illustrazione larga (In evidenza, pagina del prodotto): taglio dell'editor, poi quella ufficiale, poi il banner
export function wideArt(code: string): string | null {
  return siteArt("hero", code) || bannerUrl(code) || null;
}
export function Cut({ code, sec }: { code: string; sec: "hero" | "prod" | "line" | "square" }) {
  useHomeArt();
  return (
    <Fit className="abs">
      {(w, h) => {
        const a = artFor(code, sec);
        if (!a) return <img src={wideArt(code) || packUrl(code) || logoUrl(code) || ""} alt="" />;
        const l = cutLayout(fitRect(a.r, w / h, a.w, a.h), a.w, a.h, w);
        return <img src={a.uri} alt="" style={{ position: "absolute", maxWidth: "none", objectFit: "fill", ...l }} />;
      }}
    </Fit>
  );
}
export const wideSrc = (code: string) => siteArt("hero", code);
export const hasCut = (code: string, sec: any) => !!artFor(code, sec);

// ---- carte
export const RARC: Record<string, string> = { C: "#9aa4b6", U: "#3fbf75", R: "#4c8dff", SR: "#b06bff", SEC: "#f2b230", UR: "#ff5470", P: "#2fc6c0" };
export const mkOf = (c: Card) => (c.suf ? (c.mark === "SP" ? "SP" : c.mark === 2 ? "★★" : c.mark === 1 ? "★" : "") : "");
export function Img({ c, w = 200, className }: { c: Card; w?: number; className?: string }) {
  return <img className={cx("ci", className)} src={w > 110 ? fullUrl(c) : cardSrc(c, w)} alt={c.name} loading="lazy" onError={(e) => { const t = e.currentTarget; if (!t.dataset.f) { t.dataset.f = "1"; t.src = thumbUrl(c); } }} />;
}
export function Band({ c }: { c: Card }) {
  const t = useTheme();
  return <div className="band">{c.colors.map((x) => <i key={x} style={{ background: t.cards[x] }} />)}</div>;
}
export function Dots({ colors, s = 12 }: { colors: string[]; s?: number }) {
  const t = useTheme();
  return <span className="dots">{colors.map((x) => <i key={x} title={x} style={{ background: t.cards[x], width: s, height: s }} />)}</span>;
}
export function Qty({ v, set, max, big }: { v: number; set: (n: number) => void; max?: boolean; big?: boolean }) {
  const st = (e: any, n: number) => { e.stopPropagation(); set(n); };
  return (
    <div className={cx("qty", big && "big")} onClick={(e) => e.stopPropagation()}>
      <button aria-label={tx("Una in meno")} onClick={(e) => st(e, Math.max(0, v - (e.shiftKey ? 4 : 1)))}>−</button>
      <b className={v ? "" : "z"}>{v}</b>
      <button aria-label={tx("Una in più")} className={max ? "mx" : "pl"} onClick={(e) => st(e, v + (e.shiftKey ? 4 : 1))}>{max ? "MAX" : "+"}</button>
    </div>
  );
}
export function Fav({ c, s = 20 }: { c: Card; s?: number }) {
  useStore();
  const on = isFav(c);
  return (
    <button className={cx("fav", on && "on")} aria-label={on ? tx("Togli dalle preferite") : tx("Aggiungi alle preferite")} onClick={(e) => { e.stopPropagation(); favSet(c, !on); }}>
      <I n="heart" s={s} fill={on} />
    </button>
  );
}
export function Prices({ c }: { c: Card }) {
  usePrices();
  const row = (on: boolean, M: any, v: number | null, u: any) => (on ? (
    <a href={u || undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><M size={14} /><span>{v == null ? tx("N/D") : eur(v)}</span></a>
  ) : null);
  return <div className="pr">{row(cmCovered(c), CmMark, cmVal(c), cmUrl(c))}{row(ctCovered(c), CtMark, ctVal(c), ctUrl(c))}</div>;
}
// nome troppo lungo: scorre passandoci sopra (Personalizzazione > Nomi delle carte > Compatta)
function slide(e: any) {
  const h = e.currentTarget.querySelector("h4"), d = h ? h.firstChild.offsetWidth - h.clientWidth : 0;
  if (h) { h.classList.toggle("ov", d > 1); h.style.setProperty("--ov", -d + "px"); h.style.setProperty("--tm", 0.6 + d / 40 + "s"); }
}
export const Tile = React.memo(function Tile({ c, list, own, extra, qty, aly }: { aly?: boolean; c: Card; list: Card[]; own?: boolean; extra?: ReactNode; qty?: ReactNode }) {
  useStore();
  const n = owned(c);
  const r = (c.rar || "").trim(), mk = mkOf(c);
  return (
    <article className={cx("tile", own && !n && "off")} onClick={() => openCard(c, list)} onMouseEnter={slide}>
      <div className="im"><Img c={c} />{own && n ? <em className="xn">×{n}</em> : null}{extra}</div>
      <Band c={c} />
      <h4 title={c.name}><span>{c.name}{isAce(c) ? <sup>ACE</sup> : null}</span></h4>
      <div className="mt"><p>{[c.ct, c.lv].filter(Boolean).join(" · ")}<br />{aly ? alyNum(c) : c.code} · {mk ? <span>{mk} </span> : null}<b style={{ color: RARC[r] }}>{r}</b>{aly ? <><br /><b className="cpx">{costText(c)}</b></> : null}</p>{qty || aly ? null : <Fav c={c} />}</div>
      <div className="ft">{qty ?? (aly ? null : <><Qty v={n} set={(v) => setQty(c, v)} /><Prices c={c} /></>)}</div>
    </article>
  );
});
// dimensione delle carte: una per gli elenchi ("lista") e una per le pile dei mazzi ("pile"), salvate nell'account (pref.ts)
const dpr = () => (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
// ogni tacca = una colonna in più o in meno; si ricorda quante tacche sotto il massimo, così vale per ogni schermo
function Slide({ r: [lo, hi], k, text }: { r: [number, number]; k: string; text: string }) {
  const n = colsAt([lo, hi], usePref(k, BELOW)), v = lo + hi - n;
  if (lo >= hi) return null;
  return (
    <label className="csz" title={tx("Dimensione delle carte")}>
      <i /><input type="range" min={lo} max={hi} step={1} value={v} aria-label={tx("Dimensione delle carte")} aria-valuetext={tx(text, n)} style={{ "--p": ((v - lo) / (hi - lo)) * 100 + "%" } as any} onChange={(e) => setPref(k, hi - +e.target.value)} /><i className="b" />
    </label>
  );
}
// larghezza di un elenco e densità dello schermo: cambiano anche spostando la finestra su un altro schermo o con lo zoom
function watch(e: HTMLElement, f: (g: number, d: number) => void) {
  const go = () => { if (e.clientWidth) f(e.clientWidth, dpr()); };
  go();
  const o = new ResizeObserver(go);
  o.observe(e);
  window.addEventListener("resize", go);
  return () => { o.disconnect(); window.removeEventListener("resize", go); };
}
// elenchi: una misura sola per tutta la pagina (--cw)
const GW = { r: null as [number, number] | null, g: 0, d: 0, f: new Set<() => void>() };
const paint = () => { if (GW.r) document.documentElement.style.setProperty("--cw", widthFor(GW.g, colsAt(GW.r, getPref("lista", BELOW))) + "px"); };
const measure = (g: number, d: number) => { if (g === GW.g && d === GW.d) return; GW.g = g; GW.d = d; GW.r = colsRange(g, d); paint(); GW.f.forEach((f) => f()); };
if (typeof document !== "undefined") onPref(paint);
export function Size() {
  const r = useSyncExternalStore((f) => { GW.f.add(f); return () => { GW.f.delete(f); }; }, () => GW.r, () => null);
  return r ? <Slide r={r} k="lista" text="{0} carte per riga" /> : null;
}
// pile di un mazzo: il cursore sta nella riga del primo titolo (children riceve il titolo e se è il primo)
export function Piles({ children }: { children: (head: (i: number, h: ReactNode) => ReactNode) => ReactNode }) {
  const e = useRef<HTMLDivElement>(null), [[g, d], setG] = useState([0, 1]), w = usePref("pile", BELOW);
  useLayoutEffect(() => watch(e.current!, (a, b) => setG((o) => (o[0] === a && o[1] === b ? o : [a, b]))), []);
  const r = pileRange(g, d);
  return <div ref={e} style={g ? ({ "--pw": pileFor(g, colsAt(r, w)) + "px" } as any) : undefined}>{children((i, h) => (i ? h : <div className="dgh">{h}<Slide r={r} k="pile" text="{0} pile per riga" /></div>))}</div>;
}
// larghezza di una pila di k copie sfalsate
export const pileW = (k: number) => "calc(var(--pw) * " + (1 + (k - 1) * PILE_SHIFT).toFixed(3) + ")";
// elenco di carte: si allunga scorrendo
export function Grid({ aly, list, own, extra, step = 60, className, kn = "n" }: { aly?: boolean; kn?: string; list: Card[]; own?: boolean; extra?: (c: Card) => ReactNode; step?: number; className?: string }) {
  const [n, setN] = useKept(kn, step);
  const r = useRef<HTMLDivElement>(null), first = useRef(true), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) return watch(box.current, measure);
  }, []);
  useEffect(() => { if (first.current) first.current = false; else setN(step); }, [list]);
  useEffect(() => {
    if (!r.current || n >= list.length) return;
    const o = new IntersectionObserver((e) => e[0].isIntersecting && setN((x) => x + step), { rootMargin: "900px" });
    o.observe(r.current);
    return () => o.disconnect();
  }, [n, list]);
  return <><div ref={box} className={cx("cards", className)}>{list.slice(0, n).map((c) => <Tile key={c.k + (c.from || "")} c={c} list={list} own={own} aly={aly} extra={extra && extra(c)} />)}</div><div ref={r} /></>;
}

// ---- cornici
export function Head({ title, sub, back, children }: { title: ReactNode; sub?: ReactNode; back?: () => void; children?: ReactNode }) {
  return (
    <header className="ph">
      {back ? <button className="ib" aria-label={tx("Indietro")} onClick={back}><I n="left" /></button> : null}
      <h1>{title}</h1>{sub ? <span className="sub">{sub}</span> : null}
      <div className="rt">{children}</div>
    </header>
  );
}
export function Seg<T extends string | boolean>({ v, set, opts, big }: { v: T; set: (v: T) => void; opts: [T, ReactNode][]; big?: boolean }) {
  return <div className={cx("seg", big && "big")} role="tablist">{opts.map(([k, l]) => <button key={String(k)} role="tab" aria-selected={k === v} className={cx(k === v && "on")} onClick={() => set(k)}>{l}</button>)}</div>;
}
export function Line({ h, n, c, s = 4 }: { h: number; n: number; c?: string; s?: number }) {
  return <div className="ln" style={{ height: s }}><i style={{ width: Math.min(100, (h / Math.max(1, n)) * 100) + "%", background: c }} /></div>;
}
export function Btn({ children, pri, icon, onClick, className, style }: any) {
  return <button className={cx("btn", pri && "pri", className)} style={style} onClick={onClick}>{icon ? <I n={icon} s={18} w={2.2} /> : null}{children}</button>;
}
export function Ask({ title, text, ok = tx("Elimina"), go, close }: { title: string; text: string; ok?: string; go: () => void; close: () => void }) {
  return <div className="modal" onClick={close}><div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}><h3>{title}</h3><p className="mut">{text}</p><div className="rb"><Btn onClick={close}>{tx("Annulla")}</Btn><Btn pri onClick={() => { close(); go(); }}>{ok}</Btn></div></div></div>;
}
export function Field({ q, setQ, ph, className, auto }: { q: string; setQ: (s: string) => void; ph: string; className?: string; auto?: boolean }) {
  return <label className={cx("fld", className)}><I n="search" s={18} w={2.4} c="var(--accent)" /><input value={q} autoFocus={auto} onChange={(e) => setQ(e.target.value)} placeholder={ph} />{q ? <button aria-label={tx("Svuota")} onClick={() => setQ("")}><I n="x" s={16} /></button> : null}</label>;
}
// fila che scorre di lato: libera, con le frecce ai bordi quando c'è dell'altro
export function Row({ children, w, gap = 20, className }: { children: ReactNode; w: number; gap?: number; className?: string }) {
  const r = useRef<HTMLDivElement>(null);
  const [e, setE] = useState([false, false]);
  const upd = () => { const x = r.current; if (x) setE([x.scrollLeft > 4, x.scrollLeft + x.clientWidth < x.scrollWidth - 4]); };
  useEffect(() => { upd(); const t = setTimeout(upd, 400); return () => clearTimeout(t); }, [children]);
  const mv = (d: number) => r.current && r.current.scrollBy({ left: d * r.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className={cx("rowx", className)}>
      <div className="sc" ref={r} onScroll={upd} style={{ gridAutoColumns: w, gap }}>{children}</div>
      {e[0] ? <button className="ar l" aria-label={tx("Indietro")} onClick={() => mv(-1)}><I n="left" /></button> : null}
      {e[1] ? <button className="ar r" aria-label={tx("Avanti")} onClick={() => mv(1)}><I n="right" /></button> : null}
    </div>
  );
}
export function Sec({ title, link, onLink, children, className }: { title: string; link?: string; onLink?: () => void; children: ReactNode; className?: string }) {
  return <section className={cx("sec", className)}><div className="sh"><h2>{title}</h2>{link ? <button className="lk" onClick={onLink}>{link}</button> : null}</div>{children}</section>;
}
export { BYKEY, bestVal, cmOf };
