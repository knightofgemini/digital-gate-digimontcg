// Ultimi mazzi degli utenti (29 dicembre 2026, richiesta dell'utente): fila nella Home ed elenco nella scheda "Utenti" di Mazzi.
import { tx } from "./i18n";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Chip } from "./BottomBar";
import { Image } from "expo-image";
import { cardSrc, thumbUrl } from "./data";
import { PUBF, Pub, PubF, loadPubs, pubFmt, morePubs, pubDate, pubDeck, usePubs } from "./community";
import { deckColors } from "./decks";
import { Carousel, FILL, Sec, fanCards } from "./home";
import { openShared, openUserDecks } from "./nav";
import { DISPLAY, Text } from "./Text";
import { FS, useTheme } from "./theme";
import { Btn } from "./visual";

export function PubCard({ p, w }: { p: Pub; w?: number }) {
  const t = useTheme(),
    d = pubDeck(p),
    fan = fanCards(d);
  const card = (i: number, st: object, cw: number) =>
    fan[i] ? (
      <View key={i} style={[{ position: "absolute", width: cw, height: Math.round(cw * 1.39), borderRadius: 6, overflow: "hidden", backgroundColor: t.surface2, boxShadow: "0 8px 18px rgba(0,0,0,.5)" } as any, st]}>
        <Image source={cardSrc(fan[i], cw)} placeholder={thumbUrl(fan[i])} placeholderContentFit="cover" style={FILL} contentFit="cover" cachePolicy="disk" recyclingKey={fan[i].k} />
      </View>
    ) : null;
  return (
    <Pressable onPress={() => openShared(p.id)} accessibilityRole="button" accessibilityLabel={tx("{0}, di {1}", p.n, p.a)} style={{ width: w, height: 158, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, overflow: "hidden" }}>
      <View style={{ position: "absolute", left: 8, top: 17, width: 140, height: 124 }}>
        {card(2, { left: 0, top: 14, transform: [{ rotate: "-12deg" }] }, 72)}
        {card(1, { left: 52, top: 14, transform: [{ rotate: "10deg" }] }, 72)}
        {card(0, { left: 22, top: 0 }, 88)}
      </View>
      <View style={{ position: "absolute", left: 158, right: 12, top: 16, bottom: 14 }}>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 19, lineHeight: 23 }} numberOfLines={2}>
          {p.n}
        </Text>
        <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18, marginTop: 4 }} numberOfLines={1}>
          {tx("di {0}", p.a)}
        </Text>
        <View style={{ marginTop: "auto", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {deckColors(d)
              .slice(0, 4)
              .map(([x]) => (
                <View key={x} style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: t.cards[x] }} />
              ))}
          </View>
          <Text style={{ color: t.ink2, fontSize: 12 }}>{pubFmt(p) + " · " + pubDate(p.t)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

// Home: senza mazzi pubblicati (o senza rete) la sezione non c'è
export function UserDecks({ cw }: { cw: number }) {
  const { l } = usePubs();
  if (!l.length) return null;
  const w = Math.min(cw - 30, 340);
  return (
    <>
      <Sec title={tx("Ultimi mazzi degli utenti")} link={tx("Tutti →")} onLink={openUserDecks} />
      <Carousel w={w}>
        {l.slice(0, 10).map((p) => (
          <PubCard key={p.id} p={p} w={w} />
        ))}
      </Carousel>
    </>
  );
}

export function PubList() {
  const t = useTheme(),
    [f, setF] = useState<PubF>("carta"),
    { l, more, ph } = usePubs(f);
  const bar = (
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
      {PUBF.map(([v, n]) => (
        <Chip key={v} label={n} on={f === v} onPress={() => setF(v)} />
      ))}
    </View>
  );
  if (!l.length && !more)
    return (
      <>
      {bar}
      <View style={{ paddingVertical: 36, alignItems: "center", gap: 16 }}>
        <Text style={{ color: t.ink2, textAlign: "center" }}>{ph === "err" ? tx("Connessione non riuscita.") : ph === "ok" ? tx("Nessun mazzo pubblicato.") : tx("Caricamento…")}</Text>
        {ph === "err" ? <Btn label={tx("Riprova")} onPress={() => loadPubs(true, f)} /> : null}
      </View>
      </>
    );
  return (
    <>
    {bar}
    <View style={{ gap: 14 }}>
      {l.map((p) => (
        <PubCard key={p.id} p={p} />
      ))}
      {more ? <Btn label={tx("Mostra altri")} onPress={() => morePubs(f)} /> : null}
    </View>
    </>
  );
}
