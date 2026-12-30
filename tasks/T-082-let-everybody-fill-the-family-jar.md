---
id: T-082
title: Let everybody in the family fill the same jar
phase: 1
tier: sonnet
size: M
area: server
status: taken
since: 2026-12-30 02:22
by: 2026-12-29-a
needs: []
files: [packages/core/src/family-quest.ts, packages/core/src/balance.ts, packages/core/test/quests.test.ts, apps/server/src/services/family-news.ts (new), apps/server/src/services/index.ts, apps/server/src/services/sync.ts, apps/server/src/services/import.ts, apps/server/src/services/families.ts, apps/server/src/services/accounts.ts, apps/server/src/services/farewell.ts, apps/server/src/services/live.ts, apps/server/src/routes/family.ts, apps/server/test/family-jar.test.ts (new), apps/server/README.md, docs/UX_BLUEPRINT.md]
verify: npx vitest run --project core quests && npx vitest run --project server family-jar same-result
parts: [routes/GET /v1/family/quest]
---

## Goal
The family quest is one big glass jar for everybody. Today each phone fills its own: the rules know how to add up what the others did, but nobody on the server ever asks them. After this task a walk of the father moves the
jar of the daughter, on every phone, without anybody doing anything for it. The screen is T-060; it reads the jar out of the player state.

## Read first
- `packages/core/src/family-quest.ts` (all of it, 25 lines) and `sysFamily`, `nextFamilyQuest`, `showFamilyQuest` in `packages/core/src/rules/quest-board.ts`
- `packages/core/test/quests.test.ts`, the block "of several phones": how it is meant
- `apps/server/README.md`: "Change a player", and "Family quest" under "Decided for everything between families". `apps/server/src/services/sync.ts`: `run`

## What is there already
- `familyNews(members)` → for every member, in the same order, `{ type: 'sys.family', number, week, others }` or null when there is nothing new. `sys.family` writes `others` into `quests.family[0]` and puts up the quest of the family when this player has another one. What was finished but not
  collected is handed over before a new quest comes: nothing is ever lost
- `QuestState { id, objective, progress, others?, claimed }`, `questDone(q)`, `targetOf(objective)`, `quests.familyNumber`, `quests.familyWeek`. A family quest has no deadline: it stays until the jar is full, and the next one comes in a later week
- `players.lockFamily(t, familyId)` (all members, by id), `give(row, command)`, `save(t, row, { tell: true })` (revision, ledger, notice `state`; the phone then asks for the new state). `background.run(() => promise)`, `t.afterCommit(() => ...)`; `world.settled()` waits for both in tests
- `GuestImport` keeps the quest of the family when the player has one already
- `contentWith(live, language)` in `@game/content` gives titles and texts in another language, but makes the whole content anew on every call
- `FamilyQuestInfo { weekKey, title, text, objective, progress, byMember, rewards, claimedBy }` in `packages/core/src/api.ts`. No screen asks for this route today; it is part of the contract, and the only place that says who did what

## Steps
1. **Three repairs in `familyNews`**, each with a test beside the old ones, which must stay as they are:
   - **Not every step is news.** A walking family would otherwise send each other whole saves every few seconds. A member hears of the others when their share has changed by `BALANCE.quests.familyStep` (new: 0.05) of the goal, at least 1, **and always at once when that makes the jar full**. So one
     quest costs each phone about twenty messages at most, however long it takes
   - **A full jar stays full.** Somebody leaves the family and takes the own share along: whoever already saw a full jar keeps the old `others`. Otherwise the reward that a child has not collected yet would be gone
   - **Somebody who has never played is not ahead.** Such a player has number 0, no quest and an empty week. Standing first in the list, he writes this empty week to all the others today. Look only at members with a quest in `quests.family`; for the same number take the later week
   Let the parameter be `ReadonlyArray<Pick<PlayerState, 'quests'>>`: step 2 reads only this part.
2. **`FamilyNews`** in `services/family-news.ts`, a field of `Services`: `look(familyId: string): void`, through `background.run`:
   - first without a lock: `SELECT id, state -> 'quests' AS quests FROM players WHERE family_id = $1 ORDER BY id`. `familyNews` says null for all → finished. That is the normal case, so it has to be cheap
   - otherwise one transaction: `players.lockFamily`, `familyNews` again with the locked states, `give`, `save(tell)` for everybody with news. The row of the family is not needed. No rows: the family has gone, nothing happens
   - two calls at the same moment do no harm: the second one waits for the locks and finds nothing new
