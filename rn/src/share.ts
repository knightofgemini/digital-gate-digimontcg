// Condivisione di carte e mazzi (29 dicembre 2026, richiesta dell'utente): foglio di condivisione del telefono; su computer il link va negli appunti.
import { tx } from "./i18n";
import { Platform, Share } from "react-native";
import { BYKEY, Card } from "./data";
import { encodeList } from "./deckLink";
import { cardUrl, deckUrl } from "./net";
import { Deck } from "./store";
import { toast } from "./toast";

async function send(title: string, url: string) {
  if (Platform.OS !== "web") {
    try {
      await Share.share({ title, message: title + "\n" + url });
    } catch (e) {
      toast(tx("Condivisione non riuscita. Riprova."));
    }
    return;
  }
  const n = navigator as any;
  if (n.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await n.share({ title, url });
      return;
    } catch (e: any) {
      if (e && e.name === "AbortError") return;
    }
  }
  try {
    await n.clipboard.writeText(url);
    toast(tx("Link copiato negli appunti."));
  } catch (e) {
    toast(tx("Copia non riuscita. Riprova."));
  }
}
export const shareCard = (c: Card) => send(c.name + " (" + c.code + ")", cardUrl(c.k));
export const listOf = (d: Deck) => encodeList(d.cards, (k) => BYKEY[k]);
export const coverOf = (d: Deck) => (d.cover && d.cards[d.cover] && BYKEY[d.cover] ? BYKEY[d.cover].img || BYKEY[d.cover].code : "");
// pub = codice di un mazzo pubblicato; gli altri mazzi stanno per intero nel link, senza passare dal server
export function shareDeck(d: Deck, pub?: string) {
  const l = listOf(d);
  if (!l) return toast(tx("Mazzo vuoto."));
  const cv = coverOf(d);
  send(d.name, deckUrl(pub || "list?n=" + encodeURIComponent(d.name) + "&l=" + l + (cv ? "&c=" + cv : "") + (d.fmt ? "&f=" + d.fmt : "")));
}
