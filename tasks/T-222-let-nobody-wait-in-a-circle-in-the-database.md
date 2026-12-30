---
id: T-222
title: Let nobody wait in a circle in the database, and keep small promises that the builders of friends and console found broken
phase: 2
tier: opus
size: M
area: server
status: open
needs: [T-079, T-081, T-085, T-089, T-103]
files: [apps/server/src/services/farewell.ts, apps/server/src/services/families.ts, apps/server/src/services/players.ts, apps/server/src/services/sessions.ts, apps/server/src/services/accounts.ts, apps/server/src/services/staff.ts, apps/server/test/circles.test.ts (new), apps/server/test/console/support-storm.test.ts, infra/backup/backup.sh, infra/backup/forget.sql, infra/check.sh, vitest.config.ts]
verify: npx vitest run --project server circles jobs leaving accounts console && npx vitest run --project core --project admin
parts: []
---

## Goal
Two changes that hold what the other one needs wait for ever, so PostgreSQL stops one of them after a second, and `Database.tx` tries it again. The log of the test database had about 150 of these on one evening. Nobody loses anything, but the
second try costs time exactly when many families are there, and a circle that happens three times in a row is an error on somebody's phone. Besides, four small things that were found on the way and belong to no other task.

## Read first
- `apps/server/README.md`, the part about transactions. `apps/server/src/services/approvals.ts`, `hold`: how a change takes the family with `FOR KEY SHARE`. With it, 3,000 random requests of `friends/storm.test.ts` had no circle
- Kinds of locks, from weak to strong: `FOR KEY SHARE` (every `INSERT` with a foreign key takes it by itself) · `FOR NO KEY UPDATE` (a plain `UPDATE`) · `FOR UPDATE` (a `DELETE`). Only the last one stands in the way of the first

## The circles that were seen
| How often | Who | Why |
|---|---|---|
| about 130 | `DELETE FROM families` (`farewell.ts`, `eraseFamily`) against `UPDATE families SET last_day` (`sessions.ts`, `markActive`) and `UPDATE accounts SET password_hash` (`accounts.ts`, reset) | the deletion goes from the family down to its sessions, letters and accounts. The other two hold such a row already and then want the family, or the next row |
| about 15, and 76 of 117 in the storm of T-082 | `families.lock` against `players.load`, which writes new `family_seeds` | `FOR UPDATE` stands in the way of a foreign key. It wants to change the family, not its id |
| 33 of 117 in the same storm | the removal of a child (`farewell.ts`, `revokeAll`) against the first request of its phone on a new day (`sessions.ts`: `touch`, then `markActive`) | the removal holds the family and wants the session, `touch` holds the session and wants the family. Step 4 is the cure |
| 2 in a whole morning of storms (attack on T-082) | `families.lock` against an import (`import.ts`) | nothing there asks for the family. But whoever writes the same row a second time in one transaction lets PostgreSQL check its foreign keys again, with `FOR KEY SHARE`: `save` writes the player, then `imported_at` follows. Shown with two small tables: `FOR NO KEY UPDATE` on the family (step 2) lets it through |
| 15 in 60 rounds (attack on T-079) | a new password (`accounts.ts`, `reset`: account, then its sessions) against the first request of a phone (`touch`: session, then family) against somebody who leaves (`farewell.ts`, `leave` and `eraseOne`: family, then account) | three of them in a ring. Steps 3 and 4 are the cure |
| 142 of 176 on one morning (storm of T-085) | a purchase that is delivered (`settlement.ts`, `grant`: the player, then the order) or begun (`INSERT INTO orders`) against `families.lock` (the family, then its players), and against whoever holds the grown-up who has paid (`players.ts`, `lock` and `lockFamily`) | `grant` writes its order two or three times, so PostgreSQL checks its foreign keys again: the family, the player and `ordered_by`. **Measured** with `support-storm.test.ts`, 100 rounds, seeds 7 and 8: today 5 and 7 circles, with the weaker lock only for families 1 and 1, with the one for players as well 0 and 0 |
| **1 of 6 runs of the job `database`** on GitHub from 12:24 to 13:03 UTC on 30 December: so often it is red by luck now (run 52749844364) | a pause of a whole family (`pauses.ts`, `family`: `players.lockFamily`) against a purchase that is delivered to a child (`settlement.ts`, `grant`) | the same as in the line above. The pause holds the grown-up and waits for the child; `grant` holds the child, writes its order a second time and then wants the grown-up, because of `ordered_by`. **Shown on purpose**, see below: 1 circle today, 0 with `FOR NO KEY UPDATE` in `lockFamily` alone |
| 3 | two colleagues who change each other in the same moment (`staff.ts`, `audit.ts`) | each holds the row of the other one with `FOR UPDATE`, and the line in the log has a foreign key to its own row |

**The newest one on purpose** (T-089, 13:02 UTC on 30 December). It needs no storm and no luck, and is ready for `test/circles.test.ts`: red with the locks of today, green with the weaker one. It asks the grown-up to come first in the order of the ids, otherwise the pause waits before it holds anybody:

