-- Family store. Orders outlive a deleted family without any link to it, because tax law wants receipts to be kept.

CREATE TABLE orders (
  id             UUID PRIMARY KEY,
  family_id      UUID REFERENCES families ON DELETE SET NULL,
  -- who gets the content, and which grown-up ordered it
  player_id      UUID REFERENCES players ON DELETE SET NULL,
  ordered_by     UUID REFERENCES players ON DELETE SET NULL,
  offer_id       TEXT NOT NULL,
  -- the offer as it was shown, so that a later change of the shop cannot change what was bought
  offer          JSONB NOT NULL,
  price_cents    INTEGER NOT NULL CHECK (price_cents > 0),
  provider       TEXT NOT NULL CHECK (provider IN ('apple', 'google', 'sandbox')),
  status         TEXT NOT NULL CHECK (status IN ('created', 'paid', 'granted', 'refunded', 'failed', 'expired')),
  transaction_id TEXT,
  environment    TEXT CHECK (environment IN ('production', 'sandbox')),
  receipt_enc    TEXT,
  created_at     BIGINT NOT NULL,
  paid_at        BIGINT,
  granted_at     BIGINT,
  refunded_at    BIGINT,
  -- when the store was told that the content was delivered
  finished_at    BIGINT,
  -- last reason of a refusal, for the support team
  note           TEXT,
  CHECK (status NOT IN ('paid', 'granted', 'refunded') OR transaction_id IS NOT NULL)
);
-- one payment, one order: the last line of defence against replayed receipts
CREATE UNIQUE INDEX orders_transaction ON orders (provider, transaction_id) WHERE transaction_id IS NOT NULL;
CREATE INDEX orders_family ON orders (family_id, created_at);
CREATE INDEX orders_player ON orders (player_id);
CREATE INDEX orders_created_at ON orders (created_at);
CREATE INDEX orders_unfinished ON orders (status, created_at) WHERE status IN ('created', 'paid') OR (status = 'granted' AND finished_at IS NULL);
