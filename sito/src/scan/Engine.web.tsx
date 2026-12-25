// Motore della scansione sul sito (al posto di quello di rn/): iframe invisibile con la pagina di engineHtml.ts. La pagina
// si scrive dentro un iframe vuoto e non con srcdoc, perché Tesseract.js ha bisogno di un indirizzo vero (con
// "about:srcdoc" non parte); i file del motore si prendono direttamente dal deposito.
import { useEffect } from "react";
import { ENGINE_HTML } from "./engineHtml";
import { engineMessage, setPoster } from "./bridge";

const HTML = ENGINE_HTML.replace('OCR_BASES = ["", ', "OCR_BASES = [");
export function Engine() {
  useEffect(() => {
    const f = document.createElement("iframe");
    f.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;border:0;pointer-events:none";
    f.tabIndex = -1;
    f.setAttribute("aria-hidden", "true");
    const onMsg = (e: MessageEvent) => {
      if (e.source === f.contentWindow && typeof e.data === "string") engineMessage(e.data);
    };
    window.addEventListener("message", onMsg);
    setPoster((s) => f.contentWindow && f.contentWindow.postMessage(s, "*"));
    document.body.appendChild(f);
    const d = f.contentDocument!;
    d.open();
    d.write(HTML);
    d.close();
    return () => {
      window.removeEventListener("message", onMsg);
      setPoster(null);
      f.remove();
    };
  }, []);
  return null;
}
