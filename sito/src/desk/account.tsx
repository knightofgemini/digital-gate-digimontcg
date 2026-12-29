// Account del sito: pulsante in alto, invito ad accedere, pagina Account e pagina Privacy (computer e telefono).
// Compare solo se gli account sono attivi (CLOUD in cloud.ts, cioè "attivo" in sito/account.json).
import { tx } from "../i18n";
import React, { useId, useState } from "react";
import { router, usePathname } from "expo-router";
import { APP, CLOUD, CONTACT, GOOGLE, askLogin, backToApp, changePass, forgetOld, forgetRec, googleLogin, importOld, linkGoogle, unlinkGoogle, login, logout, newCode, recover, register, removeAccount, retry, saveCopy, useCloud } from "../cloud";
import { PASS_MIN, badName, badPass } from "../cloudKey";
import { FS, useTheme } from "../theme";
import { collStats, favCount, S as DATA, useStore } from "../store";
import { toast } from "../toast";
import { ProfileBox } from "./utenti";
import { Btn, I, cx, go, it, pl, useDesk } from "./kit";

const vars = (t: any) => ({ "--bg": t.bg, "--surface": t.surface, "--surface2": t.surface2, "--line": t.line, "--ink": t.ink, "--ink2": t.ink2, "--accent": t.accent, "--accentInk": t.accentInk, "--accentSoft": t.accentSoft, "--cyan": t.cyan, "--cyanSoft": t.cyanSoft, "--ok": t.ok, "--red": t.cards.Red, colorScheme: t.dark ? "dark" : "light" } as any);
const letter = (u: { name: string }) => (u.name || "?").trim().charAt(0).toUpperCase();
const Priv = ({ close }: { close?: () => void }) => <p className="mut sm">{tx("Continuando accetti le ")}<button type="button" className="lk" onClick={() => { close && close(); go("/condizioni"); }}>{tx("condizioni d'uso")}</button>{tx(" e l'informativa ")}<button type="button" className="lk" onClick={() => { close && close(); go("/privacy"); }}>Privacy</button>.</p>;

