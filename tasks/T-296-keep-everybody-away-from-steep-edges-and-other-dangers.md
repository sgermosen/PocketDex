---
id: T-296
title: Keep everybody away from steep edges and other dangers that the map knows
phase: 2
tier: opus
size: M
area: server
status: done
needs: []
files: [apps/server/src/atlas/osm/rules.ts, apps/server/src/atlas/osm/query.ts, apps/server/src/atlas/osm/sort.ts, apps/server/src/atlas/osm/convert.ts, apps/server/src/atlas/osm/edges.ts (new), apps/server/src/atlas/osm/spots.ts, apps/server/src/atlas/osm/limits.ts, apps/server/src/atlas/osm/types.ts, apps/server/src/atlas/index.ts, apps/server/src/services/atlas.ts, packages/globe/src/map/ground.ts, packages/globe/src/map/join.ts, packages/globe/src/map/personal.ts, packages/globe/test/quiet.test.ts, apps/mobile/src/stage/globe/places.ts, apps/mobile/test/stage/landmarks.test.ts, apps/server/test/adapters/atlas-edges.test.ts (new), apps/server/test/adapters/osm-hills.ts (new), apps/server/test/adapters/atlas-rules.test.ts, apps/server/test/adapters/atlas-limits.test.ts, apps/server/test/adapters/atlas-service.test.ts, apps/server/test/quiet.test.ts, docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md, docs/DEPLOYMENT.md, docs/legal/en/before-the-first-walk.md, docs/legal/es/before-the-first-walk.md]
verify: npx vitest run --project server adapters/ quiet && npx vitest run --project globe && npx vitest run --project tools documents && npx vitest run --project mobile stage/landmarks
parts: []
---

## Goal
Whoever looks at a phone sees the next step last. Nobody waits in water, on roads or on closed ground any more, but the map knows more places where a step to the side is one too many: a cliff beside the path, a weir, the edge of a quarry.
Nothing asks for them yet, so somebody can wait on a path right beside a drop. A missing Brumigo is no loss.

## Read first
- `apps/server/src/atlas/osm/rules.ts` (what a tag means for a child on foot), `query.ts` (what we ask the map for, made from the same lists), `land.ts` and `sort.ts`, `convert.ts` (where a place is thrown away because it is too close to something)
- `docs/legal/SAFETY_CONCEPT.md` section 2: every danger, what the game does, what the grown-up does. `docs/adr/` on the map data
- `apps/server/test/adapters/atlas-safety.test.ts` and `osm-village.ts`: invented villages. The pools and dry ponds of 30 December are the pattern to copy: a rule, a word in the question, a village that was red before

## Steps
1. **A list first.** Walk through the documentation of the map (`https://wiki.openstreetmap.org/wiki/Map_features`) with the eyes of a parent and write down every kind of thing where somebody who looks at a screen gets hurt by going one, five or ten metres further, and what our rules do with it today:
   covered (by which rule), not covered, or covered only by accident. Begin with lines and points, because areas are mostly there: `natural=cliff|ridge|arete|sinkhole|cave_entrance|geyser|hot_spring|scree`, `man_made=embankment|cutting|quay|mineshaft|adit|pier|breakwater|groyne`, `barrier=retaining_wall|ditch|city_wall`, `embankment=yes`, `cutting=yes`,
   `waterway=weir|dam|waterfall|lock_gate|sluice_gate`, `railway=platform|level_crossing|crossing|abandoned|construction`, `highway=construction|via_ferrata`, `aerialway`, `hazard=*`, `leisure=slipway|firing_range|disc_golf_course`, `sport=shooting|archery|golf`, `landuse=winter_sports`, `piste:type`, `power=line` near the ground (kites),
   `amenity=parking_entrance`, `barrier=cattle_grid`, `highway=steps` in the dark, bridges (`bridge=yes`: somebody must not wait on one). Steps, bridges and tunnels: look what exists already
