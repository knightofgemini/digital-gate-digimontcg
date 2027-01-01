// Servizio nativo dell'APK (modules/bg-download, solo Android) usato da "Immagini offline": tiene viva l'app in sottofondo
// mentre scarica e mostra l'avanzamento nella notifica (come BgDownload dell'APK attuale). Sul web e in Expo Go non c'è (null).
import { PermissionsAndroid, Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

type Native = {
  start(title: string, text: string, bytes: number): boolean;
  update(title: string, text: string, done: number, total: number): void;
  stop(): void;
  battery(): boolean;
  askBattery(): void;
  sleep(ms: number): Promise<void>;
  clearOldImages(): boolean;
  saveDownload(name: string, type: string, text: string): Promise<boolean>;
};
const M = Platform.OS === "android" ? requireOptionalNativeModule<Native>("BgDownload") : null;

export const BGD = M
  ? {
      // Android 13+: la notifica dell'avanzamento richiede il permesso (lo scaricamento funziona comunque anche senza)
      // bytes = peso stimato di ciò che manca. Solo con l'app visibile e dopo un tocco dell'utente (regola di Google)
      async start(title: string, text: string, bytes: number) {
        try {
          if (Number(Platform.Version) >= 33) await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS" as any).catch(() => null);
          return !!M.start(title, text, bytes);
        } catch (e) {
          return false;
        }
      },
      update(title: string, text: string, done: number, total: number) {
        try {
          M.update(title, text, done, total);
        } catch (e) {}
      },
      stop() {
        try {
          M.stop();
        } catch (e) {}
      },
      battery() {
        try {
          return M.battery();
        } catch (e) {
          return true;
        }
      },
      askBattery() {
        try {
          M.askBattery();
        } catch (e) {}
      },
      // attesa fatta da Android: continua anche in sottofondo a schermo spento
      sleep(ms: number): Promise<void> {
        try {
          return M.sleep(ms);
        } catch (e) {
          return new Promise((r) => setTimeout(r, ms));
        }
      },
      // file nella cartella Download (da Android 10, senza permessi); false se non si può
      async saveDownload(name: string, type: string, text: string) {
        try {
          return !!(await M.saveDownload(name, type, text));
        } catch (e) {
          return false;
        }
      },
      clearOldImages() {
        try {
          return !!M.clearOldImages();
        } catch (e) {
          return false;
        }
      },
    }
  : null;
