// Riquadro "Carte nuove" (6 novembre 2026, richiesta dell'utente: al posto dell'avviso piccolo "Sono arrivate carte
// nuove" con "Aggiorna", che spariva dopo 10 s senza dire quali carte e riavviava l'app). Elenco per prodotto delle carte
// nuove e corrette (dataupd.ts → diffData) con miniatura, colori, codice, stelle e nome; per le corrette anche cosa è
// cambiato. Compare appena le carte sono scaricate e già in uso (nessun riavvio): tocco su una carta = la sua scheda,
// sul prodotto = la pagina del prodotto. Se l'app si chiude prima di vederlo, compare alla prossima apertura.
// 13 dicembre 2026 (Fase 1.2): chiudendo la scheda di una carta aperta da qui il riepilogo torna com'era (già letto,
// nessun avviso nuovo); i prodotti non ancora usciti non hanno etichetta "In arrivo" né collegamento (le prossime uscite
// sono solo in Home), le loro carte si aprono come le altre.
import { tx } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Sheet } from "./Sheet";
import { DISPLAY, Text } from "./Text";
import { FitText } from "./fit";
import { ColorBand } from "./ui";
import { R, FS, useTheme } from "./theme";
import { BYKEY, Card, MONTHS, SETBY, soonSet, thumbUrl, cardSrc } from "./data";
import { News, NewsCard, NewsGroup, newsSeen, savedNews, startupNews } from "./dataupd";
import { openCard, openSet } from "./nav";
import { NEWS_HOOK, autoOn, bootNow } from "./offline";
import { whenIntroDone } from "./Intro";

const MAXROWS = 60; // per prodotto (es. dopo una correzione di molte carte): le altre si contano soltanto

let host: ((n: News) => void) | null = null;
// riepilogo da rimettere aperto quando si chiude la scheda di una carta aperta da qui (resumeNews, da carta/[k].tsx)
let back: { n: News; reopen: (n: News) => void } | null = null;
export function resumeNews() {
  const b = back;
  back = null;
  if (b) setTimeout(() => b.reopen(b.n), 120);
}
let queued: News | null = null;

// campanella della Home (Fase 2 del redesign immersivo, 13 dicembre 2026): riapre l'ultimo riepilogo delle carte
// nuove, anche se già visto. false = nessun riepilogo da mostrare
export function openLastNews(): boolean {
  const n = savedNews();
  if (!n || !host) return false;
  setShowing(true);
  host(n);
  return true;
}
// c'è un riepilogo non ancora visto (pallino sulla campanella)
export const hasUnseenNews = () => !!startupNews();

// avvisi in fila (12 novembre 2026, richiesta dell'utente: l'avviso "Nuova versione disponibile" copriva il riquadro):
// finché il riquadro delle carte nuove è in arrivo o aperto gli altri avvisi aspettano (Update.tsx → useNewsBusy)
let waiting = 0, // showNews in corso
  showing = false, // riquadro consegnato o aperto
  showingT: ReturnType<typeof setTimeout> | null = null;
const busySubs = new Set<() => void>();
const emitBusy = () => busySubs.forEach((f) => f());
export const newsBusy = () => waiting > 0 || !!held || !!queued || showing;
export function useNewsBusy() {
  const [b, setB] = useState(newsBusy());
  useEffect(() => {
    const f = () => setB(newsBusy());
    busySubs.add(f);
    f();
    return () => {
      busySubs.delete(f);
    };
  }, []);
  return b;
}
// f appena non c'è nessun riquadro delle carte nuove in arrivo o aperto
export function whenNewsIdle(f: () => void) {
  if (!newsBusy()) return f();
  const g = () => {
    if (newsBusy()) return;
    busySubs.delete(g);
    f();
  };
  busySubs.add(g);
}
function setShowing(v: boolean) {
  if (showingT) clearTimeout(showingT);
  showingT = null;
  if (v) {
    showing = true;
    emitBusy();
  } else
    // il tempo di chiudere il riquadro, poi il prossimo avviso
    showingT = setTimeout(() => {
      showing = false;
      emitBusy();
    }, 450);
}

