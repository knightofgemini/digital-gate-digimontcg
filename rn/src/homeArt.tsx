// Tagli della Home scelti dall'utente nell'editor dell'app (10 novembre 2026, schermata "Tagli della Home" in
// app/tagli.tsx). Stanno nel ramo `home-art` del suo GitHub: `tagli.json` (immagini originali per codice prodotto e
// rettangoli per sezione) e `img/` (originali). L'app di tutti scarica tagli.json all'avvio e tornando nell'app (come i
// prezzi), lo salva nel telefono e mostra l'originale ritagliato al momento, nella forma vera del riquadro.
// Hanno la precedenza sulle immagini dentro l'APK (covers.ts), che restano come riserva.
import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Dimensions, PixelRatio, Platform, View } from "react-native";
import { Image } from "expo-image";
import { cacheDirectory, deleteAsync, documentDirectory, downloadAsync, getInfoAsync, makeDirectoryAsync, moveAsync, readAsStringAsync, readDirectoryAsync, writeAsStringAsync } from "expo-file-system/legacy";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { CutRect, cutLayout, fitRect } from "./homeLogic";
import { heroPhone } from "./covers";

export const REPO = "knightofgemini/digital-gate-digimontcg";
export const BRANCH = "home-art";
export const RAW = "https://raw.githubusercontent.com/" + REPO + "/" + BRANCH + "/";

export type ArtImg = { code: string; name?: string; asset: string; w: number; h: number; at?: string };
export type ArtCut = CutRect & { asset: string; w: number; h: number; phone?: string; [k: string]: any };
export type ArtState = { t: string; immagini: Record<string, ArtImg>; tagli: Record<string, ArtCut> };

let ART: ArtState = { t: "", immagini: {}, tagli: {} };
let introOk = false;
let version = 0;
const subs = new Set<(n: number) => void>();
function bump() {
  version++;
  subs.forEach((f) => f(version));
}
const FILE = Platform.OS !== "web" && documentDirectory ? documentDirectory + "home-art.json" : "";
const valid = (o: any): o is ArtState => !!o && typeof o === "object" && !!o.tagli && !!o.immagini;

export const artState = () => ART;
// dati più recenti di quelli in uso (t = momento dell'ultimo salvataggio nell'editor)
function take(o: any, save: boolean) {
  if (!valid(o) || (o.t || "") <= ART.t) return false;
  ART = o;
  // SOLO PROVA: tagli finti con il logo acceso
  {
    const im = ART.immagini["BT25"], P = ART.tagli["BT25__prod"], H = ART.tagli["BT25__hero"];
    for (const c of ["BT26", "BT27", "BT28", "EX13", "EX14", "ST25", "ST26", "LM09"]) {
      ART.immagini[c] = { ...im, code: c }; ART.immagini[c + "@logo"] = { ...im, asset: "ST14LOGO" } as any;
      ART.tagli[c + "__line"] = { ...P, logo: { p: "mc", s: 0.4 } };
      ART.tagli[c + "__hero"] = { ...H, logo: { p: "mc", s: 0.4 } };
      ART.tagli[c + "__cover"] = { ...ART.tagli["BT25__cover"] };
      ART.tagli[c + "__tile"] = { ...ART.tagli["BT25__cover"], logo: undefined };
    }
    for (const k of Object.keys(ART.immagini)) if (k.endsWith("@logo") && ART.immagini["ST14@logo"]) ART.immagini[k] = ART.immagini["ST14@logo"];
  }
  bump();
  // tagli nuovi arrivati ad app aperta: ritagli preparati subito, prima che si scorra fino a loro
  if (started && introOk) setTimeout(prewarm, 500);
  if (save && FILE) writeAsStringAsync(FILE, JSON.stringify(o)).catch(() => {});
  return true;
}
// dall'editor, subito dopo un salvataggio riuscito su GitHub
export function setArt(o: ArtState) {
  take(o, true);
}

let lastTry = 0,
  started = false;
