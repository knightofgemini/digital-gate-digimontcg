// Struttura dell'app: schede principali (gruppo "(tabs)") e, sopra, le pagine di prodotto, carta, mazzo…
// La barra di navigazione in basso è una sola per tutta l'app (come nell'app attuale resta anche nelle pagine di prodotto e mazzo).
// All'avvio si leggono caratteri, tema scelto, collezione, preferite e mazzi salvati nel dispositivo.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { loadStore } from "../store";
import { startSync } from "../sync";
import { ToastHost } from "../toast";
import { startDataUpdates, whenFirstCheck } from "../dataupd";
import { startQA } from "../qa";
import { askNotifications, startBackground } from "../bgTask";
import { startArt } from "../homeArt";
import { startDiciture } from "../diciture";
import { loadKey } from "../ghArt";
import { NewsHost, showNews, whenNewsIdle } from "../News";
import { FavSheetHost } from "../FavSheet";
import { CommunityHost } from "../Profile";
import { UpdateCheck } from "../Update";
import { loadThemePref, useTheme } from "../theme";
import { FONTS } from "../Text";
import { KbProbe, MoreSheet, TabBar, useTabPad } from "../chrome";
import { Intro, whenIntroDone } from "../Intro";
import { loadImages } from "../imgstore";
import { startOffline } from "../offline";
import { Migrate, needMigration } from "../Migrate";
import { loadSavedPrices, refreshPrices } from "../prices";

function Root() {
  const t = useTheme();
  const pad = useTabPad();
  const withBar = { backgroundColor: t.bg, paddingBottom: pad };
  return (
    <>
      <KbProbe />
      <StatusBar style={t.dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: withBar, animation: "slide_from_right" }}>
        <Stack.Screen name="(tabs)" options={{ contentStyle: { backgroundColor: t.bg } }} />
        <Stack.Screen name="prodotto/[id]" />
        {/* sopra la pagina da cui si apre (che resta visibile tirando giù la scheda per chiuderla) */}
        <Stack.Screen name="carta/[k]" options={{ presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } }} />
        <Stack.Screen name="mazzo/[id]" />
        <Stack.Screen name="lista/[id]" />
        <Stack.Screen name="scansiona" options={{ animation: "fade", presentation: "fullScreenModal", contentStyle: { backgroundColor: "#000" } }} />
        <Stack.Screen name="offline" />
        <Stack.Screen name="account" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="condizioni" />
        <Stack.Screen name="info" />
        <Stack.Screen name="personalizzazione" />
        <Stack.Screen name="lingua" />
        <Stack.Screen name="modifica-home" />
        <Stack.Screen name="regole" />
        <Stack.Screen name="tagli" />
        <Stack.Screen name="diciture" />
      </Stack>
      <TabBar />
      <MoreSheet />
      <ToastHost />
      <FavSheetHost />
      <NewsHost />
      <CommunityHost />
      <UpdateCheck />
      <Intro />
    </>
  );
}

export default function RootLayout() {
  const t = useTheme();
  const [ready, setReady] = useState(false);
  const [fonts, fontErr] = useFonts(FONTS);
  const [migr, setMigr] = useState(false);
  useEffect(() => {
    Promise.all([loadStore(), loadThemePref(), loadImages(), loadSavedPrices()]).finally(async () => {
      // prima volta dopo l'installazione sopra l'app attuale: si recuperano i suoi dati prima di scaricare qualunque cosa
      const m = await needMigration();
      setMigr(m);
      setReady(true);
      if (!m) startOffline();
      // account facoltativo: collezione, preferite e mazzi anche online (sync.ts)
      if (!m) startSync();
      refreshPrices();
      // tagli della Home scelti nell'editor (ramo home-art) e chiave GitHub dell'editor, se c'è
      startArt(whenIntroDone);
      // decisioni sulle diciture non ufficiali delle versioni (sezione Diciture, ramo diciture)
      startDiciture();
      loadKey();
      // carte nuove pubblicate sul sito (es. spoiler): scaricate subito all'apertura e messe in uso senza riavviare, poi
      // il riquadro "Carte nuove" con l'elenco (News.tsx). Durante il recupero dei dati dell'app vecchia niente
      // riquadro: comparirà all'apertura successiva
      startDataUpdates((n) => !m && showNews(n));
      // domande e risposte ufficiali aggiornate sul sito (qa.yml ogni notte)
      startQA();
      // controllo delle carte nuove anche ad app chiusa, con notifica (bgTask.ts); permesso chiesto dopo l'intro
      startBackground();
      // (anche la richiesta del permesso aspetta il riquadro delle carte nuove, se c'è)
      if (!m) whenFirstCheck(() => whenIntroDone(() => whenNewsIdle(() => setTimeout(askNotifications, 800))));
    });
  }, []);
  if (!ready || (!fonts && !fontErr)) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <SafeAreaProvider>
      <Root />
      {migr && (
        <Migrate
          onDone={() => {
            setMigr(false);
            startOffline();
            startSync();
          }}
        />
      )}
    </SafeAreaProvider>
  );
}
