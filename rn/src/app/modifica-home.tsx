// Modifica Home (16 dicembre 2026, Fase 3, richiesta dell'utente: "tutti i vari caroselli riordinabili sopra o sotto,
// trascinandoli"). Si apre da ⋯ > Personalizzazione > Home o tenendo premuto il titolo di una sezione in Home.
// In evidenza resta sempre in cima. Ogni sezione: maniglia ⋮⋮ da tenere premuta e trascinare, occhio per nasconderla.
// "Ordine automatico" = Home secondo lo stato (homeSections, come prima); si spegne da solo appena si sposta una sezione.
// Salvataggio nel telefono (homeOrder.ts, "dg-home-order-v1"), logica in homeLogic.ts (prove in home-logic.test.mjs).
import { useRef, useState } from "react";
import { PanResponder, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { DISPLAY, Text } from "../Text";
import { FS, R, useTheme } from "../theme";
import { Screen, useBarState } from "../chrome";
import { setHomeOrder, useHomeOrder } from "../homeOrder";
import { DEFAULT_ORDER, EDIT_SECTIONS, type EditSection, moveSection } from "../homeLogic";

const NAMES: Record<EditSection, [string, string]> = {
  collection: ["Carte e mazzi", "Capsule con le carte possedute e i mazzi"],
  recent: ["Ultime uscite", "Copertine dei prodotti appena usciti"],
  deck: ["Riprendi il mazzo", "I tuoi mazzi, dal più recente"],
  goal: ["Set da completare", "Set iniziati, dal più vicino al completamento"],
  alerts: ["Soglia raggiunta", "Preferite sotto la tua soglia di prezzo"],
  spoilers: ["Ultimi spoiler", "Carte nuove dei prodotti in arrivo"],
  horizon: ["All’orizzonte", "Prodotti annunciati con la data"],
};
const ROW = 60;
const PITCH = ROW + 8;

function Eye({ color, off }: { color: string; off: boolean }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24">
      <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} fill="none" />
      {off ? <Path d="M4 4l16 16" stroke={color} strokeWidth={2} strokeLinecap="round" /> : null}
    </Svg>
  );
}
function Grip({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      {[6, 12, 18].map((y) => [9, 15].map((x) => <Rect key={x + "-" + y} x={x - 1.6} y={y - 1.6} width={3.2} height={3.2} rx={1.6} fill={color} />))}
    </Svg>
  );
}

