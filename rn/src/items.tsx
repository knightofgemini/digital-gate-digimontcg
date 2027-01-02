// Elementi degli elenchi di carte (ricerca, prodotto, collezione) come nell'app attuale sul telefono:
// griglia a immagini (.tile: carta, barretta dei colori, nome, tipo · livello e numero · rarità con il cuore, −/+ e prezzi).
// Dal 13 dicembre 2026 (Fase 1.2) la vista a elenco non c'è più. Pulsanti − e + nel riquadro unico: tenendo premuto ±4 (e altre 4 continuando a tenere);
// toccando il numero si scrive quante copie.
import { tx, loc } from "./i18n";
import { ReactNode, memo, useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Linking, Pressable, View, useWindowDimensions } from "react-native";
import { DISPLAY, Text, TextInput } from "./Text";
import Svg, { Path, Rect } from "react-native-svg";
import { Image } from "expo-image";
import { costText } from "./alyCost";
import { ALYPACKS, Card, Fmt, alyExcl, alyNum, fullUrl, isAce, thumbUrl } from "./data";
import { ScrollView } from "react-native";
import { openCard } from "./nav";
import { cmCovered, cmOf, cmUrl, ctCovered, ctOf, ctUrl, eurN, usePrices } from "./prices";
import { favSet, isFav, owned, setQty, useStore } from "./store";
import { FS, R, useTheme } from "./theme";
import { ColorBand } from "./ui";
import { GridName, useGridNames, type GridNames } from "./GridNames";
import { useBar } from "./chrome";
import { CmMark, CtMark } from "./shops";
import { BOTTOM_PAD } from "./BottomBar";
import { favToast } from "./toast";

const HOLD = 550;

