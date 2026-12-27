// Disponibilità di un mazzo dalla collezione (13 dicembre 2026, Fase 3 della rifinitura). Nessun import: le prove in
// scripts/deck-avail.test.mjs la usano direttamente con Node e la confrontano con il riferimento del prototipo.
//
// Due risultati separati, con lo stesso denominatore (tutte le copie del mazzo, Digi-Egg comprese):
// - "Per giocare": per ogni numero di carta, il minimo fra copie richieste (tutte le stampe di quel numero nel mazzo)
//   e copie possedute (tutte le stampe di quel numero nella collezione). Una stampa diversa dello stesso numero va bene.
// - "Versioni scelte": per ogni stampa del mazzo, il minimo fra copie richieste e copie possedute di quella stampa.
// Le stampe si riconoscono dal catalogo (codeOf = codice condiviso della chiave, keysOf = chiavi delle stampe di un
// codice): mai tagliando le stringhe delle chiavi. Ogni chiave conta una volta sola anche se il catalogo la ripete.
// Una chiave del mazzo che il catalogo non conosce è "da verificare": resta nel denominatore, fuori dai due conteggi.
// Non legge né cambia altri mazzi, wishlist o collezione: ogni mazzo si confronta da solo con l'inventario.

import { tx, dec, lang } from "./i18n.ts";
export type AvailRow = { k: string; code: string; need: number; have: number };
export type Avail = {
  required: number; // copie del mazzo (denominatore comune), comprese le Digi-Egg e quelle da verificare
  playable: number; // "Per giocare"
  exact: number; // "Versioni scelte"
  unknown: number; // copie con chiave non trovata nel catalogo
  unresolved: { k: string; n: number }[];
  byCode: { code: string; need: number; have: number; missing: number }[]; // numeri ancora da completare per giocare
  byPrint: AvailRow[]; // stampe scelte ancora da completare
};

const qty = (n: unknown) => (typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : 0);

export function deckAvailability(deck: Record<string, number>, codeOf: (k: string) => string | null | undefined, keysOf: (code: string) => readonly string[], owned: (k: string) => number): Avail {
  const r: Avail = { required: 0, playable: 0, exact: 0, unknown: 0, unresolved: [], byCode: [], byPrint: [] };
  const needCode = new Map<string, number>();
  for (const k of Object.keys(deck)) {
    const n = qty(deck[k]);
    if (!n) continue;
    r.required += n;
    const code = codeOf(k);
    if (!code) {
      r.unresolved.push({ k, n });
      r.unknown += n;
      continue;
    }
    needCode.set(code, (needCode.get(code) || 0) + n);
    const have = qty(owned(k));
    r.exact += Math.min(have, n);
    if (have < n) r.byPrint.push({ k, code, need: n, have });
  }
  for (const [code, need] of needCode) {
    let have = 0;
    const seen = new Set<string>();
    for (const k of keysOf(code)) {
      if (seen.has(k)) continue;
      seen.add(k);
      // la chiave deve davvero appartenere a quel codice (niente compensazioni tra carte diverse con lo stesso nome)
      if (codeOf(k) !== code) continue;
      have += qty(owned(k));
    }
    r.playable += Math.min(have, need);
    if (have < need) r.byCode.push({ code, need, have, missing: need - have });
  }
  return r;
}

// ---- Lista degli acquisti (13 dicembre 2026, Fase 4 della rifinitura): due alternative che non si sommano.
// "Per giocare" = av.byCode (numero di carta e copie ancora necessarie, la stampa la sceglie l'utente, nessun prezzo).
// "Versioni scelte" = av.byPrint con la stima: prezzo della stampa convertito in centesimi una volta per copia e poi
// moltiplicato per le copie mancanti. Una quotazione sconosciuta resta "N/D" (null), lo zero esplicito vale 0.

// euro → centesimi (null se il prezzo manca o non è un numero valido)
export function euroCents(v: number | null | undefined): number | null {
  return typeof v === "number" && isFinite(v) && v >= 0 ? Math.round(v * 100) : null;
}
export type BuyRow = AvailRow & { missing: number; unit: number | null; total: number | null };
export type BuyEstimate = { rows: BuyRow[]; missing: number; cents: number; priced: number; unpriced: number };
export function buyExact(av: Avail, unitCents: (k: string) => number | null): BuyEstimate {
  const r: BuyEstimate = { rows: [], missing: 0, cents: 0, priced: 0, unpriced: 0 };
  for (const x of av.byPrint) {
    const missing = x.need - x.have;
    const unit = unitCents(x.k);
    const total = unit == null ? null : unit * missing;
    r.rows.push({ ...x, missing, unit, total });
    r.missing += missing;
    if (total == null) r.unpriced += missing;
    else {
      r.cents += total;
      r.priced += missing;
    }
  }
  return r;
}
// centesimi → "2,30 €"
export const centsText = (c: number) => dec((c / 100).toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, lang() === "en" ? "," : ".") + " €";

// testo di "Copia lista": nome del mazzo, modalità, codici e quantità (nomi delle carte in inglese come stampati)
export type ListLine = { n: number; code: string; name: string; ver?: string; total?: number | null };
export function listText(deck: string, mode: "play" | "exact", lines: ListLine[], unresolved: { k: string; n: number }[], est?: BuyEstimate): string {
  const out = [tx("Digital Gate · Lista degli acquisti"), tx("Mazzo: {0}", deck), tx("Modalità: {0}", (mode === "play" ? tx("Per giocare (qualsiasi versione)") : tx("Versioni scelte (solo le versioni del mazzo)")))];
  if (!lines.length) out.push(mode === "play" ? tx("Mazzo completo.") : tx("Versioni scelte complete."));
  for (const l of lines) out.push(l.n + "× " + l.code + " " + l.name + (l.ver ? " · " + l.ver : "") + (mode === "exact" ? " · " + (l.total == null ? tx("N/D") : centsText(l.total)) : ""));
  if (mode === "exact" && est && est.missing) {
    if (!est.priced) out.push(tx("Stima non disponibile."));
    else out.push(tx("Stima: {0} senza spedizioni{1}", centsText(est.cents), (est.unpriced ? " (" + est.unpriced + (est.unpriced === 1 ? tx(" copia senza quotazione)") : tx(" copie senza quotazione)")) : "")));
  }
  if (unresolved.length) out.push(tx("Da verificare: {0}", unresolved.map((x) => x.k + " ×" + x.n).join(", ")));
  return out.join("\n");
}
