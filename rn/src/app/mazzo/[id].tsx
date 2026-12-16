// Editor del mazzo (come sul telefono nell'app attuale): nome, azioni (esporta, importa, svuota, copertina, elimina), conteggi,
// curva che porta al livello, stato (valido / bozza / problemi), il mazzo in pile per livello con "+ Aggiungi",
// barra "Cerca e aggiungi carte…" che apre il foglio di ricerca, e la vista Statistiche.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Keyboard, Linking, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Sheet, SheetScrollView } from "../../Sheet";
import { DISPLAY, Text, TextInput } from "../../Text";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Chevron, FilterIcon, SearchIcon, SquareBtn } from "../../BottomBar";
import { Btn, ICO_PLUS, Panel, Progress } from "../../visual";
import { FitText } from "../../fit";
import { PULL_S, usePull } from "../../pull";
import { BanNote, ConfirmBox, ImportPanel } from "../../deckui";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BYCODE, BYKEY, CARDS, Card, SETS, deckable, normQ, relevance, thumbUrl, cardSrc, useData, verLabel } from "../../data";
import { BanBadge, DeckQty } from "../../DeckQty";
import { banEffective, banNote, banSource, deckColors, deckCover, deckCurve, deckGroups, deckById, deckStats, deckText, deleteDeck, dkGroups, isEgg } from "../../decks";
import { ActiveChips, FilterSheet, fltCount } from "../../FilterSheet";
import { EMPTY, Filters, anyFlt, cardMatches, qmHolder, srcCards } from "../../filters";
import { openCard } from "../../nav";
import { S, saveDecks, useStore } from "../../store";
import { deckAvailability } from "../../deckAvail";
import { FS, R, useTheme } from "../../theme";
import { toast } from "../../toast";
import { ColorBand, common } from "../../ui";
import { Screen, setTabHidden, useKbH, useKbd, useBarState } from "../../chrome";
import { GRID_GAP, GRID_ROW, GRID_SIDE, GridTile, gridTileW } from "../../items";
import { useGridNames } from "../../GridNames";


