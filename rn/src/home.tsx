// Moduli della Home. 6 novembre 2026: nuova Home dal mockup "home-proposta" dell'utente; poi (stesso giorno, richieste
// dell'utente) niente ricerca nel titolo, file scorrevoli in ogni sezione e ordine: In evidenza (con "La tua
// collezione" sotto), Ultimi spoiler, Usciti di recente, All'orizzonte, Set da completare, Riprendi il mazzo.
// Ultimi spoiler: sezione a sé (SpoilerRow, scelta dell'utente tra due proposte; scartate le miniature nel banner).
// Stili solo di questa pagina: i componenti condivisi (Banner, SecHead, Progress…) restano come sono.
import { ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { DISPLAY, Text } from "./Text";
import { BYKEY, Card, CardSet, SETS, SETBY, TYPES, Upcoming, bannerUrl, cardsOfSet, daysTo, logoUrl, markText, packUrl, recentSets, soonSet, spoilDate, spoilerSet, thumbUrl, cardSrc, typeOf, upBadge, upSorted, upWhen } from "./data";
import { openCard, openDeck, openSet, openUpcoming } from "./nav";
import { hzReq, hzSubscribe } from "./horizon";
import { FS, R, TYPE, useTheme } from "./theme";
import { Icon } from "./ui";
import { goSearch, goTab } from "./chrome";
import { Btn, Glow, ICO_ARROW, ICO_PLUS, Progress } from "./visual";
import { Deck, S, collStats, owned, setStats } from "./store";
import { bestVal, cmVal, ctVal, eurN, usePrices } from "./prices";
import { CmMark, CtMark } from "./shops";
import { rarLine } from "./items";
import { deckCover, deckState, deckStats, newDeck } from "./decks";
import { DBadge } from "./deckui";
import { Focus, coverSize, dateParts, focusPos, goals, groupName, heroSlides, thresholdHits } from "./homeLogic";
import FOCUS from "./bannerFocus.json";
import { COVERS, HORIZON_ART } from "./covers";
import { whenIntroDone } from "./Intro";
import { heroVisible } from "./heroPagerLogic";
import { type Art, CutImg, LogoLay, artFor, logoArt, useHomeArt } from "./homeArt";
import { heroTint } from "./heroPalette";

// punto da inquadrare scelto a mano per ogni banner (vedi focusPos in homeLogic.ts)
const focusOf = (code: string) => (FOCUS as Record<string, Focus | string>)[code] as Focus | undefined;

export const FILL = { position: "absolute" as const, top: 0, left: 0, right: 0, bottom: 0 };
// banner in evidenza: stessi colori nei due temi (illustrazione che sfuma nel blu notte, testo chiaro)
export const HERO = { bg: "#0b1120", ink: "#e8edf7", title: "#f4f7fd", soft: "#a3b1cb", eyebrow: "#63d5ee", btn: "#ff7a3d", btnInk: "#1a0b03", glass: "rgba(11,17,32,.86)", edge: "rgba(232,237,247,.17)" };
const SEC_TOP = 32;
const GAP = 12;
// tipi di prodotto del banner scorrevole, in quest'ordine (uno per tipo)
const HERO_TYPES = ["BT", "EX", "ST", "LM", "PB"];
// In evidenza scorre da solo (16 novembre 2026); dal 13 dicembre 2026 (Fase 1.1 del redesign immersivo) con HeroPager:
// 7 s per scheda, passaggio di circa 600 ms, indicatori segmentati animati dal telefono (vedi HeroPager.tsx)
// vero un po' dopo la fine dell'intro: la Home intanto non fa lavori che si possono rimandare (capsula di In evidenza,
// sezioni sotto lo schermo), così la sfumatura finale dell'intro resta fluida (17 novembre 2026, segnalato dall'utente)
export function useAfterIntro(delay: number) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let alive = true;
    let id: any = null;
    whenIntroDone(() => {
      id = setTimeout(() => alive && setOk(true), delay);
    });
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, []);
  return ok;
}

// In evidenza in vista (la Home lo dice scorrendo, heroScroll): fuori vista il carosello si ferma. Soglia ricavata
// dall'altezza del banner (prima fissa a 320 dp)
const HERO_VIS = { v: true, subs: new Set<(v: boolean) => void>() };
export function heroScroll(y: number, h = HERO_H) {
  const v = heroVisible(y, h);
  if (v === HERO_VIS.v) return;
  HERO_VIS.v = v;
  HERO_VIS.subs.forEach((f) => f(v));
}

// sfumatura di In evidenza: in alto scura per leggere il marchio della barra, in basso verso lo sfondo della pagina
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
};
const FADES = new Map<string, string>();
export function heroFade(bg: string) {
  let f = FADES.get(bg);
  if (!f) {
    f = "linear-gradient(to bottom, " + [
      rgba("#05080f", 0.6) + " 0%",
      rgba("#05080f", 0) + " 20%",
      rgba(bg, 0) + " 36%",
      rgba(bg, 0.82) + " 62%",
      rgba(bg, 0.96) + " 78%",
      rgba(bg, 1) + " 100%",
    ].join(", ") + ")";
    FADES.set(bg, f);
  }
  return f;
}

// logo dell'espansione scelto nell'editor (Taglia) sopra un riquadro tagliato: logo caricato a mano, poi quello ufficiale
export function CutLogo({ code, a, top, bottom }: { code: string; a: Art; top?: number; bottom?: number }) {
  const u = a.logo ? logoArt(code) || logoUrl(code) : null;
  return u && a.logo ? <LogoLay uri={u} p={a.logo.p} s={a.logo.s} top={top} bottom={bottom} /> : null;
}

