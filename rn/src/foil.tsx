// La parola "Foil" con l'arcobaleno che scorre, come la classe .foil della vecchia app (4 dicembre 2026, richiesta
// dell'utente): stessi colori (#ff5f6d → #ffc371 → #f9f871 → #47e891 → #3fb7ff → #a66bff → di nuovo #ff5f6d), giro di
// 3 secondi, sfumatura larga il doppio della parola (si vede metà dei colori alla volta).
// Senza maschere grafiche: ogni lettera ha il colore della sfumatura nel suo punto, ricalcolato da un solo orologio
// comune a tutte le scritte (circa 12 volte al secondo, fermo con l'app in sottofondo o con le animazioni spente).
import { useEffect, useState } from "react";
import { AccessibilityInfo, AppState } from "react-native";
import { Text } from "./Text";

const STOPS = ["#ff5f6d", "#ffc371", "#f9f871", "#47e891", "#3fb7ff", "#a66bff", "#ff5f6d"].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const CYCLE = 3000;
const STEP = 80;

// colore della sfumatura in un punto (0-1, si ripete)
function colorAt(p: number) {
  p = ((p % 1) + 1) % 1;
  const x = p * (STOPS.length - 1);
  const i = Math.floor(x),
    f = x - i;
  const a = STOPS[i],
    b = STOPS[Math.min(i + 1, STOPS.length - 1)];
  const c = (k: number) => Math.round(a[k] + (b[k] - a[k]) * f);
  return "rgb(" + c(0) + "," + c(1) + "," + c(2) + ")";
}

// orologio comune
let phase = 0,
  timer: any = null,
  still = false,
  active = true;
const subs = new Set<(p: number) => void>();
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => {
    still = !!v;
    sync();
  })
  .catch(() => {});
AppState.addEventListener("change", (st) => {
  active = st === "active";
  sync();
});
function sync() {
  const run = subs.size > 0 && active && !still;
  if (run && !timer) {
    let last = Date.now();
    timer = setInterval(() => {
      const now = Date.now();
      phase = (phase + (now - last) / CYCLE) % 1;
      last = now;
      subs.forEach((f) => f(phase));
    }, STEP);
  } else if (!run && timer) {
    clearInterval(timer);
    timer = null;
  }
}
function usePhase() {
  const [p, setP] = useState(phase);
  useEffect(() => {
    subs.add(setP);
    sync();
    return () => {
      subs.delete(setP);
      sync();
    };
  }, []);
  return p;
}

// una parola arcobaleno (da mettere dentro un <Text>)
function Rainbow({ word }: { word: string }) {
  const p = usePhase();
  const n = Math.max(word.length, 1);
  return (
    <Text style={{ fontWeight: "700" }}>
      {word.split("").map((ch, i) => (
        // la sfumatura scorre verso destra come background-position della vecchia app: il colore di una lettera
        // arriva da sinistra
        <Text key={i} style={{ color: colorAt((i + 0.5) / n / 2 - p) }}>
          {ch}
        </Text>
      ))}
    </Text>
  );
}

// testo con le parole "foil" (maiuscole o minuscole) in arcobaleno e il resto normale
export function FoilWords({ text, style }: { text: string; style?: any }) {
  if (!/foil/i.test(text)) return <Text style={style}>{text}</Text>;
  const parts = text.split(/(foil)/i);
  return (
    <Text style={style}>
      {parts.map((s, i) => (i % 2 ? <Rainbow key={i} word={s} /> : s))}
    </Text>
  );
}
