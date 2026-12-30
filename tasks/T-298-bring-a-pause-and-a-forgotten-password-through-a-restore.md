---
id: T-298
title: Bring a pause and a forgotten password through a restored backup
phase: 2
tier: sonnet
size: S
area: server
status: taken
since: 2026-12-30 13:31
by: 2026-12-30-a
needs: [T-088]
files: [infra/backup/backup.sh, infra/backup/forget.sql, infra/test.sh, infra/README.md, apps/server/test/accounts/leaving.test.ts, docs/DEPLOYMENT.md]
verify: npx vitest run --project server accounts/leaving
parts: []
---

## Goal
A restored backup is up to six hours old. Whoever was paused since then plays again, also somebody who bothers a child, and a password that we have forgotten because a stranger knew it opens the door again. Today `docs/DEPLOYMENT.md`, section 8, asks a person to do it all by hand from the mailbox. As long as the live database is there, it knows better.

## Read first
- `forget()` in `infra/backup/backup.sh` and `infra/backup/forget.sql`: the table `here` already carries over who has left and who has confirmed the address
- `apps/server/src/services/pauses.ts`: `stop`, `goOn` and `lockOut`. `apps/server/test/accounts/leaving.test.ts` runs `forget.sql` in a test

## Steps
1. `here` gets `suspended`, `paused_at`, `paused_why`, `paused_with_family` and `password_hash`. `COPY` writes NULL as `\N`, and an empty hash as an empty text: keep them apart.
2. `forget.sql` writes the four columns of the pause into `players`, in both directions: a pause that has ended since the backup ends here, too.
3. The hash of the live database counts, for a new password as well as for an empty one. Where the hash differs, all sessions of this player go, because they began with the old password.
4. Delete the sessions of a child that are not in the live database any more: `takenOver` for a child changes no password. Only the ids of sessions are compared.
5. Add friendships that have ended since the backup: delete them, and copy the lines of `ended_friendships`. The children in them may be gone, so join `players`.
6. The last line of `forget.sql` says how many pauses, passwords and friendships it has carried over. Take the sentence about "by hand" out of DEPLOYMENT 8, except for the case that the live database is lost.

## Easy to get wrong
- Nothing of this may be printed: no hash, no reason, no id
- `forget` without `yes` rolls everything back, and has to count the same numbers

## Done when
- [x] A test pauses, ends a pause, locks somebody out and ends a friendship after the "backup", runs `forget.sql`, and finds all four in the restored database
- [x] Without the live database nothing breaks, and DEPLOYMENT 8 says what to do by hand
- [x] `infra/test.sh` is green in the rehearsal on GitHub

## Where it stands
Everything is built, and the rehearsal on GitHub is green on Intel and ARM (30 December, run 52761651057 of the workflow Containers): there a stranger is locked out after the backup and stays out. Open is only the second pair of eyes.

- `forget` in `backup.sh` brings five tables along with `take TABLE COLUMNS SELECT`; `forget.sql` uses them. Besides the six steps it carries over the lines of the log about pauses (without the one about a danger the export would tell who has cut a contact) and requests that got a no,
  and it clears presents and trades as the app does after an end or a pause. Without a live database `forget` stops, changes nothing and says which page helps
- `apps/server/test/support/backup.ts` is new: a restored copy, and `forget` with the SQL of `infra/backup`, in the embedded database and on PostgreSQL. It reads the questions out of `backup.sh`, so a line `take …` has to keep its form. T-142 can use it
- Played with the real script and two databases of PostgreSQL 16: `backup run`, `restore`, `forget` without and with yes, a second time, with a live database that breaks in the middle, and with none at all. The numbers without and with yes are the same, afterwards both sides have the same rows, and after a failure nothing had changed
- Not here, but in T-142: the team of the console, new mail addresses, single phones of grown-ups. Both documents say so. Step 5 of T-222 is done by this; its file says it
- Look first at the order of the statements in `forget.sql`: sessions go before the password changes, because they compare the old one. The texts of DEPLOYMENT 8, *After a restored backup*, were never played with a console
