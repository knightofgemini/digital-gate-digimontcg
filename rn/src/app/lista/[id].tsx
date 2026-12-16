// Lista degli acquisti di un mazzo (13 dicembre 2026, Fase 4 della rifinitura). Si apre dalle Statistiche del mazzo
// (nessuna sesta scheda in basso). Due alternative che non si sommano:
// - "Per giocare": numeri di carta con le copie ancora necessarie (una stampa compatibile già posseduta conta); la
//   stampa da comprare la sceglie l'utente, quindi nessun prezzo.
// - "Versioni scelte": stampa, codice, copie mancanti e stima (prezzo più basso tra Cardmarket e CardTrader della
//   stampa, in centesimi per copia, per le copie mancanti), senza spedizioni; "N/D" se manca la quotazione.
// Calcoli in deckAvail.ts. Niente acquisti, niente modifiche a wishlist, collezione o mazzo, niente prezzi nuovi.
import { useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { DISPLAY, Text } from "../../Text";
import { Screen, useBarState } from "../../chrome";
import { BYCODE, BYKEY, Card, thumbUrl, cardSrc, useData, verName } from "../../data";
import { baseOf, deckById } from "../../decks";
import { buyExact, centsText, deckAvailability, euroCents, listText } from "../../deckAvail";
import { bestVal, cmDate, cmUrl, cmVal, ctDate, ctUrl, ctVal, usePrices } from "../../prices";
import { CmMark, CtMark } from "../../shops";
import { openCard } from "../../nav";
import { S, useStore } from "../../store";
import { Btn } from "../../visual";
import { FS, R, useTheme } from "../../theme";
import { toast } from "../../toast";

type Mode = "play" | "exact";

export default function ShoppingList() {
  const t = useTheme();
  const bar = useBarState();
  const { id, m } = useLocalSearchParams<{ id: string; m?: string }>();
  useStore(); // copie e mazzi: la lista si aggiorna da sola
  usePrices();
  useData();
  const [mode, setMode] = useState<Mode>(m === "exact" ? "exact" : "play");
  const back = () => (router.canGoBack() ? router.back() : router.replace("/mazzi" as any));
  const d = deckById(id);
  if (!d)
    return (
      <Screen bs={bar} title="Lista degli acquisti" back={back}>
        <Text style={{ color: t.ink2, textAlign: "center", paddingTop: 48 + bar.pad }}>Mazzo non trovato.</Text>
      </Screen>
    );
  const av = deckAvailability(
    d.cards,
    (k) => (BYKEY[k] ? BYKEY[k].code : null),
    (code) => (BYCODE[code] || []).map((c) => c.k),
    (k) => S.qty[k] || 0
  );
  const est = buyExact(av, (k) => (BYKEY[k] ? euroCents(bestVal(BYKEY[k])) : null));
  const play = av.byCode.map((x) => ({ ...x, c: baseOf(x.code) || (BYCODE[x.code] || [])[0] }));
  const exact = est.rows.map((x) => ({ ...x, c: BYKEY[x.k] as Card }));
  const lines =
    mode === "play"
      ? play.map((x) => ({ n: x.missing, code: x.code, name: x.c ? x.c.name : "" }))
      : exact.map((x) => ({ n: x.missing, code: x.code, name: x.c.name, ver: verName(x.c), total: x.total }));
  const navList = (mode === "play" ? play.map((x) => x.c) : exact.map((x) => x.c)).filter(Boolean) as Card[];
  const missing = mode === "play" ? av.byCode.reduce((s, x) => s + x.missing, 0) : est.missing;
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(listText(d.name, mode, lines, av.unresolved, est));
      toast("Lista copiata negli appunti.");
    } catch (e) {
      toast("Non è stato possibile copiare la lista.");
    }
  };
  const dates = [cmDate() !== "—" ? "Cardmarket " + cmDate() : "", ctDate() !== "—" ? "CardTrader " + ctDate() : ""].filter(Boolean).join(", ");

  return (
    <Screen bs={bar} title="Lista degli acquisti" back={back}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 + bar.pad, paddingBottom: 48 }}>
        <Text style={{ color: t.ink2, fontSize: FS.sm }}>Mazzo</Text>
        <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 20, marginBottom: 10 }}>{d.name}</Text>
        <View style={{ flexDirection: "row", padding: 3, borderRadius: R.btn + 2, backgroundColor: t.surface2 }}>
          {(
            [
              ["play", "Per giocare"],
              ["exact", "Versioni scelte"],
            ] as [Mode, string][]
          ).map(([v, label]) => {
            const on = mode === v;
            return (
              <Pressable key={v} onPress={() => setMode(v)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, minHeight: 44, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: on ? t.surface : "transparent" }}>
                <Text style={{ color: on ? t.ink : t.ink2, fontWeight: on ? "700" : "500", fontSize: 14.4 }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: t.ink2, fontSize: 12.8, lineHeight: 18, marginTop: 8 }}>
          {mode === "play"
            ? "Copie che ti servono per giocare il mazzo: va bene qualsiasi stampa dello stesso numero di carta, quelle che hai già contano. La stampa da comprare la scegli tu."
            : "Copie che ti mancano nelle stampe precise scelte nel mazzo, con una stima del prezzo."}
        </Text>

        {missing === 0 ? (
          <View style={{ borderLeftWidth: 3, borderLeftColor: t.accent, paddingLeft: 10, marginTop: 18 }}>
            <Text style={{ color: t.ink, fontWeight: "600", fontSize: 15 }}>{mode === "play" ? "Hai già tutte le copie per giocare questo mazzo." : "Hai già tutte le versioni scelte."}</Text>
          </View>
        ) : (
          <View style={{ marginTop: 14 }}>
            <Text style={{ color: t.ink2, fontSize: FS.sm, marginBottom: 4 }}>{missing === 1 ? "1 copia da cercare" : missing + " copie da cercare"}</Text>
            {mode === "play"
              ? play.map((x) => (
                  <Row key={x.code} c={x.c} onPress={x.c ? () => openCard(x.c!, navList) : undefined} title={x.c ? x.c.name : x.code} sub={x.code + (x.have ? " · ne hai " + x.have + " di " + x.need : "")} n={x.missing} />
                ))
              : exact.map((x) => (
                  <Row key={x.k} c={x.c} onPress={() => openCard(x.c, navList)} title={x.c.name} sub={x.code + " · " + verName(x.c)} n={x.missing}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4, flexWrap: "wrap" }}>
                      <Text style={{ color: x.total == null ? t.ink2 : t.ink, fontWeight: "600", fontSize: 13.4, fontVariant: ["tabular-nums"] }}>
                        {x.total == null ? "N/D" : centsText(x.total) + (x.missing > 1 ? " (" + centsText(x.unit!) + " l'una)" : "")}
                      </Text>
                      <Shops c={x.c} />
                    </View>
                  </Row>
                ))}
            {mode === "exact" ? (
              <View style={{ marginTop: 16, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 12, gap: 4 }}>
                {est.priced === 0 ? (
                  <Text style={{ color: t.ink, fontWeight: "600", fontSize: 15 }}>Stima non disponibile</Text>
                ) : (
                  <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                    <Text style={{ color: t.ink, fontWeight: "600", fontSize: 15 }}>{est.unpriced ? "Subtotale stimato" : "Stima"}</Text>
                    <Text style={{ color: t.accent, fontFamily: DISPLAY, fontWeight: "700", fontSize: 20, fontVariant: ["tabular-nums"] }}>{centsText(est.cents)}</Text>
                  </View>
                )}
                {est.unpriced ? <Text style={{ color: t.ink2, fontSize: 12.8 }}>{est.unpriced === 1 ? "1 copia senza quotazione, non conteggiata." : est.unpriced + " copie senza quotazione, non conteggiate."}</Text> : null}
                <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 17 }}>{"Stima senza spedizioni, al prezzo più basso tra Cardmarket e CardTrader" + (dates ? " (" + dates + ")." : ".")}</Text>
              </View>
            ) : null}
          </View>
        )}

        {av.unknown ? (
          <View style={{ borderLeftWidth: 3, borderLeftColor: t.accent, paddingLeft: 10, marginTop: 18 }}>
            <Text style={{ color: t.ink, fontWeight: "600", fontSize: 13.4 }}>{"Da verificare: " + av.unknown + (av.unknown === 1 ? " copia" : " copie")}</Text>
            <Text style={{ color: t.ink2, fontSize: 12.5, lineHeight: 17, marginTop: 2 }}>
              {"Il catalogo non riconosce " + (av.unresolved.length === 1 ? "questa carta: " : "queste carte: ") + av.unresolved.map((x) => x.k + " ×" + x.n).join(", ") + ". Non sono nella lista né nella stima."}
            </Text>
          </View>
        ) : null}

        <Btn label="Copia lista" pri onPress={copy} style={{ marginTop: 22 }} height={46} />
      </ScrollView>
    </Screen>
  );
}