3. **Who calls it**, always with `t.afterCommit`, never inside the transaction:
   - `Sync.run`, when `familyNumber`, `familyWeek` or the `progress` of `quests.family[0]` is another one after the commands than before
   - `GuestImport.run`, `Families.addKid`, `Accounts.open` when a code was used, `Farewell.removeKid` and `deleteDue` when somebody leaves and the family stays
4. **`LiveStore.contentIn(language: string): GameContent`**: `content` for `en`, otherwise `contentWith(this.config, language)`, kept until the next version. T-081 needs it too; whoever comes first adds it.
5. **`GET /v1/family/quest`**, access `player`, in `routes/family.ts`, everything read without a lock. The members in the order of `families.members`; those with a quest and the highest `familyNumber` count.
   - nobody has one, or `content.questById` does not know it (any more) → `null`
   - `progress`: the larger of the sum of what they did and the fullest jar (`progress + (others ?? 0)`), never more than `targetOf(objective)`. `byMember`: id → what this one did, in the order of the family and **never sorted by it**. `claimedBy`: the ids with `claimed`
   - `title`, `text`, `rewards` from `live.contentIn(language)`, language = first two letters of `state.profile.locale` of whoever asks
6. **Tests** in `test/family-jar.test.ts`:
   - mother and child walk, the sum is right on both phones, the full jar is full on both, both collect; the one who synced is not told about the own steps; another family hears nothing
   - forty small syncs of one phone: the revision of the other one rises at most twenty times, and the last one makes the jar full at the right moment
   - both sync at the same moment, twenty times: at the end the sums are right (on a real PostgreSQL, see below)
   - a new child joins the running quest, also after the import of a guest; a child is removed: an open jar loses its share, a full one stays full; the family is deleted while `look` is on its way
   - the route: null, both languages, order of the members, never above the goal, a content without this quest
7. **Documents:** UX_BLUEPRINT 10 speaks of the "family jar of this week": it waits until it is full. In the README the row "Family quest" gets the name of the service. `npm run simulate` must print the same results as before.

## Easy to get wrong
- `look` inside the transaction of the sync would lock the other members while one player is locked already: two phones would wait for each other. That is why it comes after the commit
- The state in the reply of the sync does not hold the news of the same moment. That is fine: `tell` brings it a moment later
- The phone gets a new state without events, so nothing flies or sounds. T-060 draws the jar from the state, no message has to be invented
- `same-result.test.ts` compares phone and server after every sync. It must stay green without a change: the player who syncs is never changed by his own steps. `FAMILIES=200` once before you finish
- The database in memory has one connection, so the test with both phones only proves something on a real one: `docker compose -f infra/compose.test.yml up -d --wait db`, then
  `TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server family-jar --maxWorkers=2`
- No ranking and no "who did least" anywhere, not even in the order of a list. No word about days that are left

## Done when
- [x] Two phones of one family show the same full jar, and each collects its reward once
- [x] The tests of `quests.test.ts` that exist today are green without a change
- [x] A walk of an hour with four phones causes fewer than a hundred extra saves (count them in a test with the clock of the world)
- [ ] `npm run status -- --details` no longer names the route, and `npm run check` is green

**Seen from outside** (page 2026-12-29-a, 03:35 UTC, by the builder of T-078): `apps/server/src/services/families.ts:208`, `pairCode`, does not lock the family first, as `invite()` does. When the family is erased in the same second, the request ends with an error 500 (foreign key of `pair_codes`),
shown on a real PostgreSQL. `await this.lock(t, session.familyId);` as the first line of the transaction cures it. Please repair it with a test.
**Repaired** at 03:51 UTC: seen as an error 500 on the real PostgreSQL first, for a child that is removed as well as for a whole family; now both answer `notFound`. Test "get no code for somebody who is deleted in the same second" in `test/accounts/family.test.ts` (not in the list above, nobody had it).
Still open, from the attack on T-078 (30 December, read in the code, not tried): `families.ts`, `applyDueRaises` asks for all families first and locks them one by one. When one of them is erased in between, `lock` ends with `notFound`, the job `limits` turns red and the families behind it wait for the next run in 5 minutes.
Nothing is lost. Leave out a family that is gone.

## Seen from outside
**Decided** (2026-12-29-a, 05:42 UTC, for the fresh eyes): `byMember` leaves the contract (`FamilyQuestInfo` in `packages/core/src/api.ts`), the route and `DATA_MAP.md`. What no screen may ever show does not travel to the phones of brothers and sisters, where it needs only one curious look to become a ranking. `progress` says everything that a jar needs. Nothing asks for the route
today, so nothing breaks; `familyQuestInfo` gets shorter, and its test says that the answer names nobody. The line about it in T-060 belongs to the other account and is only a hint, leave it.