export default function Mazzo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const s = common(t);
  const bar = useBarState();
  useStore();
  const d = deckById(id);
  const [acts, setActs] = useState(false);
  const [view, setView] = useState<"deck" | "stats">("deck");
  const [sel, setSel] = useState<string | null>(null);
  const [imp, setImp] = useState(false);
  const [cover, setCover] = useState(false);
  const [cfm, setCfm] = useState("");
  const [add, setAdd] = useState<Filters | null>(null);
  // gruppo da inquadrare aprendo la ricerca ("+ Aggiungi" di un gruppo), altrimenti la prima pila
  const [addG, setAddG] = useState<string | null>(null);
  // tastiera aperta subito: sì dalla barra "Cerca e aggiungi carte…" (e da "Aggiungi carte" del mazzo vuoto), anche se
  // restano filtri della volta prima; no da "+ Aggiungi" di un gruppo e da Filtra (come nell'app attuale)
  const [addK, setAddK] = useState(false);
  // ultimi filtri della ricerca nel mazzo: riaprendola restano colore, attributo, tipo, rarità, espansione e "Cerca in"
  const lastF = useRef<Filters>({ ...EMPTY });
  const openAdd = (filterSheet?: boolean) => {
    setSel(null);
    setAddG(null);
    setAddF(!!filterSheet);
    setAddK(!filterSheet);
    setAdd({ ...lastF.current, ct: "", lv: "", cost: "" });
  };
  // altezza della zona dello schermo sotto la barra di stato (misurata: se il telefono accorcia la finestra con la
  // tastiera, si accorcia anche lei) e quanto il foglio di ricerca copre dal fondo (foglio + tastiera)
  const [areaH, setAreaH] = useState(0);
  const cov = useRef(0);
  const toFirstT = useRef<any>(null);
  const [name, setName] = useState(d ? d.name : "");
  const [nameFocus, setNameFocus] = useState(false);
  // il nome si salva anche uscendo dalla pagina con la tastiera ancora aperta (prima andava perso)
  const nameRef = useRef(name);
  nameRef.current = name;
  const commitName = () => {
    const dd = deckById(id);
    const v = nameRef.current.trim();
    if (dd && v && v !== dd.name) {
      dd.name = v;
      dd.upd = Date.now();
      saveDecks();
    }
  };
  useEffect(
    () => () => {
      commitName();
    },
    []
  );
  const [addF, setAddF] = useState(false);
  const kbd = useKbd();
  const [dkNew, setDkNew] = useState<string | null>(null);
  const { height: winH } = useWindowDimensions();
  // aprendo la ricerca il mazzo torna alla prima carta, così le pile restano visibili sopra il foglio
  useEffect(() => {
    if (!add) return;
    const g = addG || (d ? (dkGroups(d)[0] || [null])[0] : null);
    setTimeout(() => g && pos.current[g] != null && scroll.current?.scrollTo({ y: yOf(g), animated: true }), 250);
  }, [add]);
  const scroll = useRef<any>(null);
  const pos = useRef<Record<string, number>>({});
  // pila scelta e barra con −/+ sotto il gruppo: se escono dallo schermo la pagina scorre per mostrarle (dkFrame)
  const scrollY = useRef(0);
  const viewH = useRef(0);
  const pileY = useRef<Record<string, { y: number; h: number }>>({});
  const frame = (g: string, k: string, barY: number, barH: number) => {
    const p = pileY.current[k];
    if (!p) return;
    const gy = (pos.current.__base || 0) + (pos.current[g] || 0);
    const top = gy + (pos.current["w|" + g] || 0) + p.y,
      bot = gy + barY + barH;
    const free = scrollY.current + viewH.current - (add ? cov.current || winH * 0.64 : 100) - 8;
    if (top < scrollY.current + 64 || bot > free) scroll.current?.scrollTo({ y: Math.max(0, top - 70), animated: true });
  };
  if (!d)
    return (
      <SafeAreaView style={s.screen}>
        <Text style={{ color: t.ink2, padding: 16 }}>Mazzo non trovato.</Text>
      </SafeAreaView>
    );
  const st = deckStats(d);
  const tot = st.main + st.egg;
  const groups = dkGroups(d);
  const curve = deckCurve(d);
  const cmax = Math.max(1, ...curve.map((b) => b[1]));
  const others = st.problems.filter((x) => !/^Il mazzo principale deve avere esattamente 50 carte: ora ne mancano/.test(x));
  // posizione di un gruppo nel mazzo (dentro il riquadro delle pile, che parte da __base)
  const yOf = (g: string) => (pos.current.__base || 0) + pos.current[g] - 64;
  const goTo = (g: string) => pos.current[g] != null && scroll.current?.scrollTo({ y: yOf(g), animated: true });
  // toccando il campo di ricerca il mazzo torna alla prima carta (dkToFirst), ripetuto quando la tastiera ha finito di aprirsi
  const toFirst = () => {
    const go = () => {
      const g = (dkGroups(d)[0] || [null])[0];
      if (g) goTo(g);
    };
    go();
    clearTimeout(toFirstT.current);
    toFirstT.current = setTimeout(go, 450);
  };
  // carta appena aggiunta: il gruppo in alto; se così la sua pila resterebbe sotto il foglio, si inquadra la pila
  // nella parte libera sopra il foglio (la pila nuova si misura appena compare: si riprova per un attimo)
  const showNew = (k: string, tries = 0) => {
    const hit = dkGroups(d).find(([, cs]) => cs.some((x) => x.k === k));
    if (!hit) return;
    const g = hit[0];
    const p = pileY.current[k];
    if (pos.current[g] == null || !p) {
      if (tries < 5) setTimeout(() => showNew(k, tries + 1), 100);
      else goTo(g);
      return;
    }
    const gy = (pos.current.__base || 0) + pos.current[g];
    const top = gy + (pos.current["w|" + g] || 0) + p.y;
    let y = gy - 64;
    if (top + p.h > y + viewH.current - (cov.current || winH * 0.64) - 8) y = top - 70;
    scroll.current?.scrollTo({ y: Math.max(0, y), animated: true });
  };

  // "+ Aggiungi" di un gruppo: ricerca già filtrata per quel tipo e livello
  function addTo(g: string) {
    const f = { ...EMPTY };
    if (g === "Digi-Egg") f.ct = "Digi-Egg";
    else if (/^Lv\./.test(g)) {
      f.ct = "Digimon";
      f.lv = g;
    } else if (g === "Digimon") f.ct = "Digimon";
    else f.ct = g;
    setSel(null);
    setAddG(g);
    setAddK(false);
    setAdd(f);
  }

  return (
    <Screen bs={bar} title="Mazzo" back={() => (router.canGoBack() ? router.back() : router.replace("/mazzi"))}>
      <View pointerEvents="none" onLayout={(e) => setAreaH(Math.round(e.nativeEvent.layout.height))} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      <ScrollView ref={scroll} onLayout={(e) => void (viewH.current = e.nativeEvent.layout.height)} onScroll={(e) => ((scrollY.current = e.nativeEvent.contentOffset.y), bar.onScroll(e))} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4 + bar.pad, paddingBottom: add ? Math.max(winH * 0.64, areaH) : view === "deck" ? 100 : 28 }}>
        {/* intestazione (.mdkh): indietro, nome del mazzo, freccia che apre le azioni */}
        {/* indietro nella barra in alto (28 novembre 2026, una sola intestazione); qui nome del mazzo e azioni */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginRight: -6, marginTop: 6, marginBottom: 8 }}>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={60}
            accessibilityLabel="Nome del mazzo"
            onFocus={() => setNameFocus(true)}
            onBlur={() => {
              setNameFocus(false);
              commitName();
              setName(d.name);
            }}
            onSubmitEditing={commitName}
            style={{ flex: 1, minWidth: 0, color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, paddingVertical: 6, borderBottomWidth: 1.5, borderStyle: "dashed", borderColor: nameFocus ? t.accent : "transparent" }}
          />
          <Pressable onPress={() => setActs(!acts)} accessibilityLabel={(acts ? "Nascondi" : "Mostra") + " le azioni del mazzo: esporta, importa, svuota, copertina, elimina"} accessibilityState={{ expanded: acts }} style={{ width: 44, height: 44, borderRadius: R.btn, alignItems: "center", justifyContent: "center" }}>
            <Chevron color={t.ink} up={acts} />
          </Pressable>
        </View>
        {acts ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            <Btn
              label="Esporta"
              style={{ flex: 1, paddingHorizontal: 8 }}
              onPress={async () => {
                await Clipboard.setStringAsync(deckText(d));
                toast("Lista copiata negli appunti.");
              }}
            />
            <Btn label="Importa" style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => setImp(true)} />
            <Btn label="Svuota" style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => setCfm("empty")} />
            <Pressable onPress={() => setCfm("del")} accessibilityLabel="Elimina mazzo" style={{ width: 44, height: 42, borderRadius: 10, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, alignItems: "center", justifyContent: "center" }}>
              <Svg width={19} height={19} viewBox="0 0 24 24">
                <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke={t.cards.Red} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            </Pressable>
            <Btn label="Modifica copertina mazzo" icon="M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5h.01" style={{ width: "100%" }} onPress={() => setCover(true)} />
          </View>
        ) : null}
        {imp ? (
          <ImportPanel
            label="Sostituisci il contenuto"
            onClose={() => setImp(false)}
            onDone={(cards) => {
              d.cards = cards;
              d.upd = Date.now();
              saveDecks();
              setImp(false);
              setActs(false);
            }}
          />
        ) : null}

        {/* conteggi + curva + stato (.dstat) */}
        <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line, paddingVertical: 14, flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 14 }}>
          {(
            [
              ["Principale", st.main, 50, st.main === 50],
              ["Digi-Egg", st.egg, 5, st.egg <= 5],
            ] as [string, number, number, boolean][]
          ).map(([l, v, mx, ok]) => (
            <View key={l} style={{ flex: 1, minWidth: 120 }}>
              <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18 }}>{l}</Text>
              <Text style={{ color: ok ? t.ok : t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 24, fontVariant: ["tabular-nums"] }}>{v + " / " + mx}</Text>
              <Progress h={v} n={mx} color={v > mx ? t.cards.Red : undefined} style={{ marginTop: 6 }} />
            </View>
          ))}
          {st.main > 0 ? (
            <View style={{ width: "100%", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: t.line }}>
              <Text style={{ color: t.ink2, fontSize: FS.sm, marginBottom: 6 }}>{view === "deck" ? "Curva · tocca un livello per andarci" : "Curva dei livelli"}</Text>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 74 }}>
                {curve.map(([g, n]) => (
                  <Pressable key={g} disabled={!n || view !== "deck"} onPress={() => goTo(g)} accessibilityLabel={"Vai a " + g} style={{ flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end", gap: 3 }}>
                    <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 10.9 }}>{n}</Text>
                    <View style={{ width: "100%", height: Math.max(2, Math.round((n / cmax) * 40)), borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: /^Lv/.test(g) ? t.accent : t.cyan }} />
                    <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 10.9 }}>{g === "Tamer" ? "Tam." : g === "Option" ? "Opt." : g}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {!st.problems.length ? (
            <View style={{ width: "100%", borderRadius: R.chip, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: "rgba(74,222,128,.14)" }}>
              <Text style={{ color: t.ok, fontWeight: "600", fontSize: 13.6 }}>✓ Mazzo valido secondo le regole e la lista ban in vigore dal {banEffective()}.</Text>
            </View>
          ) : (
            <>
              {st.main < 50 ? (
                <View style={{ width: "100%", borderRadius: R.chip, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: t.accentSoft }}>
                  <Text style={{ color: t.accent, fontWeight: "600", fontSize: 13.6 }}>{"Bozza · " + (50 - st.main === 1 ? "manca 1 carta" : "mancano " + (50 - st.main) + " carte") + " al mazzo principale"}</Text>
                </View>
              ) : null}
              {others.length ? (
                <View style={{ width: "100%", borderRadius: R.chip, paddingVertical: 8, paddingHorizontal: 10, gap: 3, backgroundColor: "rgba(239,91,85,.12)" }}>
                  {others.map((x) => (
                    <View key={x} style={{ flexDirection: "row", gap: 8, paddingLeft: 4 }}>
                      <Text style={{ color: t.ink, fontSize: 13.6 }}>•</Text>
                      <Text style={{ color: t.ink, fontSize: 13.6, flex: 1 }}>{x}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* Mazzo / Statistiche (.mseg) */}
        <View style={{ flexDirection: "row", padding: 3, borderRadius: R.btn + 2, backgroundColor: t.surface2, marginVertical: 14 }}>
          {(
            [
              ["deck", "Mazzo · " + tot],
              ["stats", "Statistiche"],
            ] as ["deck" | "stats", string][]
          ).map(([v, l]) => {
            const on = view === v;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  setView(v);
                  setSel(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={{ flex: 1, minHeight: 42, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: on ? t.surface : "transparent", boxShadow: on ? "0 1px 3px rgba(15,26,46,.15)" : undefined }}
              >
                <Text style={{ color: on ? t.ink : t.ink2, fontWeight: on ? "700" : "500", fontSize: 14.4, lineHeight: 20 }}>{l}</Text>
              </Pressable>
            );
          })}
        </View>

        {view === "deck" ? (
          <View style={{ gap: 18, marginTop: 2 }} onLayout={(e) => (pos.current.__base = e.nativeEvent.layout.y)}>
            {groups.map(([g, cards]) => {
              const n = cards.reduce((m, c) => m + d.cards[c.k], 0);
              const selC = cards.find((c) => c.k === sel);
              return (
                <View key={g} onLayout={(e) => (pos.current[g] = e.nativeEvent.layout.y)}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl }}>{g}</Text>
                    <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 13.6 }}>{n + (n === 1 ? " carta" : " carte")}</Text>
                    <Pressable onPress={() => addTo(g)} accessibilityLabel={"Aggiungi carte a " + g} style={{ marginLeft: "auto", minHeight: 38, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, flexDirection: "row", alignItems: "center", gap: 5 }}>
                      <Text style={{ color: t.accent, fontSize: 17.6, lineHeight: 18 }}>+</Text>
                      <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 13.6 }}>Aggiungi</Text>
                    </Pressable>
                  </View>
                  <View onLayout={(e) => (pos.current["w|" + g] = e.nativeEvent.layout.y)} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 12 }}>
                    {cards.map((c) => (
                      <Pile key={c.k} onLayout={(e: any) => (pileY.current[c.k] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })} c={c} q={d.cards[c.k]} on={sel === c.k} isNew={dkNew === c.k} onPress={() => (setSel(sel === c.k ? null : c.k), setDkNew(null))} />
                    ))}
                  </View>
                  {selC ? (
                    <View key={"sel" + selC.k} onLayout={(e) => frame(g, selC.k, e.nativeEvent.layout.y, e.nativeEvent.layout.height)} style={{ marginTop: 12, paddingVertical: 8, paddingLeft: 12, paddingRight: 6, borderRadius: 12, borderWidth: 1, borderColor: t.accent, backgroundColor: t.surface, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <FitText text={selC.name} size={15} style={{ color: t.ink, fontWeight: "600" }} />
                        <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 18 }} numberOfLines={1}>
                          {selC.code + (selC.suf ? " · " + (verLabel(selC.ver) || "Alternative Art") : "")}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <DeckQty d={d} c={selC} onChange={(a, b) => !b && setSel(null)} />
                        <BanBadge c={selC} d={d} />
                      </View>
                      <Pressable onPress={() => openCard(selC, cards, d.id)} accessibilityLabel={"Apri la scheda di " + selC.name} style={{ width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" }}>
                        <Svg width={22} height={22} viewBox="0 0 24 24">
                          <Circle cx={12} cy={12} r={9} stroke={t.accent} strokeWidth={2} fill="none" />
                          <Path d="M12 11v6M12 7.5v.5" stroke={t.accent} strokeWidth={2} strokeLinecap="round" />
                        </Svg>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })}
            {!groups.length ? (
              <View style={{ paddingVertical: 36, paddingHorizontal: 8, alignItems: "center", gap: 16 }}>
                <Text style={{ color: t.ink2, textAlign: "center" }}>Il mazzo è vuoto: cerca le carte e aggiungile con +, oppure importa una lista dalla freccia in alto.</Text>
                <Btn label="Aggiungi carte" pri icon={ICO_PLUS} onPress={() => openAdd()} />
              </View>
            ) : null}
          </View>
        ) : (
          <Stats d={d} />
        )}
      </ScrollView>

      {/* barra "Cerca e aggiungi carte…" con Filtra (.dkbar) */}
      {view === "deck" && !kbd && !add ? (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 8, flexDirection: "row", gap: 8, alignItems: "center" }}>
          <Svg pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 100">
            <Defs>
              <LinearGradient id="dkbarfade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={t.bg} stopOpacity={0} />
                <Stop offset="0.45" stopColor={t.bg} stopOpacity={1} />
                <Stop offset="1" stopColor={t.bg} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="10" height="100" fill="url(#dkbarfade)" />
          </Svg>
          <Pressable onPress={() => openAdd()} style={{ flex: 1, minWidth: 0, height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: R.btn, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, boxShadow: "0 6px 18px rgba(0,0,0,.18)" }}>
            <SearchIcon color={t.accent} />
            <Text style={{ color: t.ink2, fontSize: 16 }} numberOfLines={1}>
              Cerca e aggiungi carte…
            </Text>
          </Pressable>
          <SquareBtn size={48} onPress={() => openAdd(true)} label="Filtra">
            <FilterIcon color={t.ink} />
          </SquareBtn>
        </View>
      ) : null}

      {add && (
        <AddSheet
          key={JSON.stringify(add)}
          d={d}
          f0={add}
          openF={addF}
          focus={addK}
          areaH={areaH}
          barH={bar.pad}
          onCover={(h) => void (cov.current = h)}
          onFocusQ={toFirst}
          onF={(f) => void (lastF.current = f)}
          onClose={() => ((cov.current = 0), setAdd(null), setAddF(false), setDkNew(null))}
          onAdded={(c) => {
            setDkNew(c.k);
            setTimeout(() => showNew(c.k), 120);
          }}
        />
      )}
      <CoverPicker visible={cover} d={d} onClose={() => setCover(false)} />
      <ConfirmBox
        visible={cfm === "empty"}
        title={["Svuotare il mazzo ", d.name, "?"]}
        text="Tutte le carte inserite verranno rimosse dalla lista."
        ok="Svuota"
        onClose={() => setCfm("")}
        onOk={() => {
          d.cards = {};
          d.upd = Date.now();
          saveDecks();
        }}
      />
      <ConfirmBox
        visible={cfm === "del"}
        title={["Eliminare il mazzo ", d.name, "?"]}
        text="Il mazzo verrà cancellato definitivamente."
        ok="Elimina"
        onClose={() => setCfm("")}
        onOk={() => {
          deleteDeck(d.id);
          router.back();
        }}
      />
    </Screen>
  );
}

