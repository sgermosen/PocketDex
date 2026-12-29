-- The people behind the operations console: accounts, sessions, and who did what.

CREATE TABLE staff (
  id             UUID PRIMARY KEY,
  -- the only place with an address of a colleague: everything else, the audit log too, keeps the id
  email_hash     TEXT NOT NULL UNIQUE,
  email_enc      TEXT NOT NULL,
  role           TEXT NOT NULL CHECK (role IN ('viewer', 'support', 'editor', 'owner')),
  password_hash  TEXT NOT NULL,
  -- a one-time password from an owner: it has to be replaced, and it ends by itself
  must_change    BOOLEAN NOT NULL DEFAULT TRUE,
  password_until BIGINT,
  -- secret of the linked authenticator app, and of the next one until its first code was right
  otp_enc        TEXT,
  otp_new_enc    TEXT,
  -- step of the newest code that was used: each code opens the door once
  otp_step       BIGINT NOT NULL DEFAULT 0,
  -- keyed hashes of the recovery codes that are left
  recovery       TEXT[] NOT NULL DEFAULT '{}',
  disabled       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     BIGINT NOT NULL,
  CHECK (must_change = (password_until IS NOT NULL))
);

CREATE TABLE staff_sessions (
  id         UUID PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  -- key for request signatures, encrypted
  secret_enc TEXT NOT NULL,
  staff_id   UUID NOT NULL REFERENCES staff ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE INDEX staff_sessions_staff ON staff_sessions (staff_id);

-- Who did what in the console. Kept for 24 months, see jobs/cleaning.ts.
CREATE TABLE audit (
  id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at       BIGINT NOT NULL,
  -- somebody of the team, or the name of whatever else did it, such as "command line"
  staff_id UUID REFERENCES staff,
  actor    TEXT,
  action   TEXT NOT NULL,
  target   TEXT,
  detail   JSONB,
  CHECK ((staff_id IS NULL) <> (actor IS NULL))
);
CREATE INDEX audit_staff ON audit (staff_id);

-- Append-only: what somebody did cannot be changed or hidden. Lines only disappear when they are too old.
CREATE FUNCTION audit_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('game.erase', TRUE) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'The audit log is append-only';
END $$;
CREATE TRIGGER audit_guard BEFORE UPDATE OR DELETE ON audit FOR EACH ROW EXECUTE FUNCTION audit_is_append_only();
CREATE TRIGGER audit_guard_truncate BEFORE TRUNCATE ON audit FOR EACH STATEMENT EXECUTE FUNCTION audit_is_append_only();
