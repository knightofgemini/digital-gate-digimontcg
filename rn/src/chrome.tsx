// Cornice dell'app, come nell'app attuale sul telefono (body.mob): barra in alto con il marchio Digivice e l'ingranaggio,
// foglio "Impostazioni" (fino al 27 dicembre 2026 "Altro", con i tre puntini: Personalizzazione, Immagini offline, Regole, Informazioni, tema), barra di navigazione in basso.
// Le prossime uscite si vedono solo in Home ("All'orizzonte"), dal 13 dicembre 2026 (Fase 1.2).
import { tx, lang } from "./i18n";
import { CAN_PICK, langPref } from "./lang";
import { AccIcon, AccRow } from "./AccRow";
import { ReactNode, createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Animated, Easing, Keyboard, Platform, Pressable, View } from "react-native";
import { Sheet, SheetScrollView } from "./Sheet";
import { router, usePathname, useGlobalSearchParams } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { Text, DISPLAY } from "./Text";
import { decksTodo } from "./decks";
import { useStore } from "./store";
import { R, FS, setThemePref, useTheme } from "./theme";
import { Icon } from "./ui";
import { RUN, useOffline } from "./offline";
import { hasKey, onKey } from "./ghArt";
import { hasUnseenNews, openLastNews, useNewsBusy } from "./News";
import { toast } from "./toast";

export const TABH = 64; // altezza della barra in basso (senza il bordo inferiore del telefono)

// Marchio Digivice (src/icons/digital-gate-mark.svg, come .dgmark nel sito)
export function DgMark({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="40 40 240 240" fill="none">
      <Path d="M114 38H206C214 38 219 42 225 48L272 95C278 101 282 108 282 116V204C282 212 278 219 272 225L225 272C219 278 212 282 204 282H116C108 282 101 278 95 272L48 225C42 219 38 212 38 204V116C38 108 42 101 48 95L95 48C101 42 108 38 114 38Z" fill="#ff7a3d" transform="translate(160 160) scale(.96) translate(-160 -160)" />
      <Path d="M119 57H201L263 119V201L201 263H119L57 201V119L119 57Z" fill="#17253b" />
      <Path d="M108 239L68 199V121L121 68H199L252 121V199L212 239" stroke="#63d5ee" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={88} y={87} width={144} height={145} rx={23} fill="#08111f" stroke="#f1f4f9" strokeWidth={9} />
      <Path d="M111 111H209" stroke="#28425b" strokeWidth={5} strokeLinecap="round" />
      <Path d="M128 194V128H159C181 128 196 142 196 161C196 181 181 194 160 194H153" stroke="#63d5ee" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M160 152C157.8 152 154.5 158.8 154.5 163C154.5 167.4 156.7 170 160 170C163.3 170 165.5 167.4 165.5 163C165.5 158.8 162.2 152 160 152Z" fill="#f1f4f9" />
      <Rect x={118} y={248} width={20} height={8} rx={4} fill="#ff7a3d" />
      <Rect x={150} y={248} width={20} height={8} rx={4} fill="#63d5ee" />
      <Rect x={182} y={248} width={20} height={8} rx={4} fill="#ff7a3d" />
    </Svg>
  );
}

// ---- foglio "Impostazioni"
const GEAR =
  "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z";
let openMore: (o: boolean) => void = () => {};

function ThemeIcon({ dark, color }: { dark: boolean; color: string }) {
  const p = { stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      {dark ? (
        <>
          <Circle {...p} cx={12} cy={12} r={4} />
          <Path {...p} d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      ) : (
        <Path {...p} d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
      )}
    </Svg>
  );
}