// −, numero e + in un unico riquadro (body.mob .qty); fill = su tutta la larghezza (griglia); big = barra della scheda carta
// mazzo: plus = "dim" (+ spento: carta al massimo o altro limite, il tocco mostra il motivo con onBlocked), "max" (limitata già
// nel mazzo: al posto del + la scritta MAX), "lock" (bandita: lucchetti, numero sostituito da numText in rosso)
export function QtyControl({ c, value, onSet, plusOff, big, fill, plus, onBlocked, numText, size }: { c?: Card; value?: number; onSet?: (v: number) => void; plusOff?: boolean; big?: boolean; fill?: boolean; plus?: "dim" | "max" | "lock"; onBlocked?: () => void; numText?: string; size?: number }) {
  const t = useTheme();
  useStore();
  const n = value != null ? value : c ? owned(c) : 0;
  const set = onSet || ((v: number) => c && setQty(c, v));
  // sempre la versione aggiornata (il timer del "tieni premuto" altrimenti userebbe quella di quando si è iniziato a premere)
  const setRef = useRef(set);
  setRef.current = set;
  const [edit, setEdit] = useState(false);
  const [txt, setTxt] = useState("");
  const [pop, setPop] = useState<{ s: string; right: boolean } | null>(null);
  const timer = useRef<any>(null);
  const held = useRef(false);
  const cur = useRef(n);
  cur.current = n;
  const tot = useRef(0);
  const sz = size || (big ? 42 : 40);
  // se il contatore sparisce mentre si preme (es. la carta esce dalla Wishlist appena posseduta) il timer si ferma:
  // prima continuava da solo aggiungendo copie fino a 999
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
      clearTimeout(timer.current);
    },
    []
  );
  const committed = useRef(false);
  function commit() {
    if (committed.current) return;
    committed.current = true;
    const v = parseInt(txt, 10);
    if (!isNaN(v) && v !== n) set(Math.max(0, Math.min(999, v)));
    setEdit(false);
  }

  function start(sign: number) {
    clearTimeout(timer.current);
    held.current = false;
    tot.current = 0;
    timer.current = setTimeout(function tick() {
      if (!alive.current) return;
      held.current = true;
      const k = sign > 0 ? 4 : Math.min(4, cur.current);
      if (!k) return;
      tot.current += k;
      cur.current = cur.current + sign * k;
      setRef.current(cur.current);
      setPop({ s: (sign > 0 ? "+" : "−") + tot.current, right: sign > 0 });
      timer.current = setTimeout(tick, HOLD / 2);
    }, HOLD);
  }
  function stop() {
    clearTimeout(timer.current);
    if (held.current) setTimeout(() => alive.current && setPop(null), 800);
  }
  const lockIco = (
    <Svg width={15} height={15} viewBox="0 0 24 24">
      <Rect x={5} y={11} width={14} height={10} rx={2} stroke={t.ink2} strokeWidth={2.2} fill="none" />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" stroke={t.ink2} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
  const btn = (label: string, isPlus: boolean, onPress: () => void, sign: number, full?: boolean, mode?: "dim" | "max" | "lock") => {
    const lock = mode === "lock";
    const dim = full || mode === "dim" || mode === "max";
    const on = isPlus && !dim && !lock;
    return (
      <Pressable
        onPress={() => {
          clearTimeout(timer.current);
          if (held.current) {
            held.current = false;
            return;
          }
          if (lock) return;
          if (isPlus && (mode === "dim" || mode === "max")) return onBlocked && onBlocked();
          onPress();
        }}
        onPressIn={() => !full && !mode && start(sign)}
        onPressOut={stop}
        disabled={full || lock}
        accessibilityLabel={lock ? tx("Carta bandita") : isPlus ? tx("Una in più (tieni premuto per aggiungerne 4)") : tx("Una in meno (tieni premuto per toglierne 4)")}
        style={{ width: sz, height: sz, borderRadius: sz < 38 ? 10 : 11, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accent : "transparent", opacity: lock ? 0.6 : dim ? 0.35 : 1 }}
      >
        {lock ? lockIco : mode === "max" ? <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 9.6 }}>MAX</Text> : <Text style={{ color: on ? t.accentInk : t.ink, fontSize: 17.6, lineHeight: 20 }}>{label}</Text>}
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: fill ? "space-between" : undefined, alignSelf: fill ? "stretch" : undefined, gap: 8 }}>
      {/* niente contenitore intorno a − numero + (28 novembre 2026, richiesta dell'utente) */}
      {btn("−", false, () => n > 0 && set(n - 1), -1, false, plus === "lock" && !n ? "lock" : undefined)}
      {numText ? (
        <Text style={{ color: "#ff5a5f", fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.5, letterSpacing: 0.5, textTransform: "uppercase", paddingHorizontal: 2 }}>{numText}</Text>
      ) : edit ? (
        <TextInput
          autoFocus
          value={txt}
          onChangeText={(v) => setTxt(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          maxLength={3}
          selectTextOnFocus
          onBlur={commit}
          onSubmitEditing={commit}
          style={{ width: 34, textAlign: "center", color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 15, borderBottomWidth: 2, borderColor: t.accent, paddingVertical: 2 }}
        />
      ) : (
        <Pressable
          onPress={() => {
            if (plusOff) return;
            committed.current = false;
            setTxt(String(n));
            setEdit(true);
          }}
          accessibilityLabel={tx("Scrivi il numero di copie")}
          hitSlop={4}
        >
          <Text style={{ minWidth: 22, textAlign: "center", color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 15, fontVariant: ["tabular-nums"] }}>{n}</Text>
        </Pressable>
      )}
      {btn("+", true, () => set(n + 1), 1, plusOff, plus)}
      {pop ? (
        <View pointerEvents="none" style={{ position: "absolute", [pop.right ? "right" : "left"]: 3, top: -30, minWidth: sz, alignItems: "center", backgroundColor: t.ink, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ color: t.bg, fontFamily: DISPLAY, fontWeight: "700", fontSize: 13 }}>{pop.s}</Text>
        </View>
      ) : null}
    </View>
  );
}

const HEART = "M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.6 4.5 7.1 4.5c2.1 0 3.6 1.1 4.9 2.8 1.3-1.7 2.8-2.8 4.9-2.8 3.5 0 5.6 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z";
export function Heart({ on, size = 22, color, onColor }: { on: boolean; size?: number; color: string; onColor?: string }) {
  const c = on ? onColor || color : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={HEART} fill={on ? c : "none"} stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}
