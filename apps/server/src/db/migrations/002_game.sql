-- What happens to a player: applied commands, seeds, the ledger, numbers per day and live changes.

-- Makes retries harmless. Rows live a little longer than the oldest command that is still accepted.
CREATE TABLE command_ids (
  player_id UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  id        TEXT NOT NULL,
  -- NULL when the command worked, otherwise its GameErrorCode
  error     TEXT,
  at        BIGINT NOT NULL,
  PRIMARY KEY (player_id, id)
);
CREATE INDEX command_ids_at ON command_ids (at);

-- Seed per family and local day. Decides who waits where; the place itself is unknown to the server.
CREATE TABLE family_seeds (
  family_id UUID NOT NULL REFERENCES families ON DELETE CASCADE,
  day       DATE NOT NULL,
  seed      BIGINT NOT NULL,
  PRIMARY KEY (family_id, day)
);
CREATE INDEX family_seeds_day ON family_seeds (day);

-- Everything that enters or leaves a player: one row per currency and reason for each request.
-- currency: buttons, thread, pot, item:<id>, cosmetic:<id>, creature:<species id>, seed:<species id>
CREATE TABLE ledger (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  at        BIGINT NOT NULL,
  currency  TEXT NOT NULL,
  delta     INTEGER NOT NULL CHECK (delta <> 0),
  reason    TEXT NOT NULL
);
CREATE INDEX ledger_player ON ledger (player_id, id);

-- Append-only: rows never change and disappear only together with their player, when a family is erased.
CREATE FUNCTION ledger_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('game.erase', TRUE) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'The ledger is append-only';
END $$;
CREATE TRIGGER ledger_guard BEFORE UPDATE OR DELETE ON ledger FOR EACH ROW EXECUTE FUNCTION ledger_is_append_only();
CREATE TRIGGER ledger_guard_truncate BEFORE TRUNCATE ON ledger FOR EACH STATEMENT EXECUTE FUNCTION ledger_is_append_only();

-- {"a": 1} + {"a": 2, "b": 1} = {"a": 3, "b": 1}
CREATE FUNCTION add_counts(a JSONB, b JSONB) RETURNS JSONB LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(jsonb_object_agg(key, total), '{}')
  FROM (SELECT key, sum(value::BIGINT) AS total
        FROM (SELECT * FROM jsonb_each_text(a) UNION ALL SELECT * FROM jsonb_each_text(b)) AS both_sides
        GROUP BY key) AS sums
$$;

-- Numbers of one player on one local day, for the family report and the metrics.
CREATE TABLE player_days (
  player_id UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  day       DATE NOT NULL,
  meters    INTEGER NOT NULL DEFAULT 0,
  active_ms BIGINT NOT NULL DEFAULT 0,
  purified  INTEGER NOT NULL DEFAULT 0,
  talks     INTEGER NOT NULL DEFAULT 0,
  outings   INTEGER NOT NULL DEFAULT 0,
  trades    INTEGER NOT NULL DEFAULT 0,
  -- species id -> how often it was met on this day
  species   JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (player_id, day)
);
CREATE INDEX player_days_day ON player_days (day);

-- The same for everybody together, without any reference to a person. Kept for ever.
CREATE TABLE metrics_days (
  day               DATE PRIMARY KEY,
  active_players    INTEGER NOT NULL DEFAULT 0,
  active_families   INTEGER NOT NULL DEFAULT 0,
  -- families where a grown-up and a child played on this day
  together_families INTEGER NOT NULL DEFAULT 0,
  new_families      INTEGER NOT NULL DEFAULT 0,
  meters            BIGINT NOT NULL DEFAULT 0,
  purified          INTEGER NOT NULL DEFAULT 0,
  talks             INTEGER NOT NULL DEFAULT 0,
  trades            INTEGER NOT NULL DEFAULT 0,
  revenue_cents     INTEGER NOT NULL DEFAULT 0,
  species           JSONB NOT NULL DEFAULT '{}',
  updated_at        BIGINT NOT NULL
);

-- Things that an honest app never does. Input for the risk score; they never block anybody by themselves.
CREATE TABLE signals (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  at        BIGINT NOT NULL,
  rule      TEXT NOT NULL,
  points    INTEGER NOT NULL,
  detail    TEXT NOT NULL
);
CREATE INDEX signals_player ON signals (player_id, at);
CREATE INDEX signals_at ON signals (at);

-- Every saved version of the live configuration. The highest version counts.
CREATE TABLE live_config (
  version  INTEGER PRIMARY KEY,
  config   JSONB NOT NULL,
  saved_at BIGINT NOT NULL,
  saved_by TEXT NOT NULL
);
