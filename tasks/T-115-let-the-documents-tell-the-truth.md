---
id: T-115
title: Let every document tell the truth, and let a test find the next lie
phase: 2
tier: haiku
size: M
area: docs
status: done
needs: []
files: [tools/documents.mjs (new), tools/test/documents.test.ts (new), README.md, docs/ARCHITECTURE.md, docs/MASTER_PLAN.md, docs/SECURITY.md, docs/DEPLOYMENT.md, docs/ROADMAP.md, docs/adr/003-position-stays-on-the-phone.md, docs/guides/ADD_A_GLOBE.md, docs/guides/ADD_A_FESTIVAL.md, docs/legal/RELEASE_CHECKLIST.md, docs/STORY_BIBLE.md, docs/MARKETING.md, docs/research/01-references-and-ip.md, packages/globe/README.md, packages/globe/src/placement.ts, packages/globe/src/types.ts, apps/server/src/mail/templates.ts]
verify: npx vitest run --project tools documents && npm run typecheck && npm run lint
parts: []
---

## Goal
Everybody who continues here knows the project only from its documents. A command that does not exist costs an hour, and a promise that is a little too big ("no position ever leaves the phone") costs trust when somebody reads the code. All sentences are decided below; you write them down, and you write a test that finds dead links, commands and paths from now on.

## Read first
- The table below, then each place in its file: replace the sentence, leave the rest of the line alone
- `docs/legal/en/privacy-notice.md`, the paragraph "What the phone asks our server for": the exact and honest words about the map
- `tools/test/handover.test.ts`: how a test of this folder looks

## What is there already
- On 29 December 2026 all links and anchors of all documents were right (looked at with a throw-away script). Nothing keeps them right
- `node tools/tasks.mjs check` already looks at the paths in the field `files` of the tasks
- Other tasks repair their own sentences, leave these alone: GAME_DESIGN, UX_BLUEPRINT, SAFETY_CONCEPT, COMPLIANCE (T-038, T-039, T-065, T-078, T-079, T-109), ENGAGEMENT (T-103), "rooms are pinned" in ARCHITECTURE 6 (T-083), models in ARCHITECTURE 7 (T-024), the address of the map in `packages/core/src/api.ts` (T-108), the end of an outing before sunset in ROADMAP (T-109), everything about the map service and its files (T-117), `docs/guides/ADD_ITEMS_AND_QUESTS.md` (T-035)

