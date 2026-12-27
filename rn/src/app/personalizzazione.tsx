// Personalizzazione (Impostazioni > Personalizzazione, 13 dicembre 2026, Fase 1.2 della rifinitura): pagina per le scelte di aspetto.
// Sezioni: "Home" (Immersiva / Galleria / Compatta, "dg-home-preset-v1", Fase 2 del redesign immersivo) e "Nomi delle
// carte" (Compatta / Estesa / Essenziale, preferenza "dg-grid-names-v1");
// le prossime impostazioni si aggiungono come altre sezioni con lo stesso titolo e la stessa spaziatura.
import { tx } from "../i18n";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { DISPLAY, Text } from "../Text";
import { FS, R, useTheme } from "../theme";
import { setHomePreset, useHomePreset } from "../homePreset";
import type { HomePreset } from "../homeLogic";
import { Screen, useBarState } from "../chrome";
import { NameModeOptions } from "../GridNames";

// Home (Fase 2 del redesign immersivo, 13 dicembre 2026): tre aspetti del banner In evidenza, con un piccolo schema
const PRESETS: [HomePreset, string, string][] = [
  ["immersive", tx("Immersiva"), tx("A tutta altezza.")],
  ["gallery", tx("Galleria"), tx("Schede affiancate.")],
  ["compact", tx("Compatta"), tx("Altezza ridotta.")],
];
function Mini({ p, on }: { p: HomePreset; on: boolean }) {
  const t = useTheme();
  const art = on ? t.accent : t.ink2;
  const box = { width: 44, height: 64, borderRadius: 7, borderWidth: 1, borderColor: t.line, backgroundColor: t.bg, overflow: "hidden" as const };
  const line = (w: number, top: number) => <View style={{ position: "absolute", left: 5, top, width: w, height: 3, borderRadius: 2, backgroundColor: t.line }} />;
  if (p === "gallery")
    return (
      <View style={box}>
        <View style={{ position: "absolute", left: 5, top: 9, width: 28, height: 30, borderRadius: 4, backgroundColor: art, opacity: 0.85 }} />
        <View style={{ position: "absolute", left: 36, top: 9, width: 12, height: 30, borderRadius: 4, backgroundColor: art, opacity: 0.4 }} />
        {line(30, 45)}
        {line(22, 52)}
      </View>
    );
  const h = p === "compact" ? 22 : 38;
  return (
    <View style={box}>
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: h, backgroundColor: art, opacity: 0.85 }} />
      {line(30, h + 5)}
      {line(22, h + 12)}
      {p === "compact" ? line(30, h + 19) : null}
    </View>
  );
}
function HomeOptions() {
  const t = useTheme();
  const sel = useHomePreset();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={tx("Aspetto della Home")} style={{ gap: 8 }}>
      {PRESETS.map(([v, title, caption]) => {
        const on = sel === v;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={title + ". " + caption}
            onPress={() => setHomePreset(v)}
            style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: R.btn, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accentSoft : "transparent" }}
          >
            <Mini p={v} on={on} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: t.ink, fontSize: FS.lg, fontWeight: "600" }}>{title}</Text>
              <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18 }}>{caption}</Text>
            </View>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: on ? 6 : 1.5, borderColor: on ? t.accent : t.ink2 }} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Personalizzazione() {
  const t = useTheme();
  const bar = useBarState();
  return (
    <Screen bs={bar} title={tx("Personalizzazione")}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 + bar.pad, paddingBottom: 28 }}>
        <View style={{ marginTop: 8, gap: 12 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>Home</Text>
          <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22, marginTop: -8 }}>{tx("Aspetto del banner In evidenza.")}</Text>
          <HomeOptions />
          <Pressable onPress={() => router.push("/modifica-home")} accessibilityRole="button" style={{ marginTop: 8, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, borderRadius: R.btn, borderWidth: 1, borderColor: t.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.ink, fontSize: FS.md, fontWeight: "600" }}>{tx("Modifica le sezioni")}</Text>
              <Text style={{ color: t.ink2, fontSize: FS.sm }}>{tx("Ordine e visibilità.")}</Text>
            </View>
            <Text style={{ color: t.cyan, fontSize: 18 }}>›</Text>
          </Pressable>
        </View>
        <View style={{ marginTop: 28, gap: 12 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>{tx("Nomi delle carte")}</Text>
          <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22, marginTop: -8 }}>{tx("Visualizzazione nelle griglie.")}</Text>
          <NameModeOptions />
        </View>
      </ScrollView>
    </Screen>
  );
}