// cuore delle preferite (.favb): grigio, arancione pieno se preferita; dopo il tocco l'avviso con "Liste e avviso"
// tile: area di tocco 48×48 dp nella griglia (accanto ai dati, sotto il nome), cuore allineato al bordo destro della carta
export function FavButton({ c, size = 24, onToggled, box, tile }: { c: Card; size?: number; onToggled?: (on: boolean) => void; box?: boolean; tile?: boolean }) {
  const t = useTheme();
  useStore();
  const on = isFav(c);
  return (
    <Pressable
      hitSlop={box || tile ? 0 : 8}
      onPress={() => {
        favSet(c, !on);
        favToast(c, !on);
        onToggled && onToggled(!on);
      }}
      accessibilityRole="button"
      accessibilityLabel={on ? tx("Togli dalle preferite") : tx("Aggiungi alle preferite")}
      accessibilityState={{ selected: on }}
      style={tile ? { width: 48, height: 48, alignItems: "flex-end", justifyContent: "center", paddingRight: 1 } : box ? { width: 40, height: 34, marginVertical: -4, marginRight: 4, alignItems: "center", justifyContent: "center" } : undefined}
    >
      <Heart on={on} size={size} color={on ? t.accent : t.ink2} />
    </Pressable>
  );
}
export function ListsIcon({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 6h11M9 12h11M9 18h7" stroke={color} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

// riga "numero · rarità" con ★, ★★ o SP come stampati sulla carta (testo semplice, per le righe del mazzo)
export function rarLine(c: Card) {
  const r = (c.rar || "").trim();
  const mk = c.suf ? (c.mark === "SP" ? "SP " : c.mark === 2 ? "★★ " : c.mark === 1 ? "★ " : "") : "";
  return c.code + (r || mk ? " · " + mk + r : "");
}
// segno ★ / ★★ / SP (.st1, .st2, .spb)
export function Mark({ c, size }: { c: Card; size: number }) {
  const t = useTheme();
  if (!c.suf || !c.mark) return null;
  if (c.mark === "SP")
    return (
      <Text style={{ fontSize: size * 0.6, fontWeight: "700", color: t.bg, backgroundColor: t.ink2 }}>
        {" SP "}
        <Text style={{ fontSize: size, color: t.ink2, backgroundColor: "transparent" }}> </Text>
      </Text>
    );
  return <Text style={{ fontSize: size * (c.mark === 2 ? 0.74 : 0.8) }}>{c.mark === 2 ? "★★ " : "★ "}</Text>;
}
// righe brevi: 1) tipo · livello  2) numero · rarità
// lines: righe per ciascuna delle due (griglia: 2, così a larghezza stretta i dati vanno a capo invece di tagliarsi)
export function ListLines({ c, lines = 1, aly }: { c: Card; lines?: number; aly?: boolean }) {
  const t = useTheme();
  const r = (c.rar || "").trim();
  return (
    <>
      {/* "·" legato alla parola prima (spazio non separabile): andando a capo resta in fondo alla riga, mai all'inizio */}
      <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 18 }} numberOfLines={lines}>
        {[c.ct, c.lv].filter(Boolean).join("\u00a0· ")}
      </Text>
      <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 18 }} numberOfLines={lines}>
        {aly ? alyNum(c) : c.code}
        {r || (c.suf && c.mark) ? "\u00a0· " : ""}
        <Mark c={c} size={12.8} />
        {r}
      </Text>
      {aly ? (
        <Text style={{ color: t.cyan, fontSize: 12.8, lineHeight: 18, fontWeight: "600", fontVariant: ["tabular-nums"] }} numberOfLines={1}>
          {costText(c)}
        </Text>
      ) : null}
    </>
  );
}

const eurC = (v: number) => (v >= 100 ? Math.round(v).toLocaleString(loc()) : eurN(v));
const open = (u: string | null) => u && Linking.openURL(u);