export function Arrow({ color, size = 17 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICO_ARROW} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
function ChevronRight({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 6l6 6-6 6" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

// titoletto di sezione (come SecHead, lettere un po' più strette come nel mockup): con il testo ingrandito il titolo va a capo
// e il collegamento resta in vista (con SecHead finiva fuori dallo schermo)
// 16 dicembre 2026 (Fase 3): tenendo premuto il titolo si apre Modifica Home
export function Sec({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: SEC_TOP, marginBottom: 12 }}>
      <Text accessibilityRole="header" onLongPress={() => router.push("/modifica-home")} accessibilityHint="Tieni premuto per modificare la Home" style={{ flex: 1, color: t.ink, fontFamily: DISPLAY, fontWeight: "700", ...TYPE.sec, letterSpacing: -0.3 }}>
        {title}
      </Text>
      {link ? (
        <Pressable onPress={onLink} hitSlop={8} accessibilityRole="link" style={{ minHeight: 30, justifyContent: "center", paddingVertical: 4 }}>
          <Text style={{ color: t.cyan, fontWeight: "600", fontSize: 13.6 }}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// fila scorrevole: schede larghe w una accanto all'altra; la scheda dopo si vede appena sul bordo, così si capisce che si
// può scorrere. 16 dicembre 2026 (Fase 3, richiesta dell'utente): scorrimento libero e fluido, a inerzia, senza più
// fermarsi a scatti all'inizio di ogni scheda. Le schede di una fila hanno tutte la stessa altezza.
// dots: puntini sotto la fila con la scheda in vista; onIndex: scheda in primo piano (la prima a sinistra).
// Lo scorrimento automatico (auto) è passato a HeroPager il 13 dicembre 2026 (Fase 1.1 del redesign immersivo).
export function Carousel({ w, children, dots, onIndex, gap = GAP, edge = 14 }: { w: number; children: ReactNode[]; dots?: boolean; onIndex?: (i: number) => void; gap?: number; edge?: number }) {
  const t = useTheme();
  const [i, setI] = useState(0);
  const n = children.length;
  const cur = useRef(0);
  const track = dots || onIndex;
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="normal"
        nestedScrollEnabled
        style={{ marginHorizontal: -edge }}
        contentContainerStyle={{ paddingHorizontal: edge, gap }}
        onScroll={
          track
            ? (e) => {
                const k = Math.max(0, Math.min(n - 1, Math.round(e.nativeEvent.contentOffset.x / (w + gap))));
                if (k === cur.current) return;
                cur.current = k;
                if (dots) setI(k);
                if (onIndex) onIndex(k);
              }
            : undefined
        }
        scrollEventThrottle={32}
      >
        {children}
      </ScrollView>
      {dots && n > 1 ? (
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, marginTop: 10, minHeight: 6 }} accessibilityLabel={"Scheda " + (i + 1) + " di " + n}>
          {children.map((_, k) => (
            <View key={k} style={{ width: k === i ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: k === i ? t.accent : t.line }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ---- titolo "Home"
export function HomeTitle() {
  const t = useTheme();
  return (
    <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 25, lineHeight: 29, letterSpacing: -0.6, marginTop: 10, marginBottom: 14 }}>
      Home
    </Text>
  );
}

// ---- carte spoiler: quelle dei prodotti in arrivo, nell'ordine in cui sono arrivate nel catalogo (dalla più recente;
// la data non si mostra, scelta dell'utente); le carte senza data di arrivo vengono dopo, in ordine di numero
type Spoil = { c: Card; d: string; u: Upcoming };
function spoilers(): Spoil[] {
  const out: Spoil[] = [];
  upSorted().forEach((u) => {
    const sp = spoilerSet(u.code);
    if (sp) cardsOfSet(sp.id).forEach((c) => {
      out.push({ c, d: spoilDate(c), u });
    });
  });
  // stabile: a parità di data resta l'ordine del prodotto (numero)
  return out.map((x, i) => [x, i] as [Spoil, number]).sort((a, b) => (b[0].d > a[0].d ? 1 : b[0].d < a[0].d ? -1 : a[1] - b[1])).map((x) => x[0]);
}

// ---- banner "In evidenza" scorrevole
// conto alla rovescia di upBadge ("35 gg" → "tra 35 gg"; "Questo mese", "Oggi", "Data da definire" restano così)
const upStatus = (u: Upcoming) => {
  const b = upBadge(u);
  return /^\d/.test(b) ? "tra " + b : b;
};
// kind = categoria del prodotto ("Booster"…), meta = riga sotto il titolo (Fase 2 del redesign immersivo)
export type HeroData = { key: string; code: string; name: string; badge: string; eyebrow: string; dp: ReturnType<typeof dateParts>; when: string; cta: string; go: () => void; spoil?: boolean; kind: string; meta: string };

export function heroData(sp: Spoil[]): HeroData[] {
  const ups = upSorted();
  const cardsOf = (code: string) => {
    const s = spoilerSet(code);
    return s ? cardsOfSet(s.id).filter((c) => !c.suf).length : 0;
  };
  const lastOf = (code: string) => (sp.find((x) => x.u.code === code) || { d: "" }).d;
  const released = SETS.filter((s) => s.date && s.date.charAt(0) !== "0" && !soonSet(s));
  const slides = heroSlides(
    ups.map((u) => ({ code: u.code, type: typeOf(u.code), cards: cardsOf(u.code), last: lastOf(u.code) })),
    released.map((s) => ({ id: s.id, code: s.code, type: s.type, date: s.date })),
    HERO_TYPES
  );
  return slides.map((sl) => {
    if (sl.kind === "set") {
      const s = SETBY[sl.id];
      const exp = s.type === "BT" || s.type === "EX";
      return {
        key: s.id,
        code: s.code,
        name: s.name,
        badge: "USCITO DI RECENTE",
        eyebrow: [s.code, TYPES[s.type], "Uscito"].join(" · "),
        dp: dateParts({ from: s.date, prec: "day" }),
        when: upWhen({ code: s.code, name: s.name, from: s.date, prec: "day" }),
        cta: exp ? "Esplora set" : "Esplora prodotto",
        go: () => openSet(s.id, "home"),
        kind: TYPES[s.type] || s.type,
        meta: "Uscito il " + upWhen({ code: s.code, name: s.name, from: s.date, prec: "day" }).replace(/^./, (c) => c.toLowerCase()),
      };
    }
    const u = ups.find((x) => x.code === sl.code)!;
    const n = cardsOf(u.code);
    return {
      key: u.code,
      code: u.code,
      name: u.name,
      badge: sl.kind === "spoiler" ? "NUOVI SPOILER" : "IN ARRIVO",
      eyebrow: [u.code, u.kind, upStatus(u)].filter(Boolean).join(" · "),
      dp: dateParts(u),
      when: upWhen(u),
      cta: typeOf(u.code) === "BT" || typeOf(u.code) === "EX" ? "Esplora set" : "Esplora prodotto",
      // pagina del prodotto con le carte svelate (si apre solo dalla Home)
      go: () => openUpcoming(u.code),
      // etichetta arancione per il set con gli spoiler più recenti
      spoil: sl.kind === "spoiler",
      kind: TYPES[typeOf(u.code)] || u.kind || "",
      meta: [n ? n + (n === 1 ? " carta svelata" : " carte svelate") : "", upStatus(u), upWhen(u)].filter(Boolean).join(" · "),
    };
  });
}

// senza illustrazione: il ripiego del progetto (confezione, logo o codice su sfondo sfumato)
export function HeroFallback({ code }: { code: string }) {
  const pk = packUrl(code);
  const lg = !pk ? logoUrl(code) : null;
  return (
    <View style={FILL}>
      <Glow id={"hero" + code} kind="bn" />
      {pk ? (
        <Image source={pk} style={{ position: "absolute", top: 44, bottom: 150, left: 0, right: 0 }} contentFit="contain" cachePolicy="disk" />
      ) : lg ? (
        <Image source={lg} style={{ position: "absolute", top: 54, height: 76, left: "12%", right: "12%" }} contentFit="contain" cachePolicy="disk" />
      ) : (
        <View style={{ position: "absolute", top: 54, left: 0, right: 0, alignItems: "center" }}>
          <Text style={{ color: "rgba(255,255,255,.9)", fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 44, letterSpacing: 1.5 }}>{code}</Text>
        </View>
      )}
    </View>
  );
}

// altezza di In evidenza a tutta larghezza (28 novembre 2026, direzione "Galleria" scelta dall'utente)
export const HERO_H = 420;
// In evidenza in vista (heroScroll): fuori vista il carosello si ferma
export function useHeroInView() {
  const [v, set] = useState(HERO_VIS.v);
  useEffect(() => {
    HERO_VIS.subs.add(set);
    set(HERO_VIS.v);
    return () => {
      HERO_VIS.subs.delete(set);
    };
  }, []);
  return v;
}

// carosello In evidenza: HomeHero in homeHero.tsx (Fase 2 del redesign immersivo)

// ---- contatori sotto il banner: copie possedute (varianti e doppioni compresi, collStats come Collezione e menu Altro) e
// mazzi. 13 dicembre 2026 (Fase 2 del redesign immersivo): due riquadri affiancati con la freccia, ognuno porta alla
// sua scheda (carte → Collezione, mazzi → Mazzi, anche con zero mazzi)
export function CollectionRow() {
  const t = useTheme();
  const n = collStats().copies;
  const nd = S.decks.length;
  // 16 dicembre 2026 (Fase 3, scelta dell'utente "Compatta + Galleria"): due capsule basse affiancate al posto dei riquadri
  const Pill = ({ v, l, hint, go }: { v: number; l: string; hint: string; go: () => void }) => (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={v.toLocaleString("it-IT") + " " + l} accessibilityHint={hint} style={({ pressed }) => ({ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: R.btn, borderWidth: 1, borderColor: t.line, backgroundColor: pressed ? t.surface2 : t.surface })}>
      <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 18, fontVariant: ["tabular-nums"] }} numberOfLines={1}>
        {v.toLocaleString("it-IT")}
      </Text>
      <Text style={{ flex: 1, color: t.ink2, fontSize: FS.sm }} numberOfLines={1}>
        {l}
      </Text>
      <ChevronRight color={t.ink2} size={16} />
    </Pressable>
  );
  return (
    <View style={{ marginTop: 14, flexDirection: "row", gap: 8 }}>
      <Pill v={n} l={n === 1 ? "carta" : "carte"} hint="Apre la Collezione" go={() => goTab("coll")} />
      <Pill v={nd} l={nd === 1 ? "mazzo" : "mazzi"} hint="Apre i Mazzi" go={() => goTab("deck")} />
    </View>
  );
}

// anello di avanzamento con la percentuale al centro (Set da completare, stile Galleria)
function Ring({ h, n, color, size = 40 }: { h: number; n: number; color: string; size?: number }) {
  const sw = 3,
    r = (size - sw * 2) / 2,
    C = 2 * Math.PI * r;
  const pc = n ? Math.floor((h / n) * 100) : 0;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "rgba(11,17,32,.62)", alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.18)" strokeWidth={sw} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round" strokeDasharray={[Math.max(2, (C * h) / Math.max(1, n)), C]} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <Text style={{ color: "#f4f7fd", fontFamily: DISPLAY, fontWeight: "700", fontSize: 11 }}>{pc}%</Text>
    </View>
  );
}

// ---- sezione "Ultimi spoiler", carte dalla più recente (tocco = scheda della carta)
export function SpoilerRow({ sp }: { sp: Spoil[] }) {
  const t = useTheme();
  // carta in primo piano (la prima a sinistra): il collegamento in alto porta al suo prodotto (16 novembre 2026,
  // richiesta dell'utente: prima restava quello della prima carta)
  const [k, setK] = useState(0);
  if (!sp.length) return null;
  const list = sp.slice(0, 16);
  const cards = list.map((x) => x.c);
  const W = 132;
  const u = (list[k] || list[0]).u;
  return (
    <>
      <Sec title="Ultimi spoiler" link={u.code + " →"} onLink={() => openUpcoming(u.code)} />
      <Carousel w={W} onIndex={setK}>
        {list.map((x) => {
          const mk = markText(x.c);
          return (
            <Pressable key={x.c.k} onPress={() => openCard(x.c, cards)} accessibilityLabel={x.c.name + " " + x.c.code} style={{ width: W }}>
              <View style={{ width: W, height: Math.round(W / 0.716), borderRadius: 7, overflow: "hidden", backgroundColor: t.surface2 }}>
                <Image source={cardSrc(x.c, W)} placeholder={thumbUrl(x.c)} placeholderContentFit="cover" style={FILL} contentFit="cover" cachePolicy="disk" transition={120} recyclingKey={x.c.k} />
              </View>
              <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.sm, lineHeight: 18, marginTop: 8 }} numberOfLines={1}>
                {x.c.name}
              </Text>
              <Text style={{ color: t.ink2, fontSize: FS.xs, lineHeight: 15 }} numberOfLines={1}>
                {x.c.code}
                {mk ? " " + mk : ""}
              </Text>
            </Pressable>
          );
        })}
      </Carousel>
    </>
  );
}

// ---- "Ultime uscite": recentSets (stessa scelta e stesso ordine di prima), a scorrimento. 13 dicembre 2026 (redesign
// immersivo, richiesta dell'utente dopo la prima prova): copertine verticali con le misure di prima (coverSize), solo il
// titolo è "Ultime uscite" come nel brief; scartati i banner 16:9.
export function Recent({ cw }: { cw: number }) {
  const stats = setStats();
  const list = recentSets(10);
  if (!list.length) return null;
  // copertina (11 novembre 2026, scelta dell'utente tra copertina, quadrato e locandina): formato carta come "Set da
  // completare" (stessi tagli dell'editor), larga come le schede di All'orizzonte, scritte uguali alle altre file
  // misura condivisa con la griglia della pagina Prodotti (coverSize in homeLogic.ts)
  const { w, h } = coverSize(cw);
  return (
    <>
      <Sec title="Ultime uscite" link="Tutte →" onLink={() => goTab("sets")} />
      <Carousel w={w}>
        {list.map((x) => (
          <RecentCover key={x.id} x={x} st={stats[x.id]} w={w} h={h} />
        ))}
      </Carousel>
    </>
  );
}

function RecentCover({ x, st, w, h }: { x: CardSet; st?: { n: number; h: number }; w: number; h: number }) {
  const t = useTheme();
  const isNew = daysTo(x.date) >= -60;
  const has = !!st && st.n > 0;
  const done = has && st!.h === st!.n;
  return (
    <Pressable onPress={() => openSet(x.id, "home")} accessibilityRole="button" accessibilityLabel={x.code + " " + x.name + (isNew ? ", nuovo" : "") + (has ? ": " + st!.h + " su " + st!.n + " carte" : "")} style={{ width: w }}>
      <View style={{ width: w, height: h, borderRadius: R.chip, overflow: "hidden", backgroundColor: "#1a2540" }}>
        <SetArt code={x.code} w={w} h={h} />
        {isNew ? <GlassTag text="NUOVO" color="#4ade80" /> : null}
      </View>
      <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md, lineHeight: 20, marginTop: 8 }} numberOfLines={2}>
        {x.name}
      </Text>
      <Text style={{ color: t.ink2, fontSize: FS.xs, lineHeight: 15 }} numberOfLines={1}>
        {x.code}
      </Text>
      {has ? (
        <View style={{ marginTop: 6 }}>
          <Progress h={st!.h} n={st!.n} height={4} color={done ? t.ok : t.cyan} />
          <Text style={{ color: done ? t.ok : t.ink2, fontSize: 11.5, lineHeight: 16, marginTop: 3, fontVariant: ["tabular-nums"] }}>
            {st!.h} / {st!.n} carte
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// etichetta in vetro sopra le immagini (come quelle di In evidenza)
export function GlassTag({ text, color, inline }: { text: string; color: string; inline?: boolean }) {
  return (
    <View style={{ ...(inline ? { flexShrink: 1 } : { position: "absolute", top: 8, left: 8 }), borderRadius: 6, borderWidth: 1, borderColor: HERO.edge, backgroundColor: HERO.glass, paddingVertical: 3, paddingHorizontal: 6 }}>
      <Text style={{ color, fontFamily: DISPLAY, fontWeight: "600", fontSize: 9.5, lineHeight: 13, letterSpacing: 1.2 }} numberOfLines={1}>{text}</Text>
    </View>
  );
}
// immagine quadrata di un prodotto: taglio dell'editor, poi immagine dentro l'APK, poi banner tagliato (come All'orizzonte;
// usata anche dalle righe di "In arrivo" nella pagina Prodotti)
export function SquareArt({ code }: { code: string }) {
  useHomeArt();
  const cut = artFor(code, "square");
  if (cut)
    return (
      <>
        <CutImg a={cut} />
        <CutLogo code={code} a={cut} />
      </>
    );
  if (HORIZON_ART[code]) return <Image source={HORIZON_ART[code]} style={FILL} contentFit="cover" transition={120} />;
  return <ProdImg code={code} prefer="banner" pos={focusPos(focusOf(code), 1, { left: "50%", top: "35%" })} />;
}

// ---- All'orizzonte: una scheda per prodotto (13 dicembre 2026, scelta dell'utente: toccando il prodotto si apre la sua
// pagina, e ci si arriva solo da qui; prima i prodotti dello stesso giorno stavano in una scheda sola)
// richieste di mostrare la sezione (horizon.ts): la Home ci scorre
export function useHorizon() {
  return useSyncExternalStore(hzSubscribe, hzReq, hzReq);
}
// Home: scorre fino alla posizione indicata (y dentro la sezione), registrata da (tabs)/index.tsx
export const HZ_SCROLL: { to: ((y: number) => void) | null } = { to: null };
// ultima richiesta di "mostra la sezione" già servita (hzReq)
let HZ_DONE = 0;

export function Horizon({ cw }: { cw: number }) {
  const rows = upSorted().slice(0, 20).map((u) => [u]);
  if (!rows.length) return null;
  return <HorizonLine cw={cw} rows={rows} />;
}

// ---- All'orizzonte a linea del tempo (7 novembre 2026, scelta dell'utente tra 4 proposte: si vede l'immagine del prodotto)
type HzInfo = { u: Upcoming; dp: ReturnType<typeof dateParts>; name: string; codes: string; badge: string; day: boolean; go: () => void; label: string };
function hz(r: Upcoming[]): HzInfo {
  const u = r[0];
  const dp = dateParts(u);
  const name = groupName(r.map((x) => x.name));
  const codes = r.map((x) => x.code).join(" + ");
  // pagina del prodotto (le carte svelate, oppure solo la scheda se non ce ne sono ancora)
  const go = () => openUpcoming(u.code);
  return { u, dp, name, codes, badge: upBadge(u), day: u.prec === "day", go, label: (dp ? dp.label : "Data da definire") + ": " + codes + ", " + name };
}
// immagine del prodotto: illustrazione (banner) o confezione, nell'ordine chiesto; poi logo; poi il codice
function ProdImg({ code, prefer, fit = "cover", pos }: { code: string; prefer: "banner" | "pack"; fit?: "cover" | "contain"; pos?: { left: string; top: string } }) {
  const b = bannerUrl(code);
  const pk = packUrl(code);
  const first = prefer === "banner" ? (b ? { src: b, kind: "b" } : pk ? { src: pk, kind: "p" } : null) : pk ? { src: pk, kind: "p" } : b ? { src: b, kind: "b" } : null;
  const lg = !first ? logoUrl(code) : null;
  return (
    <View style={[FILL, { alignItems: "center", justifyContent: "center", backgroundColor: "#1a2540" }]}>
      {first ? (
        first.kind === "b" ? (
          <Image source={first.src} style={FILL} contentFit={fit} contentPosition={(pos as any) || { left: "50%", top: "40%" }} cachePolicy="disk" transition={120} />
        ) : (
          <>
            <Glow id={"pk" + code + prefer} kind="bn" />
            <Image source={first.src} style={{ position: "absolute", top: "8%", bottom: "8%", left: "8%", right: "8%" }} contentFit="contain" cachePolicy="disk" transition={120} />
          </>
        )
      ) : lg ? (
        <>
          <Glow id={"lg" + code + prefer} kind="bn" />
          <Image source={lg} style={{ width: "70%", height: "50%" }} contentFit="contain" cachePolicy="disk" />
        </>
      ) : (
        <Text style={{ color: "#c7d2e8", fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 22 }}>{code}</Text>
      )}
    </View>
  );
}
// in alto una linea con un punto per ogni data (arancione: giorno esatto, azzurro: solo il mese), sotto l'immagine
// quadrata del prodotto (illustrazione, altrimenti confezione, logo o codice), codici, nome e conto alla rovescia
// 13 dicembre 2026 (Fase 1.2, scelte dell'utente): niente calendario né elenco delle uscite; ogni scheda apre la pagina
// del suo prodotto. Una richiesta di mostrare la sezione (vecchi collegamenti) fa scorrere la Home fin qui.
// logo sopra il banner: fra le etichette in alto e il nome in basso (stesse misure nell'editor, LINE_INS)
const HZ_LOGO = { top: 30, bottom: 48 };
function HorizonLine({ cw, rows }: { cw: number; rows: Upcoming[][] }) {
  const t = useTheme();
  useHomeArt();
  const req = useHorizon();
  // 16 dicembre 2026 (Fase 3, scelta dell'utente): banner larghi 16:9 sotto la linea delle date (prima immagine quadrata)
  const w = Math.round(cw * 0.78);
  const bh = Math.round((w * 9) / 16);
  useEffect(() => {
    if (req <= HZ_DONE) return;
    const tm = setTimeout(() => {
      if (req <= HZ_DONE || !HZ_SCROLL.to) return;
      HZ_DONE = req;
      HZ_SCROLL.to(0);
    }, 80);
    return () => clearTimeout(tm);
  }, [req]);
  return (
    <View collapsable={false}>
      <Sec title="All’orizzonte" />
      <Carousel w={w}>
        {rows.map((r, k) => {
          const i = hz(r);
          // taglio proprio del banner (editor, "All'orizzonte"); senza, quello della pagina del prodotto o il vecchio quadrato
          const ln = artFor(i.u.code, "line");
          const cut = ln || artFor(i.u.code, "prod") || artFor(i.u.code, "square");
          return (
            <Pressable key={i.u.code} onPress={i.go} accessibilityRole="button" accessibilityLabel={i.label} style={{ width: w }}>
              <View style={{ height: 22, justifyContent: "center", marginBottom: 8 }}>
                <View style={{ position: "absolute", left: k === 0 ? 6 : -GAP, right: -GAP, height: 2, backgroundColor: t.line }} />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: t.bg, backgroundColor: i.day ? t.accent : t.cyan }} />
                  <View style={{ paddingHorizontal: 5, borderRadius: 4, backgroundColor: t.bg }}>
                    <Text style={{ color: i.day ? t.accent : t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 0.6 }} numberOfLines={1}>
                      {i.dp ? i.dp.big + " " + i.dp.small : "DA DEFINIRE"}
                    </Text>
                  </View>
                </View>
              </View>
              <View style={{ width: w, height: bh, borderRadius: 12, overflow: "hidden", backgroundColor: "#1a2540" }}>
                {cut ? (
                  <CutImg a={cut} size={{ w, h: bh }} />
                ) : HORIZON_ART[i.u.code] ? (
                  <Image source={HORIZON_ART[i.u.code]} style={FILL} contentFit="cover" transition={120} />
                ) : (
                  <ProdImg code={i.u.code} prefer="banner" pos={focusPos(focusOf(i.u.code), w / bh, { left: "50%", top: "35%" })} />
                )}
                <View pointerEvents="none" style={[FILL, { backgroundImage: "linear-gradient(to bottom, rgba(11,17,32,.1) 20%, rgba(11,17,32,.93) 80%)" } as any]} />
                {ln ? <CutLogo code={i.u.code} a={ln} top={HZ_LOGO.top} bottom={HZ_LOGO.bottom} /> : null}
                <View style={{ position: "absolute", top: 8, left: 8, right: 8, flexDirection: "row", justifyContent: "space-between", gap: 6 }}>
                  <GlassTag text={i.codes} color={HERO.ink} inline />
                  <GlassTag text={i.badge.toUpperCase()} color={t.cyan} inline />
                </View>
                <View style={{ position: "absolute", left: 12, right: 12, bottom: 10 }}>
                  <Text style={{ color: t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 10.5, letterSpacing: 1 }} numberOfLines={1}>
                    {(i.u.kind || TYPES[typeOf(i.u.code)] || "").toUpperCase()}
                  </Text>
                  <Text style={{ color: HERO.title, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 17, lineHeight: 20 }} numberOfLines={2}>
                    {i.name}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </Carousel>
    </View>
  );
}

// ---- set da completare: tutti quelli iniziati e incompleti, dal più vicino al completamento
// ritaglio dell'illustrazione del prodotto; senza: confezione, logo o codice
// sec "tile" = griglia della pagina Prodotti, "goal" = Set da completare: il loro taglio dell'editor, altrimenti quello delle copertine
export function SetArt({ code, w, h, r = 9, sec = "cover" }: { code: string; w: number; h: number; r?: number; sec?: "cover" | "goal" | "tile" }) {
  const t = useTheme();
  useHomeArt();
  // taglio scelto nell'editor dell'app (homeArt.tsx), poi la copertina verticale dentro l'APK (covers.ts), poi il banner
  const cut = (sec !== "cover" ? artFor(code, sec) : null) || artFor(code, "cover");
  const cv = !cut ? COVERS[code] : undefined;
  const b = !cut && !cv ? bannerUrl(code) : null;
  const pk = !cut && !cv && !b ? packUrl(code) : null;
  const lg = !cut && !cv && !b && !pk ? logoUrl(code) : null;
  return (
    <View style={{ width: w, height: h, borderRadius: r, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: cut || cv || b ? "#1a2540" : t.surface2 }}>
      {cut ? (
        <>
          <CutImg a={cut} size={{ w, h }} />
          <CutLogo code={code} a={cut} />
        </>
      ) : cv ? (
        <Image source={cv} style={FILL} contentFit="cover" contentPosition={{ left: "50%", top: "50%" }} transition={120} />
      ) : b ? (
        <Image source={b} style={FILL} contentFit="cover" contentPosition={focusPos(focusOf(code), w / h, { left: "58%", top: "50%" }) as any} cachePolicy="disk" transition={120} />
      ) : pk ? (
        <Image source={pk} style={{ width: "92%", height: "92%" }} contentFit="contain" cachePolicy="disk" />
      ) : lg ? (
        <Image source={lg} style={{ width: "90%", height: "60%" }} contentFit="contain" cachePolicy="disk" />
      ) : (
        <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 14 }}>{code}</Text>
      )}
    </View>
  );
}

// nessuna carta nella collezione: invito a cominciare (stesso testo della Collezione vuota)
function StartCollection() {
  const t = useTheme();
  return (
    <>
      <Sec title="Inizia la collezione" />
      <View style={{ gap: 12, padding: 13, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: t.cyanSoft }}>
            <Icon name="coll" color={t.cyan} size={22} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16, lineHeight: 20 }}>La prima carta inizia da qui</Text>
            <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 18, marginTop: 2 }}>Cerca una carta o apri un prodotto e tocca + per segnare le copie che hai.</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn label="Cerca carte" pri height={44} fs={13.6} onPress={goSearch} style={{ flex: 1, paddingHorizontal: 10 }} />
          <Btn label="Prodotti" height={44} fs={13.6} onPress={() => goTab("sets")} style={{ flex: 1, paddingHorizontal: 10 }} />
        </View>
      </View>
    </>
  );
}

