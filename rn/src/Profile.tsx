// Nome pubblico e mazzi visibili agli altri utenti (29 dicembre 2026): appena entrati con Google si sceglie il nome pubblico; chi ha un nome utente vede
// l'avviso al primo mazzo completo; campi della pagina Account.
import { tx } from "./i18n";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COND, closeAsk, openAsk, saveProfile, startCommunity, usePublic } from "./community";
import { whenIntroDone } from "./Intro";
import { useNewsBusy } from "./News";
import { TERMS } from "./legal";
import { LegalText } from "./LegalPage";
import { ONLINE, useMe } from "./net";
import { Sheet } from "./Sheet";
import { DISPLAY, Text, TextInput } from "./Text";
import { FS, R, useTheme } from "./theme";
import { toast } from "./toast";
import { Btn } from "./visual";

export function Toggle({ label, sub, on, set }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => set(!on)} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: FS.md, fontWeight: "600", lineHeight: 21 }}>{label}</Text>
        {sub ? <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 18, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      <Switch value={on} onValueChange={set} importantForAccessibility="no-hide-descendants" trackColor={{ false: t.line, true: t.accent }} thumbColor="#fff" {...({ activeThumbColor: "#fff" } as any)} />
    </Pressable>
  );
}
function NameField({ v, set }: { v: string; set: (s: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: t.ink2, fontSize: FS.sm }}>{tx("Nome pubblico")}</Text>
      <TextInput value={v} onChangeText={set} maxLength={20} autoCapitalize="none" autoCorrect={false} accessibilityLabel={tx("Nome pubblico")} style={{ height: 48, paddingHorizontal: 14, borderRadius: R.btn, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, color: t.ink, fontSize: 16 }} />
    </View>
  );
}
const Err = ({ msg }: { msg: string }) => {
  const t = useTheme();
  return msg ? <Text accessibilityRole="alert" style={{ color: t.cards.Red, fontSize: FS.sm, lineHeight: 18 }}>{msg}</Text> : null;
};

function Terms({ open }: { open: () => void }) {
  const t = useTheme();
  return (
    <Text style={{ color: t.ink2, fontSize: FS.sm, lineHeight: 20 }}>
      {tx("Continuando accetti le ")}
      <Text onPress={open} accessibilityRole="link" style={{ color: t.cyan, textDecorationLine: "underline" }}>{tx("condizioni d'uso")}</Text>.
    </Text>
  );
}

// pagina Account
export function ProfileFields() {
  const t = useTheme(),
    me = useMe(),
    [a, setA] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => setA((me && me.pub) || ""), [me && me.pub]);
  if (!me || me.pub === undefined) return null;
  const save = async (x: { a?: string; auto?: boolean }) => {
    if (busy) return;
    setBusy(true);
    const m = await saveProfile(x);
    setBusy(false);
    setMsg(m);
    if (!m && x.a) toast(tx("Nome pubblico modificato."));
  };
  return (
    <View style={{ gap: 10, marginBottom: 20 }}>
      <NameField v={a} set={setA} />
      {a.trim() !== me.pub ? <Btn label={tx("Salva")} pri height={48} onPress={() => save({ a: a.trim() })} /> : null}
      <Err msg={msg} />
      {me.pub ? <Toggle label={tx("Mazzi completi visibili agli altri utenti")} on={me.auto === true && !!me.cond} set={(v) => (v && !me.cond ? openAsk() : save({ auto: v }))} /> : null}
    </View>
  );
}

// avviso: finché non si preme Continua non si pubblica niente
export function CommunityHost() {
  const t = useTheme(),
    me = useMe(),
    { ask } = usePublic(),
    news = useNewsBusy();
  const [a, setA] = useState(""),
    [on, setOn] = useState(true),
    [read, setRead] = useState(false), // condizioni d'uso lette nello stesso riquadro
    [first, setFirst] = useState(false), // fissato all'apertura: salvando il nome il titolo non cambia mentre il riquadro si chiude
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => void whenIntroDone(startCommunity), []);
  useEffect(() => {
    if (ask) setA((me && me.pub) || ""), setFirst(!!me && !me.pub), setOn(true), setMsg(""), setRead(false);
  }, [ask]);
  if (!ONLINE) return null;
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(await saveProfile(me && a.trim() === me.pub ? { auto: on, cond: COND } : { a: a.trim(), auto: on, cond: COND }));
    setBusy(false);
  };
  return (
    <Sheet visible={ask && !!me && !news} onClose={closeAsk} onBack={() => (read ? setRead(false) : closeAsk())}>
      {read ? (
        <SafeAreaView edges={["bottom"]} style={{ backgroundColor: t.bg, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 20, gap: 14, flexShrink: 1 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page }}>{tx("Condizioni d'uso")}</Text>
          <ScrollView style={{ flexShrink: 1 }}>
            <LegalText d={TERMS} />
          </ScrollView>
          <Btn label={tx("Indietro")} height={48} onPress={() => setRead(false)} />
        </SafeAreaView>
      ) : (
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: t.bg, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 20, gap: 14 }}>
        <Text accessibilityRole="header" style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.page }}>{first ? tx("Scegli il nome pubblico") : tx("Mazzi pubblici")}</Text>
        <Text style={{ color: t.ink2, fontSize: FS.md, lineHeight: 22 }}>{tx("I mazzi completi saranno visibili a tutti con il nome pubblico.")}</Text>
        <NameField v={a} set={setA} />
        <Toggle label={tx("Mazzi completi visibili agli altri utenti")} on={on} set={setOn} />
        <Err msg={msg} />
        <Terms open={() => setRead(true)} />
        <Btn label={first ? tx("Salva") : tx("Continua")} pri height={48} style={{ opacity: busy ? 0.6 : 1 }} onPress={go} />
      </SafeAreaView>
      )}
    </Sheet>
  );
}