## Where it stands
**Seen from outside (2026-12-30-a, 06:38 UTC):** `cli.test.ts`, *the demo family (840 minutes from UTC)*, was red on GitHub by chance, one time in about forty. Nothing of yours is wrong, and nobody loses a reward: the news of the others came while the next one was
already playing, so the server had opened the full jar for him on Monday, and his phone asked for it once more (`notFound`). `seed-demo.ts` waits for the news now (`background.idle()`): 0 of 198, before 1 of 5, 1 of 78, 3 of 400.

**The second pair of eyes is at work** (30 December, since 05:45 UTC). Repaired so far, each with a test that was red before:
- **A guest's day was missing in the report of the family.** Since news does not bring old days back (`DayBook.record`), the import wrote no `player_days` any more. It says so itself now (`services/import.ts`).
- **An invented day ended in an error 500** (`2026-13-45`), and one that is still to come stayed as "last here" for ever (`9999-12-31`). `begunDay` in `core/guest.ts` takes only days that have begun somewhere on Earth, `isDayKey` in `core/time.ts` knows that there is no 30th of February.
- **Six family quests on one Monday.** "Another week" was also true for the week before: a phone on the other side of the Earth, or one that brings what was played last week, put up the next jar once more. In a family only a later week counts now (`nextFamilyQuest`). A guest
  is alone and may have put the clock right, so there it stays as it was.
- **A full jar that a guest had not opened yet was thrown away** when the family had a quest already. It is handed over first (`leaveOwnJar` in `services/import.ts`); an unfinished one stays behind as decided below.
- **`applyDueRaises` stopped at a family that was deleted in between.** It leaves it out.
- **The answer of `GET /v1/family/quest` names nobody:** `byMember` is gone as decided above, and `claimedBy` with it. The first sentence of that decision asks for a test that the answer names nobody, and who has not opened the jar yet is nothing for brothers and sisters. The own phone knows it from the own state.

**Next:** the same tests on the real PostgreSQL, the tests of `core` against single wrong lines, the documents (DATA_MAP, README), the whole server project once.

Built on 2026-12-30, 02:22 to 05:45 UTC. **Works:** all seven steps: the rules (`family-quest.ts`, also what the route answers: `familyQuestInfo`), `services/family-news.ts` and all its callers, `LiveStore.contentIn`, the route, `test/family-jar.test.ts` in memory and on a real PostgreSQL, the documents.
**Missing:** the second pair of eyes, that is the very next step. And `npm run check` was never green as a whole, because others were in the middle of their work. Its parts at 05:27 to 05:40: types, lint, content, recipes and backlog green, 5,378 of 5,381 tests. Red were only files of open tasks: `e2e/place-globe.spec.ts` (T-071, also in the
types), `features/festival/` (T-053), `CreatureScreen.tsx` (T-041) and `WardrobeScreen.tsx` (T-045). Until this task is `done`, the status names the route under "begun, not finished".

**Checked:** `npm run simulate` prints the same lines as with the old rules (both from a copy of the checkout), `FAMILIES=200 npx vitest run --project server same-result` is green. All server tests on the real PostgreSQL at 04:15: 962 of 964, and the two others are not of this task: `config.test.ts` was being changed in that minute, and
`live-line/tables.test.ts` (T-083) is unsteady on a busy machine. Ten more runs of that file there: six green, in four of them one or two tests red, not always the same ones. Clear is line 126: it reads how the line of the tablet ended without waiting for that (`await second.end()` would wait).
**The tests have teeth:** in a copy, one line of the new code was taken away or turned round at a time, 17 times in the server and 24 times in the rules. Each time a test fails now. It did not for one line in the server (the order of the members depended on the dice of the ids) and five in the rules: one of them was superfluous and is gone,
the others got their test.

**Known, and left like this:** two guests who bring their old games into one new family at the same moment both keep their own family quest until the news, so one of them may get the reward of a quest that only the other family jar knew. It is worth less than what an old game may bring anyway (`BALANCE.guestLimits`), and it works once in a family.
`byMember` tells the phones of all members who did what, as the contract and step 5 want it, although T-060 says that no screen may show it. No screen asks for the route today. If that stays so, `byMember` can leave the contract.

**Decisions, each with its reason**
- **`Players.save` notices by itself when the part of somebody has changed**, instead of `Sync.run` as step 3 says (`services/players.ts`, not in the list above, nobody works on it). A Cheer-Off that is won at a table (`sys.match`, "do 8 things together") and a trade ("fill 6 new album pages") move the jar without any sync, and the others
  would only have heard of it after the next walk of somebody. Now no new area can forget it. `look` is called by hand only where somebody comes or goes.
