// Account del sito: pulsante in alto, invito ad accedere, pagina Account e pagina Privacy (computer e telefono).
// Compare solo se gli account sono attivi (CLOUD in cloud.ts, cioè sito/account.json compilato).
import React, { useEffect, useState } from "react";
import { router, usePathname } from "expo-router";
import { CLOUD, CONTACT, askLogin, forgetOld, importOld, login, logout, preload, removeAccount, saveCopy, sync, useCloud } from "../cloud";
import { FS, useTheme } from "../theme";
import { collStats, favCount, S as DATA, useStore } from "../store";
import { Ask, Btn, I, cx, go, it, pl, useDesk } from "./kit";

const vars = (t: any) => ({ "--bg": t.bg, "--surface": t.surface, "--surface2": t.surface2, "--line": t.line, "--ink": t.ink, "--ink2": t.ink2, "--accent": t.accent, "--accentInk": t.accentInk, "--accentSoft": t.accentSoft, "--cyan": t.cyan, "--cyanSoft": t.cyanSoft, "--ok": t.ok, "--red": t.cards.Red, colorScheme: t.dark ? "dark" : "light" } as any);
const letter = (u: { name: string; mail: string }) => (u.name || u.mail || "?").trim().charAt(0).toUpperCase();
const Login = ({ w }: { w?: boolean }) => <button className={cx("btn pri", w && "w")} onPointerEnter={preload} onClick={login}>Accedi con Google</button>;
function status(c: ReturnType<typeof useCloud>): [string, string] {
  if (c.err === "full") return ["warn", "Salvataggio online al limite per oggi: riprovo da solo. Tieni aperta la pagina."];
  if (c.err === "no") return ["warn", "Il salvataggio online non risponde come dovrebbe. Prova a uscire e rientrare."];
  if (c.err) return ["warn", c.dirty ? "Senza connessione: salvo appena torna. Tieni aperta la pagina." : "Senza connessione."];
  if (c.ph === "load") return ["", "Carico la tua collezione…"];
  return c.dirty ? ["", "Salvataggio…"] : ["ok", "Tutto salvato nel tuo account"];
}

// barra in alto su computer
export function AccBtn() {
  const c = useCloud();
  if (!CLOUD) return null;
  if (!c.user && c.ph === "guest") return <button className="btn acin" onPointerEnter={preload} onClick={() => go("/account")}>Accedi</button>;
  const [k, l] = status(c);
  return <button className="ib acu" title={l} aria-label={"Account. " + l} onClick={() => go("/account")}><b>{c.user ? letter(c.user) : "…"}</b>{k === "warn" || c.dirty ? <u className={k} /> : null}</button>;
}
// voce nel menu Altro del telefono (messa in chrome.tsx da sito/build.py)
export function AccRow({ go: to }: { go: (h: any) => void }) {
  const t = useTheme(), c = useCloud();
  if (!CLOUD) return null;
  const [k, l] = c.user || c.ph === "load" ? status(c) : ["", "Per salvare online mazzi e collezione"];
  return (
    <button className="acrow" style={vars(t)} onClick={() => to("/account")}>
      <span className="av">{c.user ? letter(c.user) : <I n="user" s={18} />}</span><span><b style={{ fontSize: FS.lg }}>{c.user ? c.user.name || "Account" : "Accedi"}</b><small className={k}>{l}</small></span><I n="right" s={18} />
    </button>
  );
}

// invito ad accedere, dati rimasti nel browser, avviso quando qualcosa non è salvato
export function AccHost() {
  const t = useTheme(), c = useCloud(), d = useDesk(), p = usePathname();
  useEffect(() => { if (c.ask) preload(); }, [c.ask]);
  if (!CLOUD) return null;
  const o = c.old, n = o ? Object.values(o.qty).reduce((a, b) => a + b, 0) : 0, what = o ? [n ? pl(n, "carta", "carte") : "", o.decks.length ? pl(o.decks.length, "mazzo", "mazzi") : ""].filter(Boolean).join(" e ") || "delle preferite" : "";
  const close = () => askLogin(false);
  const guest = c.ph === "guest" && c.dirty && !c.ask && p !== "/account", warn = c.ph !== "guest" && !!c.err && (c.dirty || c.ph === "load") && p !== "/account";
  return (
    <div className={cx("dg acc-h", t.dark ? "dk" : "lt")} style={vars(t)}>
      {c.ask ? <div className="modal" onClick={close}><div role="dialog" aria-label="Accedi per salvare" onClick={(e) => e.stopPropagation()}><h3>Accedi per salvare</h3><p className="mut">Collezione, preferite e mazzi si salvano online nel tuo account, così li ritrovi su ogni dispositivo. Se non accedi, quello che hai aggiunto si perde chiudendo il sito.</p><div className="rb"><Btn onClick={close}>Non ora</Btn><Login /></div><p className="mut sm">Accedendo accetti quanto scritto in <button className="lk" onClick={() => { close(); go("/privacy"); }}>Privacy</button>.</p></div></div> : null}
      {o && c.ph === "on" ? <div className="modal"><div role="dialog" aria-label="Dati in questo browser"><h3>Porto i tuoi dati nell'account?</h3><p className="mut">In questo browser ci sono {what} salvati prima degli account. Li aggiungo a quelli del tuo account e li tolgo dal browser.</p><div className="rb"><Btn onClick={forgetOld}>Non ora</Btn><Btn pri onClick={importOld}>Aggiungi all'account</Btn></div></div></div> : null}
      {guest || warn ? <div className={cx("acpill", d && "d")} role="status"><I n={warn ? "info" : "up"} s={18} c="var(--accent)" /><span>{warn ? status(c)[1] : "Modifiche non salvate"}</span>{warn ? <button onClick={() => sync(c.ph !== "on")}>Riprova</button> : <button onClick={login} onPointerEnter={preload}>Accedi</button>}</div> : null}
    </div>
  );
}

