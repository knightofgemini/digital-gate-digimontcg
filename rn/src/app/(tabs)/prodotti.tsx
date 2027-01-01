// Prodotti (come renderSets/segProd dell'app attuale sul telefono): i prodotti usciti in griglia con l'illustrazione, per
// tipo o in ordine cronologico per anno (pulsanti in alto, scelta salvata in "dg-pord"). Ricerca in basso con i tipi.
// 13 dicembre 2026 (Fase 1.2): tolta la scheda "In arrivo". 14 dicembre 2026 (richiesta dell'utente): le prossime uscite
// tornano qui, dentro i gruppi di sempre (tipo o anno) nell'ordine della data di uscita prevista, riconoscibili solo
// dall'etichetta IN ARRIVO (scelta dell'utente: niente gruppo a parte); toccandole si apre la loro pagina.
// Copertine grandi come "Usciti di recente" della Home (coverSize in homeLogic.ts), coppia centrata con 12 dp in mezzo.
import { tx, loc } from "../../i18n";
import { memo, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { artFor, useHomeArt } from "../../homeArt";
import { COVERS } from "../../covers";
import { useLocalSearchParams, router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Path, Rect } from "react-native-svg";
import { DISPLAY, Text } from "../../Text";
import { CardSet, Upcoming, bannerUrl, SETS, TYPES, cardsOfSet, daysTo, fold, monthLabel, normQ, numOf, soonSet, spoilerSet, typeOf, upBadge, upSorted, upWhen, useData } from "../../data";
import { SetArt } from "../../home";
import { AlyGrid } from "../../alyProducts";
import { FmtTabs } from "../../items";
import { ALYT, Fmt } from "../../data";
import { heroTint } from "../../heroPalette";
import { COVER_GAP, coverSize } from "../../homeLogic";
import { setStats, useStore } from "../../store";
import { openUpcoming } from "../../nav";
import { FS, R, TYPE, useTheme } from "../../theme";
import { Screen, useBarState } from "../../chrome";
import { BOTTOM_PAD, BottomBar, Chip } from "../../BottomBar";

const CHIPS: [string, string][] = [["ALL", tx("Tutti")], ["BT", "Booster"], ["EX", "Extra"], ["ST", "Starter"], ["LM", "Limited"], ["PB", "Premium"], ["AL", tx("Altri")]];
let PORD: "type" | "date" = "type";
AsyncStorage.getItem("dg-pord").then((v) => v === "date" && (PORD = "date")).catch(() => {});

function OrdBtn({ on, kind, onPress }: { on: boolean; kind: "date" | "type"; onPress: () => void }) {
  const t = useTheme();
  const c = on ? t.bg : t.ink2;
  const p = { stroke: c, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Pressable onPress={onPress} accessibilityLabel={kind === "date" ? tx("Ordine cronologico di uscita (senza Starter Deck e Premium Bandai)") : tx("Ordine per tipo di prodotto")} accessibilityState={{ selected: on }} style={{ width: 42, height: 42, borderRadius: 10, borderWidth: 1, borderColor: on ? t.ink : t.line, backgroundColor: on ? t.ink : t.surface, alignItems: "center", justifyContent: "center" }}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        {kind === "date" ? (
          <>
            <Rect {...p} x={3.5} y={5} width={17} height={15} rx={2} />
            <Path {...p} d="M3.5 10h17M8 3v4M16 3v4" />
            <Path {...p} d="M8 14h3" />
          </>
        ) : (
          <>
            <Rect {...p} x={3.5} y={4} width={7} height={7} rx={1.5} />
            <Rect {...p} x={13.5} y={4} width={7} height={7} rx={1.5} />
            <Path {...p} d="M4 15.5h16M4 19.5h16" />
          </>
        )}
      </Svg>
    </Pressable>
  );
}

// titolo di un gruppo (tipo di prodotto o anno), grande come i titoli delle sezioni della Home, con il numero accanto
function GroupTitle({ children, top = 18 }: { children: string; top?: number }) {
  const t = useTheme();
  const [name, num] = children.split(" · ");
  return (
    <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", ...TYPE.sec, marginTop: top + 10, marginBottom: 12 }}>
      {name}
      {num ? <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: FS.md }}>{"  " + num}</Text> : null}
    </Text>
  );
}

