// "Scarica i dati" (Account e Informazioni, app e sito): collezione, preferite e mazzi in un file, lo stesso che "Importa" rilegge.
// Sul telefono va nella cartella Download (modules/bg-download); fino ad Android 9, dove servirebbe un permesso, si copia il testo.
import { Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import { BGD } from "./bgdl";
import { tx } from "./i18n";
import { exportText } from "./store";
import { toast } from "./toast";

const NAME = "digital-gate-backup.json", TYPE = "application/json";
export async function saveCopy() {
  if (Platform.OS === "web") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportText()], { type: TYPE }));
    a.download = NAME;
    a.click();
    return;
  }
  if (BGD && (await BGD.saveDownload(NAME, TYPE, exportText()))) return toast(tx("Dati salvati nella cartella Download."), undefined, 4000);
  try {
    await Clipboard.setStringAsync(exportText());
    toast(tx("Backup copiato negli appunti."));
  } catch (e) {
    toast(tx("Copia non riuscita. Riprova."));
  }
}