// riga prezzo compatta (.pline): logo · valore · MIN/TR; toccandola si apre il negozio
function PLine({ shop, c, ghost }: { shop: "cm" | "ct"; c: Card; ghost?: boolean }) {
  const t = useTheme();
  // riga vuota della stessa altezza (Fase 1.1 del redesign): tiene allineati prezzi e contatori tra carte vicine
  if (ghost)
    return (
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={{ opacity: 0, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 5, paddingHorizontal: 8 }}>
        <CmMark />
        <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 14 }}> </Text>
        <View style={{ width: 31, paddingVertical: 2, borderWidth: 1, borderColor: "transparent" }}>
          <Text style={{ fontFamily: DISPLAY, fontWeight: "700", fontSize: 9.3, lineHeight: 10 }}> </Text>
        </View>
      </View>
    );
  let v: number | null = null,
    tag = "";
  if (shop === "cm") {
    const p = cmOf(c);
    if (p && p[1] != null) (v = p[1]), (tag = "MIN");
    else if (p && p[0] != null) (v = p[0]), (tag = "TR");
  } else {
    const p = ctOf(c);
    if (p && p[0] != null) (v = p[0]), (tag = "MIN");
  }
  return (
    <Pressable onPress={() => open(shop === "cm" ? cmUrl(c) : ctUrl(c))} accessibilityLabel={shop === "cm" ? tx("Apri la carta su Cardmarket") : tx("Apri la carta su CardTrader")} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, backgroundColor: t.surface2 }}>
      {shop === "cm" ? <CmMark /> : <CtMark />}
      <Text style={{ flex: 1, textAlign: "center", color: v == null ? t.ink2 : t.ink, fontWeight: v == null ? "500" : "600", fontSize: 12.5, lineHeight: 14, fontVariant: ["tabular-nums"] }} numberOfLines={1}>
        {v == null ? tx("N/D") : eurC(v) + " €"}
      </Text>
      <View style={{ width: 31, paddingVertical: 2, borderWidth: 1, borderColor: tag ? t.line : "transparent", borderRadius: 4, alignItems: "center" }}>
        <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 9.3, lineHeight: 10, letterSpacing: 0.5 }}>{tag || " "}</Text>
      </View>
    </Pressable>
  );
}
const shopRows = (c?: Card) => (c ? (cmCovered(c) ? 1 : 0) + (ctCovered(c) ? 1 : 0) : 0);
// peer = carta accanto nella stessa riga della griglia: il riquadro dei prezzi è alto quanto il più alto dei due
// (righe vuote al posto dei negozi che mancano), così contatori e prezzi restano allineati anche senza prezzi
export function PriceLines({ c, peer }: { c: Card; peer?: Card }) {
  usePrices();
  const cm = cmCovered(c),
    ct = ctCovered(c);
  const rows = Math.max(shopRows(c), shopRows(peer));
  if (!rows) return null;
  const ghosts = rows - shopRows(c);
  return (
    <View style={{ gap: 4 }}>
      {cm ? <PLine shop="cm" c={c} /> : null}
      {ct ? <PLine shop="ct" c={c} /> : null}
      {ghosts > 0 ? <PLine shop="cm" c={c} ghost /> : null}
      {ghosts > 1 ? <PLine shop="cm" c={c} ghost /> : null}
    </View>
  );
}

