---
id: T-117
title: Make the maps of whole countries before the first family asks for them
phase: 2
tier: sonnet
size: L
area: ops
status: done
needs: []
files: [apps/server/src/atlas/outline.ts (new), apps/server/src/atlas/index.ts, apps/server/src/atlas/overpass.ts, apps/server/src/atlas/osm/query.ts, apps/server/src/cli/maps.ts (new), apps/server/src/cli/index.ts, apps/server/src/services/atlas.ts, apps/server/test/maps.test.ts (new), apps/server/test/cli.test.ts, apps/server/test/public.test.ts, apps/server/test/adapters/atlas-service.test.ts, apps/server/README.md, apps/mobile/src/services/net/client.ts, apps/mobile/src/state/device.ts, apps/mobile/test/net-client.test.ts, apps/mobile/test/device.test.ts, infra/compose.maps.yml (new), infra/compose.base.yml, infra/test-maps.sh (new), infra/test.sh, .github/workflows/containers.yml, tools/test/maps-alarm.test.ts (new), infra/production.env.example, infra/setup.sh, infra/check.sh, infra/README.md, .gitignore, docs/DEPLOYMENT.md, docs/ROADMAP.md, docs/legal/DATA_MAP.md]
verify: npx vitest run --project server maps cli public atlas-service && npx vitest run --project mobile net-client device && sh -n infra/check.sh && sh -n infra/setup.sh
parts: []
---

## Goal
Today a square of the map is made when the first family of a town asks for it, by one map service that has read one region. That carries eight families. Wave 2 (22 March 2027) has two countries and the launch (15 May) the whole EU, and then it breaks in four ways: one question every five seconds, forty in the queue, everybody else gets a no; a second country does not fit into the service; a town outside of its region
gets an **empty map that is kept for half a year**; and the answer for a big city (up to 250 MB, `MAX_ANSWER_BYTES`) is taken apart by a game server with 768 MB of memory while families play. So all squares of a country are made before it opens, on a machine of its own, and carried over.
It is also better for privacy. Today the folder of the server shows in which squares somebody has asked for a map, and since which day: with eight families that is where they live. A folder with every square of a country shows nothing.

## Read first
- `apps/server/src/atlas/index.ts`: `createAtlasService`, `Keeper`, `CACHE_VERSION`. `atlas/cache.ts`: `packFolder`. `atlas/overpass.ts`: the constants at the top
- `apps/server/src/cli/command.ts` and `reconcile.ts` (the pattern for a command)
- `docs/DEPLOYMENT.md` 2.5 and 6.1; the service `maps` in `infra/compose.base.yml`
- For step 2: `call` in `apps/mobile/src/services/net/client.ts`, `loadRegions` in `apps/mobile/src/state/device.ts`, `news()` and the last `setTimeout` in `state/start.ts`

## What is there already
- `ATLAS_PROVIDER=files` reads prepared squares from `ATLAS_FILES_DIR` and asks nobody. The folder of the provider `overpass` can be used for it (tested in `atlas-service.test.ts`). `packFolder(folder)` → `{ read(id), write(pack) }`, files `<folder>/12/<x>/<y>.json.gz`, complete or not at all
- `fetchPack` inside of `createAtlasService`: `convertOsm(tile, await client.ask(overpassQuery(tile)), { now })`. Public map servers are refused in staging and production (`PUBLIC_SERVERS`)
- `tileAt(x, y)`, `boundsOf(tile, marginM)` → south, west, north, east; `clipRing(ring, box)`, `signedArea(ring)` in `geometry.ts`
- A globe needs one to four squares (`packsFor`), and all of them: when one is missing the family has no streets. **An empty square is right on the open sea**, so the server cannot simply refuse it
- `services/atlas.ts` answers every failure with 503 `busy` and `retryAfter`, 3,600 when the map service is silent. The phone **sleeps exactly that long, twice** (`client.ts`, `call`). DEPLOYMENT 2.5 recommends to switch the map service off, and then a family in a new town has `region: 'loading'` for two hours: `placeGlobe` does not come back, `news()` does not ask again, and after
  a new start of the app there is no map at all, because the meadow comes only after the failure
