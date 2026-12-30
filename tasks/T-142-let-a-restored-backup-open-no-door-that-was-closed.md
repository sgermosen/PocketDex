---
id: T-142
title: Let a restored backup open no door that was closed since then
phase: 2
tier: sonnet
size: M
area: ops
status: open
needs: [T-222]
files: [infra/backup/backup.sh, infra/backup/forget.sql, infra/README.md, infra/test.sh, apps/server/test/restore.test.ts (new)]
verify: npx vitest run --project server restore && bash -n infra/backup/backup.sh && sh -n infra/test.sh
parts: []
---

## Goal
A backup is up to 14 days old, and it also brings back who may come in. Seen on 30 December with the real script and two databases: a colleague who was switched off after the backup is an **owner** again and still signed in, an owner who had become a viewer is an owner again, and
a one-time password that replaced one that somebody else knew is gone: the old password works again, with the old app. Families have the same hole: the phone that was signed out because it was stolen is signed in again, and the password from before the change is the right one. Nobody would notice.

## Read first
- `infra/backup/backup.sh`, `restore` and `forget`; `infra/backup/forget.sql`; `infra/README.md`, *Backups and restore* and the plan for the day on which the machine is gone
- `apps/server/src/db/migrations/020_staff.sql`, and `sessions`, `accounts` in `001_accounts.sql`
- `apps/server/src/services/staff.ts`, `apply`: what ends the sessions of a colleague in the running server

## What is there already
- `forget NEW_DB` asks the living database and repairs the restored one, everything in one transaction, and without `yes` it only counts. Today: who has left, and who has confirmed the address. T-222 adds the friendships that have ended with a second table; do it the same way
- **T-298 has built since then:** pauses, `accounts.password_hash` with the sessions that began with the old one, all sessions, codes for another phone, links in letters, friendships, and `SQL_DIR` from the environment. One line `take …` in `forget` brings one more table. `apps/server/test/support/backup.ts` plays it without the programs of PostgreSQL. Left here: the team and the mail address, and perhaps `quiet_places` (a place that somebody has reported since the backup is back in the game; today `infra/README.md` sends a person to look). Both documents name T-142 as the border: take that out
- Sealed columns depend only on `DATA_KEYS` and the id of the person. Both are the same after a restore, so a whole row can be copied as it is
- The programs of PostgreSQL work without containers, and a world of the tests with `TEST_DATABASE_URL` is a database of its own (`SELECT current_database()`):
  `createdb <new>`, `pg_dump --no-unlogged-table-data --format=custom --file=<file>`, change something in the world, `pg_restore --dbname=<new> --no-owner <file>`, then
  `PGHOST=… PGPORT=… PGUSER=… PGPASSWORD=… PGDATABASE=<living> bash infra/backup/backup.sh forget <new> yes`. Only `SQL_DIR` is fixed in the script: let the environment change it, like its neighbours

## Steps
1. **`restore` signs all colleagues out:** `DELETE FROM staff_sessions`, after the comparison with the list of the backup, beside the line about the addresses. Such a session only lives for eight hours anyway.
2. **`forget` takes over the team of the living database.** Whole rows of `staff`: whoever is on both sides gets every column of the living one; who was invited later is added; who is not there any more is switched off, not deleted, because the lines in `audit` point at them.
3. **`forget` for families:** `accounts.password_hash` from the living database wherever it is different, together with `email_hash` and `email_enc` (T-162 lets people change their address), and every row of `sessions` that the living database does not have is deleted. Phones that signed in after the backup sign in again; children need a
   new code for that, and `infra/README.md` says so.
