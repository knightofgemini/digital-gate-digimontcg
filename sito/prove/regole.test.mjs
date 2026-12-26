// Regole del database (sito/firestore.rules) con l'emulatore di Firestore acceso: vedi account-prova.yml
import test, { after, before } from "node:test"; import fs from "node:fs";
import { assertFails as no, assertSucceeds as si, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp as ora, setDoc } from "firebase/firestore";
let E, a, b, z; const j = "{}";
before(async () => { E = await initializeTestEnvironment({ projectId: "demo-regole", firestore: { rules: fs.readFileSync(process.env.REGOLE, "utf8"), host: "127.0.0.1", port: 8080 } }); a = E.authenticatedContext("ada").firestore(); b = E.authenticatedContext("bob").firestore(); z = E.unauthenticatedContext().firestore(); });
after(() => E.cleanup());
test("ognuno legge, scrive e cancella i suoi documenti", async () => { for (const k of ["qty", "fav", "decks"]) { await si(getDoc(doc(a, "u/ada/d/" + k))); await si(setDoc(doc(a, "u/ada/d/" + k), { j, t: ora() })); await si(setDoc(doc(a, "u/ada/d/" + k), { j: "{\"x\":1}", t: ora() })); } await si(deleteDoc(doc(a, "u/ada/d/fav"))); });
test("gli altri e chi non accede no", async () => { for (const d of [b, z]) { await no(getDoc(doc(d, "u/ada/d/qty"))); await no(setDoc(doc(d, "u/ada/d/qty"), { j, t: ora() })); await no(deleteDoc(doc(d, "u/ada/d/qty"))); } await no(getDocs(collection(b, "u/ada/d"))); });
test("solo i tre documenti previsti, con i campi previsti", async () => {
  await no(setDoc(doc(a, "u/ada/d/altro"), { j, t: ora() })); await no(setDoc(doc(a, "u/ada"), { j })); await no(setDoc(doc(a, "pubblico/x"), { j }));
  await no(setDoc(doc(a, "u/ada/d/qty"), { j, t: ora(), x: 1 })); await no(setDoc(doc(a, "u/ada/d/qty"), { j })); await no(setDoc(doc(a, "u/ada/d/qty"), { j: 5, t: ora() })); await no(setDoc(doc(a, "u/ada/d/qty"), { j, t: new Date(0) }));
});
test("dimensione massima", async () => { await si(setDoc(doc(a, "u/ada/d/decks"), { j: "x".repeat(899999), t: ora() })); await no(setDoc(doc(a, "u/ada/d/decks"), { j: "x".repeat(900001), t: ora() })); });
