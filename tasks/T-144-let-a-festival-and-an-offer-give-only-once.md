---
id: T-144
title: Let a festival and an offer give only once
phase: 2
tier: opus
size: M
area: server
status: taken
since: 2026-12-30 15:47
by: 2026-12-29-a
needs: [T-086]
files: [packages/core/src/quests.ts, packages/core/src/state.ts, packages/core/src/player.ts, packages/core/src/guest.ts, packages/core/src/rules/calendar-roll.ts, packages/core/test/quests.test.ts, packages/core/test/saves.test.ts, packages/content/src/live-check.ts, packages/content/src/live-gifts.ts, packages/content/test/live-check.test.ts, apps/server/src/services/live.ts, apps/server/test/live.test.ts, apps/server/test/console/game.test.ts, apps/admin/src/pages/live/texts.ts, docs/SECURITY.md, docs/guides/ADD_A_FESTIVAL.md]
verify: npx vitest run --project core quests saves && npx vitest run --project content live-check && npx vitest run --project server console/game live
parts: []
---

## Goal
An editor changes the running game alone and reaches everybody. So `checkLive` counts what is new in a version, day by day, and refuses more than one person may give away alone (`BALANCE.support`, T-086). But it looks at one version only. Several versions after each other give the same small present again and again, and it takes no more than the
stolen log-in of one editor. Two quieter faults live in the same lines: a quest that is added to a running festival reaches nobody who has its board already, and whoever deletes a running festival takes away presents that families have earned.

## Seen on 30 December, with real players in front of the real server
1. **Switched off and on again, a festival gives everything once more.** `syncEventQuests` in `packages/core/src/quests.ts` forgets the board of a festival as soon as it is not on, and makes a new one with nothing collected when it comes back. One walk of 100 m and 500 buttons, each time. An editor may publish 30 versions an hour, so that is 15 times an hour.
2. **A new id, another first day or a new offer is a new one**, with the whole limit of its own: the run is called `<festival>:<year or first day>` (`eventRun`), a purchase is remembered under the id of the offer (`boughtFlag`). 30 versions an hour are 30 times the limit.
3. **One more quest for a festival that is on** is never seen by a family that has played today: `state.quests.events[key] ??= …` keeps the old board. The console says "It reaches all phones within a few minutes".
4. **A typed festival that is deleted while it is on** takes the presents along that are finished and not collected (300 buttons in the test): `settleBoard` asks `questById`, and there it is gone. When it is switched off instead, they arrive by themselves. The question before a deletion says so since T-086.
5. **An old mistake blocks an emergency.** The check reads the whole version. When a release brings a stricter rule, a festival that was published before and breaks it blocks every other change: switching off a creature, a product, even that festival itself. The only ways out are to repair it, or to delete it with all presents that wait. Nobody has published anything yet, so
   this cannot happen today.

The first two stand in `live_config` and in the audit log with the id of the colleague, so they can be found. They are not prevented.

## Read first
- `packages/content/src/live-gifts.ts`: `newRewards`, `festivalsTogether`, `offersTogether`. This task gives them more to look at, their rules stay
- `packages/core/src/quests.ts` and `rollFestivals`, `due` in `packages/core/src/rules/calendar-roll.ts`; `migrate` in `player.ts`; `events:` in `guest.ts`
- "What is large" in `docs/SECURITY.md`: the same question for a single player. There, everything of the last 24 hours counts as one gift

## Steps
1. **A run remembers what was collected.** `quests.collected: Record<run, QuestId[]>` in the state. `rollFestivals` writes it when a board goes away, `syncEventQuests` reads it when it makes one: such a quest is `claimed` from the beginning. A run whose first day is more than a year ago is forgotten. `migrate` gives old saves the empty one by itself, `guest.ts` takes over only runs of these days, like the boards.
2. **A board follows its festival.** Quests that are new come to it, those that are there keep their goal and their progress.
3. **The last 24 hours count as one version** (`BALANCE.support.hours`). `LiveStore.save` hands `checkLive` the festivals and offers that were on in the versions of that time: those that had begun, and those that were not hidden. `SELECT DISTINCT` over `jsonb_array_elements(config->'events')` keeps that small, because most versions repeat the one before. An error of its own
   says what to do: `gives together with "Feast", which was on until 14:20, more than …: possible again tomorrow at 14:20`. The page does not know the old versions. It shows what the server answers.
4. **`checkLive` knows the published version**, as one more argument: page and server both have it. A festival that has begun is not deleted, only switched off, until 30 days after its last day. And what was published already and has not changed is a warning, not an error.
5. **Tests**, each red before: the five cases above; the memory of a run over a year; the same festival with a corrected text three times an hour (allowed); two festivals planned for different months within an hour (allowed); one that was switched off before it began (takes no room).

## Easy to get wrong
- **An emergency always works.** Switching off a festival, an offer or a creature gives nobody anything: it must never be refused because of something that was published before
- "Has not changed" means the festival itself (`sameData`), not only the message about it. Otherwise 600 buttons could become 60,000 under the same words
- The phone and the server run the same rules, and an older phone does not know the new field. The answer of the server wins, so a board may look open for a moment and then not
- `due()` compares the names of the boards with the festivals that are on. A board that changes under the same name is not noticed there today
- A second person who says yes, as for gifts of the support team, would allow large festivals as well. It needs a page, and at the beginning there is only one person. Decide it again when there is a team
- Do not make the limits wider to get a test green: `BALANCE.support` belongs to `needsSecondPerson` too

**Seen from outside** (2026-12-29-a, T-118, 30 December 16:05 UTC): step 4 has its argument already. `checkLive(live, raw, now, published = DEFAULT_LIVE)` asks before the oldest version of the app grows, and `LiveStore.check` and `ReviewDialog` hand in what is on right now. Use the same one. `apps/admin/test/fake/handlers.ts` does not pass it yet, because my question is only a warning
and that handler reads errors only: an error that needs `published` has to be handed in there as well (`store.live`). `rebase` in `apps/admin/src/live/config.ts` merges `apps`, too.

## Done when
- [ ] Off and on again, as often as somebody likes, gives nobody anything twice: seen with a player in front of the real server
- [ ] Ten versions within an hour, each with a new festival and a new offer, give together at most what one version may give
- [ ] A quest that is added while a festival is on appears on a phone that has its board already
- [ ] Every switch of *Emergency switches* in `docs/DEPLOYMENT.md` still works right after a festival was published, and beside one that breaks a newer rule
- [ ] Both databases are green, and somebody else has tried to get more

## Where it stands
Not begun. It was only reserved, and given back on 30 December when the owner paused the work.
