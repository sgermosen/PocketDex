#!/bin/sh
# Rehearsal of docs/DEPLOYMENT.md, section 2.5, with the real containers and an invented island: a pretended map service, `game maps` in the image,
# the way of the maps to a server, and a phone that asks for them. Works in a copy, so your own maps are safe.
#
#   docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .
#   sh infra/test-maps.sh
set -eu
source=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
image=${SERVER_IMAGE:-mirabrilla-server}
port=${SERVER_PORT:-18787}
step() { printf '\n--- %s\n' "$1"; }
workshop() { docker compose --project-name mirabrilla-maps-rehearsal -f compose.maps.yml -f pretend.yml "$@"; }
server() { SERVER_PORT=$port DB_PORT=${DB_PORT:-15432} docker compose --project-name mirabrilla-files-rehearsal -f compose.test.yml -f files.yml "$@"; }

finish() {
  code=$?
  [ "$code" = 0 ] || { workshop logs --no-color --tail 60; server logs --no-color --tail 60 server; } || true
  workshop --profile tools down --volumes --timeout 1 >/dev/null 2>&1 || true
  server down --volumes --timeout 1 >/dev/null 2>&1 || true
  # the maps belong to the user of the container
  docker run --rm --user 0 --entrypoint rm --volume "$work:/work" "$image" -rf /work/infra || true
  rmdir "$work" || true
  exit "$code"
}
trap finish EXIT

mkdir -p "$work/infra/maps"
cp "$source/compose.maps.yml" "$source/compose.test.yml" "$work/infra/"
cd "$work/infra"
# four squares of the map in the Gulf of Guinea, where nobody lives
cat >maps/island.poly <<'FILE'
none
1
   -7.051E-01   -3.535E-01
   -5.253E-01   -3.535E-01
   -5.253E-01   -1.738E-01
   -7.051E-01   -1.738E-01
   -7.051E-01   -3.535E-01
END
END
FILE
cat >pretend.mjs <<'FILE'
// one street in the middle of every square that somebody asks for
import { createServer } from 'node:http';
createServer(async (request, response) => {
  let form = '';
  for await (const part of request) form += part;
  const box = /\[bbox:([^\]]+)\]/.exec(new URLSearchParams(form).get('data') ?? '');
  if (!box) return response.end('ready');
  const [south, west, north, east] = box[1].split(',').map(Number);
  const geometry = [0.3, 0.7].map((share) => ({ lat: (south + north) / 2, lon: west + (east - west) * share }));
  response.end(JSON.stringify({ elements: [{ type: 'way', id: 1, tags: { highway: 'residential' }, geometry }] }));
}).listen(80);
FILE
cat >pretend.yml <<FILE
services:
  maps:
    image: $image
    entrypoint: [node, /pretend.mjs]
    init: true
    user: root
    volumes: ["$work/infra/pretend.mjs:/pretend.mjs:ro"]
    healthcheck: { test: [CMD, wget, -q, -O, /dev/null, "http://127.0.0.1/"], interval: 1s }
FILE
cat >files.yml <<'FILE'
services:
  server:
    environment: { ATLAS_PROVIDER: files, ATLAS_FILES_DIR: /data/maps }
FILE

step 'The maps of an island'
workshop up --detach --wait maps
workshop run --rm squares /maps/island.poly /maps/island | tee made.txt
grep -q '^4 made, 0 kept' made.txt
step 'Again: they are there already'
workshop run --rm squares /maps/island.poly /maps/island | tee made.txt
grep -q '^0 made, 4 kept' made.txt

step 'To the server'
server up --detach --no-build --wait
ask() { curl --silent --output answer.json --write-out '%{http_code}' "http://localhost:$port/v1/atlas/12/$1"; }
[ "$(ask 2040/2050)" = 404 ]
tar -C maps/island -cf - . | server exec -T server sh -c "mkdir -p /data/maps && tar -xf - -C /data/maps"
[ "$(ask 2040/2050)" = 200 ]
grep -q '"c":"street"' answer.json
[ "$(ask 2042/2050)" = 404 ]

step 'All well'
