// Sezione segreta "Diciture" (4 dicembre 2026, richiesta dell'utente): elenco delle diciture non ufficiali delle versioni
// (quelle di TakaOtaku: "Foil - Rare", "Textured - Special Rare", "Box Topper"…) con le carte che le hanno, e decisioni
// per dicitura o per singola versione: lasciarla, rinominarla, nasconderla; spunta "controllata" e nota.
// Si apre dalle Impostazioni, voce visibile solo con la chiave GitHub dell'editor (ghArt.ts). Le decisioni si salvano nel ramo
// `diciture` (diciture.ts) e valgono per tutti i telefoni senza APK nuovo.
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, FlatList, Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import Svg, { Path } from "react-native-svg";
import { DISPLAY, Text, TextInput } from "../Text";
import { FS, R, useTheme } from "../theme";
import { common } from "../ui";
import { Screen, useBarState } from "../chrome";
import { Btn } from "../visual";
import { toast } from "../toast";
import { openCard } from "../nav";
import { Card, RARITY, SETBY, SETS, cardsOfSet, hostSet, markText, thumbUrl, cardSrc, useData, verName } from "../data";
import { DIC_DEFAULTS, DicRule, DicState, dicState, isPlainLabel, labelRarity, labelRule, onDic } from "../diciture";
import { editDic, fetchDic, hasKey } from "../ghArt";

type V = { e: Card; host: string; bad: string };
type Group = { label: string; list: V[]; bad: number };
type Filter = "all" | "todo" | "ok" | "bad";

const today = () => new Date().toISOString().slice(0, 10);
const rarName = (r: string) => RARITY[r] || r;

