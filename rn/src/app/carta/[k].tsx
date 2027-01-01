// Scheda carta (proposta "C - Carosello" dell'app attuale): con il dito a destra/sinistra la carta precedente/successiva
// dell'elenco da cui è stata aperta; versioni come pulsanti; nome, codice e rarità; una riga di dati; tratti;
// digievoluzioni ed effetti con le icone; prezzi; pre errata. Testi delle carte in inglese, etichette in italiano.
import { ICO_SHARE } from "../../visual";
import { shareCard } from "../../share";
import { tx, lang } from "../../i18n";
import { ReactNode, createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Linking, PanResponder, PixelRatio, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { DISPLAY, Text } from "../../Text";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { FitText } from "../../fit";
import { Foil } from "../../foil";
import { CmMark, CtMark } from "../../shops";
import { Chevron } from "../../BottomBar";
import { favToast } from "../../toast";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { costRows } from "../../alyCost";
import { BYCODE, BYKEY, Card, PAIRS, RARITY, SETBY, verName, carVers, deckable, fullUrl, hasErrata, hostSet, isAce, maxCopies, onlyAly, preUrl, splitExtra, thumbUrl, cardSrc, useData } from "../../data";
import { NAVLIST, openCard } from "../../nav";
import { resumeNews } from "../../News";
import { bestVal, cmCovered, cmDate, cmOf, cmUrl, cmVal, ctCovered, ctDate, ctOf, ctUrl, ctVal, eur, eurN, eurT, usePrices } from "../../prices";
import { Chip, Rich, iconClass, kwJoin, kwNoRem } from "../../rich";
import { richLH, spaced } from "../../richLogic";
import { FavSheet } from "../../FavSheet";
import { Heart, ListsIcon, QtyControl } from "../../items";
import { favSet, isFav, owned, useStore } from "../../store";
import { deckById } from "../../decks";
import { DeckQty, Lock } from "../../DeckQty";
import { FS, R, useTheme } from "../../theme";
import { QASection } from "../../qa";

export default function Carta() {
  const { k, deck } = useLocalSearchParams<{ k: string; deck?: string }>();
  // la carta dell'elenco da cui si è aperta la scheda (le alternative presenti in due prodotti hanno la stessa chiave:
  // quella dell'elenco ha il prodotto giusto)
  // dv: carte aggiornate ad app aperta (NAVLIST e BYKEY puntano già a quelle nuove)
  const dv = useData();
  const c0 = useMemo(() => NAVLIST.find((x) => x.k === k) || BYKEY[k], [k, dv]);
  const { width } = useWindowDimensions();
  usePrices();
  // elenco per scorrere: quello da cui si è aperta la scheda (anche se si apre una sua versione)
  const list = useMemo(() => {
    if (!c0) return [];
    if (NAVLIST.indexOf(c0) >= 0) return NAVLIST;
    const vs = carVers(c0);
    return NAVLIST.some((x) => vs.indexOf(x) >= 0) ? NAVLIST : [c0];
  }, [c0]);
  // prima la carta esatta, poi una sua versione (un'alternative art non deve partire dalla posizione della Regular)
  const start = useMemo(() => {
    if (!c0) return 0;
    const i = list.indexOf(c0);
    if (i >= 0) return i;
    const vs = carVers(c0);
    return Math.max(0, list.findIndex((x) => vs.indexOf(x) >= 0));
  }, [list, c0]);
  const [cur, setCur] = useState(start);
  // versioni scelte con i pulsanti, una per carta (restano tornando su quella carta)
  const [vers, setVers] = useState<Record<number, Card>>({});
  // carte aggiornate ad app aperta: anche le versioni scelte passano a quelle nuove (stesso prodotto se c'è ancora)
  useEffect(() => {
    if (!dv) return;
    setVers((v) => {
      const o: Record<number, Card> = {};
      Object.keys(v).forEach((i) => {
        const c = v[+i];
        o[+i] = (BYCODE[c.code] || []).find((x) => x.k === c.k && (x.from || "") === (c.from || "")) || BYKEY[c.k] || c;
      });
      return o;
    });
  }, [dv]);
  const maxW = Math.min(width, 560);
  const cw = Math.min(310, maxW - 72);
  // distanza tra le carte della fila: le vicine spuntano ai lati senza coprire quella al centro.
  // Numero intero di pixel del telefono: Android arrotonda lo scatto ai pixel e con una distanza non intera, carta dopo carta,
  // la fila usciva dal centro (e i dettagli restavano sbiaditi)
  const dpr = PixelRatio.get();
  const S = Math.round((cw * 0.93 + 14) * dpr) / dpr;
  const scrollX = useRef(new Animated.Value(start * S)).current;
  const go = useRef<(i: number) => void>(() => {});
  // la fila si muove solo trascinando la carta al centro (vedi imgPan in CardPage): begin/move/end la spostano col dito
  const fanCtl = useRef<any>(null);
  // tornando su un'altra carta la pagina torna in cima (dove si vedono carta e nome)
  const sv = useRef<any>(null);
  useEffect(() => {
    sv.current && sv.current.scrollTo({ y: 0, animated: true });
  }, [cur]);
  const n = list.length;
  // dettagli (versioni, nome, effetti, prezzi) in dissolvenza: spariscono a metà strada e ricompaiono con la carta nuova
  const fade = useMemo(() => {
    const top = Math.max(1, S * (n - 1));
    const m = Animated.modulo(scrollX.interpolate({ inputRange: [0, top], outputRange: [0, top], extrapolate: "clamp" }), S);
    return {
      opacity: m.interpolate({ inputRange: [0, S * 0.32, S * 0.68, S], outputRange: [1, 0, 0, 1] }),
      transform: [{ translateY: m.interpolate({ inputRange: [0, S * 0.5, S], outputRange: [0, 12, 0] }) }],
    };
  }, [S, n]);
  if (!c0) return null;
  const at = (i: number) => vers[i] || (i === start ? c0 : list[i]);
  const c = at(cur);
  const strip = (
    <Fan
      list={list}
      start={start}
      cur={cur}
      at={at}
      sel={Object.keys(vers)
        .map((i) => i + ":" + vers[+i].k)
        .join(",")}
      width={maxW}
      cw={cw}
      S={S}
      x={scrollX}
      go={go}
      ctl={fanCtl}
      onIndex={setCur}
    />
  );
  // 13 dicembre 2026 (Fase 1.2): chiudendo si torna sempre alla pagina da cui si è aperta la scheda, qualunque versione
  // sia scelta (prima una versione di un altro prodotto apriva quel prodotto). Ritoccare la versione già attiva non cambia
  // niente (prima poteva passare alla stessa stampa elencata in un altro prodotto, con un altro titolo)
  return <CardPage c={c} setC={(a) => a.k !== c.k && setVers((v) => ({ ...v, [cur]: a }))} width={width} deck={deck} strip={strip} fade={fade} sv={sv} fan={fanCtl} />;
}

// Fila delle carte "a ventaglio": la carta al centro è dritta e grande, le vicine spuntano ai lati più piccole,
// inclinate e ruotate come carte tenute in mano. Trascinando, la vicina arriva al centro raddrizzandosi.
// Tutte le trasformazioni sono calcolate sul thread nativo dalla posizione di scorrimento (nessun lavoro in JS).
function Fan({ list, start, cur, at, sel, width, cw, S, x, go, ctl, onIndex }: { list: Card[]; start: number; cur: number; at: (i: number) => Card; sel: string; width: number; cw: number; S: number; x: Animated.Value; go: { current: (i: number) => void }; ctl: { current: any }; onIndex: (i: number) => void }) {
  const ref = useRef<any>(null);
  const last = useRef(start);
  const pad = Math.max(0, (width - S) / 2);
  go.current = (i: number) => ref.current && ref.current.scrollToOffset({ offset: i * S, animated: true });
  // trascinamento della carta al centro: la fila segue il dito e al rilascio va alla carta vicina (o torna)
  const base = useRef(0);
  ctl.current = {
    begin: () => void (base.current = last.current),
    move: (dx: number) => ref.current && ref.current.scrollToOffset({ offset: Math.max(0, Math.min((list.length - 1) * S, base.current * S - dx)), animated: false }),
    end: (dx: number, vx: number) => {
      let i = base.current;
      if (dx < -S * 0.25 || vx < -0.3) i++;
      else if (dx > S * 0.25 || vx > 0.3) i--;
      go.current(Math.max(0, Math.min(list.length - 1, i)));
    },
  };
  // se cambia la larghezza (pieghevoli, schermo diviso) la carta scelta torna al centro
  const firstS = useRef(S);
  useEffect(() => {
    if (firstS.current === S) return;
    firstS.current = S;
    ref.current && ref.current.scrollToOffset({ offset: last.current * S, animated: false });
  }, [S]);
  const press = useCallback((i: number) => i !== last.current && go.current(i), []);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
        useNativeDriver: true,
        listener: (e: any) => {
          const i = Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / S)));
          if (i !== last.current) {
            last.current = i;
            onIndex(i);
          }
        },
      }),
    [S, list]
  );
  // la fila non scorre da sola (scrollEnabled false): si passa a un'altra carta solo trascinando la carta al centro;
  // un tocco sulle vicine le porta comunque al centro (zone ai lati). collapsable={false}: su Android una vista senza
  // sfondo verrebbe tolta
  const side = Math.max(0, (width - cw) / 2);
  const block = { position: "absolute" as const };
  return (
    <CurCtx.Provider value={cur}>
    <View>
    <Animated.FlatList
      ref={ref}
      data={list}
      horizontal
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      snapToInterval={Platform.OS === "android" ? S + 0.5 / PixelRatio.get() : S}
      decelerationRate="fast"
      disableIntervalMomentum
      // la carta i è al centro quando lo scorrimento vale i × S (il margine iniziale centra la prima)
      getItemLayout={(_, i) => ({ length: S, offset: S * i, index: i })}
      initialScrollIndex={start}
      contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 18, paddingBottom: 26 }}
      style={{ flexGrow: 0 }}
      windowSize={5}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyExtractor={(c: Card) => c.k}
      extraData={sel}
      CellRendererComponent={FanCell}
      renderItem={({ index }: { item: Card; index: number }) => <FanCard c={at(index)} i={index} S={S} cw={cw} x={x} onPress={press} />}
    />
    <Pressable collapsable={false} onPress={() => cur > 0 && go.current(cur - 1)} accessible={false} style={[block, { left: 0, top: 0, bottom: 0, width: side }]} />
    <Pressable collapsable={false} onPress={() => cur < list.length - 1 && go.current(cur + 1)} accessible={false} style={[block, { right: 0, top: 0, bottom: 0, width: side }]} />
    </View>
    </CurCtx.Provider>
  );
}