// pila di una carta (.dkpile): fino a 4 miniature affiancate e sovrapposte, il numero di copie in arancione
function Pile({ c, q, on, isNew, onPress, onLayout }: { c: Card; q: number; on: boolean; isNew?: boolean; onPress: () => void; onLayout?: (e: any) => void }) {
  const t = useTheme();
  const n = Math.min(q, 4);
  return (
    <Pressable onLayout={onLayout} onPress={onPress} accessibilityLabel={c.name + " " + c.code + ", " + q + (q === 1 ? " copia" : " copie")} accessibilityState={{ selected: on }} style={{ flexDirection: "row", borderRadius: 7, outlineWidth: on || isNew ? 2 : 0, outlineColor: t.accent, outlineOffset: 3, outlineStyle: "solid" } as any}>
      {Array.from({ length: n }).map((_, i) => (
        <View key={i} style={{ width: 74, height: 103, marginLeft: i ? -58 : 0, borderRadius: 6, overflow: "hidden", borderWidth: 1, borderColor: t.line, backgroundColor: t.cards[c.colors[0]] || t.surface2, boxShadow: "-5px 0 10px rgba(0,0,0,.3)" }}>
          <Image source={cardSrc(c, 74)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={{ width: "100%", height: "100%" }} contentFit="cover" cachePolicy="disk" />
        </View>
      ))}
      <View style={{ position: "absolute", right: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, backgroundColor: t.accent }}>
        <Text style={{ color: t.accentInk, fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.8 }}>×{q}</Text>
      </View>
      {isNew ? (
        <View style={{ position: "absolute", left: 6, right: 6, top: "40%", paddingVertical: 2, borderRadius: 5, backgroundColor: t.accent, alignItems: "center" }}>
          <Text style={{ color: t.accentInk, fontFamily: DISPLAY, fontWeight: "700", fontSize: 11.2 }}>Nuova</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// foglio di ricerca dal basso (.dksheet dell'app attuale): a metà schermo (la maniglia lo allarga o lo riduce), sopra resta
// visibile il mazzo; campo di ricerca, Filtri e "Fine", etichette dei filtri attivi, risultati con le copie nel mazzo
// sempre in griglia a due colonne (Fase 1.2: tolta la vista a elenco e la sua preferenza "dg-dkview", che non si legge più),
// con i nomi scelti in ⋯ > Personalizzazione. La carta appena aggiunta si vede nella sua pila sopra il foglio.
// spazio del mazzo da lasciare libero sopra il foglio con la tastiera aperta: il gruppo portato in cima (64) con la sua
// intestazione e una fila intera di pile
const DK_SHOW = 228;
// sotto il campo di ricerca: striscia vuota (le carte spariscono qui) e sfumatura in cui ricompaiono
const DK_GAP = 12;
const DK_FADE = 24;
function AddSheet({ d, f0, openF, focus, areaH, barH, onCover, onFocusQ, onF, onClose, onAdded }: { d: any; f0: Filters; openF?: boolean; focus?: boolean; areaH: number; barH: number; onCover: (h: number) => void; onFocusQ: () => void; onF: (f: Filters) => void; onClose: () => void; onAdded: (c: Card) => void }) {
  const t = useTheme();
  useStore();
  const { width, height: winH } = useWindowDimensions();
  const kb = useKbH();
  const kbd = useKbd();
  const ins = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filters>(f0);
  const [fOpen, setFOpen] = useState(!!openF);
  const [shown, setShown] = useState(40);
  const [full, setFull] = useState(false);
  // altezza del foglio che segue il dito (come dkDrag dell'app attuale): trascinando maniglia, intestazione, etichette dei
  // filtri (o l'elenco già in cima, solo verso il basso) cambia altezza tra metà e alto; sotto la metà scende.
  // Al rilascio va alla posizione più vicina tenendo conto della velocità: alto, metà o chiuso.
  // I cambi dovuti alla tastiera restano immediati (animandoli il mazzo non tornava alla prima carta).
  // "A metà" con la tastiera aperta = a metà dello spazio sopra la tastiera, come nell'APK attuale (la finestra si
  // accorciava e il foglio restava al 62% di quella): al massimo il 62% dello schermo sopra la tastiera, e comunque
  // abbastanza basso da lasciare in vista, sopra il foglio, la prima fila del mazzo (DK_SHOW). Prima con la tastiera il
  // foglio arrivava quasi in cima allo schermo. "Alto" lascia libera la barra in alto (come i 52 px dell'app attuale):
  // prima il campo di ricerca finiva sotto la barra e non si vedeva più.
  const area = Math.max(200, (areaH || winH - ins.top) - kb);
  const half = Math.round(kbd ? Math.min((area + ins.top) * 0.62, Math.max(240, area - DK_SHOW)) : Math.min(winH * 0.62, area - 8));
  const tall = Math.max(half + 2, area - barH);
  const hp = useRef(new Animated.Value(0)).current;
  const cur = useRef(0);
  useEffect(() => {
    const id = hp.addListener(({ value }) => void (cur.current = value));
    return () => hp.removeListener(id);
  }, []);
  const dragging = useRef(false);
  const fullRef = useRef(full);
  fullRef.current = full;
  const sz = useRef({ half, tall });
  sz.current = { half, tall };
  const opened = useRef(false);
  useEffect(() => {
    if (dragging.current) return;
    if (!opened.current) {
      opened.current = true;
      Animated.timing(hp, { toValue: half, duration: 380, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: false }).start();
      return;
    }
    hp.stopAnimation();
    hp.setValue(full ? tall : half);
  }, [half, tall]);
  // il mazzo sa quanto il foglio copre dal fondo, per inquadrare le pile nella parte libera sopra
  useEffect(() => onCover((full ? tall : half) + kb), [full, half, tall, kb]);
  const closing = useRef(false);
  const shut = () => {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    Animated.timing(hp, { toValue: 0, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: false }).start(() => onClose());
  };
  const shutRef = useRef(shut);
  shutRef.current = shut;
  const snap = (to: "half" | "full", ms = 320) => {
    setFull(to === "full");
    Animated.timing(hp, { toValue: to === "full" ? sz.current.tall : sz.current.half, duration: ms, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: false }).start();
  };
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const mkPan = (_fromList: boolean) =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.3,
      onPanResponderGrant: () => {
        dragging.current = true;
        hp.stopAnimation();
        base.current = cur.current;
      },
      onPanResponderMove: (_, g) => {
        const { tall: T } = sz.current;
        let v = base.current - g.dy;
        if (v > T) v = T + (v - T) / 4; // oltre l'alto resiste
        hp.setValue(Math.max(0, v));
      },
      onPanResponderRelease: (_, g) => {
        dragging.current = false;
        const { half: Hh, tall: T } = sz.current;
        const proj = cur.current - g.vy * 200;
        const opts: [number, string][] = [[0, "x"], [Hh, "half"], [T, "full"]];
        const best = opts.reduce((a, b) => (Math.abs(b[0] - proj) < Math.abs(a[0] - proj) ? b : a));
        if (best[1] === "x") shutRef.current();
        else {
          // ridotto da alto a metà col dito: la tastiera si chiude (come nell'app attuale)
          if (best[1] === "half" && fullRef.current) Keyboard.dismiss();
          snapRef.current(best[1] as any, 260);
        }
      },
      onPanResponderTerminate: () => {
        dragging.current = false;
        snapRef.current(fullRef.current ? "full" : "half", 200);
      },
    });
  const base = useRef(0);
  const gripPan = useRef(mkPan(false)).current;
  // elenco dei risultati già in cima tirato giù: il foglio scende con il dito (è l'elenco a tirare, vedi pull.tsx);
  // rilasciando oltre 1/4 si riduce a metà (se era alto) o si chiude
  const pull = usePull(
    PULL_S,
    () => cur.current * 0.25,
    () => {
      if (fullRef.current) {
        const d = Math.max(0, -pull.offset());
        hp.setValue(Math.max(sz.current.half, cur.current - d));
        pull.reset();
        Keyboard.dismiss();
        snapRef.current("half", 260);
      } else shutRef.current();
    }
  );
  useEffect(() => {
    setTabHidden(true);
    return () => setTabHidden(false);
  }, []);
  useEffect(() => {
    onF(f);
  }, [f]);
  // risultati: si ricomincia dai primi a ogni nuova ricerca; ne arrivano altri scorrendo verso il fondo
  useEffect(() => setShown(40), [q, f]);
  // tasto indietro di Android: chiude il foglio (o prima i Filtri), non l'intero mazzo
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (fOpen) return false;
        shutRef.current();
        return true;
      });
      return () => sub.remove();
    }, [fOpen])
  );
  const nq = normQ(q);
  const filt = !!nq || anyFlt(f) || !!f.qm;
  const dv = useData(); // carte nuove arrivate ad app aperta
  const list = useMemo(() => {
    if (!filt) return [];
    const l = srcCards(f, CARDS).filter((c) => deckable(c) && cardMatches(c, nq, f));
    return nq && f.qm !== "text"
      ? l
          .map((c, j) => ({ c, j, r: relevance(c, nq) }))
          .sort((a, b) => a.r - b.r || a.j - b.j)
          .map((o) => o.c)
      : l;
  }, [q, f, dv]);
  const nf = fltCount(f);
  const tw = gridTileW(width);
  // nomi della griglia come negli altri elenchi; un ScrollView non dice quali carte si vedono: si calcola dalle posizioni
  // delle righe a scorrimento fermo (almeno il 40% della riga dentro lo spazio visibile)
  const noScroll = useCallback(() => {}, []);
  const { names } = useGridNames(true, noScroll);
  const rowPos = useRef<Record<string, { y: number; h: number; cards: Card[] }>>({});
  const view = useRef({ off: PULL_S, h: 0 });
  const seen = useCallback(() => {
    const { off, h } = view.current;
    if (!h) return;
    const items = Object.values(rowPos.current)
      .filter((r) => r.h > 0 && Math.min(r.y + r.h, off + h) - Math.max(r.y, off) >= r.h * 0.4)
      .map((r) => ({ item: r.cards }));
    names.motion.onViewableItemsChanged({ viewableItems: items });
  }, [names]);
  const scrollStop = (e: any) => {
    view.current.off = e.nativeEvent.contentOffset.y;
    names.motion.scrolling(false);
    seen();
  };
  const qty = (c: Card) => (
    <View style={{ alignItems: "flex-end", gap: 4 }}>
      <DeckQty d={d} c={c} fill onChange={(a, b) => b > a && onAdded(c)} />
      <BanBadge c={c} d={d} />
    </View>
  );
  const rows: Card[][] = [];
  const sl = list.slice(0, shown);
  for (let i = 0; i < sl.length; i += 2) rows.push(sl.slice(i, i + 2));
  useEffect(() => {
    // righe che non ci sono più (nuova ricerca)
    const ks = new Set(rows.map((r) => r[0].k));
    Object.keys(rowPos.current).forEach((k) => !ks.has(k) && delete rowPos.current[k]);
    seen();
  }, [list, shown]);
  return (
    <Animated.View style={{ position: "absolute", left: 0, right: 0, bottom: kb, height: hp.interpolate({ inputRange: [0, half, tall], outputRange: [half, half, tall], extrapolate: "clamp" }), transform: [{ translateY: hp.interpolate({ inputRange: [0, half, tall], outputRange: [half + 40, 0, 0], extrapolate: "clamp" }) }] }}>
      <Animated.View style={{ flex: 1, transform: [{ translateY: pull.d }], backgroundColor: t.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, borderColor: t.line, boxShadow: "0 -14px 36px rgba(0,0,0,.35)", paddingHorizontal: GRID_SIDE }}>
      <View {...gripPan.panHandlers}>
      <Pressable onPress={() => snap(full ? "half" : "full")} accessibilityLabel="Ingrandisci o riduci la ricerca" style={{ height: 26, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.line }} />
      </Pressable>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <View style={{ flex: 1, minWidth: 0, height: 46, borderRadius: R.btn, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, justifyContent: "center" }}>
          <View pointerEvents="none" style={{ position: "absolute", left: 13 }}>
            <SearchIcon color={t.accent} />
          </View>
          <TextInput value={q} onChangeText={setQ} autoFocus={!!focus && !openF} onFocus={onFocusQ} placeholder={qmHolder(f.qm)} placeholderTextColor={t.ink2} autoCorrect={false} returnKeyType="search" style={{ height: 44, paddingLeft: 42, paddingRight: 12, color: t.ink, fontSize: 16 }} />
        </View>
        <SquareBtn size={46} shadow={false} onPress={() => (Keyboard.dismiss(), setFOpen(true))} on={!!nf} badge={nf} label={"Filtri" + (nf ? ": " + nf + (nf === 1 ? " attivo" : " attivi") : "")}>
          <FilterIcon color={t.ink} />
        </SquareBtn>
        <Pressable onPress={shut} style={{ height: 46, justifyContent: "center", paddingRight: 4 }}>
          <Text style={{ color: t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 16 }}>Fine</Text>
        </Pressable>
      </View>
      {nf ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center", marginTop: 8 }}>
          <ActiveChips f={f} setF={setF} />
        </View>
      ) : null}
      </View>
      {/* risultati: sotto il campo una striscia vuota e poi una sfumatura (come .dkbody dell'app attuale, un po' più ampia,
          richiesta dell'utente del 5 novembre 2026), così scorrendo le carte non arrivano a filo del campo */}
      <View style={{ flex: 1 }}>
      <Animated.ScrollView
        {...pull.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onLayout={(e: any) => {
          pull.scroll.onLayout(e);
          view.current.h = e.nativeEvent.layout.height;
          seen();
        }}
        onScrollBeginDrag={(e: any) => {
          pull.scroll.onScrollBeginDrag(e);
          names.motion.scrolling(true);
        }}
        onMomentumScrollBegin={() => names.motion.scrolling(true)}
        onMomentumScrollEnd={(e: any) => {
          scrollStop(e);
          const { contentOffset: o, contentSize: cs, layoutMeasurement: lm } = e.nativeEvent;
          if (list.length > shown && o.y + lm.height > cs.height - 900) setShown((n) => Math.min(list.length, n + 40));
        }}
        onScrollEndDrag={(e: any) => {
          pull.scroll.onScrollEndDrag(e);
          scrollStop(e);
          const { contentOffset: o, contentSize: cs, layoutMeasurement: lm } = e.nativeEvent;
          if (list.length > shown && o.y + lm.height > cs.height - 900) setShown((n) => Math.min(list.length, n + 40));
        }}
        style={{ flex: 1, transform: [{ translateY: pull.neg }] }} contentContainerStyle={[pull.pad, { paddingTop: PULL_S + DK_GAP + DK_FADE, paddingBottom: 16 + ins.bottom }]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
          <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 11.2, letterSpacing: 1.35, textTransform: "uppercase" }}>{!filt ? "Cerca una carta" : list.length + (list.length === 1 ? " carta trovata" : " carte trovate")}</Text>
        </View>
        {!filt ? (
          <Text style={{ color: t.ink2, fontSize: 12.8, marginTop: 18 }}>Scrivi un nome, un codice o una parola dell'effetto, oppure utilizza i filtri.</Text>
        ) : !list.length ? (
          <Text style={{ color: t.ink2, textAlign: "center", paddingVertical: 48 }}>Nessuna carta corrisponde alla ricerca.</Text>
        ) : (
          rows.map((r) => (
            <View
              key={r[0].k}
              onLayout={(e) => {
                rowPos.current[r[0].k] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height, cards: r };
                seen();
              }}
              style={{ flexDirection: "row", gap: GRID_GAP, marginBottom: GRID_ROW }}
            >
              {r.map((c) => (
                <GridTile key={c.k} names={names} c={c} list={list} width={tw} deck={d.id} qty={qty(c)} />
              ))}
            </View>
          ))
        )}
        {list.length > shown ? (
          <Pressable onPress={() => setShown(shown + 40)} style={{ paddingTop: 14, paddingBottom: 18, alignItems: "center" }}>
            <Text style={{ color: t.ink2, fontSize: 13.1 }}>Caricamento di altre carte…</Text>
          </Pressable>
        ) : null}
      </Animated.ScrollView>
      <Svg pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0 }} width="100%" height={DK_GAP + DK_FADE} preserveAspectRatio="none" viewBox={"0 0 10 " + (DK_GAP + DK_FADE)}>
        <Defs>
          <LinearGradient id="dkqfade" x1="0" y1="0" x2="0" y2={DK_GAP + DK_FADE} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={t.bg} stopOpacity={1} />
            <Stop offset={DK_GAP / (DK_GAP + DK_FADE)} stopColor={t.bg} stopOpacity={1} />
            <Stop offset={1} stopColor={t.bg} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="10" height={DK_GAP + DK_FADE} fill="url(#dkqfade)" />
      </Svg>
      </View>
      <FilterSheet visible={fOpen} f={f} setF={setF} onClose={() => setFOpen(false)} count={list.length} />
      </Animated.View>
    </Animated.View>
  );
}

