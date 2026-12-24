-- Background work.

-- One row per job. Only the process that gets the lease runs it.
CREATE TABLE jobs (
  name        TEXT PRIMARY KEY,
  next_run    BIGINT NOT NULL,
  lease_until BIGINT,
  last_run    BIGINT,
  last_ok     BOOLEAN,
  detail      TEXT
);

-- Mails that still have to be sent. Address and text are encrypted; rows disappear after sending.
CREATE TABLE mails (
  id         UUID PRIMARY KEY,
  sealed     TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  next_at    BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX mails_next_at ON mails (next_at);