// tutte le versioni con una dicitura non ufficiale, raggruppate per dicitura originale
function collect(): Group[] {
  const by = new Map<string, V[]>();
  const seen: Record<string, 1> = {};
  for (const s of SETS)
    for (const e of cardsOfSet(s.id)) {
      if (!e.suf || seen[e.k]) continue;
      const l = e.ver0 || "";
      if (isPlainLabel(l)) continue;
      seen[e.k] = 1;
      const lr = labelRarity(l);
      const v: V = { e, host: (SETBY[hostSet(e)] || { code: "" }).code, bad: lr && lr !== e.rar ? lr : "" };
      (by.get(l) || by.set(l, []).get(l)!).push(v);
    }
  return [...by]
    .map(([label, list]) => ({ label, list, bad: list.filter((v) => v.bad).length }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

// testo della decisione in vigore
function ruleText(r: DicRule | undefined, label: string) {
  if (!r || !r.a || r.a === "keep") return "Nell'app: «" + label + "»";
  if (r.a === "hide") return "Nascosta: nell'app nessuna dicitura";
  return "Nell'app: «" + ((r.n || "").trim() || label) + "»";
}
const isDefault = (label: string) => !(dicState().d[label] || {}).a && !!DIC_DEFAULTS[label];

// cambia una regola (d = dicitura, c = versione); patch con a: undefined toglie la decisione. Regole vuote cancellate.
function patchRule(s: DicState, map: "d" | "c", key: string, patch: Partial<DicRule>) {
  const cur: any = { ...(s[map][key] || {}), ...patch, at: today() };
  Object.keys(cur).forEach((k) => (cur[k] === undefined || cur[k] === "" || cur[k] === false) && delete cur[k]);
  if (!cur.a && !cur.ok && !cur.note && !cur.cap) delete s[map][key];
  else s[map][key] = cur;
}

export default function Diciture() {
  const t = useTheme();
  const bar = useBarState();
  const s = common(t);
  const dv = useData();
  const [, tick] = useState(0);
  useEffect(() => onDic(() => tick((n) => n + 1)), []);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetchDic().finally(() => setLoading(false));
  }, []);
  const [busy, setBusy] = useState(false);
  // ?d=dicitura apre subito quella dicitura (collegamento digitalgate://diciture?d=…, usato anche dalle prove)
  const prm = useLocalSearchParams<{ d?: string }>();
  const [sel, setSel] = useState<string | null>(typeof prm.d === "string" && prm.d ? prm.d : null);
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>("all");
  const groups = useMemo(collect, [dv]);
  const D = dicState();

  // tasto indietro: dal dettaglio si torna all'elenco
  useEffect(() => {
    if (!sel) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (setSel(null), true));
    return () => sub.remove();
  }, [sel]);

  const save = async (change: (s: DicState) => void, what: string) => {
    setBusy(true);
    try {
      await editDic(change, "Diciture: " + what);
      toast("Salvato: vale per tutti i telefoni");
    } catch (e: any) {
      Alert.alert("Non salvato", "Non sono riuscito a salvare su GitHub: " + (e && e.message ? e.message : "errore sconosciuto") + ".");
    } finally {
      setBusy(false);
    }
  };

  if (!hasKey())
    return (
      <Screen bs={bar} title="Diciture" back={() => router.back()}>
        <View style={{ padding: 16, paddingTop: 16 + bar.pad, gap: 12 }}>
          <Text style={{ color: t.ink, fontSize: FS.md, lineHeight: 22 }}>Per usare questa sezione serve la chiave di GitHub, la stessa dei Tagli della Home.</Text>
          <Btn label="Inserisci la chiave" pri onPress={() => router.replace("/tagli")} />
        </View>
      </Screen>
    );

  const g = sel ? groups.find((x) => x.label === sel) : null;
  if (sel && g) return <Detail g={g} D={D} busy={busy} save={save} bar={bar} onBack={() => setSel(null)} />;

  const w = q.trim().toLowerCase();
  const shown = groups.filter((x) => {
    const r = D.d[x.label];
    if (f === "ok" && !(r && r.ok)) return false;
    if (f === "todo" && r && r.ok) return false;
    if (f === "bad" && !x.bad) return false;
    if (!w) return true;
    return x.label.toLowerCase().includes(w) || x.list.some((v) => (v.e.code + v.e.suf + " " + v.e.name + " " + v.host).toLowerCase().includes(w));
  });
  const nOk = groups.filter((x) => (D.d[x.label] || {}).ok).length;
  const nBad = groups.filter((x) => x.bad).length;
  const chips: [Filter, string, number][] = [
    ["all", "Tutte", groups.length],
    ["todo", "Da controllare", groups.length - nOk],
    ["ok", "Controllate", nOk],
    ["bad", "Dicitura ≠ rarità", nBad],
  ];
  const head = (
    <View>
      <Text style={{ color: t.ink2, fontSize: 13.5, lineHeight: 19, marginTop: -4, marginBottom: 10 }}>
        Diciture delle versioni che arrivano dalla raccolta TakaOtaku e non sono rarità ufficiali Bandai. Tocca una dicitura per vedere le carte e decidere come mostrarla: le scelte valgono per tutti i telefoni.
      </Text>
      <TextInput value={q} onChangeText={setQ} placeholder="Cerca dicitura, codice o nome" placeholderTextColor={t.ink2} style={[s.search, { marginBottom: 10 }]} autoCorrect={false} returnKeyType="search" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginBottom: 6 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
        {chips.map(([k, l, n]) => {
          const on = k === f;
          const warn = k === "bad";
          return (
            <Pressable key={k} onPress={() => setF(k)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 36, borderRadius: R.chip, backgroundColor: on ? (warn ? t.accentSoft : t.cyanSoft) : "transparent", borderWidth: 1, borderColor: on ? (warn ? t.accent : t.cyan) : t.line }}>
              <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.sm }}>{l}</Text>
              <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xs }}>{n}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {loading ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 }}>
          <ActivityIndicator size="small" color={t.ink2} />
          <Text style={{ color: t.ink2, fontSize: 12.5 }}>Leggo le ultime decisioni da GitHub…</Text>
        </View>
      ) : null}
    </View>
  );
  return (
    <Screen bs={bar} title="Diciture" back={() => router.back()}>
      <FlatList
        data={shown}
        keyExtractor={(x) => x.label}
        onScroll={bar.onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={head}
        ListEmptyComponent={<Text style={{ color: t.ink2, paddingVertical: 20 }}>Nessuna dicitura trovata.</Text>}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 + bar.pad, paddingBottom: 40 }}
        renderItem={({ item: x }) => {
          const r = D.d[x.label];
          return (
            <Pressable onPress={() => setSel(x.label)} style={{ minHeight: 64, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderColor: t.line }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: t.ink, fontWeight: "600", fontSize: 15, lineHeight: 21 }}>{x.label}</Text>
                <Text style={{ color: t.ink2, fontSize: 12.5 }} numberOfLines={2}>
                  {ruleText(labelRule(x.label), x.label)}
                  {isDefault(x.label) ? " · scelta del 14 ottobre" : ""}
                </Text>
                {x.bad ? <Text style={{ color: t.accent, fontSize: 12.5, fontWeight: "600" }}>{x.bad === 1 ? "1 carta con rarità diversa dalla dicitura" : x.bad + " carte con rarità diversa dalla dicitura"}</Text> : null}
              </View>
              {r && r.ok ? <Check color={t.ok} /> : null}
              <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12 }}>{x.list.length}</Text>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path d="M9 5l7 7-7 7" stroke={t.ink2} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            </Pressable>
          );
        }}
      />
      {busy ? <Saving /> : null}
    </Screen>
  );
}

