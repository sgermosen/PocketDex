-- After any pause the export of a family leaves out the same things, so that nobody can tell from it what the reason was.
-- Every line of the log about a pause holds the family, and services/export.ts asks for it by that.
CREATE INDEX audit_pauses ON audit ((detail ->> 'family')) WHERE detail ->> 'family' IS NOT NULL;
DROP INDEX audit_danger;
