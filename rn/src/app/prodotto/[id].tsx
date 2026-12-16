// Pagina di un prodotto (come renderCards con setId dell'app attuale sul telefono): "← Tutti i set", banner o logo,
// tipo · codice e nome, "La tua collezione" (solo arrivando dalla Collezione), dettagli del prodotto e rarità
// richiudibili (chiusi arrivando dalla Collezione), poi le carte per sezioni (Regular, Alternative Art, Ristampe…).
// Ricerca, fotocamera e Filtri nella barra in basso; mentre si cerca l'intestazione si nasconde.
// "up-CODICE" = prodotto in arrivo senza carte: solo la scheda. 13 dicembre 2026 (Fase 1.2, scelta dell'utente): le
// pagine dei prodotti in arrivo restano, ma ci si arriva solo toccando il prodotto in Home (All'orizzonte, In evidenza,
// Ultimi spoiler); non c'è più nessuna pagina che le elenca tutte. Nei prodotti già usciti niente date future (es. una
// regione in cui deve ancora uscire).
import { ReactNode, useMemo, useState } from "react";
import { Linking, Pressable, SectionList, View, useWindowDimensions } from "react-native";
import { DISPLAY, Text } from "../../Text";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { BANNERS, Card, PRODUCTS, SETBY, TYPES, UPCOMING, cardsOfSet, daysTo, itDate, monthLabel, normQ, packUrl, relevance, setGroups, soonSet, typeOf, upWhen } from "../../data";
import { ActiveChips, FilterSheet, fltCount } from "../../FilterSheet";
import { EMPTY, Filters, cardMatches, qmHolder } from "../../filters";
import { CountRow, GRID_GAP, GRID_ROW, GRID_SIDE, GridTile, OwnToggle, gridTileW } from "../../items";
import { CardSortT, sortCards } from "../../cardSort";
import { heroTint } from "../../heroPalette";
import { useGridNames } from "../../GridNames";
import { productRowKey } from "../../gridNameLogic";
import { usePrices } from "../../prices";
import { owned, setStats, useStore } from "../../store";
import { FS, R, TYPE, useTheme } from "../../theme";
import { Screen, useBarState } from "../../chrome";
import { ProdVisual } from "../../visual";
import { artFor, logoArt } from "../../homeArt";
import { BOTTOM_PAD, BottomBar, FltChip } from "../../BottomBar";

const REGIONS: Record<string, string> = { Europe: "Europa", "North America": "Nord America", "Latin America": "America Latina", Oceania: "Oceania", "United States": "Stati Uniti", "Other regions": "Altre regioni" };
const UNITS: Record<string, string> = { pack: "a busta", deck: "a mazzo", box: "a box" };
const SORT0: CardSortT = { k: "num", d: 1 };
const dateOf = (id: string) => (SETBY[id] ? SETBY[id].date : "");
const qtyOf = (k: string) => owned({ k } as any);
const spoilerN = (id: string) => cardsOfSet(id).filter((c) => !c.suf).length;

// "Tutte le espansioni" nei Filtri: Ricerca carte con la stessa ricerca e gli stessi filtri (Filtri resta aperto)
function allCards(q: string, f: Filters) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate({ pathname: "/carte", params: { q, flt: JSON.stringify({ ...f, exp: "" }), fo: "1", t: String(Date.now()) } });
}