function Row({ c, title, sub, n, onPress, children }: { c?: Card | null; title: string; sub: string; n: number; onPress?: () => void; children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={n + " copie di " + title + ", " + sub} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.line }}>
      <View style={{ width: 40, height: 56, borderRadius: 4, overflow: "hidden", backgroundColor: t.surface2 }}>{c ? <Image source={cardSrc(c, 40)} placeholder={thumbUrl(c)} placeholderContentFit="cover" style={{ width: "100%", height: "100%" }} contentFit="cover" cachePolicy="disk" /> : null}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: t.ink, fontWeight: "600", fontSize: 14.4 }} numberOfLines={2}>
          {title}
        </Text>
        <Text style={{ color: t.ink2, fontSize: 12.5 }} numberOfLines={2}>
          {sub}
        </Text>
        {children}
      </View>
      <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 18, fontVariant: ["tabular-nums"] }}>{"× " + n}</Text>
    </Pressable>
  );
}

// collegamenti ai negozi della stampa (gli stessi della scheda carta), con il prezzo del negozio
function Shops({ c }: { c: Card }) {
  const t = useTheme();
  const a = cmVal(c),
    b = ctVal(c),
    ua = cmUrl(c),
    ub = ctUrl(c);
  const one = (mark: React.ReactNode, v: number | null, url: string | null, name: string) =>
    url ? (
      <Pressable key={name} onPress={() => Linking.openURL(url)} hitSlop={8} accessibilityRole="link" accessibilityLabel={"Apri su " + name} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        {mark}
        <Text style={{ color: t.cyan, fontSize: 12.5 }}>{v == null ? "N/D" : centsText(euroCents(v)!)}</Text>
      </Pressable>
    ) : null;
  return (
    <>
      {one(<CmMark size={13} />, a, ua, "Cardmarket")}
      {one(<CtMark size={13} />, b, ub, "CardTrader")}
    </>
  );
}
