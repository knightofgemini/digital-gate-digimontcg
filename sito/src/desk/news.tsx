// Carte nuove su computer: lo stesso riepilogo dell'app, sotto la campanella. Si apre da sé quando c'è qualcosa di nuovo.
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
const sum = (n: News) => [n.n ? pl(n.n, "carta nuova", "carte nuove") : "", n.c ? pl(n.c, "corretta", "corrette") : "", n.i ? pl(n.i, "immagine nuova o aggiornata", "immagini nuove o aggiornate") : ""].filter(Boolean).join(", ") + (n.groups.length === 1 ? " in " + n.groups[0].code : " in " + n.groups.length + " prodotti");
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
      <button className="ib" aria-label={un ? "Novità da vedere" : "Novità"} aria-expanded={on} onClick={() => (on ? close() : setOn(true))}><I n="bell" />{un ? <u /> : null}</button>
      {on ? <><div className="veil" onClick={close} /><div className="pop news">
        {n ? <><p className="eb">{"Aggiornamento del " + d!.getDate() + " " + MONTHS[d!.getMonth()]}</p><h3>{n.n ? "Carte nuove" : n.c ? "Carte corrette" : "Immagini aggiornate"}</h3><p className="sm">{sum(n)}.</p>
          <div className="nl">{n.groups.map((g) => <section key={g.id}><button className="ng" onClick={() => { close(); SETBY[g.id] && openSet(g.id); }}><b>{g.code}</b><span>{g.name}</span><I n="right" s={16} /></button>
            {g.cards.slice(0, MAX).map((x) => { const c = BYKEY[x.k]; return <button key={x.k} onClick={() => open(g, x.k)}>{c ? <Img c={c} w={42} /> : <img className="ci" src={x.u} alt="" />}<span><b>{x.name}</b><small>{x.code} {x.mark}{x.what ? " · " + x.what : ""}</small></span><em className={x.kind}>{x.kind === "n" ? "Nuova" : x.kind === "c" ? "Corretta" : "Immagine"}</em></button>; })}
            {g.cards.length > MAX ? <p className="mut">e altre {g.cards.length - MAX} nella pagina del prodotto</p> : null}</section>)}</div></>
          : <p className="mut em">Nessuna novità per ora. Qui trovi le carte arrivate o corrette dalla tua ultima visita.</p>}
      </div></> : null}
    </div>
  );
}
