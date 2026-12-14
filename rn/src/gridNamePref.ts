// Preferenza locale, separata da quantità, Backup e vista dell'editor mazzi.
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { type NameMode, readNameMode } from "./gridNameLogic";

const KEY = "dg-grid-names-v1";
const subs = new Set<() => void>();
let current: NameMode | undefined;
let loading = false;
const snapshot = () => current ?? "compact";

function subscribe(f: () => void) {
  subs.add(f);
  if (!loading && !current) {
    loading = true;
    AsyncStorage.getItem(KEY).then((value) => {
      if (current) return; // l'utente può aver già scelto mentre la lettura era in corso
      current = readNameMode(value);
      subs.forEach((cb) => cb());
    }).catch(() => { loading = false; });
  }
  return () => { subs.delete(f); };
}

export function useNameMode() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function setNameMode(mode: NameMode) {
  current = mode;
  subs.forEach((cb) => cb());
  AsyncStorage.setItem(KEY, mode).catch(() => {});
}
