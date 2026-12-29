// Struttura del sito: sul telefono quella dell'app (rn/src/app/_layout.tsx, senza le parti solo Android: aggiornamento
// dell'APK, notifiche, recupero dei dati della vecchia app), su computer la cornice di desk/shell.tsx.
import { lang, tx } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Stack, usePathname } from "expo-router";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { loadStore } from "../store";
import { ToastHost } from "../toast";
import { startDataUpdates } from "../dataupd";
import { startQA } from "../qa";
import { startArt } from "../homeArt";
import { startDiciture } from "../diciture";
import { NewsHost, showNews } from "../News";
import { FavSheetHost } from "../FavSheet";
import { CommunityHost } from "../Profile";
import { loadThemePref, useTheme } from "../theme";
import { FONTS } from "../Text";
import { KbProbe, MoreSheet, TabBar, useTabPad } from "../chrome";
import { Intro, whenIntroDone } from "../Intro";
import { startOffline } from "../offline";
import { refreshPrices } from "../prices";
import { BYKEY, SETBY } from "../data";
import { deckById } from "../decks";
import { startCloud } from "../cloud";
import { AccHost } from "../desk/account";
import { AndroidTip } from "../desk/altro";
import { DESK_MIN, useDesk } from "../desk/kit";
import { deskNews } from "../desk/news";
import { DeskRoot } from "../desk/shell";

const TITLES: Record<string, string> = { "/prodotti": tx("Prodotti"), "/carte": tx("Ricerca carte"), "/collezione": tx("Collezione"), "/mazzi": "Deckbuilding", "/regole": tx("Regole"), "/scansiona": tx("Scansiona"), "/personalizzazione": tx("Personalizzazione"), "/modifica-home": tx("Modifica Home"), "/offline": tx("Immagini offline"), "/info": tx("Informazioni"), "/lingua": tx("Lingua"), "/scarica": tx("App per Android"), "/account": "Account", "/privacy": "Privacy", "/condizioni": tx("Condizioni d'uso") };
function titleOf(p: string) {
  const [, a, b] = p.split("/");
  let id = b || "";
  try { id = decodeURIComponent(id); } catch {}
  if (a === "prodotto") { const s = SETBY[id]; return s ? s.code + " " + s.name : tx("Prodotto"); }
  if (a === "carta") { const c = BYKEY[id]; return c ? c.name + " (" + c.code + ")" : tx("Carta"); }
  if (a === "mazzo" || a === "lista") { const d = deckById(id); return (a === "lista" ? tx("Lista degli acquisti") + " · " : "") + (d ? d.name : tx("Mazzo")); }
  if (a === "condiviso") return tx("Mazzo");
  return TITLES[p] || "";
}
// pagina aperta da prima di una pubblicazione: se un suo file non c'è più si ricarica (al massimo una volta al minuto)
if (typeof window !== "undefined" && window.addEventListener) {
  const f = (m: any) => {
    if (!/Loading (module|chunk)|dynamically imported|AsyncRequire/i.test(String((m && m.message) || m)) || !navigator.onLine) return;
    try { if (Date.now() - +(sessionStorage.getItem("dg-rl") || 0) < 60e3) return; sessionStorage.setItem("dg-rl", String(Date.now())); } catch { return; }
    location.reload();
  };
  window.addEventListener("error", (e) => f(e.error || e.message));
  window.addEventListener("unhandledrejection", (e) => f(e.reason));
}
function PhoneRoot() {
  const t = useTheme();
  const withBar = { backgroundColor: t.bg, paddingBottom: useTabPad() };
  return (
    <>
      <KbProbe />
      <Stack screenOptions={{ headerShown: false, contentStyle: withBar, animation: "slide_from_right" }}>
        <Stack.Screen name="(tabs)" options={{ contentStyle: { backgroundColor: t.bg } }} />
        <Stack.Screen name="carta/[k]" options={{ presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } }} />
        <Stack.Screen name="scansiona" options={{ animation: "fade", presentation: "fullScreenModal", contentStyle: { backgroundColor: "#000" } }} />
      </Stack>
      <TabBar />
      <MoreSheet />
      <AndroidTip />
      <ToastHost />
      <FavSheetHost />
      <NewsHost />
      <CommunityHost />
      <Intro />
    </>
  );
}
const HOME_EN = "Digital Gate · Digimon TCG Cards, Decks and Collection"; // uguale a public/index.html
function Root() {
  const p = usePathname(), t = useTheme();
  const first = useRef(true);
  useEffect(() => {
    const x = titleOf(p), en = lang() === "en", was = first.current; first.current = false;
    // pagina appena aperta in inglese: resta il suo titolo completo (sito/build.py), quello che leggono i motori di ricerca
    if (en && was && x && document.title !== HOME_EN) return;
    document.title = x ? x + " · Digital Gate" : en ? HOME_EN : "Digital Gate · Digimon TCG";
  }, [p]);
  useEffect(() => { const m = document.querySelector('meta[name="theme-color"]'); m && m.setAttribute("content", t.bg); document.body.style.background = t.bg; }, [t]);
  return <>{useDesk() ? <DeskRoot /> : <PhoneRoot />}<AccHost /></>;
}
export default function RootLayout() {
  const t = useTheme();
  const [ready, setReady] = useState(false);
  const [fonts, fontErr] = useFonts(FONTS);
  useEffect(() => {
    Promise.all([loadStore(), loadThemePref()]).finally(() => {
      setReady(true);
      startCloud();
      startOffline();
      refreshPrices();
      startArt(window.innerWidth >= DESK_MIN ? (f: any) => f() : whenIntroDone);
      startDiciture();
      startDataUpdates((n) => (window.innerWidth >= DESK_MIN ? deskNews(n) : showNews(n)));
      startQA();
      if ("serviceWorker" in navigator && !__DEV__) navigator.serviceWorker.register("/digital-gate-digimontcg/sw.js").catch(() => {});
    });
  }, []);
  if (!ready || (!fonts && !fontErr)) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}