export function MoreSheet() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  useStore();
  openMore = setOpen;
  useOffline();
  // voce "Tagli della Home" solo sul telefono con la chiave GitHub dell'editor (ghArt.ts)
  const [, keyTick] = useState(0);
  useEffect(() => onKey(() => keyTick((n) => n + 1)), []);
  const offRun = RUN;
  // navigate: se la pagina è già aperta ci si torna invece di aprirne una seconda copia
  const go = (href: any) => {
    setOpen(false);
    router.navigate(href);
  };
  const Row = ({ icon, label, onPress, right }: { icon: ReactNode; label: string; onPress: () => void; right?: ReactNode }) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, paddingVertical: 6, paddingHorizontal: 2 }}>
      {icon}
      <Text style={{ color: t.ink, fontSize: 16, fontWeight: "600", flex: 1 }}>{label}</Text>
      {right}
    </Pressable>
  );
  return (
    <Sheet visible={open} onClose={() => setOpen(false)} maxH={0.82} style={{ backgroundColor: t.bg, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, boxShadow: "0 -10px 40px rgba(0,0,0,.25)" }}>
      {/* scorre se le voci non ci stanno (testo grande del telefono) */}
      <SheetScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 18 + ins.bottom }}>
        <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: t.line }} />
        <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, marginTop: 6, marginBottom: 8 }}>{tx("Impostazioni")}</Text>
        <AccRow go={go} />
        <Row
          icon={
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke={t.ink2} strokeWidth={2} strokeLinecap="round" fill="none" />
              <Circle cx={16} cy={7} r={2.2} stroke={t.ink2} strokeWidth={2} fill="none" />
              <Circle cx={10} cy={17} r={2.2} stroke={t.ink2} strokeWidth={2} fill="none" />
            </Svg>
          }
          label={tx("Personalizzazione")}
          onPress={() => go("/personalizzazione")}
        />
        <Row
          icon={<Icon name="offline" color={t.ink2} size={20} />}
          label={tx("Immagini offline")}
          onPress={() => go("/offline")}
          right={
            // percentuale dello scaricamento in corso (come nel menu dell'app attuale)
            offRun && !offRun.end && !offRun.quiet && offRun.total ? (
              <View style={{ backgroundColor: t.cyanSoft, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={{ color: t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.5 }}>{Math.floor((offRun.done / offRun.total) * 100) + "%"}</Text>
              </View>
            ) : null
          }
        />
        <Row
          icon={
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5zM4 21.5A2.5 2.5 0 0 0 6.5 24H20M9 7h7M9 11h5" stroke={t.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(0 -1)" />
            </Svg>
          }
          label={tx("Regole")}
          onPress={() => go("/regole")}
        />
        <Row icon={<Icon name="info" color={t.ink2} size={20} />} label={tx("Informazioni")} onPress={() => go("/info")} />
        {hasKey() ? (
          <Row
            icon={
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14" stroke={t.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            }
            label="Tagli della Home"
            onPress={() => go("/tagli")}
          />
        ) : null}
        {hasKey() ? (
          <Row
            icon={
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9zM8 8h.01" stroke={t.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            }
            label="Diciture"
            onPress={() => go("/diciture")}
          />
        ) : null}
        {CAN_PICK ? (
          <Row
            icon={
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.6 2.5 3.8 5.6 3.8 9s-1.2 6.5-3.8 9c-2.6-2.5-3.8-5.6-3.8-9S9.4 5.5 12 3z" stroke={t.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            }
            label={tx("Lingua")}
            onPress={() => go("/lingua")}
            right={<Text style={{ color: t.ink2, fontSize: FS.sm }}>{langPref() ? (lang() === "en" ? "English" : "Italiano") : tx("Automatica")}</Text>}
          />
        ) : null}
        <Row icon={<ThemeIcon dark={t.dark} color={t.ink2} />} label={t.dark ? tx("Tema chiaro") : tx("Tema scuro")} onPress={() => setThemePref(t.dark ? "light" : "dark")} />
        <Text onLongPress={() => go("/tagli")} suppressHighlighting style={{ color: t.ink2, fontSize: 11.8, marginTop: 14, lineHeight: 17 }}>{tx("Digital Gate - Digimon TCG · catalogo non ufficiale. Immagini e marchi © Bandai, Akiyoshi Hongo, Toei Animation.")}</Text>
      </SheetScrollView>
    </Sheet>
  );
}

// ---- barra in alto (.bar con .mbrand e .morebtn)
// Una sola intestazione (28 novembre 2026, ritocco grafico): nelle pagine c'è il titolo della pagina nella barra in alto,
// il marchio Digital Gate solo in Home. overlay = Home: barra trasparente sopra l'illustrazione di In evidenza, piena
// (solid) quando l'illustrazione è uscita dallo schermo.
// Campanella delle novità (Fase 2 del redesign immersivo, solo in Home): riapre l'ultimo riepilogo "Carte nuove"; pallino
// arancione se c'è un riepilogo non ancora visto
function Bell({ color }: { color: string }) {
  const t = useTheme();
  useNewsBusy(); // ridisegna quando il riepilogo si apre o si chiude (visto)
  const unseen = hasUnseenNews();
  return (
    <Pressable
      onPress={() => {
        if (!openLastNews()) toast(tx("Nessuna novità."));
      }}
      accessibilityRole="button"
      accessibilityLabel={unseen ? tx("Novità: ci sono carte nuove da vedere") : tx("Novità: ultime carte arrivate")}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={21} height={21} viewBox="0 0 24 24">
        <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4zM10 20.5a2.2 2.2 0 0 0 4 0" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
      {unseen ? <View style={{ position: "absolute", top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: t.accent, borderWidth: 1.5, borderColor: t.bg }} /> : null}
    </Pressable>
  );
}

// 28 dicembre 2026 (scelta dell'utente "Solo spazio"): niente linea sotto la barra; il contenuto che scorre svanisce in pochi dp
const BAR_FADE = 10;
// immersive (Fase 2 del redesign immersivo, Home): la pagina arriva fino al bordo alto dietro la barra di stato, la barra
// in alto lascia lo spazio della barra di stato (e del foro della fotocamera) sopra logo e comandi
export function AppBar({ children, title, overlay, solid, back, bell, inset = 0 }: { children?: ReactNode; title?: string; overlay?: boolean; solid?: boolean; back?: () => void; bell?: boolean; inset?: number }) {
  const t = useTheme();
  const clear = overlay && !solid;
  const ink = clear ? "#f4f7fd" : t.ink;
  return (
    <View style={{ backgroundColor: clear ? "transparent" : t.bg, paddingLeft: 16, paddingRight: 6, paddingTop: 6 + inset, paddingBottom: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48 }}>
        {back ? (
          <Pressable onPress={back} accessibilityLabel={tx("Indietro")} style={{ width: 44, height: 44, marginLeft: -12, alignItems: "center", justifyContent: "center" }}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M15 5l-7 7 7 7" stroke={t.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Pressable>
        ) : null}
        {title ? (
          <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, lineHeight: 30, letterSpacing: -0.3 }}>
            {title}
          </Text>
        ) : (
          <Pressable onPress={() => goTab("home")} accessibilityLabel={tx("Digital Gate - Digimon TCG, vai alla Home")} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 4 }}>
            <DgMark size={28} />
            <Text numberOfLines={1} style={{ flexShrink: 1, color: ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16, lineHeight: 18, letterSpacing: 1.6, textTransform: "uppercase" }}>Digital Gate</Text>
          </Pressable>
        )}
        {/* ordine scelto dall'utente (27 dicembre 2026): omino, ingranaggio, campanella; omino e campanella solo in Home */}
        <View style={{ flexDirection: "row" }}>
          {bell ? <AccIcon color={clear ? ink : t.ink2} go={(h) => router.navigate(h)} /> : null}
          <Pressable onPress={() => openMore(true)} accessibilityRole="button" accessibilityLabel={tx("Impostazioni")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Svg width={21} height={21} viewBox="0 0 24 24">
              <Path d={GEAR} stroke={clear ? ink : t.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Pressable>
          {bell ? <Bell color={clear ? ink : t.ink2} /> : null}
        </View>
      </View>
      {children}
      {clear ? null : <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: "100%", height: BAR_FADE, backgroundImage: "linear-gradient(to bottom, " + t.bg + ", " + t.bg + "00)" } as any} />}
    </View>
  );
}

