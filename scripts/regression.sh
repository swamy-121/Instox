#!/usr/bin/env bash
# INSTOX regression check against a running site.
# Usage: ./scripts/regression.sh [base-url]
set -u
BASE="${1:-https://instox-7sqv9m.freebuff.site}"
JAR="$(mktemp)"
PASS=0
FAIL=0
fails=()

body() { curl -s -b "$JAR" -c "$JAR" "$BASE$1"; }

expect() { # expect <path> <code> [must-contain]
  local path="$1" want="$2" needle="${3:-}"
  local out code
  out=$(curl -s -b "$JAR" -c "$JAR" -o /tmp/reg.body -w '%{http_code}' "$BASE$path")
  code="$out"
  if [ "$code" != "$want" ]; then
    fails+=("$path -> $code (want $want)"); FAIL=$((FAIL+1)); return
  fi
  if [ -n "$needle" ] && ! grep -qF "$needle" /tmp/reg.body; then
    fails+=("$path -> 200 but missing '$needle'"); FAIL=$((FAIL+1)); return
  fi
  if grep -qE "Application error|Unhandled Runtime Error|Internal Server Error" /tmp/reg.body; then
    fails+=("$path -> error page in body"); FAIL=$((FAIL+1)); return
  fi
  PASS=$((PASS+1))
}

echo "== public =="
expect / 200 "INSTOX"
for p in about login register verify; do expect "/$p" 200; done
for s in risk terms privacy refund; do expect "/legal/$s" 200; done
expect /sitemap.xml 200
expect /robots.txt 200
expect /manifest.webmanifest 200
expect /sw.js 200 "instox-static-v2"
expect /no-such-page-xyz 404

echo "== anonymous guards =="
expect /app 307
expect /admin 307
expect /api/v1/me 401

echo "== login =="
CODE=$(curl -s -b "$JAR" -c "$JAR" -o /tmp/reg.login -w '%{http_code}' -X POST "$BASE/api/v1/auth/demo" \
  -H 'content-type: application/json' -d '{"mobile":"9000000002"}')
if [ "$CODE" != "200" ]; then fails+=("demo login -> $CODE"); FAIL=$((FAIL+1)); else PASS=$((PASS+1)); fi

echo "== app =="
for p in /app /app/markets /app/markets/movers /app/markets/sectors \
         /app/stocks/RELIANCE /app/charts/RELIANCE \
         /app/pulse /app/pulse/custom /app/tips /app/tips/history /app/tips/tip-101 \
         /app/options/chain /app/options/greeks /app/options/scanner /app/options/oi \
         /app/ai /app/ai/tip-checker /app/ai/stocks/RELIANCE \
         /app/watchlist /app/portfolio /app/alerts /app/plans /app/checkout \
         /app/profile /app/referrals /app/settings; do
  expect "$p" 200
done

echo "== admin (as admin) =="
for p in /admin /admin/users /admin/users/u-aarav /admin/tips /admin/tips/tracking \
         /admin/tips/new /admin/plans /admin/payments /admin/strategies /admin/data \
         /admin/notifications /admin/referrals /admin/ai /admin/roles /admin/settings; do
  expect "$p" 200
done

echo "== api =="
expect /api/v1/me 200
expect /api/v1/public/plans 200
expect /api/v1/market/overview 200
expect /api/v1/signals 200
expect /api/v1/watchlists 200
expect /api/v1/alerts 200
expect /api/v1/referrals/me 200
expect /api/v1/options/expiries 200
expect /api/v1/market/movers 200
expect /api/v1/options/chain?symbol=RELIANCE 200

echo
echo "PASS $PASS   FAIL $FAIL"
for f in "${fails[@]:-}"; do [ -n "$f" ] && echo "FAIL: $f"; done
rm -f "$JAR" /tmp/reg.body /tmp/reg.login
[ "$FAIL" -eq 0 ]
