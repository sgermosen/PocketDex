-- Runs in the restored database, see forget() in backup.sh. The table "here" holds everybody who is in the live
-- database, with the day on which the account is going to be deleted.
WITH changed AS (
  UPDATE accounts a SET delete_after = h.delete_after
    FROM here h
   WHERE h.player_id = a.player_id AND a.delete_after IS DISTINCT FROM h.delete_after
  RETURNING 1)
SELECT count(*) AS marks FROM changed \gset

-- Their time is over: the server's own job "deletions" erases them within an hour, and their families.
WITH gone AS (
  UPDATE accounts a SET delete_after = 0
   WHERE NOT EXISTS (SELECT 1 FROM here h WHERE h.player_id = a.player_id)
  RETURNING 1)
SELECT count(*) AS adults FROM gone \gset

-- Children have no account. Their place is deleted at once, as in the app (services/farewell.ts).
SELECT set_config('game.erase', 'on', TRUE) \g /dev/null
WITH gone AS (
  DELETE FROM players p
   WHERE p.role = 'kid' AND NOT EXISTS (SELECT 1 FROM here h WHERE h.player_id = p.id)
  RETURNING 1)
SELECT count(*) AS kids FROM gone \gset

SELECT count(*) AS everybody FROM here \gset
\echo The live database has :everybody players. Since the backup :adults grown-ups and :kids children have left,
\echo and :marks accounts were marked for deletion or kept after all.