export default function ModificaHome() {
  const t = useTheme();
  const bar = useBarState();
  const o = useHomeOrder();
  const [drag, setDrag] = useState<EditSection | null>(null);
  const [off, setOff] = useState(0);
  // valori correnti per i gesti (i PanResponder non vedono lo stato aggiornato)
  const cur = useRef({ order: o.order, o, start: 0, idx: 0 });
  cur.current.o = o;
  if (!drag) cur.current.order = o.order;

  const responders = useRef<Record<string, ReturnType<typeof PanResponder.create>>>({});
  const pr = (id: EditSection) => {
    if (responders.current[id]) return responders.current[id];
    responders.current[id] = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        const i = cur.current.order.indexOf(id);
        cur.current.start = i;
        cur.current.idx = i;
        setOff(0);
        setDrag(id);
      },
      onPanResponderMove: (_, g) => {
        const c = cur.current;
        const k = Math.max(0, Math.min(c.order.length - 1, Math.round(c.start + g.dy / PITCH)));
        if (k !== c.idx) {
          c.order = moveSection(c.order, id, k);
          c.idx = k;
        }
        setOff(g.dy - (c.idx - c.start) * PITCH);
      },
      onPanResponderRelease: () => end(),
      onPanResponderTerminate: () => end(),
    });
    return responders.current[id];
  };
  const end = () => {
    const c = cur.current;
    if (c.idx !== c.start) setHomeOrder({ ...c.o, auto: false, order: c.order });
    setDrag(null);
    setOff(0);
  };
  const order = drag ? cur.current.order : o.order;
  const toggleHidden = (id: EditSection) => {
    const h = o.hidden.indexOf(id) >= 0 ? o.hidden.filter((x) => x !== id) : o.hidden.concat(id);
    setHomeOrder({ ...o, hidden: h });
  };

  return (
    <Screen bs={bar} title="Modifica Home" back={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
      <ScrollView scrollEnabled={!drag} onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 + bar.pad, paddingBottom: 32 }}>
        <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 21, marginTop: 6 }}>
          Tieni premuta la maniglia <Text style={{ color: t.ink, fontWeight: "700" }}>⋮⋮</Text> e trascina una sezione sopra o sotto. L'occhio la nasconde.
        </Text>

        <Pressable
          onPress={() => setHomeOrder({ ...o, auto: !o.auto })}
          accessibilityRole="switch"
          accessibilityState={{ checked: o.auto }}
          style={{ marginTop: 14, minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: R.btn, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md }}>Ordine automatico</Text>
            <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 17 }}>Porta in alto mazzi e set su cui stai lavorando</Text>
          </View>
          <View style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: o.auto ? t.accent : t.line, alignItems: o.auto ? "flex-end" : "flex-start" }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: "#fff" }} />
          </View>
        </Pressable>

        <View style={{ marginTop: 14, height: ROW, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, borderRadius: R.btn, borderWidth: 1, borderStyle: "dashed", borderColor: t.line }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md }}>In evidenza</Text>
            <Text style={{ color: t.ink2, fontSize: FS.sm }}>Sempre in cima</Text>
          </View>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Rect x={5} y={11} width={14} height={10} rx={2} stroke={t.ink2} strokeWidth={2} fill="none" />
            <Path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={t.ink2} strokeWidth={2} fill="none" />
          </Svg>
        </View>

        <View style={{ marginTop: 8, gap: 8 }}>
          {order.map((id) => {
            const dr = drag === id;
            const hid = o.hidden.indexOf(id) >= 0;
            const [name, desc] = NAMES[id];
            return (
              <View
                key={id}
                style={{
                  height: ROW,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  paddingLeft: 14,
                  paddingRight: 4,
                  borderRadius: R.btn,
                  borderWidth: 1,
                  borderColor: dr ? t.accent : t.line,
                  backgroundColor: dr ? t.surface2 : t.surface,
                  opacity: hid && !dr ? 0.5 : 1,
                  zIndex: dr ? 2 : 0,
                  transform: dr ? [{ translateY: off }, { scale: 1.02 }] : [],
                  boxShadow: dr ? "0 12px 26px rgba(0,0,0,.45)" : undefined,
                } as any}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.md }} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={{ color: t.ink2, fontSize: FS.sm }} numberOfLines={1}>
                    {hid ? "Nascosta" : desc}
                  </Text>
                </View>
                <Pressable onPress={() => toggleHidden(id)} accessibilityRole="button" accessibilityLabel={(hid ? "Mostra " : "Nascondi ") + name} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                  <Eye color={hid ? t.ink2 : t.cyan} off={hid} />
                </Pressable>
                <View {...pr(id).panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={"Sposta " + name} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                  <Grip color={t.ink2} />
                </View>
              </View>
            );
          })}
        </View>

        <Pressable
          onPress={() => setHomeOrder({ ...DEFAULT_ORDER, order: EDIT_SECTIONS.slice() })}
          accessibilityRole="button"
          style={{ marginTop: 16, minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: R.btn, borderWidth: 1, borderColor: t.line }}
        >
          <Text style={{ color: t.cyan, fontWeight: "600", fontSize: FS.md }}>Ripristina ordine predefinito</Text>
        </Pressable>
        <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18, marginTop: 10, fontFamily: undefined }}>
          Una sezione senza contenuto (per esempio Soglia raggiunta senza avvisi) non compare, ma tiene il suo posto per quando torna.
        </Text>
      </ScrollView>
    </Screen>
  );
}
