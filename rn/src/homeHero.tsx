// "In evidenza" della Home (Fase 2 del redesign immersivo, 13 dicembre 2026, brief dell'utente e
// Digital-Gate-Immersive.png). Tre personalizzazioni (homeLogic.ts → heroLayout):
// - Immersiva: illustrazione a tutta larghezza fino al bordo alto dello schermo, dietro la barra di stato; logo e
//   campanella sopra (AppBar trasparente con lo spazio della barra di stato); in basso categoria e codice, titolo in
//   corsivo marcato, riga dei dettagli, pulsante "Esplora set" e indicatori; sfumatura verso il fondo della pagina.
// - Galleria: le espansioni come schede arrotondate affiancate, la successiva si intravede a destra.
// - Compatta: come Immersiva ma bassa, così contatori e sezioni si vedono subito.
// Colore della scheda (heroPalette.ts, precalcolato): pulsante, indicatore attivo e luce di sfondo cambiano con la scheda;
// la barra in basso resta arancione. Parallasse leggera (scorrimento della pagina e passaggio fra le schede) con
// animazioni del telefono; spenta con "Riduci movimento". Il carosello è HeroPager (Fase 1.1).
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Platform, Pressable, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { DISPLAY, Text } from "./Text";
import { R, useTheme } from "./theme";
import { HERO_ART, heroSrc } from "./covers";
import { bannerUrl } from "./data";
import { CutImg, artFor, useHomeArt } from "./homeArt";
import { Arrow, CutLogo, FILL, HERO, type HeroData, HeroFallback, heroData, heroFade, spoilers, useAfterIntro, useHeroInView } from "./home";
import { HeroPager, Segments, useReduceMotion } from "./HeroPager";
import { type HeroLayout } from "./homeLogic";
import { heroTint } from "./heroPalette";
import { rgba } from "./heroPaletteLogic";

const NATIVE = Platform.OS !== "web";
// sfumatura in alto: scura quanto basta per leggere ora, batteria e icone anche sulle illustrazioni chiare, e logo e
// campanella sopra l'immagine (stessa nei due temi: l'illustrazione è sempre l'immagine piena)
const TOP_SCRIM = "linear-gradient(to bottom, rgba(5,8,15,.66) 0%, rgba(5,8,15,.42) 45%, rgba(5,8,15,0) 100%)";
// schede della Galleria: la sfumatura va al blu notte del banner, non al fondo della pagina (la scheda ha i suoi bordi)
const CARD_FADE = "linear-gradient(to bottom, rgba(11,17,32,0) 30%, rgba(11,17,32,.72) 62%, rgba(11,17,32,.96) 100%)";

type Spoil = ReturnType<typeof spoilers>[number];

// immagine della scheda: taglio dell'editor (In evidenza), poi illustrazione dentro l'APK, poi banner, poi ripiego
function Art({ h, w, height, load, top }: { h: HeroData; w: number; height: number; load: boolean; top: number }) {
  useHomeArt();
  const sw = useWindowDimensions().width;
  if (!load) return null;
  const cut = artFor(h.code, "hero", sw);
  if (cut)
    return (
      <>
        <CutImg a={cut} size={{ w, h: height }} />
        <CutLogo code={h.code} a={cut} />
      </>
    );
  const art = HERO_ART[h.code];
  if (art) return <Image source={heroSrc(art, sw)} style={FILL} contentFit="cover" contentPosition={art.pos as any} transition={120} />;
  const b = bannerUrl(h.code);
  if (b) return <Image source={b} style={FILL} contentFit="cover" contentPosition={{ left: "42%", top: "27%" }} cachePolicy="disk" transition={120} />;
  // ripiego (confezione, logo o codice) sotto la barra in alto, non dietro logo e campanella
  return (
    <View style={[FILL, { top }]}>
      <HeroFallback code={h.code} />
    </View>
  );
}