export default function Prodotto() {
  const { id, from, q: q0, qm, miss: miss0 } = useLocalSearchParams<{ id: string; from?: string; q?: string; qm?: string; miss?: string }>();
  const t = useTheme();
  const bar = useBarState();
  const { width } = useWindowDimensions();
  const sv = useStore();
  // solo le carte che mancano ("Un set da completare" della Home): etichetta "Mancanti" con ✕ tra i filtri attivi;
  // una carta segnata come posseduta esce subito dall'elenco (come nella Wishlist)
  const [miss, setMiss] = useState(miss0 === "1");
  // "Tutte / Possedute" e "Ordina per" (Fase 3): si parte sempre da Tutte e dall'ordine per numero
  const [own, setOwn] = useState(false);
  const [sort, setSort] = useState<CardSortT>(SORT0);
  usePrices();
  // sempre in griglia a due colonne (Fase 1.2), con le misure comuni delle griglie di carte
  const { names, events } = useGridNames(true, bar.onScroll);
  const cols = 2;
  const tw = gridTileW(width);
  const up = id.startsWith("up-") ? UPCOMING.find((u) => u.code === id.slice(3)) : undefined;
  const set = SETBY[id];
  const code = set ? set.code : up ? up.code : "";
  const type = set ? set.type : typeOf(code);
  const fromColl = from === "coll";

  const [q, setQ] = useState(q0 || "");
  const [f, setF] = useState<Filters>({ ...EMPTY, qm: qm || "" });
  const [fOpen, setFOpen] = useState(false);
  const all = set ? cardsOfSet(set.id) : [];
  const nf = fltCount(f, true);

  // con una ricerca le carte vanno per rilevanza; senza, divise nelle sezioni del prodotto
  const { sections, flat, n } = useMemo(() => {
    if (!set) return { sections: [], flat: [] as Card[], n: 0 };
    const nq = normQ(q);
    let l = all.filter((c) => cardMatches(c, nq, f) && (!miss || !owned(c)));
    // cercando restano le sezioni (Regular, Alternative Art, Ristampe…), ognuna in ordine di rilevanza (come nell'app attuale)
    if (nq && f.qm !== "text")
      l = l
        .map((c, j) => ({ c, j, r: relevance(c, nq) }))
        .sort((a, b) => a.r - b.r || a.j - b.j)
        .map((o) => o.c);
    let groups: [string, Card[]][] = setGroups(set.id, l, !nq);
    // ordine scelto nei Filtri, dentro ogni sezione (con l'ordine di partenza restano numero o rilevanza)
    if (sort.k !== SORT0.k || sort.d !== SORT0.d) groups = groups.map(([ti, g]) => [ti, sortCards(g, sort, dateOf, qtyOf)] as [string, Card[]]);
    const flat: Card[] = [];
    const sections = groups
      .filter(([, g]) => g.length)
      .map(([title, g]) => {
        flat.push(...g);
        const rows: Card[][] = [];
        for (let i = 0; i < g.length; i += cols) rows.push(g.slice(i, i + cols));
        return { title: title ? title + " (" + g.length + ")" : "", data: rows };
      });
    return { sections, flat, n: l.length };
  }, [set, cols, q, f, miss, sort, miss || sort.k === "own" || sort.k === "miss" ? sv : 0]);

  if (!set && !up)
    return (
      <Screen bs={bar} title="Prodotto" back={() => (router.canGoBack() ? router.back() : router.replace("/prodotti"))}>
        <View style={{ paddingHorizontal: 14, paddingTop: bar.pad }}>
          <Text style={{ color: t.ink2, textAlign: "center", paddingVertical: 48 }}>Prodotto non trovato.</Text>
        </View>
      </Screen>
    );

  // ---- prodotto in arrivo senza carte: solo la scheda
  if (up && !set)
    return (
      <Screen bs={bar} title={up.code} back={() => (router.canGoBack() ? router.back() : router.replace("/prodotti"))}>
        <SectionList
          sections={[]}
          renderItem={() => null} onScroll={bar.onScroll} scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: bar.pad, paddingBottom: 28 }}
          ListHeaderComponent={
            <View>
              <View style={{ marginTop: 4, marginBottom: 6 }}>
                <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 18.4 }} numberOfLines={1} adjustsFontSizeToFit>
                  {up.code} · {up.name}
                </Text>
                <Text style={{ color: t.ink2, fontSize: 13.6 }}>In arrivo · {upWhen(up)}</Text>
              </View>
              <ProdBox code={up.code} type={type} kind={up.kind || ""} fallback={null} />
              {up.note ? <Text style={{ color: t.ink2, fontSize: 12.8, marginTop: 12 }}>{up.note}</Text> : null}
              <Text style={{ color: t.ink2, textAlign: "center", paddingVertical: 48 }}>Le carte saranno aggiunte al catalogo dopo l'uscita.</Text>
            </View>
          }
        />
      </Screen>
    );

  const s = set!;
  const hasDate = !!s.date && s.date.charAt(0) !== "0";
  const p = PRODUCTS[s.code];
  const stt = setStats()[s.id];
  const ac = s.art || s.code; // prodotti Pre-release: immagine del loro Starter Deck
  const pa = PRODUCTS[ac];
  // 16 dicembre 2026 (Fase 3, scelta dell'utente "Banner largo"): banner in alto, scheda che lo sormonta con tipo, codice,
  // nome e linea della collezione nel colore del set ("Vedi le N mancanti"), tre numeri grandi, "Uscita e prezzo"
  // richiudibile con la confezione, rarità dalla più rara, piè di pagina con i dati ufficiali
  const col = heroTint(s.code).accent;
  const hasVis = !!(BANNERS[ac] || (pa && (pa.lg || pa.pk)) || artFor(ac, "prod") || logoArt(ac));
  const head = q ? null : (
    <View>
      {hasVis ? (
        <View style={{ borderRadius: R.img, overflow: "hidden", marginTop: 8 }}>
          <ProdVisual code={ac} />
        </View>
      ) : null}
      <View style={{ marginTop: hasVis ? -30 : 10, marginHorizontal: hasVis ? 10 : 0, padding: 14, borderRadius: R.img, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, boxShadow: "0 10px 24px rgba(0,0,0,.3)" } as any}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {s.type !== "AL" ? <Tag text={TYPES[s.type]} color={col} /> : null}
          <Tag text={s.code} color={t.ink2} />
        </View>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontStyle: "italic", fontSize: 24, lineHeight: 29, marginTop: 8 }}>{s.name}</Text>
        {stt && stt.n ? (
          <View style={{ marginTop: 10 }}>
            <View style={{ height: 5, borderRadius: 3, backgroundColor: t.line, overflow: "hidden" }}>
              <View style={{ width: `${(stt.h / stt.n) * 100}%`, height: "100%", backgroundColor: stt.h === stt.n ? t.ok : col }} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 7, gap: 8 }}>
              <Text style={{ color: t.ink2, fontSize: FS.sm, fontVariant: ["tabular-nums"], flexShrink: 1 }}>
                <Text style={{ color: t.ink, fontWeight: "700" }}>{stt.h}</Text> / {stt.n} carte · {Math.floor((stt.h / stt.n) * 100)}%
              </Text>
              {stt.h < stt.n && !miss ? (
                <Pressable onPress={() => setMiss(true)} hitSlop={8} accessibilityRole="button">
                  <Text style={{ color: col, fontWeight: "600", fontSize: FS.sm }}>Vedi le {stt.n - stt.h} mancanti →</Text>
                </Pressable>
              ) : stt.h === stt.n ? (
                <Text style={{ color: t.ok, fontWeight: "600", fontSize: FS.sm }}>Completo</Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
      {soonSet(s) ? (
        <View style={{ gap: 4, marginTop: 16, marginBottom: 6, paddingVertical: 4, paddingLeft: 14, borderLeftWidth: 3, borderColor: t.accent }}>
          <Text style={{ color: t.accent, fontWeight: "700", fontSize: 14.4 }}>In arrivo · {(() => {
            const su = UPCOMING.find((x) => x.code === s.code);
            return su ? upWhen(su) : monthLabel(s.date);
          })()}</Text>
          <Text style={{ color: t.ink2, fontSize: 13.6, lineHeight: 20 }}>
            {(() => {
              const nS = spoilerN(s.id),
                nAlt = cardsOfSet(s.id).length - nS;
              return "Spoiler: " + nS + " carte" + (nAlt ? " e " + nAlt + " alternative art" : "") + " svelate finora, con le immagini di anteprima ufficiali (con la scritta SAMPLE). Le altre arriveranno man mano che vengono annunciate.";
            })()}
          </Text>
        </View>
      ) : null}
      {p ? <ProdInfo code={s.code} type={s.type} fallback={hasDate ? s.date.slice(0, 7) : null} col={col} /> : hasDate ? <Text style={{ color: t.ink2, fontSize: 13.6, marginTop: 12 }}>Uscita: {monthLabel(s.date)}</Text> : null}
    </View>
  );

  return (
    <Screen bs={bar} title={s.code} back={() => (router.canGoBack() ? router.back() : router.replace("/prodotti"))}>
      <SectionList
        key={s.id}
        sections={sections}
        keyExtractor={productRowKey}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View>
            {head}
            {!all.length ? (
              <Text style={{ color: t.ink2, textAlign: "center", paddingVertical: 48 }}>Questo prodotto non contiene carte: solo accessori (playmat, bustine, box).</Text>
            ) : !n ? (
              <Text style={{ color: t.ink2, textAlign: "center", paddingVertical: 48 }}>{miss && !q && !nf ? "Hai tutte le carte di questo prodotto." : "Nessuna carta corrisponde ai filtri."}</Text>
            ) : (
              <CountRow n={n} right={<OwnToggle on={own} set={setOwn} />} />
            )}
          </View>
        }
        {...events} scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: GRID_SIDE, paddingTop: 4 + bar.pad, paddingBottom: BOTTOM_PAD + (nf || miss ? 42 : 0) }}
        initialNumToRender={6}
        renderSectionHeader={({ section }) =>
          section.title ? <Text style={{ color: t.accent, fontFamily: DISPLAY, fontWeight: "500", fontSize: 11.8, letterSpacing: 1.2, textTransform: "uppercase", marginTop: 18, marginBottom: 8 }}>{section.title}</Text> : null
        }
        renderItem={({ item }) => (
          <View style={{ flexDirection: "row", gap: GRID_GAP, marginBottom: GRID_ROW }}>
            {item.map((c, j) => (
              <GridTile names={names} key={c.k} c={c} peer={item[j ^ 1]} list={flat} width={tw} own={own} />
            ))}
          </View>
        )}
      />
      {all.length ? (
        <BottomBar
          q={q}
          setQ={setQ}
          placeholder={f.qm ? qmHolder(f.qm) : "Cerca in " + s.code + ", es. Agumon"}
          cam
          filter={{ n: nf, onPress: () => setFOpen(true) }}
          chips={
            nf || miss ? (
              <>
                {miss ? <FltChip label="Mancanti" onPress={() => setMiss(false)} /> : null}
                <ActiveChips f={f} setF={setF} lockExp onReset={() => (setMiss(false), setSort(SORT0))} />
              </>
            ) : undefined
          }
        />
      ) : null}
      <FilterSheet visible={fOpen} f={f} setF={setF} onClose={() => setFOpen(false)} count={n} lockExp expCur={s.id} onExp={(v) => (v ? router.setParams({ id: v }) : allCards(q, f))} sort={sort} setSort={setSort} sortDef={SORT0} />
    </Screen>
  );
}