function Check({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
function Saving() {
  const t = useTheme();
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 24, alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
        <ActivityIndicator size="small" color={t.accent} />
        <Text style={{ color: t.ink, fontSize: FS.sm }}>Salvataggio su GitHub…</Text>
      </View>
    </View>
  );
}

// scelta tra lasciare / rinominare / nascondere, con il campo del nome nuovo
function Choice({ rule, label, options, onPick, onRename }: { rule?: DicRule; label: string; options: [string, string][]; onPick: (a: string) => void; onRename: (n: string) => void }) {
  const t = useTheme();
  const s = common(t);
  const cur = rule && rule.a ? rule.a : "";
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState((rule && rule.a === "rename" && rule.n) || label);
  useEffect(() => setName((rule && rule.a === "rename" && rule.n) || label), [rule && rule.n, label]);
  const open = renaming || cur === "rename";
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {options.map(([a, l]) => {
          const on = a === "rename" ? open : !renaming && a === cur;
          return (
            <Pressable key={a} onPress={() => (a === "rename" ? setRenaming(true) : (setRenaming(false), onPick(a)))} style={{ paddingHorizontal: 12, minHeight: 40, justifyContent: "center", borderRadius: R.chip, borderWidth: 1, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accentSoft : "transparent" }}>
              <Text style={{ color: t.ink, fontWeight: "600", fontSize: FS.sm }}>{l}</Text>
            </Pressable>
          );
        })}
      </View>
      {open ? (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <TextInput value={name} onChangeText={setName} placeholder="Nome nuovo" placeholderTextColor={t.ink2} style={[s.search, { flex: 1 }]} autoCorrect={false} />
          <Btn label="Salva" pri onPress={() => (name.trim() ? (setRenaming(false), onRename(name.trim())) : Alert.alert("Nome vuoto", "Scrivi il nome nuovo, oppure scegli Nascondi."))} />
        </View>
      ) : null}
    </View>
  );
}

// nome della capsula sotto l'immagine (pulsanti delle versioni nella scheda carta): vuoto = automatico
function CapEdit({ rule, shown, onSave }: { rule?: DicRule; shown: string; onSave: (cap: string | undefined) => void }) {
  const t = useTheme();
  const s = common(t);
  const own = (rule && rule.cap) || "";
  const [v, setV] = useState(own);
  useEffect(() => setV(own), [own]);
  const dirty = v.trim() !== own;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: t.ink2, fontSize: 12.5 }}>
        Ora nella capsula: «{shown}»{own ? "" : " (automatico)"}
      </Text>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput value={v} onChangeText={setV} placeholder="Nome della capsula" placeholderTextColor={t.ink2} style={[s.search, { flex: 1 }]} autoCorrect={false} />
        {dirty && v.trim() ? <Btn label="Salva" pri onPress={() => onSave(v.trim())} /> : null}
      </View>
      {own ? <Btn label="Torna al nome automatico" onPress={() => onSave(undefined)} /> : null}
    </View>
  );
}

