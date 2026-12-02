#!/usr/bin/env bash
# Moves a running board from its own hostname into a folder of another one, e.g.
# https://suggest.example.com -> https://example.com/suggestions . The old hostname is no longer used afterwards.
#
#   bash scripts/move-to-folder.sh <old-host> <new-url>
#
# Point the new hostname at this server first. It backs up the database, the settings and the web server's file,
# builds the new version while the old one keeps running, then switches. If anything before the switch fails,
# nothing has changed. Undo: undo-move.sh.
set -euo pipefail
[ $# -eq 2 ] || { sed -n '2,9p' "$0"; exit 2; }
OLD_HOST=$1
NEW_URL=${2%/}
NEW_HOST=${NEW_URL#https://}; NEW_HOST=${NEW_HOST%%/*}
FOLDER="/${NEW_URL#https://*/}"
CADDY=${CADDY:-voiddocs-caddy-1}
BK=${BK:-/root/backups}
cd "$(dirname "$0")/.."
say() { printf '\n== %s\n' "$*"; }
die() { echo "STOPPED: $*" >&2; exit 1; }

say "Checking"
docker inspect "$CADDY" >/dev/null 2>&1 || die "web server container $CADDY not found"
CADDYFILE=$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy/Caddyfile"}}{{.Source}}{{end}}{{end}}')
if [ -z "$CADDYFILE" ]; then
  DIR=$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy"}}{{.Source}}{{end}}{{end}}')
  CADDYFILE="$DIR/Caddyfile"
fi
[ -f "$CADDYFILE" ] || die "could not find the web server's file on disk"
command -v python3 >/dev/null || die "python3 is needed"
ROOT_DOMAIN=$(docker exec "$CADDY" printenv ROOT_DOMAIN 2>/dev/null || true)
NEW_CADDY=$(mktemp)
python3 scripts/caddy-move.py "$CADDYFILE" "$OLD_HOST" "$NEW_URL" "$ROOT_DOMAIN" > "$NEW_CADDY"

say "Backing up to $BK"
mkdir -p "$BK"
docker compose exec -T db pg_dump -U voidsuggest -Fc voidsuggest > "$BK/before-move.dump"
[ "$(docker compose exec -T db pg_restore --list < "$BK/before-move.dump" | wc -l)" -gt 20 ] || die "the database backup does not read back"
cp .env "$BK/env-before-move" && chmod 600 "$BK/env-before-move"
cp "$CADDYFILE" "$BK/Caddyfile-before-move"
git rev-parse ORIG_HEAD > "$BK/commit-before-move" 2>/dev/null || die "run this right after updating the code (git reset --keep origin/main)"
echo "$CADDYFILE" > "$BK/caddyfile-path"
cp scripts/undo-move.sh "$BK/undo-move.sh"

setenv() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else printf '%s=%s\n' "$1" "$2" >> .env; fi; }
restore_env() { cp "$BK/env-before-move" .env; echo "The settings were put back; nothing was switched." >&2; }
trap restore_env ERR
setenv SITE_URL "$NEW_URL"
setenv CLIENT_IP_HEADER cf-connecting-ip

say "Building the new version (the old one keeps running)"
docker compose build

say "Checking the web server change"
cat "$NEW_CADDY" > "$CADDYFILE"        # written in place, so the web server's container sees it
if ! docker exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile >/tmp/caddy-validate.log 2>&1; then
  cat "$BK/Caddyfile-before-move" > "$CADDYFILE"
  restore_env
  tail -5 /tmp/caddy-validate.log >&2
  die "the web server did not accept the change"
fi
trap - ERR

say "Switching"
docker compose up -d
docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile
rm -f "$NEW_CADDY"

say "Checking the result"
PORT=$(grep -E '^WEB_PORT=' .env | cut -d= -f2); PORT=${PORT:-3400}
OK=""
for _ in $(seq 1 45); do
  OK=$(curl -s "http://127.0.0.1:$PORT$FOLDER/api/health" || true)
  [ "$OK" = '{"ok":true}' ] && break
  sleep 2
done
[ "$OK" = '{"ok":true}' ] || die "the app is not answering; run: bash $BK/undo-move.sh"
echo "app is running: $OK"
PUBLIC=""
for _ in $(seq 1 45); do
  PUBLIC=$(curl -s -m 10 "$NEW_URL/api/health" || true)
  [ "$PUBLIC" = '{"ok":true}' ] && break
  sleep 2
done
if [ "$PUBLIC" = '{"ok":true}' ]; then echo "$NEW_URL answers: $PUBLIC"; else echo "WARNING: $NEW_URL does not answer yet. Check that $NEW_HOST points at this server."; fi
say "Done. To undo: bash $BK/undo-move.sh"
