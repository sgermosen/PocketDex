-- How long something stays: jobs/cleaning.ts and services/consents.ts keep what the privacy notice promises.

-- After 90 days a row of the ledger says the day and no longer the minute at which a child was playing. Its time is then
-- noon UTC of that day, so whatever is at noon to the millisecond has been done.
CREATE INDEX ledger_exact ON ledger (at) WHERE at % 86400000 <> 43200000;

-- Append-only, with two exceptions that a transaction has to ask for: rows disappear together with their player, and a row
-- forgets its hour. All the rest of that row has to stay as it was, also what a later file adds to it.
CREATE OR REPLACE FUNCTION ledger_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('game.erase', TRUE) = 'on' THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND current_setting('game.forget_hours', TRUE) = 'on' THEN
    OLD.at := OLD.at / 86400000 * 86400000 + 43200000;
    IF NEW IS NOT DISTINCT FROM OLD THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'The ledger is append-only';
END $$;

-- That a grown-up said yes can still be shown when the child has gone. Nothing in it says anything about the child.
CREATE TABLE consent_proofs (
  id       UUID PRIMARY KEY,
  -- keyed hash of the address: it answers whoever writes to us from there, and nobody can read it back
  who      TEXT NOT NULL,
  -- which text, when somebody said yes to it, and when that yes ended
  version  TEXT NOT NULL,
  at       BIGINT NOT NULL,
  ended_at BIGINT NOT NULL,
  -- FALSE: somebody else had said it and has left the family. This one was still there at the end
  own      BOOLEAN NOT NULL
);
CREATE INDEX consent_proofs_who ON consent_proofs (who);
CREATE INDEX consent_proofs_ended_at ON consent_proofs (ended_at);

-- Whoever is erased disappears from these rows. Without an index the database reads all of them, once for each account.
CREATE INDEX orders_ordered_by ON orders (ordered_by);
CREATE INDEX consents_given_by ON consents (given_by);