// riquadro richiudibile (.pdet)
function Details({ title, open: o0, children }: { title: string; open: boolean; children: ReactNode }) {
  const t = useTheme();
  const [open, setOpen] = useState(o0);
  return (
    <View style={{ marginBottom: 6, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} style={{ minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", ...TYPE.sec, flexShrink: 1 }}>{title}</Text>
        <Svg width={18} height={18} viewBox="0 0 24 24" style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Path d="M5 9l7 7 7-7" stroke={t.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

// scheda del prodotto (.prod): confezione a sinistra, dati ufficiali a destra, contenuto e rarità sotto
function ProdBox({ code, type, kind, fallback, inDetails }: { code: string; type: string; kind: string; fallback: string | null; inDetails?: boolean }) {
  const t = useTheme();
  const p = PRODUCTS[code];
  if (!p) return null;
  const rows: [string, ReactNode][] = [],
    wide: [string, ReactNode][] = [];
  if (kind) rows.push(["Tipo", kind]);
  // prodotto già uscito: solo le date passate (una regione in cui deve ancora uscire non si mostra, Fase 1.2); per un
  // prodotto in arrivo (pagina aperta dalla Home) tutte le date annunciate
  const soon = !!UPCOMING.find((u) => u.code === code) || soonSet(SETBY[Object.keys(SETBY).find((k) => SETBY[k].code === code) || ""]);
  const past = (d: string) => soon || daysTo(d.length === 7 ? d + "-01" : d) <= 0;
  const rel0 = p.rel && p.rel.length ? p.rel.filter((x) => past(x[1])) : [];
  const rel = rel0.length ? rel0 : fallback && past(fallback) ? [["", fallback] as [string, string]] : [];
  if (rel.length === 1 && !rel[0][0]) rows.push(["Uscita", itDate(rel[0][1])]);
  else if (rel.length)
    rows.push([
      "Uscita",
      rel.map((x, i) => (
        <View key={i} style={{ marginTop: i ? 3 : 0 }}>
          <Text style={{ color: t.ink, fontSize: 13.8 }}>{itDate(x[1])}</Text>
          {x[0] ? <Text style={{ color: t.ink2, fontSize: 12.5 }}>{x[0].split("/").map((r) => REGIONS[r] || r).join(", ")}</Text> : null}
        </View>
      )),
    ]);
  if (p.pre && past(p.pre)) rows.push(["Pre-release", itDate(p.pre)]);
  if (p.price) {
    const booster = (p.cont || []).some((x) => /^1 Booster Pack contains/i.test(x));
    const pr = p.price;
    const u = pr[2] ? UNITS[pr[2]] : type === "ST" ? UNITS.deck : booster ? UNITS.pack : "";
    rows.push(["Prezzo", pr[1].replace(".", ",") + (pr[0] === "USD" ? " $" : " ¥") + (u ? " " + u : "")]);
  }
  if (p.types) {
    const tm = p.types.match(/^([\d+]+) types?(?: in total)? ?(\+ ?\d+)?(?: types?)?$/);
    rows.push(["Carte", tm ? tm[1] + (tm[2] ? " " + tm[2].replace(" ", "") : "") + " diverse" : p.types]);
  }
  if (p.cont)
    wide.push([
      "Contenuto",
      p.cont.map((x, i) => {
        let m = x.match(/^1 Booster Pack contains (\d+) cards/i),
          s = x;
        if (m) s = m[1] + " carte per busta";
        else if ((m = x.match(/^1 Box contains (\d+) Booster Packs/i))) s = m[1] + " buste per box";
        return (
          <Text key={i} style={{ color: t.ink, fontSize: 13.8, marginTop: i ? 3 : 0 }}>
            {s}
          </Text>
        );
      }),
    ]);
  if (p.rar)
    wide.push([
      "Rarità",
      <View key="r" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {p.rar.map((x, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "baseline", gap: 6, paddingVertical: 3, paddingHorizontal: 10, borderRadius: R.chip, backgroundColor: t.surface2 }}>
            <Text style={{ color: t.ink, fontSize: 12.5, lineHeight: 17 }}>{x[0]}</Text>
            <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12.5 }}>{String(x[1])}</Text>
          </View>
        ))}
      </View>,
    ]);
  const pk = packUrl(code);
  const Row = ({ k, v, last, top }: { k: string; v: ReactNode; last?: boolean; top?: boolean }) => (
    <View style={{ flexDirection: "row", gap: 6, paddingVertical: 6, borderBottomWidth: last ? 0 : 1, borderTopWidth: top ? 1 : 0, borderColor: t.line, alignItems: "baseline" }}>
      <Text style={{ width: 84, color: t.ink2, fontSize: FS.sm }}>{k}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>{typeof v === "string" ? <Text style={{ color: t.ink, fontSize: FS.md }}>{v}</Text> : v}</View>
    </View>
  );
  return (
    <View style={[{ paddingVertical: 12 }, inDetails ? { paddingTop: 0 } : { borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line, marginTop: 8, marginBottom: 4 }]}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        {pk ? <Image source={pk} style={{ width: 80, height: 150, maxHeight: 170 }} contentFit="contain" cachePolicy="disk" accessibilityLabel={"Confezione di " + code} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          {rows.map(([k, v], i) => (
            <Row key={k} k={k} v={v} last={i === rows.length - 1} />
          ))}
        </View>
      </View>
      {wide.length ? (
        <View style={{ marginTop: 4 }}>
          {wide.map(([k, v], i) => (
            <Row key={k} k={k} v={v} top={i === 0} />
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, paddingTop: 8 }}>
        <Text style={{ color: t.ink2, fontSize: 11.8, flexShrink: 1 }}>{p.price && p.price[0] === "USD" ? "Dati ufficiali Bandai · prezzo consigliato USA" : "Dati ufficiali Bandai"}</Text>
        <Pressable onPress={() => Linking.openURL(p.url)} hitSlop={6}>
          <Text style={{ color: t.blue, fontWeight: "600", fontSize: 13.1 }}>Pagina ufficiale ↗</Text>
        </Pressable>
      </View>
    </View>
  );
}

// etichetta della scheda (tipo e codice)
function Tag({ text, color }: { text: string; color: string }) {
  const t = useTheme();
  return (
    <View style={{ borderRadius: R.chip, borderWidth: 1, borderColor: t.line, paddingVertical: 3, paddingHorizontal: 8 }}>
      <Text style={{ color, fontFamily: DISPLAY, fontWeight: "700", fontSize: 11, letterSpacing: 1 }}>{text.toUpperCase()}</Text>
    </View>
  );
}

// rarità in file fisse, dalla più rara (scelta dell'utente): Rare, Uncommon e Common sempre insieme nell'ultima fila,
// le altre due per fila sopra (es. [Special Card, Secret Rare], [Ultimate Rare, Super Rare], [Rare, Uncommon, Common])
function rarRows(rar: [string, number | string][]): [string, number | string][][] {
  const LOW = ["Rare", "Uncommon", "Common"];
  const rev = rar.slice().reverse();
  const low = rev.filter((x) => LOW.indexOf(x[0]) >= 0);
  const high = rev.filter((x) => LOW.indexOf(x[0]) < 0);
  const rows: [string, number | string][][] = [];
  for (let i = 0; i < high.length; i += 2) rows.push(high.slice(i, i + 2));
  if (low.length) rows.push(low);
  return rows;
}

// dati del prodotto sotto la scheda (Fase 3): numeri grandi, "Uscita e prezzo" richiudibile, rarità, piè di pagina
function ProdInfo({ code, type, fallback, col }: { code: string; type: string; fallback: string | null; col: string }) {
  const t = useTheme();
  const p = PRODUCTS[code];
  if (!p) return null;
  const big: [string, string][] = [];
  const other: string[] = [];
  if (p.types) {
    const tm = p.types.match(/^([\d+]+) types?(?: in total)? ?(\+ ?\d+)?(?: types?)?$/);
    if (tm) big.push([tm[1] + (tm[2] ? tm[2].replace(" ", "") : ""), "carte diverse"]);
  }
  (p.cont || []).forEach((x) => {
    let m = x.match(/^1 Booster Pack contains (\d+) cards/i);
    if (m) return big.push([m[1], "carte per busta"]);
    if ((m = x.match(/^1 Box contains (\d+) Booster Packs/i))) return big.push([m[1], "buste per box"]);
    if ((m = x.match(/^Pre-Constructed Deck x1 \((\d+) cards\)/i))) return big.push([m[1], "carte nel mazzo"]);
    other.push(x);
  });
  // date come nella scheda di prima: per un prodotto già uscito solo quelle passate
  const soon = !!UPCOMING.find((u) => u.code === code);
  const past = (d: string) => soon || daysTo(d.length === 7 ? d + "-01" : d) <= 0;
  const rel0 = p.rel && p.rel.length ? p.rel.filter((x) => past(x[1])) : [];
  const rel = rel0.length ? rel0 : fallback && past(fallback) ? [["", fallback] as [string, string]] : [];
  const rows: [string, ReactNode][] = [];
  if (rel.length === 1 && !rel[0][0]) rows.push(["Uscita", itDate(rel[0][1])]);
  else if (rel.length)
    rows.push([
      "Uscita",
      rel.map((x, i) => (
        <View key={i} style={{ marginTop: i ? 3 : 0 }}>
          <Text style={{ color: t.ink, fontSize: 13.8 }}>{itDate(x[1])}</Text>
          {x[0] ? <Text style={{ color: t.ink2, fontSize: 12.5 }}>{x[0].split("/").map((r) => REGIONS[r] || r).join(", ")}</Text> : null}
        </View>
      )),
    ]);
  if (p.pre && past(p.pre)) rows.push(["Pre-release", itDate(p.pre)]);
  if (p.price) {
    const booster = (p.cont || []).some((x) => /^1 Booster Pack contains/i.test(x));
    const pr = p.price;
    const u = pr[2] ? UNITS[pr[2]] : type === "ST" ? UNITS.deck : booster ? UNITS.pack : "";
    rows.push(["Prezzo", pr[1].replace(".", ",") + (pr[0] === "USD" ? " $" : " ¥") + (u ? " " + u : "")]);
  }
  if (other.length) rows.push(["Contenuto", other.map((x, i) => <Text key={i} style={{ color: t.ink, fontSize: 13.8, marginTop: i ? 3 : 0 }}>{x}</Text>)]);
  const pk = packUrl(code);
  return (
    <View style={{ marginTop: 16 }}>
      {big.length ? (
        <View style={{ flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line, paddingVertical: 12, marginBottom: 6 }}>
          {big.slice(0, 3).map(([v, lab], i) => (
            <View key={lab} style={{ flex: 1, paddingLeft: i ? 12 : 0, borderLeftWidth: i ? 1 : 0, borderColor: t.line }}>
              <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 26, lineHeight: 30, fontVariant: ["tabular-nums"] }}>{v}</Text>
              <Text style={{ color: t.ink2, fontSize: 12.5 }}>{lab}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {rows.length || pk ? (
        <Details title="Uscita e prezzo" open={false}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingBottom: 12 }}>
            {pk ? <Image source={pk} style={{ width: 80, height: 150 }} contentFit="contain" cachePolicy="disk" accessibilityLabel={"Confezione di " + code} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {rows.map(([k, v], i) => (
                <View key={k} style={{ flexDirection: "row", gap: 6, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: t.line, alignItems: "baseline" }}>
                  <Text style={{ width: 84, color: t.ink2, fontSize: FS.sm }}>{k}</Text>
                  <View style={{ flex: 1, minWidth: 0 }}>{typeof v === "string" ? <Text style={{ color: t.ink, fontSize: FS.md }}>{v}</Text> : v}</View>
                </View>
              ))}
            </View>
          </View>
        </Details>
      ) : null}
      {p.rar && p.rar.length ? (
        <View style={{ marginTop: 12, gap: 6 }}>
          <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "600", fontSize: 10.5, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 2 }}>Rarità</Text>
          {rarRows(p.rar as any).map((row, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 6 }}>
              {row.map((x) => (
                <View key={x[0]} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, paddingVertical: 7, paddingHorizontal: 10, borderRadius: R.chip, backgroundColor: t.surface2 }}>
                  <Text style={{ color: t.ink, fontSize: 12.5, flexShrink: 1 }} numberOfLines={1}>{x[0]}</Text>
                  <Text style={{ color: i === 0 ? col : t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 13 }}>{String(x[1])}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, paddingTop: 12 }}>
        <Text style={{ color: t.ink2, fontSize: 11.8, flexShrink: 1 }}>{p.price && p.price[0] === "USD" ? "Dati ufficiali Bandai · prezzo consigliato USA" : "Dati ufficiali Bandai"}</Text>
        {p.url ? (
          <Pressable onPress={() => Linking.openURL(p.url)} hitSlop={6}>
            <Text style={{ color: t.blue, fontWeight: "600", fontSize: 13.1 }}>Pagina ufficiale ↗</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
