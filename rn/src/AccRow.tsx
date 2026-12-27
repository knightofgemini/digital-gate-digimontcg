// Voce Account in cima al menu Altro (chrome.tsx). Sul sito al suo posto c'è sito/src/AccRow.tsx.
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "./Avatar";
import { syncText, useSync } from "./sync";
import { Text } from "./Text";
import { FS, useTheme } from "./theme";

export function AccRow({ go }: { go: (h: any) => void }) {
  const t = useTheme(), a = useSync();
  const [k, l] = a.user ? syncText(a) : ["", a.ph === "out" ? "Salvataggio online." : "Accesso in corso…"];
  return (
    <Pressable onPress={() => go("/account")} accessibilityRole="button" accessibilityLabel={(a.user ? "Account " + a.user.name : "Accedi") + ". " + l} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.line }}>
      <Avatar name={a.user ? a.user.name : ""} size={32} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: t.ink, fontWeight: "600", fontSize: FS.lg }}>{a.user ? a.user.name : "Accedi"}</Text>
        <Text style={{ color: k === "ok" ? t.ok : k ? t.accent : t.ink2, fontSize: FS.sm, lineHeight: 18 }}>{l}</Text>
      </View>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M9 5l7 7-7 7" stroke={t.ink2} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}