// ---- moduli
function Field({ label, hint, err, pass, ...p }: any) {
  const id = useId(), [see, setSee] = useState(false);
  return (
    <div className="acf"><label htmlFor={id}>{label}</label>
      <div className={cx("fld", err && "bad")}><input id={id} type={pass && !see ? "password" : "text"} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={!!err} aria-describedby={id + "h"} {...p} />{pass ? <button type="button" className="lk" onClick={() => setSee(!see)} aria-label={see ? tx("Nascondi la password") : tx("Mostra la password")}>{see ? tx("Nascondi") : tx("Mostra")}</button> : null}</div>
      <small id={id + "h"} className={err ? "er" : "mut"}>{err || hint || ""}</small></div>
  );
}
// un modulo: controlla, manda una volta sola, mostra l'errore vicino al pulsante
function useForm(check: () => Record<string, string>, send: () => Promise<string>, done?: () => void) {
  const [er, setEr] = useState<Record<string, string>>({}), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: any) => {
    e.preventDefault(); if (busy) return;
    const x = Object.fromEntries(Object.entries(check()).filter(([, v]) => v));
    setEr(x); setMsg(""); if (Object.keys(x).length) return;
    setBusy(true); const m = await send(); setBusy(false); m ? setMsg(m) : done && done();
  };
  return { er, msg, busy, submit, clear: () => { setEr({}); setMsg(""); } };
}
const Foot = ({ f, ok, wait }: any) => <>{f.msg ? <p className="acm" role="alert">{f.msg}</p> : null}<button type="submit" className="btn pri w" disabled={f.busy}>{f.busy ? wait : ok}</button></>;
// marchio e colori del pulsante: quelli ufficiali di Google (developers.google.com/identity/branding-guidelines)
function GoogleBtn({ close }: { close?: () => void }) {
  const [msg, setMsg] = useState("");
  if (!GOOGLE) return null;
  return <div className="gob"><button type="button" className="goo" onClick={async () => { setMsg(""); setMsg(await googleLogin()); }}><img src="/site/google.png" alt="" width={20} height={20} />{tx("Continua con Google")}</button>{msg ? <p className="acm" role="alert">{msg}</p> : null}<Priv close={close} /><p className="oppure"><span>{tx("oppure")}</span></p></div>;
}
type Mode = "in" | "new" | "rec";
export function AuthForm({ first = "in", close }: { first?: Mode; close?: () => void }) {
  const [m, setM] = useState<Mode>(first), [n, setN] = useState(""), [p, setP] = useState(""), [c, setC] = useState("");
  const f = useForm(() => (m === "in" ? { n: n.trim() ? "" : tx("Nome utente obbligatorio."), p: p ? "" : tx("Password obbligatoria."), c: "" } : { n: badName(n.trim()), p: badPass(p, n.trim()), c: m === "rec" && c.replace(/[^a-z0-9]/gi, "").length !== 20 ? tx("Il codice è di 20 caratteri.") : "" }), () => (m === "in" ? login(n, p) : m === "new" ? register(n, p) : recover(n, c, p)));
  const to = (x: Mode) => { setM(x); setP(""); f.clear(); };
  return (
    <form className="acfm" onSubmit={f.submit} noValidate>
      {m === "rec" ? null : <GoogleBtn close={close} />}
      {m === "rec" ? <p className="mut">{tx("È necessario il codice di recupero.")}</p> : <div className="actb" role="tablist"><button type="button" role="tab" aria-selected={m === "in"} onClick={() => to("in")}>{tx("Accedi")}</button><button type="button" role="tab" aria-selected={m === "new"} onClick={() => to("new")}>{tx("Registrati")}</button></div>}
      <Field label={tx("Nome utente")} name="username" autoComplete="username" value={n} onChange={(e: any) => setN(e.target.value)} err={f.er.n} hint={m === "new" ? tx("Da 3 a 20 lettere e numeri.") : ""} />
      {m === "rec" ? <Field label={tx("Codice di recupero")} name="codice" autoComplete="off" value={c} onChange={(e: any) => setC(e.target.value)} err={f.er.c} /> : null}
      <Field key={m} pass label={m === "rec" ? tx("Password nuova") : "Password"} name="password" autoComplete={m === "in" ? "current-password" : "new-password"} value={p} onChange={(e: any) => setP(e.target.value)} err={f.er.p} hint={m === "in" ? "" : tx("Almeno {0} caratteri.", PASS_MIN)} />
      <Foot f={f} ok={m === "in" ? tx("Accedi") : m === "new" ? tx("Crea account") : tx("Cambia password e accedi")} wait={tx("Un momento…")} />
      {m === "in" ? <button type="button" className="lk" onClick={() => to("rec")}>{tx("Password dimenticata?")}</button> : m === "rec" ? <button type="button" className="lk" onClick={() => to("in")}>{tx("Torna all'accesso")}</button> : null}
      {m === "new" && !GOOGLE ? <Priv close={close} /> : null}
    </form>
  );
}
const Dialog = ({ title, close, children }: any) => <div className="modal" onClick={close}><div role="dialog" aria-modal="true" aria-label={title} className="acdl" onClick={(e) => e.stopPropagation()}>{close ? <button type="button" className="ib acx" aria-label={tx("Chiudi")} onClick={close}><I n="x" s={20} /></button> : null}<h3>{title}</h3>{children}</div></div>;

