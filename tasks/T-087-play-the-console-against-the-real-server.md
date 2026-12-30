---
id: T-087
title: Play the console in a browser against the real server, and measure its pretend server against it
phase: 2
tier: sonnet
size: L
area: admin
status: taken
since: 2026-12-30 15:47
by: 2026-12-29-a
needs: [T-021, T-084, T-085, T-086]
files: [apps/server/src/cli/seed-demo.ts, apps/server/src/cli/demo-crowd.ts (new), apps/server/test/cli.test.ts, apps/server/test/console/pretend.test.ts (new), e2e/console.spec.ts (new), e2e/support/console.ts (new), e2e/support/ports.mjs, apps/admin/test/walk/visitor.cjs, apps/admin/test/walk/flows-basics.cjs, apps/admin/test/fake/guard.ts, apps/admin/test/fake/handlers.ts, apps/admin/test/fake-server.test.ts, apps/admin/README.md]
verify: npx vitest run --project server console/pretend cli && npx vitest run --project admin && npm run e2e -- console
---

## Goal
All tests of the console run in front of a pretend server that we wrote ourselves. It can say something else than the real one, and nobody would notice until a colleague cannot help a family. After this task the same people do the same work in a browser in front of the real server, and a test finds every answer in which the two servers differ. Where they differ, the real one is right.

## Read first
- `apps/admin/test/walk/visitor.cjs` and the three files `flows-*.cjs` beside it: sixteen pieces of work, written once, used here a second time
- `e2e/support/stand.mjs`, `e2e/support/ports.mjs` (`ports.admin` is free and meant for this), `e2e/playwright.config.ts`
- `apps/server/src/cli/seed-demo.ts` and "the demo family" in `apps/server/test/cli.test.ts`
- `apps/admin/test/support/console.ts`: the client of the console without a browser

## What is there already
- `Visitor.start(browser, { role, url, pictures, theme, size })`, `signIn(role, { password, code })`, `expecting(statuses, action)`, `open(hash)`, `picture(name)`, `inspect()`, `stop()` (fails when the browser reported a problem). `browser` may as well be the one of a Playwright test
- `EMAILS`, `PASSWORD`, `CODE` in `visitor.cjs`: olive, edda, sami, vera and nils (a newcomer) at example.com. The pretend server takes `123456` from everybody
- `tour(visitor, suffix)` in `walk/tour.cjs`: opens all pages. `walk/serve.cjs`: how the console is built with `VITE_ASSET_KEY`
- `makeAssets(now)` in `apps/admin/test/fake/assets.ts` and `demoAssetKey()` beside it: a list of downloads that is really signed. `oneTimeCode(secret, at)` in `fake/totp.ts`
- `checkOtp` on the server takes the step of now, the one before and the one after, each only once (T-084)
- `seedDemo(services, clock, { until, tz })`: one family that has played for four afternoons. `accounts.open`, `families.addKid`, `families.changeSafety`, `orders.create`, `orders.confirm`, `settlement.refund`, `signal(db, playerId, rule, detail, now)`, `nickname(seed)` of core
- The server shows a built console under `/admin/` (`ADMIN_DIR`). An empty variable means "not set" and wins over `.env`

## Steps
1. **A crowd.** `seed-demo crowd` (`takes: '[crowd]'`; without the word everything stays as it is, any other word is a `UsageError`). `seedCrowd(services, clock, { until })` in `demo-crowd.ts`: 14 families, `crowd-1@example.com` and so on, with one grown-up and one or two children each, opened on different days of the last eight weeks: **more than 25 players**, so that there is a second page. One password hash for all,
   thrown away: nobody logs in as them. Three children with signals (`forged` and `speed`; `receipt` and `daily`; only `time`), so that **two** stand in the risk queue and one does not. With one buyer (`changeSafety(session, id, { purchases: 'on' })`, provider `sandbox`): two orders that are delivered, one given back, one declined (`decision: 'decline'`, `confirm` throws, the order is `failed`). A new call replaces the old crowd,
   like `seedDemo` does. No play: `seedDemo` has it. The whole crowd in less than ten seconds.
2. **The stand**, a fixture for one worker in `e2e/support/console.ts`, so that nobody pays for it who tests an album:
   - build the console into a folder of `folders` (new `console`), again only when `apps/admin/src` or `packages/*/src` have changed (like `sources()` in `stand.mjs`), `VITE_ASSET_KEY` = `demoAssetKey().publicKey`
   - an empty data folder (new `consoleData`), in it `assets/manifest.json` with the list of `makeAssets`
   - environment for all commands: `APP_ENV=development`, `DATABASE_URL=` (empty: otherwise a `.env` could lead to a real database), `DATA_DIR`, `ASSETS_DIR`, `ADMIN_DIR`, `HOST=127.0.0.1`, `PORT` and `PUBLIC_URL` from `ports.admin`, `RATE_LIMIT_SCALE=1000`, `LOG_LEVEL=warn`
   - one after the other, because the embedded database allows one process at a time: `migrate`, `seed-demo`, `seed-demo crowd`, `create-admin olive@example.com` (the password stands behind `One-time password: `), then the server; wait for `/healthz`
   - the first steps of olive with the `Client` of the console: log in, `PASSWORD`, link an app. She invites edda (editor), sami (support), vera (viewer), who do the same. nils gets an account and nothing else
   - at the end SIGTERM to the server that you started, by its process