// Schermata con la barra in alto; il contenuto lascia spazio alla barra in basso
// La barra in alto si nasconde scorrendo verso il basso e ricompare risalendo (come .bar.hide nell'app attuale):
// sta sopra il contenuto, e gli elenchi lasciano in cima il suo spazio (useBar().pad) e passano onScroll.
type BarState = { pad: number; onScroll: (e: any) => void; y: Animated.Value; setH: (h: number) => void };
const BarCtx = createContext<BarState | null>(null);
// stato della barra di una pagina: la pagina lo crea (useBarState) e lo passa a <Screen bs={…}>; gli elenchi dentro la pagina
// lo leggono con useBar()
export function useBarState(): BarState {
  const [h, setH] = useState(60);
  const y = useRef(new Animated.Value(0)).current;
  const st = useRef({ last: 0, up: 0, down: 0, hid: false, h: 60 });
  st.current.h = h;
  return useMemo(() => {
    const show = (v: boolean) => {
      if (st.current.hid === !v) return;
      st.current.hid = !v;
      Animated.timing(y, { toValue: v ? 0 : -(st.current.h + BAR_FADE + 2), duration: 220, easing: Easing.out(Easing.ease), useNativeDriver: Platform.OS !== "web" }).start();
    };
    return {
      pad: h,
      y,
      setH,
      onScroll: (e: any) => {
        const cur = e.nativeEvent.contentOffset.y,
          s0 = st.current,
          dy = cur - s0.last;
        s0.last = cur;
        if (cur < 60) {
          s0.up = s0.down = 0;
          return show(true);
        }
        if (dy > 0) {
          s0.down += dy;
          s0.up = 0;
          if (s0.down > 30) show(false);
        } else if (dy < 0) {
          s0.up -= dy;
          s0.down = 0;
          if (s0.up > 220) show(true);
        }
      },
    };
  }, [h]);
}
const NOBAR_STATE: BarState = { pad: 0, onScroll: () => {}, y: new Animated.Value(0), setH: () => {} };
export const useBar = () => useContext(BarCtx) || NOBAR_STATE;
export function Screen({ children, bar, bs, title, overlay, solid, back, immersive, bell }: { children: ReactNode; bar?: ReactNode; bs?: BarState; title?: string; overlay?: boolean; solid?: boolean; back?: () => void; immersive?: boolean; bell?: boolean }) {
  const t = useTheme();
  const own = useBarState();
  const st = bs || own;
  const ins = useSafeAreaInsets();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={immersive ? [] : ["top"]}>
      <View style={{ flex: 1, overflow: "hidden" }}>
        <BarCtx.Provider value={st}>{children}</BarCtx.Provider>
        <Animated.View onLayout={(e) => st.setH(Math.round(e.nativeEvent.layout.height))} style={{ position: "absolute", top: 0, left: 0, right: 0, transform: [{ translateY: st.y }] }}>
          <AppBar title={title} overlay={overlay} solid={solid} back={back} bell={bell} inset={immersive ? ins.top : 0}>{bar}</AppBar>
        </Animated.View>
        {/* Home immersiva scorsa in basso: la barra in alto si nasconde, ma ora e batteria restano su fondo pieno (il testo
            della pagina non passa sotto di loro) */}
        {immersive && solid ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: ins.top, backgroundColor: t.bg }} /> : null}
      </View>
    </SafeAreaView>
  );
}

