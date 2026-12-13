// Personalizzazione (⋯ > Personalizzazione, 13 dicembre 2026, Fase 1.2 della rifinitura): pagina per le scelte di aspetto.
// Per ora una sola sezione, "Nomi delle carte" (Compatta / Estesa / Essenziale, preferenza "dg-grid-names-v1");
// le prossime impostazioni si aggiungono come altre sezioni con lo stesso titolo e la stessa spaziatura.
import { ScrollView, View } from "react-native";
import { DISPLAY, Text } from "../Text";
import { FS, useTheme } from "../theme";
import { Screen, useBarState } from "../chrome";
import { NameModeOptions } from "../GridNames";

export default function Personalizzazione() {
  const t = useTheme();
  const bar = useBarState();
  return (
    <Screen bs={bar} title="Personalizzazione">
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 + bar.pad, paddingBottom: 28 }}>
        <View style={{ marginTop: 8, gap: 6 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>Nomi delle carte</Text>
          <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22, marginBottom: 10 }}>Come si vedono i nomi sotto le carte nelle griglie: ricerca, collezione, preferite, wishlist, prodotti e ricerca nel mazzo.</Text>
          <NameModeOptions />
          <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 19, marginTop: 8 }}>Con movimento ridotto, lettore di schermo o testo molto grande sul telefono, Compatta usa due righe ferme.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
