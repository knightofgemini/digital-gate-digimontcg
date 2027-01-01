// Ricerca carte (come l'app attuale sul telefono): titolo, "N carte" con la vista elenco/immagini, carte nell'ordine
// dei dati (dalle più recenti svelate); ricerca, fotocamera e Filtri nella barra in basso, filtri attivi come etichette.
import { tx } from "../../i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ALYCARDS, CARDS, Fmt, SETBY, normQ, relevance, useData } from "../../data";
import { CardSortT, sortCards } from "../../cardSort";
import { owned, useStore } from "../../store";
import { ActiveChips, FilterSheet, fltCount } from "../../FilterSheet";
import { EMPTY, Filters, alyFlt, anyFlt, cardMatches, qmHolder, srcCards } from "../../filters";
import { AlyChips, CardList, CountRow, FmtTabs, OwnToggle, inAlyGroup } from "../../items";
import { Screen, TABNAV } from "../../chrome";
import { BOTTOM_PAD, BottomBar } from "../../BottomBar";
import { View } from "react-native";

const SORT0: CardSortT = { k: "recent", d: 1 };
const dateOf = (id: string) => (SETBY[id] ? SETBY[id].date : "");
const qtyOf = (k: string) => owned({ k } as any);

export default function Carte() {
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filters>(EMPTY);
  const [open, setOpen] = useState(false);
  // "Tutte / Possedute" e "Ordina per" (Fase 3): ogni volta si parte da Tutte e dalle più recenti
  const [own, setOwn] = useState(false);
  const [sort, setSort] = useState<CardSortT>(SORT0);
  const [fmt, setFmt] = useState<Fmt>("");
  const [grp, setGrp] = useState("");
  const sv = useStore();
  const nf = fltCount(f);
  // arrivando da "Tutte le espansioni" nei Filtri di un prodotto: stessa ricerca e stessi filtri, Filtri aperto
  const p = useLocalSearchParams<{ q?: string; flt?: string; fo?: string; t?: string; kb?: string }>();
  // "Cerca una carta" della Home (goSearch): stessa ricerca di sempre, con il campo attivo e la tastiera aperta
  const [kb, setKb] = useState("");
  useEffect(() => {
    if (!p.kb) return;
    setKb(p.kb);
    router.setParams({ kb: undefined });
  }, [p.kb]);
  // arrivando da Prodotti testo e filtri si azzerano (non con "Tutte le espansioni", che li porta con sé)
  useFocusEffect(
    useCallback(() => {
      if (/^\/prodott/.test(TABNAV.from) && p.flt == null) {
        setQ("");
        setF(EMPTY);
      }
      TABNAV.from = "";
    }, [p.flt])
  );
  useEffect(() => {
    if (p.flt == null) return;
    try {
      setF({ ...EMPTY, ...JSON.parse(p.flt) });
    } catch {}
    setQ(p.q || "");
    if (p.fo === "1") setOpen(true);
    router.setParams({ q: undefined, flt: undefined, fo: undefined, t: undefined });
  }, [p.t]);

  const dv = useData(); // carte nuove arrivate ad app aperta
  const list = useMemo(() => {
    const nq = normQ(q);
    const l = (fmt ? ALYCARDS.filter((c) => inAlyGroup(c, grp)) : srcCards(f, CARDS)).filter((c) => cardMatches(c, nq, f));
    // ordine scelto nei Filtri; con l'ordine di partenza e una ricerca le carte restano per rilevanza
    const def = sort.k === SORT0.k && sort.d === SORT0.d;
    if (!def) return sortCards(l, sort, dateOf, qtyOf);
    if (!nq || f.qm === "text") return l;
    return l
      .map((c, j) => ({ c, j, r: relevance(c, nq) }))
      .sort((a, b) => a.r - b.r || a.j - b.j)
      .map((o) => o.c);
  }, [q, f, dv, fmt, grp, sort, sort.k === "own" || sort.k === "miss" ? sv : 0]);

  return (
    <Screen title={tx("Ricerca carte")}>
      <CardList
        list={list}
        own={own && !fmt}
        aly={!!fmt}
        padBottom={BOTTOM_PAD + (nf ? 42 : 0)}
        header={
          <View style={{ paddingTop: 4 }}>
            <FmtTabs f={fmt} set={(v) => (setFmt(v), setF((x) => (v ? alyFlt(x) : x)))} />
            {fmt ? <AlyChips g={grp} set={setGrp} /> : null}
            {list.length ? <CountRow n={list.length} top={fmt ? 12 : 0} right={fmt ? undefined : <OwnToggle on={own} set={setOwn} />} /> : null}
          </View>
        }
        empty={q || anyFlt(f) || f.qm ? tx("Nessun risultato.") : ""}
      />
      <BottomBar q={q} setQ={setQ} placeholder={qmHolder(f.qm)} cam filter={{ n: nf, onPress: () => setOpen(true) }} chips={nf ? <ActiveChips f={f} setF={setF} /> : undefined} focus={kb} />
      <FilterSheet noAlt={!!fmt} visible={open} f={f} setF={(x) => setF(fmt ? alyFlt(x) : x)} onClose={() => setOpen(false)} count={list.length} sort={sort} setSort={setSort} sortDef={SORT0} />
    </Screen>
  );
}