// 16 dicembre 2026 (Fase 3, scelta dell'utente "Galleria"): copertine verticali come Ultime uscite, con l'anello della
// percentuale; sotto nome (fino a due righe) e carte mancanti nel colore del set. Tocco = solo le carte mancanti.
function GoalCard({ g, st, w, h }: { g: CardSet; st: { n: number; h: number }; w: number; h: number }) {
  const t = useTheme();
  const miss = st.n - st.h;
  const missTxt = miss === 1 ? "manca 1" : "mancano " + miss;
  const col = heroTint(g.code).accent;
  const go = () => openSet(g.id, "home", true);
  return (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={g.code + " " + g.name + ": " + st.h + " su " + st.n + ", " + missTxt} style={{ width: w }}>
      <View style={{ width: w, height: h, borderRadius: R.chip, overflow: "hidden", backgroundColor: "#1a2540" }}>
        <SetArt code={g.code} w={w} h={h} sec="goal" />
        <View pointerEvents="none" style={[FILL, { backgroundImage: "linear-gradient(to bottom, rgba(11,17,32,0) 55%, rgba(11,17,32,.9) 100%)" } as any]} />
        <GlassTag text={g.code} color={HERO.ink} />
        <View style={{ position: "absolute", right: 8, bottom: 8 }}>
          <Ring h={st.h} n={st.n} color={col} />
        </View>
      </View>
      <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md, lineHeight: 20, marginTop: 8 }} numberOfLines={2}>
        {g.name}
      </Text>
      <Text style={{ color: t.ink2, fontSize: 12, lineHeight: 16, marginTop: 2, fontVariant: ["tabular-nums"] }} numberOfLines={1}>
        {st.h} / {st.n} · <Text style={{ color: col, fontWeight: "600" }}>{missTxt}</Text>
      </Text>
    </Pressable>
  );
}