## Steps
1. **The sentences.** Look first whether it is still wrong, then replace:

   | Where | Today | Afterwards |
   |---|---|---|
   | `README.md`, "Honest to parents" | no position ever leaves the phone | your position stays on the phone (for the map it asks for a square as big as a town, without a name) |
   | `docs/adr/003…`, end of "Decision" | (nothing about what does leave) | **What does leave:** the number of the map square (up to four near a border), in a request without a name and without a session; `flavour`, a number from 0 to 63 that about 300,000 areas share; inner, middle or outer part of the globe with a walk; places as slot numbers that only this family can read. The time zone comes from the clock, not from the position. Anything more needs a new decision here |
   | `packages/globe/src/placement.ts` at `flavourOf` | It is the only thing about the placement that leaves the phone. | It is the only number made from the centre that leaves the phone with a command. All that leaves: ADR 003 |
   | `packages/globe/src/types.ts` at `slot`; `packages/globe/README.md`, "Who is around" | The only thing about a place that may leave the phone / Nothing else about a place may leave | Of a place only the slot, its ring and "well or not" may leave the phone (ADR 003) |
   | `docs/SECURITY.md` 1, Accounts | Argon2id-class hashing | scrypt with a salt and a secret pepper |
   | `docs/SECURITY.md` 4, Password | scrypt/Argon2id with a unique salt and a pepper from the environment | scrypt with a unique salt and a pepper from the environment (`apps/server/src/lib/passwords.ts`) |
   | `docs/SECURITY.md` 4, Consent | children play offline as guests without any data leaving the phone | children play as guests, and nothing about them or their game leaves the phone: it only asks for models, map squares and the news of the day, without a name |
   | `docs/SECURITY.md` 7 | Write to the address in `brand.json` | Use the private form named in [`SECURITY.md`](../SECURITY.md) at the root, or write to the address in `brand.json` |
   | `docs/DEPLOYMENT.md` 3.5 | `ASSET_PRIVATE_KEY` | `ASSET_SIGNING_KEY` (that is its name in `keys.ts`, `signing.ts` and both workflows) |
   | `docs/ARCHITECTURE.md` 8, staging | `docker compose -f infra/compose.staging.yml up` | `sh infra/setup.sh staging`, then `sh infra/stack.sh staging up -d --build --wait` |
   | `docs/ARCHITECTURE.md` 9 | types + lint + unit tests + content check; thousands of simulated families; CI also builds … | add "+ backlog"; "a few hundred model families for 60 days"; "`native.yml` builds both apps on the main branch, and on others when the message of the commit says `[native]`" |
   | `docs/MASTER_PLAN.md` 7, phase 4 | Crash-free 99.5 % | Crash-free 99.5 % (Android vitals in the Play Console and Crashes in App Store Connect; the app itself reports nothing) |
   | `docs/ROADMAP.md` 1, before the launch | Quests wait for the walk | take it out, it is built (`packages/core/src/rules/quest-board.ts`) |
   | `docs/guides/ADD_A_GLOBE.md` 3, last row | Names and texts in other languages: `packages/i18n` | `packages/content/src/<language>/` |
   | `docs/guides/ADD_A_GLOBE.md` 4 | `npm run simulate -- --globe <globe>` | `npm run simulate` and the comment "all habits, all globes: every target must stay green" |
   | `docs/guides/ADD_A_FESTIVAL.md`, step 5 | `npm run simulate -- --festival <id>`, or in the harness with the clock in the debug panel | with the button of the festival in the test tab of `npm run dev` (left edge); `npm run simulate` plays all festivals of 60 days |
   | `docs/legal/RELEASE_CHECKLIST.md` 3.1, 5.2, 7.2 | (G2), (G8), (G9) | without the mark: all three are built. (G24) stays until the encounter asks for it (T-033), (G26) until T-109 |
   | `docs/STORY_BIBLE.md`, second line | if the brand changes, only that file and the locale files change | but the texts spell them out as well. A new name means `brand.json` **and** about 140 files: `git grep -il "mirabrilla\|brumigo"`. The name of the database, its user and the containers in `infra/` stay, families never see them |
   | `docs/research/01-references-and-ip.md`, first line of "DO"; `docs/MARKETING.md` 6 ("Before the first poster") and 14 | one edit and not a search; a new name is one file today; the name stands in one file | a new name is an afternoon of work today (see the story bible) and a van full of paper later |
   | `apps/server/src/mail/templates.ts`, first line | our four mails | our mails |

2. **`tools/documents.mjs`**: `documentProblems({ files, read, exists, ignored, scripts })` returns lines like `docs/X.md:12 there is no script "simulat"`. A pure function with everything handed in, so that the test can feed it invented documents. Without arguments of its own it runs over the repository (`git ls-files '*.md'`). It checks:
   - **links** to files inside the repository, relative to the document, and **anchors** against the headings as GitHub makes them (small letters, spaces to `-`, signs away, `-1` for the second equal one), also `<a id="…">`
   - **`npm run <name>`**: the script exists at the root; with `-w <package>` in that package; in a README of a package its own scripts count as well. Not in `tasks/`: a task may bring a new script
   - **paths in backticks** that begin with a folder of the root (`apps/ packages/ docs/ infra/ tools/ tasks/ e2e/ .github/`): the file or folder exists, or git ignores it (`git check-ignore`: settings and built things). Paths with `*`, `<`, `{` or `…` and everything in `tasks/` and `docs/journal/` are left out: a page of the journal tells what was true that day
   Everything inside of code fences is left out, only `npm run` counts there too. Words in double braces (`{{WEBSITE}}`) are filled in later.
3. **`tools/test/documents.test.ts`**: the repository has no problem, and one invented example for each kind of problem and for each exception. Runs with `npm run check`, no new script.
4. Run it, and repair what it finds beyond the table.

## Easy to get wrong
- `AGENTS.md` rule 4 is stricter than the truth ("anything derived from them"). It stays as it is: it is the owner's rule, and ADR 003 names the exceptions
- Do not "improve" other sentences on the way, do not reorder tables, and do not touch the legal texts: a new date there means that every family is asked again
- `docs/MASTER_PLAN.md` 9 and `docs/THIRD_PARTY.md` are written by commands. A change by hand is lost
- Read every file once and keep its headings for the next link, otherwise the test becomes slow

