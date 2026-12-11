#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/ctrak/mccletters-api"
PATCH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$APP_DIR/tmp/ctrack-job-drafts-backup-$STAMP"

echo "== MCC Letters CTrack job-drafts deploy =="
echo "App:    $APP_DIR"
echo "Patch:  $PATCH_DIR"
echo "Backup: $BACKUP_DIR"

cd "$APP_DIR"

if ! grep -q '^CTRACK_DB_PASSWORD=' .env; then
  echo "ERROR: .env is missing CTRACK_DB_PASSWORD." >&2
  exit 1
fi

if ! grep -q '^REQUIRE_APP_AUTH=true' .env; then
  echo "ERROR: .env must contain REQUIRE_APP_AUTH=true for production protection." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR" tmp

echo "== Backing up live files =="
cp -v app.js "$BACKUP_DIR/app.js"
cp -a api/src "$BACKUP_DIR/api-src"
cp -a web "$BACKUP_DIR/web"
cp -a public "$BACKUP_DIR/public"

echo "== Syntax-checking patched JS =="
find "$PATCH_DIR/api/src" -name '*.js' -print0 | xargs -0 -n 1 /opt/cpanel/ea-nodejs16/bin/node -c
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/app.js"

echo "== Installing patched API/wrapper =="
rsync -a --delete "$PATCH_DIR/api/src/" api/src/
cp -v "$PATCH_DIR/app.js" app.js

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
else
  echo "ERROR: unexpected auth/me status: $AUTH_STATUS" >&2
  cat /tmp/mccletters-auth-me.out >&2
  exit 1
fi

echo "== Done =="
echo "Rollback:"
echo "cp '$BACKUP_DIR/app.js' '$APP_DIR/app.js'"
echo "rsync -a --delete '$BACKUP_DIR/api-src/' '$APP_DIR/api/src/'"
echo "rsync -a --delete '$BACKUP_DIR/web/' '$APP_DIR/web/'"
echo "rsync -a --delete '$BACKUP_DIR/public/' '$APP_DIR/public/'"
echo "touch '$APP_DIR/tmp/restart.txt'"
