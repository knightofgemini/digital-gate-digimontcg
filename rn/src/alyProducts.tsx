// Prodotti digitali di Digimon Alysion (gennaio 2027, richiesta dell'utente): griglia in Prodotti e pagina con le carte.
// Copertina = tre carte a ventaglio sul loro colore (il gioco non ha confezioni); nessuna copia posseduta né prezzo.
import { tx } from "./i18n";
import { useMemo, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ALYPRODS, ALYT, AlyProd, Card, cardSrc, itDate, monthLabel, normQ, thumbUrl } from "./data";
import { EMPTY, cardMatches } from "./filters";
import { CardList, CountRow } from "./items";
import { deckCost, totalText } from "./alyCost";
import { BottomBar } from "./BottomBar";
import { Screen } from "./chrome";
import { DISPLAY, Text } from "./Text";
import { FS, R, TYPE, useTheme } from "./theme";

// con una ricerca: nome o codice del prodotto, oppure una sua carta (hit = quante)
export function alyGroups(q: string, t = "ALL"): [string, { p: AlyProd; hit: number }[]][] {
  const nq = normQ(q);
  return (Object.keys(ALYT) as AlyProd["t"][])
    .filter((k) => t === "ALL" || t === k)
    .map((k) => {
      const l = ALYPRODS.filter((p) => p.t === k).map((p) => ({ p, hit: nq && normQ(p.code + " " + p.name).indexOf(nq) < 0 ? p.cards.filter((c) => cardMatches(c, nq, { ...EMPTY, qm: "name" })).length : nq ? -1 : 0 }));
      return [ALYT[k], (k === "B" ? l.reverse() : l).filter((x) => !nq || x.hit)] as [string, { p: AlyProd; hit: number }[]];
    })
    .filter((g) => g[1].length);
}
// scritte: il nero e il bianco delle carte non si leggono sui fondi, lì si usa il grigio del testo
export const alyInk = (p: AlyProd, t: { ink2: string; cards: Record<string, string> }) => (/Black|White/.test(alyTint(p)) ? t.ink2 : t.cards[alyTint(p)]);
export const alyTint = (p: AlyProd) => (p.fan[0] ? p.fan[0].colors[0] : "Blue");

export function AlyFan({ fan, w, h }: { fan: Card[]; w: number; h: number }) {
  const t = useTheme();
  const cw = Math.round(Math.min(w * 0.44, (h * 0.86) / 1.4)),
    ch = Math.round(cw * 1.4);
  const card = (i: number, dx: number, dy: number, r: string) =>
    fan[i] ? (
      <View key={i} style={{ position: "absolute", left: Math.round(w / 2 - cw / 2 + dx * cw), top: Math.round(h / 2 - ch / 2 + dy * ch), width: cw, height: ch, borderRadius: Math.max(5, cw * 0.05), overflow: "hidden", transform: [{ rotate: r }], boxShadow: "0 8px 18px rgba(0,0,0,.45)", backgroundColor: t.surface2 } as any}>
        <Image source={cardSrc(fan[i], cw)} placeholder={thumbUrl(fan[i])} placeholderContentFit="cover" style={{ width: "100%", height: "100%" }} contentFit="cover" cachePolicy="disk" recyclingKey={fan[i].k} />
      </View>
    ) : null;
  const col = t.cards[fan[0] ? fan[0].colors[0] : "Blue"];
  return (
    <View style={{ width: w, height: h, overflow: "hidden", backgroundColor: "#0e1628" }}>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.55, backgroundImage: `linear-gradient(160deg, ${col} 0%, rgba(14,22,40,0) 75%)` } as any} />
      {card(2, -0.52, 0.07, "-12deg")}
      {card(1, 0.52, 0.07, "12deg")}
      {card(0, 0, 0, "0deg")}
    </View>
  );
}

