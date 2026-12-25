// Scansione su computer: webcam che legge di continuo (una carta dopo l'altra, senza premere niente) o foto scelte,
// trascinate o incollate. Stesso motore di lettura, stesse versioni per somiglianza e stessa cronologia dell'app.
// Nessuna immagine lascia il computer.
import React, { useEffect, useRef, useState } from "react";
import { verName } from "../data";
import { openCard } from "../nav";
import { setProgress } from "../scan/bridge";
import { Engine } from "../scan/Engine";
import { SCH, ScanItem, ScanResult, loadHistory, rankVers, readPhoto, saveHistory, schEntry, scVers, setHistory, warm } from "../scan/recognize";
import { owned, setQty, useStore } from "../store";
import { toast } from "../toast";
import { Btn, Head, I, Img, Qty, Seg, cx, pl } from "./kit";

const CODES = new Map<number, string[]>(); // letture incerte: le altre carte possibili ("Forse era")
let seq = 0;
async function picture(f: Blob) {
  const b = await createImageBitmap(f, { imageOrientation: "from-image" } as any), k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL("image/jpeg", 0.9);
}
export function Scansiona() {
  useStore();
  const [, tick] = useState(0), re = () => tick((x) => x + 1);
  const [mode, setMode] = useState<"cam" | "foto">("cam"), [cam, setCam] = useState<"off" | "ask" | "on" | "err">("off");
  const [msg, setMsg] = useState(""), [warn, setWarn] = useState(false), [cur, setCur] = useState<ScanItem | null>(null), [flash, setFlash] = useState(0), [over, setOver] = useState(false), [work, setWork] = useState(false);
  const [devs, setDevs] = useState<MediaDeviceInfo[]>([]), [dev, setDev] = useState("");
  const vid = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null), str = useRef<MediaStream | null>(null), run = useRef(0), last = useRef({ code: "", t: 0 }), file = useRef<HTMLInputElement>(null), q = useRef<Blob[]>([]), busy = useRef(false);
  const say = (s: string, w = false) => { setMsg(s); setWarn(w); };
  useEffect(() => { loadHistory().then(() => { setCur(SCH[0] || null); }); }, []);
  const ready = async () => { setProgress((p) => say("Preparo il riconoscimento… " + Math.round(p * 100) + "%")); say("Preparo il riconoscimento…"); try { await warm(); } finally { setProgress(null); } };
  const stop = () => { run.current++; str.current && str.current.getTracks().forEach((t) => t.stop()); str.current = null; };
  useEffect(() => () => { stop(); setProgress(null); }, []);

  async function found(r: ScanResult, live: boolean) {
    const now = Date.now(), code = r.codes[0];
    // davanti alla webcam la stessa carta resta una voce sola finché è inquadrata (e per 20 secondi dopo)
    if (live && last.current.code === code && now - last.current.t < 20000) { last.current.t = now; return; }
    if (live) last.current = { code, t: now };
    const it: ScanItem = { t: now + (seq++ % 9), code, k: "", sure: r.sure ? 1 : 0 };
    if (!r.sure && r.codes.length > 1) CODES.set(it.t, r.codes);
    SCH.unshift(it);
    const vs = scVers(code);
    it.k = vs[0] ? vs[0].k : "";
    setCur(it); setFlash(now); re();
    try { const rk = await rankVers(vs, r.sig); if (rk[0] && rk[0].d != null) it.k = rk[0].a.k; } catch (e) {}
    saveHistory(); re();
  }
  async function start(id?: string) {
    stop(); setCam("ask"); say("");
    const me = ++run.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: "environment" } }) } });
      if (me !== run.current) return s.getTracks().forEach((t) => t.stop());
      str.current = s; setCam("on");
      setDevs((await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === "videoinput")); setDev(s.getVideoTracks()[0].getSettings().deviceId || "");
    } catch (e: any) {
      setCam("err"); say(e && e.name === "NotAllowedError" ? "Il browser non ha il permesso di usare la webcam. Puoi consentirlo dall'icona accanto all'indirizzo, oppure usare una foto." : "Non trovo una webcam: puoi usare una foto della carta.", true); return;
    }
    try { await ready(); } catch (e) { return say("Non riesco a preparare il riconoscimento: ricarica la pagina.", true); }
    const c = document.createElement("canvas"); let miss = 0;
    while (me === run.current) {
      const v = vid.current, b = box.current;
      if (v && b && v.videoWidth && !document.hidden && !busy.current) {
        say(miss >= 4 ? "Avvicina la carta, tienila ferma e con buona luce" : "Tieni la carta dentro la cornice, con il numero ben leggibile", miss >= 4);
        const k = Math.min(1, 1600 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
        const f = b.querySelector(".fr")!.getBoundingClientRect(), o = b.getBoundingClientRect();
        try { const r = await readPhoto(c.toDataURL("image/jpeg", 0.8), { vw: o.width, vh: o.height, fx: f.left - o.left, fy: f.top - o.top, fw: f.width, fh: f.height }, 0.5); if (me !== run.current) return; if (r) { miss = 0; await found(r, true); } else miss++; } catch (e) { miss++; }
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  useEffect(() => { if (str.current && vid.current) { vid.current.srcObject = str.current; vid.current.play().catch(() => {}); } }, [cam, mode]);
  // permesso già dato: la webcam parte da sé, come nell'app
  useEffect(() => { try { (navigator.permissions as any).query({ name: "camera" }).then((p: any) => p.state === "granted" && !str.current && start(), () => {}); } catch (e) {} }, []);
  async function photos(l: Blob[]) {
    l = l.filter((f) => /^image\//.test(f.type)); if (!l.length) return;
    q.current.push(...l); if (busy.current) return;
    busy.current = true; setWork(true); let n = 0, bad = 0;
    try {
      await ready();
      while (q.current.length) {
        const f = q.current.shift()!, tot = n + 1 + q.current.length; n++;
        say("Leggo la foto" + (tot > 1 ? " " + n + " di " + tot : "") + "…");
        try { const r = await readPhoto(await picture(f), null, 0); r ? await found(r, false) : bad++; } catch (e) { bad++; }
      }
      say(bad ? (n === 1 ? "Non ho riconosciuto la carta in questa foto. Prova con una foto più vicina e nitida." : pl(n - bad, "carta riconosciuta", "carte riconosciute") + ". " + pl(bad, "foto non letta", "foto non lette") + ": prova più da vicino.") : pl(n, "carta riconosciuta", "carte riconosciute") + ".", !!bad);
    } catch (e) { say("Non riesco a preparare il riconoscimento: ricarica la pagina.", true); q.current = []; }
    busy.current = false; setWork(false);
  }
  useEffect(() => { const f = (e: ClipboardEvent) => { const l = [...(e.clipboardData ? e.clipboardData.files : [])]; if (l.length) photos(l); }; addEventListener("paste", f); return () => removeEventListener("paste", f); }, []);
  const add = (it: ScanItem) => { const c = schEntry(it); if (c) { setQty(c, owned(c) + 1); it.add = 1; saveHistory(); re(); } };
  const c = cur ? schEntry(cur) : null, vs = cur ? scVers(cur.code) : [], oth = cur ? CODES.get(cur.t) : null, todo = SCH.filter((x) => !x.add && schEntry(x)), on = mode === "cam" && cam === "on";
  const drop = { onDragOver: (e: any) => { e.preventDefault(); setOver(true); }, onDragLeave: () => setOver(false), onDrop: (e: any) => { e.preventDefault(); setOver(false); photos([...e.dataTransfer.files]); } };
  return (
    <div className="wrap pg-scan" {...drop}><Engine />
      <Head title="Scansiona" sub="Con la webcam o da una foto">{on && devs.length > 1 ? <label className="srt"><select aria-label="Webcam" value={dev} onChange={(e) => start(e.target.value)}>{devs.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || "Webcam " + (i + 1)}</option>)}</select><I n="down" s={16} /></label> : null}<Seg v={mode} set={(m) => { setMode(m); if (m === "foto") { stop(); setCam("off"); say(""); } }} opts={[["cam", "Webcam"], ["foto", "Foto"]]} /></Head>
      <div className="side r2"><div className="view">
        {mode === "cam" ? <div className={cx("cam", on && "live")} ref={box}>{on ? <video ref={vid} muted playsInline /> : null}
          <div className={cx("fr", flash && Date.now() - flash < 900 && "ok")} key={flash}><i /><i /><i /><i />{on && !warn ? <u /> : null}{on ? null : <div className="ct"><I n="cam" s={44} w={1.6} />{cam === "ask" ? <p>Consenti l'uso della webcam nel browser</p> : <Btn pri onClick={() => start()}>{cam === "err" ? "Riprova" : "Accendi la webcam"}</Btn>}</div>}</div>
          {msg ? <p className={cx("ms", warn && "wr")} role="status">{msg}</p> : null}</div> : null}
        <div className={cx("drop", mode === "foto" && "big", over && "ov")}><I n="img" s={mode === "foto" ? 40 : 22} w={1.8} c="var(--accent)" /><span><b>{over ? "Lascia qui le foto" : "Trascina qui una o più foto"}</b><small>Oppure sceglile dal computer o incollale. Le foto non vengono inviate né salvate.</small></span><Btn onClick={() => file.current!.click()} className={cx(work && "dis")}>Scegli foto</Btn><input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { photos([...(e.target.files || [])]); e.target.value = ""; }} /></div>
        {mode === "foto" && msg ? <p className={cx("ms st2", warn && "wr")} role="status">{msg}</p> : null}</div>
        <aside className="pset hist">{cur && c ? <><small className={cur.sure ? "okc" : "ac"}>{cur.sure ? "Riconosciuta" : "Forse è questa"}</small><div className="hit"><Img c={c} w={120} /><span><b>{c.name}</b><small>{c.code} · {verName(c)}</small><Qty v={owned(c)} set={(v) => { setQty(c, v); cur.add = 1; saveHistory(); re(); }} /><button className="lk" onClick={() => openCard(c)}>Apri la scheda →</button></span></div>
          {vs.length > 1 ? <div className="vst"><h5>Versione</h5><div>{vs.map((v) => <button key={v.k} className={cx(v.k === c.k && "on")} aria-label={verName(v)} title={verName(v)} onClick={() => { cur.k = v.k; saveHistory(); re(); }}><Img c={v} w={58} /></button>)}</div></div> : null}
          {oth ? <div className="vst"><h5>Forse era</h5><div>{oth.filter((x) => x !== cur.code).map((x) => { const v = scVers(x)[0]; return v ? <button key={x} title={v.name} onClick={() => { CODES.set(cur.t, oth); cur.code = x; cur.k = v.k; saveHistory(); re(); }}><Img c={v} w={58} /></button> : null; })}</div></div> : null}</> : <p className="mut">Le carte riconosciute compaiono qui: scegli la versione e segna le copie.</p>}
          {SCH.length ? <><div className="fh"><h3>Cronologia</h3><button className="lk" onClick={() => { const b = SCH.slice(); setHistory([]); setCur(null); re(); toast("Cronologia svuotata", { label: "Annulla", onPress: () => { setHistory(b); setCur(b[0]); re(); } }, 6000); }}>Svuota</button></div>
          <div className="hls">{SCH.slice(0, 60).map((x) => { const v = schEntry(x); return v ? <div key={x.t} className={cx("hr", x === cur && "on")}><button onClick={() => setCur(x)}><Img c={v} w={38} /><span><b>{v.name}</b><small>{v.code} · {new Date(x.t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</small></span></button>{x.add ? <em className="okc">✓ aggiunta</em> : <button className="lk ac" onClick={() => add(x)}>+ Aggiungi</button>}</div> : null; })}</div>
          {todo.length > 1 ? <Btn className="w" pri icon="plus" onClick={() => { const k = todo.length; todo.forEach(add); toast(pl(k, "carta aggiunta", "carte aggiunte") + " alla collezione"); }}>{"Aggiungi tutte (" + todo.length + ")"}</Btn> : null}</> : null}</aside></div></div>
  );
}