// spunta "controllata" e nota
function OkNote({ rule, onOk, onNote }: { rule?: DicRule; onOk: (v: boolean) => void; onNote: (n: string) => void }) {
  const t = useTheme();
  const s = common(t);
  const [note, setNote] = useState((rule && rule.note) || "");
  useEffect(() => setNote((rule && rule.note) || ""), [rule && rule.note]);
  const ok = !!(rule && rule.ok);
  const dirty = note.trim() !== ((rule && rule.note) || "");
  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={() => onOk(!ok)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: ok ? t.ok : t.ink2, alignItems: "center", justifyContent: "center" }}>{ok ? <Check color={t.ok} size={16} /> : null}</View>
        <Text style={{ color: t.ink, fontSize: FS.md }}>Controllata</Text>
        {ok && rule && rule.at ? <Text style={{ color: t.ink2, fontSize: 12.5 }}>· {rule.at.split("-").reverse().join("/")}</Text> : null}
      </Pressable>
      <TextInput value={note} onChangeText={setNote} placeholder="Nota (facoltativa)" placeholderTextColor={t.ink2} multiline style={[s.search, { minHeight: 44, textAlignVertical: "top" }]} />
      {dirty ? <Btn label="Salva la nota" onPress={() => onNote(note.trim())} /> : null}
    </View>
  );
}

function Detail({ g, D, busy, save, bar, onBack }: { g: Group; D: DicState; busy: boolean; save: (c: (s: DicState) => void, what: string) => void; bar: any; onBack: () => void }) {
  const t = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [onlyBad, setOnlyBad] = useState(false);
  const r = D.d[g.label];
  const eff = labelRule(g.label);
  const list = onlyBad ? g.list.filter((v) => v.bad) : g.list;
  const setD = (patch: Partial<DicRule>, what: string) => save((s) => patchRule(s, "d", g.label, patch), what + " «" + g.label + "»");
  const head = (
    <View style={{ gap: 14, marginBottom: 8 }}>
      <Text style={{ color: t.ink, fontFamily: DISPLAY, fontWeight: "700", fontSize: FS.xl, lineHeight: 26 }}>{g.label}</Text>
      <View style={{ borderLeftWidth: 3, borderColor: t.accent, paddingLeft: 10, gap: 2 }}>
        <Text style={{ color: t.ink, fontSize: FS.md }}>{ruleText(eff, g.label)}</Text>
        <Text style={{ color: t.ink2, fontSize: 12.5 }}>
          {g.list.length === 1 ? "1 versione" : g.list.length + " versioni"}
          {isDefault(g.label) ? " · scelta del 14 ottobre, finché non ne scegli un'altra" : r && r.a && r.at ? " · decisa il " + r.at.split("-").reverse().join("/") : ""}
        </Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Per tutte le carte con questa dicitura</Text>
        <Choice
          rule={eff && eff.a ? eff : { a: "keep" }}
          label={g.label}
          options={[
            ["keep", "Lascia com'è"],
            ["rename", "Rinomina"],
            ["hide", "Nascondi"],
          ]}
          onPick={(a) => setD({ a: a as any, n: undefined }, a === "hide" ? "nascosta" : "lasciata")}
          onRename={(n) => setD({ a: "rename", n }, "rinominata in «" + n + "»")}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Capsula sotto l'immagine della carta</Text>
        <CapEdit rule={r} shown={verName(g.list[0].e).replace(/ (★★|★|SP)$/, "")} onSave={(cap) => setD({ cap }, cap ? "capsula «" + cap + "»" : "capsula automatica")} />
      </View>
      <OkNote rule={r} onOk={(v) => setD({ ok: v }, v ? "controllata" : "da ricontrollare")} onNote={(n) => setD({ note: n }, "nota")} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
        <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Carte · tocca per decidere carta per carta</Text>
      </View>
      {g.bad ? (
        <Pressable onPress={() => setOnlyBad(!onlyBad)} style={{ alignSelf: "flex-start", paddingHorizontal: 12, height: 34, justifyContent: "center", borderRadius: R.chip, borderWidth: 1, borderColor: onlyBad ? t.accent : t.line, backgroundColor: onlyBad ? t.accentSoft : "transparent" }}>
          <Text style={{ color: t.ink, fontSize: FS.sm, fontWeight: "600" }}>Solo dicitura ≠ rarità ({g.bad})</Text>
        </Pressable>
      ) : null}
    </View>
  );
  return (
    <Screen bs={bar} title="Dicitura" back={onBack}>
      <FlatList
        data={list}
        keyExtractor={(v) => v.e.k}
        onScroll={bar.onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={head}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12 + bar.pad, paddingBottom: 60 }}
        renderItem={({ item: v }) => <VerRow v={v} label={g.label} rule={D.c[v.e.k]} open={open === v.e.k} onToggle={() => setOpen(open === v.e.k ? null : v.e.k)} save={save} />}
      />
      {busy ? <Saving /> : null}
    </Screen>
  );
}