export function GoalModule({ cw }: { cw: number }) {
  if (!Object.keys(S.qty).length) return <StartCollection />;
  const stats = setStats();
  const list = goals(SETS, stats, (s) => !soonSet(s)).slice(0, 12);
  // nessun set iniziato e incompleto: niente sezione (e niente titolo)
  if (!list.length) return null;
  const { w, h } = coverSize(cw);
  return (
    <>
      <Sec title="Set da completare" link="Collezione →" onLink={() => goTab("coll")} />
      <Carousel w={w}>
        {list.map((g) => (
          <GoalCard key={g.id} g={g} st={stats[g.id]} w={w} h={h} />
        ))}
      </Carousel>
    </>
  );
}

// ---- mazzi: dal più recente (il primo è quello di DeckResume), più "Nuovo mazzo" in fondo
// 16 dicembre 2026 (Fase 3, scelta dell'utente "Galleria"): tre carte del mazzo a ventaglio, stato, nome, cosa manca e
// una barra a blocchi (10 blocchi da 5 carte per il mazzo, 5 per i Digi-Egg)
const lvOf = (c: Card) => parseInt(String(c.lv || "").replace(/\D/g, ""), 10) || 0;
function fanCards(d: Deck): Card[] {
  const cv = deckCover(d);
  const rest = Object.keys(d.cards)
    .map((k) => BYKEY[k])
    .filter((c): c is Card => !!c && (!cv || c.k !== cv.k))
    .sort((a, b) => lvOf(b) * 10 + (d.cards[b.k] || 0) - (lvOf(a) * 10 + (d.cards[a.k] || 0)));
  return (cv ? [cv] : []).concat(rest).slice(0, 3);
}
function DeckCard({ d, w }: { d: Deck; w: number }) {
  const t = useTheme();
  const s = deckStats(d);
  const [k, label] = deckState(s);
  const fan = fanCards(d);
  const mm = Math.max(0, 50 - s.main),
    me = Math.max(0, 5 - s.egg);
  const need = mm || me ? "Mancano " + [mm ? mm + (mm === 1 ? " carta" : " carte") : "", me ? me + " Digi-Egg" : ""].filter(Boolean).join(" e ") : "Mazzo al completo";
  const H = 206;
  const card = (c: Card | undefined, st: object, cw: number) => (
    <View style={[{ position: "absolute", width: cw, height: Math.round(cw * 1.39), borderRadius: 6, overflow: "hidden", backgroundColor: t.surface2, alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgba(0,0,0,.5)" } as any, st]}>
      {c ? <Image source={cardSrc(c, cw)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={FILL} contentFit="cover" cachePolicy="disk" recyclingKey={c.k} /> : <Icon name="deck" color={t.ink2} size={20} />}
    </View>
  );
  return (
    <Pressable onPress={() => openDeck(d.id)} accessibilityRole="button" accessibilityLabel={"Riprendi il mazzo " + d.name + ": principale " + s.main + " su 50, Digi-Egg " + s.egg + " su 5, " + label} style={{ width: w, height: H, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, overflow: "hidden" }}>
      <View style={{ position: "absolute", left: 8, top: 22, width: 140, height: 140 }}>
        {fan.length > 2 ? card(fan[2], { left: 0, top: 14, transform: [{ rotate: "-12deg" }] }, 72) : null}
        {fan.length > 1 ? card(fan[1], { left: 52, top: 14, transform: [{ rotate: "10deg" }] }, 72) : null}
        {card(fan[0], { left: 22, top: 0 }, 88)}
      </View>
      <View style={{ position: "absolute", left: 158, right: 12, top: 14 }}>
        <DBadge k={k} label={label} />
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 19, lineHeight: 23, marginTop: 8 }} numberOfLines={2}>
          {d.name}
        </Text>
        <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 17, marginTop: 4 }} numberOfLines={2}>
          {need}
        </Text>
      </View>
      <View style={{ position: "absolute", left: 12, right: 12, bottom: 12 }}>
        <View style={{ flexDirection: "row", gap: 3 }}>
          {Array.from({ length: 10 }, (_, b) => {
            const f = Math.max(0, Math.min(1, (s.main - b * 5) / 5));
            return (
              <View key={b} style={{ flex: 1, height: 6, borderRadius: 2, overflow: "hidden", backgroundColor: t.line }}>
                <View style={{ width: f * 100 + "%", height: "100%", backgroundColor: t.accent } as any} />
              </View>
            );
          })}
          <View style={{ width: 8 }} />
          {Array.from({ length: 5 }, (_, b) => (
            <View key={"e" + b} style={{ width: 9, height: 6, borderRadius: 2, backgroundColor: b < s.egg ? t.accent : t.line }} />
          ))}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
          <Text style={{ color: t.ink2, fontSize: 11.5, fontVariant: ["tabular-nums"] }}>Mazzo {s.main} / 50</Text>
          <Text style={{ color: t.ink2, fontSize: 11.5, fontVariant: ["tabular-nums"] }}>Digi-Egg {s.egg} / 5</Text>
        </View>
      </View>
    </Pressable>
  );
}

