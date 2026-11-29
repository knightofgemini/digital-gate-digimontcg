// Home (moduli in src/home.tsx). 6 novembre 2026, scelte dell'utente: titolo senza ricerca; "In evidenza" scorrevole
// (prima il set con gli spoiler più recenti, poi un prodotto per tipo) con "La tua collezione" sotto; ultimi spoiler;
// poi, ognuna a scorrimento: Usciti di recente, All'orizzonte, Set da completare, Riprendi il mazzo.
// Barra in alto, menu Altro e barra in basso sono quelli di sempre.
// 29 novembre 2026 (ramo home-virtualizzata, file dato dall'utente): le sezioni sono le righe di un elenco progressivo
// (FlatList) invece di un'unica ScrollView, per scorrere più leggeri. Grafica e funzioni uguali a prima.
import { useCallback, useMemo } from "react";
import { FlatList, useWindowDimensions, type ListRenderItem } from "react-native";
import { Screen, useBarState } from "../../chrome";
import { useStore } from "../../store";
import { CollectionRow, DeckModule, GoalModule, HeroCarousel, HomeTitle, Horizon, Recent, SpoilerRow, heroScroll, spoilers, useAfterIntro } from "../../home";

type Section = "title" | "hero" | "collection" | "spoilers" | "recent" | "horizon" | "goal" | "deck";
// prima dell'intro solo le sezioni in cima; quelle sotto lo schermo si aggiungono dopo (così l'intro finisce fluida)
const initial: Section[] = ["title", "hero", "collection", "spoilers"];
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
  const renderItem = useCallback<ListRenderItem<Section>>(
    ({ item }) => {
      switch (item) {
        case "title":
          return <HomeTitle />;
        case "hero":
          return <HeroCarousel cw={cw} sp={sp} />;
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
    <Screen bs={bar}>
      <FlatList<Section>
        data={later ? full : initial}
        extraData={store}
        keyExtractor={(item) => item}
        renderItem={renderItem}
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        // su Android FlatList stacca dal disegno le righe fuori schermo (removeClippedSubviews, acceso di serie): con le
        // file orizzontali dentro le righe (che escono dai margini) e l'animazione della capsula di In evidenza può
        // lasciare file vuote al ritorno; spento, la pagina si disegna come con la ScrollView di prima
        removeClippedSubviews={false}
        onScroll={(e) => {
          bar.onScroll(e);
          // In evidenza fuori dallo schermo: la sua capsula si ferma (niente animazione mentre si scorre il resto)
          heroScroll(e.nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4 + bar.pad, paddingBottom: 28 }}
      />
    </Screen>
  );
}
