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
- [ ] A test pauses, ends a pause, locks somebody out and ends a friendship after the "backup", runs `forget.sql`, and finds all four in the restored database
- [ ] Without the live database nothing breaks, and DEPLOYMENT 8 says what to do by hand
- [ ] `infra/test.sh` is green in the rehearsal on GitHub

## Where it stands
Just started.
