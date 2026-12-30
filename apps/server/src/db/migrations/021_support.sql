-- What the support team does for one player: large gifts wait here for a second person, and a suspicion can be settled.

-- The row goes with the decision. What it was, and who decided, stands in the audit log.
CREATE TABLE pending_grants (
  id           UUID PRIMARY KEY,
  player_id    UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES staff,
  -- list of Grant of @game/core
  grants       JSONB NOT NULL,
  reason       TEXT NOT NULL,
  created_at   BIGINT NOT NULL
);
CREATE INDEX pending_grants_player ON pending_grants (player_id);

-- what somebody of the team did with one player or one order
CREATE INDEX audit_target ON audit (target, at) WHERE target IS NOT NULL;
-- the list of players, newest first
CREATE INDEX players_created_at ON players (created_at, id);

-- somebody has looked at the signals until then and found them harmless: only younger ones count
ALTER TABLE players ADD COLUMN risk_cleared_at BIGINT;