// codice di recupero: si vede una volta sola, si chiude solo dicendo di averlo salvato
function RecCode({ code, name }: { code: string; name: string }) {
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([tx("Digital Gate - codice di recupero\r\n\r\nNome utente: {0}\r\nCodice: {1}\r\n\r\nConsente di reimpostare la password. Non condividerlo.\r\n", name, code)], { type: "text/plain" })); a.download = "digital-gate-codice.txt"; a.click(); };
  return <Dialog title={tx("Salva il codice di recupero")}><p className="mut">{tx("Salvalo adesso: è l'unico modo per reimpostare la password e non sarà più visibile.")}</p><p className="accd" aria-label={tx("Codice di recupero")}>{code}</p><div className="rb l"><Btn icon="copy" onClick={() => navigator.clipboard.writeText(code).then(() => toast(tx("Codice copiato.")), () => toast(tx("Copia non riuscita. Scarica il codice.")))}>{tx("Copia")}</Btn><Btn icon="dl" onClick={save}>{tx("Scarica")}</Btn></div><button type="button" className="btn pri w" onClick={forgetRec}>{tx("L'ho salvato")}</button></Dialog>;
}
// conferma con la password: cambio password, codice nuovo, Google, eliminazione (senza password conferma Google)
type Ask = "pass" | "code" | "del" | "link" | "unlink";
function Confirm({ kind, close }: { kind: Ask; close: () => void }) {
  const c = useCloud(), name = c.user ? c.user.name : "", pw = !c.user || c.user.pw, [a, setA] = useState(""), [b, setB] = useState("");
  const f = useForm(() => ({ a: a || !pw ? "" : tx("Password obbligatoria."), b: kind !== "pass" ? "" : a === b ? tx("Coincide con la password attuale.") : badPass(b, name) }), () => (kind === "pass" ? changePass(a, b) : kind === "code" ? newCode(a) : kind === "link" ? linkGoogle(a) : kind === "unlink" ? unlinkGoogle(a) : removeAccount(a)), close);
  const T = { pass: [tx("Cambia password"), "", tx("Cambia password")], code: [tx("Nuovo codice di recupero"), tx("Il codice precedente non sarà più valido."), tx("Crea il codice")], del: [tx("Eliminare l'account?"), tx("Collezione, preferite e mazzi saranno eliminati definitivamente. Per conservarli, scarica prima i dati.{0}", (pw ? "" : tx(" Google chiederà di confermare l'identità."))), tx("Elimina tutto")], link: [tx("Collega Google"), tx("L'accesso con nome utente e password resta attivo."), tx("Continua con Google")], unlink: [tx("Scollegare Google?"), tx("L'accesso resta possibile con nome utente e password."), tx("Scollega")] }[kind];
  return <Dialog title={T[0]} close={close}><form className="acfm" onSubmit={f.submit} noValidate>{T[1] ? <p className="mut">{T[1]}</p> : null}<input type="text" name="username" autoComplete="username" value={name} readOnly hidden />{pw ? <Field pass label={tx("Password attuale")} name="password" autoComplete="current-password" value={a} onChange={(e: any) => setA(e.target.value)} err={f.er.a} /> : null}{kind === "pass" ? <Field pass label={tx("Password nuova")} name="new-password" autoComplete="new-password" value={b} onChange={(e: any) => setB(e.target.value)} err={f.er.b} hint={tx("Almeno {0} caratteri.", PASS_MIN)} /> : null}<Foot f={f} ok={T[2]} wait={tx("Un momento…")} /></form></Dialog>;
}
function status(c: ReturnType<typeof useCloud>): [string, string] {
  if (c.err === "full") return ["warn", tx("Limite giornaliero raggiunto. Nuovo tentativo automatico: non chiudere la pagina.")];
  if (c.err === "no") return ["warn", tx("Salvataggio non riuscito. Esci e accedi di nuovo.")];
  if (c.err) return ["warn", c.dirty ? tx("Connessione assente. Salvataggio in attesa: non chiudere la pagina.") : tx("Connessione assente.")];
  if (c.ph === "load") return ["", tx("Caricamento…")];
  return c.dirty ? ["", tx("Salvataggio…")] : ["ok", tx("Dati salvati nell'account.")];
}