export function refreshArt(force?: boolean) {
  if (!force && Date.now() - lastTry < 10 * 60 * 1000) return;
  lastTry = Date.now();
  fetch(RAW + "tagli.json?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((o) => take(o, true))
    .catch(() => {});
}
// da _layout.tsx: prima i tagli salvati nel telefono, poi quelli del giorno da GitHub
// afterIntro: whenIntroDone dell'intro (passato da _layout, così questo file non dipende da Intro.tsx)
export function startArt(afterIntro: (f: () => void) => void = (f) => f()) {
  if (started) return;
  started = true;
  const go = () => {
    refreshArt(true);
    afterIntro(() => setTimeout(prewarm, 1500));
  };
  loadCutIndex();
  if (FILE)
    readAsStringAsync(FILE)
      .then((s) => take(JSON.parse(s), false))
      .catch(() => {})
      .finally(go);
  else go();
  AppState.addEventListener("change", (st) => st === "active" && refreshArt());
}
// i riquadri della Home si ridisegnano quando arrivano tagli nuovi
export function useHomeArt() {
  const [v, setV] = useState(version);
  useEffect(() => {
    subs.add(setV);
    return () => {
      subs.delete(setV);
    };
  }, []);
  return v;
}

// riquadri dell'editor: hero = In evidenza, cover = copertine verticali della Home, tile = griglia Prodotti, line = banner
// di All'orizzonte, prod = pagina del prodotto; square = vecchio riquadro quadrato (resta come riserva di line)
export type ArtSec = "hero" | "cover" | "tile" | "line" | "square" | "prod";
export type Logo = { p: string; s: number };
export type Art = { uri: string; r: CutRect; w: number; h: number; logo?: Logo; sec?: string };
// taglio per un prodotto e una sezione; In evidenza: prima quello proprio della larghezza del telefono, poi il comune
export function artFor(code: string, sec: ArtSec, width?: number): Art | null {
  // il banner dei prodotti può avere un'immagine sua (immagini/CODICE@ban, caricata nella pagina "Banner prodotti");
  // i riquadri della Home, senza un'immagine loro, usano quella del banner (16 novembre 2026, come l'editor)
  const img = sec === "prod" ? ART.immagini[code + "@ban"] || ART.immagini[code] : ART.immagini[code] || ART.immagini[code + "@ban"];
  if (!img || !img.asset) return null;
  const ok = (c?: ArtCut) => (c && c.asset === img.asset ? c : null);
  const c = (sec === "hero" && width ? ok(ART.tagli[code + "__hero@" + heroPhone(width)]) : null) || ok(ART.tagli[code + "__" + sec]);
  if (!c) return null;
  return { uri: RAW + "img/" + encodeURIComponent(img.asset), r: c, w: img.w, h: img.h, sec, logo: c.logo && c.logo.p ? { p: String(c.logo.p), s: +c.logo.s || 0.45 } : undefined };
}

// logo caricato a mano nell'editor (immagini/CODICE@logo), al posto di quello del sito ufficiale
export function logoArt(code: string): string | null {
  const img = ART.immagini[code + "@logo"];
  return img && img.asset ? RAW + "img/" + encodeURIComponent(img.asset) : null;
}

// misure a pixel interi: con i decimali l'immagine poteva cambiare grandezza di un soffio a ogni disegno, e il
// telefono la ricaricava e ridisegnava la Home senza sosta (16 novembre 2026, segnalato dall'utente: app appesantita)
const px = (v: number) => Math.round(v);
const same = (a: number, b: number) => Math.abs(a - b) < 1;

// ---- immagini dei tagli alla misura del riquadro (30 novembre 2026, segnalato dall'utente: Home a 10 fotogrammi al
// secondo mentre si scorre; con l'APK di prova "prova-fluidita" ha visto che la causa erano queste immagini, poi la
// sfumatura di In evidenza). Prima si caricava l'originale intero (fino a 1600 px) ingrandito fino a 3 volte e se ne
// mostrava un pezzo: il telefono teneva in memoria e ridisegnava immagini enormi. Ora, la prima volta, l'app ritaglia
// l'originale col taglio adattato alla forma vera del riquadro (fitRect, come prima), lo riduce ai pixel del riquadro e
// lo salva nella cache del telefono (cartella "tagli"); le volte dopo mostra subito quel file piccolo. Stessa
// inquadratura di prima. Se il ritaglio non riesce si torna al modo di prima (CutImgOld).
const CUT_DIR = Platform.OS !== "web" && cacheDirectory ? cacheDirectory + "tagli/" : "";
const CUT_V = 1; // cambiandolo i ritagli già salvati si rifanno
const READY = new Map<string, string>(); // chiave → file del ritaglio
const FAILED = new Set<string>();
const WAIT = new Map<string, Promise<string>>();
// al massimo 2 ritagli alla volta (ognuno apre un originale grande)
let running = 0;
const queue: (() => void)[] = [];
function slot<T>(job: () => Promise<T>): Promise<T> {
  return new Promise((res, rej) => {
    const run = () => {
      running++;
      job()
        .then(res, rej)
        .finally(() => {
          running--;
          const n = queue.shift();
          if (n) n();
        });
    };
    if (running < 2) run();
    else queue.push(run);
  });
}
function hash(t: string) {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
const ORIG = new Map<string, Promise<string>>(); // originale scaricato una volta sola per più ritagli
function original(uri: string) {
  let p = ORIG.get(uri);
  if (!p) {
    const to = CUT_DIR + "o_" + hash(uri) + ".img";
    p = (async () => {
      const inf = await getInfoAsync(to);
      if (inf.exists && (inf as any).size > 0) return to;
      const tmp = to + ".part";
      const r = await downloadAsync(uri, tmp);
      if (r.status !== 200) {
        await deleteAsync(tmp, { idempotent: true }).catch(() => {});
        throw new Error("http " + r.status);
      }
      await moveAsync({ from: tmp, to });
      return to;
    })();
    p.catch(() => ORIG.delete(uri));
    ORIG.set(uri, p);
  }
  return p;
}
let dirOk: Promise<void> | null = null;
function makeCut(key: string, a: Art, ar: number, pw: number): Promise<string> {
  let p = WAIT.get(key);
  if (p) return p;
  p = slot(async () => {
    if (!dirOk) dirOk = makeDirectoryAsync(CUT_DIR, { intermediates: true }).catch(() => {});
    await dirOk;
    const out = CUT_DIR + key + ".webp";
    const inf = await getInfoAsync(out);
    if (inf.exists && (inf as any).size > 0) return out;
    const src = await original(a.uri);
    const base = await ImageManipulator.manipulate(src).renderAsync();
    try {
      const W = base.width,
        H = base.height;
      const r = fitRect(a.r, ar, W, H);
      const x = Math.max(0, Math.floor(r.x0 * W)),
        y = Math.max(0, Math.floor(r.y0 * H));
      const w = Math.max(1, Math.min(W - x, Math.round((r.x1 - r.x0) * W))),
        h = Math.max(1, Math.min(H - y, Math.round((r.y1 - r.y0) * H)));
      const ctx = ImageManipulator.manipulate(base).crop({ originX: x, originY: y, width: w, height: h });
      if (pw < w) ctx.resize({ width: pw, height: null });
      const img = await ctx.renderAsync();
      try {
        const res = await img.saveAsync({ format: SaveFormat.WEBP, compress: 0.86 });
        await moveAsync({ from: res.uri, to: out });
        return out;
      } finally {
        (img as any).release?.();
      }
    } finally {
      (base as any).release?.();
    }
  });
  WAIT.set(key, p);
  p.then(
    (f) => {
      READY.set(key, f);
      CUT_FILES.add(key + ".webp");
    },
    () => FAILED.add(key)
  ).finally(() => WAIT.delete(key));
  return p;
}

// ---- ritagli pronti subito (30 novembre 2026, richiesta dell'utente: "le immagini ritagliate compaiono subito").
// (1) All'avvio, durante l'intro, si legge una volta l'elenco dei ritagli già salvati: la Home li mostra al primo disegno,
// senza attese. (2) Ogni riquadro annota la sua misura (sezione, proporzioni, pixel) in home-art-misure.json; a ogni
// avvio, dopo l'intro, e quando arrivano tagli nuovi dall'editor, l'app prepara in sottofondo, uno alla volta, i
// ritagli che mancano per quelle misure: un'immagine nuova è già pronta quando si scorre fino a lei.
const CUT_FILES = new Set<string>();
let indexLoaded = false;
function loadCutIndex() {
  if (!CUT_DIR) return;
  readDirectoryAsync(CUT_DIR)
    .then((names) => {
      names.forEach((n) => n.endsWith(".webp") && CUT_FILES.add(n));
    })
    .catch(() => {})
    .finally(() => {
      indexLoaded = true;
      bump();
    });
  if (SIZE_FILE)
    readAsStringAsync(SIZE_FILE)
      .then((t) => {
        const o = JSON.parse(t);
        if (o && typeof o === "object") for (const k of Object.keys(o)) if (Array.isArray(o[k])) SIZES[k] = new Set(o[k].map(String));
      })
      .catch(() => {});
}
const cutKey = (a: Art, ar: number, pw: number) => hash([CUT_V, a.uri, a.r.x0, a.r.y0, a.r.x1, a.r.y1, ar, pw].join("|"));
const cutFile = (key: string) => READY.get(key) || (CUT_FILES.has(key + ".webp") ? CUT_DIR + key + ".webp" : undefined);
const SIZE_FILE = Platform.OS !== "web" && documentDirectory ? documentDirectory + "home-art-misure.json" : "";
const SIZES: Record<string, Set<string>> = {};
let sizeTimer: any = null;
function noteSize(sec: string | undefined, ar: number, pw: number) {
  if (!sec || !SIZE_FILE) return;
  const v = ar + "|" + pw;
  const set = SIZES[sec] || (SIZES[sec] = new Set());
  if (set.has(v)) return;
  set.add(v);
  // al massimo 6 misure per sezione (telefono girato, testo ingrandito…): le più vecchie escono
  while (set.size > 6) set.delete(set.values().next().value as string);
  clearTimeout(sizeTimer);
  sizeTimer = setTimeout(() => {
    const o: Record<string, string[]> = {};
    for (const k of Object.keys(SIZES)) o[k] = [...SIZES[k]];
    writeAsStringAsync(SIZE_FILE, JSON.stringify(o)).catch(() => {});
  }, 2000);
}
let warming = false;
async function prewarm() {
  introOk = true;
  if (warming || !CUT_DIR) return;
  warming = true;
  try {
    const sw = Dimensions.get("window").width;
    const codes = new Set(Object.keys(ART.immagini).map((k) => k.split("@")[0]));
    for (const sec of Object.keys(SIZES)) {
      for (const code of codes) {
        const a = artFor(code, sec as any, sw);
        if (!a) continue;
        for (const v of SIZES[sec]) {
          const [ar, pw] = v.split("|").map(Number);
          if (!(ar > 0) || !(pw > 0)) continue;
          const key = cutKey(a, ar, pw);
          if (cutFile(key) || FAILED.has(key)) continue;
          // uno alla volta, con una pausa: il telefono resta libero per l'app
          await makeCut(key, a, ar, pw).catch(() => {});
          await new Promise((r) => setTimeout(r, 150));
        }
      }
    }
  } finally {
    warming = false;
  }
}

// originale ritagliato: riempie il riquadro che lo contiene (posizione assoluta), con il taglio adattato alla sua forma
// size: misura del riquadro quando chi lo disegna la conosce già: il ritaglio giusto si sceglie al primo disegno, senza
// aspettare la misura dello schermo (onLayout, che resta per i riquadri di misura libera)
export function CutImg({ a, size }: { a: Art; size?: { w: number; h: number } }) {
  useHomeArt(); // elenco dei ritagli salvati letto: ridisegno
  const [box, setBox] = useState<{ w: number; h: number } | null>(size && size.w > 0 && size.h > 0 ? size : null);
  const [, redraw] = useState(0);
  // pixel veri del riquadro (dp × densità dello schermo), arrotondati a 8 per non rifare il ritaglio per un soffio
  const pw = box ? Math.max(8, Math.ceil((box.w * PixelRatio.get()) / 8) * 8) : 0;
  const ar = box && box.h > 0 ? Math.round((box.w / box.h) * 1000) / 1000 : 0;
  const key = box ? cutKey(a, ar, pw) : "";
  const file = key ? cutFile(key) : undefined;
  // già pronto quando si è saputa la misura: niente dissolvenza (compare e basta, come un'immagine già vista)
  const first = useRef<boolean | null>(null);
  if (key && first.current === null) first.current = !!file;
  const instant = !!first.current;
  const broken = !CUT_DIR || (!!key && FAILED.has(key));
  useEffect(() => {
    if (key) noteSize(a.sec, ar, pw);
  }, [key]);
  useEffect(() => {
    // elenco dei ritagli salvati non ancora letto: si aspetta quello (pochi millesimi) invece di rifare il controllo
    if (!key || file || broken || !indexLoaded) return;
    let alive = true;
    makeCut(key, a, ar, pw).then(
      () => alive && redraw((n) => n + 1),
      () => alive && redraw((n) => n + 1)
    );
    return () => {
      alive = false;
    };
  }, [key, indexLoaded]);
  const src = useMemo(() => (file ? { uri: file } : null), [file]);
  const onLayout = (e: any) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setBox((o) => (o && same(o.w, w) && same(o.h, h) ? o : { w, h }));
  };
  if (broken) return <CutImgOld a={a} />;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onLayout={onLayout}>
      {src ? <Image source={src} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" cachePolicy="memory" transition={instant ? 0 : 120} /> : null}
    </View>
  );
}

// modo di prima (originale intero ingrandito e ritagliato dal riquadro): solo se il ritaglio nel telefono non riesce
function CutImgOld({ a }: { a: Art }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const src = useMemo(() => ({ uri: a.uri }), [a.uri]);
  const st = useMemo(() => {
    if (!box || box.w <= 0 || box.h <= 0) return null;
    const l = cutLayout(fitRect(a.r, box.w / box.h, a.w, a.h), a.w, a.h, box.w);
    return { position: "absolute" as const, width: px(l.width), height: px(l.height), left: px(l.left), top: px(l.top) };
  }, [box, a.r.x0, a.r.y0, a.r.x1, a.r.y1, a.w, a.h]);
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setBox((o) => (o && same(o.w, w) && same(o.h, h) ? o : { w, h }));
      }}
    >
      {st ? <Image source={src} style={st} contentFit="fill" cachePolicy="disk" transition={120} /> : null}
    </View>
  );
}

