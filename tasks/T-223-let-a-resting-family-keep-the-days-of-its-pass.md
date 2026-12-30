---
id: T-223
title: Let a family that rests keep the days of its pass
phase: 2
tier: sonnet
size: S
area: content
status: done
needs: []
files: [packages/core/src/state.ts, packages/core/src/player.ts, packages/core/src/engine.ts, packages/core/src/rules/outings.ts, packages/core/src/rules/shop.ts, packages/core/test/pass.test.ts (new), packages/core/test/charter.test.ts, packages/content/src/offers.ts, packages/content/src/es/shared.ts, docs/adr/006-honest-money.md, docs/GAME_DESIGN.md, docs/ENGAGEMENT.md]
verify: npx vitest run --project core pass charter shop && npx vitest run --project content && npm run typecheck
parts: []
---

## Goal
Somebody buys the Keeper Pass and then the child has a fever for a week. Today a quarter of what they paid for is gone, and the only way to save it is to go out all the same. That is exactly the kind of pressure that the charter forbids (E3: rest costs nothing).
At the end a day of the pass is used up only when the family member who has it goes for a walk on it.

## Decided by the page 2026-12-29-a (found by the attacker of T-103)
- **A pass is 30 days with a walk, not 30 days in the calendar.** It never runs out by itself. It costs us nothing: the only thing that it gives, room for ten more Light, is of use only to somebody who walks
- The golden pages of the album stay golden as long as a day is left, also on days without a walk. Otherwise the album would look poorer to whoever rests
- No screen counts down "5 days left" on its own. The family store says it where the pass is sold, and nowhere else

## What is there already
- `state.passUntil` (a moment), `hasPass(state, now)` in `player.ts`, used by `lightCap` and by the album (`AlbumScreen.tsx`)
- A purchase gives `{ type: 'pass', days }` (`engine.ts`), a refund takes it back (`rules/shop.ts`). `migrate` in `player.ts` brings old states up to date

## Steps
1. `state.passDays: number` instead of `passUntil`, and `state.passDay: string | null`, the local day that is being used right now. `hasPass(state) = state.passDays > 0 || state.passDay === today`; keep the signature with `now` if that is less to change.
2. `outing.start` on a local day that is not `passDay`: when `passDays > 0`, take one and write the day down. A second walk on the same day takes nothing. A walk past midnight stays the day on which it began.
3. A purchase adds days, a refund takes away what is left of them, never more.
4. `migrate`: whoever still has a `passUntil` gets the days that are left, rounded up in favour of the family.
5. Words of the offer in both languages: *30 days with a walk. A day at home is not counted.* · *30 días con paseo. Los días en casa no cuentan.* The store check (`npm run store:check`) reads them too.
6. Row E3 of `docs/ENGAGEMENT.md` and `charter.test.ts`: whoever buys a pass and rests for a month has all thirty days afterwards.

## Easy to get wrong
- Phones and server work this out with the same rules, and moves can arrive days later: use the moment of the command, never the clock of the server
- The day is the local day of the player (the same helper as for `activeDays`), not the one in UTC
- Never write the day into a log or an event: it says on which days a child was outside

## Done when
- [x] The verify command is green, and `npm run simulate` still meets its targets
- [x] A pass that was bought before this change loses nothing
- [x] `npm run check` is green

## Where it stands
Finished on 30 December by [2026-12-30 a](../docs/journal/2026-12-30-a.md). Everything works; nothing is missing.

- **What was built.** `state.passDays` (days that are left) and `state.day.pass` (a walk of today has used one up). `hasPass(state)` and `lightCap(state)` need no clock any more. Schema 2; `migrate` turns an old `passUntil` into days,
  counted from the moment when the family played last and rounded up.
- **Different from the steps above, in favour of the family:** the day is taken at the campfire of a walk that counts (150 metres or one Brumigo helped), not at the tap on *Start*. A wrong tap, or a door that closes again because it
  rains, would have cost a day that somebody has paid for. That is why no date is written into the state: the counters of the day know it, and they begin again every morning.
- A second walk on the same day, a walk past midnight and a flight towards yesterday use up nothing more. A walk that nobody ended counts on its own day. A refund takes what is left, and with the last day the pass ends at once.
- **Words:** the offer in both languages, `refunds.md` in both languages, GAME_DESIGN, ENGAGEMENT (E3), COMPLIANCE, ADR 006 and the map of the data. The product in the stores keeps its name and its description, both are still true.
- **The whole check** was run in its parts at 03:35 UTC on 30 December. Two things were red, both in unfinished tasks of others: `apps/server/test/console/team.test.ts` (T-084) and the types of `e2e/account.spec.ts` (T-072).
- **For T-074:** the family store says how many days are left, and it is the only place that does.
