---
id: T-103
title: Make the charter a gate that a machine holds, not a page that somebody has to remember
phase: 2
tier: sonnet
size: M
area: tools
status: taken
since: 2026-12-30 00:02
by: 2026-12-29-a
needs: []
files: [packages/content/src/words.ts (new), packages/content/src/index.ts, packages/content/src/validate.ts, packages/content/test/words.test.ts (new), packages/content/test/support/sentences.ts (new), packages/content/test/validate.test.ts, packages/i18n/test/texts.test.ts, docs/store/check.ts, tools/test/words.test.ts (new), tools/test/charter.test.ts (new), packages/core/test/charter.test.ts, apps/server/test/accounts/family.test.ts, docs/ENGAGEMENT.md, docs/STORY_BIBLE.md, docs/guides/TRANSLATE.md, docs/guides/ADD_A_SCREEN.md, packages/content/looks/README.md]
verify: npx vitest run --project tools words charter && npx vitest run --project content && npx vitest run --project i18n && npx vitest run --project core charter && npm run store:check
parts: []
---

## Goal
`docs/ENGAGEMENT.md` calls itself a release gate, and its table says for each rule what proves it. For some rules the proof exists under another name, for one (E6) it does not exist at all, and nobody would notice when a proof disappears. The forbidden words of rules E10 and E11 stand in three lists that differ, and the letters to parents, the pages behind links
and the reasons for permissions are checked by none of them. Many people and agents write texts here: the check has to be automatic.

## Read first
- `docs/ENGAGEMENT.md` section 2; `docs/STORY_BIBLE.md` section 3, the last paragraph
- The three lists: `NEVER` in `packages/i18n/test/texts.test.ts`; `FORBIDDEN`, `LANGUAGES`, `SECRETS` in `packages/content/src/validate.ts`; `NEVER`, `BOASTS` in `docs/store/check.ts`
- `packages/core/test/charter.test.ts`: `fieldsOf`, `uses`

## What is there already
- Proofs that exist: E1, E2, E3, E4, E7, E10 in `packages/core/test/charter.test.ts`; E5 in `e2e/outing.spec.ts` ("the campfire tells the day, and its biggest button is Home"); E9 in `apps/server/test/shop/orders.test.ts` ("is never made by a child, nor for a child of somebody else"); E13 in `apps/mobile/test/world-loop.test.ts`
- Not proven today: **E6** ("Notification service test" does not exist, the reminder itself is T-027), **E11** for all texts outside of the game, **E12** ("API review"), **E14** (the numbers come with T-110)
- Texts for players or parents that no word check reads: `apps/server/src/mail/texts.ts`, `apps/server/src/services/letters.ts`, `apps/server/src/routes/link-texts.ts`, `infra/pages.mjs` (`WORDS`), `apps/mobile/plugins/texts/*.json`, `tools/album-page/words.json`, `docs/legal/{en,es}/*.md`. They were scanned on 29 December 2026: today nothing is wrong in them
- `readTasks()` in `tools/tasks.mjs` gives all tasks with `id` and `status`
- `validateContent` runs in `npm run content:check`, in the tests and in the live settings of the server: words that an operator types are checked, too

## Steps
1. **One list**, `packages/content/src/words.ts`:
   ```ts
   export type Why = 'otherGames' | 'pressure' | 'guilt' | 'secrets';
   /** The first word that we do not write, or null. `whys` = only these reasons. */
   export function forbiddenWord(text: string, language: string, whys?: readonly Why[]): { word: string; why: Why } | null;
   ```
   Everything of the three lists goes in, sorted by reason, English and Spanish with the same reasons. New under `guilt`: that somebody is sad, lonely, waits for you, misses you or is disappointed **because you were away or did not pay**. Words alone cannot say that ("waits" is fine on a trail), so take whole phrases and collect them in the test with a good and a bad sentence for each.
