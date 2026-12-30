#!/bin/sh
# Brings another version of the server into production without a pause: backup, changes of the database, then one server
# after the other. When something goes wrong, the old version goes on or comes back.
#
#   sh infra/deploy.sh ghcr.io/OWNER/REPO/server:1.2.0    a new version, or an older one again
#   sh infra/deploy.sh                                     the same version, after a change of settings or secrets
set -eu
cd "$(dirname "$0")"
# A laptop falls asleep, a train drives into a tunnel: what has begun goes on alone. Then nobody hears the words any more,
# and a word that nobody hears must not stop it either.
trap '' HUP PIPE
say() { echo "$@" || :; } 2>/dev/null
exec 3>&2 # for the words after Ctrl+C: they come while the words of Docker go nowhere
compose() { sh stack.sh production "$@"; }
use() { sed "s|^SERVER_IMAGE=.*|SERVER_IMAGE=$1|" production.env >production.env.new && mv production.env.new production.env; }
# One after the other: Caddy sends requests to the server that is healthy.
restart() { # [the last one]
  for server in $servers; do
    say "  $server"
    compose up --detach --no-deps --force-recreate --wait --wait-timeout 180 "$server" >/dev/null 2>&1 || {
      failed=$server
      return 1
    }
    [ "$server" != "${1:-}" ] || break
  done
}

# Whoever comes back types it once more, and two of them at the same time would take each other's servers away
exec 9<.
if command -v flock >/dev/null && ! flock -n 9; then
  say 'An update is still going on, perhaps yours from before. How far it is: sh infra/stack.sh production ps' >&2
  exit 1
fi

servers=$(compose config --services | grep '^server-' | sort)
old=$(sed -n 's/^SERVER_IMAGE=//p' production.env | tail -n 1)
new=${1:-$old}

say "1/4 Version $new"
small=$(echo "${new%:*}" | tr 'A-Z' 'a-z'):${new##*:}
case $new in
  */*:*)
    [ "$new" = "$small" ] || {
      say "Docker knows only small letters. Nothing has changed, $old goes on. Try: sh infra/deploy.sh $small" >&2
      exit 1
    } ;;
esac
# A name with a slash comes from a registry, so ask there even when this machine has an image of that name: one that was
# built here by accident has no models.
case $new in */*) docker pull --quiet "$new" || pulled=no ;; esac
if ! docker image inspect "$new" >/dev/null 2>&1; then
  say "There is no image $new. Nothing has changed, $old goes on. \"denied\"? docs/DEPLOYMENT.md, section 6.2, step 2" >&2
  exit 1
fi
[ -z "${pulled:-}" ] || say "The registry did not give $new. This machine has an image of that name and takes it" >&2

say '2/4 Backup'
compose exec -T backup backup run || {
  say "No new version without a backup. Nothing has changed, $old goes on. Is the disk full? df -h" >&2
  exit 1
}

say '3/4 Database'
trap 'use "$old"; say "Stopped. No server was touched, $old goes on" >&3; exit 130' INT TERM
use "$new"
# a step of its own: a server that starts has to be healthy after two minutes, a new index may take longer
compose --progress quiet run --rm --no-deps -T server-1 migrate || {
  use "$old"
  say "Nothing has changed, $old goes on" >&2
  exit 1
}

say '4/4 Servers'
trap 'say "Stopped in the middle: some servers have $new, others $old. The way on: sh infra/deploy.sh $new. The way back: sh infra/deploy.sh $old" >&3; exit 130' INT TERM
if restart; then
  # the Caddyfile may have changed with the version; without a change nothing happens
  compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 ||
    say 'Caddy keeps its old settings: sh infra/stack.sh production logs --tail 20 caddy' >&2
  say "Done. $new is running. Way back: sh infra/deploy.sh $old"
else
  say 'The new version does not become healthy. Its last words:' >&2
  compose logs --no-color --no-log-prefix --tail 20 "$failed" >&2 || :
  say "Going back to $old" >&2
  use "$old"
  restart "$failed" || say 'The old version does not start either. See infra/README.md, "When something is wrong"' >&2
  exit 1
fi
