---
id: T-296
title: Keep everybody away from steep edges and other dangers that the map knows
phase: 2
tier: opus
size: M
area: server
status: taken
since: 2026-12-30 12:24
by: 2026-12-30-a
needs: []
files: [apps/server/src/atlas/osm/rules.ts, apps/server/src/atlas/osm/query.ts, apps/server/src/atlas/osm/sort.ts, apps/server/src/atlas/osm/land.ts, apps/server/src/atlas/osm/convert.ts, apps/server/src/atlas/osm/edges.ts (new), apps/server/test/adapters/atlas-safety.test.ts, apps/server/test/adapters/atlas-rules.test.ts, apps/server/test/adapters/atlas-osm.test.ts, docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md, docs/DEPLOYMENT.md]
verify: npx vitest run --project server adapters/ && npx vitest run --project tools documents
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

## Done when
- [ ] The list stands in this file, with a decision for every line
- [ ] 200 invented globes in a hilly town: nobody waits within the distance of a cliff, a retaining wall, a weir or a dam, and the test is red with the old rules
- [ ] A town without hills loses nothing, measured
- [ ] `SAFETY_CONCEPT.md` and the checklist say what is built, in the same words

## Where it stands
Nobody has begun. Found on 30 December 2026 while the pools and dry ponds were repaired.
