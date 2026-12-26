#!/usr/bin/env bash
# Usato da firma-prova.yml sull'emulatore: out/vecchia.apk (chiave vecchia), out/nuova.apk (passaggio alla nuova).
P=app.digimon.settracker; D=/data/data/$P/files; R=0
ok() { if [ "$1" = 0 ]; then echo "OK   $2"; else echo "NO   $2"; R=1; fi; }
echo "Android $(adb shell getprop ro.build.version.release)"
adb root; sleep 5; adb wait-for-device
adb uninstall $P >/dev/null 2>&1
adb install -r out/vecchia.apk; ok $? "app pubblicata installata"
adb shell "mkdir -p $D && echo collezione > $D/prova.txt"
adb install -r out/nuova.apk; ok $? "aggiornamento con la firma nuova installato sopra"
[ "$(adb shell cat $D/prova.txt | tr -d '\r')" = collezione ]; ok $? "dati rimasti"
X=$(adb install -r -d out/vecchia.apk 2>&1); echo "$X" | tail -2
echo "$X" | grep -qE "INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match"; ok $? "app firmata solo con la chiave vecchia rifiutata"
adb install -r out/nuova.apk; ok $? "aggiornamento successivo con la firma nuova installato"
[ "$(adb shell cat $D/prova.txt | tr -d '\r')" = collezione ]; ok $? "dati ancora presenti"
[ $R = 0 ] && echo "::notice title=Android ${1:-$(adb shell getprop ro.build.version.release | tr -d '\r')}::cambio di firma riuscito, dati conservati, chiave vecchia rifiutata"
exit $R
