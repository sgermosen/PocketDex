---
id: T-112
title: Rehearse a sunny Saturday with two thousand phones on the machine that we recommend
phase: 2
tier: sonnet
size: L
area: ops
status: taken
since: 2026-12-30 04:27
by: 2026-12-30-a
needs: []
files: [tools/load.ts (new), tools/load/* (new), tools/test/load.test.ts (new), packages/content/test/family/model-player.ts, infra/compose.load.yml (new), infra/load.sh (new), .github/workflows/load.yml (new), infra/README.md, docs/DEPLOYMENT.md, package.json]
verify: npx vitest run --project tools load && npx vitest run --project content finish && sh -n infra/load.sh
parts: []
---

## Goal
All families go out when the sun shines: on Saturday between three and six. `docs/DEPLOYMENT.md` 6.1 recommends a machine with 4 processors and 8 GB, and the only measurement we have is "five families that never stop". Nobody knows whether this machine carries the 100 families of wave 2 or the 5,000 of the first launch weekend, and what breaks first. After this task a command answers that, and `infra/README.md` says when the next step of "More players" is due.

## Read first
- `infra/README.md`, the table "Measured with two real servers" and "More players"; `infra/test.sh` (a rehearsal in a copy: the pattern), `infra/compose.production.yml` (two servers), `infra/compose.staging.yml`
- `infra/smoke.mjs`: signing, the work challenge, registering, the link out of the letter, all in plain JavaScript
- `packages/content/test/family/model-player.ts`, `model-outing.ts` (`goOut`): a child that plays a believable outing with the real rules
- `SOON` in `apps/mobile/src/state/game/store.ts`: how often a phone really sends

## What is there already
- A phone sends an action within 2 seconds and pure walking within 60. An outing of 25 minutes is therefore about 60 requests `POST /v1/player/sync` with one to five commands each (an estimate, the recorder below will tell). In front it also asks `GET /v1/live` once an hour, `GET /v1/assets/manifest` once per start, and up to four squares of the map
- `Phone` in `apps/server/test/support/phone.ts` does everything of the app. It needs something with `inject({ method, url, headers, payload, remoteAddress })`: a few lines around `fetch` let it talk to a real address
- The server believes no time that has not passed (`services/guard.ts`): an outing of 25 minutes takes 25 minutes. Playing it quickly gives only refusals
- `PER_NETWORK` (`apps/server/src/app.ts`) = 3,000 requests a minute for one shortened address. Each server process may use 1 processor and 768 MB, the database 2 and 1 GB (`infra/compose.base.yml`), and a process opens 11 of 100 connections
- Production refuses the development proof and `sandbox` payments. The rehearsal therefore runs as `APP_ENV: staging` with the **layout** of production
- Caddy throws away an `X-Forwarded-For` that a stranger sends, and the server believes one step (`TRUST_PROXY: "1"`, `trustHops`). So all pretended families would share one address, unless step 4 changes both in the copy

## Steps
1. **An outing that is recorded first and sent in real time.** `ModelPlayer` gets an optional start state. `Recorder extends ModelPlayer` (`tools/load/recorder.ts`) starts from the state that the server has given (`GET /v1/player`, with its seeds), begins "now", plays the whole outing ahead of time and notes every command with its time; `sys.*` and everything that needs a grown-up is left out. `tools/load/phone.ts` then sends each command when its time has come, in the rhythm of `SOON`, and counts every refusal by its reason. More than 1 % refusals means that the rehearsal is wrong, not the server.
2. **`npm run load -- <kind> --server=http://localhost:18080 --families=100 --minutes=25`.** Kinds of traffic:
   - `morning`: families register, one every two seconds: work challenge, password, letter, the link in it, one child. Hashing a password is the most expensive thing that we do. The sessions go into `.data/load/families.json` (ignored by Git); the other kinds take the families from there
   - `walk`: a grown-up and a child per family set out, arriving over the first five minutes
   - `release`: 2,000 phones start within ten minutes: live settings, list of models, one pack, four squares
   - `line`: open lines (`/v1/ws`), when `apps/server/src/routes/line.ts` exists (T-083). If it does not: one line in *Where it stands* of T-083, so that its builder adds it here
3. **The report**: requests per second, middle, slowest 5 % and slowest 1 % per route, answers "try again" (429, 503), errors, and every ten seconds processor and memory of each container (`docker stats --no-stream`). A small table that can be pasted into a document. `tools/test/load.test.ts` proves recorder, rhythm and report without any server.
4. **`infra/load.sh`**: like `infra/test.sh` in a copy with own names and ports. `infra/compose.load.yml` = staging with two servers as in production, no mail that leaves the machine, `TRUST_PROXY: "2"`; the copy of the Caddyfile gets `servers { trusted_proxies static private_ranges }` in its first block. Now `X-Forwarded-For: 10.x.y.z` of the tool counts, one network per family. Check it first: 200 wrong logins from 200 networks must not lock each other out. In the middle of `walk` the script starts one server anew, as `deploy.sh` does.
5. **`.github/workflows/load.yml`**: by hand and for a push with `[load]` in the message (as `native.yml` does with `[native]`), on a computer with 4 processors. The tool runs on the same one: the numbers mean "at least this much".
6. **Measure**: `morning`, then `walk` with 100, 500 and 1,000 families, `release`. Good is: slowest 5 % under one second, slowest 1 % under three, no 5xx, no lost command, processors under 70 %. Repair what is cheap (an index, a query in a loop), each with the numbers before and after in the message of the commit. What is not cheap becomes a task.
7. **Write it down.** `infra/README.md`: a table *"What one machine with 4 processors and 8 GB carries"*, and in "More players" the numbers at which each step is due. `docs/DEPLOYMENT.md` 6.1 says for how many families the machine is meant; the launch checklist (7) gets: once more against a rented machine of the same size, with the tool on another one.

## Easy to get wrong
- **Never against an address that real families use.** The tool stops unless a request with the development proof is accepted; production refuses it, so production can never be loaded by mistake. No pull request may start the workflow against an address from outside
- Phones of one mobile provider share few addresses: 3,000 requests a minute are about 1,000 phones at once behind the same shortened address. Run `walk` once with everybody in one network and write down what happens: phones must wait and send later, and nobody may lose anything
- A family of the first day is small. Give half of the children a save of 60 days before their first command: `playFamily(content, HABITS[0], n, 60)` returns a guest's `state`, and `POST /v1/player/import` takes it over, cut to `BALANCE.guestLimits`. A hundred creatures weigh more than one
- Twice as fast is not a cheaper test, it is another one. If 25 minutes are too long for the first tries, take `--minutes=5`
- The mail catcher keeps 500 letters (`MP_MAX_MESSAGES`): read each one at once
- No package for load tests: `fetch` and a clock are enough

## Done when
- [ ] `sh infra/load.sh` with 100 families ends without an error and with less than 1 % refusals
- [ ] The tables with 100, 500 and 1,000 families, with date and version, stand in `infra/README.md`, and "More players" has numbers
- [ ] The restart of one server in the middle of `walk` cost nobody a command: at the end the state of each phone and of the server are the same (`samePlayer` in `apps/mobile/src/state/game/same.ts` shows how the app compares)
- [ ] `npm run check` is green, `load.yml` has run once

## Seen from outside
**Seen from outside** (2026-12-29-a, T-117). Two things that are new since today and that `infra/load.sh` can stumble over:
- `compose.base.yml` extends `compose.maps.yml` (the service `maps`). A copy for a rehearsal needs both files, as in `infra/test.sh`. Without the second one Compose stops at once.
- A server with `APP_ENV=production` refuses the invented town. `APP_ENV=staging` still takes it, so pretended phones that ask for squares get some there. The example for production reads a folder (`ATLAS_PROVIDER=files`), and without maps in it every square is a 404.

## Where it stands
**Works** (2026-12-30, tried against one server with its small database): `npm run load -- doors|morning|walk|release|line` (`tools/load.ts`, parts in `tools/load/`), the report, `tools/test/load.test.ts`.
`infra/load.sh`, `infra/compose.load.yml` and `.github/workflows/load.yml` are written; a small run with containers is on its way on GitHub.

**Start it on GitHub:** `node tools/save.mjs --trailer "[load] families=5 minutes=3"`. Read it: `gh api repos/OWNER/REPO/actions/workflows/load.yml/runs`, then the log of the job. The first lines of `infra/load.sh` list the settings.

**Found and repaired (06:20):** the front door had 256 MB; 2,000 open lines need 200 of them, and after the restart of a server Caddy only collected garbage and was killed in the end. Now 1 GB and two processors in `infra/compose.base.yml`.

**1,000 families, 25 minutes** (run 52693891043, 06:34 UTC, before the next two repairs): 158,000 requests, no error, no "try again", middle 9 ms, both servers under 15 % of their processor on average. Two things were not good:
- After the restart of one server all 2,000 lines were back in two seconds and every phone asked two things: slowest 5 % 3.5 s, slowest 1 % 8 s. Repaired in `services/lines.ts` (`welcome`), with a test in `live-line/processes.test.ts`.
- The day of an update (2,000 phones in ten minutes) was too much: both servers at 100 %, 9,600 errors. 80 squares of the map did not fit into the memory for squares (64 MB) and were made again 1,026 times, half a second each. Inventing the town was most of it, so the squares come from a folder now, as in production.
- 5 of 4,000 phones "lost" a creature: the tool tapped a second late, and the creature had moved on by the rules. A tap counts for the moment in the plan now.

**The run of 08:11 UTC (52709375934) was worth nothing for commands:** the plan had times with fractions of a millisecond, and the server refuses a whole letter with one of them. The test did not notice, because the pretended server believed every time; it reads
the letters with `syncSchema` of the real one now. What it did show: with the word in turns, 1,000 phones that came back after the restart waited 0.5 s instead of 8 s (slowest 1 %).

**The run of 10:56 UTC (52735139604, version 1027830):** walks with 100, 500 and 1,000 families, 25 minutes, one server started anew in the middle: 550,640 commands, 6 refused, **nobody lost anything**, phone and server the same at the end.
- 100 families: good. 500: nothing failed, but the slowest 5 % waited 1.5 s. 1,000: 5.7 s, and 146 questions `GET /v1/me` found no answer in 15 s. The machine was busy to 31 %: everybody came at the same second. All lines of a server that began anew end after the
  same ten minutes. Since 13:50 UTC they end and get their first word in turns (`services/lines.ts`: 20 with each tick, 40 a second).
- The day of an update was still too much (3,304 errors): the squares of the map again. Since 13:50 UTC they are packed faster and twice as many are kept (`services/atlas.ts`).
- All behind one address: 4 of 2,000 phones missed something, because the tool planned an outing before the phone had got in. It waits for the door now.

**On its way since 13:58 UTC (52764733574):** `guests` (new: thirty phones bring a whole game at once), `release`, `walk` with 500 and 1,000, `crowd`. Expected at about 16:15 UTC. Its tables belong into `infra/README.md`.

**Seen from outside (2026-12-30-a, 11:44 UTC), for the last round:** since 11:20 UTC all bodies above 16 KB share a room, 16 MB for one network and 128 MB for one process (`apps/server/src/http/bodies.ts`), and whoever finds it full hears *busy, again in 5 seconds*, which the app understands. Are these the right sizes for a container of 768 MB? Let 30 phones from 8 networks bring a
whole game of 2.5 MB at the same moment, and look at the memory and at the answers 503. If it is too tight or too generous, change the two numbers there and say why.
**Tried at 13:56 UTC** (`npm run load -- guests`, one server with 384 MB for JavaScript): 30 games of 2.6 MB from 8 networks, all taken, none sent away, 130 MB more memory, the last one after 9 s. The two numbers stay; the run above looks at the containers.
