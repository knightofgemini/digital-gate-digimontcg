// Voce Account in cima alle Impostazioni e omino nella barra in alto della Home (chrome.tsx). Sul sito al suo posto c'è sito/src/AccRow.tsx.
import { tx } from "./i18n";
import { Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Avatar } from "./Avatar";
import { syncText, useSync } from "./sync";
import { Text } from "./Text";
import { FS, useTheme } from "./theme";

export function AccRow({ go }: { go: (h: any) => void }) {
  const t = useTheme(), a = useSync();
  const [k, l] = a.user ? syncText(a) : ["", a.ph === "out" ? tx("Salvataggio online.") : tx("Accesso in corso…")];
  return (
    <Pressable onPress={() => go("/account")} accessibilityRole="button" accessibilityLabel={(a.user ? "Account " + a.user.name : tx("Accedi")) + ". " + l} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.line }}>
      <Avatar name={a.user ? a.user.name : ""} size={32} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: t.ink, fontWeight: "600", fontSize: FS.lg }}>{a.user ? a.user.name : tx("Accedi")}</Text>
        <Text style={{ color: k === "ok" ? t.ok : k ? t.accent : t.ink2, fontSize: FS.sm, lineHeight: 18 }}>{l}</Text>
      </View>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M9 5l7 7-7 7" stroke={t.ink2} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

// omino della Home: senza account il contorno, con l'account il tondo con l'iniziale; pallino se qualcosa non è salvato online
export function AccIcon({ color, go }: { color: string; go: (h: any) => void }) {
  const t = useTheme(), a = useSync(), warn = !!a.user && syncText(a)[0] === "warn";
  return (
    <Pressable onPress={() => go("/account")} accessibilityRole="button" accessibilityLabel={a.user ? "Account " + a.user.name + ". " + syncText(a)[1] : tx("Accedi")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
      {a.user ? (
        <Avatar name={a.user.name} size={26} />
      ) : (
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={2} fill="none" />
          <Path d="M4 21a8 8 0 0 1 16 0" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
      )}
      {warn ? <View style={{ position: "absolute", top: 7, right: 7, width: 10, height: 10, borderRadius: 5, backgroundColor: t.cyan, borderWidth: 1.5, borderColor: t.bg }} /> : null}
    </Pressable>
  );
}
