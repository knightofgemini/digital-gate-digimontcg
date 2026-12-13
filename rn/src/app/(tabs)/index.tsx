// Home (moduli in src/home.tsx). 6 novembre 2026, scelte dell'utente: titolo senza ricerca; "In evidenza" scorrevole
// (prima il set con gli spoiler più recenti, poi un prodotto per tipo) con "La tua collezione" sotto; ultimi spoiler;
// poi, ognuna a scorrimento: Usciti di recente, All'orizzonte, Set da completare, Riprendi il mazzo.
// Barra in alto, menu Altro e barra in basso sono quelli di sempre.
// 12 dicembre 2026 (Fase 2 della rifinitura): l'ordine dipende da cosa c'è (homeSections): mazzi, set da completare e
// "Soglia raggiunta" subito dopo la collezione; spoiler, uscite e arrivi dopo; inviti a cominciare in fondo.
// 29 novembre 2026 (file dato dall'utente, provato sul ramo home-virtualizzata e poi portato qui): le sezioni sono le
// righe di un elenco progressivo (FlatList) invece di un'unica ScrollView. Grafica e funzioni uguali.
// 13 dicembre 2026 (Fase 1.2): "All'orizzonte" è l'unico posto con le prossime uscite. Quando qualcosa chiede di
// mostrarla (banner di un prodotto futuro, scheda della fila, vecchio collegamento ?hz=…) la pagina scorre fino alla
// sezione o alle informazioni del prodotto; il tasto indietro le richiude restando sulla sezione (niente calendario).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, FlatList, View, useWindowDimensions, type ListRenderItem } from "react-native";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
import { Screen, useBarState } from "../../chrome";
import { AlertModule, CollectionRow, DeckModule, GoalModule, HERO_H, HZ_SCROLL, HeroCarousel, Horizon, Recent, SpoilerRow, alertHits, heroScroll, spoilers, useAfterIntro, useHorizon } from "../../home";
import { hzClose, hzOpen, hzState } from "../../horizon";
import { S, collStats, setStats, useStore } from "../../store";
import { SETS, soonSet } from "../../data";
import { usePrices } from "../../prices";
import { type HomeSection, goals, homeSections } from "../../homeLogic";

type Section = HomeSection;

// posizione (y nel contenuto) della riga di "All'orizzonte", presa dal contenitore della riga dell'elenco
const CELL_Y: Record<string, number> = {};
function Cell({ item, onLayout, cellKey, index, ...p }: any) {
  return (
    <View
      {...p}
      onLayout={(e) => {
        CELL_Y[item] = e.nativeEvent.layout.y;
        onLayout && onLayout(e);
      }}
    />
  );
}

export default function Home() {
  const bar = useBarState();
  // numero che cresce a ogni cambiamento (copie, mazzi, carte nuove arrivate ad app aperta: anche quelle passano da
  // store.changed). Ridisegna la pagina e, come extraData, anche le righe già montate dell'elenco
  const store = useStore();
  const cw = useWindowDimensions().width - 28;
  // spoiler ricalcolati solo quando cambia qualcosa (prima a ogni disegno della pagina)
  const sp = useMemo(() => spoilers(), [store]);
  const later = useAfterIntro(200);
  // 12 dicembre 2026 (Fase 2 della rifinitura): ordine secondo lo stato reale (homeSections in homeLogic.ts): subito
  // dopo la collezione mazzi, set da completare e soglie raggiunte, se ci sono; poi spoiler, uscite e prodotti in arrivo;
  // in fondo gli inviti a cominciare. Si ricalcola quando cambiano copie, mazzi o preferite (store) e i prezzi (pv)
  const pv = usePrices();
  const order = useMemo(
    () =>
      homeSections({
        decks: S.decks.length,
        cards: collStats().copies,
        goals: goals(SETS, setStats(), (s) => !soonSet(s)).length,
        alerts: alertHits().length,
      }),
    [store, pv]
  );
  // prima dell'intro solo le prime tre sezioni; le altre si aggiungono dopo (così l'intro finisce fluida)
  const data = later ? order : order.slice(0, 3);
  // 28 novembre 2026 (direzione "Galleria" scelta dall'utente): In evidenza a tutta larghezza sotto la barra in alto, che
  // resta trasparente sopra l'illustrazione e diventa piena quando l'illustrazione esce dallo schermo
  const [solid, setSolid] = useState(false);
  const list = useRef<FlatList<Section>>(null);
  const scrollY = useRef(0);
  const hs = useHorizon();
  // la Home scorre a y (dentro la sezione All'orizzonte), sotto la barra in alto
  useEffect(() => {
    HZ_SCROLL.to = (y: number) => {
      const top = CELL_Y.horizon;
      if (top == null || !list.current) return;
      list.current.scrollToOffset({ offset: Math.max(0, top + y - bar.pad - 4), animated: true });
    };
    return () => {
      HZ_SCROLL.to = null;
    };
  }, [bar.pad]);
  // se la sezione non è ancora disegnata (più in basso), prima ci si avvicina; poi la sezione stessa precisa la posizione
  const idx = data.indexOf("horizon");
  useEffect(() => {
    if (!hs.req || idx < 0 || !list.current) return;
    if (CELL_Y.horizon == null) list.current.scrollToIndex({ index: idx, animated: true, viewOffset: bar.pad });
  }, [hs.req, idx, bar.pad]);
  // vecchi collegamenti (+native-intent.tsx): /?hz=1 → la sezione; /?hz=CODICE → la sezione con quel prodotto aperto
  const { hz } = useLocalSearchParams<{ hz?: string }>();
  useEffect(() => {
    if (!hz) return;
    hzOpen(hz === "1" ? [] : [hz]);
    router.setParams({ hz: undefined } as any);
  }, [hz]);
  // indietro: richiude le informazioni e resta sulla sezione (non torna in cima, non esce dall'app)
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!hzState().sel.length) return false;
        hzClose();
        const top = CELL_Y.horizon;
        if (top != null && list.current && scrollY.current > top - bar.pad) list.current.scrollToOffset({ offset: Math.max(0, top - bar.pad - 4), animated: false });
        return true;
      });
      return () => sub.remove();
    }, [bar.pad])
  );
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
        case "alerts":
          return <AlertModule cw={cw} />;
      }
    },
    [cw, sp]
  );
  return (
    <Screen bs={bar} overlay solid={solid}>
      <FlatList<Section>
        ref={list}
        data={data}
        CellRendererComponent={Cell}
        onScrollToIndexFailed={(info) => {
          list.current && list.current.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
          setTimeout(() => list.current && idx >= 0 && CELL_Y.horizon == null && list.current.scrollToIndex({ index: idx, animated: true, viewOffset: bar.pad }), 250);
        }}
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
          scrollY.current = y;
          bar.onScroll(e);
          // In evidenza fuori dallo schermo: la sua capsula si ferma (niente animazione mentre si scorre il resto)
          heroScroll(y);
          const sd = y > HERO_H - 120;
          if (sd !== solid) setSolid(sd);
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 0, paddingBottom: 28 }}
      />
    </Screen>
  );
}
