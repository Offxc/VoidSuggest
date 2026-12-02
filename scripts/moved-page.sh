#!/usr/bin/env bash
# Shows a "this page has moved" notice, with a link, on a hostname the board no longer uses.
# Run after move-to-folder.sh, once the new address answers:
#
#   bash scripts/moved-page.sh <old-host> <new-url>
#
# The web server's file is backed up first, and put back if the web server does not accept the change.
set -euo pipefail
[ $# -eq 2 ] || { sed -n '2,7p' "$0"; exit 2; }
OLD_HOST=$1
NEW_URL=${2%/}
CADDY=${CADDY:-voiddocs-caddy-1}
BK=${BK:-/root/backups}
cd "$(dirname "$0")/.."
die() { echo "STOPPED: $*" >&2; exit 1; }
docker inspect "$CADDY" >/dev/null 2>&1 || die "web server container $CADDY not found"
CADDYFILE=$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy/Caddyfile"}}{{.Source}}{{end}}{{end}}')
if [ -z "$CADDYFILE" ]; then
  DIR=$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy"}}{{.Source}}{{end}}{{end}}')
  CADDYFILE="$DIR/Caddyfile"
fi
[ -f "$CADDYFILE" ] || die "could not find the web server's file on disk"
curl -fsS -m 15 "$NEW_URL/api/health" >/dev/null 2>&1 || die "$NEW_URL is not answering yet; do the move first"
mkdir -p "$BK"
cp "$CADDYFILE" "$BK/Caddyfile-before-moved-page"
NEW=$(mktemp)
python3 scripts/moved-page.py "$CADDYFILE" "$OLD_HOST" "$NEW_URL" > "$NEW"
cat "$NEW" > "$CADDYFILE"      # written in place, so the web server's container sees it
rm -f "$NEW"
if ! docker exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile >/tmp/caddy-validate.log 2>&1; then
  cat "$BK/Caddyfile-before-moved-page" > "$CADDYFILE"
  tail -5 /tmp/caddy-validate.log >&2
  die "the web server did not accept the change; put back"
fi
docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile
sleep 3
if curl -sk -m 15 --resolve "$OLD_HOST:443:127.0.0.1" "https://$OLD_HOST/" | grep -q "has moved"; then
  echo "https://$OLD_HOST now shows the moved page, linking to $NEW_URL"
else
  echo "WARNING: could not read the page back from https://$OLD_HOST ; open it in a browser."
fi