function NewDeckCard({ w, first }: { w: number; first?: boolean }) {
  const t = useTheme();
  if (!first)
    return (
      <Pressable onPress={() => openDeck(newDeck("Nuovo mazzo " + (S.decks.length + 1)).id)} accessibilityRole="button" accessibilityLabel="Nuovo mazzo" style={{ width: 120, height: 206, alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: t.line }}>
        <Svg width={26} height={26} viewBox="0 0 24 24">
          <Path d={ICO_PLUS} stroke={t.cyan} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </Svg>
        <Text style={{ color: t.ink2, fontSize: 13 }}>Nuovo mazzo</Text>
      </Pressable>
    );
  return (
    <Pressable onPress={() => openDeck(newDeck("Nuovo mazzo " + (S.decks.length + 1)).id)} accessibilityRole="button" accessibilityLabel="Crea il tuo primo mazzo" style={{ width: w, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
      <View style={{ width: 46, height: 64, alignItems: "center", justifyContent: "center", borderRadius: 6, borderWidth: 1.5, borderStyle: "dashed", borderColor: t.line }}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d={ICO_PLUS} stroke={t.accent} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </Svg>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16, lineHeight: 21 }}>Il tuo primo mazzo</Text>
        <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 17, marginTop: 2 }}>Regole e lista ban vengono controllate mentre lo componi.</Text>
      </View>
      <Arrow color={t.accent} size={18} />
    </Pressable>
  );
}