// Statistiche: composizione, colori e quante copie del mazzo hai già nella collezione
function Stats({ d }: { d: any }) {
  const t = useTheme();
  const s = common(t);
  const comp: Record<string, number> = { Digimon: 0, Tamer: 0, Option: 0, "Digi-Egg": 0 };
  deckGroups(d).forEach(([, cs]) =>
    cs.forEach((c) => {
      const n = d.cards[c.k];
      if (isEgg(c)) comp["Digi-Egg"] += n;
      else if (/^Digimon/.test(c.ct)) comp.Digimon += n;
      else if (c.ct === "Tamer") comp.Tamer += n;
      else comp.Option += n;
    })
  );
  // 13 dicembre 2026 (Fase 3 della rifinitura): due risultati separati sullo stesso totale (deckAvail.ts).
  // "Per giocare" somma tutte le stampe dello stesso numero; "Versioni scelte" conta solo le stampe del mazzo.
  // Si ricalcola a ogni disegno (copie, mazzo e catalogo nuovo ridisegnano la pagina); non tocca né mazzo né collezione.
  const av = deckAvailability(
    d.cards,
    (k) => (BYKEY[k] ? BYKEY[k].code : null),
    (code) => (BYCODE[code] || []).map((c) => c.k),
    (k) => S.qty[k] || 0
  );
  const eggs = comp["Digi-Egg"];
  const cols = deckColors(d);
  const totc = cols.reduce((m, x) => m + x[1], 0) || 1;
  return (
    <View style={{ gap: 10 }}>
      <Panel title="Composizione">
        <View style={{ flexDirection: "row", gap: 6 }}>
          {Object.keys(comp).map((k) => (
            <View key={k} style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 21.6 }}>{comp[k]}</Text>
              <Text style={{ color: t.ink2, fontSize: 11.8 }}>{k}</Text>
            </View>
          ))}
        </View>
      </Panel>
      {cols.length > 0 && (
        <Panel title="Colori">
          <View style={{ flexDirection: "row", height: 10, borderRadius: 99, overflow: "hidden", gap: 2, marginBottom: 8 }}>
            {cols.map(([x, n]) => (
              <View key={x} style={{ flex: n / totc, minWidth: 3, backgroundColor: t.cards[x] }} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4 }}>
            {cols.map(([x, n]) => (
              <View key={x} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.cards[x] }} />
                <Text style={{ color: t.ink2, fontSize: 12.8 }}>{x + " " + n}</Text>
              </View>
            ))}
          </View>
        </Panel>
      )}
      <Panel title="Dalla tua collezione">
        {av.required === 0 ? (
          <Text style={{ color: t.ink2, fontSize: 13.4, lineHeight: 19 }}>Il mazzo è vuoto: aggiungi delle carte per vedere quante ne hai già nella collezione.</Text>
        ) : (
          <View style={{ gap: 14 }}>
            <AvailRow label="Per giocare" h={av.playable} n={av.required} color={t.accent} note="Conta tutte le stampe dello stesso numero di carta." />
            <AvailRow label="Versioni scelte" h={av.exact} n={av.required} color={t.cyan} note="Conta solo le stampe scelte nel mazzo." />
            <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 18 }}>
              {"Su " + av.required + (av.required === 1 ? " copia del mazzo" : " copie del mazzo") + (eggs || av.unknown ? ", comprese " + [eggs ? eggs + " Digi-Egg" : "", av.unknown ? av.unknown + " da verificare" : ""].filter(Boolean).join(" e ") : "") + (eggs ? "" : " (nessuna Digi-Egg)") + ". "}
              {av.unknown
                ? ""
                : av.playable === av.required
                  ? "Hai tutte le copie per giocarlo" + (av.exact < av.required ? "; nelle versioni scelte " + (av.required - av.exact === 1 ? "ne manca 1." : "ne mancano " + (av.required - av.exact) + ".") : ", anche nelle versioni scelte.")
                  : "Per giocare ti " + (av.required - av.playable === 1 ? "manca 1 copia." : "mancano " + (av.required - av.playable) + " copie.")}
            </Text>
            {/* 13 dicembre 2026 (Fase 4): lista degli acquisti, da qui (nessuna scheda in più in basso) */}
            <Btn label="Lista degli acquisti" onPress={() => router.push({ pathname: "/lista/[id]", params: { id: d.id } } as any)} height={44} />
            {av.unknown ? (
              <View style={{ borderLeftWidth: 3, borderLeftColor: t.accent, paddingLeft: 10 }}>
                <Text style={{ color: t.ink, fontWeight: "600", fontSize: 13.4 }}>{"Da verificare: " + av.unknown + (av.unknown === 1 ? " copia" : " copie")}</Text>
                <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 17, marginTop: 2 }}>
                  {"Il catalogo non riconosce " + (av.unresolved.length === 1 ? "questa carta: " : "queste carte: ") + av.unresolved.map((x) => x.k + " ×" + x.n).join(", ") + ". Restano nel totale e non sono contate come possedute."}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </Panel>
      <BanNote top={8} />
    </View>
  );
}

