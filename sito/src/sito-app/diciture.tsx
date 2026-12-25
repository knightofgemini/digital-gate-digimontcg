// pagine riservate dell app (chiave GitHub): non ci sono sul sito
import { Redirect } from "expo-router";
export default function No() {
  return <Redirect href="/" />;
}
