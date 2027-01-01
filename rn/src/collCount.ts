// Conteggi globali della collezione (13 dicembre 2026, correzione della Fase 1 della rifinitura).
// Un solo calcolo per Home e Collezione, così le schermate usano gli stessi criteri.
// Nessun import: si prova con node (scripts/coll-count.test.mjs).
//
// - copie: tutte le copie salvate, varianti e doppioni compresi (somma delle quantità)
// - versioni: stampe diverse possedute; una stampa è una chiave del catalogo (BYKEY), quindi Regular, Alternative Art,
//   SP, ristampe con arte nuova e Pre-release contano ciascuna una volta; la stessa stampa presente in più prodotti ha
//   la stessa chiave e conta una volta sola. Totale = tutte le chiavi del catalogo.
// - codici: numeri di carta diversi posseduti (qualunque stampa). Totale = codici del catalogo.
// - doppioni: versioni con più di una copia.
// Le chiavi salvate che il catalogo non conosce contano solo nelle copie (sono copie reali dell'utente), non nelle
// versioni né nei codici, che hanno il catalogo come totale.
export type CollCounts = {
  copies: number;
  versions: number;
  versionsTotal: number;
  codes: number;
  codesTotal: number;
  dup: number;
};

export function collectionCounts(qty: Record<string, number>, byKey: Record<string, { code: string }>): CollCounts {
  let copies = 0,
    versions = 0,
    dup = 0;
  const codes: Record<string, 1> = {};
  Object.keys(qty).forEach((k) => {
    const n = qty[k] > 0 ? qty[k] : 0;
    if (!n) return;
    copies += n;
    if (n > 1) dup++;
    const c = byKey[k];
    if (!c) return;
    versions++;
    codes[c.code] = 1;
  });
  const allCodes: Record<string, 1> = {};
  let versionsTotal = 0;
  Object.keys(byKey).forEach((k) => {
    if (k.indexOf("alysion|") === 0) return; // carte solo digitali: fuori dalla collezione
    versionsTotal++;
    allCodes[byKey[k].code] = 1;
  });
  return { copies, versions, versionsTotal, codes: Object.keys(codes).length, codesTotal: Object.keys(allCodes).length, dup };
}