2. The three places use it. `validate.ts` keeps its messages, `texts.test.ts` its exception for `harness.`, `check.ts` keeps what only stores forbid (audience, health, platforms, prices, boasts).
3. **`tools/test/words.test.ts`** reads the seven places from above. Texts in program files: all string literals by a pattern (`'…'`, `"…"`, `` `…` ``), no import of `infra/pages.mjs`, because it writes files when it starts. The package `typescript` of this repository has no programming interface any more, do not plan with it. Legal texts: only `pressure` and `guilt`; "damage" is a word of the law. A list of files at the top; a test
   fails when a file of the list is gone, so that a move does not switch the check off quietly.
4. **`tools/test/charter.test.ts`**: reads the table of `ENGAGEMENT.md`. The column "Proven by" now has a fixed form: `` `path/of/the/test.ts`: "exact name of the test" ``, several with a comma, or `T-110` when a task will bring it. Red when a file or a name does not exist, when a row has neither, and when the named task is `done`: whoever finishes it has to write the proof into the table. Fill all 14 rows.
5. **E6 now, without waiting for T-027:** in the same file. Only one file in `apps/mobile/src/state` may use `services.notifications`, nothing in the app asks for a push address (`getExpoPushTokenAsync`, `getDevicePushTokenAsync`), and no server library for push is in `apps/server/package.json`. When T-027 is done, its own test comes into the row as well.
6. **E12 now**, in `packages/core/test/charter.test.ts`: no route in `packages/core/src/routes.ts`, no field of the player's state and no kind of goal of a quest is called like `rank`, `leaderboard`, `highscore`, `referral` or `invite`. The one exception is `POST /v1/family/invite`, the code for the second grown-up of the same family: it gives nothing (`world.parent({ familyCode })` changes no bag and no buttons,
   one line in `apps/server/test/accounts/family.test.ts`).
7. `STORY_BIBLE.md`: the paragraph "Never write" points to `words.ts` instead of keeping a fourth list. `docs/store/README.md` does not change.

## Easy to get wrong
- "There is no hurry" stands in a letter to parents and is exactly right. "hurry up" is forbidden, "hurry" is not; Count Hurry is a person. Same with "secret": "secret sauce" is fine for a grown-up and wrong in a game for children (`SECRETS` stays strict for the content)
- `\b` does not know ñ and accents: `(?<!\p{L})…(?!\p{L})` with the flags `iu`, like the Spanish lists today
- Other languages come (T-010 to T-018, Portuguese): an unknown language must fail loudly in the tests, not fall back to English in silence. `validateContent` may still fall back, with a warning
- A check that is too strict gets switched off. When a good sentence turns red, change the list and add the sentence as an example, never an exception for one file
- The tests read files, so they run in milliseconds: they belong into `npm run check`, not into a script of their own

## Done when
- [x] Add "Hurry up, only today!" and "Tu amigo está triste porque no viniste" to a letter, a legal text, an i18n file and an item, one after the other: each time a test names file, word and reason. Take them out again
- [x] Rename one test that the charter names: the gate is red
- [x] `grep -rn "monsters" packages/i18n packages/content/src docs/store/check.ts` finds only `words.ts`
- [x] All 14 rows of the charter have a proof or an open task, `npm run check` is green (except for three unfinished things of others, named below)

## Where it stands
Begun 30 December, 00:02 UTC. Order of work: the list of words with its test, then the three places that use it, then the texts outside of the game, then the table of the charter with E6 and E12.

- Works: steps 1 to 7. The list of words with a bad and a good sentence for every entry, used by the content, the texts of the app, the stores and `tools/test/words.test.ts` for everything outside of the game. `tools/test/charter.test.ts` compares the table
  of the charter with the tests; 13 rows name tests that exist, two of them an open task as well (T-027, T-074), and E14 waits for T-110. E6, E9 (the numbers) and E12 have new tests
