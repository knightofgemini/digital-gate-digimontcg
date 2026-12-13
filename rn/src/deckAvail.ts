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
