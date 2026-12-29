// Riquadro "Condividi" di un mazzo (29 dicembre 2026): link con tutto il mazzo dentro e, con un account, pubblicazione tra i mazzi degli utenti.
import { tx } from "./i18n";
import { View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { usePublish } from "./community";
import { ONLINE } from "./net";
import { Sheet } from "./Sheet";
import { shareDeck } from "./share";
import { Deck } from "./store";
import { DISPLAY, Text, TextInput } from "./Text";
import { FS, R, useTheme } from "./theme";
import { Btn, ICO_SHARE } from "./visual";

function Publish({ d, onClose }: { d: Deck; onClose: () => void }) {
  const t = useTheme(),
    p = usePublish(d);
  return (
    <View style={{ marginTop: 24, gap: 12 }}>
      <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>{tx("Mazzi degli utenti")}</Text>
      {!p.me ? (
        <Btn
          label={tx("Accedi per pubblicare")}
          height={48}
          onPress={() => {
            onClose();
            router.push("/account");
          }}
        />
      ) : (
        <>
          <View style={{ gap: 6 }}>
            <Text style={{ color: t.ink2, fontSize: FS.sm }}>{tx("Nome pubblico")}</Text>
            <TextInput value={p.a} onChangeText={p.setA} maxLength={20} autoCapitalize="none" autoCorrect={false} accessibilityLabel={tx("Nome pubblico")} style={{ height: 48, paddingHorizontal: 14, borderRadius: R.btn, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, color: t.ink, fontSize: 16 }} />
          </View>
          {p.msg ? <Text accessibilityRole="alert" style={{ color: t.cards.Red, fontSize: FS.sm, lineHeight: 18 }}>{p.msg}</Text> : null}
          <View style={{ flexDirection: "row", gap: 8, opacity: p.busy || p.on == null ? 0.6 : 1 }}>
            <Btn label={p.on ? tx("Aggiorna") : tx("Pubblica")} height={48} style={{ flex: 1 }} onPress={p.send} />
            {p.on ? <Btn label={tx("Togli")} danger height={48} style={{ flex: 1 }} onPress={p.remove} /> : null}
          </View>
        </>
      )}
    </View>
  );
}
export function ShareDeck({ d, visible, onClose }: { d: Deck; visible: boolean; onClose: () => void }) {
  const t = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose}>
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: t.bg, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 20 }}>
        <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, marginBottom: 14 }}>{tx("Condividi il mazzo")}</Text>
        <Btn label={tx("Condividi il link")} pri icon={ICO_SHARE} height={48} onPress={() => shareDeck(d)} />
        {ONLINE && visible ? <Publish d={d} onClose={onClose} /> : null}
      </SafeAreaView>
    </Sheet>
  );
}
