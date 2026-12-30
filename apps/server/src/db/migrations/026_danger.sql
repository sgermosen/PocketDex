-- The export of a family keeps silent about some things for as long as the log has a line about a danger in it, also when
-- the player whom the line is about has left: services/export.ts asks for it by the family.
CREATE INDEX audit_danger ON audit ((detail ->> 'family')) WHERE detail ->> 'why' = 'danger';
