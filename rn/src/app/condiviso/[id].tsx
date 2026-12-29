// Mazzo condiviso con un link o pubblicato da un utente (29 dicembre 2026): si guarda, si copia tra i mazzi salvati, si condivide.
import { tx } from "../../i18n";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { copyDeck, isBlocked, pubDate, setBlocked, reportDeck, unpublish, useMine, useShared } from "../../community";
import { Screen, useBarState } from "../../chrome";
import { Card, cardSrc, thumbUrl } from "../../data";
import { deckColors, deckState, deckStats, dkGroups } from "../../decks";
import { ConfirmBox, DBadge } from "../../deckui";
import { openCard, openDeck } from "../../nav";
import { shareDeck } from "../../share";
import { useStore } from "../../store";
import { DISPLAY, Text } from "../../Text";
import { FS, useTheme } from "../../theme";
import { Btn, ICO_SHARE } from "../../visual";

export default function Condiviso() {
  const q = useLocalSearchParams<{ id: string; n?: string; l?: string; c?: string }>();
  const t = useTheme(),
    bar = useBarState();
  useStore();
  const { d, p, ph, retry } = useShared(q),
    { me, did } = useMine(p ? p.id : "");
  const [ask, setAsk] = useState("");
  const back = () => (router.canGoBack() ? router.back() : router.replace("/mazzi"));
  const blk = !did && isBlocked(me, p);
  const st = d ? deckStats(d) : null,
    gs = d ? dkGroups(d) : [],
    all = gs.flatMap((g) => g[1]);
  return (
    <Screen bs={bar} title={tx("Mazzo")} back={back}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 10 + bar.pad, paddingBottom: 28 }}>
        {blk && p ? (
          <View style={{ paddingVertical: 36, alignItems: "center", gap: 16 }}>
            <Text style={{ color: t.ink2 }}>{tx("Utente bloccato: {0}", p.a)}</Text>
            <Btn label={tx("Sblocca")} onPress={() => setBlocked({ k: p.k! })} />
          </View>
        ) : !d || !st ? (
          <View style={{ paddingVertical: 36, alignItems: "center", gap: 16 }}>
            <Text style={{ color: t.ink2 }}>{ph === "load" ? tx("Caricamento…") : ph === "err" ? tx("Connessione non riuscita.") : tx("Mazzo non trovato.")}</Text>
            {ph === "err" ? <Btn label={tx("Riprova")} onPress={retry} /> : null}
          </View>
        ) : (
          <>
            <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, lineHeight: 30 }}>{d.name}</Text>
            {p ? <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22, marginTop: 2 }}>{tx("di {0}", p.a) + " · " + pubDate(p.t)}</Text> : null}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10 }}>
              <DBadge k={deckState(st)[0]} label={deckState(st)[1]} />
              <View style={{ flexDirection: "row", gap: 4 }}>
                {deckColors(d).slice(0, 7).map(([x]) => (
                  <View key={x} style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: t.cards[x] }} />
                ))}
              </View>
            </View>
            <Text style={{ color: t.ink2, fontSize: FS.sm, marginTop: 8 }}>{tx("Principale {0}/50 · Digi-Egg {1}/5", st.main, st.egg) + (d.unknown ? tx(" · {0} non trovate", d.unknown) : "")}</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
              <Btn label={tx("Copia nei mazzi")} pri height={46} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => openDeck(copyDeck(d).id)} />
              <Btn label={tx("Condividi")} icon={ICO_SHARE} height={46} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => shareDeck(d, p ? p.id : undefined)} />
            </View>
            {gs.map(([g, l]) => (
              <View key={g} style={{ marginTop: 24 }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
                  <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>{g}</Text>
                  <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 13.6 }}>{l.reduce((n, c) => n + d.cards[c.k], 0)}</Text>
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 12 }}>
                  {l.map((c) => <Pile key={c.k} c={c} n={d.cards[c.k]} onPress={() => openCard(c, all)} />)}
                </View>
              </View>
            ))}
            {p && did ? <Btn label={tx("Nascondi agli altri utenti")} danger style={{ marginTop: 32, alignSelf: "flex-start" }} onPress={() => setAsk("via")} /> : null}
            {/* senza account si passa dall'accesso */}
            {p && !did ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 32 }}>
                {([["seg", tx("Segnala il mazzo")], ["chi", tx("Segnala l'utente")], ["blo", tx("Blocca l'utente")]] as const).map(([k, l]) => (
                  <Btn key={k} label={l} danger={k === "blo"} onPress={() => (me ? setAsk(k) : router.navigate("/account"))} />
                ))}
              </View>
            ) : null}
            <ConfirmBox visible={ask === "chi"} title={[tx("Segnalare l'utente "), p ? p.a : "", "?"]} text={tx("Segnala solo nomi offensivi o spam.")} ok={tx("Segnala")} onClose={() => setAsk("")} onOk={() => p && reportDeck(p.id, true)} />
            <ConfirmBox visible={ask === "blo"} title={[tx("Bloccare l'utente "), p ? p.a : "", "?"]} text={tx("I suoi mazzi non saranno più visibili. Si può sbloccare da Account.")} ok={tx("Blocca")} onClose={() => setAsk("")} onOk={() => p && setBlocked({ id: p.id }).then((ok) => ok && back())} />
            <ConfirmBox visible={ask === "seg"} title={[tx("Segnalare il mazzo "), d.name, "?"]} text={tx("Segnala solo nomi offensivi o spam.")} ok={tx("Segnala")} onClose={() => setAsk("")} onOk={() => p && reportDeck(p.id)} />
            <ConfirmBox visible={ask === "via"} title={[tx("Nascondere il mazzo "), d.name, "?"]} text={tx("Si può rendere di nuovo visibile da Condividi.")} ok={tx("Nascondi")} onClose={() => setAsk("")} onOk={() => unpublish(did).then((ok) => ok && back())} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
function Pile({ c, n, onPress }: { c: Card; n: number; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={c.name + " " + c.code + ", " + n + (n === 1 ? tx(" copia") : tx(" copie"))} style={{ flexDirection: "row" }}>
      {Array.from({ length: Math.min(n, 4) }, (_, i) => (
        <View key={i} style={{ width: 74, height: 103, marginLeft: i ? -58 : 0, borderRadius: 6, overflow: "hidden", borderWidth: 1, borderColor: t.line, backgroundColor: t.cards[c.colors[0]] || t.surface2, boxShadow: "-5px 0 10px rgba(0,0,0,.3)" }}>
          <Image source={cardSrc(c, 74)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={{ width: "100%", height: "100%" }} contentFit="cover" cachePolicy="disk" />
        </View>
      ))}
      <View style={{ position: "absolute", right: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, backgroundColor: t.accent }}>
        <Text style={{ color: t.accentInk, fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.8 }}>×{n}</Text>
      </View>
    </Pressable>
  );
}
