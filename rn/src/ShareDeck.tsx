// Riquadro "Condividi" di un mazzo (29 dicembre 2026): link con tutto il mazzo dentro e, con un account, se gli altri utenti lo vedono.
import { tx } from "./i18n";
import { View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { openAsk, setVisible, shown, usePublic, visNote } from "./community";
import { ONLINE, useMe } from "./net";
import { Toggle } from "./Profile";
import { Sheet } from "./Sheet";
import { shareDeck } from "./share";
import { Deck, useStore } from "./store";
import { DISPLAY, Text } from "./Text";
import { FS, R, useTheme } from "./theme";
import { Btn, ICO_SHARE } from "./visual";

function Visible({ d, onClose }: { d: Deck; onClose: () => void }) {
  const me = useMe(),
    { m } = usePublic();
  useStore();
  if (!me)
    return (
      <Btn
        label={tx("Accedi per pubblicare")}
        height={48}
        style={{ marginTop: 10 }}
        onPress={() => {
          onClose();
          router.push("/account");
        }}
      />
    );
  const note = visNote(d, m);
  return (
    <View style={{ marginTop: 18 }}>
      <Toggle
        label={tx("Visibile agli altri utenti")}
        sub={note || (me.pub ? tx("Nome pubblico: {0}", me.pub) : "")}
        on={!!me.cond && shown(d, me.auto)}
        set={(v) => {
          if (v && (!me.pub || me.auto == null || !me.cond)) return onClose(), openAsk();
          setVisible(d, v);
        }}
      />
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
        {ONLINE && visible ? <Visible d={d} onClose={onClose} /> : null}
      </SafeAreaView>
    </Sheet>
  );
}
