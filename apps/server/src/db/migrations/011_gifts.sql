-- A picture message, with a treat or without. The row per pair and day is the rule "one a day for each person", and
-- it makes a request harmless that arrives twice.
CREATE TABLE gifts (
  id         UUID PRIMARY KEY,
  from_id    UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  to_id      UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  emote      TEXT NOT NULL,
  -- list of Grant: one treat or nothing
  grants     JSONB NOT NULL,
  -- local day of the sender
  day        DATE NOT NULL,
  created_at BIGINT NOT NULL,
  opened_at  BIGINT,
  UNIQUE (from_id, to_id, day),
  CHECK (from_id <> to_id)
);
CREATE INDEX gifts_to ON gifts (to_id, opened_at);
CREATE INDEX gifts_opened_at ON gifts (opened_at) WHERE opened_at IS NOT NULL;
