#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/ctrak/mccletters-api"
PATCH_ZIP="${1:-/home/ctrak/mccletters-no-login-patch.zip}"
WORK_DIR="$APP_DIR/tmp/no-login-patch"

if [ ! -f "$PATCH_ZIP" ]; then
  echo "Patch zip not found: $PATCH_ZIP" >&2
  exit 1
fi

rm -rf "$WORK_DIR"
mkdir -p "$WORK_DIR"
unzip -o "$PATCH_ZIP" -d "$WORK_DIR"

cd "$APP_DIR"
mkdir -p api/src web public

cp -a "$WORK_DIR/api/src/." api/src/
cp -a "$WORK_DIR/web/." web/
cp -a "$WORK_DIR/public/." public/

chown -R ctrak:ctrak api/src web public

systemctl restart mccletters-api
systemctl status mccletters-api --no-pager

curl -i https://ctrak.in/mccletters/health
curl -i https://ctrak.in/mccletters/api/auth/me
