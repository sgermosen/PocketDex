-- What a parent decides with nothing but a mail program: taking back the yes for a child, and leaving. The links are
-- made and read in services/accounts.ts, the second letter is sent by services/consents.ts.

-- When the second letter went out: a day after the yes, it asks whether that was really the parent. Empty until then.
ALTER TABLE consents ADD COLUMN told_at BIGINT;
CREATE INDEX consents_not_told ON consents (at) WHERE told_at IS NULL;

-- A link belongs to the grown-up who got the letter. This is the child it speaks of.
ALTER TABLE email_tokens ADD COLUMN about UUID REFERENCES players ON DELETE CASCADE;
CREATE INDEX email_tokens_about ON email_tokens (about) WHERE about IS NOT NULL;

ALTER TABLE email_tokens DROP CONSTRAINT email_tokens_purpose_check;
ALTER TABLE email_tokens ADD CONSTRAINT email_tokens_purpose_check
  CHECK (purpose IN ('verify', 'reset', 'consent', 'leave'));
ALTER TABLE email_tokens ADD CONSTRAINT email_tokens_about_check CHECK ((purpose = 'consent') = (about IS NOT NULL));
