// Pagine Privacy e Condizioni d'uso dell'app (testi in legal.ts, gli stessi del sito)
import { Linking, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Screen, useBarState } from "./chrome";
import { tx } from "./i18n";
import { MAIL, UPDATED, type Legal } from "./legal";
import { DISPLAY, Text } from "./Text";
import { FS, useTheme } from "./theme";

const Part = ({ h, children }: { h: string; children: any }) => {
  const t = useTheme();
  return (
    <View style={{ marginTop: 24, gap: 8 }}>
      <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.sec }}>{h}</Text>
      {children}
    </View>
  );
};
export function LegalText({ d }: { d: Legal }) {
  const t = useTheme(), p = { color: t.ink2, fontSize: FS.md, lineHeight: 23 };
  return (
    <>
      <Text style={p}>{d.lead}</Text>
      {d.parts.map(([h, l]) => (
        <Part key={h} h={h}>{l.map((x) => <Text key={x} style={p}>{x}</Text>)}</Part>
      ))}
      <Part h={tx("Contatti")}>
        <Text style={p}>
          {tx("Responsabile del sito: ")}
          <Text onPress={() => Linking.openURL("mailto:" + MAIL).catch(() => {})} accessibilityRole="link" style={{ color: t.cyan }}>{MAIL}</Text>
        </Text>
      </Part>
      <Text style={{ color: t.ink2, fontSize: FS.sm, marginTop: 24 }}>{UPDATED}</Text>
    </>
  );
}
export function LegalPage({ title, d }: { title: string; d: Legal }) {
  const bar = useBarState();
  return (
    <Screen bs={bar} title={title} back={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16 + bar.pad, paddingBottom: 32 }}>
        <LegalText d={d} />
      </ScrollView>
    </Screen>
  );
}
