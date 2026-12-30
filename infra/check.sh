#!/bin/sh
# Is this server well? One line per problem, and code 1 when there is any. Let the machine run it every five minutes:
#
#   */5 * * * * sh /srv/mirabrilla/infra/check.sh >/dev/null 2>&1
#
# Set CHECK_PING_URL in the .env file: the script calls it only when everything is fine. A dead man's switch such as
# healthchecks.io or your own Uptime Kuma writes to you when the call stays away, so you also hear about a dead machine.
#
#   sh infra/check.sh            production
#   sh infra/check.sh staging
set -u
cd "$(dirname "$0")" || exit 2
stage=${1:-production}
[ -f "$stage.env" ] || { echo "There is no infra/$stage.env" >&2; exit 2; }
value() { sed -n "s/^$1=//p" "$stage.env" | tail -n 1; }
compose() { sh stack.sh "$stage" "$@"; }
problems=0
problem() { echo "PROBLEM  $1"; problems=$((problems + 1)); }

# ---------------------------------------------------------------- containers. "backup" is unhealthy when it is late
running=$(compose ps --format '{{.Service}} {{.Health}}')
for service in $(compose config --services); do
  echo "$running" | grep -qx "$service healthy" || problem "container $service is not healthy: sh infra/stack.sh $stage logs --tail 50 $service"
done

# ---------------------------------------------------------------- from outside, the way the phones go
domain=$(value DOMAIN)
site=$(value SITE_ADDRESS)
case $site in
  http://*) url=$site:$(value HTTP_PORT) ;;
  *) url=https://$domain:$(value HTTPS_PORT) ;;
esac
url=${url%:}
curl --fail --silent --show-error --max-time 10 --output /dev/null "$url/healthz" || problem "$url/healthz does not answer"
# without models everything else looks well, and families stand among eggs. An image for staging may be built without them
if [ "$stage" = production ] && curl --fail --silent --max-time 10 "$url/v1/assets/manifest" | grep -q '"keyId":"none"'; then
  problem 'the server has no models: the image was built without them'
fi
case $url in
  https://*)
    echo | openssl s_client -connect "${url#https://}$([ -n "$(value HTTPS_PORT)" ] || echo :443)" -servername "$domain" 2>/dev/null |
      openssl x509 -noout -checkend $((10 * 86400)) >/dev/null 2>&1 || problem 'the certificate ends in less than 10 days'
    ;;
esac

# ---------------------------------------------------------------- maps. Without them every new family gets a meadow without streets
# the server knows best what it reads: in the .env file the word may stand in quotes, or a remark behind it
server=$(echo "$running" | sed -n 's/^\(server[^ ]*\) healthy$/\1/p' | head -n 1)
if [ -n "$server" ]; then
  compose exec -T "$server" sh -c '[ "$ATLAS_PROVIDER" != files ] || find "$ATLAS_FILES_DIR/12" -name "*.json*" 2>/dev/null | grep -q .' >/dev/null ||
    problem "the folder with the maps is empty (ATLAS_FILES_DIR=$(value ATLAS_FILES_DIR)): docs/DEPLOYMENT.md, section 2.5"
fi

# ---------------------------------------------------------------- the machine
full=$(df -P . | awk 'NR == 2 { print $5 + 0 }')
[ "$full" -lt 85 ] || problem "the disk is $full % full"

[ "$problems" = 0 ] || exit 1
echo 'All well'
ping=$(value CHECK_PING_URL)
[ -z "$ping" ] || curl --fail --silent --max-time 10 --output /dev/null "$ping" || exit 1