- **Only the same quest adds up**: the share of a member counts when number *and* id of the quest are the same. `familyQuest` is `pool[number % pool.length]`, so after a release with one more family quest the same number means another quest, and metres would fill a jar of Brumigos for nothing.
- **Full for one is full for all.** `others` is rounded down and metres have fractions, so one phone could see a full jar and another one 5,999 of 6,000 m, and that child would lose the reward when the family goes on. As soon as anybody sees it full, everybody with this quest hears a number that fills it.
- **Less is told at once**, whatever the step: when somebody leaves, the others must not go on with a jar that is fuller than it is. It happens so rarely that it costs nothing.
- **A phone without network must not eat the reward of the others.** It can send the Sunday walk that fills the jar and the Monday tick in one sync. This player goes to the next number inside of one transaction, nobody ever saw the full jar, and the others lost their reward. So `sysFamily`
  (`packages/core/src/rules/quest-board.ts`, not in the list above, nobody works on it) hands the old one over when the family is further *and in a later week*: the family only goes on when the jar was full. This follows from the data alone, so it also heals after a crash. In the same week it is
  somebody who came to the family and has begun quest 0 alone before `look` was there: no reward for a quest that nobody did.
- **A guest never brings a family quest along when somebody in the family has one.** An honest guest at quest 5, or a forged one at 10,000, would otherwise move the whole family on and wipe the running jar.
- **A guest cannot bring an easier jar.** The walking goal of a family quest now comes from the content like every other one (`takeQuests` in `packages/core/src/guest.ts`, not in the list above, nobody works on it; test in `saves.test.ts`). Before, a save could say 1,500 instead of 6,000 m, and full for one is full for all.
- **A guest brings no week that is still to come** (`begunWeek` in `guest.ts`, test in `saves.test.ts`). The latest week counts in a family. A forged `9999-W99`, or an honest phone whose clock was ahead, would have become the week of everybody, and "further and in a later week, so the jar was full" would not have been true for them until the next quest.
- The rule how full the jar is and who counts lives once, in `family-quest.ts`; `familyNews` and the route both use it.
- **The deletion of a family locks its players by id first** (`Farewell.eraseFamily`). A `DELETE` takes them as they lie on the disk, and a `look` at the same moment waited in a circle with it: seen on the real PostgreSQL, a test holds it now. The database resolves such a circle after a second, but nobody has to wait for that.
- **News does not bring back what was deleted.** Every save wrote the numbers of the last day again, also for a child who has been away for months, so `look` would have undone the 90 days of `player_days` with every walk of the mother. `DayBook.record` (`services/day-book.ts`, `players.ts`, not in the list above, nobody works on them) now only writes a day that has changed.
- **The route shows everybody in the order of the family**, with 0 for whoever did nothing yet, and says nothing else about it: the screen (T-060) must not make a ranking or a gap of it.
- **A state of an older release goes through `migrate` before anybody reads the jar.** The quick look reads only `quests` of the stored JSON; one member who has not been here since a release without a field that the rules need would stop the news and the route for the whole family. A test holds it.
- `contentIn` keeps a language only as long as the version of the live settings lives. A language that we do not have gets English, like in the app.
- `familyNews(members, content?)`: the content says which quest somebody gets who is moved to another number, because after a release that can be another one than the family has. Without it (simulation, older tests) it is the one of whoever is furthest.

**Seen from outside** (2026-12-30-a, 08:01 UTC, review of the purchases), because `services/import.ts` is in your hands: **a grown-up who has bought something for a child before the child brings its own phone loses it for the child.** `adopt()` takes the bag, the wardrobe and the days of the Keeper Pass of the guest, and what lay in the account is gone.
It has to be in before anybody can buy. Tried here on both databases, with a test that is red without it: please put this in while you are there, and tell us, or say that we may. It fits on the file of 07:45 UTC (`git apply`):