export function DeckModule({ cw }: { cw: number }) {
  const decks = S.decks.slice().sort((a, b) => (b.upd || 0) - (a.upd || 0));
  if (!decks.length)
    return (
      <>
        <Sec title="Deckbuilding" link="I tuoi mazzi →" onLink={() => goTab("deck")} />
        <NewDeckCard w={cw} first />
      </>
    );
  const w = Math.min(cw - 30, 340);
  return (
    <>
      <Sec title="Riprendi il mazzo" link="I tuoi mazzi →" onLink={() => goTab("deck")} />
      <Carousel w={w}>
        {decks
          .slice(0, 10)
          .map((d) => <DeckCard key={d.id} d={d} w={w} />)
          .concat(<NewDeckCard key="nuovo" w={w} />)}
      </Carousel>
    </>
  );
}

// ---- "Soglia raggiunta" (12 dicembre 2026, Fase 2): preferite che non hai con un avviso di prezzo e la quotazione più
// bassa (Cardmarket o CardTrader) minore o uguale alla soglia salvata. Nessun "prezzo sceso": una quotazione sola non
// lo dimostra. Tocco = scheda della stampa. Senza voci la sezione non compare.
export type Hit = { key: string; limit: number; price: number | null; owned: boolean; c: Card };
export function alertHits(): Hit[] {
  const out: Hit[] = [];
  for (const k of Object.keys(S.fav.a)) {
    const c = BYKEY[k];
    if (!c || !S.fav.f[k]) continue;
    out.push({ key: k, limit: S.fav.a[k], price: bestVal(c), owned: owned(c) > 0, c });
  }
  return thresholdHits(out);
}
// 16 dicembre 2026 (Fase 3, scelta dell'utente "Galleria"): la carta intera con negozio e prezzo sopra, sotto nome e soglia
function AlertCard({ h, w, list }: { h: Hit; w: number; list: Card[] }) {
  const t = useTheme();
  const c = h.c;
  const cm = cmVal(c),
    ct = ctVal(c);
  const shop = cm != null && cm === h.price ? "cm" : ct != null && ct === h.price ? "ct" : null;
  const ih = Math.round(w / 0.716);
  return (
    <Pressable
      onPress={() => openCard(c, list)}
      accessibilityRole="button"
      accessibilityLabel={"Soglia raggiunta: " + c.name + ", " + c.code + ". Quotazione " + eurN(h.price!) + " euro, soglia " + eurN(h.limit) + " euro. Apre la scheda"}
      style={{ width: w }}
    >
      <View style={{ width: w, height: ih, borderRadius: 7, overflow: "hidden", backgroundColor: t.surface2 }}>
        <Image source={cardSrc(c, w)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={FILL} contentFit="cover" cachePolicy="disk" recyclingKey={c.k} />
        <View style={{ position: "absolute", left: 6, right: 6, bottom: 6, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, backgroundColor: "rgba(11,17,32,.85)" }}>
          {shop === "cm" ? <CmMark size={14} /> : shop === "ct" ? <CtMark size={14} /> : null}
          <Text style={{ color: t.accent, fontFamily: DISPLAY, fontWeight: "700", fontSize: 15, fontVariant: ["tabular-nums"] }} numberOfLines={1}>
            {eurN(h.price!) + " €"}
          </Text>
        </View>
      </View>
      <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.sm, lineHeight: 18, marginTop: 8 }} numberOfLines={2}>
        {c.name}
      </Text>
      <Text style={{ color: t.ink2, fontSize: FS.xs, lineHeight: 15, fontVariant: ["tabular-nums"] }} numberOfLines={1}>
        {"soglia " + eurN(h.limit) + " € · "}
        <Text style={{ color: t.ok }}>sotto</Text>
      </Text>
    </Pressable>
  );
}
export function AlertModule({ cw }: { cw: number }) {
  usePrices(); // ridisegna quando arrivano prezzi nuovi
  const hits = alertHits();
  if (!hits.length) return null;
  const list = hits.map((h) => h.c);
  const w = 132;
  return (
    <>
      <Sec title="Soglia raggiunta" />
      <Carousel w={w}>
        {hits.slice(0, 12).map((h) => (
          <AlertCard key={h.key} h={h} w={w} list={list} />
        ))}
      </Carousel>
    </>
  );
}

export { spoilers };