// la carta al centro sta sopra le vicine (le vicine inclinate altrimenti la coprirebbero un poco)
const CurCtx = createContext(0);
function FanCell({ index, style, ...props }: any) {
  const cur = useContext(CurCtx);
  return <View style={[style, { zIndex: index === cur ? 3 : 1 }]} {...props} />;
}

const FanCard = memo(function FanCard({ c, i, S, cw, x, onPress }: { c: Card; i: number; S: number; cw: number; x: Animated.Value; onPress: (i: number) => void }) {
  const t = useTheme();
  // posizione della carta rispetto al centro: -1 = una a sinistra, 0 = al centro, +1 = una a destra
  // (calcolata una volta sola: ricrearla a ogni ridisegno faceva sfarfallare la carta per un fotogramma)
  const style = useMemo(() => {
  const r = [S * (i - 1), S * i, S * (i + 1)];
  const it = (o: (number | string)[]) => x.interpolate({ inputRange: r, outputRange: o as any, extrapolate: "clamp" });
  return {
    opacity: it([0.55, 1, 0.55]),
    transform: [
      { perspective: 900 },
      { translateX: it([-S * 0.06, 0, S * 0.06]) },
      { translateY: it([18, 0, 18]) },
      { rotateY: it(["-28deg", "0deg", "28deg"]) },
      { rotateZ: it(["7deg", "0deg", "-7deg"]) },
      { scale: it([0.86, 1, 0.86]) },
    ],
  };
  }, [x, S, i]);
  return (
    <View style={{ width: S, alignItems: "center" }}>
      <Animated.View style={style}>
        <Pressable onPress={() => onPress(i)} accessibilityLabel={c.name + " (" + c.code + ")"} style={{ width: cw, aspectRatio: 5 / 7, borderRadius: 12, overflow: "hidden", backgroundColor: t.surface2, boxShadow: t.dark ? "0 2px 6px rgba(0,0,0,.30), 0 10px 22px -6px rgba(0,0,0,.50)" : "0 1px 3px rgba(15,26,46,.10), 0 6px 16px -2px rgba(15,26,46,.16)" }}>
          <Image source={fullUrl(c)} placeholder={thumbUrl(c)} placeholderContentFit="contain" style={{ width: "100%", height: "100%" }} contentFit="contain" cachePolicy="disk" transition={150} recyclingKey={c.k} />
        </Pressable>
      </Animated.View>
    </View>
  );
});