// ---- pagine
function Phone({ title, children }: any) {
  const t = useTheme();
  return <div className={cx("dg acph", t.dark ? "dk" : "lt")} style={vars(t)}><header><button className="ib" aria-label="Indietro" onClick={() => (router.canGoBack() ? router.back() : router.replace("/"))}><I n="left" s={24} /></button><h1>{title}</h1></header>{children}</div>;
}
function Body() {
  const c = useCloud(); useStore();
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { if (!c.user) preload(); }, [c.user]);
  if (c.ph === "load" && !c.user) return <p className="mut lead">Controllo l'accesso…</p>;
  if (!c.user) return (
    <section className="acb"><h2>Salva online mazzi e collezione</h2><p className="mut lead">Con un account li ritrovi su telefono e computer, sempre aggiornati. È gratis e per guardare le carte non serve.</p><Login />
      <ul><li><I n="check" s={18} c="var(--ok)" />Copie possedute, preferite, liste e mazzi salvati da soli</li><li><I n="check" s={18} c="var(--ok)" />Niente password: usi il tuo account Google</li><li><I n="check" s={18} c="var(--ok)" />Puoi scaricare i dati o eliminare l'account quando vuoi</li></ul>
      <p className="mut sm">Accedendo accetti quanto scritto in <button className="lk" onClick={() => go("/privacy")}>Privacy</button>.</p></section>
  );
  const [k, l] = status(c), s = collStats();
  return (
    <section className="acb">
      <div className="acw"><span className="av big">{letter(c.user)}</span><div><h2>{c.user.name || "Il tuo account"}</h2><p className="mut">{c.user.mail}</p></div></div>
      <p className={cx("acs", k)}><I n={k === "ok" ? "check" : k ? "info" : "up"} s={18} />{l}</p>
      <div className="acn"><button onClick={() => router.navigate("/collezione")}><b>{it(s.copies)}</b><span>carte</span></button><button onClick={() => router.navigate("/mazzi")}><b>{it(DATA.decks.length)}</b><span>mazzi</span></button><button onClick={() => router.navigate("/collezione")}><b>{it(favCount())}</b><span>preferite</span></button></div>
      <div className="rb l"><Btn icon="dl" onClick={saveCopy}>Scarica i tuoi dati</Btn><Btn onClick={logout}>Esci</Btn></div>
      <p className="mut sm">Aspetto, Home e immagini offline restano impostati per ogni dispositivo.</p>
      <div className="acd"><button className="lk del" onClick={() => setAsk(true)}>{busy ? "Elimino…" : "Elimina account"}</button><button className="lk" onClick={() => go("/privacy")}>Privacy</button></div>
      {ask ? <Ask title="Eliminare l'account?" text="Collezione, preferite e mazzi verranno cancellati per sempre da tutti i dispositivi. Google ti chiederà di confermare chi sei. Se vuoi conservarli, prima scarica i tuoi dati." ok="Elimina tutto" close={() => setAsk(false)} go={async () => { setBusy(true); await removeAccount(); setBusy(false); }} /> : null}
    </section>
  );
}
export const AccountPhone = () => <Phone title="Account"><Body /></Phone>;
export const AccountBody = Body;

const PRIV: [string, string[]][] = [
  ["Se non accedi", ["Puoi usare il catalogo senza account. Nel browser restano solo impostazioni come il tema, le immagini che scegli di scaricare e i file del sito per aprirlo più in fretta. Niente pubblicità e niente statistiche sulle visite."]],
  ["Se accedi", ["Riceviamo da Google il tuo nome, il tuo indirizzo email, l'indirizzo della foto del profilo e un codice che identifica l'account. Non riceviamo mai la password.", "Salviamo le copie che possiedi, le preferite con liste e soglie di prezzo, e i mazzi. Servono solo a farteli ritrovare su ogni dispositivo: non li vendiamo e non li usiamo per altro."]],
  ["Dove stanno i dati", ["Accesso e database sono gestiti da Firebase, un servizio di Google. Il sito è pubblicato con Cloudflare, e alcune immagini e i prezzi arrivano da GitHub: come ogni sito, questi servizi vedono l'indirizzo IP di chi si collega. Alcuni di loro possono trattare dati anche fuori dall'Unione Europea."]],
  ["Per quanto tempo", ["Finché hai l'account. Da Account > Elimina account cancelli subito dati e accesso. Le copie tecniche dei fornitori spariscono nei loro tempi."]],
  ["I tuoi diritti", ["Puoi vedere, correggere, scaricare ed eliminare i tuoi dati dal sito. Puoi anche scriverci per qualsiasi richiesta, e rivolgerti al Garante per la protezione dei dati personali.", "Per creare un account devi avere almeno 14 anni."]],
];
export function PrivacyBody() {
  return <section className="acb pv1"><p className="mut lead">Digital Gate è un progetto amatoriale, non affiliato a Bandai. Qui c'è scritto quali dati usa il sito e perché.</p>{PRIV.map(([h, l]) => <div key={h}><h2>{h}</h2>{l.map((x) => <p key={x}>{x}</p>)}</div>)}{CONTACT ? <div><h2>Contatti</h2><p>Responsabile del sito: <a href={"mailto:" + CONTACT}>{CONTACT}</a></p></div> : null}<p className="mut sm">Ultimo aggiornamento: 26 dicembre 2026.</p></section>;
}
export const PrivacyPhone = () => <Phone title="Privacy"><PrivacyBody /></Phone>;
