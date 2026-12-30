---
id: T-100
title: Prove every sentence of SECURITY.md, and look for what nobody has thought of
phase: 2
tier: opus
size: L
area: server
status: open
needs: [T-079, T-080, T-081, T-083, T-084, T-085, T-086, T-088, T-103]
files: [docs/SECURITY.md, apps/server/test/http/strangers.test.ts (new), apps/server/test/http/reading.test.ts (new), apps/server/src/*, apps/admin/src/*, apps/mobile/src/services/*, tools/test/charter.test.ts (new), tools/test/secrets.test.ts (new), .github/workflows/libraries.yml (new), .github/workflows/containers.yml]
verify: npx vitest run --project server && npx vitest run --project tools charter secrets && npm audit --omit=dev --audit-level=high
parts: []
---

## Goal
The exit test of phase 2 is "no open critical finding", and nobody has looked yet. `docs/SECURITY.md` promises much: most of it is built and tested, some of it is worded for a plan that has changed. After this task every sentence names its proof, strangers and children are tried against **every** route by a machine, and one person (or agent) who has built nothing here has read the rest with the eyes of a thief.

## Read first
- `docs/SECURITY.md`, `docs/COMPLIANCE.md` 8, `docs/legal/DATA_MAP.md` E
- `apps/server/src/http/route.ts` (`Access`, `RouteOptions`), `errors.ts`, `privacy.ts`, `log.ts`; `apps/server/test/http/proofs.test.ts` ("asks for it on every route of the contract"): the pattern for step 1
- `apps/server/README.md`, "Decided for everything between families"

## What is there already
| SECURITY.md | Proof today | Missing |
|---|---|---|
| 2.1 genuine app | `http/proofs`, `adapters/app-attest`, `adapters/integrity` | real phones: T-099 |
| 2.2 signed requests | `http/requests` | - |
| 2.3 intentions only | `play/cheating`, `play/same-result`, `play/sync`; core `strange-input`, `properties` | - |
| 2.4 physics of play | `play/cheating` | - |
| 2.5 limits, work challenge | `accounts/limits`, `accounts/register` | a look at the routes that only have the general limit |
| 2.6 trades write both sides or none | tests of T-081 | they prove it only on a real PostgreSQL |
| 2.7 ledger is append-only and adds up | `db.test.ts`, `cli.test.ts` ("everything adds up") | - |
| 2.8 risk score | rules in `services/signals.ts`, queue (T-085), two nightly rules and the corrected text (T-088) | - |
| 3 purchases | `shop/orders`, `shop/settlement`, `adapters/*-store` | - |
| 4 sealed data, key change, export, deletion | `lib`, `jobs`, `accounts/leaving`, `infra/test.sh` (forget) | "30 days including backups" is 14 + 14, written nowhere |
| 4 position | `http/privacy`; app `privacy-gate`, `net-client`, `realtime`; whole walk (T-038) | - |
| 4 network address 7 days | nothing in the code: a weekly line on the machine (`docs/DEPLOYMENT.md` 6.3) | say so |
| 5 no secret in git | nothing | step 5 |
| 6 no chat, no search, two grown-ups | tests of T-080, T-081, T-026 | - |

`npm audit` runs only for server and console, only for "critical", only when `containers.yml` runs. Actions and images are pinned by their fingerprint, containers run read-only without rights (`infra/compose.base.yml`), logs hold no path, no body and no token.

## Steps
1. **`strangers.test.ts`**, one table `Record<RouteId, …>`: who may use this route (`public`, `player`, `adult`, `console`) and how to call it with good data. The type makes the compiler complain about every new route. A machine tries for each: without a session (401), a child on a route for grown-ups (403 `parentOnly`), a paused player (only what lets somebody leave), a session of a player on `/admin/api/*` and the other way round, and
   every id in path, query and body replaced by a real one **of another family**: always `notFound`, with the same words as for an id that does not exist.
2. **`reading.test.ts`**, what may stand in an answer and in a log line. Register families with marked words (`marker-mail`, a child's word for a creature, a family name, a password, a code), play through friends, gift, trade, order, live line and console, then search all answers to the **other** family, all of `world.log` and all bodies of errors for the marks.
3. **Read with the eyes of a thief.** For each line write one sentence into your journal page: what you tried and what happened.
   - Strings that become something else: SQL (`git grep '\${' -- apps/server/src` beside `SELECT|UPDATE|INSERT|DELETE`: only constants), HTML in mails, link pages and the console, paths on the disk (files of packs, map squares), numbers in queries
   - Two at the same moment: pairing code, order, gift, both yes of a trade, last owner of the console, deletion while a trade is open
   - `services/import.ts`: a saved game that no game can have; sizes; `__proto__`
   - The live line: size and number of messages, lines per person, a line that stays open after the session has ended or the player was paused
   - The console: one stolen password, a code used twice, one person with two accounts as "second person", a page of another website that sends a form
   - Letters: a link works once, ends, and tells nothing about whether an address is known (compare times, too)
   - The app: strange QR codes (`decodeShare`, pairing, friends), links from outside, `openOutside`, leftovers of the test tab in a release build
   - The way of the code: what a pull request of a stranger can run, who can read the secrets of the environment `stores`
4. **Weigh and repair.** *Critical*: a stranger learns something about a child, money or friends can be made or taken, an account or the console can be opened. *High*: the same with rare luck or a stolen phone. Both are repaired here, each with a test that was red before. *Medium* becomes a task, *low* a line in the journal. **This repository is public:** what is critical and not repaired yet goes into a private advisory
   (link in the root `SECURITY.md`), never into a task, a commit message or the journal.
5. **Two machines that stay.** `secrets.test.ts`: no file in git is called `.env`, `*.p8`, `*.p12`, `*.jks`, `*.keystore`, `*.pem`, none holds a private key longer than the invented one in `config.test.ts`, none an e-mail address outside of `example.com`, `brand.json` and the names of licences. `libraries.yml`: `npm audit --omit=dev --audit-level=high` over the whole repository when `package-lock.json` changes, once a week and by hand; take the npm line out of `containers.yml`.
   **What it says on 30 December 2026** (2026-12-30-a): nine advisories, six moderate and three high, and none of them is reached by a player or by a stranger. `node-forge` is only in the command line of Expo, for certificates that we do not use; `minimatch` reads file patterns that we write ourselves (Expo's build,
   and `glob` under `@fastify/static`); `css-select`, `css-what` and `domutils` are loaded by `react-native-svg/css` alone, which nobody imports. The repaired versions of the first two were one to five days old, so they were not taken in a hurry: `npm update minimatch node-forge --package-lock-only` as soon as they are two weeks old.
   For the other three `react-native-svg` has to move first. So the machine needs a list of exceptions with a reason and a date at which each of them ends, otherwise it is red from its first day on.
6. **The text.** A column or a bracket "Proven by" with file and exact name of the test for each sentence; `charter.test.ts` (T-103) reads this document as well. Section 4 gets the true numbers: 14 days of waiting plus 14 days of backups, and who deletes the network addresses, when (`docs/DEPLOYMENT.md` 6.3).
7. **A second reader** who has not seen your list does step 3 again in one or two hours. Compare. What only one of you has found shows how much is still hidden: when that is more than half, a third round.

## Easy to get wrong
- 404 for a thing of others, never 403: "forbidden" tells that it exists
- Faked positions are out of scope on purpose (first lines of the document). Do not "solve" that
- A repair in `packages/core` changes what a replay gives. Phones with the last version go on sending the old commands for weeks: add, never give an old command a new meaning
- `on: schedule` runs only on the main branch of the repository. Until this project has arrived there (T-160), the push of `package-lock.json` is what runs
- Weekly alarms that nobody can act on are switched off soon. A weakness without a repair gets `overrides` in `package.json` or a dated line in the workflow with the reason why it does not reach us

## Done when
- [ ] Every sentence of `docs/SECURITY.md` names a test, a workflow or a person, and none promises more than the code does
- [ ] A new route in `ApiRoutes` does not compile until `strangers.test.ts` knows who may use it
- [ ] The journal has one line for each point of step 3, from two readers
- [ ] No critical and no high finding is open. The date and both readers stand at the end of `docs/SECURITY.md`
- [ ] `npm run check` is green
