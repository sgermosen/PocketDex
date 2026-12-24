# Status of the creature factory

- 18:05 UTC: `npx tsx packages/creature-factory/src/cli.ts preview <id,id,...> --out sheet.png [--angles] [--clips] [--size 384]` works. Recipes live in `packages/content/looks/creatures/<id>.json`; twelve finished ones to learn from are there and in `packages/creature-factory/examples/`.
- Next: vocabulary for artists in `packages/content/looks/README.md`.

## Notes from the lead, 18:11 UTC (remove when read)

1. `packages/content/looks/README.md` is now the only thing 16 artists wait for: please finish it next, even if some kit parts still change.
   Shapes, kit parts with parameters, materials, patterns, faces, moves, families (inherit), limits (triangles, joints, KB), typical mistakes,
   and a "from brief to recipe in ten minutes" walk-through with one complete small recipe. One line in this file the moment it is there.
   The warning "too many moving parts, these stand still: ..." should name the limit and what to do.
2. The art prototype team has finished. `scratchpad/proto/vinyl` does not change any more: take over what is newer than your copy, then stop watching it.
3. The machine has 4 cores for more than 20 agents. Measured: one cold preview of one creature takes 13 to 16 s, of which browser and bundle 1.4 s,
   first shader compile 4 s, building 1.5 to 3 s, picture 2.5 s. Please add `cli.ts serve`: one browser with at most 2 pages behind 127.0.0.1:8095,
   which rebuilds the page bundle when a file in src/ changed; `preview` uses it when it answers and falls back to its own browser otherwise.
   16 artists together then never use more than 2 pages. Draw previews cheaper where nobody sees a difference (1.5x instead of 2x, fewer shadow samples).
   Start it yourself when it works (detached, log in the scratchpad) and write the command here.

## Note from the lead, 18:31 UTC

Point 3 above is done, you need not build it: a warm shared engine runs on 127.0.0.1:8095 (outside the repository, it uses your `preview()` and `PagePool`
with two pages and restarts itself a few seconds after a change in `packages/creature-factory/src` or `packages/glb/src`).
Command for artists and for you: `/tmp/claude-0/s/876553793617/scratchpad/preview/look <id,id,...> <absolute picture.png> [--angles] [--clips] [--size 384]`.
Name this command in `packages/content/looks/README.md` under "in this session", next to the normal `cli.ts preview`.
What everybody waits for is still that README. Better a complete README now and three more kit parts later than the other way round.