// chiamata da _layout.tsx quando dataupd.ts ha scaricato e messo in uso carte nuove
function deliver(n: News) {
  setShowing(true);
  if (host) host(n);
  else queued = queued ? mergeNews(queued, n) : n;
}
// tutto insieme (12 novembre 2026, richiesta dell'utente): con lo scaricamento automatico delle immagini attivo il
// riepilogo delle carte nuove aspetta la fine del giro delle immagini e compare in un riquadro solo con quelle
// (al massimo 2 minuti: poi compare comunque, e le immagini che arrivano dopo si aggiungono al riquadro se è aperto)
let held: News | null = null;
let heldT: ReturnType<typeof setTimeout> | null = null;
function flush(extra?: News) {
  if (heldT) clearTimeout(heldT);
  heldT = null;
  const n = held && extra ? mergeNews(held, extra) : held || extra;
  held = null;
  if (n) deliver(n);
}
// chiamata da _layout.tsx quando dataupd.ts ha scaricato e messo in uso carte nuove
export function showNews(n: News) {
  waiting++;
  emitBusy();
  const done = () => {
    waiting--;
    emitBusy();
  };
  autoOn()
    .then((on) => {
      if (!on) return deliver(n);
      held = held ? mergeNews(held, n) : n;
      if (!heldT) heldT = setTimeout(() => flush(), 120e3);
      bootNow();
    })
    .catch(() => deliver(n))
    .finally(done);
}
// immagini scaricate in automatico (offline.ts): insieme alle carte in attesa, se ci sono
NEWS_HOOK.show = (n) => flush(n);
NEWS_HOOK.idle = () => held && flush();

// un riquadro solo (12 novembre 2026, richiesta dell'utente): le immagini aggiornate che arrivano mentre il riquadro
// delle carte nuove è aperto (o viceversa) si aggiungono allo stesso riquadro, prodotto per prodotto, senza ripetere carte
function mergeNews(a: News, b: News): News {
  const base = a.h === "img" && b.h !== "img" ? b : a,
    add = base === a ? b : a;
  const groups: NewsGroup[] = base.groups.map((g) => ({ ...g, cards: g.cards.slice() }));
  const byId: Record<string, NewsGroup> = {};
  groups.forEach((g) => (byId[g.id] = g));
  add.groups.forEach((g) => {
    const t = byId[g.id];
    if (!t) {
      groups.push((byId[g.id] = { ...g, cards: g.cards.slice() }));
      return;
    }
    const have = new Set(t.cards.map((x) => x.k));
    g.cards.forEach((x) => {
      if (have.has(x.k)) return;
      t.cards.push(x);
      if (x.kind === "n") t.n++;
      else if (x.kind === "c") t.c++;
      else t.i = (t.i || 0) + 1;
    });
  });
  const dk = (g: NewsGroup) => (g.date && g.date.charAt(0) !== "0" ? g.date : "");
  groups.sort((x, y) => (dk(x) < dk(y) ? 1 : dk(x) > dk(y) ? -1 : 0));
  const sum = (k: "n" | "c" | "i") => groups.reduce((t, g) => t + (g[k] || 0), 0);
  return { ...base, n: sum("n"), c: sum("c"), i: sum("i"), groups };
}

const plural = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
function summary(n: News) {
  const p: string[] = [];
  if (n.n) p.push(plural(n.n, tx("carta nuova"), tx("carte nuove")));
  if (n.c) p.push(plural(n.c, tx("carta corretta"), tx("carte corrette")));
  if (n.i) p.push(plural(n.i, tx("carta con l'immagine nuova o aggiornata"), tx("carte con l'immagine nuova o aggiornata")));
  const where = n.groups.length === 1 ? " in " + n.groups[0].code : tx(" in {0} prodotti", n.groups.length);
  return p.join(tx(" e ")) + where;
}
function when(at: number) {
  const d = new Date(at);
  return tx("Aggiornamento del {0} {1}", d.getDate(), MONTHS[d.getMonth()]);
}
const live = (g: NewsGroup) => g.cards.map((x) => BYKEY[x.k]).filter(Boolean) as Card[];

