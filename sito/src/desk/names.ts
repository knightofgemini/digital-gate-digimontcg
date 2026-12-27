import { tx } from "../i18n";
export { useNameMode as useGridNamePref, setNameMode as setGridNamePref } from "../gridNamePref";
export const NAMES_MODES: ["compact" | "extended" | "ellipsis", string, string][] = [["compact", tx("Compatta"), tx("Una riga, a scorrimento.")], ["extended", tx("Estesa"), tx("Due righe.")], ["ellipsis", tx("Essenziale"), tx("Una riga, abbreviata.")]];
