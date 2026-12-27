// Account (dalle Impostazioni): accesso dal browser con Google o nome utente, stato del salvataggio online, uscita, eliminazione. Password, codice di
// recupero, collegamento di Google ed eliminazione si fanno nella pagina Account del sito. Logica in sync.ts.
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";
import { Avatar } from "../Avatar";
import { Screen, useBarState } from "../chrome";
import { S, collStats, favCount, useStore } from "../store";
import { answer, logout, openSite, startLogin, sync, syncText, useSync } from "../sync";
import { DISPLAY, Text } from "../Text";
import { FS, R, useTheme } from "../theme";
import { toast } from "../toast";
import { Btn } from "../visual";

const H = 48;
const Title = ({ children }: { children: string }) => {
  const t = useTheme();
  return <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page, lineHeight: 30 }}>{children}</Text>;
};
const Para = ({ children }: { children: any }) => {
  const t = useTheme();
  return <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22, marginTop: 6 }}>{children}</Text>;
};
const Link = ({ label, color, onPress }: { label: string; color: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={{ paddingVertical: 10 }}>
    <Text style={{ color, fontWeight: "600", fontSize: 14 }}>{label}</Text>
  </Pressable>
);
const open = (f: () => Promise<any>) => f().catch(() => toast("Accesso non riuscito. Riprova."));

function Guest() {
  const t = useTheme(), a = useSync();
  return (
    <>
      <Title>Salvataggio online</Title>
      <Para>Collezione, preferite e mazzi su ogni dispositivo. Accesso gratuito con Google o nome utente.</Para>
      {/* marchio e colori del pulsante: quelli ufficiali di Google */}
      <Pressable
        onPress={() => open(() => startLogin(true))}
        accessibilityRole="button"
        accessibilityLabel="Continua con Google"
        style={{ height: H, marginTop: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, borderRadius: R.btn, borderWidth: 1, borderColor: t.dark ? "#8e918f" : "#747775", backgroundColor: t.dark ? "#131314" : "#fff" }}
      >
        <Image source={require("../../assets/google.png")} style={{ width: 20, height: 20 }} />
        <Text style={{ color: t.dark ? "#e3e3e3" : "#1f1f1f", fontWeight: "500", fontSize: FS.md }}>Continua con Google</Text>
      </Pressable>
      <Btn label="Nome utente e password" height={H} style={{ marginTop: 10 }} onPress={() => open(() => startLogin(false))} />
      {a.msg ? <Text accessibilityRole="alert" style={{ color: t.accent, fontSize: FS.md, lineHeight: 22, marginTop: 12 }}>{a.msg}</Text> : null}
      <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 20, marginTop: 14 }}>
        Continuando accetti l'informativa{" "}
        <Text onPress={() => openSite("/privacy")} accessibilityRole="link" style={{ color: t.cyan, fontWeight: "600" }}>Privacy</Text>.
      </Text>
    </>
  );
}
function Other() {
  const a = useSync();
  return (
    <>
      <Title>Dati di un altro account</Title>
      <Para>{"Su questo dispositivo ci sono dati salvati con un altro account. Aggiungerli a «" + a.ask!.got.u.name + "»?"}</Para>
      <Btn label="Aggiungi all'account" pri height={H} style={{ marginTop: 22 }} onPress={() => answer("add")} />
      <Btn label="Sostituisci con i dati dell'account" height={H} style={{ marginTop: 10 }} onPress={() => answer("swap")} />
      <Btn label="Annulla l'accesso" height={H} style={{ marginTop: 10 }} onPress={() => answer("no")} />
    </>
  );
}
function User() {
  const t = useTheme(), a = useSync(), u = a.user;
  useStore();
  const [k, l] = syncText(a), col = k === "ok" ? t.ok : k ? t.accent : t.ink2;
  const nums: [number, string, string][] = [
    [collStats().copies, "carte", "/collezione"],
    [S.decks.length, "mazzi", "/mazzi"],
    [favCount(), "preferite", "/collezione"],
  ];
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Avatar name={u ? u.name : ""} size={60} />
        <View style={{ flex: 1 }}>
          <Title>{u ? u.name : "Account"}</Title>
          {u && u.g ? <Text style={{ color: t.ink2, fontSize: FS.sm, marginTop: 2 }}>{"Google · " + u.g}</Text> : null}
        </View>
      </View>
      <Pressable onPress={() => sync(true)} accessibilityRole="button" accessibilityLabel={l + " Sincronizza ora."} style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 44, marginTop: 14 }}>
        {a.busy ? (
          <ActivityIndicator size="small" color={t.ink2} style={{ width: 18 }} />
        ) : (
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Path d={k === "ok" ? "M5 12.5l4.5 4.5L19 7.5" : "M12 19V5M6 11l6-6 6 6"} stroke={col} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        )}
        <Text style={{ color: col, fontSize: FS.md, lineHeight: 21, flex: 1 }}>{l}</Text>
      </Pressable>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line, marginTop: 10, marginBottom: 20 }}>
        {nums.map(([n, x, h], i) => (
          <Pressable key={x} onPress={() => router.navigate(h as any)} accessibilityRole="button" style={{ flex: 1, paddingVertical: 14, paddingLeft: i ? 16 : 0, borderLeftWidth: i ? 1 : 0, borderColor: t.line }}>
            <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 28, lineHeight: 34 }}>{n.toLocaleString("it-IT")}</Text>
            <Text style={{ color: t.ink2, fontSize: FS.sm }}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <Btn label="Gestisci account" height={H} onPress={() => openSite("/account")} />
      <Btn label="Esci" height={H} style={{ marginTop: 10 }} onPress={() => logout()} />
      <View style={{ flexDirection: "row", gap: 26, marginTop: 24 }}>
        <Link label="Elimina account" color={t.cards.Red} onPress={() => openSite("/account?elimina=1")} />
        <Link label="Privacy" color={t.cyan} onPress={() => openSite("/privacy")} />
      </View>
    </>
  );
}
export default function Account() {
  const t = useTheme(), bar = useBarState(), a = useSync();
  return (
    <Screen bs={bar} title="Account" back={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
      <ScrollView onScroll={bar.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20 + bar.pad, paddingBottom: 32 }}>
        {a.ask ? <Other /> : a.ph === "on" ? <User /> : a.ph === "in" ? (
          <View style={{ alignItems: "center", gap: 14, paddingTop: 60 }}>
            <ActivityIndicator color={t.accent} />
            <Text style={{ color: t.ink2, fontSize: FS.md }}>Accesso in corso…</Text>
          </View>
        ) : <Guest />}
      </ScrollView>
    </Screen>
  );
}