// tastiera aperta: la barra in basso si nasconde (come body.kbd nel sito)
let KBD = false;
// quanto la tastiera copre lo schermo dell'app (come --kb del sito). Con l'app a tutto schermo (Android 15+) la finestra
// non si accorcia più da sola: si confronta il bordo superiore della tastiera con il fondo reale della schermata,
// misurato da KbProbe, così se invece il telefono accorcia la finestra il valore resta 0 e niente si sposta due volte.
let KBH = 0;
let kbTop = 0;
const probe: { current: any } = { current: null };
const kbdSubs = new Set<() => void>();
const kbEmit = () => kbdSubs.forEach((f) => f());
function kbMeasure() {
  if (!KBD || !probe.current) return;
  probe.current.measureInWindow((_x: number, y: number, _w: number, h: number) => {
    const v = KBD ? Math.max(0, Math.round(y + h - kbTop)) : 0;
    if (v !== KBH) {
      KBH = v;
      kbEmit();
    }
  });
}
if (Platform.OS !== "web") {
  Keyboard.addListener("keyboardDidShow", (e) => {
    KBD = true;
    kbTop = e.endCoordinates.screenY;
    kbEmit();
    // la finestra potrebbe accorciarsi subito dopo: si misura dopo il ridisegno
    setTimeout(kbMeasure, 30);
    setTimeout(kbMeasure, 250);
  });
  Keyboard.addListener("keyboardDidHide", () => {
    KBD = false;
    KBH = 0;
    kbEmit();
  });
}
export const useKbd = () => useSyncExternalStore((f) => (kbdSubs.add(f), () => kbdSubs.delete(f)), () => KBD, () => KBD);
export const useKbH = () => useSyncExternalStore((f) => (kbdSubs.add(f), () => kbdSubs.delete(f)), () => KBH, () => KBH);
// riquadro invisibile a tutto schermo che misura il fondo reale della schermata (va messo una volta nel layout principale)
export function KbProbe() {
  return <View ref={(r) => void (probe.current = r)} onLayout={() => setTimeout(kbMeasure, 0)} pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />;
}
// barra in basso nascosta mentre è aperto il foglio di ricerca del mazzo (che la copre, come nell'app attuale)
let TABHIDE = false;
export function setTabHidden(v: boolean) {
  if (TABHIDE === v) return;
  TABHIDE = v;
  kbdSubs.forEach((f) => f());
}
const useTabHide = () => useSyncExternalStore((f) => (kbdSubs.add(f), () => kbdSubs.delete(f)), () => TABHIDE, () => TABHIDE);

