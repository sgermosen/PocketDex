-- Two people lay a Brumigo each on a table, both nod, and for a child a grown-up of its family says yes. Then both
-- change hands in one moment, or nothing happens at all: services/trades.ts.
CREATE TABLE trades (
  id         UUID PRIMARY KEY,
  from_id    UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  to_id      UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  -- OfferedCreature, as it was when it was laid down: the only thing that the other side ever gets to see
  from_offer JSONB NOT NULL,
  to_offer   JSONB,
  -- uid -> species of everybody whom the second one has shown here. A nod names a uid, and after a Glow-Up the same uid
  -- is somebody else: it may not lie down here again
  to_shown   JSONB NOT NULL DEFAULT '{}',
  -- species that the first one wishes for. Nobody compares it with the answer
  wants      TEXT,
  from_nod   BOOLEAN NOT NULL,
  to_nod     BOOLEAN NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('open', 'answered', 'waitingParent', 'done', 'cancelled', 'expired')),
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  ended_at   BIGINT,
  -- local day of each side on which both changed hands: a few a day are enough
  from_day   DATE,
  to_day     DATE,
  CHECK (from_id <> to_id),
  CHECK ((ended_at IS NOT NULL) = (status IN ('done', 'cancelled', 'expired'))),
  CHECK (ended_at IS NOT NULL OR (status = 'open') = (to_offer IS NULL)),
  -- no grown-up is asked and nobody moves before both have shown somebody and nodded
  CONSTRAINT trades_two_nods CHECK (
    status NOT IN ('waitingParent', 'done') OR (to_offer IS NOT NULL AND from_nod AND to_nod)
  ),
  CHECK ((status = 'done') = (from_day IS NOT NULL) AND (status = 'done') = (to_day IS NOT NULL))
);
-- with those that are over: the list shows the last ones, and whoever deletes a player looks for all of them
CREATE INDEX trades_from ON trades (from_id, ended_at);
CREATE INDEX trades_to ON trades (to_id, ended_at);
CREATE INDEX trades_running ON trades (expires_at) WHERE ended_at IS NULL;
CREATE INDEX trades_ended ON trades (ended_at) WHERE ended_at IS NOT NULL;

-- A child sees no store and cannot ask for anything in it (charter E9), so nobody could ever ask about a purchase.
ALTER TABLE approvals
  DROP CONSTRAINT approvals_kind_check,
  ADD CONSTRAINT approvals_kind_check CHECK (kind IN ('friend', 'trade'));
