#!/bin/bash
# Puts a test copy of the app on your own Cloudflare. Run it on a Mac:
#   CLOUDFLARE_ACCOUNT_ID=<your account> bash <(curl -fsSL <raw link to this file>)
# It downloads the code to a temporary folder, builds it, opens Cloudflare's own sign in page if you
# are not signed in, and publishes. Nothing is connected to GitHub.
set -euo pipefail
REPO=https://github.com/followdavidjohnmills-ship-it/northridge-homeschool-companion.git
BRANCH=${BRANCH:-chores-rewards-free-tests}
NAME=homeschool-companion-test
KEYFILE="$HOME/Desktop/Homeschool Companion staff key.txt"
for t in git node npm; do command -v $t >/dev/null || { echo "This Mac needs $t first. Get Node from https://nodejs.org and run this again"; exit 1; }; done
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { echo "Node is too old. Get the current one from https://nodejs.org and run this again"; exit 1; }
[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] || { echo "CLOUDFLARE_ACCOUNT_ID is missing, so it is not clear which account to use"; exit 1; }
export CLOUDFLARE_ACCOUNT_ID WRANGLER_SEND_METRICS=false
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
echo "1 of 4  Getting the code"; git clone -q --depth 1 -b "$BRANCH" "$REPO" "$DIR/app"; cd "$DIR/app"
echo "2 of 4  Building the test version"; npm ci --silent --no-audit --no-fund
VITE_TESTING=1 VITE_SUPPORT_EMAIL=support@example.com npm run build:app >/dev/null
cd server
if [ -z "${DRY:-}" ] && [ -z "${CLOUDFLARE_API_TOKEN:-}" ] && ! npx --yes wrangler@4 whoami 2>/dev/null | grep -q "$CLOUDFLARE_ACCOUNT_ID"; then
  echo "        Cloudflare opens in your browser. Sign in as yourself and press Allow"; npx --yes wrangler@4 login
fi
echo "3 of 4  Publishing"
npx --yes wrangler@4 deploy --name "$NAME" ${DRY:+--dry-run} 2>&1 | tee "$DIR/log"
[ -n "${DRY:-}" ] && exit 0
echo "4 of 4  Setting the staff key"
[ -s "$KEYFILE" ] || (umask 077; openssl rand -hex 20 > "$KEYFILE")
tr -d '\n' < "$KEYFILE" | npx --yes wrangler@4 secret put ADMIN_KEY --name "$NAME" >/dev/null
URL=$(grep -Eo 'https://[a-zA-Z0-9.-]+\.workers\.dev' "$DIR/log" | head -1 || true)
echo; echo "Done. Your test app: ${URL:-see the address above}"
echo "Staff page: ${URL}/#staff   The key is in \"$KEYFILE\""