export function NewsHost() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [n, setN] = useState<News | null>(null);
  const [vis, setVis] = useState(false);
  // un riquadro solo: se arriva un altro riepilogo mentre è aperto (es. immagini dopo le carte nuove) si unisce a quello
  const open = useRef(false);
  const openNow = (x: News) => {
    open.current = true;
    setN(x);
    setVis(true);
  };

  useEffect(() => {
    const show = (x: News) =>
      whenIntroDone(() => {
        if (open.current) setN((cur) => (cur ? mergeNews(cur, x) : x));
        else openNow(x);
      });
    host = show;
    const q = queued;
    queued = null;
    // carte arrivate l'ultima volta ma riepilogo non ancora visto (app chiusa prima): appena aperta l'app
    // (anche quelle scaricate in sottofondo ad app chiusa, bgTask.ts): aspetta le immagini come le altre, così carte e
    // immagini compaiono nello stesso riquadro
    const old = q ? null : startupNews();
    if (q) show(q);
    else if (old) showNews(old);
    return () => {
      host = null;
    };
  }, []);

  if (!n) return null;
  const close = () => {
    setVis(false);
    newsSeen(n);
    open.current = false;
    setShowing(false);
  };
  // si chiude il riquadro e si apre la pagina (le carte sono già in uso)
  const goGroup = (g: NewsGroup) => {
    if (soonSet(SETBY[g.id])) return;
    back = null;
    close();
    setTimeout(() => SETBY[g.id] && openSet(g.id), 260);
  };
  const goCard = (g: NewsGroup, x: NewsCard) => {
    const c = BYKEY[x.k];
    if (!c) return goGroup(g);
    close();
    // alla chiusura della scheda il riepilogo torna aperto, già segnato come letto
    back = {
      n,
      reopen: (m) => {
        setShowing(true);
        openNow(m);
      },
    };
    setTimeout(() => openCard(c, live(g)), 260);
  };
  // prodotto ancora in arrivo: niente pagina (si vede solo in Home)
  const fut = (g: NewsGroup) => soonSet(SETBY[g.id]);
  const one = n.groups.length === 1 && !soonSet(SETBY[n.groups[0].id]) ? n.groups[0] : null;
  const btn = { flex: 1, minHeight: 50, borderRadius: R.btn, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 } as const;

  return (
    <Sheet visible={vis} onClose={close} maxH={0.9} scrim="rgba(4,8,18,.6)" style={{ backgroundColor: t.surface, borderTopWidth: 1, borderColor: t.line, borderTopLeftRadius: 22, borderTopRightRadius: 22, boxShadow: "0 -12px 32px rgba(0,0,0,.35)" }}>
      {/* intestazione e pulsanti fissi, elenco che scorre in mezzo (come Backup: si chiude tirando giù dall'intestazione) */}
      <View style={{ paddingTop: 8, paddingHorizontal: 16 }}>
        <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: t.line }} />
        <Text style={{ color: t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 1.6, marginTop: 12 }}>{when(n.at).toUpperCase()}</Text>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, lineHeight: 30, marginTop: 2 }}>{n.n ? tx("Carte nuove") : n.c ? tx("Carte corrette") : tx("Immagini aggiornate")}</Text>
        <Text style={{ color: t.ink2, fontSize: 14.4, lineHeight: 20, marginTop: 2 }}>{summary(n) + "."}</Text>
      </View>

      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingTop: 12, paddingHorizontal: 16, paddingBottom: 8, gap: 14 }}>
        {n.groups.map((g) => (
          <View key={g.id} style={{ borderWidth: 1, borderColor: t.line, borderRadius: R.img, overflow: "hidden", backgroundColor: t.bg }}>
            {/* intestazione del prodotto: tocco = pagina del prodotto */}
            <Pressable onPress={() => goGroup(g)} disabled={fut(g)} accessibilityLabel={fut(g) ? g.code + " " + g.name : tx("Apri {0} {1}", g.code, g.name)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: t.surface2 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ color: t.accent, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16 }}>{g.code}</Text>
                </View>
                <FitText text={g.name} size={14.4} lines={1} style={{ color: t.ink, fontWeight: "600" }} />
                <Text style={{ color: t.ink2, fontSize: 12.5, marginTop: 1 }}>{[g.n ? plural(g.n, tx("nuova"), tx("nuove")) : "", g.c ? plural(g.c, tx("corretta"), tx("corrette")) : "", g.i ? plural(g.i, tx("immagine"), tx("immagini")) : ""].filter(Boolean).join(" · ")}</Text>
              </View>
              {fut(g) ? null : <Text style={{ color: t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 14.4 }}>{tx("Apri ›")}</Text>}
            </Pressable>
            {g.cards.slice(0, MAXROWS).map((x, i) => {
              const c = BYKEY[x.k];
              return (
                <Pressable key={x.k} onPress={() => goCard(g, x)} accessibilityLabel={tx("Apri {0}", x.name)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderColor: t.line }}>
                  <View style={{ width: 44, gap: 3 }}>
                    <Image source={c ? cardSrc(c, 44) : x.u} placeholder={c ? thumbUrl(c) : undefined} placeholderContentFit="cover" style={{ width: 44, height: 61, borderRadius: 4, backgroundColor: t.surface2 }} contentFit="cover" cachePolicy="disk" transition={120} recyclingKey={x.k} />
                    <ColorBand colors={x.colors} height={3} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: t.ink2, fontSize: 12.5, fontWeight: "600" }}>
                      {x.code}
                      {x.mark ? <Text style={{ color: t.accent, fontWeight: "700" }}>{"  " + x.mark}</Text> : null}
                    </Text>
                    <FitText text={x.name} size={15} style={{ color: t.ink, fontWeight: "600" }} />
                    {x.kind === "n" ? (
                      <View style={{ alignSelf: "flex-start", marginTop: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: t.accentSoft }}>
                        <Text style={{ color: t.accent, fontSize: 11.5, fontWeight: "700" }}>{tx("NUOVA")}</Text>
                      </View>
                    ) : x.kind === "i" ? (
                      <View style={{ alignSelf: "flex-start", marginTop: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: t.dark ? "#163329" : "#eaf6ed" }}>
                        <Text style={{ color: t.ok, fontSize: 11.5, fontWeight: "700" }}>{tx("IMMAGINE NUOVA O AGGIORNATA")}</Text>
                      </View>
                    ) : (
                      <View style={{ alignSelf: "flex-start", marginTop: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: t.cyanSoft, maxWidth: "100%" }}>
                        <Text style={{ color: t.cyan, fontSize: 11.5, fontWeight: "700" }} numberOfLines={1}>
                          {tx("CORRETTA · {0}", (x.what || "").toUpperCase())}
                        </Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
            {g.cards.length > MAXROWS ? (
              <Pressable onPress={() => goGroup(g)} disabled={fut(g)} style={{ paddingVertical: 12, alignItems: "center", borderTopWidth: 1, borderColor: t.line }}>
                <Text style={{ color: fut(g) ? t.ink2 : t.cyan, fontWeight: "600" }}>{tx("… e altre {0}{1}", (g.cards.length - MAXROWS), (fut(g) ? "" : tx(" nel prodotto")))}</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14 + ins.bottom, borderTopWidth: 1, borderColor: t.line }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable onPress={close} style={[btn, { backgroundColor: t.surface2 }]}>
            <Text style={{ color: t.ink, fontWeight: "600", fontSize: 15.2 }}>{tx("Chiudi")}</Text>
          </Pressable>
          {one ? (
            <Pressable onPress={() => goGroup(one)} style={[btn, { flex: 1.4, backgroundColor: t.accent }]}>
              <Text style={{ color: t.accentInk, fontWeight: "700", fontSize: 15.2 }} numberOfLines={1}>
                {tx("Vai a {0}", one.code)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}
