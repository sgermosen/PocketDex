---
id: T-213
title: Make the maps of Ireland and Spain with the real map service
phase: 2
tier: human
size: L
area: ops
status: open
needs: [T-117]
files: [docs/DEPLOYMENT.md, infra/compose.maps.yml, infra/README.md, apps/server/src/atlas/osm/query.ts, apps/server/src/atlas/overpass.ts, apps/server/src/atlas/osm/rules.ts]
verify: grep -Eq '^. Malta +. +[0-9]' docs/DEPLOYMENT.md && grep -Eq '^. Ireland +. +[0-9]' docs/DEPLOYMENT.md && grep -Eq '^. Spain +. +[0-9]' docs/DEPLOYMENT.md
parts: []
---

## Goal
Production reads its maps from a folder that somebody has made before (T-117). The way there is built, rehearsed after every push with an invented island, and was attacked. But **nobody has seen it with a real country**: the files of
Geofabrik cannot be reached from the cloud sessions in which it was built. Without this task the first family of wave 2 (22 March 2027, Ireland and Spain) walks through a meadow without streets.

It is a `human` task because it needs a rented machine and real phones. An agent that has a machine with Docker and gets through to `download.geofabrik.de` can do steps 1 to 3 alone.

## Read first
- `docs/DEPLOYMENT.md` 2.5, _Whole countries_. **Type the lines exactly as they stand there.** Whatever is wrong with them is the first result of this task
- `infra/compose.maps.yml`

## What is there already
- What was built, attacked and decided, and why: *Where it stands* in [T-117](T-117-make-the-maps-of-whole-countries.md)
- `game maps OUTLINE FOLDER [--edge] [--older DAYS]`, the services `maps` and `squares`, and the copy into a running server. It can be stopped and started again at any time, also twice at once
- It stops by itself when the map service is silent or knows no streets at all, and never puts nothing over a square with streets. **What no program sees:** that the extract is a little too small. For that it prints links to look at

## Steps
1. **Malta first, on any computer with Docker, in an hour** (`europe/malta`, `--edge`): it is small, and an island. Is everything right that was written from memory? The addresses of the extract and of the outline, the words "Overpass container ready", a start
   without `MAPS_UPDATES_URL`, whether the image also runs on a computer with an Apple processor, the time for one question. Correct 2.5 and `compose.maps.yml` at once, and put a first row into the table. This does not wait for step 2.
   Nobody has such a computer at hand? A machine of GitHub has Docker and gets through to Geofabrik: a workflow that somebody starts by hand could do this step, if the owner says yes to it.
   **Look up the dangers as well**, on a computer that can open the wiki and the statistics of the map: every line marked **k** in the table of [T-296](T-296-keep-everybody-away-from-steep-edges-and-other-dangers.md)
   (steep edges and other dangers), what the word means and how often it is used. Correct a wrong word in `apps/server/src/atlas/osm/rules.ts`, before the big countries are made.
2. **Not before [T-263](T-263-write-the-names-of-the-streets-on-the-map-of-the-globe.md) is `done`** (built on 30 December, and played by somebody else after that). The names of the streets are inside the squares since then, so squares of an older image have to be made again.
   Does a square have them? `gunzip -c infra/maps/ireland/12/X/Y.json.gz | grep -o '"t":"[^"]*"' | head`. They make a square of a town a few per cent larger.
3. **Ireland** (`europe/ireland-and-northern-ireland`, `--edge`). Then **Spain** (`europe/spain`, **without** `--edge`, it has borders on land) and the **Canary Islands** (`africa/canary-islands`, `--edge`): at Geofabrik they are not a part of Spain, and two million people live there.
   For each one: open the links that the command prints at the end, write the numbers into the table in 2.5, keep the `.tar`.
4. Copy the three files into a server (2.5, step 4) and look at two towns of each country **on a real phone**, one of them at the coast (_Find our town_, nobody has to travel). Are these the real streets, and is the water where it should be?
   One of the towns is hilly: find a cliff, a retaining wall of more than 2 m and a weir on [the map](https://www.openstreetmap.org), and look at them in the game. Nobody waits within 10 m of them.
5. **Decide how the EU is made**, with these numbers, and write it into 2.5 instead of the suggestion there: one extract of all of Europe with one outline after the other and always `--edge`, or country by country.
6. A copy of every `.tar` lies on the machine with the backups. No backup has the maps.

## Easy to get wrong
- Never on the machine on which families play: reading an extract takes all of its memory and disk
- `docker compose -f infra/compose.maps.yml down --volumes` between two countries. Otherwise the service still has the last one, and where the two touch each other nobody notices it
- **The same square "could not be made" every time?** Look at the reason in that line. _"the question took too long"_ or _"RangeError"_ in the middle of a large city: then `QUERY_TIMEOUT_S` in `apps/server/src/atlas/osm/query.ts` or `ANSWER_MS` and `MAX_ANSWER_BYTES` in
  `overpass.ts` are too small for it. They were chosen for a server on which families wait; this command is alone on its machine and may take longer. Never open a country with such a hole: a big city is where most families live
- A square in the middle of the sea is right when it is empty. A square in the middle of a town is not, and the command cannot tell the two apart

## Done when
- [ ] The table in DEPLOYMENT 2.5 has a row with numbers for Malta, Ireland, Spain and the Canary Islands, and "Nobody has done this with a real country yet" is gone
- [ ] A globe in two towns of each country shows the real streets on a real phone
- [ ] 2.5 says how the EU is made, and the `.tar` files lie at two places
