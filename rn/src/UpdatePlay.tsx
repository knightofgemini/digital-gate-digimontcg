// Aggiornamenti della versione Play Store (27 dicembre 2026, richiesta dell'utente: "utilizza gli standard di Google"). scripts/play.js mette
// questo file al posto di Update.tsx: l'app non scarica né propone APK. La richiesta di aggiornare è la finestra di Google (al massimo una volta
// al giorno per versione), scarica il Play Store in sottofondo, poi si riavvia. Modulo nativo: play/modules/play-update.
// Come per l'APK: dopo l'intro e il primo controllo delle carte, mai sopra il riquadro "Carte nuove".
import { tx } from "./i18n";
import { useEffect, useState } from "react";
import { AppState, Modal, Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { Text } from "./Text";
import { useTheme } from "./theme";
import { useNewsBusy } from "./News";
import { whenFirstCheck } from "./dataupd";
import { whenIntroDone } from "./Intro";

type Native = { check(): Promise<{ stato: "" | "nuova" | "pronta"; v: number }>; start(): Promise<boolean>; finish(): void; addListener(n: "pronta", f: () => void): { remove(): void } };
const M = requireOptionalNativeModule<any>("PlayUpdate") as Native | null;
const KEY = "dg-play-upd", DAY = 86400e3;

export function UpdateCheck() {
  const t = useTheme(), busy = useNewsBusy();
  const [ready, setReady] = useState(false), [done, setDone] = useState(false), [later, setLater] = useState(false);
  useEffect(() => {
    const go = () => whenIntroDone(() => setReady(true));
    whenFirstCheck(go);
    const tm = setTimeout(go, 15000);
    return () => clearTimeout(tm);
  }, []);
  useEffect(() => {
    if (!M || !ready || busy) return;
    let off = false;
    const look = async () => {
      try {
        const r = await M.check();
        if (off) return;
        if (r.stato === "pronta") return setDone(true);
        if (r.stato !== "nuova") return;
        const [v, at] = ((await AsyncStorage.getItem(KEY)) || "0,0").split(",").map(Number);
        if (off || (v === r.v && Date.now() - at < DAY)) return;
        await AsyncStorage.setItem(KEY, r.v + "," + Date.now());
        await M.start();
      } catch (e) {}
    };
    look();
    const a = M.addListener("pronta", () => setDone(true));
    const b = AppState.addEventListener("change", (s) => s === "active" && look());
    return () => {
      off = true;
      a.remove();
      b.remove();
    };
  }, [ready, busy]);
  if (!done || later || busy) return null;
  const B = ({ label, pri, onPress }: { label: string; pri?: boolean; onPress: () => void }) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 10, backgroundColor: pri ? t.accent : t.surface2 }}>
      <Text style={{ color: pri ? t.accentInk : t.ink, fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setLater(true)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,.6)", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <View style={{ backgroundColor: t.surface, borderRadius: 16, padding: 20, width: "100%", maxWidth: 420 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontSize: 19, fontWeight: "800" }}>{tx("Aggiornamento pronto")}</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
            <B label={tx("Più tardi")} onPress={() => setLater(true)} />
            <B label={tx("Riavvia")} pri onPress={() => M && M.finish()} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