2. **Steep edges.** Lines and areas of the list that mean a drop are asked for, and nobody waits within about 10 m of them. Neither side is safe: from below things fall. A low wall in a town park (`height` below 1 m) is none. Measure first with an invented hilly town how many places it loses; when more than a tenth goes, less distance for low ones and
   the full one for a cliff
3. **Everything else of the list that is not covered**, with the smallest rule that does it: closed ground, a distance, or "nobody waits on this"
4. The question to the map grows only by what a rule uses. Measure the size of a pack and the time to make it before and after (a suburb, a hilly town, a harbour)
5. The folder of finished squares gets a new number when the rules change (today `v3`), so that every server makes them again
6. One row *Steep edges* in `SAFETY_CONCEPT.md` section 2, and into the row *Water*: "of a river, canal, ditch, pond, pool, fountain or the sea. Water that dries up in summer counts as well. Pools in private gardens are only known where somebody may wait close by". Checklist 9.1: "not within 5 m of water, also of a fountain, a pool and a pond that is dry today; not beside a drop"

## Easy to get wrong
- The phone is told only where somebody may wait, and a few lines to draw. It must not learn a new word for this: old apps read the same packs
- Only our own rules decide. A place that a person has marked as quiet (T-108) stays quiet
- No request to a real map server in a test, ever. The invented village has everything
- A tag that nearly nobody uses costs a line in the question for nothing: the wiki shows how often each one is used. Say it in the list

## The list
How it is done: every edge becomes a row of circles in `quiet`, a word that a square already has since T-108 and that Brumigos, wells, visitors, the gate and the lantern on every phone obey (`edges.ts`). **far** = nobody waits within 10 m, **near** = 6 m, **on it** = 3 m,
**closed** = closed ground (paths end, streets count as big roads). All words stand in `DANGERS`, `wayReach` and `CLOSED_GROUND` of `rules.ts`, and the question is made from them.

*Source:* **w** = said by the wiki, read as excerpts of a web search on 30 December (this machine cannot open the wiki or the statistics of the map). **k** = from knowledge, not looked up. How often a tag is used could not be looked up for any line except disc golf; those words are guesses.