## Done when
- [x] Every row of the table is done or was right already
- [x] A broken link, a wrong anchor, a wrong script and a wrong path in any document make `npm test` red with file and line; take them out again
- [x] The test takes less than two seconds
- [x] `git grep -n "ASSET_PRIVATE_KEY\|Argon2"` finds nothing outside of `tasks/` and `docs/journal/`, and `--globe <` and `--festival <` stand only where they are true (they exist since 30 December, see the decisions)

## Where it stands
**Works:** every row of the table is written, after each fact was looked up in the code. `node tools/documents.mjs` looks at all documents (203 today) in a third of a second and finds nothing wrong, here and
in a fresh copy where nothing is built. `tools/test/documents.test.ts` has an example for each kind of problem and each exception and takes less than a second. In the fresh copy a broken link, heading, command
and path and a link to a built website, each in a real document, made it red with file and line; taken out again it was green. 62 mistakes were built into the tool on purpose, one at a time: the test noticed each.
Another Markdown reader (`marked`) saw the same 458 links, 1,457 paths and 1,345 headings. In the last 80 saved states it would have reported 20 things that were really not there, and nothing else.

**Missing:** nothing that the task asks for. `npm run lint` was red at the end only because of `tools/album-page/page.html:2` (`lang="{{language}}"`), which somebody else has just changed. The test does not know the options behind a command: it would not have found `npm run simulate -- --globe` while that did not exist.

**Next step:** none.

**Decisions**
- *ADR 003 also names the creature:* the part of the globe (`ring`) travels with a walk and with `purify.start` of a wild creature. "Anything more needs a new decision here" only works when the list is complete.
- *`packages/globe/README.md` said the same thing twice.* The comment at `flavourOf` ("the only thing that leaves") was as wrong as the sentence in "Who is around", so both are repaired.
- *ARCHITECTURE 9 also names the recipes:* `npm run looks:check` came into `npm run check` today (T-095). The workflow stands there with its whole path, so that the new test follows it.
- *Both guides name `--globe` and `--festival` again.* The table takes them out because they did not exist. The work of 24 December that came back on 30 December has built both (`tools/simulate.ts`,
  GAME_DESIGN 16), both were tried, and in seconds they say what the author of a globe or a festival wants to know. T-102 still says "do not build them": whoever takes them out again also changes the two guides.
- *The last line of ADD_A_GLOBE* said that a pack comes when a globe is unlocked. Since T-024 it comes while the family is at the last stage of the globe before.
- *STORY_BIBLE says "about 150 files" and leaves `tasks/` and the journal out of the command.* That is what the command counts today (148); a new name does not change what a page of the journal has said.
- *Only `tasks/T-*` and the dated pages of the journal are left out*, not their `README.md` and `TEMPLATE.md`: these describe commands that have to exist.
- *Pages of the journal are also left out for `npm run`*, for the same reason as for paths: whoever renames a script must not rewrite an old page.
- *Paths count anywhere in backticks*, also behind a command (`node infra/pages.mjs --draft`), because a wrong file there costs the same hour. A line number or a heading behind a path is taken off.
- *New documents that are not in git yet are looked at too*, so that their writer hears about a mistake first.
- *`[text][name]` without an address below is not reported*: the pages in `docs/research` write their sources as `[42][43]`.
- *What is there says git, not the disk.* Everything is built on a machine where somebody works. A link to a built thing would be green there and red on GitHub.
- *`tasks/unfinished` always counts as there.* `AGENTS.md` names it, but it is empty while nobody is in the middle of something, `save` empties it at the start of every run, and git has no empty folders. Without this
  the test was red for some minutes out of every five.
- *The README of the factory was asked about in the [journal](../docs/journal/2026-12-30-a.md) (9,000 triangles there, 7,000 in `assemble.ts`). Nothing is wrong:* 7,000 is a creature without its face, 9,000 the
  finished one with all eight faces. Counted in 301 built models: 6,796 and 9,218 in the middle. The limit of 12,000 also means the finished one. T-166 changes that file anyway and can say it with these words.
