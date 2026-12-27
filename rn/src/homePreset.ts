// Personalizzazione della Home (Fase 2 del redesign immersivo, 13 dicembre 2026): Immersiva, Galleria o Compatta,
// salvata nel telefono (dg-home-preset-v1), separata dai nomi della griglia e dal Backup. Si sceglie in
// Impostazioni > Personalizzazione > Home.
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { type HomePreset, readPreset } from "./homeLogic";

// v2 dal 16 dicembre 2026 (Fase 3): tutti ripartono dalla Compatta scelta dall'utente
const KEY = "dg-home-preset-v2";
const subs = new Set<() => void>();
let current: HomePreset | undefined;
let loading = false;
const snapshot = () => current ?? "compact";

function subscribe(f: () => void) {
  subs.add(f);
  if (!loading && !current) {
    loading = true;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (current) return; // scelta fatta mentre la lettura era in corso
        current = readPreset(v);
        subs.forEach((cb) => cb());
      })
      .catch(() => {
        loading = false;
      });
  }
  return () => {
    subs.delete(f);
  };
}

export function useHomePreset() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function setHomePreset(p: HomePreset) {
  current = p;
  subs.forEach((cb) => cb());
  AsyncStorage.setItem(KEY, p).catch(() => {});
}