function VerRow({ v, label, rule, open, onToggle, save }: { v: V; label: string; rule?: DicRule; open: boolean; onToggle: () => void; save: (c: (s: DicState) => void, what: string) => void }) {
  const t = useTheme();
  const e = v.e;
  const mk = markText(e);
  const own = rule && rule.a ? rule : undefined;
  const setC = (patch: Partial<DicRule>, what: string) => save((s) => patchRule(s, "c", e.k, patch), what + " per " + e.code + e.suf);
  return (
    <View style={{ borderBottomWidth: 1, borderColor: t.line }}>
      <Pressable onPress={onToggle} style={{ flexDirection: "row", gap: 10, paddingVertical: 10, alignItems: "center" }}>
        <Image source={cardSrc(e, 44)} placeholder={thumbUrl(e)} placeholderContentFit="cover" style={{ width: 44, height: 62, borderRadius: 4, backgroundColor: t.surface2 }} contentFit="cover" cachePolicy="disk" recyclingKey={e.k} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ color: t.cyan, fontFamily: DISPLAY, fontWeight: "700", fontSize: 13 }}>
            {e.code + e.suf}
            <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700" }}>{"  " + v.host + (mk ? " · " + mk : "")}</Text>
          </Text>
          <Text style={{ color: t.ink, fontSize: 14.5, fontWeight: "600" }} numberOfLines={1}>
            {e.name}
          </Text>
          <Text style={{ color: t.ink2, fontSize: 12.5 }}>{rarName(e.rar)}</Text>
          {v.bad ? <Text style={{ color: t.accent, fontSize: 12.5, fontWeight: "600" }}>La dicitura dice {rarName(v.bad)}</Text> : null}
          <Text style={{ color: t.ink2, fontSize: 12.5 }} numberOfLines={1}>
            Capsula: «{verName(e)}»
          </Text>
          {own ? <Text style={{ color: t.ink, fontSize: 12.5, fontWeight: "600" }}>Solo questa carta: {own.a === "hide" ? "nascosta" : own.a === "keep" ? "dicitura originale" : "«" + own.n + "»"}</Text> : null}
        </View>
        {rule && rule.ok ? <Check color={t.ok} /> : null}
        <Svg width={18} height={18} viewBox="0 0 24 24" style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Path d="M5 9l7 7 7-7" stroke={t.ink2} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      {open ? (
        <View style={{ gap: 12, paddingBottom: 14, paddingLeft: 54 }}>
          <Text style={{ color: t.ink2, fontSize: 12.5 }}>{e.ver ? "Nell'app: «" + e.ver + "»" : "Nell'app: nessuna dicitura"}</Text>
          <Choice
            rule={own}
            label={label}
            options={[
              ["", "Come la dicitura"],
              ["keep", "Originale"],
              ["rename", "Rinomina"],
              ["hide", "Nascondi"],
            ]}
            onPick={(a) => setC({ a: (a || undefined) as any, n: undefined }, a === "hide" ? "nascosta" : a === "keep" ? "dicitura originale" : "come la dicitura")}
            onRename={(n) => setC({ a: "rename", n }, "rinominata in «" + n + "»")}
          />
          <Text style={{ color: t.ink2, fontFamily: DISPLAY, fontWeight: "700", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Capsula di questa carta</Text>
          <CapEdit rule={rule} shown={verName(e)} onSave={(cap) => setC({ cap }, cap ? "capsula «" + cap + "»" : "capsula automatica")} />
          <OkNote rule={rule} onOk={(x) => setC({ ok: x }, x ? "controllata" : "da ricontrollare")} onNote={(n) => setC({ note: n }, "nota")} />
          <Btn label="Apri la scheda della carta" onPress={() => openCard(e)} />
        </View>
      ) : null}
    </View>
  );
}