// chiusura tirando giù l'immagine della carta: oltre il 30% dello schermo, oppure con un colpo deciso (veloce e lungo
// almeno CLOSE_MIN). Prima bastavano un quarto dello schermo o un colpo veloce di pochi pixel da qualsiasi punto
const CLOSE_AT = 0.3;
const CLOSE_V = 1.1;
const CLOSE_MIN = 80;

function CardPage({ c, setC, width, deck, strip, fade, sv, fan }: { c: Card; setC: (c: Card) => void; width: number; deck?: string; strip: ReactNode; fade: any; sv: { current: any }; fan: { current: any } }) {
  const t = useTheme();
  const { height: winH } = useWindowDimensions();
  // chiusura (X, tasto indietro, scheda tirata giù): sempre alla pagina di partenza, con posizione, filtri e ricerca come
  // erano (la scheda è aperta sopra di lei); senza pagina sotto (collegamento diretto) Ricerca carte. Aperta dal riepilogo
  // "Carte nuove", il riepilogo torna aperto
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (router.canGoBack()) router.back();
    else router.replace("/carte");
    resumeNews();
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useFocusEffect(
    useCallback(() => {
      closing.current = false;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        closeRef.current();
        return true;
      });
      return () => sub.remove();
    }, [])
  );
  // tirando giù la scheda (dall'intestazione, o da qualsiasi punto se è in cima) la scheda segue il dito e sotto si vede
  // la pagina da cui è stata aperta; rilasciando oltre 1/4 dello schermo o con un colpo veloce si chiude, altrimenti
  // torna su (come dragDown dell'app attuale)
  const dragY = useRef(new Animated.Value(0)).current;
  const hRef = useRef(winH);
  hRef.current = winH;
  // pagina che scorre: posizione letta dal thread nativo (per far seguire alla zona dell'immagine la carta) e in JS
  const scrollRef = useRef<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const yRef = useRef(0);
  sv.current = { scrollTo: (o: { y: number; animated?: boolean }) => scrollRef.current && scrollRef.current.scrollTo(o) };
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: (e: any) => void (yRef.current = e.nativeEvent.contentOffset.y) }), []);
  // Gesti sull'immagine della carta al centro (zona trasparente sopra di lei, fuori dalla pagina che scorre, così Android
  // non le ruba il dito): di lato = carta precedente/successiva seguendo il dito; giù con la pagina in cima = la scheda
  // scende col dito e si chiude solo con un movimento deciso (oltre CLOSE_AT dello schermo, o veloce e lungo almeno
  // CLOSE_MIN); su, o giù con la pagina già scorsa = la pagina scorre. Da tutto il resto della scheda tirare giù non fa
  // niente (scelta dell'utente: prima si chiudeva anche dall'intestazione e dal testo in cima, troppo facilmente)
  const gs = useRef({ mode: "", y0: 0 });
  const imgPan = useMemo(() => {
    const finish = (g: { dx: number; dy: number; vx: number; vy: number }) => {
      const st = gs.current;
      if (st.mode === "h") fan.current && fan.current.end(g.dx, g.vx);
      else if (st.mode === "v") {
        if (g.dy > hRef.current * CLOSE_AT || (g.vy > CLOSE_V && g.dy > CLOSE_MIN))
          Animated.timing(dragY, { toValue: hRef.current, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => closeRef.current());
        else Animated.spring(dragY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      } else if (st.mode === "s" && Math.abs(g.vy) > 0.3) scrollRef.current && scrollRef.current.scrollTo({ y: Math.max(0, st.y0 - g.dy - g.vy * 220), animated: true });
      st.mode = "";
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        gs.current = { mode: "", y0: yRef.current };
      },
      onPanResponderMove: (_, g) => {
        const st = gs.current;
        if (!st.mode) {
          if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) return;
          st.mode = Math.abs(g.dx) > Math.abs(g.dy) ? "h" : g.dy > 0 && st.y0 <= 2 ? "v" : "s";
          if (st.mode === "h") fan.current && fan.current.begin();
        }
        if (st.mode === "h") fan.current && fan.current.move(g.dx);
        else if (st.mode === "v") dragY.setValue(Math.max(0, g.dy));
        else scrollRef.current && scrollRef.current.scrollTo({ y: Math.max(0, st.y0 - g.dy), animated: false });
      },
      onPanResponderRelease: (_, g) => finish(g),
      onPanResponderTerminate: (_, g) => finish(g),
    });
  }, []);
  const moved = dragY;
  const [headB, setHeadB] = useState(64);
  const [footH, setFootH] = useState(0);
  // fila delle versioni: la versione scelta resta in vista (al centro, se la fila scorre)
  const vsv = useRef<any>(null);
  const vx = useRef<Record<string, { x: number; w: number }>>({});
  const vw = useRef(0);
  const centerVer = (animated: boolean) => {
    const b = vx.current[c.k];
    if (!b || !vw.current || !vsv.current) return;
    vsv.current.scrollTo({ x: Math.max(0, b.x - (vw.current - b.w) / 2), animated });
  };
  useEffect(() => {
    const id = setTimeout(() => centerVer(true), 60);
    return () => clearTimeout(id);
  }, [c.k]);
  const [cmOpen, setCmOpen] = useState(false);
  const [ctOpen, setCtOpen] = useState(false);
  const [favFor, setFavFor] = useState<Card | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const dk = deck ? deckById(deck) : null;
  useStore();
  const vers = carVers(c);
  const hs = SETBY[hostSet(c)];
  const num = parseInt(c.code.split("-")[1] || "", 10);
  const nOf = hs && hs.n && num && c.code.split("-")[0] === hs.code && num <= hs.n ? tx("Carta {0} di {1}", num, hs.n) : "";
  const ex = splitExtra(c, iconClass);
  const rr = (c.rar || "").trim();
  const maxW = Math.min(width, 560);

  // tratti scritti nelle regole ("also treated as having the [X] trait")
  const rForm: string[] = [],
    rAttr: string[] = [],
    rTrait: string[] = [];
  ex.rule.forEach((r) => {
    if (!/trait/i.test(r)) return;
    r = r.replace(/Name:[^\[]*\[[^\]]+\]/g, "");
    r.replace(/\[([^\]]+)\](\s+(Attribute|Form))?/g, (m, tt, x, kk) => {
      (kk === "Attribute" ? rAttr : kk === "Form" ? rForm : rTrait).push(tt);
      return m;
    });
  });
  const idGroups = [[c.form, ...rForm], [c.attr, ...rAttr], [...(c.sp || "").split("/"), ...rTrait]].map((g) => g.map((v) => (v || "").trim()).filter(Boolean)).filter((g) => g.length);

  const ace = ex.ace.map((l) => {
    const m = l.match(/Overflow\s*＜(-\d+)＞/);
    return m ? "⟦Overflow " + m[1] + "⟧ " + ((c.x && c.x.o) || "(As this card moves from the battle area or under a card to another area, lose " + m[1].slice(1) + " memory.)") : l;
  });
  const side = c.x && c.x.d;
  const fx: [string, string, any?][] = [
    [tx("Effetto"), c.eff],
    [tx("Effetto ereditato"), c.inh],
    [tx("Effetto di sicurezza"), c.sec],
    [tx("Effetto Option"), side ? side.l.join("\n") : "", side],
    [tx("Regole"), ex.rule.join("\n")],
    [tx("Regole Link"), ex.link.join("\n")],
    [tx("Regole Assembly"), ex.asm.join("\n")],
    [tx("Regole DigiXros"), ex.xros.join("\n")],
    [tx("Regole Ace Overflow"), ace.join("\n")],
    [tx("Altre regole"), ex.other.join("\n")],
  ];
  const evo = (c.evo || "")
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);

  const mx = deckable(c) ? maxCopies(c) : 4;
  const pairs = PAIRS[c.code];
  const cv = cmVal(c),
    tv = ctVal(c);
  const low = cv != null && tv != null && cv !== tv ? (cv < tv ? "cm" : "ct") : "";
  const cw = Math.min(310, maxW - 72);
  const insB = useSafeAreaInsets().bottom;
  const copies = vers.reduce((n, a) => n + owned(a), 0);

  return (
    <View style={{ flex: 1 }}>
    {/* sotto la scheda: fondo pieno che svanisce solo quando la scheda scende davvero (prima un velo leggero lasciava
        vedere la barra della pagina sotto, col logo, già a metà strada) */}
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, opacity: moved.interpolate({ inputRange: [0, winH * 0.4, winH], outputRange: [1, 0.85, 0], extrapolate: "clamp" }) }]} />
    <Animated.View style={{ flex: 1, transform: [{ translateY: moved }] }}>
    {/* fondo della scheda e, sopra, la sfumatura col colore della carta: parte dal bordo alto dello schermo (dietro barra
        di stato e intestazione) e scende fino sotto la carta; scorre via insieme alla pagina (28 novembre 2026, richiesta
        dell'utente: "il gradiente colorato fino a sopra") */}
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]} />
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: (headB + Math.round((cw * 7) / 5) + 70), transform: [{ translateY: Animated.multiply(scrollY, -1) }] }}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 100">
        <Defs>
          <LinearGradient id="ctint" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.cards[c.colors[0]] || t.line} stopOpacity={t.dark ? 0.4 : 0.26} />
            <Stop offset="0.45" stopColor={t.cards[c.colors[0]] || t.line} stopOpacity={t.dark ? 0.22 : 0.14} />
            <Stop offset="1" stopColor={t.cards[c.colors[0]] || t.line} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="10" height="100" fill="url(#ctint)" />
      </Svg>
    </Animated.View>
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["top"]}>
      {/* intestazione (.chead): chiusura, nome del prodotto con "Carta N di M", cuore e liste */}
      {/* titolo centrato rispetto allo schermo (Fase 1.2): occupa lo spazio fra due margini uguali, larghi quanto i pulsanti
          a destra, e non prende i tocchi; X, cuore e liste restano sopra e raggiungibili */}
      <View onLayout={(e) => setHeadB(Math.round(e.nativeEvent.layout.y + e.nativeEvent.layout.height))} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 14, paddingRight: 8, paddingTop: 10, paddingBottom: 10 }}>
        <View pointerEvents="none" style={{ position: "absolute", left: HEAD_SIDE, right: HEAD_SIDE, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          {/* nome intero su due righe se serve; con "Carta N di M" sotto, una riga sola con i puntini (niente testo
              rimpicciolito: su Android diventava illeggibile) */}
          <Text style={{ color: t.ink, fontWeight: "600", fontSize: 15.2, lineHeight: 18, textAlign: "center" }} numberOfLines={nOf ? 1 : 2}>
            {hs ? hs.name : ""}
          </Text>
          {nOf ? <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 15 }}>{nOf}</Text> : null}
        </View>
        <Pressable onPress={close} accessibilityLabel={tx("Chiudi")} style={headBtn(t)}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path d="M6 6l12 12M18 6L6 18" stroke={t.ink} strokeWidth={2} strokeLinecap="round" />
          </Svg>
        </Pressable>
        <Pressable onPress={() => shareCard(c)} accessibilityRole="button" accessibilityLabel={tx("Condividi")} style={[headBtn(t), { marginLeft: -2 }]}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path d={ICO_SHARE} stroke={t.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </Pressable>
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: "row", gap: 6 }}>
          <FavBig c={c} />
          <Pressable onPress={() => setFavFor(c)} accessibilityLabel={tx("Liste e avviso di prezzo")} style={headBtn(t)}>
            <ListsIcon color={t.ink} size={20} />
          </Pressable>
        </View>
      </View>
      {/* overScrollMode never: niente effetto elastico di Android in cima e in fondo (la scheda "rimbalzava", segnalato dall'utente) */}
      <Animated.ScrollView ref={scrollRef} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} overScrollMode="never" bounces={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 14 + footH, width: maxW, alignSelf: "center" }} nestedScrollEnabled>
        {/* fila delle carte a ventaglio (precedente e successiva ai lati) */}
        {strip}

        <Animated.View style={fade}>
        {/* versioni */}
        {vers.length > 1 && (
          <ScrollView ref={vsv} onLayout={(e) => ((vw.current = e.nativeEvent.layout.width), centerVer(false))} horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 2, gap: 8 }}>
            {vers.map((a) => {
              const on = a.k === c.k;
              const bv = bestVal(a);
              return (
                <Pressable key={a.k} onLayout={(e) => {
                  vx.current[a.k] = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width };
                  if (a.k === c.k) centerVer(false);
                }} onPress={() => setC(a)} accessibilityState={{ selected: on }} style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 52, paddingVertical: on ? 4 : 5, paddingLeft: on ? 4 : 5, paddingRight: on ? 11 : 12, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.line, backgroundColor: t.surface }}>
                  <Image source={cardSrc(a, 29)} placeholder={thumbUrl(a)} style={{ width: 29, height: 40, borderRadius: 4, backgroundColor: t.surface2 }} contentFit="contain" cachePolicy="disk" />
                  <View>
                    <VerName a={a} fs={14.1} style={{ color: t.ink, fontWeight: "700", fontSize: 14.1, lineHeight: 17 }} />
                    <Text style={{ color: t.ink2, fontSize: 12.2, lineHeight: 15 }}>{bv == null ? tx("N/D") : eurT(bv)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View style={{ paddingHorizontal: 14 }}>
          {/* nome, codice, rarità e versione */}
          <View style={{ alignItems: "center", marginBottom: 12 }}>
            {/* nome sempre intero (Fase 1.2): si rimpicciolisce un po' e poi va a capo, senza puntini, qualunque sia la scelta
                dei nomi nella griglia */}
            <FitText text={c.name} size={FS.page} minSize={18} lines={3} wrap display ace={isAce(c)} boxStyle={{ alignSelf: "stretch" }} style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", textAlign: "center" }} />
            <HeadLine c={c} rr={rr} tail={vers.length > 1 ? " · " + (copies === 1 ? tx("1 copia in tutto") : tx("{0} copie in tutto", copies)) : ""} />
          </View>

          {/* una riga di dati */}
          <View style={{ flexDirection: "row", marginBottom: 14 }}>
            {(
              [
                [tx("Tipo"), c.ct],
                [tx("Livello"), c.lv],
                [tx("Costo"), c.ct === "Digimon/Option" ? "" : c.play],
                ["DP", c.dp],
              ] as [string, string][]
            )
              .filter(([, v]) => v)
              .map(([l, v]) => (
                <DataCell key={l} label={l} value={v} />
              ))}
            {c.colors.length > 0 && (
              <View style={{ flex: 1, paddingVertical: 6, paddingHorizontal: 4, gap: 2, alignItems: "center" }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, minHeight: 26 }}>
                  {c.colors.map((x) => (
                    <View key={x} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.cards[x] }} />
                  ))}
                </View>
                <Text style={CDL(t)}>{c.colors.length === 1 ? c.colors[0] : tx("Colore")}</Text>
              </View>
            )}
          </View>

          {/* forma | attribute | trait come sulla carta stampata */}
          {idGroups.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 10, justifyContent: "center" }}>
              {/* come .tags.idrow del sito: ogni tag va a capo da solo, le barrette restano tra un gruppo e l'altro */}
              {idGroups.flatMap((g, gi) => [
                gi > 0 ? <View key={"s" + gi} style={{ width: 2, height: 18, borderRadius: 1, marginHorizontal: 2, backgroundColor: t.ink2, opacity: 0.55 }} /> : null,
                ...g.map((v) => (
                  <View key={gi + v} style={{ backgroundColor: t.surface2, borderRadius: 4.5, paddingHorizontal: 10, paddingVertical: 3 }}>
                    <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12.8, lineHeight: 17 }}>{v}</Text>
                  </View>
                )),
              ])}
            </View>
          )}

          {/* lista ban */}
          {deckable(c) && (mx < 2 || pairs) && (
            <View style={{ marginTop: -4, marginBottom: 12, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <View style={{ backgroundColor: mx === 0 ? "#c8102e" : mx === 1 ? "#d9661f" : "#8a4bd8", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, maxWidth: "100%" }}>
                <Text style={{ color: "#fff", fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.2, letterSpacing: 0.45, lineHeight: mx > 1 ? 18 : 15 }}>
                  {mx === 0 ? tx("Bandita") : mx === 1 ? tx("Limitata") : tx("Coppia vietata con ")}
                  {mx > 1 &&
                    pairs!.map((o, i) => (
                      <Text key={o}>
                        {i ? tx(" o ") : ""}
                        <Text onPress={() => BYCODE[o] && openCard(BYCODE[o][0])} suppressHighlighting style={{ textDecorationLine: "underline" }}>
                          {o + " " + (BYCODE[o] ? BYCODE[o][0].name : "")}
                        </Text>
                      </Text>
                    ))}
                </Text>
              </View>
            </View>
          )}

          {/* digievoluzioni */}
          {evo.length > 0 || ex.alt.length > 0 || ex.spec.length > 0 ? (
            <View style={{ gap: 16, marginBottom: 16 }}>
              {evo.length > 0 && <Evo key={c.k + "e1"} title={tx("Digievoluzione")} text={evo.join(" • ")} />}
              {ex.alt.length > 0 && <Evo key={c.k + "e2"} title={tx("Altra Digievoluzione")} text={ex.alt.join(" • ")} />}
              {ex.spec.length > 0 && <Evo key={c.k + "e3"} title={tx("Digievoluzione speciale")} text={ex.spec.join(" • ")} />}
            </View>
          ) : null}

          {/* effetti e regole */}
          {fx
            .filter(([, v]) => v)
            .map(([title, v, sd]) => (
              <Box key={c.k + "|" + title} title={title} text={kwJoin(kwNoRem(v))} side={sd} ldp={title === tx("Regole Link") ? ex.ldp : ""} />
            ))}

          {/* domande e risposte ufficiali di Bandai */}
          <QASection key={c.k + "qa"} code={c.code} H3={H3(t)} />

          {/* costo in Digimon Alysion, solo per la versione normale */}
          {!c.suf && costRows(c).length ? (
            <View style={{ marginBottom: 16 }}>
              <Text style={H3(t)}>Digimon Alysion</Text>
              <View style={{ flexDirection: "row", gap: 28 }}>
                {costRows(c).map(([l, v]) => (
                  <View key={l}>
                    <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.lg }}>{v}</Text>
                    <Text style={{ color: t.ink2, fontSize: FS.sm, marginTop: 2 }}>{l}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* prezzi affiancati: il valore apre il negozio, il resto apre/chiude i dettagli */}
          {(cmCovered(c) || ctCovered(c)) && (
            <View style={{ marginBottom: 16 }}>
              <Text style={H3(t)}>{tx("Prezzi")}</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {cmCovered(c) && <PriceBox shop="cm" name="Cardmarket" val={cv} tag={cmOf(c) && cmOf(c)![1] == null && cmOf(c)![0] != null ? "Trend" : tx("Minimo")} url={cmUrl(c)} low={low === "cm"} open={cmOpen} toggle={() => setCmOpen(!cmOpen)} />}
                {ctCovered(c) && <PriceBox shop="ct" name="CardTrader" val={tv} tag={tx("Minimo")} url={ctUrl(c)} low={low === "ct"} open={ctOpen} toggle={() => setCtOpen(!ctOpen)} />}
              </View>
              {cmOpen && cmCovered(c) && (
                <PriceDetails
                  shop="cm"
                  title="Cardmarket"
                  rows={cmOf(c) ? [["Trend", eur(cmOf(c)![0])], [tx("Media 1 g"), eur(cmOf(c)![2])], [tx("Media 7 g"), eur(cmOf(c)![3])], [tx("Media 30 g"), eur(cmOf(c)![4])]] : []}
                  note={cmOf(c) ? tx("Aggiornati al {0} · tutte le lingue e condizioni.", cmDate()) : tx("Prezzo non disponibile.")}
                />
              )}
              {ctOpen && ctCovered(c) && (
                <PriceDetails
                  shop="ct"
                  title="CardTrader"
                  rows={[[tx("Lingua"), tx("Inglese")], [tx("Condizione"), "Near Mint"]].concat(ctOf(c) && ctOf(c)![0] != null && ctOf(c)!.length > 3 ? [[tx("Venditore"), countryName(ctOf(c)![3])], ["CardTrader Zero", ctOf(c)![4] ? tx("Sì") : "No"]] : [])}
                  note={tx("{0}Aggiornati al {1}.", (ctVal(c) == null ? tx("Nessuna offerta in inglese, Near Mint.\n") : ""), ctDate())}
                />
              )}
            </View>
          )}

          {/* pre errata */}
          {hasErrata(c) && (
            <View style={{ marginBottom: 16 }}>
              <Text style={H3(t)}>Pre errata</Text>
              <Text style={{ color: t.ink2, fontSize: 13, marginBottom: 8 }}>{tx("Versione precedente all'errata.")}</Text>
              <Image source={preUrl(c)} style={{ width: "60%", aspectRatio: 0.716, borderRadius: 10 }} contentFit="contain" cachePolicy="disk" />
            </View>
          )}
        </View>
        </Animated.View>
      </Animated.ScrollView>
      {/* zona dei gesti sopra l'immagine della carta al centro: segue la carta quando la pagina scorre, tagliata sotto
          l'intestazione e sopra la barra in basso */}
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: headB, bottom: footH, overflow: "hidden" }}>
        <Animated.View {...imgPan.panHandlers} collapsable={false} style={{ position: "absolute", left: (width - cw) / 2, top: 18, width: cw, height: (cw * 7) / 5, transform: [{ translateY: Animated.multiply(scrollY, -1) }] }} />
      </View>
      {/* barra fissa in basso: copie nel mazzo (se aperta dall'editor) e copie possedute della versione aperta.
          Sta sopra l'elenco (che arriva fino in fondo), così tirando giù la scheda scende insieme al resto */}
      <View onLayout={(e) => setFootH(Math.round(e.nativeEvent.layout.height))} style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
      {dk && deckable(c) && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
          <View style={{ flex: 1, paddingLeft: 2 }}>
            <Text style={{ color: t.ink, fontWeight: "600", lineHeight: 19 }}>{tx("Copie nel mazzo")}</Text>
            <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 16 }} numberOfLines={1}>
              {dk.name}
            </Text>
          </View>
          <DeckQty key={c.k} d={dk} c={c} big />
        </View>
      )}
      {onlyAly(c) ? <View style={{ height: insB, backgroundColor: t.surface }} /> : <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingTop: dk ? 8 : 10, paddingBottom: 10 + insB, borderTopWidth: dk ? 0 : 1, borderColor: t.line, backgroundColor: t.surface }}>
        <View style={{ flex: 1, paddingLeft: 2 }}>
          <Text style={{ color: t.ink, fontWeight: "600", lineHeight: 19 }}>{tx("Copie possedute")}</Text>
          <VerName a={c} fs={12.8} style={{ color: t.ink2, fontSize: 12.8, lineHeight: 16 }} />
        </View>
        {dk && !unlocked ? (
          <Pressable onPress={() => setUnlocked(true)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: t.surface2 }} accessibilityLabel={tx("Sblocca la modifica della collezione")}>
            <Lock color={t.ink2} />
            <Text style={{ color: t.ink, fontWeight: "800" }}>{owned(c)}</Text>
          </Pressable>
        ) : (
          <QtyControl key={c.k} c={c} big />
        )}
      </View>}
      </View>
      <FavSheet c={favFor} onClose={() => setFavFor(null)} />
    </SafeAreaView>
    </Animated.View>
    </View>
  );
}

