-- An address that nobody confirms is forgotten after 14 days, and the letter to it says so: services/farewell.ts.

-- When the last letter with a link was sent to an address that is not confirmed. Empty for a confirmed one.
ALTER TABLE accounts ADD COLUMN verify_sent_at BIGINT;
UPDATE accounts SET verify_sent_at = created_at WHERE verified_at IS NULL;
CREATE INDEX accounts_unconfirmed ON accounts (verify_sent_at) WHERE verified_at IS NULL;
