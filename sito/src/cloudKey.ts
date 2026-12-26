// Dalla password a ciò che si manda al server: PBKDF2-SHA256 con 600.000 giri e il nome utente nel sale. Si calcola nel browser perché il
// piano gratuito di Cloudflare dà 10 ms di calcolo a richiesta; il server ne salva solo l'impronta. NON cambiare niente qui:
// con un altro calcolo nessuno riuscirebbe più a entrare.
export const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/, PASS_MIN = 10;
export async function passKey(name: string, pass: string): Promise<string> {
  const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const b = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: e.encode("digital-gate|1|" + name.trim().toLowerCase()), iterations: 600000 }, k, 256);
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// motivo per cui un nome o una password non vanno bene ("" = a posto)
export const badName = (n: string) => (n.includes("@") ? "Scegli un nome, non la tua email." : NAME.test(n) ? "" : "Da 3 a 20 lettere e numeri (vanno bene anche . _ -), senza spazi.");
export function badPass(p: string, name: string): string {
  if (p.length < PASS_MIN) return "Almeno " + PASS_MIN + " caratteri.";
  const l = p.toLowerCase();
  if (new Set(l).size < 5 || "01234567890123456789".includes(l) || "abcdefghijklmnopqrstuvwxyz".includes(l) || /^(password|qwerty|digimon|digitalgate)\W*\d*\W*$/.test(l) || (name.length > 2 && l.replace(name.toLowerCase(), "").length < 4)) return "Troppo facile da indovinare: prova con qualche parola a caso.";
  return "";
}