- Proven in a copy of the project outside of this folder, one change after the other, each taken back before the next one:
  - Both sentences of *Done when* in a letter, a legal text, a text of the app and an item, in English and in Spanish: a test and, for items and stores, the command as well name the place, the word and the reason. For an item the place is "item firefly-jar description" and not a file
  - "Only {days} days left" and "Termina en {time}" in a text of the app; a new file `services/birthday.ts` with one Spanish sentence; a renamed test, a renamed browser test, a skipped test, a row that is gone from a table, a test in a folder that nobody runs, T-027 set to `done`, words instead of a proof, a rule taken out of the table: red,
    each with a message that says what to do
  - The rules themselves, broken in the code, and always one of the tests was red that the table names. E1: a seed for money, a ride that brings anybody. E2: a pass that brings experience, three shortcuts a day, free rides that pile up, rides for sale although the operators have switched them off. E3: a night that costs hearts. E4: longer walks, longer days, later nights, a thing that calls
    the sun back. E5: a campfire where Home is small (in the browser, with a style on the running page). E6: a feature that plans a note, a library for push on the server. E7: ten buttons for a new day, a streak, quests of the day. E8: buttons for money. E9: a price on another shelf, a door for grown-ups that lets everybody in, a purchase without asking, a limit of 100 dollars, a child that orders, a store that nobody has opened. E10: an offer with an end, a festival that
    does not come back. E12: a leaderboard, a rank, a goal for new friends, buttons for whoever comes with an invitation. E13: a globe that takes everybody for calm
- Green after the review (30 December, 02:49 UTC): the `verify` command, `content:check` in both languages, `admin check`, `server live accounts/family`, the types of core, content, i18n, tools and admin, biome on all files of this task. In the browser the tests of the rows E5 and E13, the campfire, the story at the fire, the evening, the night and the morning. With the changed heartbeat of the store 994 tests of the app in 36 files
- `npm run check` ran on GitHub, because twenty people share this machine: run 52667083190, 03:04 UTC, commit 83af5e87. Types, looks, content, backlog, privacy and licences are green, and 4,429 tests passed. Red were three unfinished things of others, none of them in a file of this task: the format of `SpeciesScreen.tsx` (T-040), one test in
  `packages/core/test/match.test.ts` (green again ten minutes later) and one in `apps/server/test/family-jar.test.ts` (T-082, rewritten since then)
- Missing: nothing of this task. One gap is left beside it: `release.yml` does not ask for the charter before it sends an app to the stores. That is T-173, and the rehearsal of a release (T-116) waits for it

Found while reading, and decided:
- **Spanish creatures and stories were never checked by `npm run check`** (3,253 texts): `content:check` looks at English only, `--language=es` had to be typed by hand. A test in `packages/content` does it from now on, for every language in `translations`.
- **Two kinds of text in the content were read by no check at all**: the plural of an item and the name of a mix of seeds. Now they are, and a test writes "Hurry up!" into one text of every kind and asks whether the check notices. So a field that comes new cannot be forgotten. The names of players (1,600 pairs) are compared with the
  list as well.
- **The seven places are nine already**: `apps/server/src/services/approval-texts.ts` and `tools/playable/words.json` came while this was written. So the test also finds new files by itself: a sentence with Spanish letters in a program or data file that is not on the list is red. The search proves
  itself with the list: it has to find every place of it, except the one that is English only. A name with an accent in an English sentence does not count, otherwise a line of copyright would be a text for people.
- `forbiddenWord` without `whys` looks for everything except `secrets`: a secret sauce is fine in most texts, only `askTogether` and `gift` ask for `secrets` as well. So nobody has to name the three other reasons in every place.
- "index" is let through although it ends like the word of other games ("index finger", `index.ts`), and so are "mata de albahaca", "tu compra ya está en la mochila" and similar good sentences that the old lists refused.
- New besides `guilt`: words that stood in only one language or only in the store list now count for both and everywhere (hunt, battle and their Spanish forms, "limited time", "download now"), and Spanish commands with an accent ("atrápalo"). No text of today turned red.
- **A countdown can be written, not only built.** "Only 3 days left", "Ends in {time}", "Last day!" were in none of the three lists, although E10 says "no countdowns", and the page of a festival is where somebody will write them first. They are in the list now, and with them the deal of the day, "get yours today" and "come back
  tomorrow for your gift". A date, "a few minutes more" and "half of the daylight is left" stay fine. No text of today turned red.
