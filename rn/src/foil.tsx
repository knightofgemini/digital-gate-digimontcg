// "Foil" come la classe .foil della vecchia app (4 dicembre 2026, richiesta dell'utente: "esattamente come nella vecchia
// app", e solo nella scheda della carta): testo in grassetto riempito da una sfumatura
// #ff5f6d → #ffc371 → #f9f871 → #47e891 → #3fb7ff → #a66bff → #ff5f6d larga il doppio della scritta, che scorre verso
// sinistra di due larghezze in 3 secondi, all'infinito (background-size 200%, background-position 0 → 200%, linear).
// Come in CSS: la scritta fa da maschera (MaskedView) a una striscia con la sfumatura ripetuta due volte, spostata con
// un'animazione nativa (niente lavoro per il JavaScript mentre scorre).
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import MaskedViewRaw from "@react-native-masked-view/masked-view";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Text } from "./Text";

const COLORS = ["#ff5f6d", "#ffc371", "#f9f871", "#47e891", "#3fb7ff", "#a66bff", "#ff5f6d"];
let uid = 0;
// i tipi del pacchetto non combaciano con quelli di React di questo progetto
const MaskedView: any = MaskedViewRaw;

export function Foil({ word, style }: { word: string; style?: any }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const x = useRef(new Animated.Value(0)).current;
  const id = useRef("foil" + ++uid).current;
  const w = box.w;
  useEffect(() => {
    if (!w) return;
    x.setValue(0);
    const a = Animated.loop(Animated.timing(x, { toValue: -2 * w, duration: 3000, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [w]);
  const ts = [style, { fontWeight: "700" }];
  // due giri della sfumatura uno dopo l'altro (4 larghezze): spostandosi di 2 larghezze torna identica
  const stops: any[] = [];
  [0, 1].forEach((r) => COLORS.forEach((c, i) => stops.push(<Stop key={r + "-" + i} offset={(r + i / (COLORS.length - 1)) / 2} stopColor={c} />)));
  return (
    <View
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        const nw = Math.ceil(width),
          nh = Math.ceil(height);
        if (nw !== box.w || nh !== box.h) setBox({ w: nw, h: nh });
      }}
    >
      <Text style={[ts, { color: "transparent" }]}>{word}</Text>
      {w ? (
        <MaskedView style={StyleSheet.absoluteFill} maskElement={<Text style={[ts, { color: "#000" }]}>{word}</Text>}>
          <Animated.View style={{ width: 4 * w, height: box.h, transform: [{ translateX: x }] }}>
            <Svg width={4 * w} height={box.h}>
              <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2={4 * w} y2="0" gradientUnits="userSpaceOnUse">
                  {stops}
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width={4 * w} height={box.h} fill={"url(#" + id + ")"} />
            </Svg>
          </Animated.View>
        </MaskedView>
      ) : null}
    </View>
  );
}