- How many squares: about 2,500 for the island of Ireland, 9,000 for Spain, 100,000 for the EU (area divided by the area of one square)

## Steps
**A. Three repairs, before the first family from outside (18 January 2027)**
1. **An empty answer is no map.** `Keeper`: an answer without a single road, house, park, water or spot never replaces a stored square that has something, and counts as fresh for one day, not for `refreshDays`. It is still delivered, because of the sea.
2. **The phone does not sleep for an hour.** `client.ts`: a `retryAfter` above 60 seconds ends the call at once with the error, who called asks again later. `device.ts`: when the squares are not there after three seconds and nothing was shown for this globe yet, `maps.emit(globe, [])`, the calm meadow. `DeviceDeps` gets `timers?: Timers` (`services/shared/timing.ts`) like the world store, in the tests `phone.time`.
3. **"Not yet" is not "busy".** In `services/atlas.ts` an `AtlasUnavailable` without `retryAfterS` becomes `refuse('notFound', 'There is no map for this region yet')`, written to the log as `info`. The phone goes to `'missing'` at once.

**B. The command `game maps OUTLINE FOLDER [--edge] [--older DAYS]`**
4. **`atlas/outline.ts`**: `readOutline(text)` reads the file that [Geofabrik](https://download.geofabrik.de/technical.html) offers beside each extract ([format](https://wiki.openstreetmap.org/wiki/Osmosis/Polygon_Filter_File_Format)): a name, then rings of lines with **longitude first**, each closed by `END`; a `!` before the name of a ring makes it a hole. A `PlainError` names the line that it cannot read.
   `squaresOf(outline)` → `{ inside, edge }`: `inside` = the square with the margin of the question (`MARGIN_M`, export it) lies completely in the outline; `edge` = the outline cuts it, or it lies beside such a square. With `clipRing` and `signedArea` in degrees: area inside minus holes, compared with the area of the box.
5. **`squareMaker(options, tools)`** in `atlas/index.ts` = today's `fetchPack` with its checks, used by the service and by the command, so that both make exactly the same. `OverpassOptions.pauseMs`, default `PAUSE_MS`; the command uses 0, because the service belongs to us. Public servers are always refused here.
6. **`cli/maps.ts`**: pure part `makeSquares(tiles, { make, store, now }, say)` → `{ made, kept, empty, failed }`. A square that is stored is kept, with `--older 150` only when it is younger than 150 days. So the command can be stopped and started again at any time. One line a minute: made, left, how long still. Ten failures in a row: stop, "The map service does not answer".
   A hundred squares and no street in any of them: stop, "The map service knows no streets here. Has it read the right extract?" It ends with 1 while something is missing. Without `--edge` it says how many squares at the edge were left out, and why.
7. **`infra/compose.maps.yml`**, for a machine on which no family plays: `maps` (`extends` from `compose.base.yml`) and `squares` (the server image, `entrypoint: [game, maps]`, `./maps:/maps`, no limit of memory). **`APP_ENV: development`**, because the image is `production` by itself and would ask for all secrets. `infra/maps/` into `.gitignore`. `docker compose -f infra/compose.maps.yml config --quiet` in the job `rehearse` of
   `containers.yml`, if nobody has that file at the moment.

**C. Production reads files**
8. `production.env.example`: `ATLAS_PROVIDER=files`, `ATLAS_FILES_DIR=/data/maps`. Not the folder of the cache: its name changes with `CACHE_VERSION`, and with the next repair of the converter every map would be gone. `overpass` with one region stays possible and is right for staging. `setup.sh` notes `files` without a folder name; `check.sh`: `files` and no square in the folder is a problem.
9. **Documents.** DEPLOYMENT 2.5: "one region in an evening" as today, then "whole countries": machine, extract, outline, command, copy, look. The copy, while families play:
   ```bash
   tar -C infra/maps/ireland -c . | ssh USER@MACHINE 'cd /srv/mirabrilla && sh infra/stack.sh production exec -T server-1 sh -c "mkdir -p /data/maps && tar -x -C /data/maps"'
   ```
   DEPLOYMENT 3.6 (row "Maps"), 6.1, 7 (the line about the map service: every launch country is in the folder, two towns of each were looked at). `infra/README.md`: "Not in the backup": maps no longer come again by themselves, a copy of the `tar` lies on the machine with the backups; one more step in "Moving"; "A wrong or dangerous place": `game quiet` first (T-108), the corrected map comes with the next run, every half year. ROADMAP: take the
   row "Map files from our own server" out. DATA_MAP 4 is silent about the folder: with `overpass` it keeps every square that was asked for, with the day, with `files` nothing.
10. **The real run.** Ireland first, then the country with the Spanish town. A table in DEPLOYMENT 2.5: squares, hours for reading the extract, hours for the squares, memory, disk, size of the `tar`, date. With these numbers decide how the EU is made and write it there. Suggestion: one extract of all of Europe, one outline per country and `--edge`.

## Easy to get wrong
- **`--edge` only when the map service also knows what lies behind the edge**: an island, or an extract that is larger than the outline. Otherwise a family at the border gets half a town. Without it these squares are missing, and that is honest
- At Geofabrik the Canary Islands are not part of Spain, they are an extract of their own under Africa. Two million people live there. Look at the outline of every country before you run it
- A real map machine must never be the machine of the families: reading an extract takes all of its memory and disk
- Sessions in the cloud often cannot reach `download.geofabrik.de`. Then an agent does steps 1 to 9, and step 10 is done on a rented machine by whoever has one. Write the exact lines under *Where it stands* and `leave` the task
- **`overpass` only with one server process.** The queue, the pause between two questions and the lock "somebody is fetching this square already" live in the memory of one process (`atlas/`). Production runs two, so both would ask at the same moment, and turning one big answer into squares holds a process for more than half a second. With `files` neither matters: say so beside `ATLAS_PROVIDER` in `production.env.example`
- The servers remember squares for up to two hours and longer. After a copy: `sh infra/deploy.sh`
- No list of squares in a log of the server, also not in the new `info` line: there it is again what a family asked for. The command may print them, nobody has asked
- A square on the sea is 200 bytes. Keep it, otherwise families at the coast have no streets

## Done when
- [x] Tests: an outline with two islands and a hole, a broken one with the number of the line; the second run makes nothing; an empty answer never replaces a map; ten failures and a hundred empty squares stop it; `retryAfter: 3600` ends at once and 30 is waited for; a square that is not in the folder answers 404
- [x] `game maps` in the image makes the squares of a small outline against a pretended map service, and a server with `ATLAS_PROVIDER=files` hands them out
- [x] Ireland and the second country are made, the table has its numbers, and a globe in two towns of each shows the streets on a real phone (or this is handed over, see above). **Handed over to T-213:** it needs a machine that gets through to Geofabrik, and real phones
- [x] `npm run check` is green, apart from the files of tasks that are still in work (see below)

## Where it stands
**Steps 1 to 9 are built, tested, written down and attacked (30 December 2026). Step 10, the real run, is [T-213](T-213-make-the-maps-of-ireland-and-spain.md):** the files of Geofabrik cannot be reached from here.

**What works**
- A and C with unit tests, B also through `npm run cli` against a pretended map service that was busy at first.
- **Seen with real containers** on GitHub, on Intel and on ARM, after every push: the image makes the four squares of an invented island, makes nothing the second time, the `tar` goes into a running server with `ATLAS_PROVIDER=files`, and it answers 200 for a square of the island and 404 for its neighbour.
- `check.sh` and `setup.sh` were tried with a stand-in for docker (`tools/test/maps-alarm.test.ts`), not yet on a real production machine.
- **Nobody has seen yet:** the real map service (`wiktorn/overpass-api`) with a real extract. In the rehearsal a small program with one street in every square stands in for it.

**Looked at by 2026-12-29-a** (somebody who did not build it, against a pretended map service that lies, falls silent, starts again and knows only a part). It held: two commands at once in one folder that were killed three times (400 squares, none broken, no leftovers), a full disk, half answers, forged numbers of squares,
21 strange outlines. These holes were open, and each one in the code has a test now:
- **An extract that is smaller than its outline left towns without streets for ever.** The first run said "300 without anything in them: right on the open sea only" and ended well; the next one, with the right extract, kept them and said "0". Now they are counted every time, and the command prints three of them as links to openstreetmap.org. No program can know what is
  sea, so a person has to look. The way out is a new folder and not "make the empty ones again": the squares at the border of the small extract are half full, and nothing tells which ones.
- **Two seconds without the map service ended the work of a night:** ten questions into the void take 24 ms. After the second one in a row it rests for 30 seconds now, so the service has four minutes to come back.
- **A town that has lost its streets came back for ever** as "could not be made. Start again: it makes only these". It is a number of its own now, with a link and a way out. It still ends with 1.
- When only the sea was left and the service went away, a stack of file names stood there instead of a sentence. While the service is busy (up to 12 minutes) the command says so, instead of nothing.
- **The folder on the server did tell where families play:** Linux notes when a file was read last, and among 100 squares the two that somebody had asked for stood out. `packFolder` reads without that note.
- An outline without a name lost a corner of the country without a word. A map that was made by a computer with a clock in the future was never "too old". `check.sh` was silent when the word `files` stood in quotes: it asks the server now.
- In DEPLOYMENT 2.5 were missing: a new connection has forgotten the lines with `export`; the last `.tar` has to be unpacked first on a new machine; `--older 0` begins from the beginning after every break, so it is `--older 1`; what each sentence of the command wants from whoever reads it at night.

**`npm run check`, 30 December, 05:53 UTC:** lint, looks, content and tasks are green, and 5,525 of 5,531 tests. Red were only files that others had open at that moment: `e2e/place-globe.spec.ts` (T-071, also the only one that the types complain about), `features/festival` (T-053), `features/creature` (T-041),
`features/wardrobe` (T-045), `approvals.test.ts` (T-063), `settlement.test.ts` (T-167), and `keeper.test.ts` (T-030) took longer than five seconds on a busy machine.

**What was decided, and why**
- **The old map wins against an empty answer for one more day, then it is asked again.** Without the day every single request for that square would ask the map service again.
- **The command holds empty squares back until it has seen the first street.** With the wrong extract a hundred empty squares would lie in the folder, the next run with the right one would keep them, and exactly these towns would have no streets. When only the sea is left to make (a second run with `--edge`), it asks once more for a square that had streets.
- **The command goes through a country in a random order, not from west to east.** The first hundred squares of Ireland are the Atlantic, and it would stop for no reason. The time that is left is honest that way, too.
- **"Had streets before and has none now" ends with 1**, so that somebody looks at it.
- **Two rings that lie on top of each other count as the edge, and an outline without its last `END` is refused.** Both could hide a missing piece of a country.
- **The command always refuses public map servers, the service only warns on the machine of a developer, as before** (there is a test for it).
- **The service `maps` is written down in `compose.maps.yml` now, and `compose.base.yml` extends it, not the other way round.** Compose reads the whole file that it extends, and `compose.base.yml` stops without a `DOMAIN`. For staging and production `docker compose config` says exactly the same as before.
- **`squares` runs as root, with nothing but the right to write into a folder of somebody else.** `infra/maps` belongs to whoever has started the command, and nobody should have to think about that.
- **`infra/test-maps.sh` is new:** the whole way with the real containers and an invented island, after every push. Without it nobody would know whether the image can do it.
- **The `tar` is a file, not a pipe from machine to machine.** It is needed twice, for the server and for the machine with the backups, and this way no key of the server lies on a rented machine.
- **Production does not start with an invented town any more** (`createAtlasService`). `setup.sh` only says so, and nobody has to run it. An empty `ATLAS_PROVIDER` means the invented town as well, and with it the live map leads a family across real streets.
- **`check.sh` looks into the folder only when a server is healthy.** Otherwise one trouble would ring twice, and the second message would send somebody to the wrong place.
- **A square is never deleted on the server any more to repair it** (`infra/README.md`). With files no new one comes, and the families of that town would have no streets.

**Seen from outside** (2026-12-29-a, T-071): the squares have no names of streets, and on the map on which a grown-up places the globe every street of a new town looks like the next one. [T-263](T-263-write-the-names-of-the-streets-on-the-map-of-the-globe.md)
puts them in and raises `CACHE_VERSION`. Whoever makes the maps of whole countries before that has to make them again. T-213 says so in its second step.