```diff
--- a/apps/server/src/services/import.ts
+++ b/apps/server/src/services/import.ts
@@ -3,8 +3,8 @@
  * played yet. The save was written by a phone that nobody checked, so adoptGuest() in the rules keeps only what can
  * exist and cuts everything to BALANCE.guestLimits.
  */
-import type { ImportRequest, PlayerResponse, PlayerState } from '@game/core';
-import { adoptGuest, BALANCE, DAY, SCHEMA_VERSION } from '@game/core';
+import type { GameContent, ImportRequest, PlayerResponse, PlayerState } from '@game/core';
+import { adoptGuest, BALANCE, DAY, FREE_RIDE_FLAG, SCHEMA_VERSION } from '@game/core';
 import { z } from 'zod';
 import { refuse } from '../http/errors.ts';
 import type { Base } from './base.ts';
@@ -49,7 +49,8 @@
         [row.familyId],
       );
       const { quests: before } = row.state;
-      const next = adopt(save, row, adoptGuest(save, row.id, this.live.content, now));
+      const { content } = this.live;
+      const next = adopt(save, row, withPresents(row.state, adoptGuest(save, row.id, content, now), content));
       row.booking.replace(row.state, next, 'import');
       row.days.record(row.state, next, []);
       row.state = next;
@@ -80,6 +81,20 @@
 
 const hasPlayed = (s: PlayerState): boolean => s.stats.meters > 0 || Object.keys(s.creatures).length > 0;
 
+/**
+ * Nobody has played here yet, so whatever is there was bought or given, and it stays: a grown-up can buy for a child that
+ * has no phone yet. Only the free ride of the week does not, because the guest has had its own.
+ */
+function withPresents(old: PlayerState, taken: PlayerState, content: GameContent): PlayerState {
+  const bag = { ...taken.bag };
+  for (const [id, qty] of Object.entries(old.bag)) {
+    const free = old.flags[FREE_RIDE_FLAG] && content.itemById.get(id)?.effect.type === 'ride' ? 1 : 0;
+    if (qty > free) bag[id] = (bag[id] ?? 0) + qty - free;
+  }
+  const owned = [...new Set([...taken.wardrobe.owned, ...old.wardrobe.owned])];
+  return { ...taken, bag, passDays: old.passDays, wardrobe: { ...taken.wardrobe, owned } };
+}
+
 /** What the account already knows better than the phone: who this is, and what the grown-up has decided. */
 function adopt(save: PlayerState, { state: old, role }: PlayerRow, taken: PlayerState): PlayerState {
   const { purchases, monthlyCapCents } = old.safety;
--- a/apps/server/test/play/import.test.ts
+++ b/apps/server/test/play/import.test.ts
@@ -4,6 +4,7 @@
 import { afterAll, beforeAll, describe, expect, it } from 'vitest';
 import { Play } from '../../../../packages/core/test/support/play.ts';
 import { compareLedger } from '../../src/services/ledger.ts';
+import { buy, buyer, outfit, pack, pass, sellShortcuts } from '../shop/support.ts';
 import type { Phone } from '../support/phone.ts';
 import type { World } from '../support/world.ts';
 import { startWorld } from '../support/world.ts';
@@ -71,6 +72,25 @@
     expect(results.every((r) => r.ok)).toBe(true);
   });
 
+  it('keeps what a grown-up has bought before the child came along with its phone', async () => {
+    await sellShortcuts(world, true);
+    const parent = await buyer(world);
+    const kid = await world.kid(parent);
+    const offers = [outfit(world), pass(world), pack(world)];
+    for (const { id } of offers) expect((await buy(world, parent, id, kid.id)).answer.status).toBe(200);
+    const p = guest();
+    const { body } = await bring(kid, copy(p.state));
+    for (const x of offers.flatMap((o) => o.grants)) {
+      if (x.type === 'pass') expect(body.state.passDays).toBe(x.days);
+      if (x.type === 'cosmetic') expect(body.state.wardrobe.owned).toContain(x.id);
+      // the free ride of the week does not come twice
+      if (x.type === 'item') expect(body.state.bag[x.id], x.id).toBe((p.state.bag[x.id] ?? 0) + x.qty);
+    }
+    expect(Object.keys(body.state.creatures)).toHaveLength(Object.keys(p.state.creatures).length);
+    expect(await compareLedger(world.db, kid.id, body.state)).toEqual([]);
+    await sellShortcuts(world, false);
+  });
+
   it('has room for everybody whom a guest has met in three years', async () => {
     const save = copy(guest().state);
     const [friend] = Object.values(save.creatures);
```

**Seen from outside** (2026-12-30-a, 08:08 UTC, review of the rules), two small things in your files:
1. `services/import.ts`, *written by a newer version of the app*: that means *not yet*, and the app takes `importRefused` for *never*. An answer that is not in the app's `NO_IMPORT` (`state/game/replies.ts`), for example 503, lets it try again. The game itself is no longer lost, the phone keeps it since today
2. `packages/core/src/rules/family-quest.ts`: `familyQuest` is `pool[number % pool.length]`, so after a new family quest an older app shows another one than the server. Send the id together with the number
