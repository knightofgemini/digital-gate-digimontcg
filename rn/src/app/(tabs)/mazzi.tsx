// Deckbuilding (come renderDeckListDesk dell'app attuale, usato anche sul telefono): "Nuovo mazzo" e "Importa" (riquadro con
// la lista da incollare sotto i pulsanti), copertine dei mazzi a tutta larghezza con nome, colori, stato e avanzamento,
// riquadro tratteggiato "Nuovo mazzo", nota sulle regole e la lista ban.
import { tx } from "../../i18n";
import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { DISPLAY, Text } from "../../Text";
import { Image } from "expo-image";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { Fmt, fullUrl } from "../../data";
import { FmtTabs } from "../../items";
import { deckColors, deckCover, deckState, deckStats, fmtOf, newDeck } from "../../decks";
import { openDeck } from "../../nav";
import { S, useStore } from "../../store";
import { FS, R, useTheme } from "../../theme";
import { Screen, useBarState } from "../../chrome";
import { Btn, ICO_PLUS, Progress } from "../../visual";
import { ONLINE } from "../../net";
import { PubList } from "../../userDecks";
import { BanNote, DBadge, ImportPanel } from "../../deckui";

export default function Mazzi() {
  const t = useTheme();
  const bar = useBarState();
  useStore();
  const [imp, setImp] = useState(false);
  const [fmt, setFmt] = useState<Fmt>("");
  // Personali / Utenti (29 dicembre 2026): dalla Home si arriva già su Utenti
  const { v, t: at } = useLocalSearchParams<{ v?: string; t?: string }>();
  const [users, setUsers] = useState(v === "utenti");
  useEffect(() => {
    if (v) setUsers(v === "utenti");
  }, [v, at]);
  const decks = S.decks.filter((d) => fmtOf(d) === fmt).sort((a, b) => (b.upd || 0) - (a.upd || 0));
  const create = () => openDeck(newDeck(tx("Nuovo mazzo {0}", (S.decks.length + 1)), undefined, fmt).id);
  return (
    <Screen bs={bar} title="Deckbuilding">
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4 + bar.pad, paddingBottom: 28 }}>
        {ONLINE ? (
          <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 3, borderRadius: R.btn + 2, backgroundColor: t.surface2, marginBottom: 14 }}>
            {([[false, tx("Personali")], [true, tx("Utenti")]] as [boolean, string][]).map(([u, l]) => {
              const on = users === u;
              return (
                <Pressable key={l} onPress={() => setUsers(u)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, minHeight: 42, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: on ? t.surface : "transparent", boxShadow: on ? "0 1px 3px rgba(15,26,46,.15)" : undefined }}>
                  <Text style={{ color: on ? t.ink : t.ink2, fontWeight: on ? "700" : "500", fontSize: 14.4, lineHeight: 20 }}>{l}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {users && ONLINE ? <PubList /> : <>
        <FmtTabs f={fmt} set={setFmt} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
          <Btn label={tx("Nuovo mazzo")} pri icon={ICO_PLUS} onPress={create} />
          <Btn label={tx("Importa")} onPress={() => setImp(true)} />
        </View>
        {imp ? (
          <ImportPanel
            label={tx("Crea mazzo")}
            onClose={() => setImp(false)}
            onDone={(cards) => {
              setImp(false);
              openDeck(newDeck(tx("Mazzo importato"), cards, fmt).id);
            }}
          />
        ) : null}
        <View style={{ gap: 24 }}>
          {decks.map((d) => {
            const st = deckStats(d);
            const [k, label] = deckState(st);
            const cv = deckCover(d);
            return (
              <Pressable key={d.id} onPress={() => openDeck(d.id)} style={{}}>
                <View style={{ height: 150, overflow: "hidden", borderRadius: R.img }}>
                  <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
                    <Defs>
                      <RadialGradient id={"dk" + d.id} cx="30" cy="15" rx="77" ry="63" gradientUnits="userSpaceOnUse">
                        <Stop offset="0" stopColor="#26365a" />
                        <Stop offset="1" stopColor="#0e1628" />
                      </RadialGradient>
                    </Defs>
                    <Rect width="100" height="100" fill={`url(#dk${d.id})`} />
                  </Svg>
                  {cv ? <Image source={fullUrl(cv)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" contentPosition={{ left: "50%", top: "22%" }} cachePolicy="disk" /> : null}
                </View>
                <View style={{ paddingTop: 10, paddingBottom: 6, gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Text style={{ flex: 1, color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                      {d.name}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      {deckColors(d)
                        .slice(0, 4)
                        .map(([x]) => (
                          <View key={x} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.cards[x] }} />
                        ))}
                    </View>
                  </View>
                  <DBadge k={k} label={label} />
                  <Text style={{ color: t.ink2, fontSize: FS.sm }}>{tx("Principale {0}/50 · Digi-Egg {1}/5", st.main, st.egg)}</Text>
                  <Progress h={Math.min(st.main, 50)} n={50} style={{ marginTop: 2 }} />
                </View>
              </Pressable>
            );
          })}
          <Pressable onPress={create} style={{ minHeight: 110, alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderStyle: "dashed", borderColor: t.line, borderRadius: R.img }}>
            <Svg width={30} height={30} viewBox="0 0 24 24">
              <Path d={ICO_PLUS} stroke={t.accent} strokeWidth={2.2} strokeLinecap="round" fill="none" />
            </Svg>
            <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16.3 }}>{decks.length ? tx("Nuovo mazzo") : tx("Nuovo mazzo")}</Text>
          </Pressable>
        </View>
        {fmt ? null : <BanNote />}
        </>}
      </ScrollView>
    </Screen>
  );
}
