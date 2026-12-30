-- What docs/ENGAGEMENT.md wants to know (E14): who sets out as two, who ends at the campfire, how far a minute in front of the
-- screen carries, and whether families still walk after six weeks. The older server goes on writing while this one starts, so
-- everything is new and has a value to begin with.

-- Outings that ended on this day: how many, how many of them at the campfire, how many begun by two. Only real ones, see
-- isRealOuting() in packages/core. "outings" counts every start, also five taps in a row.
ALTER TABLE player_days
  ADD COLUMN ended     INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN campfires INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN together  INTEGER NOT NULL DEFAULT 0;

-- Not used any more: a trade also reaches people who do not play, so it was written on their last day. Trades are counted in their
-- own table. A later version takes the column away, when no server is left that writes it.
UPDATE player_days SET trades = 0 WHERE trades <> 0;

ALTER TABLE metrics_days
  ADD COLUMN active_ms BIGINT  NOT NULL DEFAULT 0,
  ADD COLUMN ended     INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN campfires INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN together  INTEGER NOT NULL DEFAULT 0;

-- How families walk in the weeks after they have begun. All that began in the same week are one group, without any reference to
-- one of them. Kept for ever.
CREATE TABLE metrics_weeks (
  -- the Monday (UTC) of the week in which they began
  began      DATE NOT NULL,
  -- 1 to 12, in sevens of days from the day on which each family began
  week       SMALLINT NOT NULL,
  -- how many began, also when some have left since
  families   INTEGER NOT NULL,
  -- how many of them walked in this week, and how far
  walked     INTEGER NOT NULL,
  meters     BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (began, week)
);
