#!/bin/sh
# Rehearsal of production with the real containers: the first start as in docs/DEPLOYMENT.md, section 6.3, a new version, and two broken ones
# that have to leave the old one running. No account, no certificate, no real address. Works in a copy, beside a real production.
# `infra/test.sh` ends with it. It alone, when both images are there:
#
#   sh infra/test-production.sh
set -eu
source=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
image=${SERVER_IMAGE:-mirabrilla-server}
unset SERVER_IMAGE # it would count more than the settings file
site=http://localhost:28080
# nobody answers there: the image of this machine has to do, as after a lost connection
versions=localhost:1/rehearsal/server
# counts more than the name in compose.production.yml, so a production on this machine is not touched
export COMPOSE_PROJECT_NAME=mirabrilla-rehearsal-production
step() { printf '\n--- %s\n' "$1"; }
fail() { echo "$1" >&2; exit 1; }
compose() { sh infra/stack.sh production "$@"; }

finish() {
  code=$?
  rm -f "$work/asking"
  [ "$code" = 0 ] || compose logs --no-color --tail 60 server-1 server-2 caddy backup || true
  compose --profile tools down --volumes --timeout 5 >/dev/null 2>&1 || true
  # the backups belong to the user of the backup container
  docker run --rm --user 0 --entrypoint rm --volume "$work:/work" mirabrilla-backup -rf /work/infra /work/models || true
  docker image rm "$versions:1.0.0" "$versions:2.0.0" "$versions:3.0.0" "$versions:4.0.0" >/dev/null 2>&1 || true
  rm -rf "$work"
  exit "$code"
}
trap finish EXIT

mkdir "$work/infra" "$work/models"
for part in setup.sh stack.sh deploy.sh check.sh compose.base.yml compose.maps.yml compose.production.yml production.env.example caddy postgres backup; do
  cp -R "$source/$part" "$work/infra/"
done
cd "$work"

step 'Four versions: without models, with models, one that cannot change the database, one that does not start'
# one small model with a signature like that of `npm run assets`. Says the key that phones would trust
key=$(node --input-type=module - models <<'JS'
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const hex = (data) => createHash('sha256').update(data).digest('hex');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const key = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
const model = Buffer.from('a very small creature');
const files = [{ path: 'somebody.glb', sha256: hex(model), bytes: model.length }];
const payload = JSON.stringify({ version: 'rehearsal', createdAt: Date.now(), packs: [{ id: 'second-globe', bytes: model.length, files }] });
const signature = sign(null, Buffer.from(payload), privateKey).toString('base64');
writeFileSync(`${process.argv[2]}/somebody.glb`, model);
writeFileSync(`${process.argv[2]}/manifest.json`, JSON.stringify({ payload, signature, keyId: `assets-${hex(key).slice(0, 8)}` }));
console.log(key.toString('base64'));
JS
)
version() { # number, one more line for the Dockerfile
  printf 'FROM %s\nUSER root\n%s\nUSER node\nENV npm_package_version=%s\n' "$image" "$2" "$1" >"$work/Dockerfile"
  docker build --quiet --tag "$versions:$1" --file "$work/Dockerfile" "$work/models" >/dev/null
}
version 1.0.0 ''
version 2.0.0 'COPY . /app/build/assets/'
version 3.0.0 'RUN rm /app/apps/server/dist/cli.js'
version 4.0.0 'RUN rm /app/apps/server/dist/main.js'

step 'Settings: setup.sh names what is missing, and is content afterwards'
sh infra/setup.sh production | tee setup.txt
grep -q 'nothing, you can start it' setup.txt && fail 'Nothing is filled in yet, and setup.sh says that everything is'
cat >infra/operator.env <<'FILE'
OPERATOR_NAME=Rehearsal
OPERATOR_ADDRESS="Invented Street 5 #12, Nowhere"
OPERATOR_PHONE="+1 555 0100"
PRIVACY_EMAIL=privacy@rehearsal.test
FILE
secrets=infra/secrets/production
printf 'smtps://nobody:nothing@mail.rehearsal.test' >$secrets/smtp_url
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out $secrets/apple_api_private_key
openssl genpkey -algorithm RSA -out google.pem 2>/dev/null
# asks for its rights at a door that is closed, never at Google
jq --null-input --rawfile key google.pem \
  '{ client_email: "server@rehearsal.test", private_key: $key, token_uri: "http://localhost:1" }' >$secrets/google_service_account
