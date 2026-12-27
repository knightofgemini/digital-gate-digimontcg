// Versione per il Play Store (27 dicembre 2026, richiesta dell'utente). Si lancia dalla cartella rn, prima di "expo prebuild" e solo nella copia
// di lavoro del flusso (play.yml, prova-emulatore.yml con "play"): non va mai fatto il commit di quello che cambia.
// - codice interno app.digitalgate (dominio digitalgate.app al contrario), senza marchi altrui: dopo la prima pubblicazione non si cambia più;
// - collegamenti app.digitalgate:// al posto di digitalgate://, così con anche l'APK installato il ritorno dall'accesso apre quella giusta;
// - aggiornamenti con la libreria di Google (src/UpdatePlay.tsx e play/modules/play-update) al posto dell'avviso dell'APK;
// - senza il permesso diretto sul risparmio energetico, che Google concede a poche categorie di app: si apre l'elenco di Android.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
if (!fs.existsSync(path.join(R, "play/modules/play-update/android/src/main/java/expo/modules/playupdate/PlayUpdateModule.kt"))) throw new Error("manca il modulo PlayUpdate");
const f = path.join(R, "app.json"), j = JSON.parse(fs.readFileSync(f, "utf8")), a = j.expo.android;
a.package = "app.digitalgate";
j.expo.scheme = "app.digitalgate";
a.blockedPermissions = [...new Set([...a.blockedPermissions, "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", "android.permission.REQUEST_INSTALL_PACKAGES"])];
j.expo.extra = { ...j.expo.extra, play: true };
fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
fs.copyFileSync(path.join(R, "src/UpdatePlay.tsx"), path.join(R, "src/Update.tsx"));
fs.cpSync(path.join(R, "play/modules/play-update"), path.join(R, "modules/play-update"), { recursive: true });
console.log("Versione Play Store:", a.package, j.expo.scheme);