// riquadro di un prodotto (.ptile). memo: si ridisegna solo se cambia qualcosa di suo (non a ogni copia aggiunta altrove)
// 28 novembre 2026 (direzione "Galleria" scelta dall'utente): copertina verticale con le scritte sopra l'immagine, con
// gli stessi tagli "Set da completare" dell'editor (SetArt: taglio cover → copertina dell'APK → banner centrato);
// l'avanzamento compare solo se del prodotto hai già qualche carta
// up: prodotto in arrivo (gruppo "In arrivo"): etichetta IN ARRIVO, data annunciata, conto alla rovescia e carte svelate
// 16 dicembre 2026 (Fase 3, scelta dell'utente "Scheda tecnica"): riquadro con l'immagine in alto, una riga nel colore
// del set, sotto codice · mese nel colore del set, nome (due righe) e avanzamento con "h / n carte"
const ProdTile = memo(function ProdTile({ s, hit, q, w, H, h, n, up, rev = 0 }: { s: CardSet; hit?: number; q: string; w: number; H: number; h: number; n: number; up?: Upcoming; rev?: number }) {
  const t = useTheme();
  const isNew = !up && !!s.date && daysTo(s.date) >= -60 && daysTo(s.date) <= 0;
  useHomeArt();
  const ac = s.art != null ? s.art : s.code; // prodotti Pre-release: immagine del loro Starter Deck
  const cover = !!(artFor(ac, "tile") || artFor(ac, "cover") || COVERS[ac]);
  const ban = cover ? null : bannerUrl(ac);
  const done = n > 0 && h === n;
  const col = heroTint(s.code).accent;
  const IH = Math.round(w * 0.86);
  const when = up ? upWhen(up) : s.date && s.date.charAt(0) !== "0" ? monthLabel(s.date) : "";
  return (
    <Pressable onPress={() => (up ? openUpcoming(up.code, "sets") : router.push({ pathname: "/prodotto/[id]", params: hit ? { id: s.id, q, qm: "name" } : { id: s.id } }))} accessibilityLabel={s.code + " " + s.name + (up ? tx(", in arrivo: {0}{1}", upWhen(up), (rev ? ", " + rev + (rev === 1 ? tx(" carta svelata") : tx(" carte svelate")) : "")) : h ? tx(", {0} su {1} carte", h, n) : "")} style={{ width: w, borderRadius: R.img, overflow: "hidden", borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
      <View style={{ width: w, height: IH, backgroundColor: t.surface2, overflow: "hidden" }}>
        {cover ? (
          <SetArt code={ac || s.code} w={w} h={IH} r={0} sec="tile" />
        ) : ban ? (
          // senza copertina tagliata a mano: il banner intero (scritte mai tagliate) su un fondo fatto dallo stesso banner sfocato
          <>
            <Image source={ban} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={24} cachePolicy="disk" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(11,17,32,.35)" }]} />
            <Image source={ban} style={{ position: "absolute", left: 0, right: 0, top: Math.round((IH - (w * 9) / 16) / 2), height: Math.round((w * 9) / 16) }} contentFit="contain" cachePolicy="disk" transition={120} />
          </>
        ) : (
          <SetArt code={ac || s.code} w={w} h={IH} r={0} sec="tile" />
        )}
        {isNew ? (
          <View style={{ position: "absolute", top: 8, left: 8, borderRadius: R.chip, backgroundColor: "rgba(11,17,32,.82)", paddingVertical: 3, paddingHorizontal: 7 }}>
            <Text style={{ color: "#4ade80", fontFamily: DISPLAY, fontWeight: "700", fontSize: 10, letterSpacing: 1 }}>{tx("NUOVO")}</Text>
          </View>
        ) : up ? (
          <View style={{ position: "absolute", top: 8, left: 8, borderRadius: R.chip, backgroundColor: "rgba(11,17,32,.82)", paddingVertical: 3, paddingHorizontal: 7 }}>
            <Text style={{ color: "#7dd3fc", fontFamily: DISPLAY, fontWeight: "700", fontSize: 10, letterSpacing: 1 }}>{tx("IN ARRIVO")}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ height: 3, backgroundColor: col }} />
      <View style={{ paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10 }}>
        <Text style={{ color: col, fontFamily: DISPLAY, fontWeight: "700", fontSize: 10.5, letterSpacing: 1.1 }} numberOfLines={1}>
          {(s.code + (when ? " · " + when : "")).toUpperCase()}
        </Text>
        <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md, lineHeight: 19, minHeight: 38, marginTop: 3 }} numberOfLines={2}>
          {s.name}
        </Text>
        {hit ? <Text style={{ color: t.accent, fontSize: 12, fontWeight: "600" }}>{hit + (hit === 1 ? tx(" carta trovata") : tx(" carte trovate"))}</Text> : null}
        {up ? (
          <Text style={{ color: up.prec === "day" ? t.accent : t.cyan, fontSize: 12, fontWeight: "600", marginTop: 6 }} numberOfLines={1}>
            {upBadge(up) + (rev ? " · " + rev + (rev === 1 ? tx(" svelata") : tx(" svelate")) : "")}
          </Text>
        ) : n > 0 ? (
          <View style={{ marginTop: 7 }}>
            <View style={{ height: 3, borderRadius: 2, backgroundColor: t.line, overflow: "hidden" }}>
              <View style={{ width: `${(h / n) * 100}%`, height: "100%", backgroundColor: done ? t.ok : col }} />
            </View>
            <Text style={{ color: done ? t.ok : t.ink2, fontSize: 11.5, marginTop: 4, fontVariant: ["tabular-nums"] }}>
              {h} / {n}{tx(" carte")}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});

// righe dell'elenco: titolo di un gruppo oppure due riquadri affiancati
type Row = { k: string; title?: string; top?: number; sets?: CardSet[] };
// prodotto in arrivo: la voce del calendario, il prodotto con le carte svelate (se c'è) e quante sono
type Soon = { u: Upcoming; s: CardSet; rev: number };

export default function Prodotti() {
  const t = useTheme();
  const bar = useBarState();
  useStore();
  const params = useLocalSearchParams<{ seg?: string; tipo?: string }>();
  const [pord, setPord] = useState(PORD);
  const [q, setQ] = useState("");
  const [type, setType] = useState(params.tipo || "ALL");
  const [px, setPx] = useState(false);
  const [fmt, setFmt] = useState<Fmt>("");
  // vecchia scheda "In arrivo" (/prodotti?seg=soon): le prossime uscite ora sono il primo gruppo della pagina
  useEffect(() => {
    if (params.seg === "soon") router.setParams({ seg: undefined } as any);
  }, [params.seg]);
  const pickOrd = (v: "type" | "date") => {
    PORD = v;
    setPord(v);
    AsyncStorage.setItem("dg-pord", v).catch(() => {});
  };

  const dv = useData(); // carte e prodotti nuovi arrivati ad app aperta
  const { groups, hits, soon, ups } = useMemo(() => {
    const nq = normQ(q);
    const hits: Record<string, number> = {};
    // in arrivo: tutte le voci del calendario, con gli stessi filtri dei prodotti usciti
    const soon: Soon[] = [];
    const ups: Record<string, Soon> = {};
    upSorted().forEach((u) => {
      const sp = spoilerSet(u.code);
      const ty = sp ? sp.type : typeOf(u.code);
      if (type !== "ALL" && ty !== type) return;
      const s: CardSet = sp || ({ id: "up-" + u.code, code: u.code, name: u.name, type: ty, n: 0, date: u.from || "", v: [] } as any);
      const rev = sp ? cardsOfSet(sp.id).length : 0;
      if (nq && normQ(u.code + " " + u.name + " " + s.name).indexOf(nq) < 0) {
        if (!sp) return;
        const parts = nq.split(" ");
        const n = cardsOfSet(sp.id).filter((c) => parts.every((p) => fold(c.name).indexOf(p) >= 0)).length;
        if (!n) return;
        hits[s.id] = n;
      }
      soon.push({ u, s, rev });
      ups[s.id] = { u, s, rev };
    });
    // data per l'ordine: quella prevista per i prodotti in arrivo (senza data: in cima, come i più lontani)
    const dk = (s: CardSet) => (ups[s.id] ? (ups[s.id].u.prec === "none" ? "9999" : ups[s.id].u.from || "9999") : s.date || "");
    const byDate = (a: CardSet, b: CardSet) => (dk(a) < dk(b) ? 1 : dk(a) > dk(b) ? -1 : 0) || numOf(b.code) - numOf(a.code);
    const list = SETS.filter((x) => {
      if (soonSet(x)) return false;
      if (type !== "ALL" && x.type !== type) return false;
      if (!nq || normQ(x.code + " " + x.name).indexOf(nq) >= 0) return true;
      const parts = nq.split(" ");
      const n = cardsOfSet(x.id).filter((c) => parts.every((p) => fold(c.name).indexOf(p) >= 0)).length;
      if (n) hits[x.id] = n;
      return n > 0;
    });
    let groups: [string, CardSet[]][] = [];
    const all = soon.map((x) => x.s).concat(list);
    if (pord === "date") {
      const cl = all
        .filter((s) => dk(s) && dk(s).charAt(0) !== "0" && (type !== "ALL" || (s.type !== "ST" && s.type !== "PB")))
        .sort(byDate);
      // senza data annunciata: in cima al primo anno (nessun gruppo in più)
      const nd = cl.filter((s) => dk(s) === "9999");
      cl.filter((s) => dk(s) !== "9999").forEach((s) => {
        const y = dk(s).slice(0, 4);
        if (!groups.length || groups[groups.length - 1][0] !== y) groups.push([y, []]);
        groups[groups.length - 1][1].push(s);
      });
      if (nd.length) {
        if (!groups.length) groups.push([String(new Date().getFullYear() + 1), []]);
        groups[0][1].unshift(...nd);
      }
    } else
      groups = Object.keys(TYPES)
        // prodotti in arrivo in cima al loro tipo, dal più lontano al più vicino, poi quelli usciti (già dal più recente)
        .map((k) => [TYPES[k], soon.map((x) => x.s).filter((s) => s.type === k).sort(byDate).concat(list.filter((s) => s.type === k))] as [string, CardSet[]])
        .filter((g) => g[1].length);
    return { groups, hits, soon, ups };
  }, [q, type, pord, dv]);

  // larghezza dei riquadri dalla finestra: niente prima passata vuota per misurare (comparivano prima i soli titoli)
  const { width: winW } = useWindowDimensions();
  const { w: tileW, h: tileH } = coverSize(winW - 28);
  // coppia centrata: titoli e testata allineati al bordo sinistro della prima copertina
  const side = Math.max(14, Math.floor((winW - (tileW * 2 + COVER_GAP)) / 2));
  // elenco a righe che si costruiscono man mano che si scorre: all'apertura solo quelle in vista (prima si costruivano
  // tutti i ~100 riquadri insieme e la pagina si bloccava per un attimo)
  const rows = useMemo(() => {
    const r: Row[] = [];
    groups.forEach(([label, items], i) => {
      r.push({ k: "h" + label, title: label + " · " + items.length, top: i ? 8 : 6 });
      for (let j = 0; j < items.length; j += 2) r.push({ k: items[j].id, sets: items.slice(j, j + 2) });
    });
    return r;
  }, [groups]);
  const stats = setStats();
  const nSets = groups.reduce((m, g) => m + g[1].filter((s) => !ups[s.id]).length, 0);
  const nSoon = groups.reduce((m, g) => m + g[1].filter((s) => ups[s.id]).length, 0);
  const head = (
    <>
      <View style={{ marginTop: 2 }}><FmtTabs f={fmt} set={(v) => (setFmt(v), setType("ALL"))} /></View>
      {fmt ? <AlyGrid q={q} t={type} w={tileW} gap={COVER_GAP} /> : <>
      {/* testata: numero dei prodotti e ordine (prima c'era anche la scelta Rilasciati / In arrivo) */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2, marginBottom: 4 }}>
        <Text style={{ flex: 1, color: t.ink2, fontSize: FS.sm }}>{nSets.toLocaleString(loc()) + (nSets === 1 ? tx(" prodotto") : tx(" prodotti")) + (nSoon ? tx(" · {0} in arrivo", nSoon) : "")}</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <OrdBtn kind="date" on={pord === "date"} onPress={() => pickOrd("date")} />
          <OrdBtn kind="type" on={pord === "type"} onPress={() => pickOrd("type")} />
        </View>
      </View>
      {!groups.length ? <Text style={{ color: t.ink2, textAlign: "center", marginTop: 30 }}>{tx("Nessun risultato.")}</Text> : null}
      </>}
    </>
  );

  return (
    <Screen bs={bar} title={tx("Prodotti")}>
      <FlatList
        data={fmt ? [] : rows}
        keyExtractor={(r) => r.k}
        ListHeaderComponent={head}
        renderItem={({ item: r }) =>
          r.title ? (
            <GroupTitle top={r.top}>{r.title}</GroupTitle>
          ) : (
            <View style={{ flexDirection: "row", gap: COVER_GAP, marginBottom: COVER_GAP, width: tileW * 2 + COVER_GAP }}>
              {r.sets!.map((s) => {
                const st = stats[s.id] || { n: 0, h: 0 };
                const x = ups[s.id];
                return <ProdTile key={s.id} s={s} up={x && x.u} rev={x ? x.rev : 0} hit={hits[s.id]} q={q} w={tileW} H={tileH} h={x ? 0 : st.h} n={x ? 0 : st.n} />;
              })}
            </View>
          )
        }
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={7}
        removeClippedSubviews
        onScroll={bar.onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: side, paddingTop: 4 + bar.pad, paddingBottom: BOTTOM_PAD + (px ? 46 : 0) }}
      />
      <BottomBar
        q={q}
        setQ={setQ}
        placeholder={tx("Cerca per set, codice o Digimon…")}
        x={{ open: px, onPress: () => setPx(!px) }}
        below={px ? (fmt ? ([["ALL", tx("Tutti")], ...Object.entries(ALYT)] as [string, string][]) : CHIPS).map(([k, label]) => <Chip key={k} label={label} on={type === k} onPress={() => setType(k)} shadow />) : undefined}
      />
    </Screen>
  );
}