| Thing on the map | Drawn as, how often | Before | Now, and why | Source |
|---|---|---|---|---|
| `natural=cliff` | line along the upper edge, low side on the right; `height`. Very often | not covered | **far**, both sides: below things fall. With `area=yes` or as a relation its inside as well. A closed line alone may be a hill with a village on top, so its inside stays open | w |
| `natural=arete` | line, a knife of rock. Seldom | not covered | **far** | w |
| `natural=ridge` | line along any hill crest. Often | not covered | nothing: most of them are gentle, and walks go along them. A sharp one is `arete`, a side that drops is `cliff` | w |
| `natural=earth_bank`, `gully` | line, upper side left. Sometimes | not covered | **near**, far when it is higher than 2 m | w |
| `natural=sinkhole` | point or area. Seldom | not covered | **far** around the edge, and the ground inside is no part of a park, only the paths through it | w |
| `natural=cave_entrance` | point or area. Sometimes | not covered | **far** | w |
| `natural=geyser`, `hot_spring`, `fumarole` | point. Very seldom | not covered | **far**, they scald. One line of the question asks for all of `natural`, so they cost nothing | w, fumarole k |
| `natural=scree`, `glacier` | area. Often in mountains only | not covered | **closed**: stones move, ice breaks | k |
| `natural=bare_rock`, `volcano`, `beach`, `shoal` | area, point | not covered | nothing: playgrounds of the north stand on bare rock, a beach has the distance to water | k |
| `barrier=retaining_wall` | line, low side on the right; `height`. Very often in towns on hills | not covered | **far**. Known height below 2 m: near. Below 1 m: nothing | w |
| `barrier=city_wall` | line. Sometimes | not covered | **near**: the danger is on top, and the lane at its foot is the nicest one of an old town | w, danger k |
| `barrier=ditch` | line, dug to keep people out. Seldom | not covered (`waterway=ditch` was) | **near** | w |
| `barrier=cattle_grid` | point. Sometimes | not covered | **near**: a foot goes through | k |
| `barrier=wall`, `fence`, `hedge`, `guard_rail` | line. Very often | not covered | nothing: they protect, they do not drop | k |
| `man_made=embankment`, `cutting` | line, low side on the right (of embankments). Often | not covered | **near**: a slope and no drop. Far when it is higher than 2 m, nothing below 1 m | w, cutting k |
| `embankment=yes` on a way | word on a road or railway, 96 of 100 are yes or no | not covered | **near** along ways on which people walk. Railways have their 10 m | w |
| `cutting=yes` on a way | word on a road | not covered | nothing: who walks there is at the bottom, on both sides it goes up. The upper edge is `man_made=cutting` or `cliff` | k |
| `man_made=dyke` | line | not covered | nothing: grass, and the usual walk in flat countries. Its water has a distance | w |
| `man_made=quay` | line or area beside deep water | covered by accident, when the water is drawn up to it | **near** | w |
| `man_made=pier`, `breakwater`, `groyne` | line or area | a way with the word itself was left out; one that only lies on it was covered by accident | **near** along line and outline. Inside of a breakwater or groyne nobody waits at all; the middle of a wide pier is a place like any other | w |
| `man_made=mineshaft`, `adit` | point or area. Seldom | not covered | **far** | w |
| `man_made=beehive` | point. Seldom | not covered | **far**: bees | k |
| `man_made=water_well` | point. Often in the country | not covered | **near** | k |
| `waterway=weir` | point, line or area | the brook has 5 m, the weir nothing | **far**, however low: the water behind it pulls people down | w |
| `waterway=dam` | line or area | not covered | **far**, also for the path on it, and everywhere inside when the dam is drawn with its slopes | w |
| `waterway=waterfall`, `lock_gate`, `sluice_gate` | point, the gates also as a line | the water around it has 5 m | **far** | w |
| `natural=water` that is dry, pools, fountains, fords | areas, points | covered: `isWater`, `isPool`, `isPath` (30 December) | the same | k |
| `landuse=quarry` | area. Often | the ground was closed, but somebody waited right at its edge | closed as before, and **far** around the outline | k |
| `landuse=construction` | area | covered: closed ground | the same | k |
| `highway=construction`, `railway=construction` | line. Sometimes, for months or years | not covered | **far** from its middle, as from a big road | k |
| `bridge=yes` | word on a way. Very often | covered over water and big roads, otherwise not | **near** along ways on which people walk (6 m, because who waits beside a street stands 5.2 m from its middle) | k |
| `highway=steps` | line. Very often | a path like any other: somebody waited on the steps | **on it**: people look at their feet there, also in the dark | k |
| Tunnels, floors below the ground | word on a way | covered: `isUnderground` | the same | k |
| `highway=via_ferrata`, `sac_scale`, `trail_visibility` | line, words | covered: no path for us | the same | k |
| `railway=platform`, `level_crossing`, `crossing` | line, area, point | covered: 10 m from every rail | the same. `preserved` counts as a railway now | k |
| `railway=miniature` | line. Very seldom | not covered | **near** | k |
| `railway=abandoned`, `disused` | line | not covered | nothing: most of them are the best footpaths of the town, their bridges and banks have words of their own | k |
| `aerialway`: zip line and lifts that pull people over the ground | line | not covered | **near** | w |
| `aerialway`: cabins and chairs | line, pylons and stations as points | not covered | nothing: they pass overhead | w |
| `piste:type=downhill`, `sled`, `snow_park`, `ski_jump` | line or area | not covered | line **far**, area **closed**, also in summer. A sledge run on a round forest road closes nothing inside of the round | w, the last two k |
| `piste:type=nordic`, `landuse=winter_sports` | line; a whole valley as area | not covered | nothing: forest paths, and a valley with its villages. The slopes in it have their own word | w, area k |
| `hazard=falling_rocks`, `landslide` (old word `rock_slide`), `cliff`, `avalanche` | point or line | paths with any `hazard` are left out, what lies beside them was not | **far**, also inside of an area | w |
| `hazard=minefield`, `shooting_range` | area | not covered, unless it is military land | **closed** | w |
| Other `hazard`: animals, children, bends | signs for drivers | paths with the word are left out | the same | w |
| `leisure=slipway` | point, line or area at the water | covered by accident | **near**: boats and cars roll backwards | w |
| `leisure=shooting_ground`, `golf_course`, `military=*` | area | covered: closed ground | the same | w |
| `leisure=disc_golf_course` | area, about 2,700 in the world | not covered | **closed**: a disc is as hard as a stone | w |
| `leisure=firing_range` | area. Hardly ever | not covered | **closed**, one more word in a line that is there anyway | k |
| `sport=shooting`, `archery`, `golf`, `disc_golf`, `motor`, `motocross`, `karting`, horses, model planes, `free_flying` | word on a pitch or a ground | not covered: a pitch in a park became a place to wait | **closed**. When a whole park carries the word, nobody knows where in it they shoot, so the park is closed | w, some k |
| `sport=skateboard`, `bmx`, `scooter`, `roller_skating`, `cycling` | pitch or track | a public place, in the middle of the ramps | no public place any more. The paths around it are fine | k |
| `amenity=parking_entrance` | point. Often in towns | not covered | **near**: cars come out of the dark. Also with `level=-1`, like caves and shafts: they come out of the ground here | k |
| `amenity=hunting_stand` | point. Very often in Central Europe | not covered | **near**: rotten ladders | w |
| `tourism=viewpoint` | point. Often | not covered | **far**: it is there because it goes down behind it | k |
| `landuse=animal_keeping`, `aeroway=airstrip` | area | not covered | **closed**, words in lines that are there anyway | k |
| `power=line`, `tower`, wind turbines | line, point | not covered | nothing: we fly no kites, and nobody touches them in passing. Substations are closed | k |
| `leisure=firepit`, `amenity=bbq` | point | not covered | nothing: whoever burns a fire stands beside it | k |
| `historic=ruins`, `castle` | point or area | not covered | nothing: the best walks of many towns. Their walls and cliffs have words of their own | k |