// barra in alto su computer
export function AccBtn() {
  const c = useCloud();
  if (!CLOUD) return null;
  if (!c.user && c.ph === "guest") return <button className="btn acin" onClick={() => go("/account")}>{tx("Accedi")}</button>;
  const [k, l] = status(c);
  return <button className="ib acu" title={l} aria-label={"Account. " + l} onClick={() => go("/account")}><b>{c.user ? letter(c.user) : "…"}</b>{k === "warn" || c.dirty ? <u className={k} /> : null}</button>;
}
// omino nella barra della Home sul telefono (sito/src/AccRow.tsx)
export function AccIcon({ color, go: to }: { color: string; go: (h: any) => void }) {
  const t = useTheme(), c = useCloud();
  if (!CLOUD) return null;
  const [k, l] = c.user ? status(c) : ["", ""];
  return <button className="acic" style={{ ...vars(t), color }} aria-label={c.user ? "Account " + c.user.name + ". " + l : tx("Accedi")} onClick={() => to("/account")}>{c.user ? <span className="av">{letter(c.user)}</span> : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>}{k === "warn" ? <u /> : null}</button>;
}
// voce nelle Impostazioni del telefono (sito/src/AccRow.tsx)
export function AccRow({ go: to }: { go: (h: any) => void }) {
  const t = useTheme(), c = useCloud();
  if (!CLOUD) return null;
  const [k, l] = c.user || c.ph === "load" ? status(c) : ["", tx("Salvataggio online.")];
  return (
    <button className="acrow" style={vars(t)} onClick={() => to("/account")}>
      <span className="av">{c.user ? letter(c.user) : <I n="user" s={18} />}</span><span><b style={{ fontSize: FS.lg }}>{c.user ? c.user.name || "Account" : tx("Accedi")}</b><small className={k}>{l}</small></span><I n="right" s={18} />
    </button>
  );
}

// invito ad accedere, dati rimasti nel browser, avviso quando qualcosa non è salvato
export function AccHost() {
  const t = useTheme(), c = useCloud(), d = useDesk(), p = usePathname();
  if (!CLOUD) return null;
  const o = c.old, n = o ? Object.values(o.qty).reduce((a, b) => a + b, 0) : 0, what = o ? [n ? pl(n, tx("carta"), tx("carte")) : "", o.decks.length ? pl(o.decks.length, tx("mazzo"), tx("mazzi")) : ""].filter(Boolean).join(tx(" e ")) || tx("delle preferite") : "";
  const close = () => askLogin(false);
  const guest = c.ph === "guest" && c.dirty && !c.ask && p !== "/account", warn = c.ph !== "guest" && !!c.err && (c.dirty || c.ph === "load") && p !== "/account";
  return (
    <div className={cx("dg acc-h", t.dark ? "dk" : "lt")} style={vars(t)}>
      {c.ask && !c.user ? <Dialog title={tx("Salvataggio online")} close={close}><p className="mut">{tx("Senza account le modifiche si perdono chiudendo il sito.")}</p><AuthForm first="new" close={close} /></Dialog> : null}
      {c.rec && c.user ? <RecCode code={c.rec} name={c.user.name} /> : null}
      {o && c.ph === "on" && !c.rec ? <div className="modal"><div role="dialog" aria-label={tx("Dati in questo browser")}><h3>{tx("Aggiungere i dati all'account?")}</h3><p className="mut">{tx("Nel browser sono presenti ")}{what}{tx(" non ancora nell'account.")}</p><div className="rb"><Btn onClick={forgetOld}>{tx("Non ora")}</Btn><Btn pri onClick={importOld}>{tx("Aggiungi all'account")}</Btn></div></div></div> : null}
      {guest || warn ? <div className={cx("acpill", d && "d")} role="status"><I n={warn ? "info" : "up"} s={18} c="var(--accent)" /><span>{warn ? status(c)[1] : tx("Modifiche non salvate.")}</span>{warn ? <button onClick={retry}>{tx("Riprova")}</button> : <button onClick={() => askLogin(true)}>{tx("Accedi")}</button>}</div> : null}
    </div>
  );
}