// vista a immagini (.tile). 28 novembre 2026 (ritocco grafico "Carta protagonista"): niente riquadro intorno, la carta
// in primo piano; sotto i colori, nome, dati, copie e prezzi come prima.
// 12 dicembre 2026 (Fase 1 della rifinitura): il cuore non copre più l'illustrazione (nascondeva i DP in alto a destra):
// sta a destra dei dati, sotto il nome che resta su tutta la larghezza; area di tocco 48 dp separata da copie e prezzi.
// Con i controlli del mazzo (qty) il cuore resta nascosto, senza spazio vuoto.
// 13 dicembre 2026 (Fase 1.1 del redesign immersivo): contatore e prezzi stanno in un blocco spinto in fondo alla cella
// (le due celle di una riga hanno la stessa altezza) e il blocco dei prezzi è alto quanto quello della carta accanto
// (peer): nomi su due righe, dati che vanno a capo o prezzi mancanti non spostano più i contatori tra carte vicine.
// own (16 dicembre 2026, Fase 3, "Tutte / Possedute"): le carte senza copie diventano grigie e sbiadite
export const GridTile = memo(function GridTile({ c, list, width, extra, qty, deck, onOpen, names, peer, own, aly }: { aly?: boolean; names?: GridNames; c: Card; list: Card[]; width: number; extra?: ReactNode; qty?: ReactNode; deck?: string; onOpen?: () => void; peer?: Card; own?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => (onOpen && onOpen(), openCard(c, list, deck))} style={{ width, gap: 5 }}>
      {own ? (
        <OwnImage c={c} />
      ) : (
        <Image source={fullUrl(c)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={{ width: "100%", aspectRatio: 5 / 7, borderRadius: R.btn, backgroundColor: t.surface2 }} contentFit="cover" cachePolicy="disk" transition={120} recyclingKey={c.k} />
      )}
      <ColorBand colors={c.colors} height={4} />
      <GridName names={names} id={c.k} text={c.name} width={width} ace={isAce(c)} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <ListLines c={c} lines={qty ? 1 : 2} aly={aly} />
        </View>
        {qty || aly ? null : <FavButton c={c} size={22} tile />}
      </View>
      <View style={{ marginTop: "auto", paddingTop: 2, gap: 5 }}>
        <View style={{ alignItems: "stretch" }}>{qty ?? (aly ? null : <QtyControl c={c} fill />)}</View>
        {qty || aly ? null : <PriceLines c={c} peer={peer} />}
        {extra}
      </View>
    </Pressable>
  );
});

