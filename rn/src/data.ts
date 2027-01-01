// Dati dell'app: gli stessi del sito (src/data.json, src/products.json, src/prices.json), copiati in rn/data/ da scripts/sync-data.js.
// Stessa logica di src/template.html (CARDS, mkEntry, cardsOfSet, imgQ...).
// Catalogo sostituibile ad app aperta (6 novembre 2026, richiesta dell'utente: carte nuove senza riavviare l'app):
// SETS, SETBY, CARDS, BYKEY, BYCODE, PRODUCTS, UPCOMING, BAN, PAIRS, BANNERS sono sempre gli stessi oggetti, riempiti da
// build(); setData() li svuota e li riempie con i dati nuovi, poi avvisa le cache degli altri moduli (onData) e ridisegna
// le schermate che usano useData() (da mettere tra le dipendenze di useMemo che leggono il catalogo).
import { tx } from "./i18n";
import { useSyncExternalStore } from "react";
import { PixelRatio } from "react-native";
import bundledData from "../data/data.json";
import bundledProducts from "../data/products.json";
import alysion from "../data/alysion.json";
import { shown } from "./imgstore";
import { pickData, setApply } from "./dataupd";
import { applyLabel, capOf, isPlainLabel, onDic } from "./diciture";

export const TYPES: Record<string, string> = { BT: "Booster", EX: "Extra Booster", ST: "Starter Deck", LM: "Limited", PB: "Premium Bandai", AL: tx("Altri") };
export const COLORS: Record<string, string> = { Red: tx("Rosso"), Blue: tx("Blu"), Yellow: tx("Giallo"), Green: tx("Verde"), Black: tx("Nero"), Purple: tx("Viola"), White: tx("Bianco") };
export const MONTHS = [tx("gennaio"), tx("febbraio"), tx("marzo"), tx("aprile"), tx("maggio"), tx("giugno"), tx("luglio"), tx("agosto"), tx("settembre"), tx("ottobre"), tx("novembre"), tx("dicembre")];

// Formato carta: [code,name,lv,colors,ct,form,attr,trait,dp,play,evo,eff,inh,sec,extra,rar,setId,{x}]
type RawCard = string[] & { 17?: any };

export type Card = {
  i: number;
  k: string; // chiave della versione (come nel sito: "set|codice", "set|codice#2", versioni alt "...~_P1")
  code: string;
  name: string;
  lv: string;
  colors: string[];
  ct: string;
  form: string;
  attr: string;
  sp: string;
  dp: string;
  play: string;
  evo: string;
  eff: string;
  inh: string;
  sec: string;
  extra: string;
  rar: string;
  set: string;
  x: any;
  nb: string; // codice + nome normalizzati per la ricerca
  nf: string; // nome normalizzato
  // solo per le versioni alternative
  suf?: string;
  img?: string;
  ver?: string;
  ver0?: string; // dicitura originale (TakaOtaku), prima delle decisioni della sezione Diciture
  verU?: boolean; // dicitura rinominata a mano nella sezione Diciture: si mostra così com'è
  cap?: string; // nome della capsula sotto l'immagine scelto nella sezione Diciture ("" = automatico)
  mark?: number | "SP";
  cls?: string;
  from?: string;
};

export type CardSet = { id: string; code: string; name: string; type: string; n: number; date: string; v: (number | [number, string, number, any, string?, string?])[]; art?: string; virt?: 1 };
export type Upcoming = { code: string; name: string; from: string; prec?: string; kind?: string; note?: string };
export type Product = {
  k: string;
  url: string;
  rel?: [string, string][];
  pre?: string;
  price?: [string, string, string?];
  types?: string;
  rar?: [string, number][];
  cont?: string[];
  pk?: string;
  lg?: string;
};

