import { router } from "expo-router";
import { useTheme } from "../theme";
export default function NonTrovata() {
  const t = useTheme();
  return <div className="nf" style={{ background: t.bg, color: t.ink }}><h1>Pagina non trovata</h1><button style={{ background: t.accent, color: t.accentInk }} onClick={() => router.replace("/")}>Vai alla Home</button></div>;
}
