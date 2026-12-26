#!/usr/bin/env bash
# Firma l'APK con il passaggio dalla chiave vecchia (android-keys/debug.keystore, pubblica) a quella nuova, che sta solo nei
# segreti ANDROID_KEY (file .pfx in base64) e ANDROID_KEY_PASSWORD. Uso: tools/firma_apk.sh ENTRA.apk ESCE.apk
# Da Android 9 vale la chiave nuova: si installa sopra l'app firmata con la vecchia (dati compresi), e da lì in poi un APK
# firmato solo con la vecchia viene rifiutato (rollback spento). Fino ad Android 8 resta la vecchia: non sa cambiare chiave.
set -euo pipefail
IN=$1; OUT=$2; root=$(cd "$(dirname "$0")/.." && pwd)
if [ -z "${ANDROID_KEY:-}" ] || [ -z "${ANDROID_KEY_PASSWORD:-}" ]; then
  echo "::error title=Firma::mancano i segreti ANDROID_KEY e ANDROID_KEY_PASSWORD"; exit 1
fi
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; umask 077
printf '%s' "$ANDROID_KEY" | tr -d ' \r\n' | base64 -d > "$T/new.pfx"
export NEWPASS; NEWPASS=$(printf '%s' "$ANDROID_KEY_PASSWORD" | tr -d ' \r\n')
OLD=(--ks "$root/android-keys/debug.keystore" --ks-pass pass:android)
NEW=(--ks "$T/new.pfx" --ks-type PKCS12 --ks-pass env:NEWPASS)
"$BT/apksigner" rotate --out "$T/lineage" --old-signer "${OLD[@]}" --set-installed-data true --set-rollback false --new-signer "${NEW[@]}"
"$BT/apksigner" sign --out "$OUT" --lineage "$T/lineage" --rotation-min-sdk-version 28 "${OLD[@]}" --next-signer "${NEW[@]}" "$IN"
rm -f "$OUT.idsig"
# controlli: chiave nuova da Android 9, vecchia prima, passaggio dichiarato e senza ritorno
dig() { "$BT/apksigner" verify --print-certs "$@" "$OUT" | grep -m1 "certificate SHA-256 digest" | awk '{print $NF}'; }
fp() { keytool -list -v "$@" 2>/dev/null | grep -m1 "SHA256:" | awk '{print $2}' | tr -d ':' | tr 'A-F' 'a-f'; }
WO=$(fp -keystore "$root/android-keys/debug.keystore" -storepass android); WN=$(fp -keystore "$T/new.pfx" -storetype PKCS12 -storepass:env NEWPASS)
GO=$(dig --min-sdk-version 24 --max-sdk-version 27); GN=$(dig --min-sdk-version 28)
echo "da Android 9:     $GN"; echo "fino ad Android 8: $GO"
test -n "$WN" && test "$GN" = "$WN" && test "$GO" = "$WO" && test "$WN" != "$WO"
"$BT/apksigner" lineage --in "$OUT" --print-certs -v | tee "$T/l.txt" | grep -iE "signer|capab|digest" | grep -v "MD5\|SHA-1" || true
grep -m1 -i "rollback" "$T/l.txt" | grep -qi false
# impronta (pubblica) della chiave scelta: se un giorno nei segreti finisse un'altra chiave, ci si ferma qui
F="$root/android-keys/chiave-nuova.sha256"
if [ -f "$F" ] && [ "$(tr -d ' \r\n' < "$F")" != "$WN" ]; then echo "::error title=Firma::la chiave nei segreti non è quella di android-keys/chiave-nuova.sha256"; exit 1; fi
echo "::notice title=Firma::chiave nuova $WN"
