#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/ctrak/mccletters-api"
PATCH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$APP_DIR/tmp/workflow-fix-backup-$STAMP"

echo "== MCC Letters workflow fix deploy =="
echo "App:    $APP_DIR"
echo "Patch:  $PATCH_DIR"
echo "Backup: $BACKUP_DIR"

cd "$APP_DIR"
mkdir -p "$BACKUP_DIR" tmp

echo "== Backing up current live route files =="
cp -v api/src/routes/letters.js "$BACKUP_DIR/letters.js"
cp -v api/src/routes/approvals.js "$BACKUP_DIR/approvals.js"

echo "== Syntax-checking patched files =="
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/api/src/routes/letters.js"
/opt/cpanel/ea-nodejs16/bin/node -c "$PATCH_DIR/api/src/routes/approvals.js"

echo "== Installing patched route files =="
cp -v "$PATCH_DIR/api/src/routes/letters.js" api/src/routes/letters.js
cp -v "$PATCH_DIR/api/src/routes/approvals.js" api/src/routes/approvals.js

echo "== Restarting Passenger / clearing stale Node process =="
touch tmp/restart.txt
pkill -u "$USER" -f "/opt/cpanel/ea-nodejs16/bin/node app.js" 2>/dev/null || true
sleep 3

echo "== Read-only smoke checks =="
curl -fsS https://ctrak.in/mccletters/health
echo
curl -fsS https://ctrak.in/mccletters/api/auth/me
echo
curl -fsS https://ctrak.in/mccletters/api/approvers
echo

echo "== Done =="
echo "If rollback is needed, run:"
echo "cp '$BACKUP_DIR/letters.js' '$APP_DIR/api/src/routes/letters.js'"
echo "cp '$BACKUP_DIR/approvals.js' '$APP_DIR/api/src/routes/approvals.js'"
echo "touch '$APP_DIR/tmp/restart.txt'"
