// Ordine e sezioni nascoste della Home (Modifica Home, 16 dicembre 2026, Fase 3), salvati nel telefono
// ("dg-home-order-v1"), separati dal Backup come le altre personalizzazioni. Logica in homeLogic.ts.
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_ORDER, type HomeOrder, readOrder } from "./homeLogic";

const KEY = "dg-home-order-v1";
const subs = new Set<() => void>();
let current: HomeOrder | undefined;
let loading = false;
const snapshot = () => current ?? DEFAULT_ORDER;

function subscribe(f: () => void) {
  subs.add(f);
  if (!loading && !current) {
    loading = true;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (current) return;
        current = readOrder(v);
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

export function useHomeOrder() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function setHomeOrder(o: HomeOrder) {
  current = o;
  subs.forEach((cb) => cb());
  AsyncStorage.setItem(KEY, JSON.stringify(o)).catch(() => {});
}