const FOLDMAP: Record<string, string> = { "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ı": "i" };
export function fold(t: string): string {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[ßæœøłđðþı]/g, (ch) => FOLDMAP[ch])
    .replace(/['’‘`´ʼ]/g, "")
    .replace(/[^a-z0-9À-￿]+/g, " ")
    .trim();
}
export function normQ(q: string) {
  return fold(q).replace(/\b(bt|ex|st|rb|lm|ad)0+(\d)/g, "$1$2");
}

export const SETS: CardSet[] = [];
export const SETBY: Record<string, CardSet> = {};
export const UPCOMING: Upcoming[] = [];
export const PRODUCTS: Record<string, Product> = {};
let VERS: string[] = ["Normal"];
const ERRATA: Record<string, 1> = {};
export const BAN: any = {};

export const CARDS: Card[] = [];
const mkCard = (a: RawCard, i: number): Card => ({
  i,
  k: "",
  code: a[0],
  name: a[1],
  lv: a[2],
  colors: a[3] ? a[3].split("/") : [],
  ct: a[4],
  form: a[5],
  attr: a[6],
  sp: a[7],
  dp: a[8],
  play: a[9],
  evo: a[10],
  eff: a[11],
  inh: a[12],
  sec: a[13],
  extra: a[14],
  rar: a[15],
  set: a[16],
  x: (a as any)[17] || null,
  // testo cercabile: codice e nome (con " ACE" per le Digimon ACE, come nell'app attuale)
  nb: " " + fold(a[0] + " " + a[1] + (/(^|\n)Effetto ACE:/.test(a[14] || "") ? " ACE" : "")) + " ",
  // nome normalizzato calcolato una volta sola (ordinamento per rilevanza a ogni lettera digitata)
  nf: fold(a[1]),
});

// Una "versione" = carta + arte uscita in quel prodotto. La versione base è la carta stessa.
function mkEntry(c: Card, suf: string, vv: number, mark: any, cls?: string): Card {
  if (!suf) return c;
  const ver0 = VERS[vv] || "";
  const k = c.k + "~" + suf;
  // decisioni dell'utente sulle diciture non ufficiali (diciture.ts; prima qui c'era solo la regola Limited → "Foil")
  const d = isPlainLabel(ver0) ? { ver: ver0, user: false } : applyLabel(k, ver0);
  return { ...c, suf, img: c.code + suf, k, ver: d.ver, ver0, verU: d.user, cap: capOf(k, ver0), mark: mark || 0, cls: cls || "" };
}

// ---- formato Digimon Alysion (gennaio 2027, src/alysion.json da tools/make_alysion.py): le carte solo del gioco stanno in
// BYKEY e BYCODE (mazzi, scheda carta) ma non in CARDS, così ricerca, prodotti e collezione restano quelli del cartaceo
export type Fmt = "" | "aly";
const ALY = alysion as unknown as { restricted: string[]; packs: [string, string, string][]; decks: [string, string, string, string, string[]][]; num: Record<string, string>; pool: string[]; cards: RawCard[] };
export const ALYPACKS = ALY.packs;
const ALYPOOL: Record<string, 1> = {};
ALY.pool.forEach((c) => (ALYPOOL[c] = 1));
export const inAly = (c: Card) => !!ALYPOOL[c.code];
export const onlyAly = (c: Card) => c.set === "alysion";
// numero della carta nel gioco: BD1-005 invece di BD01-05
export const ALY_RESTR = ALY.restricted;
export const alyNum = (c: Card) => ALY.num[c.code] || c.code;
export const alyExcl = (c: Card) => /^(BD|SD)/.test(alyNum(c));
export const ALYCARDS: Card[] = [];
// prodotti digitali (gennaio 2027): buste (carte di BTn più le esclusive) e mazzi pronti, con le copie di ogni carta. Stanno in SETBY
// (titoli e collegamenti) ma non in SETS, che è del cartaceo; niente avanzamento: la collezione è solo fisica
export type AlyProd = { id: string; code: string; name: string; t: "B" | "S" | "E" | "T"; date: string; cards: Card[]; qty: Record<string, number>; fan: Card[] };
export const ALYT: Record<AlyProd["t"], string> = { B: "Booster", S: "Starter Deck", E: "Entry Deck", T: "Story Deck" };
export const ALYPRODS: AlyProd[] = [];
export const alyProd = (id: string) => ALYPRODS.find((p) => p.id === id) || null;
const ALYFAN: Record<string, string[]> = { "BD-01": ["BD1-006", "BT1-084", "BT1-115"], "BD-02": ["BT2-112", "BT2-020", "BD2-005"], "BD-03": ["BD3-007", "BT3-112", "BT3-031"], "BD-04": ["BT4-113", "BD4-006", "BT4-011"], "BD-05": ["BT5-111", "BT5-086", "BT5-112"] };
const RARN: Record<string, number> = { SEC: 5, SR: 4, R: 3, P: 3, U: 2, C: 1 };
function buildAlyProds() {
  const one = (code: string) => (BYCODE[code] || [])[0];
  // in copertina: le carte dell'avviso ufficiale per le buste; per i mazzi prima la Digimon che dà il nome, poi rarità e livello
  const fan = (code: string, name: string, l: Card[]) => {
    if (ALYFAN[code]) return ALYFAN[code].map(one).filter(Boolean);
    const w = (c: Card) => (name.split(" & ").some((x) => c.name.indexOf(x) === 0) ? 100 : 0) + (/^Digimon/.test(c.ct) ? 20 : 0) + (RARN[c.rar.trim()] || 0) * 2 + numOf(c.lv);
    const seen: Record<string, 1> = {};
    return l.slice().sort((a, b) => w(b) - w(a)).filter((c) => !seen[c.name] && (seen[c.name] = 1)).slice(0, 3);
  };
  const add = (code: string, name: string, t: AlyProd["t"], date: string, cards: Card[], qty: Record<string, number> = {}) => {
    const p = { id: "aly-" + code.toLowerCase(), code, name, t, date, cards, qty, fan: fan(code, name, cards) };
    ALYPRODS.push(p);
    SETBY[p.id] = { id: p.id, code, name, type: "AL", n: cards.length, date, v: [], virt: 1 };
  };
  ALYPRODS.length = 0;
  ALYPACKS.forEach(([code, name, date]) => {
    const n = numOf(code.replace("BD-", ""));
    add(code, name, "B", date, ALYCARDS.filter((c) => new RegExp("^B[DT]" + n + "-").test(alyNum(c))));
  });
  ALY.decks.forEach(([code, name, t, date, l]) => {
    const qty: Record<string, number> = {};
    const cards = l
      .map((x) => {
        const [k, n] = x.split("x"), c = one(k);
        if (c && n) qty[c.k] = +n;
        return c;
      })
      .filter(Boolean);
    add(code, name, t as AlyProd["t"], date, cards.sort((a, b) => ctRank(a) - ctRank(b) || numOf(a.lv) - numOf(b.lv) || (a.code < b.code ? -1 : 1)), qty);
  });
}
// prodotto di una carta che esiste solo nel gioco: BD1-006 → BD-01, SD1-05 → SD-01
const alyHome = (c: Card) => "aly-" + c.code.replace(/^([A-Z]+)(\d+)-.*$/, "$1-0$2").toLowerCase();

const SETCARDS: Record<string, Card[]> = {};
export function cardsOfSet(id: string): Card[] {
  if (!SETCARDS[id]) {
    SETCARDS[id] = ((SETBY[id] && SETBY[id].v) || []).map((x) => {
      if (typeof x === "number") return CARDS[x];
      const e = mkEntry(CARDS[x[0]], x[1], x[2], x[3], x[4]);
      // nei prodotti "Pre-release" (anteprima dicembre 2026) la versione resta del suo Starter Deck
      if (e !== CARDS[x[0]]) e.from = x[5] || id;
      return e;
    });
  }
  return SETCARDS[id];
}

// Tutte le versioni per chiave (base + alternative) e per codice
export const BYKEY: Record<string, Card> = {};
export const BYCODE: Record<string, Card[]> = {};

// ---- date e prodotti in arrivo
export function parseDay(s: string) {
  const p = s.split("-");
  return new Date(+p[0], +p[1] - 1, +(p[2] || 1));
}
export function daysTo(s: string) {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((parseDay(s).getTime() - t.getTime()) / 864e5);
}
export function soonSet(s?: CardSet) {
  return !!(s && s.date && s.date.charAt(0) !== "0" && daysTo(s.date) > 0);
}
export function spoilerSet(code: string) {
  return SETS.find((s) => s.code === code && soonSet(s) && (s.v || []).length) || null;
}
export function itDate(d: string) {
  const p = d.split("-"),
    m = MONTHS[+p[1] - 1];
  return p[2] ? +p[2] + " " + m + " " + p[0] : m.charAt(0).toUpperCase() + m.slice(1) + " " + p[0];
}
export function monthLabel(d: string) {
  return itDate(d.slice(0, 7));
}
export function typeOf(code: string) {
  return /^BT/.test(code) ? "BT" : /^EX/.test(code) ? "EX" : /^ST/.test(code) ? "ST" : /^LM/.test(code) ? "LM" : /^PB/.test(code) ? "PB" : "AL";
}
export function cdText(u: Upcoming) {
  if (u.prec === "none") return tx("Data da annunciare");
  const t = new Date(),
    d = parseDay(u.from);
  const m = (d.getFullYear() - t.getFullYear()) * 12 + (d.getMonth() - t.getMonth());
  const month = MONTHS[d.getMonth()] + " " + d.getFullYear();
  if (m < 0) return tx("Uscito · {0}", month);
  if (m === 0) return tx("Questo mese · {0}", month);
  return tx("tra {0}{1} · {2}", m, (m === 1 ? tx(" mese") : tx(" mesi")), month);
}

// ---- immagini (stessi indirizzi del sito)
export const SITE = "https://knightofgemini.github.io/digital-gate-digimontcg/";
const IMG = SITE + "img/";
function imgQ(key: string, c: Card) {
  const q: string[] = [];
  if (ERRATA[key]) q.push("e=1");
  if (soonSet(SETBY[c.set])) q.push("sp=2"); // anteprime degli spoiler ritagliate
  return q.length ? "?" + q.join("&") : "";
}
const imgKey = (c: Card) => c.img || c.code;
// indirizzi in rete (per scaricarle in "Immagini offline")…
export const NET = {
  t: (c: Card) => IMG + "t/" + encodeURIComponent(imgKey(c)) + ".webp" + imgQ(imgKey(c), c),
  f: (c: Card) => IMG + "f/" + encodeURIComponent(imgKey(c)) + ".webp" + imgQ(imgKey(c), c),
  pre: (c: Card | string) => IMG + "pre/" + encodeURIComponent(typeof c === "string" ? c : imgKey(c)) + ".webp",
  logo: (code: string) => {
    const p = PRODUCTS[code];
    return p && p.lg ? SITE + "prod/logo/" + p.k + ".webp" : null;
  },
  pack: (code: string) => {
    const p = PRODUCTS[code];
    return p && p.pk ? SITE + "prod/" + p.k + ".webp" : null;
  },
  banner: (code: string) => (BANNERS[code] ? SITE + "banners/" + code + ".webp" : null),
};
// …e da mostrare: il file salvato nel dispositivo se c'è (imgstore)
export const thumbUrl = (c: Card) => shown(NET.t(c));
export const fullUrl = (c: Card) => shown(NET.f(c));
// immagine giusta per la misura a schermo (14 dicembre 2026, segnalato dall'utente: carte di "Ultimi spoiler" sfocate).
// Le miniature sono larghe 120 px: sopra quella misura in pixel veri si usa l'immagine grande (480 px), con la miniatura
// come segnaposto mentre arriva (e come ripiego se manca, es. senza rete). w = larghezza a schermo in dp.
export const THUMB_PX = 120;
export const needsFull = (w: number) => w * PixelRatio.get() > THUMB_PX * 1.1;
export const cardSrc = (c: Card, w: number) => (needsFull(w) ? fullUrl(c) : thumbUrl(c));
export const logoUrl = (code: string) => {
  const u = NET.logo(code);
  return u && shown(u);
};
export const packUrl = (code: string) => {
  const u = NET.pack(code);
  return u && shown(u);
};

// ---- rarità ed etichette
export const RARITY: Record<string, string> = { C: "Common", U: "Uncommon", R: "Rare", SR: "Super Rare", SEC: "Secret Rare", UR: "Ultra Rare", P: "Promo" };
export function verLabel(v?: string) {
  if (!v || v === "Normal") return "";
  if (/alternative art/i.test(v)) return "Alternative Art";
  if (/pre release/i.test(v)) return "Pre-release";
  return v;
}
export function markText(c: Card) {
  if (!c.suf) return "";
  return c.mark === "SP" ? "SP" : c.mark === 2 ? "★★" : c.mark === 1 ? "★" : "";
}

// Sezioni di un prodotto (Regular, Alternative Art, Ristampe...): come renderCards() del sito
// ordine delle carte di AD1 senza ricerca (setOrder dell'app attuale): Digi-Egg, Digimon, Tamer, Option, poi prodotto e numero
const SETRANK: Record<string, number> = {};
const ctRank = (c: Card) => (/^Digi-Egg/.test(c.ct || "") ? 0 : /^Digimon/.test(c.ct || "") ? 1 : /^Tamer/.test(c.ct || "") ? 2 : /^Option/.test(c.ct || "") ? 3 : 4);
export const setOrder = (a: Card, b: Card) => ctRank(a) - ctRank(b) || (SETRANK[a.set] || 0) - (SETRANK[b.set] || 0) || a.i - b.i || ((a.suf || "") < (b.suf || "") ? -1 : (a.suf || "") > (b.suf || "") ? 1 : 0);
// sorted: senza ricerca (con la ricerca l'ordine è quello della rilevanza)
export function setGroups(sid: string, list: Card[], sorted = true): [string, Card[]][] {
  const own = (c: Card) => c.set === sid;
  const alt = (c: Card) => !!c.suf;
  if (SETBY[sid].type === "PB") return [[tx("Ristampe · Alternative Art"), list]];
  if (sid === "prerel") {
    // un solo elenco, dall'uscita più recente alla più vecchia; stessa uscita: ordine di numero
    const d = (c: Card) => (c.from && SETBY[c.from] && SETBY[c.from].date) || "";
    const l = list.slice().sort((a, b) => (d(a) < d(b) ? 1 : d(a) > d(b) ? -1 : 0) || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
    return [[tx("Carte con timbro Pre-release"), l]];
  }
  if (sid === "ad1") {
    const g: [string, Card[]][] = [
      ["Regular", list.filter((c) => own(c) && !alt(c))],
      ["Alternative Art", list.filter((c) => own(c) && alt(c))],
      [tx("Ristampe"), list.filter((c) => !own(c) && c.cls !== "n" && c.cls !== "g")],
      [tx("Ristampe · Alternative Art"), list.filter((c) => !own(c) && c.cls === "n")],
      [tx("Ristampe · Gold Border"), list.filter((c) => !own(c) && c.cls === "g")],
    ];
    if (sorted) g.forEach((x) => (x[1] = x[1].slice().sort(setOrder)));
    return g;
  }
  return [
    ["Regular", list.filter((c) => own(c) && !alt(c))],
    ["Alternative Art", list.filter((c) => own(c) && alt(c))],
    [tx("Ristampe"), list.filter((c) => !own(c) && !alt(c))],
    [tx("Ristampe · Alternative Art"), list.filter((c) => !own(c) && alt(c))],
  ];
}

// Rilevanza nella ricerca (più basso = più in alto), come relevance() del sito
export function relevance(c: Card, q: string) {
  const n = c.nf != null ? c.nf : fold(c.name);
  if (n === q) return 0;
  if (n.indexOf(q + " ") === 0) return 1;
  if ((" " + n + " ").indexOf(" " + q + " ") >= 0) return 2;
  if (n.indexOf(q) === 0 || (" " + n).indexOf(" " + q) >= 0) return 3;
  if (n.indexOf(q) >= 0) return 4;
  if (q.split(" ").every((p) => n.indexOf(p) >= 0)) return 5;
  if (c.nb.indexOf(q) >= 0) return 6;
  return 7;
}
export function searchCards(src: Card[], q: string) {
  const parts = q.split(" ");
  const list = src.filter((c) => parts.every((p) => c.nb.indexOf(p) >= 0));
  return list
    .map((c, j) => ({ c, j, r: relevance(c, q) }))
    .sort((a, b) => a.r - b.r || a.j - b.j)
    .map((o) => o.c);
}

// ---- scheda carta
export const hostSet = (c: Card) => (c.suf ? c.from || c.set : onlyAly(c) ? alyHome(c) : c.set);
export const isAce = (c: Card) => /(^|\n)Effetto ACE:/.test(c.extra || "");
export const hasErrata = (c: Card) => !!ERRATA[imgKey(c)];
export const errataKeys = () => Object.keys(ERRATA);
export const preUrl = (c: Card) => shown(NET.pre(c));

// versioni della carta: Regular, poi quelle del suo prodotto (★, ★★, SP), poi quelle uscite in altri prodotti (dalle più recenti)
export function carVers(c: Card): Card[] {
  const base = c.suf ? BYKEY[c.k.split("~")[0]] || c : c;
  const mo: Record<string, number> = { "1": 1, "2": 2, SP: 3 };
  const dt = (e: Card) => (SETBY[e.from || ""] && SETBY[e.from || ""].date) || "";
  const al = (BYCODE[base.code] || [])
    .filter((a) => a.suf && a.k.split("~")[0] === base.k)
    .sort((x, y) => (dt(y) < dt(x) ? -1 : dt(y) > dt(x) ? 1 : x.k < y.k ? -1 : 1))
    .map((a, i) => [a, i] as [Card, number]);
  al.sort((x, y) => {
    const gx = hostSet(x[0]) === base.set ? 0 : 1,
      gy = hostSet(y[0]) === base.set ? 0 : 1;
    if (gx !== gy) return gx - gy;
    const mx = mo[String(x[0].mark)] || 9,
      my = mo[String(y[0].mark)] || 9;
    return mx !== my ? mx - my : x[1] - y[1];
  });
  return [base].concat(al.map((x) => x[0]));
}

// righe "extra" divise per sezione (come splitExtra() del sito)
const EVOTAG_RE = /^(Digivolve|DNA Digivolve|Burst Digivolve|App Fusion|Fusionize)$/;
export function splitExtra(c: Card, iconClass: (s: string) => string) {
  const r = { alt: [] as string[], spec: [] as string[], rule: [] as string[], other: [] as string[], link: [] as string[], asm: [] as string[], xros: [] as string[], ace: [] as string[], lreq: false, ldp: "" };
  (c.extra || "").split("\n").forEach((line) => {
    if (!line.trim()) return;
    line = line.replace(/\u00a0/g, " ");
    if (/^LinkReq:/.test(line)) {
      r.link.push(line.replace(/^LinkReq:\s*/, "").trim());
      r.lreq = true;
      return;
    }
    if (/^LinkDP:/.test(line)) {
      r.ldp = line.replace(/^LinkDP:\s*/, "").replace(/\s*DP\s*$/i, "").trim();
      return;
    }
    if (/^Link:/.test(line) && r.lreq) {
      r.link.push(line.replace(/^Link:\s*/, "").trim());
      return;
    }
    line = line.replace(/^Link:\s*/, "[Link] ");
    const body = line.replace(/^[^:\[]+:\s*(?=\[)/, ""),
      tg = body.match(/^\[([^\]]+)\]/);
    if (/\[Rule\]/.test(line)) r.rule.push(line.replace(/^.*?\[Rule\]\s*/, ""));
    else if (tg && EVOTAG_RE.test(tg[1]))
      body.split(/\s*(?=\[(?:Digivolve|DNA Digivolve|Burst Digivolve|App Fusion|Fusionize)\])/).forEach((x) => {
        x = x.trim();
        if (x) (/^\[Digivolve\]/.test(x) ? r.alt : r.spec).push(x);
      });
    else if (/^\[Link\]/.test(body)) r.link.push(body);
    else if (/^Assembly:/.test(line)) r.asm.push(body);
    else if (/^Digi-Xros:/.test(line)) r.xros.push(body);
    else if (/^Effetto ACE:/.test(line)) r.ace.push(line.replace(/^Effetto ACE:\s*/, ""));
    else if (tg && iconClass(tg[1]) !== "trt") r.other.push(body);
    else r.other.push(line);
  });
  return r;
}

// ---- lista ban/restrizioni (tools/banlist.json)
const BANNED: Record<string, 1> = {},
  RESTR: Record<string, 1> = {};
export const PAIRS: Record<string, string[]> = {};
export const deckable = (c: Card) => /^(Digi-Egg|Digimon|Tamer|Option|Digimon\/Option)$/.test(c.ct);
export function maxCopies(c: Card, fmt?: Fmt) {
  if (fmt === "aly") return ALY.restricted.indexOf(c.code) >= 0 ? 1 : 4;
  return BANNED[c.code] ? 0 : RESTR[c.code] ? 1 : /up to 50 copies/.test(c.extra || "") ? 50 : 4;
}

// ---- banner dei prodotti e prossime uscite (come nell'app attuale: BANNERS, upSorted, upBadge, upWhen, recentSets)
export const BANNERS: Record<string, 1> = {};
export const bannerUrl = (code: string) => {
  const u = NET.banner(code);
  return u && shown(u);
};
export const numOf = (c: string) => {
  const m = c.match(/(\d+)/);
  return m ? +m[1] : 0;
};
const IMP: Record<string, number> = { BT: 0, EX: 1, ST: 2, LM: 3, PB: 4, AL: 5 };
export function upSorted() {
  return UPCOMING.slice().sort((a, b) => {
    const an = a.prec === "none",
      bn = b.prec === "none";
    if (an !== bn) return an ? 1 : -1;
    return (a.from || "") < (b.from || "") ? -1 : (a.from || "") > (b.from || "") ? 1 : IMP[typeOf(a.code)] - IMP[typeOf(b.code)] || numOf(a.code) - numOf(b.code);
  });
}
export function monthsTo(u: Upcoming) {
  if (u.prec === "none") return null;
  const t = new Date(),
    d = parseDay(u.from);
  return (d.getFullYear() - t.getFullYear()) * 12 + (d.getMonth() - t.getMonth());
}
// conto alla rovescia diviso in parti (cdText del sito): { big: "2", unit: "mesi", month: "dicembre 2026" }
export function cdParts(u: Upcoming) {
  const m = monthsTo(u);
  if (m === null) return { big: "", unit: tx("Data da annunciare"), month: "", now: false };
  const d = parseDay(u.from),
    month = MONTHS[d.getMonth()] + " " + d.getFullYear();
  if (m < 0) return { big: "", unit: tx("Uscito"), month, now: false };
  if (m === 0) return { big: "", unit: tx("Questo mese"), month, now: true };
  return { big: String(m), unit: m === 1 ? tx("mese") : tx("mesi"), month, now: false };
}
export function upBadge(u: Upcoming) {
  if (u.prec === "none") return tx("Data da definire");
  if (u.prec === "day") {
    const dd = daysTo(u.from);
    if (dd <= 60) return dd <= 0 ? tx("Oggi") : dd + (dd === 1 ? tx(" giorno") : tx(" gg"));
  }
  const cd = cdParts(u);
  return cd.big ? cd.big + " " + cd.unit : cd.unit;
}
export function upWhen(u: Upcoming) {
  if (u.prec === "none") return tx("Data da annunciare");
  const d = parseDay(u.from);
  const t = (u.prec === "day" ? d.getDate() + " " : "") + MONTHS[d.getMonth()] + " " + d.getFullYear();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function recentSets(n: number) {
  return SETS.filter((x) => x.date && x.date.charAt(0) !== "0" && BANNERS[x.code] && !soonSet(x))
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : IMP[a.type] - IMP[b.type] || numOf(b.code) - numOf(a.code)))
    .slice(0, n);
}

// ---- date di arrivo delle carte spoiler ("sd" di data.json, tools/spoiler_dates.py): {"BT27-015_P1": "2026-11-03"}
export const SPOILDATE: Record<string, string> = {};
export const spoilDate = (c: Card) => SPOILDATE[c.code + (c.suf || "")] || "";

// ---- costruzione del catalogo (all'avvio e quando arrivano carte nuove)
const clear = (o: Record<string, any>) => Object.keys(o).forEach((k) => delete o[k]);
let CUR: { raw: any; products: any } = { raw: null, products: null };
function build(raw: any, products: any) {
  CUR = { raw, products };
  SETS.length = 0;
  (raw.sets || []).forEach((x: CardSet) => SETS.push(x));
  clear(SETBY);
  SETS.forEach((x) => (SETBY[x.id] = x));
  UPCOMING.length = 0;
  (raw.upcoming || []).forEach((u: Upcoming) => UPCOMING.push(u));
  clear(PRODUCTS);
  Object.assign(PRODUCTS, products || {});
  VERS = raw.versions || ["Normal"];
  addPreRelease(raw.cards as RawCard[]);
  clear(ERRATA);
  (raw.errata || []).forEach((k: string) => (ERRATA[k] = 1));
  clear(BAN);
  Object.assign(BAN, raw.ban || {});

  CARDS.length = 0;
  (raw.cards as RawCard[]).forEach((a, i) => CARDS.push(mkCard(a, i)));
  const seen: Record<string, number> = {};
  CARDS.forEach((c) => {
    const base = c.set + "|" + c.code;
    seen[base] = (seen[base] || 0) + 1;
    c.k = seen[base] > 1 ? base + "#" + seen[base] : base;
  });
  clear(SETCARDS);
  clear(BYKEY);
  clear(BYCODE);
  CARDS.forEach((c) => {
    BYKEY[c.k] = c;
    (BYCODE[c.code] = BYCODE[c.code] || []).push(c);
  });
  SETS.forEach((x) =>
    cardsOfSet(x.id).forEach((e) => {
      if (e.suf && !BYKEY[e.k]) {
        BYKEY[e.k] = e;
        BYCODE[e.code].push(e);
      }
    })
  );
  // carte solo di Alysion e carte ammesse nel gioco, nell'ordine delle buste (esclusive per prime)
  const only = ALY.cards.map((a, i) => ({ ...mkCard(a, CARDS.length + i), k: "alysion|" + a[0] }));
  only.forEach((c) => {
    BYKEY[c.k] = c;
    (BYCODE[c.code] = BYCODE[c.code] || []).push(c);
  });
  SETBY.alysion = { id: "alysion", code: "Alysion", name: "Digimon Alysion", type: "AL", n: only.length, date: ALYPACKS[0][2], v: [], virt: 1 };
  ALYCARDS.length = 0;
  ALY.pool.forEach((code) => {
    const c = (BYCODE[code] || [])[0];
    if (c) ALYCARDS.push(c);
  });
  ALYCARDS.sort((a, b) => +alyExcl(b) - +alyExcl(a));
  buildAlyProds();
  clear(SETRANK);
  SETS.forEach((x, i) => (SETRANK[x.id] = i));

  clear(BANNED);
  clear(RESTR);
  clear(PAIRS);
  (BAN.banned || []).forEach((x: string) => (BANNED[x] = 1));
  (BAN.restricted || []).forEach((x: string) => (RESTR[x] = 1));
  (BAN.pairs || []).forEach((p: [string, string[]]) =>
    p[1].forEach((b) => {
      (PAIRS[p[0]] = PAIRS[p[0]] || []).push(b);
      (PAIRS[b] = PAIRS[b] || []).push(p[0]);
    })
  );
  clear(BANNERS);
  (raw.banners || []).forEach((c: string) => (BANNERS[c] = 1));
  clear(SPOILDATE);
  Object.assign(SPOILDATE, raw.sd || {});
}

// ---- carte con timbro Pre-release (dicembre 2026, scelta dell'utente): un solo prodotto "Carte Pre-release" in Altri
// con tutte le versioni "Pre Release", tolte dagli altri prodotti (Starter Deck); x[5] = prodotto di provenienza, che
// resta il "proprietario" della versione per immagini, chiave e prezzi
function addPreRelease(rc: RawCard[]) {
  const pre = (vv: number) => /pre release/i.test(VERS[vv] || "");
  // la stessa carta timbrata compare in entrambi gli Starter della stessa pre-release (es. ST25 e ST26): una volta sola,
  // presa dal prodotto della carta (ST26-01 da ST26)
  const by: Record<string, any> = {};
  const all: any[] = [];
  let last = "";
  SETS.slice().forEach((s, i) => {
    const v = (s.v || []).filter((x) => typeof x !== "number" && pre(x[2]));
    if (!v.length) return;
    // copia del prodotto senza le carte timbrate (i dati scaricati restano intatti per le ricostruzioni del catalogo)
    SETS[i] = SETBY[s.id] = { ...s, v: s.v.filter((x) => typeof x === "number" || !pre(x[2])) };
    v.forEach((x: any) => {
      const code = String(rc[x[0]][0]);
      const id = code + x[1];
      const e = [x[0], x[1], x[2], x[3], x[4] || "", s.id];
      if (!by[id]) all.push((by[id] = e));
      else if (code.indexOf(s.code + "-") === 0) all[all.indexOf(by[id])] = by[id] = e;
    });
    if (s.date > last) last = s.date;
  });
  if (!all.length) return;
  const ps: CardSet = { id: "prerel", code: "PRE", name: tx("Carte Pre-release"), type: "AL", n: all.length, date: last, v: all, virt: 1 };
  SETS.push(ps);
  SETBY[ps.id] = ps;
}

// dati inclusi nell'APK oppure, se più recenti, gli ultimi scaricati dal sito (dataupd.ts: carte nuove senza un APK nuovo)
const first = pickData<any, any>(bundledData, bundledProducts);
build(first.raw, first.products);

// ---- cambio del catalogo ad app aperta
let DV = 0; // versione del catalogo in questa sessione
const caches = new Set<() => void>(); // cache degli altri moduli da svuotare (filtri, statistiche, scansione…)
const views = new Set<() => void>(); // schermate da ridisegnare
export function onData(f: () => void) {
  caches.add(f);
  return () => {
    caches.delete(f);
  };
}
const subView = (f: () => void) => (views.add(f), () => views.delete(f));
const getDV = () => DV;
// versione del catalogo: le schermate la mettono tra le dipendenze dei useMemo che leggono carte e prodotti
export function useData() {
  return useSyncExternalStore(subView, getDV, getDV);
}
export function setData(raw: any, products: any) {
  build(raw, products);
  DV++;
  caches.forEach((f) => {
    try {
      f();
    } catch (e) {}
  });
  views.forEach((f) => f());
}
setApply(setData);
// decisioni nuove sulle diciture (scaricate o appena salvate nella sezione Diciture): catalogo ricostruito con gli stessi dati
onDic(() => setTimeout(() => CUR.raw && setData(CUR.raw, CUR.products), 0));

// nome della versione nella capsula sotto l'immagine (scheda carta): Regular, oppure "Alt-Art" seguito da ★, ★★ o SP,
// oppure la dicitura; codice del prodotto davanti se è di un altro. Il nome scelto a mano nella sezione Diciture (cap)
// prende il posto di "Alt-Art"/dicitura, le stelle restano.
export function verName(a: Card) {
  const fs = SETBY[hostSet(a)],
    bs = SETBY[a.set];
  const pre = fs && bs && fs.id !== bs.id ? fs.code + " " : "";
  const mk = a.mark === 1 ? "★" : a.mark === 2 ? "★★" : a.mark === "SP" ? "SP" : "";
  if (!a.suf) return pre + "Regular";
  if (a.cap) return pre + a.cap + (mk ? " " + mk : "");
  if (mk || /alternative art/i.test(a.ver || "")) return pre + "Alt-Art" + (mk ? " " + mk : "");
  const v = a.ver && a.ver !== "Normal" ? (/pre release/i.test(a.ver) ? "Pre-release" : a.ver) : "";
  return pre + (v || "Alt-Art");
}
