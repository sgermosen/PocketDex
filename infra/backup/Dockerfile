# syntax=docker/dockerfile:1
# Backup tool: pg_dump of the same version as the database, plus age (https://age-encryption.org) for encryption.
#   docker build -t mirabrilla-backup infra/backup

FROM golang:1.27-alpine3.25@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS age
# Go checks the source against the public checksum database. The secret is only for networks that inspect TLS.
RUN --mount=type=secret,id=ca_bundle,required=false \
    if [ -s /run/secrets/ca_bundle ]; then export SSL_CERT_FILE=/run/secrets/ca_bundle; fi; \
    CGO_ENABLED=0 go install -trimpath -ldflags='-s -w' \
      filippo.io/age/cmd/age@v1.4.0 filippo.io/age/cmd/age-keygen@v1.4.0

# Keep the version equal to the "db" service in the compose files: pg_dump must not be older than the database.
FROM postgres:19.0-alpine3.25@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8
COPY --from=age /go/bin/age /go/bin/age-keygen /usr/local/bin/
COPY --chmod=0755 backup.sh /usr/local/bin/backup
COPY fingerprint.sql /usr/local/share/backup/fingerprint.sql
# Everything runs as user "postgres", so the tool that changes users is not needed.
RUN rm /usr/local/bin/gosu && install -d -o postgres -g postgres /backups
USER postgres
ENV PGHOST=db PGUSER=mirabrilla PGDATABASE=mirabrilla
HEALTHCHECK --interval=5m --timeout=10s --start-period=10m --start-interval=15s CMD ["backup", "check"]
STOPSIGNAL SIGTERM
ENTRYPOINT ["backup"]
CMD ["loop"]
