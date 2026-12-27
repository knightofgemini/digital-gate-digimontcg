// Nomi nella griglia a due colonne (Ricerca, Collezione, Preferite, Wishlist, prodotto e ricerca nel mazzo).
// La scelta (Compatta / Estesa / Essenziale) si fa in Impostazioni > Personalizzazione > Nomi delle carte (Fase 1.2).
import { tx } from "./i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Platform, Pressable, View, useWindowDimensions, type ScrollViewProps } from "react-native";
import { useFocusEffect } from "expo-router";
import { Text } from "./Text";
import { FitText, nameParts } from "./fit";
import { FS, R, useTheme } from "./theme";
import { type NameMode, createNameMotion, nameCycle, shownNameMode } from "./gridNameLogic";
import { setNameMode, useNameMode } from "./gridNamePref";

const WEB = Platform.OS === "web";
const visibility = { itemVisiblePercentThreshold: 40 };
type Motion = ReturnType<typeof createNameMotion>;
export type GridNames = { mode: NameMode; motion: Motion };

function useReducedMotion(enabled: boolean) {
  // Prima della risposta del sistema restiamo fermi.
  const [reduce, set] = useState(true);
  const [reader, setReader] = useState(!WEB);
  useEffect(() => {
    if (!enabled) return;
    let pending = true;
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => {
      pending = false;
      set(v);
    });
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (pending) set(v); }).catch(() => {});
    // Sul web l'implementazione di isScreenReaderEnabled restituisce sempre true.
    // Il nome completo è esposto in tutte le modalità, anche sul web.
    let reading = !WEB;
    const sr = WEB ? null : AccessibilityInfo.addEventListener("screenReaderChanged", (v) => {
      reading = false;
      setReader(v);
    });
    if (!WEB) AccessibilityInfo.isScreenReaderEnabled().then((v) => { if (reading) setReader(v); }).catch(() => {});
    return () => {
      pending = reading = false;
      sub?.remove();
      sr?.remove();
    };
  }, [enabled]);
  return reduce || reader;
}

export function useGridNames(grid: boolean, onScroll: NonNullable<ScrollViewProps["onScroll"]>) {
  const pref = useNameMode();
  const { fontScale } = useWindowDimensions();
  const reduce = useReducedMotion(grid && pref === "compact");
  const mode = shownNameMode(pref, reduce, fontScale);
  const [motion] = useState(createNameMotion);
  const names = useMemo(() => ({ mode, motion }), [mode, motion]);
  const enabled = grid && mode === "compact";
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    motion.foreground(AppState.currentState === "active");
    motion.focus(true);
    const sub = AppState.addEventListener("change", (v) => motion.foreground(v === "active"));
    return () => {
      sub.remove();
      clearTimeout(idle.current);
      motion.focus(false);
      motion.scrolling(false);
    };
  }, [motion, enabled]));

  const events = useMemo(() => {
    const start = () => {
      clearTimeout(idle.current);
      motion.scrolling(true);
    };
    const stop = () => {
      clearTimeout(idle.current);
      motion.scrolling(false);
    };
    return {
      viewabilityConfig: visibility,
      onViewableItemsChanged: motion.onViewableItemsChanged,
      onScrollBeginDrag: enabled ? start : undefined,
      onScrollEndDrag: enabled ? stop : undefined,
      onMomentumScrollBegin: enabled ? start : undefined,
      onMomentumScrollEnd: enabled ? stop : undefined,
      // Sul web rotella e trackpad non inviano sempre gli eventi del trascinamento.
      onScroll: WEB && enabled ? (e: Parameters<typeof onScroll>[0]) => {
        onScroll(e);
        start();
        idle.current = setTimeout(stop, 140);
      } : onScroll,
    };
  }, [enabled, motion, onScroll]);
  return { names, events };
}

type NameProps = { id: string; text: string; ace: boolean; width: number };
const style = { fontWeight: "600" as const, fontSize: FS.md, lineHeight: Math.round(FS.md * 1.25) };

