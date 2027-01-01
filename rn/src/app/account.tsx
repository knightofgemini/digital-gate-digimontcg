// Account (dalle Impostazioni): accesso dal browser con Google o nome utente, stato del salvataggio online, uscita, eliminazione. Password, codice di
// recupero, collegamento di Google ed eliminazione si fanno nella pagina Account del sito. Logica in sync.ts.
import { tx, loc } from "../i18n";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";
import { Avatar } from "../Avatar";
import { ProfileFields } from "../Profile";
import { Screen, useBarState } from "../chrome";
import { S, collStats, favCount, useStore } from "../store";
import { answer, logout, openSite, startLogin, sync, syncText, useSync } from "../sync";
import { DISPLAY, Text } from "../Text";
import { FS, R, useTheme } from "../theme";
import { saveCopy } from "../saveCopy";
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
// disegni dei pulsanti (24 × 24, solo contorno)
const IC = {
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c.8-3.8 3.8-5.5 7.5-5.5s6.7 1.7 7.5 5.5",
  dl: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
  priv: "M12 3l7.5 2.8v5.4c0 4.6-3.1 8-7.5 9.8-4.4-1.8-7.5-5.2-7.5-9.8V5.8zM8.8 12l2.3 2.3 4.2-4.5",
  doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  out: "M10 4H5.5v16H10M15 8l4 4-4 4M19 12H9.5",
  del: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
};
const Privacy = () => <Btn label="Privacy" icon={IC.priv} height={H} style={{ marginTop: 10 }} onPress={() => router.push("/privacy" as any)} />;
const Cond = () => <Btn label={tx("Condizioni d'uso")} icon={IC.doc} height={H} style={{ marginTop: 10 }} onPress={() => router.push("/condizioni" as any)} />;
const open = (f: () => Promise<any>) => f().catch(() => toast(tx("Accesso non riuscito. Riprova.")));

function Guest() {
  const t = useTheme(), a = useSync();
  return (
    <>
      <Title>{tx("Salvataggio online")}</Title>
      <Para>{tx("Collezione, preferite e mazzi su ogni dispositivo. Accesso gratuito con Google o nome utente.")}</Para>
      {/* marchio e colori del pulsante: quelli ufficiali di Google */}
      <Pressable
        onPress={() => open(() => startLogin(true))}
        accessibilityRole="button"
        accessibilityLabel={tx("Continua con Google")}
        style={{ height: H, marginTop: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, borderRadius: R.btn, borderWidth: 1, borderColor: t.dark ? "#8e918f" : "#747775", backgroundColor: t.dark ? "#131314" : "#fff" }}
      >
        <Image source={require("../../assets/google.png")} style={{ width: 20, height: 20 }} />
        <Text style={{ color: t.dark ? "#e3e3e3" : "#1f1f1f", fontWeight: "500", fontSize: FS.md }}>{tx("Continua con Google")}</Text>
      </Pressable>
      <Btn label={tx("Nome utente e password")} height={H} style={{ marginTop: 10 }} onPress={() => open(() => startLogin(false))} />
      {a.msg ? <Text accessibilityRole="alert" style={{ color: t.accent, fontSize: FS.md, lineHeight: 22, marginTop: 12 }}>{a.msg}</Text> : null}
      <Cond />
      <Privacy />
      <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 20, marginTop: 14 }}>{tx("Continuando accetti le condizioni d'uso e l'informativa sulla privacy.")}</Text>
    </>
  );
}
function Other() {
  const a = useSync();
  return (
    <>
      <Title>{tx("Dati di un altro account")}</Title>
      <Para>{tx("Su questo dispositivo ci sono dati salvati con un altro account. Aggiungerli a «{0}»?", a.ask!.got.u.name)}</Para>
      <Btn label={tx("Aggiungi all'account")} pri height={H} style={{ marginTop: 22 }} onPress={() => answer("add")} />
      <Btn label={tx("Sostituisci con i dati dell'account")} height={H} style={{ marginTop: 10 }} onPress={() => answer("swap")} />
      <Btn label={tx("Annulla l'accesso")} height={H} style={{ marginTop: 10 }} onPress={() => answer("no")} />
    </>
  );
}
function User() {
  const t = useTheme(), a = useSync(), u = a.user;
  useStore();
  const [k, l] = syncText(a), col = k === "ok" ? t.ok : k ? t.accent : t.ink2;
  const nums: [number, string, string][] = [
    [collStats().copies, tx("carte"), "/collezione"],
    [S.decks.length, tx("mazzi"), "/mazzi"],
    [favCount(), tx("preferite"), "/collezione"],
  ];
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Avatar name={u ? u.name : ""} size={60} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.ink2, fontSize: FS.sm }}>{tx("Nome account")}</Text>
          <Title>{u ? u.name : "Account"}</Title>
          {u && u.g ? <Text style={{ color: t.ink2, fontSize: FS.sm, marginTop: 2 }}>{"Google · " + u.g}</Text> : null}
        </View>
      </View>
      <Pressable onPress={() => sync(true)} accessibilityRole="button" accessibilityLabel={tx("{0} Sincronizza ora.", l)} style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 44, marginTop: 14 }}>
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
            <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: 28, lineHeight: 34 }}>{n.toLocaleString(loc())}</Text>
            <Text style={{ color: t.ink2, fontSize: FS.sm }}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <ProfileFields />
      <Btn label={tx("Scarica i dati")} icon={IC.dl} height={H} onPress={saveCopy} />
      {/* password, codice di recupero e Google: chi entra solo con Google non ha niente da gestire */}
      {u && u.pw ? <Btn label={tx("Gestisci account")} icon={IC.user} height={H} style={{ marginTop: 10 }} onPress={() => openSite("/account?gestisci=1")} /> : null}
      <Cond />
      <Privacy />
      <Btn label={tx("Esci")} icon={IC.out} height={H} style={{ marginTop: 10 }} onPress={() => logout()} />
      <Btn label={tx("Elimina account")} icon={IC.del} danger height={H} style={{ marginTop: 10 }} onPress={() => openSite("/account?elimina=1")} />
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
            <Text style={{ color: t.ink2, fontSize: FS.md }}>{tx("Accesso in corso…")}</Text>
          </View>
        ) : <Guest />}
      </ScrollView>
    </Screen>
  );
}