const Slide = memo(function Slide({ h, k, load, x, scrollY, L, reduce, topPad }: { h: HeroData; k: number; load: boolean; x: Animated.Value; scrollY: Animated.Value; L: HeroLayout; reduce: boolean; topPad: number }) {
  const t = useTheme();
  const tint = heroTint(h.code);
  const card = L.preset === "gallery";
  // parallasse: l'immagine (un po' ingrandita) resta indietro rispetto alla scheda che passa e, nelle versioni a tutta
  // larghezza, scende più piano della pagina che sale
  const motion = useMemo(() => {
    if (reduce) return null;
    const d = Math.round(L.slideW * 0.04);
    const tx = x.interpolate({ inputRange: [-(k + 1) * L.pageW, -k * L.pageW, -(k - 1) * L.pageW], outputRange: [d, 0, -d], extrapolate: "clamp" });
    const tf: any[] = [{ translateX: tx }, { scale: 1.08 }];
    if (L.behind) tf.unshift({ translateY: scrollY.interpolate({ inputRange: [0, L.height], outputRange: [0, L.height * 0.3], extrapolate: "clamp" }) });
    return tf;
  }, [reduce, x, k, L, scrollY]);
  const ink = card ? HERO.title : t.ink;
  const ink2 = card ? HERO.soft : t.ink2;
  return (
    <Pressable
      onPress={h.go}
      accessibilityRole="button"
      accessibilityLabel={h.badge.toLowerCase() + ": " + h.code + " " + h.name + ", " + h.meta + ". " + h.cta}
      style={{ width: L.slideW, height: L.height, borderRadius: L.radius, overflow: "hidden", backgroundColor: HERO.bg, justifyContent: "flex-end" }}
    >
      <Animated.View style={[FILL, motion ? { transform: motion } : null]}>
        <Art h={h} w={L.slideW} height={L.height} load={load} top={L.behind ? topPad + 60 : 0} />
      </Animated.View>
      {L.behind ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: topPad + 96, backgroundImage: TOP_SCRIM }} /> : null}
      <View pointerEvents="none" style={[FILL, { backgroundImage: card ? CARD_FADE : heroFade(t.bg) }]} />
      <View style={{ paddingHorizontal: card ? 18 : 20, paddingBottom: card ? 22 : 34 }}>
        {h.spoil || h.badge === "IN ARRIVO" ? (
          <View style={{ alignSelf: "flex-start", borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, marginBottom: 8, backgroundColor: rgba(tint.accent, 0.18), borderWidth: 1, borderColor: rgba(tint.accent, 0.5) }}>
            <Text style={{ color: tint.accent, fontFamily: DISPLAY, fontWeight: "700", fontSize: 10.5, lineHeight: 14, letterSpacing: 1.2 }}>{h.spoil ? "NUOVI SPOILER" : "IN ARRIVO"}</Text>
          </View>
        ) : null}
        <Text style={{ color: tint.accent, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12.5, lineHeight: 16, letterSpacing: 1.6, marginBottom: 4 }} numberOfLines={1}>
          {(h.kind + " · " + h.code).toUpperCase()}
        </Text>
        <Text style={{ color: ink, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: L.title, lineHeight: Math.round(L.title * 1.08), letterSpacing: -0.4 }} numberOfLines={2}>
          {h.name}
        </Text>
        <Text style={{ color: ink2, fontSize: 13.5, lineHeight: 19, marginTop: 6, marginBottom: 14 }} numberOfLines={1}>
          {h.meta}
        </Text>
        <Pressable onPress={h.go} accessibilityRole="button" accessibilityLabel={h.cta + ": " + h.name} style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 46, flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 20, borderRadius: R.btn, backgroundColor: tint.accent, opacity: pressed ? 0.85 : 1 })}>
          <Text style={{ color: tint.ink, fontWeight: "700", fontSize: 14.5 }}>{h.cta}</Text>
          <Arrow color={tint.ink} />
        </Pressable>
      </View>
    </Pressable>
  );
});