```ts
/** The transaction that writes this line stops behind it until somebody waits. */
function stopBehind(line: string): Promise<void> {
  const { tx } = world.db;
  return new Promise((reached) => {
    world.db.tx = (work) =>
      tx((t) =>
        work({
          ...t,
          async query<T>(sql: string, params?: readonly unknown[]) {
            const rows = await t.query<T>(sql, params);
            if (sql.trim().startsWith(line)) {
              world.db.tx = tx;
              reached();
              await untilOthersWait(world.db, t);
            }
            return rows;
          },
        }),
      );
  });
}

// parent: buyer(world), kid: world.kid(parent), again until parent.id < kid.id. desk: (await colleague(world, 'support')).phone
const { body } = await order(parent, pass(world).id, kid.id);
const receipt = world.store.pay(body);
const circles = watchCircles(world.db);
const isPaid = stopBehind("UPDATE orders SET status = 'paid'");
const delivery = confirm(parent, body.orderId, receipt);
await isPaid;
const pause = desk.call('POST /admin/api/players/:id/suspend-family', {
  params: { id: kid.id },
  body: { suspended: true, reason: 'Tried on purpose', why: 'robot' },
});
expect((await Promise.all([delivery, pause])).map(({ status }) => status)).toEqual([200, 200]);
expect(circles()).toBe(0);
```

## Steps
1. **A test that sees them**, `test/circles.test.ts`, only on the real PostgreSQL (T-089 runs it after every push; in memory there is one connection and no circle). It plays each line of the table with 200 rounds at the same time and reads
   `SELECT deadlocks FROM pg_stat_database WHERE datname = current_database()` before and after (`SELECT pg_stat_clear_snapshot()` first; the number arrives up to a second late). Write it first and see it red.
2. **`families.lock`, `players.lock` and `players.lockFamily` take `FOR NO KEY UPDATE`**, and only `eraseFamily` and its helpers `FOR UPDATE`. Read first who asks for `FOR KEY SHARE` on purpose (`approvals.ts`, `consents.ts`): they do not wait for `families.lock` any more then. The rows of `staff.ts` have it since T-084; `watchCircles` in `test/support/waiting.ts` counts circles, also for your test.
3. **Whoever changes rows that hang on a family takes the family first**, with `FOR KEY SHARE`, in the first statement of the transaction: the reset and the change of a password, `refresh`. Then a deletion waits at the very beginning or they do, never in the
   middle. A family that is gone by then is a refusal that exists already (`token`, `session`).
4. **`markActive` does not belong into the change of a session:** let it run after the commit, in a transaction of its own (`t.afterCommit`). If it is lost once, the family has the day of its next refresh.
5. **A restored copy knows which friendships have ended.** `forget` takes along only people. After a restore a friendship that somebody has ended since then is back, and with it gifts and requests. Bring the pairs of the living database along (`COPY` of `a_id, b_id` into a second
   table) and delete those that are missing there. The same for questions that were answered with no. `infra/README.md` says it in one sentence, and `test/backup` (or the check that T-101 left) proves it.
   **Built by T-298 on 30 December**, by the ids of the friendships, with requests, questions, presents and trades. The test is `a restored backup` in `accounts/leaving.test.ts`: only look whether something is missing.
6. **The console is not open to the whole world by accident.** `infra/production.env.example` has `ADMIN_NETWORKS=0.0.0.0/0 ::/0`, and nothing says a word when it stays like that. `infra/check.sh production` fails with one sentence that names the line and the document; `staging` only warns.
7. **Ten seconds more for slow machines:** `core` and `admin` in `vitest.config.ts` still have the 5 seconds that vitest gives by itself. `packages/core/test/match-table.test.ts` (900 whole matches) and `apps/admin/test/check.test.ts` ran out of it twice on a busy machine. 20 seconds, as the server has.

## Easy to get wrong
- Do not repair a circle by leaving out a lock that a race needs. `docs/SECURITY.md` and the tests of the races (accounts, orders, friends, staff) say which ones do; all of them stay green on PostgreSQL, also with `ROUNDS=300`
- The retry in `tx` stays: circles that nobody has seen yet still need it
- `FOR KEY SHARE` on a family that is being deleted waits until the deletion is over and then finds nothing. Handle that, it is no server error

## Done when
- [ ] `test/circles.test.ts` was red before and is green now on PostgreSQL, and counts no circle
- [ ] `test/console/support-storm.test.ts` counts circles until its very end (today it stops when the grown-ups begin to buy)
- [ ] The whole server project has no `deadlock detected` in the log of PostgreSQL during one complete run
- [ ] A friendship that was ended after the backup stays ended after a restore
- [ ] `sh infra/check.sh production` says no while the console is open for everybody
- [ ] Somebody who did not build it has tried to bring a circle back

**Seen from outside** (2026-12-29-a, 15:15 UTC on 30 December, from the builder of T-106): **`farewell.ts` is yours now**, T-106 has finished with it. What is new there: `eraseMember` first calls `consents.end(t, [playerId])`, and `eraseFamily` reads the ids of its members `FOR UPDATE` and calls the same with all of
them, before anything is deleted. That writes the proof of a yes and reads `consents` and `accounts` of people whom this transaction holds already, so it takes no lock that is new. New since 15:55 UTC, tested on PostgreSQL: `beginDeletion` can write one row into `signals` (`askSupport`), which holds the player `FOR KEY SHARE` through its foreign key
while this transaction has the family and the account, and `keep` deletes that row; `eraseOne` ends the sessions of children on the phone of whoever leaves (`endKidsBeside`) before `eraseMember`; `needSay` is the one of `families.ts`. `Consents.renew` is new as well: the family `FOR UPDATE`, then one row of `consents`. **`players.ts` is yours, too** (15:25 UTC): it got one method, `forgetOldTimes`, which locks one player and saves it, called by the new job `jobs/old-hours.ts`.
