// Colori presi da src/template.html (variabili CSS del tema chiaro e scuro).
// Tema: segue il telefono finché l'utente non sceglie chiaro/scuro dalle Impostazioni (salvato in "dg-theme", come nel sito).
import { useSyncExternalStore } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const light = {
  dark: false,
  bg: "#f1f4f9",
  surface: "#ffffff",
  surface2: "#e7ecf4",
  line: "#d3dbe8",
  ink: "#0f1a2e",
  ink2: "#51607a",
  accent: "#e0531a",
  accentInk: "#ffffff",
  accentSoft: "rgba(224,83,26,.13)",
  blue: "#1f4fd8",
  ok: "#17803d",
  cyan: "#0c7084",
  cyanSoft: "#e3f3f6",
  scrim: "rgba(10,16,30,.55)",
  cards: { Red: "#d6403a", Blue: "#2f6fe0", Yellow: "#e2b21a", Green: "#2e9e57", Black: "#2a2d36", Purple: "#8a4fd0", White: "#c4cad6" } as Record<string, string>,
};

const dark: typeof light = {
  dark: true,
  bg: "#0b1120",
  surface: "#131b2e",
  surface2: "#1c2640",
  line: "#26324f",
  ink: "#e8edf7",
  ink2: "#93a1bd",
  accent: "#ff7a3d",
  accentInk: "#1a0b03",
  accentSoft: "rgba(255,122,61,.13)",
  blue: "#7fa2ff",
  ok: "#4ade80",
  cyan: "#63d5ee",
  cyanSoft: "#12303a",
  scrim: "rgba(0,0,0,.65)",
  cards: { Red: "#ef5b55", Blue: "#5b92f5", Yellow: "#f0c43a", Green: "#46bd73", Black: "#6b7388", Purple: "#a878e8", White: "#e3e7ef" },
};

export type Theme = typeof light;

let PREF: "" | "light" | "dark" = "";
const subs = new Set<() => void>();
export async function loadThemePref() {
  try {
    const v = await AsyncStorage.getItem("dg-theme");
    if (v === "light" || v === "dark") PREF = v;
  } catch {}
}
export function setThemePref(v: "light" | "dark") {
  PREF = v;
  AsyncStorage.setItem("dg-theme", v).catch(() => {});
  subs.forEach((f) => f());
}
const sub = (f: () => void) => (subs.add(f), () => subs.delete(f));

export function useTheme(): Theme {
  const sys = useColorScheme();
  const pref = useSyncExternalStore(sub, () => PREF, () => PREF);
  return (pref || sys) === "dark" ? dark : light;
}

// ---- Gettoni del sistema grafico (28 novembre 2026, ritocco grafico scelto dall'utente: Home e Prodotti "Galleria",
// il resto "Carta protagonista", niente angoli smussati). Valori unici da usare al posto dei numeri sparsi nei file.
// Testo: 11 etichette · 13 dettagli · 15 testo · 17 nomi · 20 sezioni · 24 titoli di pagina · 34 In evidenza
export const FS = { xs: 11, sm: 13, md: 15, lg: 17, xl: 20, page: 24, sec: 20, hero: 34 };
// Stili di testo comuni (13 dicembre 2026, Fase 1.2): titoli di pagina Chakra Petch 24, sezioni e pannelli 20;
// effetti, spiegazioni e risposte IBM Plex Sans 15 / interlinea 22, dettagli 13. In evidenza resta a parte (FS.hero).
export const TYPE = {
  page: { fontSize: FS.page, lineHeight: 29 },
  sec: { fontSize: FS.sec, lineHeight: 25 },
  body: { fontSize: FS.md, lineHeight: 22 },
  detail: { fontSize: FS.sm, lineHeight: 19 },
};
// Spaziature (margine pagina 16, tra sezioni 32)
export const SP = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48 };
// Arrotondamenti: capsule e etichette · pulsanti e campi · immagini · fogli dal basso
export const R = { chip: 6, btn: 10, img: 12, sheet: 22 };
