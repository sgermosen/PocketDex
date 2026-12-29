-- Friends in other families, and the questions that only a grown-up may answer.

-- One row for each pair, a_id < b_id. said: this player wants it. ok: a grown-up on this side agrees; a grown-up is
-- the own grown-up. They are friends when all four are there, and the database itself refuses a "since" without them.
CREATE TABLE friendships (
  id         UUID PRIMARY KEY,
  a_id       UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  b_id       UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  a_said_at  BIGINT,
  a_ok_at    BIGINT,
  a_ok_by    UUID REFERENCES players ON DELETE SET NULL,
  b_said_at  BIGINT,
  b_ok_at    BIGINT,
  b_ok_by    UUID REFERENCES players ON DELETE SET NULL,
  created_at BIGINT NOT NULL,
  since      BIGINT,
  UNIQUE (a_id, b_id),
  CHECK (a_id < b_id),
  CONSTRAINT friendships_four_yes CHECK (
    (since IS NOT NULL) =
    (a_said_at IS NOT NULL AND a_ok_at IS NOT NULL AND b_said_at IS NOT NULL AND b_ok_at IS NOT NULL)
  )
);
CREATE INDEX friendships_b ON friendships (b_id);
-- a grown-up who leaves the family takes the own name along, the yes stays
CREATE INDEX friendships_a_ok_by ON friendships (a_ok_by);
CREATE INDEX friendships_b_ok_by ON friendships (b_ok_by);

-- subject: the friendship or the trade that waits for the answer. Without a foreign key, because every kind has a
-- table of its own; a question whose subject is gone is not shown and disappears with the next cleaning.
CREATE TABLE approvals (
  id          UUID PRIMARY KEY,
  family_id   UUID NOT NULL REFERENCES families ON DELETE CASCADE,
  kid_id      UUID NOT NULL REFERENCES players ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('friend', 'trade', 'purchase')),
  subject     UUID NOT NULL,
  created_at  BIGINT NOT NULL,
  answered_at BIGINT,
  answer      BOOLEAN,
  answered_by UUID REFERENCES players ON DELETE SET NULL,
  UNIQUE (kind, subject, family_id),
  CHECK ((answered_at IS NULL) = (answer IS NULL))
);
CREATE INDEX approvals_open ON approvals (family_id) WHERE answered_at IS NULL;
CREATE INDEX approvals_kid ON approvals (kid_id);
CREATE INDEX approvals_answered_by ON approvals (answered_by);

-- Last day on which this grown-up got a mail about a question. One a day is enough.
ALTER TABLE accounts ADD COLUMN asked_on DATE;