- String literals are read with `parseSync` of `vite` (it is installed at the root), not with a pattern: a quote inside of a comment or a regular expression, as in `infra/pages.mjs`, would turn inside and outside around for the rest of the file.
- **The language of a text outside of the game** is taken from the file name or from the nearest key or variable that is called like a language. Without any, all lists are tried. Later, a Portuguese word that is bad in Spanish needs its language written beside it.
- **The texts for the stores are read by `tools/test/words.test.ts` as well**, because `store:check` runs by itself only before a release (`release.yml`), and a word should be found on the day when it is written. `brand.json` is no place for texts: it holds the address of the repository, which ends like a forbidden word.
- **The gate reads tests with the parser, not with a pattern**, so a name in a comment or in a text does not count. Rows of a table of examples count (`it.each`), because many mistakes of the content check are such rows.
- **A proof has to lie where tests are run**: `test/**/*.test.ts` of a package or `e2e/*.spec.ts`. A file with another name or in another folder would be found by the gate and run by nobody.
- **A file that the charter names may switch no test off** (`skip`, `only`, `todo`, `fixme` and so on), not even another one. House rule 10 forbids it anyway, no test of the repository is switched off today, and "is this very test off?" would need much more code.
- **E6, push addresses:** `check-privacy.test.ts` already refuses them in the source and in the settings of the app, so the table names those tests instead of a third check. New are: one file in `state` at most plans notes, and neither a library nor an address for push on the server.
- **E9, numbers:** nobody would have noticed a change of the 10 and 30 dollars in `balance.ts`, every test compared with the constant. Now the numbers of the charter stand in a test.
- **E2, "at most 10 % more encounters"** moved from "Proven by" into the rule, it is a promise. No machine ran the simulator then, so the row named T-102; since then a workflow does (`balance.yml`), and the text above the table says so.
- **E12:** a goal of a quest may not be a friend, a present or a trade either: that would be a reward for inviting.
- The test "opening the game every day for a month gives nothing" counted six days. Now it counts thirty, because the charter names it.

**Looked at by 2026-12-29-a** (30 December, from 01:20 UTC), another agent that had not seen how it was built. Repaired, each with a test that was red before:
- **The Spanish word for brother opened the list.** "Tu hermano está triste porque te fuiste" went through, because *hermano* ends like a "no", and "nobody is sad" is allowed. The same with *vecino*, *abuelo Bruno* and an English *knot*. A "no" has to be a whole word now, and after an "and" or a comma somebody else begins:
  "Nobody came, and Mofflin cried because you were away" is guilt.
- **A text full of spaces kept the check busy for half a minute** (800 spaces; a thousand for a minute), and the server runs this check on whatever the console sends, up to 256 KB. Gaps become one space before anything is compared, and a number has at most nine digits: the longest request takes a third of a second.
- **Of 429 typical sentences of other games 129 were found, now 324**: "Final chance!", "Only this week!", "Ends today!", "Don't wait!", "Join now", "Your daily gift", "5 days in a row", "Long time no see!", "Did you forget us?", "¡Termina hoy!", "Faltan 3 días", "No se pierdan la feria", "Olvidaste a Mofflin", "¡Quédate, por favor!".
  What Spanish refused and English did not is the same in both now. The other 105 stay allowed on purpose, because a good text can say them: "Mofflin is sad", "Somebody is waiting for you", "Quick!", "almost gone" (the Mist), "Where are you?" (a game of hiding), "You forgot me" (the joke of a leftover), a code that expires.
  No text of today turned red (9,178 with the plural forms, letters, pages, legal texts and stores).
