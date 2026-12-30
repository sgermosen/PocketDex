-- Public places where nobody waits: a nest, a building site, a bank that has broken away. Somebody of the team writes them down with
-- "game quiet add". Never the place of a family, and nowhere stands who has told us.
CREATE TABLE quiet_places (
  id         UUID PRIMARY KEY,
  lat        DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -85 AND 85),
  lng        DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  radius_m   INTEGER NOT NULL CHECK (radius_m BETWEEN 10 AND 300),
  why        TEXT NOT NULL,
  -- the last day in UTC on which the place is left out
  until      DATE NOT NULL,
  created_at BIGINT NOT NULL
);