// ---- pagine
function Phone({ title, children }: any) {
  const t = useTheme();
  return <div className={cx("dg acph", t.dark ? "dk" : "lt")} style={vars(t)}><header><button className="ib" aria-label={tx("Indietro")} onClick={() => (router.canGoBack() ? router.back() : router.replace("/"))}><I n="left" s={24} /></button><h1>{title}</h1></header>{children}</div>;
}
// pagina aperta dall'app: serve un tocco, così nessun'altra app può farsi dare l'accesso di nascosto
function ToApp({ name }: { name: string }) {
  const [msg, setMsg] = useState("");
  return <div className="toapp"><h2>{tx("Accesso all'app")}</h2><p className="mut">Account «{name}».</p><button type="button" className="btn pri w" onClick={async () => { setMsg(""); setMsg(await backToApp()); }}>{tx("Continua nell'app")}</button>{msg ? <p className="acm" role="alert">{msg}</p> : null}</div>;
}
function Body() {
  const c = useCloud(); useStore();
  const [ask, setAsk] = useState<"" | Ask>(() => (typeof location !== "undefined" && /[?&]elimina=1/.test(location.search) ? "del" : ""));
  if (c.ph === "load" && !c.user) return <p className="mut lead">{c.err ? tx("Connessione assente. Nuovo tentativo in corso.") : tx("Verifica dell'accesso…")}</p>;
  if (!c.user) return (
    <section className="acb"><h2>{tx("Salvataggio online")}</h2><p className="mut lead">{tx("Collezione, preferite e mazzi su ogni dispositivo. ")}{GOOGLE ? tx("Accesso gratuito con Google o nome utente.") : tx("Accesso gratuito, senza email.")}</p><AuthForm /></section>
  );
  const [k, l] = status(c), s = collStats();
  return (
    <section className="acb">
      {APP ? <ToApp name={c.user.name} /> : null}
      <div className="acw"><span className="av big">{letter(c.user)}</span><div><small className="mut">{tx("Nome account")}</small><h2>{c.user.name}</h2>{c.user.g ? <p className="mut sm">Google · {c.user.g}</p> : null}</div></div>
      <p className={cx("acs", k)}><I n={k === "ok" ? "check" : k ? "info" : "up"} s={18} />{l}</p>
      <div className="acn"><button onClick={() => router.navigate("/collezione")}><b>{it(s.copies)}</b><span>{tx("carte")}</span></button><button onClick={() => router.navigate("/mazzi")}><b>{it(DATA.decks.length)}</b><span>{tx("mazzi")}</span></button><button onClick={() => router.navigate("/collezione")}><b>{it(favCount())}</b><span>{tx("preferite")}</span></button></div>
      <ProfileBox />
      <div className="rb l"><Btn icon="dl" onClick={saveCopy}>{tx("Scarica i dati")}</Btn>{c.user.pw ? <><Btn onClick={() => setAsk("pass")}>{tx("Cambia password")}</Btn><Btn onClick={() => setAsk("code")}>{tx("Nuovo codice di recupero")}</Btn>{c.user.g ? <Btn onClick={() => setAsk("unlink")}>{tx("Scollega Google")}</Btn> : GOOGLE ? <Btn onClick={() => setAsk("link")}>{tx("Collega Google")}</Btn> : null}</> : null}<Btn icon="book" onClick={() => go("/condizioni")}>{tx("Condizioni d'uso")}</Btn><Btn icon="priv" onClick={() => go("/privacy")}>Privacy</Btn><Btn icon="out" onClick={logout}>{tx("Esci")}</Btn><Btn icon="trash" className="dng" onClick={() => setAsk("del")}>{tx("Elimina account")}</Btn></div>
      {ask ? <Confirm key={ask} kind={ask} close={() => setAsk("")} /> : null}
    </section>
  );
}
export const AccountPhone = () => <Phone title="Account"><Body /></Phone>;
export const AccountBody = Body;