// immagine della griglia in modalità "Possedute": grigia e sbiadita se non ne hai copie, a colori con "×N" se ne hai
function OwnImage({ c }: { c: Card }) {
  const t = useTheme();
  useStore();
  const n = owned(c);
  return (
    <View style={{ width: "100%", aspectRatio: 5 / 7 }}>
      <Image source={fullUrl(c)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={[{ width: "100%", height: "100%", borderRadius: R.btn, backgroundColor: t.surface2 }, n ? null : ({ opacity: 0.38, filter: [{ grayscale: 1 }] } as any)]} contentFit="cover" cachePolicy="disk" transition={120} recyclingKey={c.k} />
      {n ? (
        <View style={{ position: "absolute", top: 6, right: 6, borderRadius: R.chip, backgroundColor: "rgba(11,17,32,.82)", paddingVertical: 2, paddingHorizontal: 7 }}>
          <Text style={{ color: "#4ade80", fontFamily: DISPLAY, fontWeight: "700", fontSize: 12 }}>×{n}</Text>
        </View>
      ) : null}
    </View>
  );
}

// "Tutte / Possedute" (16 dicembre 2026, Fase 3): stesso aspetto della scelta "Per anno | Per tipo", a destra
export function OwnToggle({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", borderWidth: 1, borderColor: t.line, borderRadius: 10, overflow: "hidden" }}>
      {([[false, tx("Tutte")], [true, tx("Possedute")]] as [boolean, string][]).map(([v, lab]) => (
        <Pressable key={lab} onPress={() => set(v)} accessibilityRole="button" accessibilityState={{ selected: on === v }} style={{ paddingVertical: 8, paddingHorizontal: 12, backgroundColor: on === v ? t.surface : "transparent" }}>
          <Text style={{ color: on === v ? t.ink : t.ink2, fontSize: 13, fontWeight: "600" }}>{lab}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// formato delle carte o dei mazzi (gennaio 2027): cartaceo o Digimon Alysion
export function FmtTabs({ f, set }: { f: Fmt; set: (f: Fmt) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 3, borderRadius: R.btn + 2, backgroundColor: t.surface2, marginBottom: 14 }}>
      {([["", tx("Cartaceo")], ["aly", "Alysion"]] as [Fmt, string][]).map(([v, l]) => (
        <Pressable key={l} onPress={() => set(v)} accessibilityRole="tab" accessibilityState={{ selected: f === v }} style={{ flex: 1, minHeight: 42, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: f === v ? t.surface : "transparent", boxShadow: f === v ? "0 1px 3px rgba(15,26,46,.15)" : undefined }}>
          <Text style={{ color: f === v ? t.ink : t.ink2, fontWeight: f === v ? "700" : "500", fontSize: 14.4, lineHeight: 20 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}
// buste e altri gruppi di Alysion: BD-01 = carte di BT1 più le sue esclusive
export const ALYGROUPS: [string, string][] = [["", tx("Tutte")], ["x", tx("Esclusive")], ...ALYPACKS.map((p) => [p[0], p[0]] as [string, string]), ["ST", "Starter"], ["SD", "Story"], ["P", "Promo"]];
export function inAlyGroup(c: Card, g: string) {
  const n = alyNum(c);
  if (!g) return true;
  if (g === "x") return alyExcl(c);
  const m = g.match(/^BD-0*(\d+)$/);
  return m ? n.indexOf("BT" + m[1] + "-") === 0 || n.indexOf("BD" + m[1] + "-") === 0 : n.replace(/\d*-.*$/, "") === g;
}
export function AlyChips({ g, set }: { g: string; set: (g: string) => void }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GRID_SIDE }} contentContainerStyle={{ paddingHorizontal: GRID_SIDE, gap: 8 }}>
      {ALYGROUPS.map(([v, l]) => (
        <Pressable key={v} onPress={() => set(v)} accessibilityRole="button" accessibilityState={{ selected: g === v }} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: g === v ? t.ink : t.line, backgroundColor: g === v ? t.ink : t.surface }}>
          <Text style={{ color: g === v ? t.bg : t.ink, fontWeight: "500", fontSize: 13.6, lineHeight: 18 }}>{l}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// numero di carte sopra la griglia (13 dicembre 2026, Fase 1.2: resta solo la griglia, niente interruttore della vista)
export function CountRow({ n, l = [tx("carta"), tx("carte")], top = 14, right }: { n: number; l?: [string, string]; top?: number; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ minHeight: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: top, marginBottom: 8 }}>
      <Text style={{ color: t.ink2, fontSize: FS.sm, fontVariant: ["tabular-nums"] }}>{n.toLocaleString(loc()) + " " + l[n === 1 ? 0 : 1]}</Text>
      {right}
    </View>
  );
}

// misure comuni delle griglie di carte (Fase 1.2): 16 dp ai lati, 12 fra le colonne, 20 fra le righe
export const GRID_SIDE = 16;
export const GRID_GAP = 12;
export const GRID_ROW = 20;
export const gridTileW = (width: number) => Math.floor((width - GRID_SIDE * 2 - GRID_GAP) / 2);
const SepG = () => <View style={{ height: GRID_ROW }} />;
// elenco di carte già filtrato, sempre in griglia a due colonne
export function CardList({ list, header, empty, extra, padBottom = BOTTOM_PAD, own, aly }: { aly?: boolean; list: Card[]; header?: React.ReactElement; empty?: string; extra?: (c: Card) => ReactNode; padBottom?: number; own?: boolean }) {
  const t = useTheme();
  // contatori, cuori e prezzi delle carte si aggiornano da soli (ogni tocco su + non ridisegna tutte le carte)
  const { width } = useWindowDimensions();
  const bar = useBar();
  const { names, events } = useGridNames(true, bar.onScroll);
  const tw = gridTileW(width);
  // carta accanto nella stessa riga (colonne a coppie: 0-1, 2-3…) per allineare contatori e prezzi
  const renderItem = useCallback(({ item, index }: { item: Card; index: number }) => <GridTile names={names} c={item} peer={list[index ^ 1]} list={list} width={tw} extra={extra && extra(item)} own={own} aly={aly} />, [list, tw, extra, names, own, aly]);
  return (
    <FlatList
      data={list}
      numColumns={2}
      keyExtractor={(c) => c.k}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={header}
      columnWrapperStyle={{ gap: GRID_GAP }}
      ItemSeparatorComponent={SepG}
      {...events}
      scrollEventThrottle={16}
      contentContainerStyle={{ paddingHorizontal: GRID_SIDE, paddingTop: bar.pad, paddingBottom: padBottom }}
      initialNumToRender={8}
      windowSize={7}
      renderItem={renderItem}
      ListEmptyComponent={empty ? <Text style={{ color: t.ink2, textAlign: "center", paddingVertical: 30 }}>{empty}</Text> : undefined}
    />
  );
}
