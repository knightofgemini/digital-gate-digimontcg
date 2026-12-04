// Diciture non ufficiali delle versioni (4 dicembre 2026, richiesta dell'utente): "Foil - Rare", "Textured - Special
// Rare", "Box Topper"… arrivano dalla raccolta TakaOtaku e non sono rarità Bandai. Nella sezione segreta "Diciture"
// (app/diciture.tsx, visibile solo con la chiave GitHub dell'editor) l'utente decide per ogni dicitura, o per una singola
// versione, se lasciarla, rinominarla o nasconderla, e può segnarla come controllata con una nota.
// Le decisioni stanno nel ramo `diciture` del suo GitHub (diciture.json): l'app di tutti le scarica all'avvio e tornando
// nell'app (come i tagli della Home), le salva nel telefono e ricostruisce il catalogo con le diciture nuove, senza APK.
// Questo file non importa data.ts: è data.ts che lo usa (mkEntry) e si ricostruisce quando cambiano le decisioni.
import { AppState, Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { documentDirectory, writeAsStringAsync } from "expo-file-system/legacy";

export type DicAction = "keep" | "rename" | "hide";
// a = decisione (nessuna = come prima), n = nome nuovo, ok = controllata, note = appunto, at = giorno della decisione
// cap = nome della capsula sotto l'immagine della carta (pulsanti delle versioni), indipendente dalla dicitura
export type DicRule = { a?: DicAction; n?: string; cap?: string; ok?: boolean; note?: string; at?: string };
// d = regole per dicitura (chiave: dicitura originale), c = regole per versione (chiave: chiave della versione, es.
// "bt12|BT12-002~_P2")
export type DicState = { t: string; d: Record<string, DicRule>; c: Record<string, DicRule> };

export const DIC_BRANCH = "diciture";
export const DIC_PATH = "diciture.json";
const RAW = "https://raw.githubusercontent.com/knightofgemini/digital-gate-digimontcg/" + DIC_BRANCH + "/" + DIC_PATH;

// decisioni prese prima di questa sezione, valide finché l'utente non ne sceglie un'altra per la stessa dicitura
// (14 ottobre 2026: le Limited di EX7-EX13 mostrano solo "Foil")
export const DIC_DEFAULTS: Record<string, DicRule> = {
  "Foil - Coloured Border - Limited Common": { a: "rename", n: "Foil", at: "2026-10-14" },
  "Foil - Coloured Border - Limited Uncommon": { a: "rename", n: "Foil", at: "2026-10-14" },
};

const NATIVE = Platform.OS !== "web";
const FILE = NATIVE && documentDirectory ? documentDirectory + "diciture.json" : "";
const valid = (o: any): o is DicState => !!o && typeof o === "object" && !!o.d && !!o.c && typeof o.d === "object" && typeof o.c === "object";

// SOLO PROVA SU EMULATORE: decisioni di esempio
let DIC: DicState = {
  t: "9999",
  d: { "Foil - Full Art - Box Topper": { a: "rename", n: "Foil Full Art", cap: "Box Topper", at: "2026-12-04" } },
  c: { "bt12|BT12-002~_P2": { cap: "Foil Rare", at: "2026-12-04" } },
};
// letto subito (prima che data.ts costruisca il catalogo), così le diciture scelte valgono già alla prima schermata
try {
  if (NATIVE) {
    const f = new File(Paths.document, "diciture.json");
    if (f.exists) {
      const o = JSON.parse(f.textSync());
      if (valid(o)) DIC = o;
    }
  }
} catch (e) {}

export const dicState = () => DIC;
// regola che vale per una dicitura: quella scelta dall'utente, altrimenti la decisione di prima
export function labelRule(label: string): DicRule | undefined {
  const r = DIC.d[label];
  return r && r.a ? r : DIC_DEFAULTS[label];
}
const out = (r: DicRule, label: string) => (r.a === "hide" ? "" : r.a === "rename" ? (r.n || "").trim() || label : label);
// dicitura da mostrare per una versione. user = scelta a mano (rinominata): l'app la scrive così com'è
export function applyLabel(key: string, label: string): { ver: string; user: boolean } {
  const c = DIC.c[key];
  if (c && c.a) return { ver: out(c, label), user: c.a === "rename" };
  const r = labelRule(label);
  if (r && r.a) return { ver: out(r, label), user: r.a === "rename" };
  return { ver: label, user: false };
}

// nome della capsula scelto a mano (prima la versione, poi la dicitura originale); "" = automatico
export function capOf(key: string, label: string): string {
  const c = DIC.c[key];
  if (c && c.cap && c.cap.trim()) return c.cap.trim();
  const d = label ? DIC.d[label] : undefined;
  if (d && d.cap && d.cap.trim()) return d.cap.trim();
  return "";
}

const subs = new Set<() => void>();
export function onDic(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
function same(a: DicState, b: DicState) {
  return JSON.stringify({ d: a.d, c: a.c }) === JSON.stringify({ d: b.d, c: b.c });
}
// decisioni più recenti di quelle in uso (t = momento dell'ultimo salvataggio)
function take(o: any, save: boolean) {
  if (!valid(o) || (o.t || "") <= DIC.t) return false;
  const changed = !same(o, DIC);
  DIC = o;
  if (save && FILE) writeAsStringAsync(FILE, JSON.stringify(o)).catch(() => {});
  if (changed) subs.forEach((f) => {
    try {
      f();
    } catch (e) {}
  });
  return true;
}
// dalla sezione Diciture, subito dopo un salvataggio riuscito su GitHub
export function setDic(o: DicState) {
  take(o, true);
}

let lastTry = 0,
  started = false;
export function refreshDic(force?: boolean) {
  if (!force && Date.now() - lastTry < 10 * 60 * 1000) return;
  lastTry = Date.now();
  fetch(RAW + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((o) => take(o, true))
    .catch(() => {});
}
// da _layout.tsx: le decisioni del giorno da GitHub, e di nuovo tornando nell'app
export function startDiciture() {
  if (started) return;
  started = true;
  refreshDic(true);
  AppState.addEventListener("change", (st) => st === "active" && refreshDic());
}

// ---- parole di rarità dentro le diciture: servono a segnalare le versioni la cui dicitura nomina una rarità diversa
// da quella della carta (es. "Foil - Rare" su DemiVeemon U di AD1)
const WORDS: [RegExp, string][] = [
  [/(^|- |\()Secret Rare($|\)| \(| -)/, "SEC"],
  [/(^|- |\()Super Rare($|\)| \(| -)/, "SR"],
  [/(^|- |\()Uncommon($|\)| \(| -)/, "U"],
  [/(^|- |\()Common($|\)| \(| -)/, "C"],
  [/(^|- |\()Rare($|\)| \(| -)/, "R"],
  [/(^|- |\()Promo($|\)| \(| -)/, "P"],
];
export function labelRarity(label: string): string {
  for (const [re, r] of WORDS) if (re.test(label)) return r;
  return "";
}
// diciture che non sono "non ufficiali": versione normale, alternative art e pre-release
export const isPlainLabel = (v: string) => !v || v === "Normal" || /alternative art|pre release/i.test(v);