// luce di sfondo sotto il banner, del colore della scheda in vista: due strati che si scambiano in dissolvenza
// (opacità animata dal telefono), così il colore cambia insieme alla scheda senza salti
function Glow({ color, top, reduce }: { color: string; top: number; reduce: boolean }) {
  const [c, setC] = useState<[string, string]>([color, color]);
  const front = useRef(0);
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const cur = c[front.current];
    if (cur === color) return;
    const next = front.current === 0 ? 1 : 0;
    setC((p) => (next === 1 ? [p[0], color] : [color, p[1]]));
    front.current = next;
    Animated.timing(op, { toValue: next, duration: reduce ? 0 : 600, useNativeDriver: NATIVE, isInteraction: false }).start();
  }, [color]);
  const o0 = useMemo(() => op.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), [op]);
  const layer = (col: string) => ({ position: "absolute" as const, top, left: 0, right: 0, height: 380, backgroundImage: "linear-gradient(to bottom, " + rgba("#000000", 0) + " 0%, " + col + " 22%, " + rgba("#000000", 0) + " 100%)" });
  return (
    <>
      <Animated.View pointerEvents="none" style={[layer(c[0]), { opacity: o0 }]} />
      <Animated.View pointerEvents="none" style={[layer(c[1]), { opacity: op }]} />
    </>
  );
}

// luce di sfondo più tenue nel tema chiaro (sul fondo chiaro il colore si vede molto di più)
const glowOf = (accent: string, dark: boolean) => rgba(accent, dark ? 0.26 : 0.12);

export function HomeHero({ sp, L, scrollY, barPad, topInset }: { sp: Spoil[]; L: HeroLayout; scrollY: Animated.Value; barPad: number; topInset: number }) {
  const t = useTheme();
  const list = useMemo(() => heroData(sp), [sp]);
  const visible = useHeroInView();
  const ready = useAfterIntro(600);
  const reduce = useReduceMotion();
  const [idx, setIdx] = useState(0);
  if (!list.length) return null;
  const cur = list[Math.min(idx, list.length - 1)];
  const tint = heroTint(cur.code);
  const card = L.preset === "gallery";
  // Galleria: le schede cominciano sotto la barra in alto (che resta piena); le altre dal bordo dello schermo
  const top = card ? barPad + 8 : 0;
  const segW = card ? L.slideW : L.slideW - 40;
  return (
    <View style={{ marginHorizontal: -14, paddingTop: top }}>
      <Glow color={glowOf(tint.accent, t.dark)} top={top + L.height - 24} reduce={reduce} />
      <HeroPager
        n={list.length}
        slideW={L.slideW}
        pageW={L.pageW}
        lead={L.lead}
        height={L.height}
        visible={visible}
        ready={ready}
        onIndex={setIdx}
        onPress={(i) => list[i].go()}
        label={(i) => "In evidenza: " + list[i].kind + " " + list[i].code + ", " + list[i].name + ". " + list[i].meta + ". " + list[i].cta}
        renderSlide={(i, load, x, k) => <Slide h={list[i]} k={k} load={load} x={x} scrollY={scrollY} L={L} reduce={reduce} topPad={topInset} />}
        overlay={
          card
            ? undefined
            : (api) => (
                <View pointerEvents="none" style={{ position: "absolute", left: 20, bottom: 14 }}>
                  <Segments n={list.length} index={api.index} progress={api.progress} running={api.running} width={segW} color={heroTint(list[api.index].code).accent} track={t.dark ? "rgba(232,237,247,.22)" : t.line} />
                </View>
              )
        }
        below={
          card
            ? (api) => (
                <View style={{ marginTop: 12, paddingLeft: L.lead }}>
                  <Segments n={list.length} index={api.index} progress={api.progress} running={api.running} width={segW} color={heroTint(list[api.index].code).accent} track={t.line} />
                </View>
              )
            : undefined
        }
      />
    </View>
  );
}
