-- Runs in the restored database, see forget() in backup.sh. The tables "here…" hold what the live database knows:
-- "here" everybody who is in it, with the day on which the account is going to be deleted, what is known about the mail
-- address, the password and the pause. Every number is counted by the statement that changes something, so it is the same
-- whether the whole is kept or rolled back. Nothing but numbers is ever printed.
WITH changed AS (
  UPDATE accounts a SET delete_after = h.delete_after
    FROM here h
   WHERE h.player_id = a.player_id AND a.delete_after IS DISTINCT FROM h.delete_after
  RETURNING 1)
SELECT count(*) AS marks FROM changed \gset

-- Otherwise the job "unconfirmed" would forget families who have opened the link since the backup.
WITH changed AS (
  UPDATE accounts a SET verified_at = h.verified_at, verify_sent_at = h.verify_sent_at
    FROM here h
   WHERE h.player_id = a.player_id
     AND (a.verified_at, a.verify_sent_at) IS DISTINCT FROM (h.verified_at, h.verify_sent_at)
  RETURNING a.verified_at)
SELECT count(verified_at) AS confirmed FROM changed \gset

-- Their time is over: the server's own job "deletions" erases them within an hour, and their families. The 0 also says
-- that they have had their letter, or were told that we do not write again.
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

-- A pause (services/pauses.ts), in both directions: one that has ended since the backup ends here, too.
WITH changed AS (
  UPDATE players p SET suspended = h.suspended, paused_at = h.paused_at, paused_why = h.paused_why,
                       paused_with_family = h.paused_with_family
    FROM here h
   WHERE h.player_id = p.id
     AND (p.suspended, p.paused_at, p.paused_why, p.paused_with_family)
         IS DISTINCT FROM (h.suspended, h.paused_at, h.paused_why, h.paused_with_family)
  RETURNING p.suspended)
SELECT count(*) FILTER (WHERE suspended) AS paused, count(*) FILTER (WHERE NOT suspended) AS playing FROM changed \gset

-- Who has decided it and why. The export of a family keeps silent for as long as there is a line about a danger
-- (services/export.ts): without it, it would tell who has cut a contact. The live database may have given the number of a
-- line to another one, and whoever came into the team after the backup is not known here.
INSERT INTO audit (at, staff_id, actor, action, target, detail)
SELECT h.at, s.id, CASE WHEN s.id IS NULL THEN COALESCE(h.actor, 'a newer colleague') END, h.action, h.target, h.detail
  FROM here_log h LEFT JOIN staff s ON s.id = h.staff_id
 WHERE NOT EXISTS (SELECT 1 FROM audit a
                    WHERE a.target = h.target AND a.at = h.at AND a.action = h.action)
 ORDER BY h.id;

-- Every phone that is not logged in there any more: the one that was stolen, those that began with an old password, and
-- those of a child when a stranger was in the family. A child has no password, nothing but its sessions shows it.
WITH gone AS (
  DELETE FROM sessions s WHERE NOT EXISTS (SELECT 1 FROM here_phones l WHERE l.id = s.id)
  RETURNING 1)
SELECT count(*) AS phones FROM gone \gset

-- A code for another phone, and a link in a letter, work once. Those that were used or taken back since the backup would
-- open the door a second time: with a code a grown-up who is paused comes in again as somebody who is not.
WITH phone AS (
  DELETE FROM pair_codes c WHERE NOT EXISTS (SELECT 1 FROM here_codes l WHERE l.hash = c.code_hash) RETURNING 1),
letter AS (
  DELETE FROM email_tokens e WHERE NOT EXISTS (SELECT 1 FROM here_codes l WHERE l.hash = e.token_hash) RETURNING 1)
SELECT (SELECT count(*) FROM phone) + (SELECT count(*) FROM letter) AS codes \gset

-- An empty one fits to no password: only the mailbox opens this door.
WITH changed AS (
  UPDATE accounts a SET password_hash = h.password_hash
    FROM here h
   WHERE h.player_id = a.player_id AND a.password_hash <> h.password_hash
  RETURNING 1)
SELECT count(*) AS passwords FROM changed \gset

-- Friendships that have ended, and requests that were taken back or got a no. Not those of somebody who has left: they go
-- with the player.
WITH gone AS (
  DELETE FROM friendships f
   WHERE NOT EXISTS (SELECT 1 FROM here_friendships l WHERE l.id = f.id)
     AND EXISTS (SELECT 1 FROM here h WHERE h.player_id = f.a_id)
     AND EXISTS (SELECT 1 FROM here h WHERE h.player_id = f.b_id)
  RETURNING since)
SELECT count(since) AS friendships, count(*) - count(since) AS requests FROM gone \gset

-- For the support team: who it was. The players of a newer line may not be in this backup.
INSERT INTO ended_friendships (id, a_id, b_id, since, ended_at, ended_by)
SELECT h.id, a.id, b.id, h.since, h.ended_at, w.id
  FROM here_ended h JOIN players a ON a.id = h.a_id JOIN players b ON b.id = h.b_id LEFT JOIN players w ON w.id = h.ended_by
    ON CONFLICT (id) DO NOTHING;

-- What goes with a friendship in the app: presents that nobody has opened, and what lies on a table. With a pause the
-- table is cleared, too. A present of somebody who is paused only waits.
DELETE FROM gifts g USING here_ended h
 WHERE g.opened_at IS NULL AND g.created_at <= h.ended_at
   AND ((g.from_id = h.a_id AND g.to_id = h.b_id) OR (g.from_id = h.b_id AND g.to_id = h.a_id));
UPDATE trades t SET status = 'cancelled', ended_at = (extract(epoch FROM now()) * 1000)::BIGINT
 WHERE t.ended_at IS NULL
   AND (EXISTS (SELECT 1 FROM players p WHERE p.suspended AND p.id IN (t.from_id, t.to_id))
        OR EXISTS (SELECT 1 FROM here_ended h WHERE t.created_at <= h.ended_at
                      AND ((t.from_id = h.a_id AND t.to_id = h.b_id) OR (t.from_id = h.b_id AND t.to_id = h.a_id))));
DELETE FROM approvals q
 WHERE q.answered_at IS NULL
   AND ((q.kind = 'friend' AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.id = q.subject))
        OR (q.kind = 'trade' AND NOT EXISTS (SELECT 1 FROM trades t WHERE t.id = q.subject AND t.ended_at IS NULL)));

SELECT count(*) AS everybody FROM here \gset
\echo The live database has :everybody players. Since the backup :adults grown-ups and :kids children have left,
\echo :marks accounts were marked for deletion or kept after all, and :confirmed have confirmed their address.
\echo Carried over: :paused pauses that began or changed, :playing that ended, :passwords passwords, :phones phones logged out,
\echo :codes codes and links that are used up, :friendships friendships that ended and :requests requests for one that are over.
