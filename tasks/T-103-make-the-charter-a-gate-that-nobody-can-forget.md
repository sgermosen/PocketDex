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
files: [packages/content/src/words.ts (new), packages/content/src/index.ts, packages/content/src/validate.ts, packages/content/test/words.test.ts (new), packages/content/test/support/sentences.ts (new), packages/content/test/validate.test.ts, packages/i18n/test/texts.test.ts, docs/store/check.ts, tools/test/words.test.ts (new), tools/test/charter.test.ts (new), packages/core/test/charter.test.ts, apps/server/test/accounts/family.test.ts, docs/ENGAGEMENT.md, docs/STORY_BIBLE.md]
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
- [ ] Add "Hurry up, only today!" and "Tu amigo está triste porque no viniste" to a letter, a legal text, an i18n file and an item, one after the other: each time a test names file, word and reason. Take them out again
- [ ] Rename one test that the charter names: the gate is red
- [ ] `grep -rn "monsters" packages/i18n packages/content/src docs/store/check.ts` finds only `words.ts`
- [ ] All 14 rows of the charter have a proof or an open task, `npm run check` is green

## Where it stands
Begun 30 December, 00:02 UTC. Order of work: the list of words with its test, then the three places that use it, then the texts outside of the game, then the table of the charter with E6 and E12.

- Works: `packages/content/src/words.ts` with a bad and a good sentence for every entry (`packages/content/test/support/sentences.ts`); `validateContent` uses it and says the reason; the content of every language is checked by a test. The texts of the app and of the stores use the same list. `tools/test/words.test.ts` reads everything outside of the game
- Missing: the table of the charter with its test, E6, E12, the documents, the proof in a copy
- Next step: `tools/test/charter.test.ts`

Found while reading, and decided:
- **Spanish creatures and stories were never checked by `npm run check`** (3,253 texts): `content:check` looks at English only, `--language=es` had to be typed by hand. A test in `packages/content` does it from now on, for every language in `translations`.
- **The seven places are eight already**: `apps/server/src/services/approval-texts.ts` came today. So the test also finds new files by itself: a sentence with Spanish letters in a program file that is not on the list is red.
- `forbiddenWord` without `whys` looks for everything except `secrets`: a secret sauce is fine in most texts, only `askTogether` and `gift` ask for `secrets` as well. So nobody has to name the three other reasons in every place.
- "index" is let through although it ends like the word of other games ("index finger", `index.ts`), and so are "mata de albahaca", "tu compra ya está en la mochila" and similar good sentences that the old lists refused.
- New besides `guilt`: words that stood in only one language or only in the store list now count for both and everywhere (hunt, battle and their Spanish forms, "limited time", "download now"), and Spanish commands with an accent ("atrápalo"). No text of today turned red.
- String literals are read with `parseSync` of `vite` (it is installed at the root), not with a pattern: a quote inside of a comment or a regular expression, as in `infra/pages.mjs`, would turn inside and outside around for the rest of the file.
