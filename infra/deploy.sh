#!/bin/sh
# Brings another version of the server into production without a pause: backup, first server, second server.
# When the new version does not become healthy, the old one comes back.
#
#   sh infra/deploy.sh ghcr.io/OWNER/REPO/server:v1.2.0    a new version, or an older one again
#   sh infra/deploy.sh                                     the same version, after a change of settings or secrets
set -eu
cd "$(dirname "$0")"
compose() { docker compose --env-file production.env -f compose.production.yml "$@"; }
use() { sed "s|^SERVER_IMAGE=.*|SERVER_IMAGE=$1|" production.env >production.env.new && mv production.env.new production.env; }
# One after the other: Caddy sends requests to the server that is healthy.
restart() {
  for server in server-1 server-2; do
    echo "  $server"
    compose up --detach --no-deps --force-recreate --wait --wait-timeout 180 "$server" >/dev/null 2>&1 || return 1
  done
}

old=$(sed -n 's/^SERVER_IMAGE=//p' production.env | tail -n 1)
new=${1:-$old}

echo "1/3 Version $new"
docker image inspect "$new" >/dev/null 2>&1 || docker pull --quiet "$new"

echo '2/3 Backup'
compose exec -T backup backup run

echo '3/3 Servers'
use "$new"
if restart; then
  echo "Done. $new is running. Way back: sh infra/deploy.sh $old"
else
  echo 'The new version does not become healthy. Its last words:' >&2
  compose logs --no-color --tail 20 server-1 server-2 >&2
  echo "Going back to $old" >&2
  use "$old"
  restart || echo 'The old version does not start either. See docs/DEPLOYMENT.md, section "When something is wrong"' >&2
  exit 1
fi