export function GridName({ names, ...p }: NameProps & { names?: GridNames }) {
  const t = useTheme();
  if (!names || names.mode === "extended")
    return <FitText text={p.text} size={FS.md} style={{ color: t.ink, fontWeight: "600" }} ace={p.ace} wrap />;
  if (names.mode === "ellipsis")
    return <Text numberOfLines={1} ellipsizeMode="tail" accessibilityLabel={p.text + (p.ace ? " ACE" : "")} style={[style, { color: t.ink }]}>{nameParts(p.text, FS.md, p.ace)}</Text>;
  return <MovingName key={p.id + "/" + p.text + "/" + p.ace} {...p} motion={names.motion} />;
}

function MovingName({ motion, id, text, ace, width }: NameProps & { motion: Motion }) {
  const t = useTheme();
  const [measured, setMeasured] = useState(0);
  const [clock] = useState(() => new Animated.Value(0));
  const run = useMemo(() => {
    const c = nameCycle(measured, width);
    if (!c) return null;
    const { distance: d, start, end, fade, duration } = c;
    const x = clock.interpolate({ inputRange: [0, start, end, fade + 180, fade + 220, duration], outputRange: [0, 0, -d, -d, 0, 0] });
    const opacity = clock.interpolate({ inputRange: [0, fade, fade + 180, fade + 220, duration], outputRange: [1, 1, 0, 0, 1] });
    const edge = Math.min(d, 10);
    const left = x.interpolate({ inputRange: [-edge, 0], outputRange: [1, 0], extrapolate: "clamp" });
    const right = x.interpolate({ inputRange: [-d, -d + edge], outputRange: [0, 1], extrapolate: "clamp" });
    return { duration, x, opacity, left, right };
  }, [clock, measured, width]);

  useEffect(() => {
    if (!run) return;
    const loop = Animated.loop(Animated.timing(clock, {
      toValue: run.duration, duration: run.duration, easing: Easing.linear, useNativeDriver: !WEB, isInteraction: false,
    }));
    return motion.watch(id, (active) => {
      if (active) {
        loop.reset();
        loop.start();
      } else {
        loop.stop();
        clock.setValue(0);
      }
    });
  }, [id, motion, clock, run]);

  const edge = { position: "absolute" as const, width: 10, top: 0, bottom: 0 };
  return (
    <View pointerEvents="none" style={{ overflow: "hidden" }}>
      {/* Spazio di misura senza vincoli di colonna. Solo il testo, largo quanto i glifi reali, si muove. */}
      <View style={{ width: (text.length + 6) * FS.md * 2, alignItems: "flex-start" }}>
        <Animated.View onLayout={(e) => setMeasured(e.nativeEvent.layout.width)} style={run && { transform: [{ translateX: run.x }], opacity: run.opacity }}>
          <Text accessibilityLabel={text + (ace ? " ACE" : "")} style={[style, { color: t.ink }]} numberOfLines={1}>{nameParts(text, FS.md, ace)}</Text>
        </Animated.View>
      </View>
      {run && <>
        <Animated.View style={[edge, { left: 0, opacity: run.left, backgroundImage: "linear-gradient(to right, " + t.bg + ", " + t.bg + "00)" }]} />
        <Animated.View style={[edge, { right: 0, opacity: run.right, backgroundImage: "linear-gradient(to left, " + t.bg + ", " + t.bg + "00)" }]} />
      </>}
    </View>
  );
}

const modes = [
  ["compact", tx("Compatta"), tx("Una riga, a scorrimento.")],
  ["extended", tx("Estesa"), tx("Due righe.")],
  ["ellipsis", tx("Essenziale"), tx("Una riga, abbreviata.")],
] as const;

// le tre scelte per la pagina Personalizzazione; ogni cambio vale subito per tutte le griglie e resta dopo il riavvio
export function NameModeOptions() {
  const t = useTheme();
  const selected = useNameMode();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={tx("Nomi delle carte")} style={{ gap: 8 }}>
      {modes.map(([v, title, caption]) => {
        const on = selected === v;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={title + ". " + caption}
            onPress={() => setNameMode(v)}
            style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: R.btn, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accentSoft : "transparent" }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: t.ink, fontSize: FS.lg, fontWeight: "600" }}>{title}</Text>
              <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18 }}>{caption}</Text>
            </View>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: on ? 6 : 1.5, borderColor: on ? t.accent : t.ink2 }} />
          </Pressable>
        );
      })}
    </View>
  );
}
