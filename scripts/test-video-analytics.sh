#!/bin/sh
# Test isolé (dépendances : php CLI, curl, python3).
set -eu
cd "$(dirname "$0")/.."
command -v php >/dev/null || { echo "PHP CLI absent" >&2; exit 127; }
tmp=$(mktemp -d)
port=18746
trap 'if [ -n "${pid:-}" ]; then kill "$pid" 2>/dev/null || :; fi; rm -rf "$tmp"' EXIT INT TERM
export MHC_VIDEO_ANALYTICS_TEST_FILE="$tmp/stats.json"
php -l api/video-analytics.php
php -S "127.0.0.1:$port" -t . >"$tmp/server.log" 2>&1 &
pid=$!
url="http://127.0.0.1:$port/api/video-analytics.php"
i=0
while ! curl --silent --output /dev/null "$url"; do
  i=$((i+1)); [ "$i" -lt 25 ] || exit 1; sleep 0.1
done
status() { curl --silent --output /dev/null -w '%{http_code}' "$@"; }
post() { status -H 'Origin: https://myhotelcopilot.com' -H 'Content-Type: application/json' --data "$1" "$url"; }
[ "$(status "$url")" = 405 ]
[ "$(status -H 'Origin: https://exemple.net' -H 'Content-Type: application/json' --data '{}' "$url")" = 403 ]
[ "$(post '{}')" = 400 ]
[ "$(post '{"session":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","source":"waalaxy","stade":0,"retrait":false}')" = 204 ]
[ "$(post '{"session":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","source":"waalaxy","stade":3,"retrait":false}')" = 204 ]
[ "$(post '{"session":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","source":"waalaxy","stade":1,"retrait":false}')" = 204 ]
[ "$(post '{"session":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","source":"autre","stade":5,"retrait":false}')" = 204 ]
[ "$(post '{"session":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","source":"autre","stade":5,"retrait":true}')" = 204 ]
[ "$(post '{"session":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","source":"autre","stade":5,"retrait":false}')" = 204 ]
[ "$(post '{"session":"cccccccccccccccccccccccccccccccc","source":"linkedin","stade":0,"retrait":true}')" = 204 ]
[ "$(post '{"session":"cccccccccccccccccccccccccccccccc","source":"linkedin","stade":1,"retrait":false}')" = 204 ]
[ "$(status -H 'Origin: https://myhotelcopilot.com' -H 'Sec-GPC: 1' -H 'Content-Type: application/json' --data '{"session":"dddddddddddddddddddddddddddddddd","source":"autre","stade":0,"retrait":false}' "$url")" = 204 ]
php api/video-analytics.php --report > "$tmp/report.json"
python3 - "$tmp/report.json" "$tmp/stats.json" <<'PY'
import json, sys, os
r=json.load(open(sys.argv[1])); s=json.load(open(sys.argv[2]))
assert r['totaux']=={'visites':1,'lancements':1,'lu_25':1,'lu_50':1,'lu_75':0,'lu_99':0}, r
assert 'sessions' not in r and 'aaaaaaaa' not in json.dumps(r)
assert 'aaaaaaaa' not in json.dumps(s)
assert os.stat(sys.argv[2]).st_mode & 0o077 == 0
print('OK: PHP HTTP, validation, dédoublonnage, ordre réseau, opposition, lecture privée')
PY
