# syntax=docker/dockerfile:1
# The game server with the operations console: one process, user "node", nothing written outside /data and /tmp.
#
#   docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .
#
# In a network that inspects TLS add: --secret id=ca_bundle,src=ca.pem --build-arg HTTPS_PROXY=http://...
# Neither of them ends up in the image. (Only a build record, --provenance, would name the proxy.)

# ---------------------------------------------------------------- build console and server
# Runs on the processor of the building machine, whatever the image is for: the result is the same for all.
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
# The npm packages are inside the bundle, so the list of ingredients (--sbom) has to look at this stage as well.
ARG BUILDKIT_SBOM_SCAN_STAGE=true
WORKDIR /app
COPY --parents package.json package-lock.json apps/*/package.json packages/*/package.json ./
RUN --mount=type=secret,id=ca_bundle,required=false --mount=type=cache,target=/root/.npm \
    if [ -s /run/secrets/ca_bundle ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca_bundle; fi; \
    npm ci --workspace=@game/server --workspace=@game/admin --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY . .
# Models and sounds are optional: without `npm run assets` before the build the folder is empty.
# The console checks their signature with the public half of the key (`game keys` makes a pair).
ARG ASSET_PUBLIC_KEY=
RUN VITE_ASSET_KEY=$ASSET_PUBLIC_KEY npm run build && mkdir -p build/assets

# ---------------------------------------------------------------- Node without npm and yarn: smaller, fewer security alarms
# Nothing runs here on the processor of the image, so an Intel machine can build for ARM without pretending to be one.
FROM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS node
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS slim
COPY --from=node / /image
RUN cd /image \
 && rm -rf opt/yarn-* usr/local/lib/node_modules usr/local/include usr/local/share \
      usr/local/bin/npm usr/local/bin/npx usr/local/bin/corepack usr/local/bin/yarn usr/local/bin/yarnpkg \
 && install -d -o node -g node data

# ---------------------------------------------------------------- the image
FROM scratch
COPY --from=slim /image /
WORKDIR /app
COPY --from=build /app/package.json /app/brand.json /app/LICENSE ./
COPY --from=build /app/build/assets build/assets
COPY --from=build /app/apps/admin/dist apps/admin/dist
COPY --from=build /app/apps/server/dist apps/server/dist
COPY --chmod=0755 infra/docker/game.sh /usr/local/bin/game

USER node
ENV PATH=/usr/local/bin:/usr/bin:/bin NODE_ENV=production DATA_DIR=/data
EXPOSE 8787
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --start-interval=1s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8787/healthz"]
ENTRYPOINT ["game"]
CMD ["start"]

# last, because they change with every build
ARG VERSION=dev REVISION=unknown CREATED=unknown
ENV npm_package_version=$VERSION
LABEL org.opencontainers.image.title="Mirabrilla server" \
      org.opencontainers.image.description="Game server and operations console of a family walking game" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version=$VERSION \
      org.opencontainers.image.revision=$REVISION \
      org.opencontainers.image.created=$CREATED
