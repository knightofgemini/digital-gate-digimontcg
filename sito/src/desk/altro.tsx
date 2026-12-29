import { tx } from "../i18n";
import { LangPref, autoLang, langPref, pickLang } from "../lang";
import React, { useEffect, useMemo, useState } from "react";
import { router, usePathname } from "expo-router";
import { BAN, BYKEY, CARDS, SETS, numOf, useData } from "../data";
import { fmtDate } from "../prices";
import { NAMES_MODES, useGridNamePref, setGridNamePref } from "./names";
import { EDIT_SECTIONS, HOME_PRESETS, moveSection } from "../homeLogic";
import { setHomeOrder, useHomeOrder } from "../homeOrder";
import { setHomePreset, useHomePreset } from "../homePreset";
import { QAItem, qaDate, rulesQA, tags, useQA } from "../qa";
import { Rich } from "../rich";
import { exportText, importText } from "../store";
import { useTheme } from "../theme";
import { toast } from "../toast";
import { DgMark } from "../chrome";
import { CLOUD } from "../cloud";
import { AccountBody, PrivacyBody, TermsBody } from "./account";
import { haveStats } from "../imgstore";
import { AVG, OFF, PAGE, RUN, choose, count, deleteAll, deleteKind, deleteSet, items, label, mb, missing, pause, setAuto, start, useOffline } from "../offline";
import { APK, Ask, Btn, Field, Head, I, Line, cx, go, it, pl } from "./kit";

