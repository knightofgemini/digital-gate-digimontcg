#!/bin/bash
# Controlla con Google, senza accedere e senza mostrare le chiavi, che GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET siano giusti
# e che l'indirizzo di ritorno sia registrato. bash sito/prove/google_vero.sh https://digitalgate.app
R="$1/api/google"
no() { echo "::error title=Google::$1"; exit 1; }
[ -n "$GOOGLE_CLIENT_ID" ] || no "manca il segreto GOOGLE_CLIENT_ID"
[ -n "$GOOGLE_CLIENT_SECRET" ] || no "manca il segreto GOOGLE_CLIENT_SECRET"
case "$GOOGLE_CLIENT_ID" in *.apps.googleusercontent.com) ;; *) no "GOOGLE_CLIENT_ID non ha la forma di un Client ID (finisce con .apps.googleusercontent.com)";; esac
# un codice inventato: con le chiavi giuste Google risponde invalid_grant, con quelle sbagliate invalid_client
E=$(curl -s -m 30 https://oauth2.googleapis.com/token --data-urlencode "code=4/inventato" --data-urlencode "client_id=$GOOGLE_CLIENT_ID" --data-urlencode "client_secret=$GOOGLE_CLIENT_SECRET" --data-urlencode "redirect_uri=$R" --data-urlencode "grant_type=authorization_code" | grep -oE '"error": *"[a-z_]+"' | grep -oE '[a-z_]+"$' | tr -d '"')
[ "$E" = invalid_grant ] || no "Google rifiuta le chiavi: ${E:-nessuna risposta}"
# indirizzo di ritorno non registrato o client inesistente: Google manda alla sua pagina di errore
L=$(curl -s -m 30 -o /dev/null -w '%{redirect_url}' -G https://accounts.google.com/o/oauth2/v2/auth --data-urlencode "client_id=$GOOGLE_CLIENT_ID" --data-urlencode "redirect_uri=$R" -d response_type=code --data-urlencode "scope=openid email profile" -d state=x)
case "$L" in *"/oauth/error"*) no "l'indirizzo di ritorno $R non è registrato (o l'accesso è bloccato)";; https://accounts.google.com/*) ;; *) no "risposta di Google non prevista";; esac
echo "::notice title=Google::chiavi e indirizzo di ritorno accettati da Google"