4. **It says what it does.** The lines that `forget` prints also count colleagues who change and sign-ins that end, with and without `yes`.
5. **Without a living database** nobody knows any of this. `restore` ends with two sentences, and `infra/README.md` (step 4 of the plan for that day) has them in full: open the page *Staff* first and switch off who has left since the backup; was a phone stolen or a password changed in these days, then *Log everybody out*.
6. **What was decided after the backup stays decided** (seen on 30 December with `restoredCopy` and `forget`: a gift that a colleague had refused waited for a yes again, an order that was given back was *granted* again without a line in the log, and purchases that a parent had switched off were on).
   - *The log:* all lines since the backup, not only those with a `why`. They are append-only; T-298 shows how to compare them, because both databases may have given the same number.
   - *Gifts:* whoever is missing in the living `pending_grants` was decided and goes. What was approved there is not given again here: it is one of the things that a restore loses, and the number is printed.
   - *Orders:* one that is `refunded` there and not here has to take its goods along, so it goes through `settlement.refund` of the running server and not through SQL: `forget` only marks it, and a job does the rest, as for whoever has left. The money has gone back already, so nothing may ask the store again.
   - *Rules of a family:* of `families.purchases` and `cap_cents`, and of the `safety` in the state of each player, the stricter one of both sides. A parent who has switched something off must not find it on.
7. **`restore.test.ts`** plays it on the real PostgreSQL, and is skipped without `TEST_DATABASE_URL` or without `pg_dump`. Colleagues: switched off, another role, another password and app, invited later, one who did not change. Families: another password, a phone that was signed out, one that stays signed in. Write it first and see it red.
   In `infra/test.sh` one more line: a colleague who is switched off after the backup stays off.

## Easy to get wrong
- `email_hash` is unique. When two families have swapped addresses, or one has taken the address that another one had, a plain `UPDATE` stops in the middle. First give all rows that change a hash that nobody can have, then the right one
- T-107 adds `email_hash_by` to both tables: it has to come along with the hash
- `restore` compares the restored database with the list of the backup. Change nothing before that
- The living database may be the broken one: whoever sees numbers that cannot be true must not say `yes`. That is why step 4 is not decoration
- No address, no hash and no id in what the script prints

## Done when
- [ ] `restore.test.ts` was red before and is green on PostgreSQL, with all cases of steps 6 and 7
- [ ] `sh infra/test.sh` goes through with real containers (the workflow *containers* does it after a push)
- [ ] `infra/README.md` says what somebody has to look at when there is no living database any more

**Seen from outside** (2026-12-29-a, 15:15 UTC on 30 December, from the builder of T-106): **the proof of a yes has to come along, too.** Whoever said yes for a child leaves one line in `consent_proofs` when the child or this grown-up goes, for three years (`services/consent-proofs.ts`). `forget` deletes children with SQL, so nothing writes this line
in the restored database, and what the living one has written since the backup would be lost: exactly the proof of whoever has just left. In the same way a **new** yes of the other grown-up is lost, and that person would be asked a second time. Two more tables with `take` in `forget`:

```bash
take here_proofs 'id UUID PRIMARY KEY, who TEXT, version TEXT, at BIGINT, ended_at BIGINT, own BOOLEAN' \
  'SELECT id, who, version, at, ended_at, own FROM consent_proofs'
take here_yes 'player_id UUID, version TEXT, given_by UUID, at BIGINT, told_at BIGINT, PRIMARY KEY (player_id, version)' \
  'SELECT player_id, version, given_by, at, told_at FROM consents'
```

and in `forget.sql`, after the children have gone:

```sql
INSERT INTO consent_proofs (id, who, version, at, ended_at, own)
SELECT id, who, version, at, ended_at, own FROM here_proofs ON CONFLICT (id) DO NOTHING;
-- Whoever has left gave no yes any more (given_by is empty there), so the job "deletions" writes no second line for them.
INSERT INTO consents (player_id, version, given_by, at, told_at)
SELECT h.player_id, h.version, g.id, h.at, h.told_at
  FROM here_yes h JOIN players p ON p.id = h.player_id LEFT JOIN players g ON g.id = h.given_by
    ON CONFLICT (player_id, version) DO UPDATE SET given_by = EXCLUDED.given_by, at = EXCLUDED.at, told_at = EXCLUDED.told_at;
```

A test for it: a child goes after the backup, and a grown-up who said yes leaves while the child stays; after `forget` and one round of the jobs each of them has exactly one line, and the grown-up who said the new yes gets no second letter. (`accounts/proofs.test.ts` already shows that a restored backup ends the yes of a grown-up only once.)
