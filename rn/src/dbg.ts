// SOLO PER L'APK DI PROVA "prova-fluidita" (30 novembre 2026, da non pubblicare): interruttori per spegnere un pezzo
// della Home alla volta e vedere sul telefono dell'utente quale pezzo la fa andare a scatti.
import { useEffect, useState } from "react";

export const DBG = {
  hero: true, // In evidenza
  img: true, // tutte le immagini della Home
  cut: 0 as 0 | 1 | 2, // immagini tagliate con l'editor: 0 come sempre, 1 spente, 2 alla misura del riquadro (taglio semplice)
  svg: true, // sfumatura di In evidenza
  caps: true, // capsula che si riempie sotto In evidenza
};
let ver = 0;
const subs = new Set<(v: number) => void>();
export function setDbg(p: Partial<typeof DBG>) {
  Object.assign(DBG, p);
  ver++;
  subs.forEach((f) => f(ver));
}
export function useDbg() {
  const [v, set] = useState(ver);
  useEffect(() => {
    subs.add(set);
    return () => {
      subs.delete(set);
    };
  }, []);
  return v;
}