const RN: Record<string, 1> = {};
Object.values(RARITY).forEach((v) => (RN[v.toLowerCase()] = 1));
function verParts(c: Card) {
  if (!c.suf || !c.ver || c.ver === "Normal") return [];
  // dicitura rinominata a mano nella sezione Diciture: così com'è
  if (c.verU) return [c.ver];
  return c.ver.split(/\s*-\s*/).filter((vp) => !RN[vp.toLowerCase()] && !/^(promo|rare|alternative art)$/i.test(vp));
}
// riga sotto il nome: codice · rarità · parti della dicitura · copie. Le parti con "foil" hanno l'arcobaleno che scorre
// della vecchia app (Foil): la scritta animata non può stare dentro un testo, quindi in quel caso la riga è fatta di
// pezzi affiancati che vanno a capo da soli, centrati.
function HeadLine({ c, rr, tail }: { c: Card; rr: string; tail: string }) {
  const t = useTheme();
  const hs = { color: t.ink2, textAlign: "center" as const, fontSize: 14.4, lineHeight: 19 };
  const vps = verParts(c);
  const head = [c.code, rr ? " · " : "", markIcon(c, t), rr ? <Text key="rr" style={{ color: RARCOL[rr] || t.ink, fontWeight: "700" }}>{RARITY[rr] || rr}</Text> : null];
  if (!vps.some((vp) => /foil/i.test(vp)))
    return (
      <Text style={[hs, { marginTop: 4 }]}>
        {head}
        {vps.map((vp) => " · " + vp).join("")}
        {tail}
      </Text>
    );
  const segs: any[] = [];
  let cur: any[] = [...head];
  vps.forEach((vp, i) => {
    cur.push(" · ");
    if (/foil/i.test(vp)) {
      segs.push(<Text key={"t" + i} style={hs}>{cur}</Text>);
      segs.push(<Foil key={"f" + i} word={vp} style={{ fontSize: 14.4, lineHeight: 19 }} />);
      cur = [];
    } else cur.push(vp);
  });
  if (tail) cur.push(tail);
  if (cur.length) segs.push(<Text key="end" style={hs}>{cur}</Text>);
  return <View style={{ marginTop: 4, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center" }}>{segs}</View>;
}
// ★, ★★ (sfalsate) e SP come .st1/.st2/.spb del sito. em = grandezza di riferimento, sp = grandezza della SP in em.
// Dentro un testo un riquadro ignora i margini: lo spazio dopo lo mette chi lo usa.
function Mark({ mark, em, color, sp }: { mark: any; em: number; color: string; sp: number }) {
  const t = useTheme();
  if (mark === "SP") {
    const f = sp * em;
    return (
      <View style={{ transform: [{ translateY: -0.12 * f }], borderRadius: 0.28 * f, backgroundColor: t.ink2, paddingHorizontal: 0.24 * f, paddingTop: 0.16 * f, paddingBottom: 0.1 * f }}>
        <Text style={{ color: t.dark ? "#0b1120" : "#ffffff", fontWeight: "700", fontSize: f, lineHeight: f }}>SP</Text>
      </View>
    );
  }
  if (mark === 2) {
    const f = 0.74 * em;
    return (
      <View style={{ flexDirection: "row", alignItems: "center", height: em, transform: [{ translateY: 0.2 * em }] }}>
        <Text style={{ color, fontWeight: "700", fontSize: f, lineHeight: f * 1.1, transform: [{ translateY: -0.32 * f }] }}>★</Text>
        <Text style={{ color, fontWeight: "700", fontSize: f, lineHeight: f * 1.1, marginLeft: -0.05 * f, transform: [{ translateY: 0.28 * f }] }}>★</Text>
      </View>
    );
  }
  return <Text style={{ color, fontWeight: "700", fontSize: 0.8 * em }}>★</Text>;
}
function markIcon(c: Card, t: any) {
  if (!c.suf || !c.mark) return null;
  return (
    <>
      <Mark mark={c.mark} em={14.4} sp={0.6} color={RARCOL[(c.rar || "").trim()] || t.ink} />
      {" "}
    </>
  );
}
// nome della versione con ★/★★/SP disegnate come nel sito (rarLabel: 1,15 em)
function VerName({ a, fs, style }: { a: Card; fs: number; style: any }) {
  const n = verName(a);
  const m = a.suf && a.mark ? n.match(/^(.*) (★★|★|SP)$/) : null;
  if (!m) return <Text style={style}>{n}</Text>;
  return (
    <Text style={style}>
      {m[1] + " "}
      <Mark mark={m[2] === "★★" ? 2 : m[2] === "★" ? 1 : "SP"} em={fs * 1.15} sp={0.62} color={(style && style.color) || "#fff"} />
    </Text>
  );
}
// nazioni dei venditori CardTrader (il motore JavaScript di Android non ha i nomi delle nazioni: si usa questa tabella)
const NAZ: Record<string, string> = {
  IT: tx("Italia"), DE: tx("Germania"), FR: tx("Francia"), ES: tx("Spagna"), NL: tx("Paesi Bassi"), BE: tx("Belgio"), AT: "Austria", PT: tx("Portogallo"), GB: tx("Regno Unito"), UK: tx("Regno Unito"), IE: tx("Irlanda"),
  US: tx("Stati Uniti"), CA: "Canada", JP: tx("Giappone"), PL: tx("Polonia"), CH: tx("Svizzera"), LU: tx("Lussemburgo"), DK: tx("Danimarca"), SE: tx("Svezia"), FI: tx("Finlandia"), NO: tx("Norvegia"),
  CZ: tx("Repubblica Ceca"), SK: tx("Slovacchia"), SI: "Slovenia", HR: tx("Croazia"), HU: tx("Ungheria"), RO: "Romania", BG: "Bulgaria", GR: tx("Grecia"), CY: tx("Cipro"), MT: "Malta",
  EE: "Estonia", LV: tx("Lettonia"), LT: tx("Lituania"), SG: "Singapore", HK: "Hong Kong", KR: tx("Corea del Sud"), TW: "Taiwan", CN: tx("Cina"), AU: "Australia", NZ: tx("Nuova Zelanda"),
  MX: tx("Messico"), BR: tx("Brasile"), SM: "San Marino", MC: "Monaco", LI: "Liechtenstein", IS: tx("Islanda"), TH: tx("Thailandia"), MY: tx("Malesia"), PH: tx("Filippine"), ID: "Indonesia",
};
let REGN: any = null;
try {
  REGN = new (Intl as any).DisplayNames([lang()], { type: "region" });
} catch (e) {
  REGN = null;
}
function countryName(cc?: string) {
  if (!cc) return "—";
  try {
    const u = cc.toUpperCase();
    return NAZ[u] || (REGN ? REGN.of(u) : u);
  } catch (e) {
    return cc;
  }
}

const RARCOL: Record<string, string> = { C: "#9aa4b6", U: "#3fbf75", R: "#4c8dff", SR: "#b06bff", SEC: "#f2b230", UR: "#ff5470", P: "#2fc6c0" };
// spazio lasciato ai lati del titolo dell'intestazione: margine sinistro 14 + due pulsanti da 44 (chiusura e condivisione) + 6 fra loro
const HEAD_SIDE = 14 + 44 * 2 + 6;
const headBtn = (t: any) => ({ width: 44, height: 44, borderRadius: R.btn, borderWidth: 1, borderColor: "transparent", alignItems: "center" as const, justifyContent: "center" as const });
// titoletto delle sezioni (.fx h3)
const H3 = (t: any) => ({ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600" as const, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" as const, marginBottom: 6 });
// etichetta della riga di dati (.cdc > span)
const CDL = (t: any) => ({ color: t.ink2, fontSize: FS.xs, lineHeight: 14 });

// cuore nel riquadro (.favb.big): arancione con lo sfondo tenue se preferita
function FavBig({ c }: { c: Card }) {
  const t = useTheme();
  useStore();
  const on = isFav(c);
  return (
    <Pressable
      onPress={() => {
        favSet(c, !on);
        favToast(c, !on);
      }}
      accessibilityLabel={on ? tx("Togli dalle preferite") : tx("Aggiungi alle preferite")}
      accessibilityState={{ selected: on }}
      style={[headBtn(t), on ? { borderColor: t.accent, backgroundColor: t.accentSoft } : null]}
    >
      <Heart on={on} size={20} color={on ? t.accent : t.ink} />
    </Pressable>
  );
}

function DataCell({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: label === tx("Tipo") && value.length > 8 ? 2 : 1, minWidth: 0, paddingVertical: 6, paddingHorizontal: 4, gap: 2, alignItems: "center" }}>
      <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: label === tx("Tipo") ? FS.lg : FS.xl, lineHeight: 26 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      <Text style={CDL(t)}>{label}</Text>
    </View>
  );
}