3. **People with real codes.** `options.people` for `Visitor`: `{ email, password, code() }` for each role; without it the invented ones of today. The `code()` of the stand never waits: the step of now, if it was used the next one, if that was used too a recovery code (each person has ten). `signIn` puts a code with more than six characters into the other field ("I do not have my phone").
   In `firstVisit` the right code always comes from the page: text of `.link-secret code` without spaces, then `oneTimeCode`. The pretend server accepts it as well, so there is one way for both.
4. **`e2e/console.spec.ts`**: one test for each entry of the three `flows`, in the order of `walk-through.cjs`, and before them the tour in one look (1440 × 900, light). The same data for all, one after the other. Pictures into `.shots/console/`. One new flow only for the real server: sami looks at a player, gives 150 buttons, and olive finds both in the audit log with the right address.
5. **What the two servers answer**, `pretend.test.ts`: the same list of calls goes through the `Client` of the console to both, as every role. For the real one: `startWorld()`, `world.clock.set(Date.now())` (the client signs with the time of this computer), `colleague(world, role)`, and a `fetch` that calls `world.app.inject`. The list: every route of `ADMIN_ACCESS` once with good data; unknown ids; reasons that are too short;
   an own request; a second yes; a refund of a failed order; live settings with an old version, with a mistake, with an unknown field; an address that is taken; wrong password, wrong code, weak password; a nonce with one character; a timestamp `now`. Compare the result (done, or `kind` and `code` of the `Failure`) exactly, and the names and types of all fields of the reply, taken together over all rows of a list. What may be different stands in one short table in this file, each with a reason.
6. **Bring the pretend server in line.** Known already: a bad nonce and a bad timestamp are `signature` for the real one (`replay` and `clock` here); names of jobs; recovery codes `XXXXX-XXXXX`; `player.view` at most once an hour; pet names are `'*'`. Two tests in `fake-server.test.ts` describe the old answers for nonce and timestamp: change them together with the behaviour, delete none.
7. **README of the console**: `npm run e2e -- console` is the proof, `npm run walk` is the quick look in all sizes, `dev:demo` is for looking around. "Add a route" gets a line: into the list of `pretend.test.ts`. A crowd for `npm run dev`: `npm run cli -w @game/server seed-demo crowd` while the server is stopped.

## Easy to get wrong
- `seed-demo` is refused in production. The crowd has to be as well, before anything is opened
- The server of `stand.mjs` has its database in memory and is another one. Do not change `playwright.config.ts` for the console
- A flow that only works on the pretend server has found something. Look at the server first; make a flow weaker only when the task that built the route says so
- `Visitor.stop()` fails for every unexpected status in the console of the browser. A 401 while switching off vera is expected, a 500 never
- Codes: two sign-ins of the same person in the same second need two different codes
- The first run builds the app **and** the console. Give the fixture four minutes, not the tests
- No picture and no file of this run goes into git (`.shots/`, `.data/` are ignored)

## Done when
- [ ] `npm run e2e -- console` is green twice in a row, and also while `E2E_PORT=30100 npm run e2e -- console` runs beside it
- [ ] `npm run walk -w @game/admin` is green as before
- [ ] You have changed one reply of the real server for a moment, and `pretend.test.ts` has noticed it
- [ ] You have looked at the pictures of Players, Risk queue, Orders and Overview: they look like a game with families in it
- [ ] `npm run check` is green

## Where it stands
Not begun. It was only reserved, and given back on 30 December when the owner paused the work.

**Seen from outside** (2026-12-29-a, 16:50 UTC, from T-110), because the overview has changed since your task was written:
1. **A crowd without play leaves the overview silent.** What people did on a day is `null` when only one to four families were out on it, and the page then says *Too few families to say*. So the crowd needs days: at least five families out on the same days of the last weeks, and at least five that began 48 days ago or earlier and walked in their second week, otherwise *Week 6 against week 2* says nothing. That means
   rows in `player_days` with `meters, active_ms, purified, talks, outings, ended, campfires, together, species` (`play()` in `test/console/played.ts` shows how), `families.created_at` in the past, and then once `rollUpOldDays(base)` and `rollUpMetrics(base)` of `jobs/metrics.ts`: the charts and the sums read `metrics_days` and `metrics_weeks`, so before these two have run the page is empty.
2. **For the comparison of the two servers:** these fields of `GET /admin/api/metrics` may be `null`: in `days` `kilometres`, `screenMinutes`, `ended`, `campfires`, `outingsTogether`, `purified`, `talks`, `trades`; in `totals` `kilometres` and `purified`; `playedTogetherShare`; `kilometresPerFamily`; everything in `charter`; `topSpecies` and `rarity`. A server with only the demo family answers `null` for them (and 0 for a day on which nobody was out), the pretend one is full of families. With the crowd above both have numbers.
3. **Words that a test can look for:** *What we steer by*, *Set out as two*, *Ended at the campfire*, *Metres per screen minute*, *Week 6 against week 2*, *Walked a day*, *How outings ended*, *How outings began*, *Minutes on the screen*, *per family in the last 7 days*, *Too few families to say*, *Too few families on each day*.