const PRIV: [string, string[]][] = [
  [tx("Se non accedi"), [tx("Puoi usare il catalogo senza account. Nel browser restano solo impostazioni come il tema, le immagini che scegli di scaricare e i file del sito per aprirlo più in fretta. Niente pubblicità e niente statistiche sulle visite.")]],
  [tx("Se crei un account"), [tx("Con nome utente e password salviamo il nome utente che scegli, senza chiedere nome, email o altri dati personali. Salviamo poi le copie che possiedi, le preferite con liste e soglie di prezzo, e i mazzi. Servono solo a farteli ritrovare su ogni dispositivo: non li vendiamo e non li usiamo per altro."), tx("Se accedi con Google, riceviamo e salviamo il tuo nome, il tuo indirizzo email e un codice che identifica l'account. Google ci manda anche l'indirizzo della foto del profilo, che non conserviamo. Usiamo questi dati solo per farti entrare e mostrarti con quale account sei entrato: non vediamo la password di Google e non leggiamo altro del tuo account. Se scolleghi Google, email e codice si cancellano subito."), tx("La password che scegli qui non arriva mai al sito: il tuo browser la trasforma in un codice, e ne conserviamo solo un'impronta. Vale lo stesso per il codice di recupero. Per questo non possiamo dirti né l'una né l'altro."), tx("Per ricordare che sei entrato usiamo un cookie tecnico, che dura al massimo 180 giorni dall'ultimo rinnovo e si cancella quando esci. Per fermare chi prova password a caso annotiamo per poco tempo un'impronta dell'indirizzo IP di chi tenta di entrare o si registra.")]],
  [tx("Mazzi pubblici"), [tx("I mazzi completi e validi di chi ha un account possono essere visibili a tutti. La prima volta te lo chiediamo: finché non premi Continua non pubblichiamo niente. Puoi dire di no per tutti i mazzi, da Account, o per uno solo, da Condividi: il mazzo smette subito di essere visibile qui."), tx("Gli altri vedono solo il nome del mazzo, la lista, la data e il nome pubblico. Il nome pubblico è il nome utente della registrazione oppure, se entri con Google, quello che scegli tu; puoi cambiarlo da Account. Non mostriamo mai il nome o l'email di Google. Non scrivere dati personali nel nome dei mazzi. Se elimini l'account spariscono anche i mazzi pubblicati."), tx("Se segnali un mazzo o un utente, o blocchi un utente, annotiamo quale account l'ha fatto; l'utente non lo viene a sapere. Annotiamo anche quando accetti le condizioni d'uso. I link condivisi contengono il mazzo nell'indirizzo, senza dati dell'account.")]],
  [tx("Se usi l'app Android"), [tx("Senza account l'app tiene tutto nel telefono e non ci manda niente. Con l'account salva online le stesse cose del sito, con la data dell'ultima modifica di ogni voce: serve a tenere la più recente quando usi più dispositivi. L'accesso si fa in questo sito; il codice che ti tiene dentro resta nella memoria protetta del telefono e si cancella quando esci. Uscendo, i dati restano nel telefono.")]],
  [tx("Dove stanno i dati"), [tx("Il sito e il database sono su Cloudflare, e il database è conservato nell'Unione Europea. Google interviene solo se scegli di accedere con Google. Alcune immagini e i prezzi arrivano da GitHub. Come per ogni sito, questi servizi vedono l'indirizzo IP di chi si collega, e possono trattare alcuni dati tecnici anche fuori dall'Unione Europea.")]],
  [tx("Per quanto tempo"), [tx("Finché hai l'account. Da Account > Elimina account cancelli subito dati e accesso. Le copie tecniche dei fornitori spariscono nei loro tempi.")]],
  [tx("I tuoi diritti"), [tx("Puoi vedere, correggere, scaricare ed eliminare i tuoi dati dal sito. Puoi anche scriverci per qualsiasi richiesta, e rivolgerti al Garante per la protezione dei dati personali."), tx("Per creare un account devi avere almeno 14 anni.")]],
];
export function PrivacyBody() {
  return <section className="acb pv1"><p className="mut lead">{tx("Digital Gate è un progetto amatoriale, non affiliato a Bandai. Qui c'è scritto quali dati usa il sito e perché.")}</p>{PRIV.map(([h, l]) => <div key={h}><h2>{h}</h2>{l.map((x) => <p key={x}>{x}</p>)}</div>)}{CONTACT ? <div><h2>{tx("Contatti")}</h2><p>{tx("Responsabile del sito: ")}<a href={"mailto:" + CONTACT}>{CONTACT}</a></p></div> : null}<p className="mut sm">{tx("Ultimo aggiornamento: 29 dicembre 2026.")}</p></section>;
}
export const PrivacyPhone = () => <Phone title="Privacy"><PrivacyBody /></Phone>;