- **Kind sentences were refused**: "It isn't sad because you were away", "You don't miss anything when you take a break", "Nothing here is your fault", "Nada de esto es culpa tuya", "No estaba solo mientras no estabas". They are allowed.
- **The gate did not see three ways to switch a test off**: `{ skip: true }` behind its name, `context.skip()` in the middle of it, and a table of examples whose `it.each` is gone. And it knew the folders by heart; now it reads them from `vitest.config.ts`, so a package that is taken out of there is noticed as well.
- **The proof of E3 compared ten fields of a player.** An emptied wardrobe, a friend at your side who goes home, a team that falls apart or quests that are gone after a month were green. Now everything has to be the same that is not named in the test, also a field that comes new; "every day for a month" compares everything as well. Ten ways to break the
  rule were tried in a copy: six of them were green before, none is now.
- **E2, E4, E7 and E12 were proven for the moment of buying and by the names of fields.** A pass that doubles hearts, experience or buttons during the walk, or lets more Brumigos wander by, was green, and so were a chime that lengthens the outing before the sunset, buttons for the first campfire of a day, a list of the "top" families
  and a field `score`. Now two walks are compared from start to end, with and without everything that can be bought, and on one day and on two; and everything that can be used or bought is tried before the sunset as well. 24 mistakes were tried in a copy: ten of them were green before, none is now.
- **E13 was proven for the one button that is there.** A second place that opens an encounter would not have to ask whether the phone is calm. `tools/test/charter.test.ts` names the only place now.
- **E5 did not hold for eyes that need large letters.** On the smallest phone the words of "We talked about it" took a second line, and the button became larger than Home (252 x 90 against 288 x 72 points with the largest letters that a button can have). `Button` has `lines` now, and this one keeps to a single line: its words shrink a little instead. `homeIsTheBiggest` finds Home in every
  language, and "Home stays the biggest button for eyes that need large letters" in `e2e/outing.spec.ts` measures it in both.
- **Words that are rude in one country only** (a wish from the journal of 30 December): a fifth reason in the list, `rude`, for all texts. It holds what the writers of the Spanish edition had found by hand and left in comments and in T-026 (a duck, a shell, a drinking straw, a little stick, a ladybird, a moth), and what a dictionary marks. Only
  words that look innocent: nobody writes the others by mistake. The rice ball stays a rice ball, and Uncle Chucho keeps his name. English has a short list as well, because one half of its readers laughs about a "fanny pack". No text of today turned red (9,396).
- **A globe that did not wake up.** Seen while time passed in the real app: whoever looked in at twenty to seven read "The globe is sleeping now", and still read it at nine, without a button for a walk. Nothing about the player had changed, so no screen asked the rules again. The heartbeat of the store (every 30 seconds, and when the app comes
  back) tells every screen now that it is later. Nothing is drawn unless an answer has changed. Tests: "is asked again when only the clock has moved on" in `game-players.test.ts`, "in the morning the globe wakes up by itself" in `e2e/globe.spec.ts`.
- Seen in the real app and right as it is: after a month away the globe says what it says every day, no present, no "we missed you", and hearts, Light, buttons and goals are the same (E3, E7, E11). At eight in the evening a meeting may be finished, then comes the fire, and nobody is sent away in the middle of it (E4). A child opened
  18 screens: no price in real money, no clock that runs down, no word of the list (E8, E9, E10).

Changed outside of the files above, each with a line or two: `ui/controls/Button.tsx` (`lines`), `features/outing/Cards.tsx` (the talk button uses it), `state/game/store.ts` (the heartbeat), `apps/mobile/test/game-players.test.ts`, `e2e/globe.spec.ts`, `e2e/outing.spec.ts`, `e2e/story.spec.ts` and `e2e/support/campfire.ts`, `docs/COMPLIANCE.md`
(offers with an end), `docs/legal/RELEASE_CHECKLIST.md` (5.5), T-116 and T-163.