// logo dell'espansione sopra il banner dei prodotti (pagina "Banner prodotti" dell'editor): margine del 5% della
// larghezza, uno dei 9 punti (t/m/b + l/c/r), larghezza = s × larghezza del riquadro; come logoLay della pagina
// top, bottom: zone coperte da scritte o dalla barra in alto (dp): i 9 punti si contano nello spazio che resta
export function LogoLay({ uri, p, s, top = 0, bottom = 0 }: { uri: string; p: string; s: number; top?: number; bottom?: number }) {
  const [w, setW] = useState(0);
  const [ar, setAr] = useState(0);
  const src = useMemo(() => ({ uri }), [uri]);
  const lw = px(w * s);
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => {
        const v = e.nativeEvent.layout.width;
        setW((o) => (same(o, v) ? o : v));
      }}
      style={{
        position: "absolute",
        top,
        left: 0,
        right: 0,
        bottom,
        paddingHorizontal: px(w * 0.05),
        paddingVertical: px(w * (top || bottom ? 0.02 : 0.05)),
        justifyContent: p[0] === "t" ? "flex-start" : p[0] === "m" ? "center" : "flex-end",
        alignItems: p[1] === "l" ? "flex-start" : p[1] === "c" ? "center" : "flex-end",
      }}
    >
      {w > 0 ? (
        // proporzioni del logo prese una volta sola: prima ogni caricamento poteva cambiarle di poco, cambiare l'altezza e
        // far ricaricare il logo, all'infinito
        <Image source={src} style={{ width: lw, height: px(ar ? lw / ar : lw * 0.4), opacity: ar ? 1 : 0 }} contentFit="contain" cachePolicy="disk" onLoad={(e) => e.source && e.source.height && setAr((o) => o || Math.round((e.source.width / e.source.height) * 100) / 100)} />
      ) : null}
    </View>
  );
}
