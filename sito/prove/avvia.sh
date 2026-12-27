#!/bin/bash
# Server degli account in locale, con il database di wrangler e un Google finto: bash sito/prove/avvia.sh CARTELLA_WWW CARTELLA_CON_WRANGLER [PORTA] [CARTELLA_CON_key.pem_E_cert.pem: https]
set -e
W=$(realpath "$1"); T=$(realpath "$2"); P=${3:-8788}; H=http; [ -n "$4" ] && H=https && S="--local-protocol https --https-key-path $(realpath "$4")/key.pem --https-cert-path $(realpath "$4")/cert.pem"; D=$(cd "$(dirname "$0")/.." && pwd); R=/tmp/dg-server
rm -rf $R; mkdir -p $R; cd $R
cat > wrangler.toml <<X
name = "digital-gate-prova"
pages_build_output_dir = "$W"
compatibility_date = "2026-12-01"
[[d1_databases]]
binding = "DB"
database_name = "prova"
database_id = "00000000-0000-0000-0000-000000000000"
[vars]
GOOGLE_CLIENT_ID = "cliente"
GOOGLE_CLIENT_SECRET = "segreto"
GOOGLE_PROVA = "http://127.0.0.1:9099"
X
export WRANGLER_SEND_METRICS=false CI=1
$T/node_modules/.bin/wrangler d1 execute prova --local --file $D/server/schema.sql > db.log 2>&1 || { cat db.log; exit 1; }
node $D/prove/finto_google.mjs > google.log 2>&1 & echo $! > google.pid
$T/node_modules/.bin/wrangler pages dev --port $P --ip 127.0.0.1 $S > server.log 2>&1 & echo $! > server.pid
for i in $(seq 40); do curl -sk --noproxy '*' -o /dev/null $H://localhost:$P/api/dati && exit 0; sleep 1; done
cat server.log; exit 1
