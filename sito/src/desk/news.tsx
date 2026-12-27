// Carte nuove su computer: lo stesso riepilogo dell'app, sotto la campanella. Si apre da sé quando c'è qualcosa di nuovo.
import { tx } from "../i18n";
import React, { useEffect, useSyncExternalStore, useState } from "react";
import { BYKEY, Card, MONTHS, SETBY } from "../data";
import { News, NewsGroup, newsSeen, savedNews, startupNews } from "../dataupd";
import { openCard, openSet } from "../nav";
import { I, Img, pl } from "./kit";

type St = { n: News | null; un: boolean };
let st: St | null = null;
const subs = new Set<() => void>();
const get = (): St => (st = st || { n: savedNews(), un: !!startupNews() });
const put = (x: St) => { st = x; subs.forEach((f) => f()); };
export const deskNews = (n: News) => put({ n, un: true });
const useNews = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
const sum = (n: News) => [n.n ? pl(n.n, tx("carta nuova"), tx("carte nuove")) : "", n.c ? pl(n.c, tx("corretta"), tx("corrette")) : "", n.i ? pl(n.i, tx("immagine nuova o aggiornata"), tx("immagini nuove o aggiornate")) : ""].filter(Boolean).join(", ") + (n.groups.length === 1 ? " in " + n.groups[0].code : tx(" in {0} prodotti", n.groups.length));
const MAX = 40;
export function Bell() {
  const { n, un } = useNews();
  const [on, setOn] = useState(false);
  useEffect(() => { if (un && n) setOn(true); }, [un, n]);
  const seen = () => { if (n && un) { newsSeen(n); put({ n, un: false }); } };
  const close = () => { setOn(false); seen(); };
  const open = (g: NewsGroup, k: string) => { const l = g.cards.map((x) => BYKEY[x.k]).filter(Boolean) as Card[], c = BYKEY[k]; close(); c ? openCard(c, l) : SETBY[g.id] && openSet(g.id); };
  const d = n && new Date(n.at);
  return (
    <div className="mw">
      <button className="ib" aria-label={un ? tx("Novità da vedere") : tx("Novità")} aria-expanded={on} onClick={() => (on ? close() : setOn(true))}><I n="bell" />{un ? <u /> : null}</button>
      {on ? <><div className="veil" onClick={close} /><div className="pop news">
        {n ? <><p className="eb">{tx("Aggiornamento del {0} {1}", d!.getDate(), MONTHS[d!.getMonth()])}</p><h3>{n.n ? tx("Carte nuove") : n.c ? tx("Carte corrette") : tx("Immagini aggiornate")}</h3><p className="sm">{sum(n)}.</p>
          <div className="nl">{n.groups.map((g) => <section key={g.id}><button className="ng" onClick={() => { close(); SETBY[g.id] && openSet(g.id); }}><b>{g.code}</b><span>{g.name}</span><I n="right" s={16} /></button>
            {g.cards.slice(0, MAX).map((x) => { const c = BYKEY[x.k]; return <button key={x.k} onClick={() => open(g, x.k)}>{c ? <Img c={c} w={42} /> : <img className="ci" src={x.u} alt="" />}<span><b>{x.name}</b><small>{x.code} {x.mark}{x.what ? " · " + x.what : ""}</small></span><em className={x.kind}>{x.kind === "n" ? tx("Nuova") : x.kind === "c" ? tx("Corretta") : tx("Immagine")}</em></button>; })}
            {g.cards.length > MAX ? <p className="mut">{tx("e altre ")}{g.cards.length - MAX}{tx(" nella pagina del prodotto")}</p> : null}</section>)}</div></>
          : <p className="mut em">{tx("Nessuna novità.")}</p>}
      </div></> : null}
    </div>
  );
}
