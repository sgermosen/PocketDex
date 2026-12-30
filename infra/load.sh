#!/bin/sh
# Rehearsal of a sunny Saturday: how many families does one machine carry? The layout of production, invented families, and phones with
# the real code of the app (tools/load.ts). Works in a copy, so your own settings and data are safe. Needs Docker, Node and `npm ci`.
#
#   docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .
#   sh infra/load.sh                                        100 families, 25 minutes
#   sh infra/load.sh families=5 minutes=3                   small, to see that everything works
#   sh infra/load.sh families=100,500,1000 parts=walk,crowd,release,line
#
#   families  so many walk at the same time; several numbers, one after the other
#   minutes   length of an outing. Less is another test and not a cheaper one: the way to the globe and the campfire weigh more
#   pace      seconds between two families that register
#   phones    so many load an update, within ten minutes
#   parts     walk: everybody in a network of their own, and one server is started anew in the middle, as deploy.sh does
#             crowd: the same with all phones behind one address · release: the day of an update · line: only open lines
#             wait: only starts everything and waits, for phones on another machine in the same private network. There:
#                   ssh -N -L 18025:localhost:18025 MACHINE &
#                   npm run load -- morning --server=http://10.0.0.2:18080 --mail=http://localhost:18025 --families=1000
#                   npm run load -- walk --server=http://10.0.0.2:18080 --families=1000
#
# The numbers land in .data/load/report.md. Ends with code 1 when anything was refused, lost or answered with an error. "Too slow" is no
# error: that is what we want to know.
set -eu
source=$(cd "$(dirname "$0")" && pwd)
families=100 minutes=25 pace=2 phones=2000 parts=walk
for setting in "$@"; do
  value=${setting#*=}
  case $setting in
    families=*) families=$value ;;
    minutes=*) minutes=$value ;;
    pace=*) pace=$value ;;
    phones=*) phones=$value ;;
    parts=*) parts=$value ;;
    *) echo "I do not know \"$setting\". The first lines of infra/load.sh say what there is" >&2; exit 2 ;;
  esac
done
case $minutes in '' | *[!0-9]*) echo 'minutes= is a whole number' >&2; exit 2 ;; esac
families=$(echo "$families" | tr ',' ' ') parts=$(echo "$parts" | tr ',' ' ')
most=0
for n in $families; do [ "$n" -le "$most" ] || most=$n; done
short=$((minutes < 10 ? minutes : 10))

work=$(mktemp -d)
results=$source/../.data/load
project=mirabrilla-load
step() { printf '\n--- %s\n' "$1"; }
compose() { docker compose --env-file staging.env -f compose.staging.yml -f compose.load.yml "$@"; }
sql() { compose exec -T db psql --username=postgres --dbname=mirabrilla --quiet --command="$1"; }

finish() {
  code=$?
  [ "$code" = 0 ] || compose logs --no-color --tail 40 server server-2 caddy db || true
  compose --profile tools down --volumes --timeout 5 >/dev/null 2>&1 || true
  # the backups belong to the user of the backup container
  docker run --rm --user 0 --entrypoint rm --volume "$work:/work" mirabrilla-backup -rf /work/infra || true
  rmdir "$work" || true
  exit "$code"
}
trap finish EXIT

