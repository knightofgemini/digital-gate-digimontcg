// Home (moduli in src/home.tsx). 6 novembre 2026, scelte dell'utente: titolo senza ricerca; "In evidenza" scorrevole
// (prima il set con gli spoiler più recenti, poi un prodotto per tipo) con "La tua collezione" sotto; ultimi spoiler;
// poi, ognuna a scorrimento: Usciti di recente, All'orizzonte, Set da completare, Riprendi il mazzo.
// Barra in alto, Impostazioni e barra in basso sono quelli di sempre.
// 12 dicembre 2026 (Fase 2 della rifinitura): l'ordine dipende da cosa c'è (homeSections): mazzi, set da completare e
// "Soglia raggiunta" subito dopo la collezione; spoiler, uscite e arrivi dopo; inviti a cominciare in fondo.
// 29 novembre 2026 (file dato dall'utente, provato sul ramo home-virtualizzata e poi portato qui): le sezioni sono le
// righe di un elenco progressivo (FlatList) invece di un'unica ScrollView. Grafica e funzioni uguali.
// 13 dicembre 2026 (Fase 1.2): "All'orizzonte" è l'unico posto con le prossime uscite. Quando qualcosa chiede di
// mostrarla (vecchio collegamento ?hz=…, prodotto futuro aperto da un'altra pagina) la pagina scorre fino alla sezione.
// Le pagine dei prodotti in arrivo si aprono solo toccando il prodotto in Home; nessun calendario.
// 13 dicembre 2026 (Fase 2 del redesign immersivo): In evidenza da homeHero.tsx nelle tre personalizzazioni
// (Immersiva, Galleria, Compatta: Impostazioni > Personalizzazione > Home); la pagina arriva fino al bordo alto dello schermo, dietro
// la barra di stato (Screen immersive), con logo e campanella sopra l'illustrazione. Scorrimento della pagina anche come
// valore animato dal telefono (scrollY) per la parallasse del banner.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, FlatList, Platform, View, useWindowDimensions, type ListRenderItem } from "react-native";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen, useBarState } from "../../chrome";
import { AlertModule, CollectionRow, DeckModule, GoalModule, HZ_SCROLL, Horizon, Recent, SpoilerRow, alertHits, heroScroll, spoilers, useAfterIntro, useHorizon } from "../../home";
import { UserDecks } from "../../userDecks";
import { HomeHero } from "../../homeHero";
import { useHomePreset } from "../../homePreset";
import { useTheme } from "../../theme";
import { hzOpen } from "../../horizon";
import { S, collStats, setStats, useStore } from "../../store";
import { SETS, soonSet } from "../../data";
import { usePrices } from "../../prices";
import { type HomeSection, goals, heroLayout, orderedSections } from "../../homeLogic";
import { useHomeOrder } from "../../homeOrder";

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
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const win = useWindowDimensions();
  const preset = useHomePreset();
  const L = useMemo(() => heroLayout(preset, win.width, win.height), [preset, win.width, win.height]);
  const scrollY = useRef(new Animated.Value(0)).current;
  // numero che cresce a ogni cambiamento (copie, mazzi, carte nuove arrivate ad app aperta: anche quelle passano da
  // store.changed). Ridisegna la pagina e, come extraData, anche le righe già montate dell'elenco
  const store = useStore();
  const cw = win.width - 28;
  // spoiler ricalcolati solo quando cambia qualcosa (prima a ogni disegno della pagina)
  const sp = useMemo(() => spoilers(), [store]);
  const later = useAfterIntro(200);
  // 12 dicembre 2026 (Fase 2 della rifinitura): ordine secondo lo stato reale (homeSections in homeLogic.ts): subito
  // dopo la collezione mazzi, set da completare e soglie raggiunte, se ci sono; poi spoiler, uscite e prodotti in arrivo;
  // in fondo gli inviti a cominciare. Si ricalcola quando cambiano copie, mazzi o preferite (store) e i prezzi (pv)
  const pv = usePrices();
  // 16 dicembre 2026 (Fase 3): ordine scelto dall'utente in Modifica Home, o automatico come prima; sezioni nascoste tolte
  const ho = useHomeOrder();
  const order = useMemo(
    () =>
      orderedSections(ho, {
        decks: S.decks.length,
        cards: collStats().copies,
        goals: goals(SETS, setStats(), (s) => !soonSet(s)).length,
        alerts: alertHits().length,
      }),
    [store, pv, ho]
  );
  // prima dell'intro solo le prime tre sezioni; le altre si aggiungono dopo (così l'intro finisce fluida)
  const data = later ? order : order.slice(0, 3);
  // 28 novembre 2026 (direzione "Galleria" scelta dall'utente): In evidenza a tutta larghezza sotto la barra in alto, che
  // resta trasparente sopra l'illustrazione e diventa piena quando l'illustrazione esce dallo schermo
  const [solid, setSolid] = useState(false);
  // Galleria: barra in alto sempre piena (le schede cominciano sotto)
  const full = preset === "gallery" || solid;
  // barra di stato chiara sopra l'illustrazione, del tema quando la barra in alto è piena o si lascia la Home
  const themeBar = t.dark ? "light" : "dark";
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(full ? themeBar : "light");
      return () => setStatusBarStyle(themeBar);
    }, [full, themeBar])
  );
  const list = useRef<FlatList<Section>>(null);
  // righe già montate ridisegnate quando cambiano dati, personalizzazione o misure (non a ogni disegno della pagina)
  const extra = useMemo(() => [store, preset, L], [store, preset, L]);
  const SCROLL_REF = useRef({ y: 0, solid: false, bar: (_e: any) => {}, hero: (_y: number) => {} });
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
    if (!hs || idx < 0 || !list.current) return;
    if (CELL_Y.horizon == null) list.current.scrollToIndex({ index: idx, animated: true, viewOffset: bar.pad });
  }, [hs, idx, bar.pad]);
  // vecchi collegamenti alle uscite (+native-intent.tsx): /?hz=1 → la Home scorre fino ad All'orizzonte
  const { hz } = useLocalSearchParams<{ hz?: string }>();
  useEffect(() => {
    if (!hz) return;
    hzOpen();
    router.setParams({ hz: undefined } as any);
  }, [hz]);
  const renderItem = useCallback<ListRenderItem<Section>>(
    ({ item }) => {
      switch (item) {
        case "hero":
          return <HomeHero sp={sp} L={L} scrollY={scrollY} barPad={bar.pad} topInset={ins.top} />;
        case "collection":
          return <CollectionRow />;
        case "spoilers":
          return <SpoilerRow sp={sp} />;
        case "users":
          return <UserDecks cw={cw} />;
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
    [cw, sp, L, bar.pad, ins.top, preset]
  );
  // scorrimento: valore animato dal telefono per la parallasse (scrollY) e, in JavaScript, barra in alto, visibilità del
  // carosello e barra piena (solo quando si passa la soglia: nessun ridisegno a ogni fotogramma)
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: Platform.OS !== "web",
        listener: (e: any) => {
          const y = e.nativeEvent.contentOffset.y;
          SCROLL.y = y;
          SCROLL.bar(e);
          SCROLL.hero(y);
        },
      }),
    []
  );
  const SCROLL = SCROLL_REF.current;
  SCROLL.bar = bar.onScroll;
  SCROLL.hero = (y: number) => {
    // In evidenza fuori dallo schermo: il carosello si ferma
    heroScroll(y, L.height + (preset === "gallery" ? bar.pad : 0));
    const sd = y > L.height - 140;
    if (sd !== SCROLL.solid) {
      SCROLL.solid = sd;
      setSolid(sd);
    }
  };
  return (
    <Screen bs={bar} overlay solid={full} immersive bell>
      <Animated.FlatList<Section>
        ref={list as any}
        data={data}
        CellRendererComponent={Cell}
        onScrollToIndexFailed={(info) => {
          list.current && list.current.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
          setTimeout(() => list.current && idx >= 0 && CELL_Y.horizon == null && list.current.scrollToIndex({ index: idx, animated: true, viewOffset: bar.pad }), 250);
        }}
        extraData={extra}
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
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 0, paddingBottom: 28 }}
      />
    </Screen>
  );
}