// digievoluzione (.stat.wide.evo): etichetta e righe con le icone. 13 dicembre 2026 (Fase 1.2): anche "Altra
// Digievoluzione" va a capo con le condizioni lunghe, alla grandezza normale (prima si rimpiccioliva fino a 8)
function Evo({ title, text }: { title: string; text: string }) {
  const t = useTheme();
  return (
    <View>
      <Text style={H3(t)}>{title}</Text>
      <Rich text={text} style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "600", fontSize: 15 }} />
    </View>
  );
}

function Box({ title, text, side, ldp }: { title: string; text: string; side?: any; ldp?: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={H3(t)}>{title}</Text>
      <View>
      {side && (side.c || side.col) ? (
        <Text style={{ color: t.ink, fontSize: 15, lineHeight: richLH(15) }}>
          {spaced(
            [side.c ? <Chip key="use" text={"Use " + side.c} cls="tim" fs={15} /> : null]
              .concat(
                (side.col || "")
                  .split("/")
                  .filter(Boolean)
                  .map((x: string) => <Chip key={x} text={x} cls="col" fs={15} bg={t.cards[x]} ink={x === "White" ? "#111" : "#fff"} />)
              )
              .filter(Boolean)
              .map((node) => ({ chip: true, node }))
          )}
        </Text>
      ) : null}
      <Rich text={text} style={{ color: t.ink, fontSize: 15 }} />
      {!!ldp && (
        <View style={{ flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 8, marginTop: 4, paddingVertical: 3, paddingLeft: 4, paddingRight: 10, borderRadius: 8, backgroundColor: t.surface2 }}>
          <View style={{ borderRadius: 6, overflow: "hidden", paddingHorizontal: 11.5 * 0.55, paddingVertical: 11.5 * 0.15 }}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="ldpg" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset={0} stopColor="#14ad96" />
                  <Stop offset={1} stopColor="#0a7a6a" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#ldpg)" />
            </Svg>
            </View>
            <Text style={{ color: "#fff", fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.5, letterSpacing: 0.7, lineHeight: 15 }}>LINK DP</Text>
          </View>
          <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16 }}>{ldp}</Text>
        </View>
      )}
      </View>
    </View>
  );
}

