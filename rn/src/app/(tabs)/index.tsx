// Home (moduli in src/home.tsx). 6 novembre 2026, scelte dell'utente: titolo senza ricerca; "In evidenza" scorrevole
// (prima il set con gli spoiler più recenti, poi un prodotto per tipo) con "La tua collezione" sotto; ultimi spoiler;
// poi, ognuna a scorrimento: Usciti di recente, All'orizzonte, Set da completare, Riprendi il mazzo.
// Barra in alto, menu Altro e barra in basso sono quelli di sempre.
// 29 novembre 2026 (file dato dall'utente, provato sul ramo home-virtualizzata e poi portato qui): le sezioni sono le
// righe di un elenco progressivo (FlatList) invece di un'unica ScrollView. Grafica e funzioni uguali.
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, View, useWindowDimensions, type ListRenderItem } from "react-native";
import { DBG, setDbg, useDbg } from "../../dbg";
import { Text } from "../../Text";
import { Screen, useBarState } from "../../chrome";
import { useStore } from "../../store";
import { CollectionRow, DeckModule, GoalModule, HERO_H, HeroCarousel, Horizon, Recent, SpoilerRow, heroScroll, spoilers, useAfterIntro } from "../../home";

type Section = "hero" | "collection" | "spoilers" | "recent" | "horizon" | "goal" | "deck";
// prima dell'intro solo le sezioni in cima; quelle sotto lo schermo si aggiungono dopo (così l'intro finisce fluida)
const initial: Section[] = ["hero", "collection", "spoilers"];
const full: Section[] = [...initial, "recent", "horizon", "goal", "deck"];

export default function Home() {
  const bar = useBarState();
  // numero che cresce a ogni cambiamento (copie, mazzi, carte nuove arrivate ad app aperta: anche quelle passano da
  // store.changed). Ridisegna la pagina e, come extraData, anche le righe già montate dell'elenco
  const store = useStore();
  const cw = useWindowDimensions().width - 28;
  // spoiler ricalcolati solo quando cambia qualcosa (prima a ogni disegno della pagina)
  const sp = useMemo(() => spoilers(), [store]);
  const later = useAfterIntro(200);
  // 28 novembre 2026 (direzione "Galleria" scelta dall'utente): In evidenza a tutta larghezza sotto la barra in alto, che
  // resta trasparente sopra l'illustrazione e diventa piena quando l'illustrazione esce dallo schermo
  const [solid, setSolid] = useState(false);
  // APK di prova: cambiando un interruttore la Home si rifà da capo
  const dv = useDbg();
  const [panel, setPanel] = useState(false);
  const renderItem = useCallback<ListRenderItem<Section>>(
    ({ item }) => {
      switch (item) {
        case "hero":
          return (
            <View style={{ marginHorizontal: -14 }}>
              <HeroCarousel cw={cw} sp={sp} />
            </View>
          );
        case "collection":
          return <CollectionRow />;
        case "spoilers":
          return <SpoilerRow sp={sp} />;
        case "recent":
          return <Recent cw={cw} />;
        case "horizon":
          return <Horizon cw={cw} />;
        case "goal":
          return <GoalModule cw={cw} />;
        case "deck":
          return <DeckModule cw={cw} />;
      }
    },
    [cw, sp]
  );
  return (
    <Screen bs={bar} overlay solid={solid}>
      <FlatList<Section>
        key={"d" + dv}
        data={later ? full : initial}
        extraData={store}
        keyExtractor={(item) => item}
        renderItem={renderItem}
        initialNumToRender={3}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        // su Android FlatList stacca dal disegno le righe fuori schermo (removeClippedSubviews, acceso di serie): con le
        // file orizzontali dentro le righe (che escono dai margini) e la capsula di In evidenza può lasciare file vuote
        // al ritorno; spento, la pagina si disegna come con la ScrollView di prima
        removeClippedSubviews={false}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          bar.onScroll(e);
          // In evidenza fuori dallo schermo: la sua capsula si ferma (niente animazione mentre si scorre il resto)
          heroScroll(y);
          const sd = y > HERO_H - 120;
          if (sd !== solid) setSolid(sd);
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 0, paddingBottom: 28 }}
      />
      <DbgPanel open={panel} setOpen={setPanel} />
    </Screen>
  );
}

// SOLO APK DI PROVA "prova-fluidita": pannello con gli interruttori (pulsante "Prova" in basso a destra)
const CUT = ["come sempre", "spente", "alla misura del riquadro"];
function DbgPanel({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const rows: [string, string, () => void][] = [
    ["In evidenza", DBG.hero ? "acceso" : "spento", () => setDbg({ hero: !DBG.hero })],
    ["Sfumatura di In evidenza", DBG.svg ? "accesa" : "spenta", () => setDbg({ svg: !DBG.svg })],
    ["Capsula che si riempie", DBG.caps ? "accesa" : "spenta", () => setDbg({ caps: !DBG.caps })],
    ["Immagini tagliate (editor)", CUT[DBG.cut], () => setDbg({ cut: ((DBG.cut + 1) % 3) as 0 | 1 | 2 })],
    ["Tutte le immagini della Home", DBG.img ? "accese" : "spente", () => setDbg({ img: !DBG.img })],
  ];
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 12, alignItems: "flex-end", paddingHorizontal: 12 }}>
      {open ? (
        <View style={{ alignSelf: "stretch", borderRadius: 14, backgroundColor: "rgba(5,8,15,.94)", borderWidth: 1, borderColor: "#ff7a3d", padding: 10, marginBottom: 8 }}>
          {rows.map(([k, v, f]) => (
            <Pressable key={k} onPress={f} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, paddingHorizontal: 6 }}>
              <Text style={{ color: "#e8edf7", fontSize: 14 }}>{k}</Text>
              <Text style={{ color: "#ff7a3d", fontSize: 14, fontWeight: "600" }}>{v}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Pressable onPress={() => setOpen(!open)} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: "#ff7a3d" }}>
        <Text style={{ color: "#1a0b03", fontWeight: "700", fontSize: 13 }}>{open ? "Chiudi" : "Prova"}</Text>
      </Pressable>
    </View>
  );
}
