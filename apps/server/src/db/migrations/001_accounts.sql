-- Families, players, grown-ups' accounts, devices, sessions and everything that is needed to log in.
--
-- All times are epoch milliseconds given by the application, so that tests can move the clock.
-- There are no names of children, no birth dates, no addresses and no positions in this database.

CREATE TABLE families (
  id             UUID PRIMARY KEY,
  -- encrypted, because many people type their surname
  name_enc       TEXT NOT NULL,
  created_at     BIGINT NOT NULL,
  -- newest day on which anybody of the family used the app
  last_day       DATE NOT NULL,
  -- when the mail "your account will be deleted because nobody uses it" was sent
  warned_at      BIGINT,
  -- real-money store of this family: off until a grown-up switches it on
  purchases      BOOLEAN NOT NULL DEFAULT FALSE,
  cap_cents      INTEGER NOT NULL CHECK (cap_cents >= 0),
  -- a higher monthly cap waits here for 24 hours
  next_cap_cents INTEGER,
  next_cap_at    BIGINT
);
CREATE INDEX families_last_day ON families (last_day);
CREATE INDEX families_created_at ON families (created_at);

CREATE TABLE players (
  id           UUID PRIMARY KEY,
  family_id    UUID NOT NULL REFERENCES families ON DELETE CASCADE,
  role         TEXT NOT NULL CHECK (role IN ('adult', 'kid')),
  friend_code  TEXT NOT NULL UNIQUE,
  -- PlayerState of @game/core. Only services/players.ts writes it, always together with rev and the ledger
  state        JSONB NOT NULL,
  rev          INTEGER NOT NULL DEFAULT 1,
  -- clock and time budget, see services/guard.ts
  guard        JSONB NOT NULL,
  -- live configuration that the phone has seen
  live_version INTEGER NOT NULL DEFAULT 0,
  created_at   BIGINT NOT NULL,
  last_day     DATE,
  imported_at  BIGINT,
  suspended    BOOLEAN NOT NULL DEFAULT FALSE,
  -- copies for lists and searches, kept in step by the database itself
  nickname     TEXT GENERATED ALWAYS AS (state -> 'profile' ->> 'nickname') STORED,
  age_band     TEXT GENERATED ALWAYS AS (state -> 'profile' ->> 'ageBand') STORED,
  avatar       JSONB GENERATED ALWAYS AS (state -> 'profile' -> 'avatar') STORED,
  level        INTEGER GENERATED ALWAYS AS ((state ->> 'level')::INTEGER) STORED
);
CREATE INDEX players_family ON players (family_id);
CREATE INDEX players_nickname ON players (nickname);

-- One row per grown-up who can log in. Children have none.
CREATE TABLE accounts (
  player_id     UUID PRIMARY KEY REFERENCES players ON DELETE CASCADE,
  email_hash    TEXT NOT NULL UNIQUE,
  email_enc     TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  verified_at   BIGINT,
  -- acceptance of the terms at registration
  terms_at      BIGINT NOT NULL,
  -- set while the account waits for its deletion
  delete_after  BIGINT,
  created_at    BIGINT NOT NULL
);
CREATE INDEX accounts_delete_after ON accounts (delete_after) WHERE delete_after IS NOT NULL;

-- Which text a grown-up accepted for which child, and when.
CREATE TABLE consents (
  player_id UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  version   TEXT NOT NULL,
  given_by  UUID REFERENCES players ON DELETE SET NULL,
  at        BIGINT NOT NULL,
  PRIMARY KEY (player_id, version)
);

-- id is a random number that the app draws at installation, not a hardware id.
CREATE TABLE devices (
  id          TEXT PRIMARY KEY,
  platform    TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  trust       TEXT NOT NULL CHECK (trust IN ('verified', 'basic')),
  key_id      TEXT,
  public_key  TEXT,
  counter     BIGINT,
  attested_at BIGINT,
  -- sensitive requests that came without a valid proof
  failures    INTEGER NOT NULL DEFAULT 0,
  created_at  BIGINT NOT NULL,
  last_day    DATE NOT NULL
);

CREATE TABLE sessions (
  id         UUID PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  -- key for request signatures, encrypted
  secret_enc TEXT NOT NULL,
  player_id  UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  device_id  TEXT NOT NULL REFERENCES devices ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  last_day   DATE NOT NULL,
  UNIQUE (player_id, device_id)
);
CREATE INDEX sessions_device ON sessions (device_id);
CREATE INDEX sessions_expires_at ON sessions (expires_at);

-- Short-lived rows without value after a crash: not written to the log, not part of backups.
CREATE UNLOGGED TABLE challenges (
  hash       TEXT PRIMARY KEY,
  device_id  TEXT NOT NULL,
  difficulty SMALLINT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE INDEX challenges_expires_at ON challenges (expires_at);

CREATE UNLOGGED TABLE nonces (
  session_id UUID NOT NULL,
  nonce      TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (session_id, nonce)
);
CREATE INDEX nonces_expires_at ON nonces (expires_at);

-- Attempts at logins, codes and mails, counted for all server processes together.
CREATE UNLOGGED TABLE attempts (
  key      TEXT PRIMARY KEY,
  count    INTEGER NOT NULL,
  reset_at BIGINT NOT NULL
);
CREATE INDEX attempts_reset_at ON attempts (reset_at);

CREATE TABLE pair_codes (
  code_hash  TEXT PRIMARY KEY,
  -- kid: the child's phone logs in as player_id. adult: a new grown-up joins family_id
  kind       TEXT NOT NULL CHECK (kind IN ('kid', 'adult')),
  family_id  UUID NOT NULL REFERENCES families ON DELETE CASCADE,
  player_id  UUID REFERENCES players ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  CHECK ((kind = 'kid') = (player_id IS NOT NULL))
);
CREATE INDEX pair_codes_family ON pair_codes (family_id);

CREATE TABLE email_tokens (
  token_hash TEXT PRIMARY KEY,
  purpose    TEXT NOT NULL CHECK (purpose IN ('verify', 'reset')),
  player_id  UUID NOT NULL REFERENCES accounts ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE INDEX email_tokens_player ON email_tokens (player_id);