## Done when
- [x] The list stands in this file, with a decision for every line
- [x] 200 invented globes in a hilly town: nobody waits within the distance of a cliff, a retaining wall, a weir or a dam, and the test is red with the old rules
- [x] A town without hills loses nothing, measured
- [x] `SAFETY_CONCEPT.md` and the checklist say what is built, in the same words

## Where it stands
**Built on 30 December 2026 (12:45 UTC), attacked and repaired on the same day, see the end.** Everything in the list works, with tests: `atlas-edges.test.ts` and its invented town `osm-hills.ts` (four by four kilometres; cliff, walls with and without a height, weirs, a dam with a path on it, a quarry, steps, bridges).

- **Red before:** with the rules of the morning the same 200 globes have somebody at every kind of danger (the test also counts that by itself, by taking the circles out of the square).
- **Measured** (60 globes of 500 m each, about 9,950 places): the hilly town loses 1.0 % of its places, the flat one with 41 bridges over a canal 0.03 %, that is three places on its bridges and its quay. A town without any of these things has the same square as before, without a single word more. So the full 10 m stay for walls without a height
- **Size and time** (one square, packed as it is sent; times change by a third from run to run):

| | Square before | Square after | Circles | Time before | Time after |
|---|---|---|---|---|---|
| Suburb | 83.0 KB | 84.2 KB | 344 | 275 ms | 253 ms |
| Hilly town | 83.3 KB | 96.7 KB | 3,460 | 262 ms | 339 ms |
| Harbour (60 jetties, 4 km of quay, a breakwater) | 82.8 KB | 88.5 KB | 1,859 | 226 ms | 211 ms |
| 400 km of cliffs in one square | 83.3 KB | 333 KB | 50,226 | 184 ms | 338 ms |

  The question has 69 lines instead of 49. The time that a real map service needs for it is not measured: T-213 sees it first. The phone finds circles in buckets now, so it puts its map together as fast as before (a globe of 1 km with 2,867 circles: 62 ms instead of 59 on this computer)