function PriceBox({ shop, name, val, tag, url, low, open, toggle }: { shop: "cm" | "ct"; name: string; val: number | null; tag: string; url: string | null; low: boolean; open: boolean; toggle: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={toggle} accessibilityState={{ expanded: open }} accessibilityLabel={tx("Dettagli prezzo {0}", name)} style={{ flex: 1, minWidth: 0, gap: 2, backgroundColor: t.surface, borderColor: open ? t.ink2 : t.line, borderWidth: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {shop === "cm" ? <CmMark size={18} /> : <CtMark size={18} />}
        <Text style={{ color: t.ink2, fontSize: 13.6, fontWeight: "600", flexShrink: 1 }} numberOfLines={1}>
          {name}
        </Text>
        <View style={{ marginLeft: "auto" }}>
          <Chevron color={t.ink2} up={open} size={16} />
        </View>
      </View>
      <Text onPress={url && val != null ? () => Linking.openURL(url) : undefined} style={{ color: val == null ? t.ink2 : t.ink, fontFamily: DISPLAY, fontWeight: val == null ? "500" : "700", fontSize: 21.6, lineHeight: 27, fontVariant: ["tabular-nums"] }}>
        {val == null ? tx("N/D") : eurN(val) + " €"}
      </Text>
      <Text style={{ color: t.ink2, fontSize: 11.8, lineHeight: 15 }}>
        {val == null ? tx("Non disponibile") : tag}
        {low ? (
          <Text style={{ color: t.ok, fontWeight: "600" }}>
            {" · "}{tx("più basso")}</Text>
        ) : null}
      </Text>
    </Pressable>
  );
}

function PriceDetails({ shop, title, rows, note }: { shop: "cm" | "ct"; title: string; rows: string[][]; note: string }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 8, backgroundColor: t.surface, borderColor: t.line, borderWidth: 1, borderRadius: 14, paddingTop: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingBottom: 8 }}>
        {shop === "cm" ? <CmMark size={18} /> : <CtMark size={18} />}
        <Text style={{ color: t.ink, fontWeight: "600", fontSize: 14.1 }}>{title}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 12 }}>
        {rows.map(([a, b]) => (
          <View key={a} style={{ width: "48.5%", flexGrow: 1, flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: t.surface2 }}>
            <Text style={{ color: t.ink2, fontSize: 12.5 }}>{a}</Text>
            <Text style={{ color: t.ink, fontWeight: "600", fontSize: 12.5, flexShrink: 1 }} numberOfLines={1}>
              {b}
            </Text>
          </View>
        ))}
      </View>
      {note.split("\n").map((n, i) => (
        <Text key={i} style={{ color: t.ink2, fontSize: 11.5, lineHeight: 16, paddingHorizontal: 12, paddingTop: i ? 0 : 6, paddingBottom: 10 }}>
          {n}
        </Text>
      ))}
    </View>
  );
}
