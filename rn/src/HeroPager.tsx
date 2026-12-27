// Carosello principale della Home (Fase 1.1 del redesign immersivo, 13 dicembre 2026, brief dell'utente).
// - 7 s di permanenza per scheda e circa 600 ms di passaggio; dall'ultima alla prima va avanti di una scheda (copia
//   della prima in fondo alla fila), senza riavvolgere le altre.
// - Fila e avanzamento degli indicatori sono animazioni del telefono (useNativeDriver): nessun aggiornamento dello stato
//   React a ogni fotogramma. Lo stato cambia solo quando cambia la scheda.
// - Al tocco si ferma, segue il dito e poi riparte da capo sulla scheda dove ci si è fermati.
// - Si ferma con la Home nascosta (altra scheda, pagina sopra), l'app in sottofondo o lo schermo bloccato, il
//   carosello fuori vista e con "Riduci movimento" (allora niente giro automatico, indicatore pieno).
// - Immagini: si caricano la scheda in vista e le due vicine; le altre solo quando ci si avvicina.
import { tx } from "./i18n";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, PanResponder, Platform, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { HERO_DWELL, HERO_SETTLE, HERO_TRANSITION, canAuto, nearSlides, remaining, rubber, segState, segments, settleTarget, wrap } from "./heroPagerLogic";

const NATIVE = Platform.OS !== "web";
const EASE = Easing.bezier(0.4, 0, 0.2, 1);

export type HeroPagerApi = { index: number; progress: Animated.Value; running: boolean; reduce: boolean; x: Animated.Value };

