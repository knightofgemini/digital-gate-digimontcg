// Lingua dell'interfaccia (Impostazioni > Lingua, 27 dicembre 2026, richiesta dell'utente): automatica (quella del telefono), italiano o
// inglese. Se la lingua cambia l'app riparte (lang.ts). Il nome di ogni lingua è scritto nella lingua stessa.
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../Text";
import { FS, R, useTheme } from "../theme";
import { Screen, useBarState } from "../chrome";
import { toast } from "../toast";
import { tx } from "../i18n";
import { LangPref, autoLang, langPref, pickLang } from "../lang";

const NAME = { it: "Italiano", en: "English" };

export default function Lingua() {
  const t = useTheme();
  const bar = useBarState();
  const [sel, setSel] = useState<LangPref>(langPref());
  const opts: [LangPref, string, string][] = [
    ["", tx("Automatica"), NAME[autoLang()]],
    ["it", NAME.it, ""],
    ["en", NAME.en, ""],
  ];
  const pick = (v: LangPref) => {
    const old = sel;
    setSel(v);
    pickLang(v).catch(() => {
      setSel(old);
      toast(tx("Lingua non modificata. Riprova."));
    });
  };
  return (
    <Screen bs={bar} title={tx("Lingua")}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16 + bar.pad, paddingBottom: 28 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel={tx("Lingua")} style={{ gap: 8 }}>
          {opts.map(([v, title, caption]) => {
            const on = sel === v;
            return (
              <Pressable
                key={v || "auto"}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={title + (caption ? ". " + caption : "")}
                onPress={() => pick(v)}
                style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 14, borderRadius: R.btn, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accentSoft : "transparent" }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.ink, fontSize: FS.lg, fontWeight: "600" }}>{title}</Text>
                  {caption ? <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18 }}>{caption}</Text> : null}
                </View>
                <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: on ? 6 : 1.5, borderColor: on ? t.accent : t.ink2 }} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}
