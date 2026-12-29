-- An address that nobody confirms is forgotten after 14 days, and the letter to it says so: services/farewell.ts.

-- When the last letter with a link was sent to an address that is not confirmed. Not set for a confirmed one.
ALTER TABLE accounts ADD COLUMN verify_sent_at BIGINT;
UPDATE accounts SET verify_sent_at = created_at WHERE verified_at IS NULL;

-- The version before this one goes on for some seconds and does not write the new column: then the first letter counts.
CREATE INDEX accounts_unconfirmed ON accounts (COALESCE(verify_sent_at, created_at)) WHERE verified_at IS NULL;