// spazio da lasciare in fondo alle pagine per la barra di navigazione
export function useTabPad() {
  const b = useSafeAreaInsets().bottom;
  const hide = useTabHide();
  return useKbd() || hide ? 0 : TABH + b;
}

// ---- barra di navigazione in basso
type TabId = "home" | "sets" | "cards" | "coll" | "deck";
const TABS: [TabId, string, string, string][] = [
  ["home", "Home", "home", "/"],
  ["sets", tx("Prodotti"), "sets", "/prodotti"],
  ["cards", tx("Carte"), "cards", "/carte"],
  ["coll", tx("Collezione"), "coll", "/collezione"],
  ["deck", tx("Mazzi"), "deck", "/mazzi"],
];
const TABROOTS = TABS.map((x) => x[3]);
// Pagine senza barra in basso: scheda carta e scansione (a tutto schermo)
const NOBAR = /^\/(carta|scansiona)/;

// pagina da cui si arriva cambiando scheda: passando da Prodotti a Carte o Collezione ricerca e filtri si azzerano
// (come nell'app attuale)
let LASTPATH = "";
export const TABNAV = { from: "" };
export function goTab(id: TabId) {
  const href = TABS.find((x) => x[0] === id)![3];
  TABNAV.from = LASTPATH;
  if (router.canDismiss()) router.dismissAll();
  router.navigate((id === "sets" ? { pathname: href, params: { seg: "sets" } } : href) as any);
}

// "Cerca una carta" della Home: la ricerca vera (scheda Carte, con i suoi filtri e la sua barra) con la tastiera già
// aperta sul campo; kb cambia a ogni tocco così il campo si attiva anche se la scheda era già aperta
export function goSearch() {
  TABNAV.from = LASTPATH;
  if (router.canDismiss()) router.dismissAll();
  router.navigate({ pathname: "/carte", params: { kb: String(Date.now()) } } as any);
}

function curTab(path: string, from?: string): TabId | null {
  if (path === "/") return "home";
  // pagina di un prodotto: Prodotti acceso anche se aperta dalla Home (13 dicembre 2026, richiesta dell'utente; prima
  // restava accesa la Home); dalla Collezione resta Collezione
  if (path.startsWith("/prodott")) return from === "coll" ? "coll" : "sets";
  if (path.startsWith("/carte")) return "cards";
  if (path.startsWith("/collezione")) return "coll";
  if (path.startsWith("/mazz")) return "deck";
  return null;
}

export function TabBar() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const path = usePathname();
  LASTPATH = path;
  const params = useGlobalSearchParams<{ from?: string }>();
  const kbd = useKbd();
  const hide = useTabHide();
  useStore();
  if (NOBAR.test(path) || kbd || hide) return null;
  const cur = curTab(path, params.from);
  const todo = decksTodo();
  return (
    <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", backgroundColor: t.surface, paddingTop: 6, paddingHorizontal: 4, paddingBottom: 8 + ins.bottom }}>
      {TABS.map(([id, label, icon, href]) => {
        const on = cur === id;
        return (
          <Pressable key={id} onPress={() => (on && TABROOTS.includes(path) ? null : goTab(id))} accessibilityLabel={id === "deck" && todo ? `${label}, ${todo} ${todo === 1 ? tx("mazzo da completare") : tx("mazzi da completare")}` : label} style={{ flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", gap: 3 }}>
            {on && <View style={{ position: "absolute", top: -6, width: 28, height: 2.5, borderRadius: 1.25, backgroundColor: t.accent }} />}
            <Icon name={icon} color={on ? t.accent : t.ink2} size={23} />
            <Text style={{ color: on ? t.accent : t.ink2, fontSize: FS.xs, fontWeight: on ? "700" : "500" }}>{label}</Text>
            {id === "deck" && todo ? (
              <View style={{ position: "absolute", top: 2, left: "50%", marginLeft: 6, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: t.cyan, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#fff", fontFamily: DISPLAY, fontWeight: "700", fontSize: 9.6, lineHeight: 16 }}>{todo}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