// condizioni d'uso (29 dicembre 2026): le chiede Google Play per i contenuti degli utenti. Se cambiano in modo importante alzare COND
// (community.ts e _worker.js)
const TERMS: [string, string[]][] = [
  [tx("Il servizio"), [tx("Digital Gate è un catalogo amatoriale e gratuito del Digimon Card Game, non affiliato a Bandai. Dati e prezzi sono indicativi e possono contenere errori. Il servizio può cambiare o interrompersi.")]],
  [tx("L'account"), [tx("Per creare un account devi avere almeno 14 anni. Tieni al sicuro la password e il codice di recupero. Puoi eliminare l'account quando vuoi.")]],
  [tx("Mazzi e nome pubblico"), [tx("Sei responsabile del nome pubblico e dei nomi dei mazzi che rendi visibili. Restano tuoi: ci permetti di mostrarli nel sito e nell'app finché sono pubblici. Gli altri utenti possono guardare, condividere e copiare le liste.")]],
  [tx("Cosa non è ammesso"), [tx("Contenuti offensivi, d'odio, discriminatori, minacciosi, violenti, sessuali o illegali, e qualsiasi contenuto che sfrutti o metta in pericolo i minori."), tx("Molestie, dati personali di altre persone, nomi che fingono di essere qualcun altro, spam, pubblicità, segnalazioni false e tentativi di danneggiare il servizio.")]],
  [tx("Segnalazioni e blocco"), [tx("In fondo a ogni mazzo pubblico puoi segnalare il mazzo, segnalare l'utente o bloccarlo. Se blocchi un utente non vedi più i suoi mazzi. Dopo più segnalazioni da account diversi i contenuti si nascondono da soli."), tx("Possiamo rimuovere i contenuti che violano queste condizioni e chiudere gli account che lo fanno in modo grave o ripetuto. Se pensi che sia un errore, scrivici.")]],
  [tx("Modifiche alle condizioni"), [tx("Se le condizioni cambiano in modo importante, ti chiediamo di accettarle di nuovo prima di pubblicare altri mazzi.")]],
];
export function TermsBody() {
  return <section className="acb pv1"><p className="mut lead">{tx("Usando il sito o l'app accetti queste condizioni.")}</p>{TERMS.map(([h, l]) => <div key={h}><h2>{h}</h2>{l.map((x) => <p key={x}>{x}</p>)}</div>)}{CONTACT ? <div><h2>{tx("Contatti")}</h2><p>{tx("Responsabile del sito: ")}<a href={"mailto:" + CONTACT}>{CONTACT}</a></p></div> : null}<p className="mut sm">{tx("Ultimo aggiornamento: 29 dicembre 2026.")}</p></section>;
}
export const TermsPhone = () => <Phone title={tx("Condizioni d'uso")}><TermsBody /></Phone>;
