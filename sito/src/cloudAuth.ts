// Accesso con Google (Firebase Authentication), caricato solo quando serve da cloud.ts. Senza account.json compilato
// sito/build.py mette al suo posto un modulo vuoto, così il sito non dipende da Firebase.
import { initializeApp } from "firebase/app";
import { Auth, GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, deleteUser, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut } from "firebase/auth";

let A: Auth;
const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return p; };
export function start(c: any, on: (u: { uid: string; name: string; mail: string } | null) => void) {
  A = initializeAuth(initializeApp({ apiKey: c.apiKey, authDomain: c.authDomain, projectId: c.projectId, appId: c.appId }), { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  A.languageCode = "it";
  if (c.emulatore) connectAuthEmulator(A, c.emulatore.auth, { disableWarnings: true });
  onAuthStateChanged(A, (u) => on(u ? { uid: u.uid, name: u.displayName || "", mail: u.email || "" } : null));
}
export const token = async (fresh: boolean) => (A.currentUser ? A.currentUser.getIdToken(fresh) : "");
export const login = () => signInWithPopup(A, google());
export const logout = () => signOut(A);
export const confirm = () => reauthenticateWithPopup(A.currentUser!, google());
export const remove = () => deleteUser(A.currentUser!);