- **Changed beside the plan:** `services/atlas.ts` would have thrown the circles of the map away as soon as the team had written down one place in the same square. Now both are there, with a test. The circles are never given up when a square is too big for a phone (`limits.ts`). `land.ts` did not have to change
- **What stays open, on purpose:** the map does not know every wall, and we do not guess. Whoever finds a drop that is not on it uses `game quiet add`, or repairs the map
- **For whoever goes on:** look up the lines marked **k** in the wiki, if your machine can open it, first of all how often each word is used. This machine cannot

**Looked at by 2026-12-30-a (12:54 UTC):** attacked with sixteen villages that the builder did not know (a path on a sea cliff, a town wall with a street at its foot, a playground above a wall, a harbour, a footbridge over a weir, a platform, a hill of steps, a quarry that is a park, cliffs in two pieces, as areas, across two squares). Seven real mistakes, each one in the code repaired with a test:

1. **The middle of a dam.** Drawn with both slopes, a dam is wider than twice ten metres, and a fifth of the places around it lay on the path along its top. The same for a rock, falling stones and a breakwater drawn as areas. Now their inside is full of circles, big ones in the middle (`filling` in `edges.ts`), and the path stays
2. **A visitor beyond the cliff.** Whoever stood 4 m from the edge got 29 of 100 visitors on the other side of it, and a child runs straight to whom it sees. Every step through a quiet place costs now, so somebody comes on this side as long as there is room (`wayCost` in `personal.ts`): 0 of 400
3. **A village without anybody.** A sledge run on a round forest road closed the whole village inside of it, so the family played in the invented meadow. Words about what happens on a way close no ground
4. **The way out of a garage with `level=-1`** (and a cave or shaft below the ground) counted as underground and was no danger
5. **`height=-8`** counted as lower than a step, so a cliff was none. `40 cm` and `6 ft` are read now as well
6. **What we tell families** about edges stood only in the safety concept. The page before the first walk has a line for it now, in both languages. And the concept says now that somebody may wait below a cliff, and that hello reaches down there
7. **The gate in a circle.** It stood 9 m from the lantern or nowhere good: in 1 to 2 of 300 homes between walls it stood beside one. Now it goes up to 18 m away (`gatePlace` in `stage/globe/places.ts`): 0 of 1,200

*The other way round:* a village on a slope with 16 streets, in globes of 300 m. Walls without a height beside 30 % of the streets take 7 % of the places, beside 60 % a third, beside 90 % two thirds. Even then the next Brumigo is never farther than 104 m, half of the time within 30 m, and every visitor finds a place. The same walls with `height=0.4` take nothing, with 1.5 m 3 %. So the full distance stays for a wall whose height nobody knows.
*Size and time* are as in the table above (hilly town 96.7 KB, flat 84.2 KB); a whole mountainside of falling stones costs fewer than 4,000 circles. The time of a square is that of the table within what it changes from run to run.
*Rules broken on purpose* in a copy, one after the other: 23: cliff, wall, weir, dam, quarry, bridge, steps, the 10 m, the filling, the seam, the question, the visitor, the circles beside a place noted by hand and more. Every one turns a test red; the filling only when its smallest squares become three and a half times as large, twice as large still leaves no gap. The seldom words (geyser, beehive, slipway ...) were not broken one by one.
*Left as it is, on purpose:* a whole park that carries `sport=archery` stays closed; somebody may wait at the foot of a cliff, 10 m from it, and hello reaches down there. *Not known:* the lines marked **k** and the time of a real map service (T-213)
