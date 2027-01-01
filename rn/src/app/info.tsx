// Informazioni (come renderInfo dell'app attuale sul telefono): riquadro "Backup dei dati" e sezioni che si aprono.
// Nella nuova app il riquadro ha anche "Importa": serve a incollare il backup copiato dall'app attuale.
import { tx } from "../i18n";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import Svg, { Path } from "react-native-svg";
import { DISPLAY, Text } from "../Text";
import { BAN } from "../data";
import { fmtDate } from "../prices";
import { exportText } from "../store";
import { FS, R, useTheme } from "../theme";
import { Screen, useBarState } from "../chrome";
import { Btn } from "../visual";
import { Backup } from "../Backup";
import { saveCopy } from "../saveCopy";
import { toast } from "../toast";

function Sec({ title, text, open: o0 }: { title: string; text: string; open?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(!!o0);
  return (
    <View style={{ borderBottomWidth: 1, borderColor: t.line }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} style={{ minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.lg, flexShrink: 1 }}>{title}</Text>
        <Svg width={18} height={18} viewBox="0 0 24 24" style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Path d="M5 9l7 7 7-7" stroke={t.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      {open ? <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 23, paddingBottom: 18 }}>{text}</Text> : null}
    </View>
  );
}

export default function Info() {
  const t = useTheme();
  const bar = useBarState();
  const [imp, setImp] = useState(false);
  const secs: [string, string, boolean?][] = [
    [tx("Conservazione dei dati"), tx("Su questo dispositivo e, con un account, anche online. Senza account, disinstallando l'app si perdono: fai prima un backup.")],
    [tx("Fonti dei dati"), tx("Carte: TakaOtaku (Digimon Card App) e sito ufficiale Bandai. Date e immagini: sito ufficiale Digimon Card Game.")],
    [tx("Regole e lista ban"), tx("50 carte, 0–5 Digi-Egg, massimo 4 copie per numero. Lista ban in vigore dal {0}: {1} bandite, {2} limitate, {3} coppie vietate.", fmtDate(BAN.effective), BAN.banned.length, BAN.restricted.length, BAN.pairs.length)],
    [tx("Crediti e marchi"), tx("App non ufficiale, non affiliata a Bandai. Digimon e Digimon Card Game sono marchi di Bandai. ©Akiyoshi Hongo, Toei Animation.")],
  ];
  return (
    <Screen bs={bar} title={tx("Informazioni")}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 + bar.pad, paddingBottom: 28 }}>
        <View style={{ marginTop: 8, marginBottom: 20 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>{tx("Backup dei dati")}</Text>
          <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22, marginTop: 6, marginBottom: 4 }}>{tx("Collezione, preferite e mazzi.")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 10 }}>
            <Btn label={tx("Scarica i dati")} pri onPress={saveCopy} />
            <Btn
              label={tx("Copia")}
              onPress={async () => {
                await Clipboard.setStringAsync(exportText());
                toast(tx("Backup copiato negli appunti."));
              }}
            />
            <Btn label={tx("Importa")} onPress={() => setImp(true)} />
          </View>
        </View>
        {secs.map(([a, b, o]) => (
          <Sec key={a} title={a} text={b} open={o} />
        ))}
      </ScrollView>
      <Backup visible={imp} onClose={() => setImp(false)} />
    </Screen>
  );
}
