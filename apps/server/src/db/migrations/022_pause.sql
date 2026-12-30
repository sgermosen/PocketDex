-- Since when and why somebody is paused, a pause for a whole family, and what is left of a friendship that has ended.

-- `suspended` stays the only switch. Whoever is paused at this moment was never told why, and so nobody knows a reason.
ALTER TABLE players
  ADD COLUMN paused_at BIGINT,
  -- PauseReason of @game/core
  ADD COLUMN paused_why TEXT CHECK (paused_why IN ('robot', 'app', 'receipt', 'contact', 'takenOver', 'danger')),
  -- paused together with the whole family. Whoever was paused alone before stays so when the family plays again
  ADD COLUMN paused_with_family BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE players SET paused_at = (extract(epoch FROM now()) * 1000)::BIGINT WHERE suspended;
CREATE INDEX players_paused ON players (paused_at) WHERE suspended;

-- Who was friends with whom, and who has ended it. Only ids. Whoever has bothered a child ends the friendship first, and
-- then a parent writes to us: without this line nobody could find out any more who it was. Only the support team reads it,
-- for 90 days, and it goes with either of the two players. The id is the one that the friendship had.
CREATE TABLE ended_friendships (
  id       UUID PRIMARY KEY,
  a_id     UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  b_id     UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  since    BIGINT NOT NULL,
  ended_at BIGINT NOT NULL,
  -- one of the two, or a grown-up for an own child
  ended_by UUID REFERENCES players ON DELETE SET NULL
);
CREATE INDEX ended_friendships_a ON ended_friendships (a_id);
CREATE INDEX ended_friendships_b ON ended_friendships (b_id);
CREATE INDEX ended_friendships_ended_by ON ended_friendships (ended_by);
CREATE INDEX ended_friendships_ended_at ON ended_friendships (ended_at);