wrong=0
load() { # kind, options
  (cd "$source/.." && node --import tsx tools/load.ts "$@" --server=http://localhost:18080 --project=$project) || wrong=1
}
# What the servers and the database had to do for it: the first place to look at when something is slow.
costs() {
  sql "SELECT calls, round(total_exec_time) AS all_ms, round(mean_exec_time::numeric, 2) AS mean_ms, round(max_exec_time) AS most_ms,
         left(regexp_replace(query, '\s+', ' ', 'g'), 130) AS query
       FROM pg_stat_statements WHERE query !~* '^(BEGIN|COMMIT|LISTEN|SELECT 1$)' ORDER BY total_exec_time DESC LIMIT 12"
  sql "SELECT relname AS read_without_index, seq_scan AS times, seq_tup_read AS rows, n_live_tup AS size
       FROM pg_stat_user_tables WHERE seq_tup_read > 100000 ORDER BY seq_tup_read DESC LIMIT 6"
  sql "SELECT pg_stat_statements_reset() IS NOT NULL AS begin_anew" >/dev/null
  # a container that had too little memory was killed and started again by itself
  docker ps --quiet --filter label=com.docker.compose.project=$project |
    xargs docker inspect --format '{{.RestartCount}} times {{.Name}} was killed and came back' | grep -v '^0 ' || true
  compose logs --no-color --no-log-prefix --since "${since}s" server server-2 | grep -E '"level":(50|60)' | cut -c1-600 | head -n 5 || true
}
# In the middle one server is started anew, as deploy.sh does it. The lines of all families are on this one, because Caddy prefers it.
new_server() {
  sleep $((minutes * 36))
  compose up --detach --no-deps --force-recreate --wait --wait-timeout 180 server >/dev/null 2>&1 &&
    echo "          $(date -u +%H:%M:%S) one server was started anew" ||
    echo "          $(date -u +%H:%M:%S) THE NEW SERVER DOES NOT BECOME HEALTHY"
}

step 'Settings and secrets'
mkdir "$work/infra"
for part in setup.sh compose.base.yml compose.maps.yml compose.staging.yml compose.load.yml staging.env.example caddy postgres backup; do
  cp -R "$source/$part" "$work/infra/"
done
cd "$work/infra"
sh setup.sh staging
sed -i.old "s/^HTTP_PORT=.*/HTTP_PORT=18080/; s/^HTTPS_PORT=.*/HTTPS_PORT=18443/; s/^MAIL_PORT=.*/MAIL_PORT=18025/" staging.env
# every name and address of this machine will do
sed -i.old "s|^SITE_ADDRESS=.*|SITE_ADDRESS=http://|" staging.env
sed -i.old "s|^SERVER_IMAGE=.*|SERVER_IMAGE=${SERVER_IMAGE:-mirabrilla-server}|" staging.env
# The front door of production throws away what a stranger says about the own address. This copy believes the tool, which comes through
# the private network of Docker, so that every family has a network of its own
awk '{ print } /^\tpersist_config off$/ { print "\tservers {\n\t\ttrusted_proxies static private_ranges\n\t}" }' "$source/caddy/Caddyfile" >caddy/Caddyfile
grep -q trusted_proxies caddy/Caddyfile

# the four squares of twenty towns, which the servers read from a folder like the maps of a country
mkdir maps
(cd "$source/.." && node --import tsx tools/load/maps.ts "$work/infra/maps")
chmod -R a+rX maps

step 'Start'
compose up --detach --no-build --wait db
# counts how long every statement takes, and costs about one per cent
compose exec -T db psql --username=postgres --quiet --command="ALTER SYSTEM SET shared_preload_libraries = 'pg_stat_statements'"
compose restart db
compose up --detach --no-build --wait
sql 'CREATE EXTENSION IF NOT EXISTS pg_stat_statements'
compose ps --format 'table {{.Service}}\t{{.Status}}'
since=$(date +%s)

if [ "$parts" = wait ]; then
  step 'Everything is ready on port 18080. Press Enter when the phones on the other machine have finished'
  read -r _ || true
  costs
  exit 0
fi

mkdir -p "$results"
: >"$results/report.md"
rm -f "$results/families.json"

step 'Do strangers from many networks lock each other out?'
load doors

step 'Is there room when thirty families bring their whole games at once?'
load guests
for name in server server-2; do
  echo "$name needed at most $(($(compose exec -T $name cat /sys/fs/cgroup/memory.peak) / 1048576)) of 768 MB" || true
done

step "$most families register"
load morning --families="$most" --pace="$pace" --mail=http://localhost:18025
[ -s "$results/families.json" ] || exit 1
costs

for part in $parts; do
  case $part in
    walk)
      for n in $families; do
        step "$n families are out for $minutes minutes"
        since=$(date +%s)
        new_server &
        load walk --families="$n" --minutes="$minutes"
        wait $! || true
        costs
      done ;;
    crowd)
      step "$most families are out, all behind one address"
      since=$(date +%s)
      load walk --families="$most" --minutes="$minutes" --one-network
      costs ;;
    release)
      step 'The day of an update'
      since=$(date +%s)
      load release --phones="$phones" --minutes="$short"
      costs ;;
    line)
      step "$most families with open lines"
      since=$(date +%s)
      load line --families="$most" --minutes="$((short < 5 ? short : 5))"
      costs ;;
    *) echo "There is no part \"$part\"" >&2; exit 2 ;;
  esac
done

step 'What is in the database now'
sql "SELECT relname, n_live_tup AS rows, pg_size_pretty(pg_total_relation_size(relid)) AS size,
       pg_size_pretty(pg_indexes_size(relid)) AS indexes, n_dead_tup AS old_rows
     FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 8"

step 'All together'
cat "$results/report.md"
[ "$wrong" = 0 ] || { echo 'Something was refused, lost or answered with an error: see above' >&2; exit 1; }
