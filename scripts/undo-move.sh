#!/usr/bin/env bash
# Puts the board back as it was before move-to-folder.sh. The database is not touched.
set -euo pipefail
CADDY=${CADDY:-voiddocs-caddy-1}
BK=${BK:-/root/backups}
APP=${APP:-/opt/voidsuggest}
cd "$APP"
cp "$BK/env-before-move" .env
git reset --keep "$(cat "$BK/commit-before-move")"
docker compose build
cat "$BK/Caddyfile-before-move" > "$(cat "$BK/caddyfile-path")"
docker compose up -d
docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile
echo "Put back. The old address works again once it points at this server."