function Tile({ p, hit, w, q }: { p: AlyProd; hit: number; w: number; q: string }) {
  const t = useTheme(),
    col = t.cards[alyTint(p)];
  return (
    <Pressable onPress={() => router.push({ pathname: "/prodotto/[id]", params: hit > 0 ? { id: p.id, q } : { id: p.id } })} accessibilityRole="button" accessibilityLabel={p.code + " " + p.name} style={{ width: w, borderRadius: R.img, overflow: "hidden", borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
      <AlyFan fan={p.fan} w={w} h={Math.round(w * 0.86)} />
      <View style={{ height: 3, backgroundColor: col }} />
      <View style={{ paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10 }}>
        <Text style={{ color: alyInk(p, t), fontFamily: DISPLAY, fontWeight: "700", fontSize: 10.5, letterSpacing: 1.1 }} numberOfLines={1}>{(p.code + (p.date ? " · " + monthLabel(p.date) : "")).toUpperCase()}</Text>
        <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md, lineHeight: 19, minHeight: 38, marginTop: 3 }} numberOfLines={2}>{p.name}</Text>
        <Text style={{ color: hit > 0 ? t.accent : t.ink2, fontSize: 12, marginTop: 4, fontWeight: hit > 0 ? "600" : "400" }}>{hit > 0 ? hit + (hit === 1 ? tx(" carta trovata") : tx(" carte trovate")) : p.cards.length + tx(" carte")}</Text>
      </View>
    </Pressable>
  );
}
// righe della griglia di Prodotti sul telefono
export function AlyGrid({ q, t: ty, w, gap }: { q: string; t: string; w: number; gap: number }) {
  const t = useTheme(),
    gs = alyGroups(q, ty);
  return (
    <View>
      {gs.map(([l, a], i) => (
        <View key={l}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", ...TYPE.sec, marginTop: i ? 24 : 6, marginBottom: 12 }}>
            {l}
            <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: FS.md }}>{"  " + a.length}</Text>
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
            {a.map((x) => (
              <Tile key={x.p.id} p={x.p} hit={x.hit} w={w} q={q} />
            ))}
          </View>
        </View>
      ))}
      {!gs.length ? <Text style={{ color: t.ink2, textAlign: "center", marginTop: 30 }}>{tx("Nessun risultato.")}</Text> : null}
    </View>
  );
}

export const deckSize = (p: AlyProd) => Object.values(p.qty).reduce((a, b) => a + b, 0);
export function alyMeta(p: AlyProd): string {
  const n = deckSize(p);
  return [p.date ? itDate(p.date) : "", p.cards.length + (p.t === "B" ? tx(" carte") : " " + tx("carte diverse")), n ? n + " " + tx("carte nel mazzo") : "", n ? totalText(deckCost(p.qty)) : ""].filter(Boolean).join(" · ");
}
export function AlyProdotto({ p, q0 }: { p: AlyProd; q0?: string }) {
  const t = useTheme(),
    { width } = useWindowDimensions(),
    [q, setQ] = useState(q0 || ""),
    w = Math.min(width, 620) - 32;
  const list = useMemo(() => p.cards.filter((c) => cardMatches(c, normQ(q), EMPTY)), [p, q]);
  return (
    <Screen title={p.code} back={() => (router.canGoBack() ? router.back() : router.replace("/prodotti"))}>
      <CardList
        list={list}
        aly
        extra={(c) => (p.qty[c.k] ? <Text style={{ color: t.accent, fontFamily: DISPLAY, fontWeight: "700", fontSize: 15 }}>×{p.qty[c.k]}</Text> : null)}
        header={
          <View style={{ paddingTop: 8 }}>
            {q ? null : (
              <>
                <View style={{ borderRadius: R.img, overflow: "hidden" }}>
                  <AlyFan fan={p.fan} w={w} h={Math.round(w * 0.56)} />
                  <View style={{ height: 3, backgroundColor: t.cards[alyTint(p)] }} />
                </View>
                <Text style={{ color: alyInk(p, t), fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 1.1, marginTop: 14 }}>{("Alysion · " + ALYT[p.t]).toUpperCase()}</Text>
                <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 28, lineHeight: 34, marginTop: 2 }}>{p.name}</Text>
                <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 19, marginTop: 4 }}>{alyMeta(p)}</Text>
              </>
            )}
            {list.length ? <CountRow n={list.length} top={12} /> : null}
          </View>
        }
        empty={tx("Nessun risultato.")}
      />
      <BottomBar q={q} setQ={setQ} placeholder={tx("Cerca in {0}, es. Agumon", p.code)} />
    </Screen>
  );
}