const CATS: [string, string][] = [["Basic Rules", tx("Regole base")], ["Keyword Effects", tx("Parole chiave")], ["Effect Timings", tx("Momenti degli effetti")], ["Timings", tx("Tempistiche")], ["Card Types", tx("Tipi di carta")], ["Effect Icons", tx("Icone degli effetti")], ["Glossary", tx("Glossario")]];
const lab = (c: string) => (CATS.find((x) => x[0] === c) || [c, c])[1];
const voce = (c: string, t: string) => (c === "Keyword Effects" || t === "Alliance" ? "＜" + t + "＞" : tags(t).replace(/\]\?$/, "]"));
const old = (l: any[]) => l.slice().sort((x, y) => (x[5] || "").localeCompare(y[5] || "") || x[2] - y[2]);
export function Regole() {
  const t = useTheme(); useQA();
  const [cat, setCat] = useState("Keyword Effects"), [q, setQ] = useState(""), [op, setOp] = useState<any>({ Blocker: 1 }), all = rulesQA(), now = Date.now(), d = qaDate(), w = q.trim().toLowerCase();
  const gs = useMemo(() => { const m = new Map<string, any[]>(); all.filter((r) => r[0] === cat).forEach((r) => (m.get(r[1]) || m.set(r[1], []).get(r[1])!).push(r)); return [...m]; }, [cat, all]);
  const res = w.length >= 2 ? old(all.filter((r) => (r[1] + "\n" + r[3] + "\n" + r[4]).toLowerCase().includes(w))).slice(0, 80) : null;
  return (
    <div className="wrap pg-rules"><Head title={tx("Regole")}><Field q={q} setQ={setQ} ph={tx("Cerca, es. Blocker, security check")} /></Head>
      <div className="side l"><aside className="pset ls">{CATS.map(([c, l]) => <button key={c} className={cx("lsr", !res && c === cat && "on")} onClick={() => { setCat(c); setQ(""); setOp({}); }}>{l}<i>{all.filter((r) => r[0] === c).length}</i></button>)}<p className="mut">{tx("Domande e risposte ufficiali, in inglese · aggiornate al ")}{fmtDate(d)}.</p></aside>
        <div>{res ? <><p className="mut">{res.length}{tx(" risultati")}</p>{res.map((r) => <div key={r[2]} className="qa1"><small className="mut">{lab(r[0])} · {r[1]}</small><QAItem n={r[2]} q={r[3]} a={r[4]} d={r[5]} now={now} /></div>)}</> : gs.map(([ti, l]) => <section key={ti} className={cx("acc", op[ti] && "on")}><button onClick={() => setOp({ ...op, [ti]: !op[ti] })}><Rich text={voce(cat, ti)} style={{ color: t.ink, fontSize: 17, fontWeight: "600" }} /><i>{l.length}</i><I n="down" s={18} /></button>{op[ti] ? <div className="qas">{old(l).map((x) => <QAItem key={x[2]} n={x[2]} q={x[3]} a={x[4]} d={x[5]} now={now} />)}</div> : null}</section>)}</div></div></div>
  );
}
// ---- impostazioni: le quattro pagine del menu ⋯ con le voci sempre a sinistra
const SN: [string, string, string][] = [...(CLOUD ? [["/account", "Account", "user"] as [string, string, string]] : []), ["/personalizzazione", tx("Personalizzazione"), "filter"], ["/modifica-home", tx("Modifica Home"), "eye"], ["/offline", tx("Immagini offline"), "dl"], ["/info", tx("Informazioni e backup"), "info"], ["/lingua", tx("Lingua"), "globe"], ["/scarica", tx("App per Android"), "phone"]];
function Set1({ title, children }: any) {
  const p = usePathname();
  return <div className="wrap pg-set1"><div className="side l"><aside className="pset ls"><h3>{tx("Impostazioni")}</h3>{SN.map(([h, l, i]) => <button key={h} className={cx("lsr", p === h && "on")} onClick={() => router.navigate(h as any)}><I n={i} s={18} />{l}</button>)}</aside><div><Head title={title} />{children}</div></div></div>;
}
export const Account = () => <Set1 title="Account"><AccountBody /></Set1>;
export const Terms = () => <Set1 title={tx("Condizioni d'uso")}><TermsBody /></Set1>;
export const Privacy = () => <Set1 title="Privacy"><PrivacyBody /></Set1>;
const PR: any = { immersive: [tx("Immersiva"), tx("A tutta altezza.")], gallery: [tx("Galleria"), tx("Schede affiancate.")], compact: [tx("Compatta"), tx("Altezza ridotta.")] };
export function Pers() {
  const s = useHomePreset(), n = useGridNamePref();
  return (
    <Set1 title={tx("Personalizzazione")}><section className="o"><h2>Home</h2><p className="mut">{tx("Aspetto del banner In evidenza.")}</p><div className="ops">{HOME_PRESETS.map((v) => <button key={v} className={cx("op", s === v && "on")} onClick={() => setHomePreset(v)}><div className={"mini " + v}><i /><i /><i /><i /><i /></div><b>{PR[v][0]}</b><small>{PR[v][1]}</small></button>)}</div><Btn onClick={() => go("/modifica-home")}>{tx("Modifica le sezioni")}<I n="arrow" s={16} /></Btn></section>
      <section className="o"><h2>{tx("Nomi delle carte")}</h2><p className="mut">{tx("Visualizzazione nelle griglie.")}</p><div className="ops">{NAMES_MODES.map(([v, l, c]) => <button key={v} className={cx("op", n === v && "on")} onClick={() => setGridNamePref(v)}><div className={"nmx " + v}><i /><b>{v === "ellipsis" ? "Alphamon: Ou…" : v === "compact" ? "phamon: Ouryu" : "Alphamon: Ouryuken"}</b></div><b>{l}</b><small>{c}</small></button>)}</div></section></Set1>
  );
}
const EN: any = { collection: tx("Collezione"), recent: tx("Ultime uscite"), deck: tx("Riprendi il mazzo"), goal: tx("Set da completare"), alerts: tx("Soglia raggiunta"), spoilers: tx("Ultimi spoiler"), users: tx("Ultimi mazzi degli utenti"), horizon: tx("All'orizzonte") };
export function ModHome() {
  const o = useHomeOrder(), [dr, setDr] = useState<any>(null), upd = (x: any) => setHomeOrder({ ...o, ...x });
  return (
    <Set1 title={tx("Modifica Home")}><div className="mh"><div><p className="mut">{tx("Trascina per riordinare. L'occhio nasconde la sezione.")}</p><label className="sw"><span><b>{tx("Ordine automatico")}</b><small>{tx("Priorità a mazzi e set in corso.")}</small></span><input type="checkbox" checked={o.auto} onChange={() => upd({ auto: !o.auto })} /><i /></label>
      <div className="mhr fix"><I n="grid" s={18} c="var(--ink2)" /><span><b>{tx("In evidenza")}</b><small>{tx("Sempre in cima.")}</small></span></div>
      {o.order.map((k, i) => { const h = o.hidden.includes(k); return <div key={k} className={cx("mhr", h && "hid", dr === k && "dr")} draggable onDragStart={() => setDr(k)} onDragEnd={() => setDr(null)} onDragOver={(e) => { e.preventDefault(); if (dr && dr !== k) upd({ auto: false, order: moveSection(o.order, dr, i) }); }}><em>⋮⋮</em><span><b>{EN[k]}</b></span><button className="ib" aria-label={h ? tx("Mostra") : tx("Nascondi")} onClick={() => upd({ hidden: h ? o.hidden.filter((x) => x !== k) : o.hidden.concat(k) })}><I n="eye" c={h ? "var(--line)" : "var(--cyan)"} /></button></div>; })}
      <button className="lk" onClick={() => setHomeOrder({ auto: true, order: EDIT_SECTIONS.slice(), hidden: [] })}>{tx("Ripristina ordine predefinito")}</button></div>
      <div className="mprev"><div className="ph1" />{o.order.filter((k) => !o.hidden.includes(k)).map((k) => <div key={k} className={"mp " + k}><small>{EN[k]}</small><div>{Array.from({ length: k === "collection" ? 2 : k === "horizon" || k === "alerts" ? 4 : k === "deck" || k === "users" ? 3 : 7 }).map((_, i) => <i key={i} />)}</div></div>)}</div></div></Set1>
  );
}
const KINDS: ["t" | "hd", string, string][] = [["t", tx("Solo miniature"), tx("Carte in formato ridotto.")], ["hd", tx("Tutto in HD"), tx("Carte grandi, miniature, banner e confezioni.")]];
export function Offline() {
  useOffline();
  const dv = useData(), [ask, setAsk] = useState<any>(null), [q, setQ] = useState("");
  useEffect(() => { PAGE.open = true; return () => { PAGE.open = false; }; }, []);
  const sets = useMemo(() => SETS.filter((x) => (x.v || []).length).sort((a, b) => ((a.date || "") < (b.date || "") ? 1 : (a.date || "") > (b.date || "") ? -1 : numOf(b.code) - numOf(a.code))), [dv]);
  const R = RUN, run = !!R && !R.end, S = haveStats(AVG), all = S.nT + S.nF + S.nO, pc = R && R.total ? Math.floor((R.done / R.total) * 100) : 100, w = q.trim().toLowerCase();
  const wipe = (title: string, text: string, go: () => void) => setAsk({ title, text, go });
  return (
    <Set1 title={tx("Immagini offline")}><p className="mut lead">{tx("Disponibili anche senza connessione.")}</p><div className="offs"><div><b>{pl(all, tx("immagine salvata"), tx("immagini salvate"))}</b><span>{all ? tx("circa {0}", mb(S.w)) : ""}</span></div><small className="mut">{it(S.nF)}{tx(" carte grandi · ")}{it(S.nT)}{tx(" miniature · ")}{it(S.nO)}{tx(" banner, confezioni e loghi")}</small>
        {R ? <><Line h={R.done} n={R.total || 1} c="var(--accent)" s={6} /><div className="ofr"><small>{run ? (R.stop ? tx("Pausa…") : tx("Scaricamento · {0}", label(R.scope))) : (R.stop ? tx("In pausa · ") : tx("Completato · ")) + label(R.scope)}</small><small className="mut">{it(R.done)}{tx(" di ")}{it(R.total)} · {pc}%</small></div>{R.err || (R.wait && run) ? <p className="ac">{R.err || tx("In attesa della connessione…")}</p> : R.end && !R.stop && R.fail ? <p className="mut">{pl(R.fail, tx("immagine non è disponibile."), tx("immagini non sono disponibili."))}</p> : null}</> : null}
        {run ? <><p className="mut">{tx("Non chiudere la pagina durante lo scaricamento.")}</p><Btn onClick={pause}>{tx("Metti in pausa")}</Btn></> : OFF.m && OFF.paused ? <Btn pri onClick={() => start(OFF.m)}>{tx("Riprendi")}</Btn> : null}</div>
      <div className="ops two">{KINDS.map(([k, l, t]) => { const L = items(k), h = count(L), nm = missing(L), ok = h + nm >= L.length, cur = OFF.m === k, some = k === "t" ? S.nT : S.nF + S.nO; return (
        <div key={k} className={cx("op", cur && "on")}><b>{l}<i>{tx("circa ")}{mb(L.w || 0)}</i></b><small>{t}</small><div className="opf"><small className={ok ? "okc" : "mut"}>{ok ? tx("✓ Tutte salvate") : tx("{0} di {1} salvate", it(h), it(L.length))}</small>{some && !run ? <button className="ib" aria-label={tx("Elimina: {0}", l)} onClick={() => wipe(k === "t" ? tx("Eliminare tutte le miniature?") : tx("Eliminare le immagini in HD?"), k === "hd" ? tx("Le miniature non saranno eliminate.") : tx("Le immagini potranno essere riscaricate."), () => deleteKind(k))}><I n="trash" s={18} c="var(--ink2)" /></button> : null}<Btn pri={!(cur && ok)} className={cx((run || (cur && ok)) && "dis")} onClick={() => choose(k)}>{cur && ok ? tx("Scelta attuale") : cur && run && R!.scope === k ? tx("In corso…") : ok ? tx("Scegli") : tx("Scarica")}</Btn></div></div>); })}</div>
      <label className="sw"><span><b>{tx("Scaricamento automatico delle immagini nuove")}</b><small>{tx("All'apertura del sito.")}</small></span><input type="checkbox" checked={OFF.auto} onChange={() => setAuto(!OFF.auto)} /><i /></label>
      <section className="o osx"><div className="sh"><h2>{tx("Per prodotto")}</h2><Field q={q} setQ={setQ} ph={tx("Cerca un prodotto")} /></div><div className="oset">{sets.filter((x) => !w || (x.code + " " + x.name).toLowerCase().includes(w)).map((x) => { const L = items(x.id), h = count(L), ok = h + missing(L) >= L.length, me = run && R!.scope === x.id, big = L.filter((z) => z.w === AVG.f), hf = count(big); return (
        <div key={x.id}><b>{x.code}</b><span>{x.name}<small className={ok ? "okc" : ""}>{me ? pc + "%" : ok ? tx("✓ Salvato") : tx("{0}circa {1}", (hf ? Math.floor((hf / Math.max(1, big.length)) * 100) + "% · " : ""), mb(L.w || 0))}</small></span>{hf && !me ? <button className={cx("ib", run && "dis")} aria-label={tx("Elimina le immagini di {0}", x.code)} onClick={() => wipe(tx("Eliminare le immagini di {0}?", x.code), tx("Le immagini potranno essere riscaricate."), () => deleteSet(x.id))}><I n="trash" s={18} c="var(--ink2)" /></button> : null}{ok ? null : <button className={cx("ib b", run && "dis")} aria-label={tx("Scarica {0}", x.code)} onClick={() => start(x.id)}><I n="dl" s={18} c="var(--accent)" /></button>}</div>); })}</div>
        {all && !run ? <button className="lk del" onClick={() => wipe(tx("Eliminare tutte le immagini salvate?"), tx("Le immagini potranno essere riscaricate."), deleteAll)}>{tx("Elimina tutte le immagini salvate")}</button> : null}</section>
      {ask ? <Ask {...ask} close={() => setAsk(null)} /> : null}</Set1>
  );
}
export function LinguaDesk() {
  const [sel, setSel] = useState<LangPref>(langPref()), N = { it: "Italiano", en: "English" };
  const pick = (v: LangPref) => { const o = sel; setSel(v); pickLang(v).catch(() => { setSel(o); toast(tx("Lingua non modificata. Riprova.")); }); };
  return <Set1 title={tx("Lingua")}><div className="ops" role="radiogroup" aria-label={tx("Lingua")}>{([["", tx("Automatica"), N[autoLang()]], ["it", N.it, ""], ["en", N.en, ""]] as [LangPref, string, string][]).map(([v, l, c]) => <button key={v || "auto"} role="radio" aria-checked={sel === v} className={cx("op", sel === v && "on")} onClick={() => pick(v)}><b>{l}</b>{c ? <small>{c}</small> : null}</button>)}</div></Set1>;
}
export function Info() {
  const [imp, setImp] = useState(false), [txt, setTxt] = useState("");
  const L: [string, string][] = [[tx("Conservazione dei dati"), CLOUD ? tx("Online, nell'account. Senza accesso si perdono chiudendo il sito. Per portare qui i dati dell'app Android usa il backup.") : tx("Solo in questo browser. Per portarli su un altro dispositivo usa il backup.")], [tx("Fonti dei dati"), tx("Carte: TakaOtaku (Digimon Card App) e sito ufficiale Bandai. Date e immagini: sito ufficiale Digimon Card Game.")], [tx("Regole e lista ban"), tx("50 carte, 0–5 Digi-Egg, massimo 4 copie per numero. Lista ban in vigore dal {0}: {1} bandite, {2} limitate.", fmtDate(BAN.effective), BAN.banned.length, BAN.restricted.length)], [tx("Crediti e marchi"), tx("Sito non ufficiale, non affiliato a Bandai. Digimon e Digimon Card Game sono marchi di Bandai. ©Akiyoshi Hongo, Toei Animation.")]];
  const dl = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([exportText()], { type: "application/json" })); a.download = "digital-gate-backup.json"; a.click(); };
  return (
    <Set1 title={tx("Informazioni")}><section className="bk1"><div><h2>{tx("Backup dei dati")}</h2><p className="mut">{tx("Collezione, preferite e mazzi.")}</p></div><div className="rb"><Btn pri icon="dl" onClick={dl}>{tx("Scarica backup")}</Btn><Btn icon="copy" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(exportText()); toast(tx("Backup copiato negli appunti.")); }}>{tx("Copia")}</Btn><Btn icon="up" onClick={() => setImp(true)}>{tx("Importa")}</Btn></div></section>
      {L.map(([a, b], i) => <details key={a} className="det" open={!i}><summary>{a}<I n="down" s={18} /></summary><p>{b}</p></details>)}
      {imp ? <div className="modal" onClick={() => setImp(false)}><div onClick={(e) => e.stopPropagation()}><h3>{tx("Importa backup")}</h3><textarea value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={tx("Testo del backup.")} /><label className="lk flb">{tx("Seleziona un file di backup.")}<input type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => { const f = e.target.files && e.target.files[0]; f && f.text().then(setTxt); }} /></label><div className="rb"><Btn onClick={() => setImp(false)}>{tx("Annulla")}</Btn><Btn onClick={() => { toast(importText(txt, false).msg); setImp(false); }}>{tx("Unisci")}</Btn><Btn pri onClick={() => { toast(importText(txt, true).msg); setImp(false); }}>{tx("Sostituisci tutto")}</Btn></div></div></div> : null}</Set1>
  );
}
export function Scarica() {
  return (
    <Set1 title={tx("App per Android")}><section className="apk"><div><DgMark size={96} /><h2>{tx("Digital Gate sul telefono")}</h2><p className="mut">{tx("Scansione, notifiche e immagini offline.")}</p><a className="btn pri" href={APK}><I n="dl" s={18} w={2.2} />{tx("Scarica l'app per Android")}</a><ol><li>{tx("Scarica il file dal telefono.")}</li><li>{tx("Aprilo e consenti l'installazione dal browser.")}</li></ol></div><div className="ph2"><img src="/digital-gate-digimontcg/site/app-home.webp" alt="" /><img src="/digital-gate-digimontcg/site/app-carta.webp" alt="" /></div></section></Set1>
  );
}
// la stessa pagina su telefono, e l'invito che compare aprendo il sito da Android
export function ScaricaPhone() {
  const t = useTheme();
  return (
    <div className="scph" style={{ background: t.bg, color: t.ink, "--ink2": t.ink2, "--accent": t.accent, "--accentInk": t.accentInk, "--line": t.line } as any}><button className="bkp" onClick={() => (router.canGoBack() ? router.back() : router.replace("/"))} aria-label={tx("Indietro")}><I n="left" s={24} /></button>
      <DgMark size={84} /><h1>{tx("Digital Gate per Android")}</h1><p>{tx("Scansione, notifiche e immagini offline.")}</p><a href={APK}><I n="dl" s={19} w={2.2} />{tx("Scarica l'app")}</a><ol><li>{tx("Apri il file scaricato.")}</li><li>{tx("Se richiesto, consenti l'installazione dal browser.")}</li></ol></div>
  );
}
export function AndroidTip() {
  const t = useTheme(), p = usePathname();
  const [on, setOn] = useState(() => { try { return /Android/i.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches && Date.now() - +(localStorage.getItem("dg-apktip") || 0) > 30 * 864e5; } catch { return false; } });
  if (!on || p !== "/") return null;
  const x = () => { setOn(false); try { localStorage.setItem("dg-apktip", String(Date.now())); } catch {} };
  return <div className="atip" style={{ background: t.surface, color: t.ink, borderColor: t.line }}><DgMark size={34} /><span><b>{tx("App per Android disponibile")}</b></span><button className="gt" style={{ background: t.accent, color: t.accentInk }} onClick={() => { x(); go("/scarica"); }}>{tx("Scarica")}</button><button onClick={x} aria-label={tx("Chiudi")} style={{ color: t.ink2 }}><I n="x" s={18} /></button></div>;
}
export { BYKEY, CARDS, it };
