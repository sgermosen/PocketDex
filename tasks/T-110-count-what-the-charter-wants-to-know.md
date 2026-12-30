---
id: T-110
title: Count what the charter wants to know, so that the gates of the launch can be checked
phase: 2
tier: sonnet
size: L
area: server
status: taken
since: 2026-12-30 15:47
by: 2026-12-29-a
needs: [T-086]
files: [packages/core/src/api.ts, packages/core/src/balance.ts, apps/server/src/db/migrations/023_charter_numbers.sql (new), apps/server/src/services/day-book.ts, apps/server/src/jobs/metrics.ts, apps/server/src/services/numbers.ts (new), apps/server/test/jobs.test.ts, apps/server/test/play/sync.test.ts, apps/server/test/console/numbers.test.ts, apps/server/test/console/charter.test.ts (new), apps/server/test/console/played.ts (new), apps/admin/src/pages/overview/*, apps/admin/src/charts/*, apps/admin/src/lib/format.ts, apps/admin/src/styles/pages.css, apps/admin/src/styles/tokens.css, apps/admin/src/styles/charts.css, apps/admin/src/styles/base.css, apps/admin/test/fake/metrics.ts, apps/admin/test/charts.test.ts, apps/admin/test/overview.test.ts (new), apps/admin/test/tokens.test.ts, apps/admin/test/format.test.ts, packages/core/src/rules/outings.ts, packages/core/src/index.ts, packages/core/test/outings.test.ts, apps/server/README.md, docs/legal/DATA_MAP.md, docs/legal/en/privacy-notice.md, docs/legal/es/privacy-notice.md, docs/legal/STORE_FORMS.md, docs/MARKETING.md, docs/ENGAGEMENT.md, docs/ROADMAP.md, docs/ARCHITECTURE.md]
verify: npx vitest run --project server jobs console/ play/sync && npx vitest run --project admin && npm run legal && npm run typecheck
parts: []
---

## Goal
Charter rule E14 and `docs/MARKETING.md` 11 name four numbers that decide whether the game goes on: played together, outings that end at the campfire, metres per screen minute, walking in week 6 against week 2. Only the first exists. Nobody can count afterwards what was not written down on the day, so this has to be in place **before the first family of wave 1** (18 January 2027), and the gate of wave 2 cannot be checked without it.

## Read first
- `docs/ENGAGEMENT.md` E14; `docs/MARKETING.md` 6 (gates) and 11; `docs/legal/DATA_MAP.md` D and the row `metrics_days`
- `apps/server/src/services/day-book.ts`, `apps/server/src/jobs/metrics.ts` (all of both), `AdminNumbers` (T-086)
- `finishOuting` in `packages/core/src/rules/outings.ts`

## What is there already
- `player_days(player_id, day, meters, active_ms, purified, talks, outings, trades, species)`, 90 days, written by `DayBook.record(after, events)` with every sync. `meters` leaves out the joystick (except in gentle mode), `active_ms` runs only while the game is in front: exactly the two sides of "metres per screen minute"
- `player_days.outings` counts **starts**. Whoever starts and stops five times has five
- `outing.ended { outing, grants, forgotten?: true }`: `outing.together` = two thumbs at the beginning, `outing.meters`, `outing.purified`; `forgotten` = the app was closed and the outing ended by itself after three hours. The rules themselves count an outing only from `BALANCE.limits.campfireMinMeters` (150 m) or with one creature helped
- `metrics_days`: one row per UTC day, sums without a person, kept for ever; the job `metrics` adds up the last nine days again, because phones may have been offline
- `playedTogetherShare`: a grown-up **and** a child with own profiles on the same day. A family with one phone is never counted, although it may walk hand in hand every day
- `AdminMetrics` in `packages/core/src/api.ts`; the page `apps/admin/src/pages/overview/overview.tsx` with `Tile`, `Together`, `ColumnCard`; words in `texts.ts`; the pretend numbers in `apps/admin/test/fake/metrics.ts`

## Steps
1. **`023_charter_numbers.sql`**, only additions (the older server goes on writing while the new one starts): `player_days` gets `ended`, `campfires`, `together` (`INTEGER NOT NULL DEFAULT 0`); `metrics_days` gets `active_ms BIGINT`, `ended`, `campfires`, `together`; new table `metrics_weeks(began DATE, week SMALLINT, families INTEGER, walked INTEGER, meters BIGINT, updated_at BIGINT, PRIMARY KEY (began, week))`.
2. **DayBook**: for each `outing.ended` that was a real one (150 m or somebody helped, the same rule as in `finishOuting`; put it into one exported function in `packages/core` and use it in both places): `ended` + 1, `campfires` + 1 when it was not `forgotten`, `together` + 1 when `outing.together`. These three are **added** to the stored row like `trades`, the others replace.
3. **Job `metrics`**: the new sums of a day. And the weeks: `began` = Monday (UTC) of the week in which a family was created, `week` = 1 to 12, counted in sevens of days **from the day of each family**. Per pair: how many families began (never falls when one is deleted, as `new_families` does), how many of them walked in this week, all their metres. Only weeks that are running or ended less than nine days ago are added up again; older ones stay as they are.
   So a family that leaves counts as 0 metres from then on. Leaving it out would make the number better than it is.
4. **Contract.** Each entry of `AdminMetrics.days` gets `screenMinutes`, `ended`, `campfires`, `outingsTogether`. New field, for the last 28 full days:
   ```ts
   charter: {
     /** Outings that began with two thumbs. 0-1, null = fewer than BALANCE.limits.smallGroup outings. */
     together: number | null;
     campfire: number | null;
     metersPerMinute: number | null;
     /** Metres in week 6 divided by metres in week 2, of all families that began 6 to 12 weeks ago. */
     weekSix: { share: number; families: number } | null;
   };
   ```
   `smallGroup` = 5, families for `weekSix`: with fewer nobody learns anything about the game, only about a family that we know.
5. **The page.** A new first row *"What we steer by"* with four tiles: *Set out as two* (good from 60 %), *Ended at the campfire* (70 %), *Metres per screen minute* (compared with the 28 days before), *Week 6 against week 2* (50 %). Each with one sentence of what it means, `null` as *"Too few families to say"*. `playedTogetherShare` keeps its card, its text gets *"Only families with more than one phone can be seen here."*
   Screen minutes are drawn in grey, without an arrow that praises growth: more minutes and the same metres is a bad day.
6. **Texts for people.** DATA_MAP D (row `player_days`) and the row `metrics_days` with `metrics_weeks`. Privacy notice, row "Activity", both languages, with a new date in the head: *"… creatures helped, conversations counted, outings (begun by two? ended at the campfire?)"*. *"… criaturas ayudadas, conversaciones contadas, paseos (¿los empezaron dos? ¿terminaron en la fogata?)"*. Do it before wave 1: later a new date means that every family is asked again.
   MARKETING 11: the three "Missing" become the name of the tile. ENGAGEMENT E14: file and exact name of the test instead of `T-110` (`tools/test/charter.test.ts` is red otherwise). ROADMAP 5: take out "Numbers of the charter".

## Easy to get wrong
- Never a list of families, never a number for one family, no comparison of children, in no route and no export. The family report of the parents stays as it is: a parent does not need to know "0 of 3 ended at the campfire"
- Guests are counted nowhere, and that stays so. Nothing new leaves the phone for this: all of it follows from moves that the server already replays
- A replay after a lost answer must not count twice: `DayBook` only sees events of moves that are new (`play/sync.test.ts` sends the same command twice and late)
- The outing that ends by itself after midnight belongs to the day on which the event is played back, not to the day of the start. One of 200 will be on the wrong day, that is fine
- `metrics` runs on one of two servers, may stop in the middle, and may run twice: every statement replaces, none adds to what is there
- The mode "sandbox" and invented families of `seed-demo` exist only outside of production; the page shows them like real ones

## Done when
- [x] Tests with a chosen clock: an outing of 100 m does not count, a forgotten one counts as ended without a campfire, the same sync twice counts once
- [x] Six families, two of them deleted in week 4: `weekSix.share` counts their metres of week 2 and nothing afterwards; with four families it is `null`
- [x] The old rows of `metrics_days` still open the page (zeros, no error)
- [x] You looked at the overview at 1440 and at 390 points, light and dark, with the pretend numbers
- [x] The table in `docs/MARKETING.md` 11 has no "Missing" any more, `npm run check` is green

**Seen from outside** (2026-12-29-a, 09:19 UTC, by the builder of T-081, read and not tried): `DayBook.record` books a `trade.done` on `after.day.dayKey`, and that is the last day on which somebody played, because an approval reaches people who are away. So a trade counts on an old day, never for somebody who has not played yet, and it can bring back the
line of a day that the nightly job has already deleted. `metrics.ts` counts trades in the table `trades`, so only the export of a family shows this number. Give trades the day of the server, or leave the column out of `player_days`.

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**The very next step:** three small faults that no test notices yet. The builder put 22 faults into a copy on purpose, 19 were found:
1. `services/numbers.ts:240`: without `FILTER (WHERE active_ms > 0)` a day of which only the metres are known makes *Metres per screen minute* too good
2. `jobs/metrics.ts:81`: without `GREATEST(…, 0)` the day before the first one (a phone behind our clock) counts as another week than the first
3. `jobs/metrics.ts:77`: without `monday + 7 * week - 7 >= $3` a week of which some days are deleted already is written again, with less in it

Each wants a case in `console/charter.test.ts` or `console/numbers.test.ts` that is red with the fault. Then the line for `services/numbers.ts` from T-106 (*Seen from outside*, at the end), with its case. Then the second pair of eyes, `done`, and T-111 can begin.

**Works** (16:55 UTC, 30 December): everything that the steps ask for.
- **Core and server:** the rule `isRealOuting` in `core`, the contract, `023_charter_numbers.sql` (on GitHub, so it is never changed any more), the day book, both jobs, `AdminNumbers`. Tests: `console/charter.test.ts` (11), `console/numbers.test.ts` (11), `play/sync.test.ts`, `jobs.test.ts`.
- **The page**, in small files in `apps/admin/src/pages/overview/`: the first row `charter.tsx`, `tiles.tsx`, nine charts that share `column-card.tsx`, `outings.tsx`, `together.tsx`, `since-the-start.tsx`. Tests: `overview.test.ts` and `charts.test.ts`. Looked at at 1440, 1024, 768 and 390 points, light and dark, for 7, 30 and 90 days, with many families, with few, with too few and on the first day.
- **Texts:** DATA_MAP D and H, both privacy notices, STORE_FORMS, MARKETING 11, ENGAGEMENT E14, ROADMAP, ARCHITECTURE, README of the server. Letters to T-106 (what we keep of a day, and for how long) and to T-087 (the crowd needs days of play) are in their files.

**Missing:** `npm run check`.
**Very next step:** the verify command, then `npm run check`.

**Decided, with the reason**
- **`GREATEST` for the weeks, too** (families, walked, metres), as T-086 decided it for the days. A family of the Monday can leave in its week 4 while week 2 of the family of the Sunday is still open: a plain replacement would lose the metres of week 2. It stays harmless to run twice.
- **`metrics_weeks.families` comes from `sum(new_families)` of `metrics_days`**, not from `families`: the row of week 6 is written for the first time when some of them have left already, and would know only those who stayed.
- The daily job `old metrics` looks at the weeks of the last 90 days again. A phone that comes back from a long holiday counts in the days, so it has to count in the weeks. Nothing can become less by it.
- **Fewer than five FAMILIES, not outings, are `null`**: five outings can be one family. For week 6 five of them must have walked in week 2, because five accounts of which one walks are a number about that one.
- **The four new numbers of a single day are `null`, too, when only one to four families were out.** The task says "never a number for one family, in no route", and the page of wave 1 (8 families) would say on most days what one of them did.
- `charter.metersPerMinuteBefore` is new beside the contract above: the page loads 15 days when somebody looks at one week, so it cannot compare 28 days with the 28 before by itself.
- **Children can be left out with one line:** `COUNTED_ROLES` in `services/numbers.ts` (question L3 for the lawyer, asked by T-106). All sums and shares use it.
- **Trades leave `player_days`** (the letter above). The export lists every trade anyway, and the report never showed them. The column itself goes with a later version: the older server still writes it while the new one starts.
- Whoever only opens the game, so that a forgotten walk of yesterday ends, has not played today: `active_players` and `playedTogetherShare` do not count a day with nothing else in it.
- The three new columns are in the family's own copy of its data (`export.ts`), because Art. 15 GDPR asks for it. (T-106 has put them in at 16:30 UTC: that file was still in its hands. `accounts/leaving.test.ts` compares the names with the columns of the table, so the next new number cannot be forgotten. `trades` is out.) "No export" above means the lists of the console. The report of the parents stays as it is.
- **`playedTogetherShare` is `null`, too, with fewer than five families that played.** It is one of the four numbers of E14, and "0 %" of one family is a number about this family. T-086 said 0 when nobody played.
- **The older numbers of the route obey the same rule.** T-086 wrote "no number about one family on this page" and the leader "no number may ever be about one person", but with 8 families in wave 1 the page would say "Today so far: 1 family, 2.4 km, 3 Brumigos helped". So everything that says what people DID on a day is `null` when only one to four families were out, and what has been done since
  the start is `null` until five were out on one and the same day. How many they are, how many are new and the money stay: the first says why the rest is missing, the last is in the books (DATA_MAP: every role sees the sum of money).
- **"Since the start" adds up only the days about which the page speaks**, also for the creatures and how rare they are, and says how many days are missing. With all days in it, whoever compares two evenings would know what the only family of that day did, and in wave 1 we know these families by name.
- **The server rounds shares to whole percents** and metres to one digit, as the page shows them. With all digits 0.6842105 is plainly 13 of 19, and with the days that are open somebody could work out what happened on a day of which nothing is said.
- **`kilometresPerFamily` is new beside the contract above.** MARKETING 11, the gate of wave 4, asks for the kilometres of an active family in a week, and "kilometres divided by active families" never gave them: a family that goes out twice a week looked three times better than it is. The sums of the days cannot know whether the families of two days are the same, so it comes from `player_days`:
  the last seven full days, all people of a family together. It stands below the title of *Kilometres walked*.
- So the tile *Walked* is the average of a day and no sum any more, and in the 90 days every column of every card is the average of a day in this week. A sum with days missing in it would be wrong, and the number of the card and its columns have the same size now.
- Averages under ten keep one digit: one new family in nine days is "0.1 a day". "0" would say that nobody came.
- A share is good as soon as it READS like the goal: 59.6 % is written as 60 %, and "60 %, not yet: good is 60 % or more" would look like a mistake of the page.
- On the first day of the game a card has its title and one sentence, without a chart and without "0 of 0".
- **Charts of the outings are columns of two parts** (what we want in colour below, everything else in grey above) and not three lines: two of the lines would lie on each other. The minutes stand alone, in the same grey, without an arrow.
- The colour `--chart-quiet` was measured, not chosen by eye: 3:1 on the card, and far enough from the blue for people who do not see red or green.
- A legend stands under the title when the card is narrow, and in a grid of two columns the odd last card takes the whole line. Nine cards would leave a hole there.

**Known limits**
- Whoever never opens the game again has never ended the last walk, so that one is missing in "ended at the campfire". One per player at most.
- The rule about small groups is a rule of the page and of its route. The table `metrics_days` keeps a day with one family as well, for ever (DATA_MAP says so, and T-106 has the question for the lawyer).
- Whoever looks twice at the same day sees what has come in between. When that was one late family, it is what this family did, but nowhere stands which one it was.

**Seen from outside** (2026-12-29-a, 17:10 UTC, from T-106): your question 5 is decided, thank you for it. What fewer than five families did on a day goes after 90 days, when no job asks for that day any more: `forgetSmallGroups` in `jobs/cleaning.ts`. How many they were and what was paid stays. In the same way the rows of `metrics_weeks` of a group of fewer than five families; when more began and only four still walk, everything stays, as your test wants it. The notice says so, and question L3 has the half sentence.
One line in `services/numbers.ts` should know it: the console may ask for 400 days, and of such an old day nothing but zeros is left, so `teller()` takes it for a day on which nobody did anything and says `0` instead of `null`. `const isOpen = isGroup(families) || !(families || done.some(Boolean));`, and a case in `console/numbers.test.ts`. The page shows 90 days at most, so nobody sees it today.