export function useReduceMotion() {
  const [reduce, set] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && set(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", set);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

// n schede larghe slideW, distanza tra l'inizio di una e della successiva pageW; lead = margine a sinistra della prima.
// visible/ready: carosello in vista e intro finita (dalla Home). overlay: indicatori e altro sopra le schede.
export function HeroPager({
  n,
  slideW,
  pageW,
  height,
  lead = 0,
  visible,
  ready,
  renderSlide,
  overlay,
  below,
  onIndex,
  onPress,
  label,
}: {
  n: number;
  slideW: number;
  pageW: number;
  height: number;
  lead?: number;
  visible: boolean;
  ready: boolean;
  // i = scheda vera, k = posizione nella fila (la copia della prima ha k = n): serve alla parallasse
  renderSlide: (i: number, load: boolean, x: Animated.Value, k: number) => ReactNode;
  overlay?: (api: HeroPagerApi) => ReactNode;
  below?: (api: HeroPagerApi) => ReactNode;
  onIndex?: (i: number) => void;
  onPress?: (i: number) => void;
  label?: (i: number) => string;
}) {
  const reduce = useReduceMotion();
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<number[]>(() => nearSlides([], 0, n));
  const [focused, setFocused] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [touching, setTouching] = useState(false);
  const x = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  // curX / anim / run: posizione e animazioni seguite anche in JavaScript (calcolate dal tempo trascorso): con la nuova
  // architettura la lettura del valore dal telefono (stopAnimation con callback) può non tornare mai, e il dito restava a metà
  const st = useRef({ idx: 0, target: 0, p: 0, moving: false, curX: 0, anim: null as null | { from: number; to: number; t0: number; d: number }, runAt: 0, runFrom: 0, startX: 0, from: 0, n, pageW, auto: false, reduce: false });
  st.current.n = n;
  st.current.pageW = pageW;
  st.current.reduce = reduce;
  const auto = canAuto({ n, reduce, focused, foreground, visible, touching, ready });
  st.current.auto = auto;
  // funzioni dell'ultimo disegno, per il gesto (creato una volta sola) e per le animazioni già partite
  const fn = useRef<{ end: (vx: number) => void; pause: () => void; onIndex?: (i: number) => void }>({ end: () => {}, pause: () => {} });

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (v) => setForeground(v === "active"));
    return () => sub.remove();
  }, []);

  const show = (k: number) => {
    const i = wrap(k, st.current.n);
    if (i === st.current.idx) return;
    st.current.idx = i;
    setIndex(i);
    setLoaded((l) => nearSlides(l, i, st.current.n));
    fn.current.onIndex && fn.current.onIndex(i);
  };

  // ---- avanzamento della scheda in vista (animazione del telefono, da dove era arrivato)
  // punto raggiunto dall'avanzamento, dal tempo trascorso (animazione lineare)
  const pNow = () => {
    const s = st.current;
    return s.runAt ? Math.min(1, s.runFrom + (Date.now() - s.runAt) / HERO_DWELL) : s.p;
  };
  const pause = () => {
    const s = st.current;
    if (!s.runAt) return;
    s.p = pNow();
    s.runAt = 0;
    progress.stopAnimation();
    progress.setValue(s.p);
  };
  const run = () => {
    const s = st.current;
    if (!s.auto || s.moving || s.runAt) return;
    s.runAt = Date.now();
    s.runFrom = s.p;
    Animated.timing(progress, { toValue: 1, duration: remaining(s.p), easing: Easing.linear, useNativeDriver: NATIVE, isInteraction: false }).start(({ finished }) => {
      if (!finished) return;
      s.runAt = 0;
      s.p = 1;
      go(s.idx + 1, HERO_TRANSITION);
    });
  };
  const restart = () => {
    progress.stopAnimation();
    st.current.runAt = 0;
    st.current.p = 0;
    progress.setValue(0);
    run();
  };

  // ---- passaggio a una scheda (k fra 0 e n; n = copia della prima)
  const go = (k: number, duration: number) => {
    const s = st.current;
    pause();
    // la scheda nuova parte con l'indicatore vuoto (prima restava pieno per tutto il passaggio e poi si svuotava)
    progress.stopAnimation();
    s.runAt = 0;
    s.p = 0;
    progress.setValue(0);
    s.moving = true;
    s.target = k;
    show(k);
    const d = s.reduce ? 0 : duration;
    s.anim = { from: s.curX, to: -k * s.pageW, t0: Date.now(), d };
    Animated.timing(x, { toValue: -k * s.pageW, duration: d, easing: EASE, useNativeDriver: NATIVE, isInteraction: false }).start(({ finished }) => {
      // interrotto dal dito: ci pensa il gesto
      if (!finished) return;
      s.anim = null;
      s.curX = -k * s.pageW;
      // arrivati sulla copia della prima: si torna all'inizio della fila (stessa immagine, nessun salto visibile)
      if (k >= s.n) {
        x.setValue(0);
        s.curX = 0;
      }
      s.moving = false;
      restart();
    });
  };

  // in vista, Home in primo piano, app attiva…: parte o riprende da dove era; altrimenti si ferma lì
  useEffect(() => {
    if (auto) run();
    else pause();
  }, [auto]);
  // larghezza cambiata (rotazione, finestra) o schede cambiate: fila riallineata sulla scheda in vista
  useEffect(() => {
    if (st.current.idx >= n) {
      st.current.idx = 0;
      setIndex(0);
    }
    x.stopAnimation();
    x.setValue(-st.current.idx * pageW);
    st.current.curX = -st.current.idx * pageW;
    st.current.anim = null;
    st.current.moving = false;
    setLoaded((l) => nearSlides(l.filter((k) => k < n), st.current.idx, n));
  }, [pageW, n]);
  useEffect(() => () => (x.stopAnimation(), progress.stopAnimation()), []);

  // ---- dito: il carosello prende il gesto solo se è più orizzontale che verticale (il resto è della pagina)
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) => st.current.n > 1 && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (_e, g) => {
          const s = st.current;
          setTouching(true);
          fn.current.pause();
          // posizione attuale: a riposo è nota; durante un passaggio si calcola dal tempo trascorso
          let cur = s.curX;
          if (s.moving && s.anim) {
            const a = s.anim;
            const f = a.d > 0 ? Math.min(1, (Date.now() - a.t0) / a.d) : 1;
            cur = a.from + (a.to - a.from) * EASE(f);
          }
          x.stopAnimation();
          s.anim = null;
          // dalla prima scheda verso destra si parte dalla copia in fondo (stessa immagine): compare l'ultima
          if (Math.abs(cur) < 1 && g.dx > 0) cur = -s.n * s.pageW;
          x.setValue(cur);
          s.curX = cur;
          s.startX = cur;
          s.from = Math.max(0, Math.min(s.n, Math.round(-cur / s.pageW)));
          s.moving = true;
        },
        onPanResponderMove: (_e, g) => {
          const s = st.current;
          s.curX = rubber(s.startX + g.dx, -s.n * s.pageW, 0);
          x.setValue(s.curX);
        },
        onPanResponderRelease: (_e, g) => fn.current.end(g.vx),
        onPanResponderTerminate: (_e, g) => fn.current.end(g.vx),
      }),
    []
  );
  const end = (vx: number) => {
    const s = st.current;
    const k = settleTarget(-s.curX / s.pageW, vx, s.n, s.from);
    setTouching(false);
    // la permanenza riparte da capo sulla scheda dove ci si è fermati
    s.p = 0;
    s.runAt = 0;
    progress.setValue(0);
    s.moving = false;
    go(k, HERO_SETTLE);
  };

  fn.current = { end, pause, onIndex };

  const slides = n > 1 ? n + 1 : n;
  const api: HeroPagerApi = { index, progress, running: auto || (n > 1 && !reduce && touching), reduce, x };
  return (
    <View>
    <View
      style={{ height, overflow: "hidden" }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label ? label(index) : undefined}
      accessibilityValue={{ text: tx("Scheda {0} di {1}", (index + 1), n) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "activate" }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "increment") go(st.current.idx + 1, HERO_SETTLE);
        else if (e.nativeEvent.actionName === "decrement") {
          if (st.current.idx === 0 && !st.current.moving) {
            x.setValue(-n * pageW);
            st.current.curX = -n * pageW;
          }
          go(st.current.idx === 0 ? n - 1 : st.current.idx - 1, HERO_SETTLE);
        } else if (e.nativeEvent.actionName === "activate") onPress && onPress(st.current.idx);
      }}
      {...pan.panHandlers}
    >
      <Animated.View style={{ flexDirection: "row", height, paddingLeft: lead, transform: [{ translateX: x }] }}>
        {Array.from({ length: slides }, (_, k) => {
          const i = wrap(k, n);
          return (
            <View key={k} style={{ width: slideW, height, marginRight: pageW - slideW }}>
              {renderSlide(i, loaded.includes(i), x, k)}
            </View>
          );
        })}
      </Animated.View>
      {overlay ? overlay(api) : null}
    </View>
    {below ? below(api) : null}
    </View>
  );
}

// indicatori segmentati: segmenti delle schede già viste pieni, quello in vista che si riempie (animazione del telefono,
// striscia che entra da sinistra dentro il segmento: niente bordi deformati), i successivi vuoti
export function Segments({ n, index, progress, running, width, color, track, height = 3, gap = 6 }: { n: number; index: number; progress: Animated.Value; running: boolean; width: number; color: string; track: string; height?: number; gap?: number }) {
  const w = segments(width, n, gap);
  const fillX = useMemo(() => progress.interpolate({ inputRange: [0, 1], outputRange: [-w, 0], extrapolate: "clamp" }), [progress, w]);
  if (n < 2 || !w) return null;
  return (
    <View style={{ width, flexDirection: "row", gap }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {Array.from({ length: n }, (_, k) => {
        const s = segState(k, index);
        return (
          <View key={k} style={{ width: w, height, borderRadius: height / 2, overflow: "hidden", backgroundColor: track }}>
            {s === "full" || (s === "run" && !running) ? (
              <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: w, backgroundColor: color }} />
            ) : s === "run" ? (
              <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: w, backgroundColor: color, transform: [{ translateX: fillX }] }} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
