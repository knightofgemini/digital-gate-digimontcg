// Griglia carte. Le distanze sono in dp, i tempi in ms.
export type NameMode = "compact" | "extended" | "ellipsis";

export function readNameMode(saved: string | null): NameMode {
  return saved === "extended" || saved === "ellipsis" ? saved : "compact";
}

export function shownNameMode(pref: NameMode, reduceMotion: boolean, fontScale: number): NameMode {
  return pref === "compact" && (reduceMotion || fontScale > 1.2) ? "extended" : pref;
}

// Il testo scorre una sola volta da destra verso sinistra per ciclo. Torna all'inizio
// durante la dissolvenza, senza far leggere il nome a ritroso.
// Sotto 1 dp di differenza (arrotondamenti della misura) il nome resta fermo: lo scorrimento parte solo quando il
// testo supera davvero lo spazio (Fase 1.1 del redesign immersivo, 13 dicembre 2026).
export const NAME_MIN_OVERFLOW = 1;
export function nameCycle(text: number, width: number) {
  const distance = text - width;
  if (!(width > 0 && distance >= NAME_MIN_OVERFLOW && Number.isFinite(distance))) return null;
  const start = 2000;
  const end = start + Math.ceil((distance * 1000) / 24);
  const fade = end + 1500;
  const duration = fade + 400;
  return { distance, start, end, fade, duration };
}

// Quando si osserva la visibilità, SectionList passa al keyExtractor anche
// l'intestazione o il fondo della sezione. Solo le vere righe hanno row[0].
export function productRowKey(row: unknown, index: number): string {
  if (Array.isArray(row) && typeof row[0]?.k === "string") return row[0].k;
  return "section-" + index;
}

// FlatList segnala le singole carte, SectionList le righe di carte e le intestazioni.
type Token = { item: unknown; isViewable?: boolean };
export function visibleKeys(tokens: readonly Token[]) {
  const keys = new Set<string>();
  for (const { item, isViewable } of tokens) {
    if (isViewable === false) continue;
    for (const c of Array.isArray(item) ? item : [item]) {
      if (typeof c?.k === "string") keys.add(c.k);
    }
  }
  return keys;
}

// Un coordinatore per elenco. Si iscrivono solo i nomi che eccedono la colonna.
// Nessun aggiornamento dello stato React durante un gesto o un'animazione.
export function createNameMotion() {
  let visible = new Set<string>();
  let focused = false, foreground = false, moving = false;
  const watchers = new Set<() => void>();
  const notify = () => watchers.forEach((f) => f());

  return {
    onViewableItemsChanged({ viewableItems }: { viewableItems: readonly Token[] }) {
      visible = visibleKeys(viewableItems);
      notify();
    },
    focus(value: boolean) { focused = value; notify(); },
    foreground(value: boolean) { foreground = value; notify(); },
    scrolling(value: boolean) {
      if (value === moving) return;
      moving = value;
      notify();
    },
    watch(key: string, change: (active: boolean) => void) {
      let active = false;
      const sync = () => {
        const next = focused && foreground && !moving && visible.has(key);
        if (next === active) return;
        active = next;
        change(next);
      };
      watchers.add(sync);
      sync();
      return () => {
        watchers.delete(sync);
        if (active) change(false);
      };
    },
  };
}