docker run --rm --entrypoint age-keygen mirabrilla-backup >backup-private-key.txt 2>/dev/null
docker run --rm --interactive --entrypoint age-keygen mirabrilla-backup -y <backup-private-key.txt >$secrets/backup_public_key
fill() { sed -i.old "s|^$1=.*|$1=$2|" infra/production.env; grep -q "^$1=." infra/production.env || echo "$1=$2" >>infra/production.env; }
fill DOMAIN play.rehearsal.test
fill SITE_ADDRESS http://localhost
fill HTTP_PORT 28080
fill HTTPS_PORT 28443
fill ADMIN_NETWORKS 203.0.113.7/32
fill SERVER_IMAGE "$versions:1.0.0"
fill MAIL_FROM 'Mirabrilla <hello@rehearsal.test>'
fill APPLE_TEAM_ID REHEARSAL1
fill APPLE_BUNDLE_ID test.rehearsal.game
fill APPLE_APP_ID 1234567890
fill APPLE_API_ISSUER_ID 00000000-0000-4000-8000-000000000000
fill APPLE_API_KEY_ID REHEARSAL2
fill GOOGLE_PACKAGE_NAME test.rehearsal.game
fill GOOGLE_CERT_SHA256 "$(printf 'AB:%.0s' $(seq 31))AB"
fill GOOGLE_PUBSUB_AUDIENCE https://play.rehearsal.test
fill GOOGLE_PUBSUB_ACCOUNT play-push@rehearsal.test
# check.sh complains when this address does not answer
fill CHECK_PING_URL "$site/healthz"
sh infra/setup.sh production | tee setup.txt
grep -q 'nothing, you can start it' setup.txt || fail 'Everything is filled in, and setup.sh still misses something'

step 'A version that nobody has published stops the start. Nothing is built here instead'
if SERVER_IMAGE=$versions:0.9.0 sh infra/stack.sh production create server-1 >refused.txt 2>&1; then fail 'It has started something else'; fi
cat refused.txt
# any other mistake would stop it as well
grep -q 'localhost:1/v2/' refused.txt || fail 'It has not even asked the registry'
compose config --format json | jq --exit-status '[.services[] | select(.image | startswith("localhost:1/")) | .build] == [null, null]' >/dev/null ||
  fail 'compose.production.yml knows how to build a server. With a registry that says "denied" the families would get one without models'

step 'The first start: check.sh misses the maps and the models, and nothing else'
compose up --detach --wait
compose ps --format 'table {{.Service}}\t{{.Status}}'
sh infra/check.sh | tee check.txt
[ "$(grep -c '^PROBLEM' check.txt)" = 2 ] || fail 'It should have named two things'
grep -q 'the server has no models' check.txt
grep -q 'the folder with the maps is empty' check.txt
[ "$(curl --silent --output /dev/null --write-out '%{http_code}' $site/admin/)" = 404 ] || fail 'A stranger can open the console'
mkdir -p maps/12/2047 && echo '{}' | gzip >maps/12/2047/2047.json.gz
tar -C maps -cf - . | compose exec -T server-1 sh -c 'mkdir -p /data/maps && tar -xf - -C /data/maps'

# both servers, each one asked by itself. A server that does not answer is not left out: it is called "nobody"
running() {
  for server in server-1 server-2; do
    answer=$(compose exec -T $server wget -q -O - http://127.0.0.1:8787/healthz | jq -r .version) || true
    printf '%s ' "${answer:-nobody}"
  done
}
# what a family would notice meanwhile
ask() {
  touch asking && : >answers.txt
  while [ -e asking ]; do
    curl --silent --max-time 20 --output /dev/null --write-out '%{http_code}\n' "$site/v1/live" >>answers.txt || true
    sleep 0.05
  done &
  asker=$!
}
answered() {
  rm asking && wait "$asker"
  all=$(grep -c . answers.txt) lost=$(grep -cv '^200$' answers.txt || true)
  echo "$all questions meanwhile, $lost without an answer"
  # now and then one hears "try again", and the app does
  [ "$all" -ge 5 ] && [ "$lost" -le $((all / 20 + 1)) ] || fail 'Families would notice this'
}

step 'A new version, without a pause'
ask
sh infra/deploy.sh "$versions:2.0.0"
answered
[ "$(running)" = '2.0.0 2.0.0 ' ] || fail "The new version does not run on both servers: $(running)"
sh infra/check.sh | tee check.txt
grep -q '^All well$' check.txt
node "$source/smoke.mjs" $site --packs "$key"

step 'Two broken versions. The old one goes on, or comes back'
broken() { # number, what deploy.sh has to say. Stopped by something else, it would have proved nothing
  ask
  if sh infra/deploy.sh "$versions:$1" >deploy.txt 2>&1; then cat deploy.txt; fail "deploy.sh is content with the broken version $1"; fi
  cat deploy.txt
  answered
  grep -qx "$2" deploy.txt || fail "Version $1 was not stopped where it is broken"
  [ "$(running)" = '2.0.0 2.0.0 ' ] || fail "The old version does not run on both servers: $(running)"
  grep -qx "SERVER_IMAGE=$versions:2.0.0" infra/production.env || fail 'The settings name the broken version'
  sh infra/check.sh
}
broken 3.0.0 "Nothing has changed, $versions:2.0.0 goes on"
broken 4.0.0 "Going back to $versions:2.0.0"

step 'A test that cannot get red proves nothing: a server that is gone has to be noticed'
compose stop server-1
[ "$(running)" = 'nobody 2.0.0 ' ] || fail "server-1 is gone, and nobody notices: $(running)"
if sh infra/check.sh; then fail 'server-1 is gone, and check.sh says that all is well'; fi

step 'All well'