// riga della disponibilità: etichetta, "h / n", barra e spiegazione
function AvailRow({ label, h, n, color, note }: { label: string; h: number; n: number; color: string; note: string }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel={label + ": " + h + " su " + n + ". " + note}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
        <Text style={{ color: t.ink, fontWeight: "600", fontSize: 14.4 }}>{label}</Text>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 21.6, fontVariant: ["tabular-nums"] }}>{h + " / " + n}</Text>
      </View>
      <Progress h={h} n={n} color={color} style={{ marginTop: 6 }} />
      <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 17, marginTop: 4 }}>{note}</Text>
    </View>
  );
}

// "Modifica copertina mazzo": una delle carte del mazzo, o la scelta automatica
function CoverPicker({ visible, d, onClose }: { visible: boolean; d: any; onClose: () => void }) {
  const t = useTheme();
  const auto = !(d.cover && d.cards[d.cover]);
  const ac = deckCover({ ...d, cover: undefined });
  const seen: Card[] = [];
  deckGroups(d).forEach(([, cs]) => cs.forEach((c) => seen.indexOf(c) < 0 && seen.push(c)));
  const pick = (k?: string) => {
    if (k) d.cover = k;
    else delete d.cover;
    d.upd = Date.now();
    saveDecks();
    toast(k ? "Copertina: " + (BYKEY[k] ? BYKEY[k].name : k) + "." : "Copertina automatica.");
    onClose();
  };
  const Item = ({ c, label, on, onPress }: { c: Card | null; label: string; on: boolean; onPress: () => void }) => (
    <Pressable onPress={onPress} style={{ width: 76, alignItems: "center" }}>
      <View style={{ width: 70, height: 98, borderRadius: 6, borderWidth: on ? 3 : 0, borderColor: t.accent, overflow: "hidden", backgroundColor: t.surface2 }}>{c && <Image source={cardSrc(c, 70)} placeholder={thumbUrl(c)} style={{ width: "100%", height: "100%" }} cachePolicy="disk" />}</View>
      <Text style={{ color: t.ink2, fontSize: 11, marginTop: 3 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <Sheet visible={visible} onClose={onClose} maxH={0.80} scrim="rgba(0,0,0,.55)">
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: t.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, flexShrink: 1 }}>
        <SheetScrollView contentContainerStyle={{ padding: 16 }}>
          <Text style={{ color: t.ink, fontSize: 20, fontWeight: "800" }}>Modifica copertina mazzo</Text>
          <Text style={{ color: t.ink2, marginTop: 4, marginBottom: 12 }}>{seen.length ? "Tocca la carta da usare come copertina del mazzo." : "Il mazzo è vuoto: aggiungi delle carte per sceglierne una come copertina."}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <Item c={ac} label="Automatica" on={auto} onPress={() => pick()} />
            {seen.map((c) => (
              <Item key={c.k} c={c} label={c.code} on={!auto && d.cover === c.k} onPress={() => pick(c.k)} />
            ))}
          </View>
        </SheetScrollView>
      </SafeAreaView>
    </Sheet>
  );
}
