#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/ctrak/mccletters-api"
PATCH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$APP_DIR/tmp/ctrack-handoff-backup-$STAMP"

echo "== MCC Letters CTrack handoff deploy =="
echo "App:    $APP_DIR"
echo "Patch:  $PATCH_DIR"
echo "Backup: $BACKUP_DIR"

cd "$APP_DIR"

if ! grep -q '^CTRACK_DB_PASSWORD=' .env; then
  echo "ERROR: .env is missing CTRACK_DB_PASSWORD."
  echo "Add the CTrack DB password Mahesh shared, then rerun this script."
  echo "Expected keys:"
  echo "CTRACK_DB_HOST=localhost"
  echo "CTRACK_DB_USER=trakitso_parakh"
  echo "CTRACK_DB_PASSWORD=<password shared by Mahesh>"
  exit 1
fi

if ! grep -q '^REQUIRE_APP_AUTH=true' .env; then
  echo "ERROR: .env must contain REQUIRE_APP_AUTH=true for production CTrack handoff protection."
  echo "This prevents direct URL access from falling back to the temporary module user."
  exit 1
fi

mkdir -p "$BACKUP_DIR" tmp

echo "== Backing up live files =="
cp -v app.js "$BACKUP_DIR/app.js"
cp -v api/src/app.js "$BACKUP_DIR/api-app.js"
if [ -f api/src/ctrack-auth.js ]; then cp -v api/src/ctrack-auth.js "$BACKUP_DIR/ctrack-auth.js"; fi
if [ -f api/src/auth-routes.js ]; then cp -v api/src/auth-routes.js "$BACKUP_DIR/auth-routes.js"; fi
if [ -f api/src/auth-middleware.js ]; then cp -v api/src/auth-middleware.js "$BACKUP_DIR/auth-middleware.js"; fi
cp -a web "$BACKUP_DIR/web"
cp -a public "$BACKUP_DIR/public"

echo "== Syntax-checking patched JS =="
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/app.js"
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/api/src/app.js"
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/api/src/ctrack-auth.js"
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/api/src/auth-routes.js"
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/api/src/auth-middleware.js"

echo "== Installing patched API/wrapper =="
cp -v "$PATCH_DIR/app.js" app.js
cp -v "$PATCH_DIR/api/src/app.js" api/src/app.js
cp -v "$PATCH_DIR/api/src/ctrack-auth.js" api/src/ctrack-auth.js
cp -v "$PATCH_DIR/api/src/auth-routes.js" api/src/auth-routes.js
cp -v "$PATCH_DIR/api/src/auth-middleware.js" api/src/auth-middleware.js

echo "== Installing web bundle =="
rsync -a --delete "$PATCH_DIR/web/" web/
rsync -a --delete "$PATCH_DIR/public/" public/
mkdir -p /home/ctrak/public_html/mccletters
rsync -a --delete "$PATCH_DIR/public/" /home/ctrak/public_html/mccletters/

echo "== Restarting Passenger / clearing stale Node process =="
touch tmp/restart.txt
pkill -u "$USER" -f "/opt/cpanel/ea-nodejs16/bin/node app.js" 2>/dev/null || true
sleep 10

echo "== Read-only smoke checks =="
ss -ltnp | grep ':3100' || true
curl -fsS http://127.0.0.1:3100/mccletters/health
echo
curl -fsS https://ctrak.in/mccletters/health
echo
AUTH_STATUS="$(curl -sS -o /tmp/mccletters-auth-me.out -w "%{http_code}" https://ctrak.in/mccletters/api/auth/me)"
if [ "$AUTH_STATUS" = "401" ]; then
  echo "auth/me protected as expected (401 without CTrack token)"
elif [ "$AUTH_STATUS" = "200" ]; then
  cat /tmp/mccletters-auth-me.out
else
  echo "ERROR: unexpected auth/me status: $AUTH_STATUS"
  cat /tmp/mccletters-auth-me.out
  exit 1
fi
echo

echo "== Done =="
echo "Rollback:"
echo "cp '$BACKUP_DIR/app.js' '$APP_DIR/app.js'"
echo "cp '$BACKUP_DIR/api-app.js' '$APP_DIR/api/src/app.js'"
echo "[ -f '$BACKUP_DIR/ctrack-auth.js' ] && cp '$BACKUP_DIR/ctrack-auth.js' '$APP_DIR/api/src/ctrack-auth.js'"
echo "[ -f '$BACKUP_DIR/auth-routes.js' ] && cp '$BACKUP_DIR/auth-routes.js' '$APP_DIR/api/src/auth-routes.js'"
echo "[ -f '$BACKUP_DIR/auth-middleware.js' ] && cp '$BACKUP_DIR/auth-middleware.js' '$APP_DIR/api/src/auth-middleware.js'"
echo "rsync -a --delete '$BACKUP_DIR/web/' '$APP_DIR/web/'"
echo "rsync -a --delete '$BACKUP_DIR/public/' '$APP_DIR/public/'"
echo "touch '$APP_DIR/tmp/restart.txt'"
