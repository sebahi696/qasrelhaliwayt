#!/usr/bin/env bash
# One-shot build for Cloudflare Pages / any static host. Output: site/dist
# Env: BASE_PATH (default /), SITE_URL (default https://qasralhalaweyat.com)
set -euo pipefail
cd "$(dirname "$0")" && npm ci --omit=dev >/dev/null 2>&1 || npm install --omit=dev
node scripts/gen-catalog.mjs   # menu prices for the server-side price check (functions/_lib/catalog.js)
cd site
export BASE_PATH="${BASE_PATH:-/}" SITE_URL="${SITE_URL:-https://qasralhalaweyat.com}"
npm ci && npm run build
mkdir -p dist/app dist/staff
cp -r ../app/. dist/app/
cp ../staff/index.html dist/staff/
# The customer app (pwa-app/) is parked: it is NOT on the live site. Preview builds (any branch but main, and local builds)
# include it at /app/ so it can be worked on and tested; there the /app → website redirect is dropped.
if [ "${CF_PAGES_BRANCH:-local}" != "main" ]; then
  cp ../pwa-app/index.html ../pwa-app/manifest.json ../pwa-app/sw.js dist/app/
  sed -i '/^\/app\(\/\|\/index.html\|\/manifest.json\)\? \/en\/ 302$/d' dist/_redirects
fi
# cache-bust the app shell scripts and the SW cache name with the git commit
BUILD="$(git -C .. rev-parse --short HEAD 2>/dev/null || date +%s)"
sed -i "s/__BUILD__/$BUILD/g" dist/app/admin.html; [ -f dist/app/index.html ] && sed -i "s/__BUILD__/$BUILD/g" dist/app/index.html || true
sed -i "s/const V = '\([^']*\)';/const V = '\1-$BUILD';/" dist/app/sw.js
printf '{"build":"%s","at":"%s"}' "$BUILD" "$(date -u +%FT%TZ)" > dist/app/version.json   # devices compare this to their own build and refresh
touch dist/.nojekyll
echo "built site/dist for $SITE_URL$BASE_PATH"
