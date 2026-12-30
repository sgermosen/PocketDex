#!/bin/sh
# Prepares staging or production on this machine: settings file, random secrets, folder for backups.
# Run it as often as you like: it never changes a file that already has a content, and it says what is still missing.
#
#   sh infra/setup.sh staging
#   sh infra/setup.sh production
set -eu

stage=${1:-}
case $stage in
  staging | production) ;;
  *) echo 'Use: sh infra/setup.sh staging   or   sh infra/setup.sh production' >&2; exit 2 ;;
esac
cd "$(dirname "$0")"
command -v openssl >/dev/null || { echo 'openssl is missing' >&2; exit 1; }
docker compose version >/dev/null || { echo 'Docker with the compose plugin is missing: https://docs.docker.com/engine/install/' >&2; exit 1; }

secrets=secrets/$stage
missing=0
note() { echo "  $1"; missing=1; }

# The folder is closed for other users of this machine. The files inside are readable, because every container reads
# them with a user number of its own.
umask 022
mkdir -p "$secrets" "backups/$stage" site
chmod 700 secrets "$secrets"

if [ ! -f "$stage.env" ]; then
  cp "$stage.env.example" "$stage.env"
  echo "Created infra/$stage.env. Open it and fill in your values."
fi

# ---------------------------------------------------------------- secrets that nobody has to know
create() { # name, value
  [ -s "$secrets/$1" ] && return
  printf '%s' "$2" >"$secrets/$1"
  echo "Created infra/$secrets/$1"
}
today=$(date -u +%Y%m%d)
create data_keys "d$today:$(openssl rand -base64 32)"
create lookup_key "$(openssl rand -base64 32)"
create password_peppers "p$today:$(openssl rand -base64 32)"
create db_password "$(openssl rand -hex 24)"
create db_admin_password "$(openssl rand -hex 24)"

# ---------------------------------------------------------------- secrets that you get from others: empty means "not used"
[ "$stage" = staging ] || set -- "$@" smtp_url # staging has a mail catcher
shift
for name in apple_api_private_key google_service_account backup_public_key backup_private_key "$@"; do
  [ -e "$secrets/$name" ] || : >"$secrets/$name"
done
chmod a+r "$secrets"/* # copied files are often readable for their owner only

# ---------------------------------------------------------------- backups
docker image inspect mirabrilla-backup >/dev/null 2>&1 || docker build --quiet --tag mirabrilla-backup backup >/dev/null
docker run --rm --user 0 --entrypoint chown --volume "$PWD/backups/$stage:/backups" mirabrilla-backup postgres:postgres /backups
if [ ! -s "$secrets/backup_public_key" ]; then
  if [ "$stage" = staging ]; then
    # good enough for test data; in production the private key must not be on the server
    docker run --rm --entrypoint age-keygen mirabrilla-backup >"$secrets/backup_private_key" 2>/dev/null
    docker run --rm --interactive --entrypoint age-keygen mirabrilla-backup -y <"$secrets/backup_private_key" >"$secrets/backup_public_key"
    echo "Created infra/$secrets/backup_public_key and backup_private_key"
  fi
fi

# ---------------------------------------------------------------- what is still missing?
value() { sed -n "s/^$1=//p" "${2:-$stage.env}" 2>/dev/null | tail -n 1; } # name, another file
echo
echo "Still to do for $stage:"
[ -n "$(value DOMAIN)" ] || note "DOMAIN in infra/$stage.env"
if [ "$stage" = production ]; then
  case $(value DOMAIN) in *example.com) note "DOMAIN in infra/production.env is still the example" ;; esac
  case $(value ADMIN_NETWORKS) in '' | *0.0.0.0/0* | *::/0*)
    note "ADMIN_NETWORKS in infra/production.env: everybody can open the sign-in page of the console. Write your own network there" ;;
  esac
  image=$(value SERVER_IMAGE)
  case $image in
    */*:*)
      small=$(echo "${image%:*}" | tr 'A-Z' 'a-z'):${image##*:}
      [ "$image" = "$small" ] || note "SERVER_IMAGE in infra/production.env: Docker knows only small letters. Write $small" ;;
    */*) note "SERVER_IMAGE in infra/production.env has no version. Write $image:1.0.0" ;;
    *) note "SERVER_IMAGE in infra/production.env: the version that GitHub has published, docs/DEPLOYMENT.md, section 6.2" ;;
  esac
  case $(value MAIL_FROM) in '' | *example.com*) note "MAIL_FROM in infra/production.env is still the example: no letter would arrive" ;; esac
  [ -n "$(value CHECK_PING_URL)" ] || note "CHECK_PING_URL in infra/production.env: nobody would tell you that the server is dead. docs/DEPLOYMENT.md, section 3.6"
  [ -s "$secrets/smtp_url" ] || note "infra/$secrets/smtp_url: smtps://user:password@mail.example.com"
  # the first letter to a parent has to say who we are
  for name in OPERATOR_NAME OPERATOR_ADDRESS OPERATOR_PHONE PRIVACY_EMAIL; do
    case $(value $name operator.env) in
      '') note "$name in infra/operator.env: docs/DEPLOYMENT.md, section 6.4" ;;
      [\"\']*) ;;
      *'#'*) note "$name in infra/operator.env needs quotes, everything behind the # is lost without them" ;;
    esac
  done
  case $(value STORE_PROVIDERS) in *apple*)
    for name in APPLE_TEAM_ID APPLE_APP_ID APPLE_API_ISSUER_ID APPLE_API_KEY_ID; do
      [ -n "$(value $name)" ] || note "$name in infra/production.env: docs/DEPLOYMENT.md, section 3.2"
    done
    [ -s "$secrets/apple_api_private_key" ] || note "infra/$secrets/apple_api_private_key: the .p8 file from App Store Connect" ;;
  esac
  case $(value STORE_PROVIDERS) in *google*)
    for name in GOOGLE_CERT_SHA256 GOOGLE_PUBSUB_AUDIENCE GOOGLE_PUBSUB_ACCOUNT; do
      [ -n "$(value $name)" ] || note "$name in infra/production.env: docs/DEPLOYMENT.md, section 3.3"
    done
    [ -s "$secrets/google_service_account" ] || note "infra/$secrets/google_service_account: the .json file from Google Cloud" ;;
  esac
  if [ ! -s "$secrets/backup_public_key" ]; then
    note "infra/$secrets/backup_public_key: see docs/DEPLOYMENT.md, section 3.5"
  elif grep -q AGE-SECRET-KEY "$secrets/backup_public_key"; then
    note "infra/$secrets/backup_public_key holds the PRIVATE key. Take it away from this machine, the public one is a single line that begins with age1"
  fi
  case $(value ATLAS_PROVIDER) in
    # its streets are not where the real ones are
    '' | synthetic) note "ATLAS_PROVIDER in infra/production.env is an invented town: dangerous together with the live map" ;;
    files) [ -n "$(value ATLAS_FILES_DIR)" ] || note "ATLAS_FILES_DIR in infra/production.env: the folder with the maps, /data/maps" ;;
  esac
fi
[ "$missing" = 1 ] || echo '  nothing, you can start it'
echo
echo "Save infra/$secrets in your password manager now. Without data_keys, lookup_key and password_peppers nobody can log in"
echo "after a restore, and no backup contains them."
