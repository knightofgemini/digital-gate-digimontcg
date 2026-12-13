// Nomi nella griglia a due colonne. La vista elenco e l'editor mazzi conservano FitText.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Platform, Pressable, ScrollView, View, useWindowDimensions, type ScrollViewProps } from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DISPLAY, Text } from "./Text";
import { FitText, nameParts } from "./fit";
import { FS, R, useTheme } from "./theme";
import { Sheet } from "./Sheet";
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
  ["compact", "Compatta", "Una riga. Scorrono solo i nomi lunghi."],
  ["extended", "Estesa", "Fino a due righe, sempre ferme."],
  ["ellipsis", "Essenziale", "Una riga con i puntini finali."],
] as const;

export function NameModeButton() {
  const t = useTheme();
  const pref = useNameMode();
  const [open, setOpen] = useState(false);
  const bottom = useSafeAreaInsets().bottom;
  const current = modes.find(([v]) => v === pref)![1];
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={"Nomi nella griglia, " + current} accessibilityState={{ expanded: open }}
        style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" }}>
        <View style={{ height: 32, minWidth: 46, borderColor: t.line, borderWidth: 1, borderRadius: 8, backgroundColor: t.surface, alignItems: "center", justifyContent: "center" }}>
          <Text maxFontSizeMultiplier={1.2} style={{ color: t.ink, fontSize: FS.md, fontWeight: "600" }}>Aa ▾</Text>
        </View>
      </Pressable>
      <NameSheet visible={open} selected={pref} bottom={bottom} close={() => setOpen(false)} />
    </>
  );
}

function NameSheet({ visible, selected, bottom, close }: { visible: boolean; selected: NameMode; bottom: number; close: () => void }) {
  const t = useTheme();
  return (
    <Sheet visible={visible} onClose={close} style={{ backgroundColor: t.surface, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 16 + bottom, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text accessibilityRole="header" style={{ flex: 1, fontFamily: DISPLAY, fontWeight: "700", color: t.ink, fontSize: FS.xl }}>Nomi nella griglia</Text>
          <Pressable accessibilityLabel="Chiudi" accessibilityRole="button" onPress={close} style={{ minWidth: 48, minHeight: 48, justifyContent: "center", alignItems: "center" }}>
            <Text style={{ color: t.ink2, fontSize: FS.page }}>×</Text>
          </Pressable>
        </View>
        {modes.map(([v, title, caption]) => (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: selected === v }}
            onPress={() => { setNameMode(v); close(); }}
            style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: R.btn, borderWidth: 1,
              borderColor: selected === v ? t.accent : t.line, backgroundColor: selected === v ? t.accentSoft : t.surface }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: t.ink, fontSize: FS.lg, fontWeight: "600" }}>{title}</Text>
              <Text style={{ color: t.ink2, fontSize: FS.sm }}>{caption}</Text>
            </View>
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: selected === v ? 5 : 1, borderColor: selected === v ? t.accent : t.ink2 }} />
          </Pressable>
        ))}
        <Text style={{ color: t.ink2, fontSize: FS.sm, marginTop: 6 }}>Con movimento ridotto, lettore di schermo sul telefono o testo molto grande, la vista compatta usa due righe ferme.</Text>
      </ScrollView>
    </Sheet>
  );
}
