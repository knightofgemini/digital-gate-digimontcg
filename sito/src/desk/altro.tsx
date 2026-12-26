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
import { AccountBody, PrivacyBody } from "./account";
import { haveStats } from "../imgstore";
import { AVG, OFF, PAGE, RUN, choose, count, deleteAll, deleteKind, deleteSet, items, label, mb, missing, pause, setAuto, start, useOffline } from "../offline";
import { APK, Ask, Btn, Field, Head, I, Line, cx, go, it, pl } from "./kit";

const CATS: [string, string][] = [["Basic Rules", "Regole base"], ["Keyword Effects", "Parole chiave"], ["Effect Timings", "Momenti degli effetti"], ["Timings", "Tempistiche"], ["Card Types", "Tipi di carta"], ["Effect Icons", "Icone degli effetti"], ["Glossary", "Glossario"]];
const lab = (c: string) => (CATS.find((x) => x[0] === c) || [c, c])[1];
const voce = (c: string, t: string) => (c === "Keyword Effects" || t === "Alliance" ? "＜" + t + "＞" : tags(t).replace(/\]\?$/, "]"));
const old = (l: any[]) => l.slice().sort((x, y) => (x[5] || "").localeCompare(y[5] || "") || x[2] - y[2]);
export function Regole() {
  const t = useTheme(); useQA();
  const [cat, setCat] = useState("Keyword Effects"), [q, setQ] = useState(""), [op, setOp] = useState<any>({ Blocker: 1 }), all = rulesQA(), now = Date.now(), d = qaDate(), w = q.trim().toLowerCase();
  const gs = useMemo(() => { const m = new Map<string, any[]>(); all.filter((r) => r[0] === cat).forEach((r) => (m.get(r[1]) || m.set(r[1], []).get(r[1])!).push(r)); return [...m]; }, [cat, all]);
  const res = w.length >= 2 ? old(all.filter((r) => (r[1] + "\n" + r[3] + "\n" + r[4]).toLowerCase().includes(w))).slice(0, 80) : null;
  return (
    <div className="wrap pg-rules"><Head title="Regole" sub={"Aggiornate al " + fmtDate(d)}><Field q={q} setQ={setQ} ph="Cerca, es. Blocker, security check" /></Head>
      <div className="side l"><aside className="pset ls">{CATS.map(([c, l]) => <button key={c} className={cx("lsr", !res && c === cat && "on")} onClick={() => { setCat(c); setQ(""); setOp({}); }}>{l}<i>{all.filter((r) => r[0] === c).length}</i></button>)}<p className="mut">Domande e risposte ufficiali di Bandai. Restano in inglese, come sul sito ufficiale.</p></aside>
        <div>{res ? <><p className="mut">{res.length} risultati</p>{res.map((r) => <div key={r[2]} className="qa1"><small className="mut">{lab(r[0])} · {r[1]}</small><QAItem n={r[2]} q={r[3]} a={r[4]} d={r[5]} now={now} /></div>)}</> : gs.map(([ti, l]) => <section key={ti} className={cx("acc", op[ti] && "on")}><button onClick={() => setOp({ ...op, [ti]: !op[ti] })}><Rich text={voce(cat, ti)} style={{ color: t.ink, fontSize: 17, fontWeight: "600" }} /><i>{l.length}</i><I n="down" s={18} /></button>{op[ti] ? <div className="qas">{old(l).map((x) => <QAItem key={x[2]} n={x[2]} q={x[3]} a={x[4]} d={x[5]} now={now} />)}</div> : null}</section>)}</div></div></div>
  );
}
// ---- impostazioni: le quattro pagine del menu ⋯ con le voci sempre a sinistra
const SN: [string, string, string][] = [...(CLOUD ? [["/account", "Account", "user"] as [string, string, string]] : []), ["/personalizzazione", "Personalizzazione", "filter"], ["/modifica-home", "Modifica Home", "eye"], ["/offline", "Immagini offline", "dl"], ["/info", "Informazioni e backup", "info"], ["/scarica", "App per Android", "phone"]];
function Set1({ title, children }: any) {
  const p = usePathname();
  return <div className="wrap pg-set1"><div className="side l"><aside className="pset ls"><h3>Impostazioni</h3>{SN.map(([h, l, i]) => <button key={h} className={cx("lsr", p === h && "on")} onClick={() => router.navigate(h as any)}><I n={i} s={18} />{l}</button>)}</aside><div><Head title={title} />{children}</div></div></div>;
}
export const Account = () => <Set1 title="Account"><AccountBody /></Set1>;
export const Privacy = () => <Set1 title="Privacy"><PrivacyBody /></Set1>;
const PR: any = { immersive: ["Immersiva", "Illustrazione a tutta altezza, titolo grande."], gallery: ["Galleria", "Le espansioni come schede affiancate."], compact: ["Compatta", "Banner basso, contenuti subito in vista."] };
export function Pers() {
  const s = useHomePreset(), n = useGridNamePref();
  return (
    <Set1 title="Personalizzazione"><section className="o"><h2>Home</h2><p className="mut">Come si vede il banner In evidenza in cima alla Home.</p><div className="ops">{HOME_PRESETS.map((v) => <button key={v} className={cx("op", s === v && "on")} onClick={() => setHomePreset(v)}><div className={"mini " + v}><i /><i /><i /><i /><i /></div><b>{PR[v][0]}</b><small>{PR[v][1]}</small></button>)}</div><Btn onClick={() => go("/modifica-home")}>Modifica le sezioni<I n="arrow" s={16} /></Btn></section>
      <section className="o"><h2>Nomi delle carte</h2><p className="mut">Come si vedono i nomi sotto le carte nelle griglie.</p><div className="ops">{NAMES_MODES.map(([v, l, c]) => <button key={v} className={cx("op", n === v && "on")} onClick={() => setGridNamePref(v)}><div className={"nmx " + v}><i /><b>{v === "ellipsis" ? "Alphamon: Ou…" : v === "compact" ? "phamon: Ouryu" : "Alphamon: Ouryuken"}</b></div><b>{l}</b><small>{c}</small></button>)}</div></section></Set1>
  );
}
const EN: any = { collection: ["La tua collezione", "Carte e mazzi in due contatori"], recent: ["Ultime uscite", "Copertine degli ultimi prodotti"], deck: ["Riprendi il mazzo", "Gli ultimi mazzi modificati"], goal: ["Set da completare", "I set iniziati, dal più vicino alla fine"], alerts: ["Soglia raggiunta", "Preferite scese sotto il tuo prezzo"], spoilers: ["Ultimi spoiler", "Le carte svelate più di recente"], horizon: ["All'orizzonte", "I prodotti in arrivo sulla linea delle date"] };
export function ModHome() {
  const o = useHomeOrder(), [dr, setDr] = useState<any>(null), upd = (x: any) => setHomeOrder({ ...o, ...x });
  return (
    <Set1 title="Modifica Home"><div className="mh"><div><p className="mut">Trascina una sezione sopra o sotto. L'occhio la nasconde. L'anteprima a destra cambia subito.</p>
      <label className="sw"><span><b>Ordine automatico</b><small>Porta in alto mazzi e set su cui stai lavorando</small></span><input type="checkbox" checked={o.auto} onChange={() => upd({ auto: !o.auto })} /><i /></label>
      <div className="mhr fix"><I n="grid" s={18} c="var(--ink2)" /><span><b>In evidenza</b><small>Sempre in cima</small></span></div>
      {o.order.map((k, i) => { const h = o.hidden.includes(k); return <div key={k} className={cx("mhr", h && "hid", dr === k && "dr")} draggable onDragStart={() => setDr(k)} onDragEnd={() => setDr(null)} onDragOver={(e) => { e.preventDefault(); if (dr && dr !== k) upd({ auto: false, order: moveSection(o.order, dr, i) }); }}><em>⋮⋮</em><span><b>{EN[k][0]}</b><small>{EN[k][1]}</small></span><button className="ib" aria-label={h ? "Mostra" : "Nascondi"} onClick={() => upd({ hidden: h ? o.hidden.filter((x) => x !== k) : o.hidden.concat(k) })}><I n="eye" c={h ? "var(--line)" : "var(--cyan)"} /></button></div>; })}
      <button className="lk" onClick={() => setHomeOrder({ auto: true, order: EDIT_SECTIONS.slice(), hidden: [] })}>Ripristina ordine predefinito</button></div>
      <div className="mprev"><div className="ph1" />{o.order.filter((k) => !o.hidden.includes(k)).map((k) => <div key={k} className={"mp " + k}><small>{EN[k][0]}</small><div>{Array.from({ length: k === "collection" ? 2 : k === "horizon" || k === "alerts" ? 4 : k === "deck" ? 3 : 7 }).map((_, i) => <i key={i} />)}</div></div>)}</div></div></Set1>
  );
}
const KINDS: ["t" | "hd", string, string][] = [["t", "Solo miniature", "Ogni carta compare subito in piccolo, anche offline; quella nitida arriva quando c'è internet."], ["hd", "Tutto in HD", "Carte grandi, miniature, banner e confezioni: il sito non scarica più nessuna immagine."]];
export function Offline() {
  useOffline();
  const dv = useData(), [ask, setAsk] = useState<any>(null), [q, setQ] = useState("");
  useEffect(() => { PAGE.open = true; return () => { PAGE.open = false; }; }, []);
  const sets = useMemo(() => SETS.filter((x) => (x.v || []).length).sort((a, b) => ((a.date || "") < (b.date || "") ? 1 : (a.date || "") > (b.date || "") ? -1 : numOf(b.code) - numOf(a.code))), [dv]);
  const R = RUN, run = !!R && !R.end, S = haveStats(AVG), all = S.nT + S.nF + S.nO, pc = R && R.total ? Math.floor((R.done / R.total) * 100) : 100, w = q.trim().toLowerCase();
  const wipe = (title: string, text: string, go: () => void) => setAsk({ title, text, go });
  return (
    <Set1 title="Immagini offline"><p className="mut lead">Scarica le immagini nel browser: compaiono subito e il sito funziona anche senza internet, collezione e mazzi compresi. Lo scaricamento continua finché questa pagina resta aperta nel browser.</p>
      <div className="offs"><div><b>{pl(all, "immagine salvata", "immagini salvate")}</b><span>{all ? "circa " + mb(S.w) : ""}</span></div><small className="mut">{it(S.nF)} carte grandi · {it(S.nT)} miniature · {it(S.nO)} banner, confezioni e loghi</small>
        {R ? <><Line h={R.done} n={R.total || 1} c="var(--accent)" s={6} /><div className="ofr"><small>{run ? (R.stop ? "Pausa…" : "Scaricamento · " + label(R.scope)) : (R.stop ? "In pausa · " : "Completato · ") + label(R.scope)}</small><small className="mut">{it(R.done)} di {it(R.total)} · {pc}%</small></div>{R.err || (R.wait && run) ? <p className="ac">{R.err || "In attesa della connessione…"}</p> : R.end && !R.stop && R.fail ? <p className="mut">{pl(R.fail, "immagine non è disponibile", "immagini non sono disponibili")} sul sito: verranno riprovate la prossima volta.</p> : null}</> : null}
        {run ? <Btn onClick={pause}>Metti in pausa</Btn> : OFF.m && OFF.paused ? <Btn pri onClick={() => start(OFF.m)}>Riprendi</Btn> : null}</div>
      <div className="ops two">{KINDS.map(([k, l, t]) => { const L = items(k), h = count(L), nm = missing(L), ok = h + nm >= L.length, cur = OFF.m === k, some = k === "t" ? S.nT : S.nF + S.nO; return (
        <div key={k} className={cx("op", cur && "on")}><b>{l}<i>circa {mb(L.w || 0)}</i></b><small>{t}</small><div className="opf"><small className={ok ? "okc" : "mut"}>{ok ? "✓ Tutte salvate" : it(h) + " di " + it(L.length) + " salvate"}</small>{some && !run ? <button className="ib" aria-label={"Elimina: " + l} onClick={() => wipe(k === "t" ? "Eliminare tutte le miniature?" : "Eliminare le immagini in HD?", "Verranno riscaricate da internet quando le guardi." + (k === "hd" ? " Le miniature restano." : ""), () => deleteKind(k))}><I n="trash" s={18} c="var(--ink2)" /></button> : null}<Btn pri={!(cur && ok)} className={cx((run || (cur && ok)) && "dis")} onClick={() => choose(k)}>{cur && ok ? "Scelta attuale" : cur && run && R!.scope === k ? "In corso…" : ok ? "Scegli" : "Scarica"}</Btn></div></div>); })}</div>
      <label className="sw"><span><b>Scarica da sé le immagini nuove e aggiornate</b><small>Quando apri il sito dopo l'uscita di carte nuove o il cambio di un'immagine</small></span><input type="checkbox" checked={OFF.auto} onChange={() => setAuto(!OFF.auto)} /><i /></label>
      <section className="o osx"><div className="sh"><h2>Per prodotto</h2><Field q={q} setQ={setQ} ph="Cerca un prodotto" /></div><div className="oset">{sets.filter((x) => !w || (x.code + " " + x.name).toLowerCase().includes(w)).map((x) => { const L = items(x.id), h = count(L), ok = h + missing(L) >= L.length, me = run && R!.scope === x.id, big = L.filter((z) => z.w === AVG.f), hf = count(big); return (
        <div key={x.id}><b>{x.code}</b><span>{x.name}<small className={ok ? "okc" : ""}>{me ? pc + "%" : ok ? "✓ Salvato" : (hf ? Math.floor((hf / Math.max(1, big.length)) * 100) + "% · " : "") + "circa " + mb(L.w || 0)}</small></span>{hf && !me ? <button className={cx("ib", run && "dis")} aria-label={"Elimina le immagini di " + x.code} onClick={() => wipe("Eliminare le immagini di " + x.code + "?", "Verranno riscaricate da internet quando le guardi.", () => deleteSet(x.id))}><I n="trash" s={18} c="var(--ink2)" /></button> : null}{ok ? null : <button className={cx("ib b", run && "dis")} aria-label={"Scarica " + x.code} onClick={() => start(x.id)}><I n="dl" s={18} c="var(--accent)" /></button>}</div>); })}</div>
        {all && !run ? <button className="lk del" onClick={() => wipe("Eliminare tutte le immagini salvate?", "Miniature, carte grandi, banner e confezioni verranno riscaricati da internet quando li guardi.", deleteAll)}>Elimina tutte le immagini salvate</button> : null}</section>
      {ask ? <Ask {...ask} close={() => setAsk(null)} /> : null}</Set1>
  );
}
export function Info() {
  const [imp, setImp] = useState(false), [tx, setTx] = useState("");
  const L: [string, string][] = [["Dove sono salvati i miei dati?", CLOUD ? "Se accedi, le copie della collezione, le preferite e i mazzi sono salvati online nel tuo account e li ritrovi su ogni dispositivo. Senza accesso si perdono chiudendo il sito. L'app Android tiene ancora i dati nel telefono: per portarli qui usa il backup." : "Le copie della collezione, le preferite e i mazzi restano salvati in questo browser. Per portarli dal telefono al computer (e viceversa) usa il backup qui sopra."], ["Cos'è Digital Gate", "Un catalogo non ufficiale del Digimon Card Game in inglese: tutti i prodotti usciti, le carte (con ristampe e alternative art), la tua collezione e i tuoi mazzi. Le prossime uscite sono nella Home e in Prodotti."], ["Da dove arrivano i dati", "Carte dal database pubblico TakaOtaku (Digimon Card App) e dal sito ufficiale Bandai; date e materiali promozionali dal sito ufficiale Digimon Card Game. Il testo delle carte resta in inglese, come stampato."], ["Regole e lista ban", "Mazzo principale di 50 carte, 0–5 Digi-Egg, massimo 4 copie per numero di carta. Lista ban in vigore dal " + fmtDate(BAN.effective) + ": " + BAN.banned.length + " bandite, " + BAN.restricted.length + " limitate."], ["Crediti e marchi", "Digimon e Digimon Card Game sono marchi di Bandai. ©Akiyoshi Hongo, Toei Animation. Questo progetto non è affiliato a Bandai."]];
  const dl = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([exportText()], { type: "application/json" })); a.download = "digital-gate-backup.json"; a.click(); };
  return (
    <Set1 title="Informazioni"><section className="bk1"><div><h2>Backup dei tuoi dati</h2><p className="mut">Collezione, preferite (con liste e avvisi) e mazzi. È lo stesso formato dell'app: il backup del telefono si apre qui, e viceversa.</p></div><div className="rb"><Btn pri icon="dl" onClick={dl}>Scarica backup</Btn><Btn icon="copy" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(exportText()); toast("Backup copiato negli appunti."); }}>Copia</Btn><Btn icon="up" onClick={() => setImp(true)}>Importa</Btn></div></section>
      {L.map(([a, b], i) => <details key={a} className="det" open={i < 2}><summary>{a}<I n="down" s={18} /></summary><p>{b}</p></details>)}
      {imp ? <div className="modal" onClick={() => setImp(false)}><div onClick={(e) => e.stopPropagation()}><h3>Importa backup</h3><textarea value={tx} onChange={(e) => setTx(e.target.value)} placeholder="Incolla qui il testo del backup" /><label className="lk flb">Oppure scegli il file del backup<input type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => { const f = e.target.files && e.target.files[0]; f && f.text().then(setTx); }} /></label><div className="rb"><Btn onClick={() => setImp(false)}>Annulla</Btn><Btn onClick={() => { toast(importText(tx, false).msg); setImp(false); }}>Unisci</Btn><Btn pri onClick={() => { toast(importText(tx, true).msg); setImp(false); }}>Sostituisci tutto</Btn></div></div></div> : null}</Set1>
  );
}
export function Scarica() {
  return (
    <Set1 title="App per Android"><section className="apk"><div><DgMark size={96} /><h2>Digital Gate sul telefono</h2><p className="mut">Lo stesso catalogo, con scansione dalla fotocamera, notifiche delle carte nuove e immagini offline.</p><a className="btn pri" href={APK}><I n="dl" s={18} w={2.2} />Scarica l'app per Android</a><small className="mut">Sempre l'ultima versione · file APK</small><ol><li>Scarica il file dal telefono.</li><li>Aprilo e consenti l'installazione dal browser.</li><li>Da lì in poi l'app si aggiorna da sola.</li></ol></div><div className="ph2"><img src="/digital-gate-digimontcg/site/app-home.webp" alt="" /><img src="/digital-gate-digimontcg/site/app-carta.webp" alt="" /></div></section></Set1>
  );
}
// la stessa pagina su telefono, e l'invito che compare aprendo il sito da Android
export function ScaricaPhone() {
  const t = useTheme();
  return (
    <div className="scph" style={{ background: t.bg, color: t.ink, "--ink2": t.ink2, "--accent": t.accent, "--accentInk": t.accentInk, "--line": t.line } as any}><button className="bkp" onClick={() => (router.canGoBack() ? router.back() : router.replace("/"))} aria-label="Indietro"><I n="left" s={24} /></button>
      <DgMark size={84} /><h1>Digital Gate per Android</h1><p>Lo stesso catalogo, con le notifiche delle carte nuove, la scansione dalla fotocamera e le immagini offline.</p><a href={APK}><I n="dl" s={19} w={2.2} />Scarica l'app</a><small>Sempre l'ultima versione · file APK</small><ol><li>Apri il file scaricato.</li><li>Se richiesto, consenti l'installazione dal browser.</li><li>Da lì in poi l'app ti avvisa quando c'è un aggiornamento.</li></ol></div>
  );
}
export function AndroidTip() {
  const t = useTheme(), p = usePathname();
  const [on, setOn] = useState(() => { try { return /Android/i.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches && Date.now() - +(localStorage.getItem("dg-apktip") || 0) > 30 * 864e5; } catch { return false; } });
  if (!on || p !== "/") return null;
  const x = () => { setOn(false); try { localStorage.setItem("dg-apktip", String(Date.now())); } catch {} };
  return <div className="atip" style={{ background: t.surface, color: t.ink, borderColor: t.line }}><DgMark size={34} /><span><b>C'è anche l'app per Android</b><small style={{ color: t.ink2 }}>Con notifiche delle carte nuove</small></span><button className="gt" style={{ background: t.accent, color: t.accentInk }} onClick={() => { x(); go("/scarica"); }}>Scarica</button><button onClick={x} aria-label="Chiudi" style={{ color: t.ink2 }}><I n="x" s={18} /></button></div>;
}
export { BYKEY, CARDS, it };
