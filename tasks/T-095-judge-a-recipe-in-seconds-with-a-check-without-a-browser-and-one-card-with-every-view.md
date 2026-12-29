---
id: T-095
title: Judge a recipe in seconds, with a check without a browser and one card with every view
phase: 1
tier: sonnet
size: M
area: tools
status: done
needs: []
files: [packages/creature-factory/src/node/check.ts (new), packages/creature-factory/src/node/card.ts (new), packages/creature-factory/test/card.test.ts (new), packages/creature-factory/src/page/product.ts (new), packages/creature-factory/test/check.test.ts, packages/creature-factory/src/cli.ts, packages/creature-factory/src/node/preview.ts, packages/creature-factory/src/node/examine.ts, packages/creature-factory/src/node/build.ts, packages/creature-factory/src/node/species.ts, packages/creature-factory/src/page/sheet.ts, packages/creature-factory/src/page/portrait.ts, packages/creature-factory/src/check/check.ts, packages/creature-factory/src/paint/color.ts, packages/creature-factory/src/bake/face.ts, packages/creature-factory/src/assemble.ts, packages/creature-factory/src/rig/skeleton.ts, packages/creature-factory/src/look/words.ts, packages/creature-factory/package.json, packages/creature-factory/README.md, packages/content/looks/README.md, docs/guides/ADD_A_CREATURE.md, package.json]
verify: npx vitest run --project creature-factory
---

## Goal
106 recipes are missing (T-090 to T-094) and 15 finished ones cannot be built (T-019). Whoever draws them needs four different pictures and a look into `build/assets` to judge a single one, and three kinds of
mistakes are only noticed by the browser. Afterwards one command says in a second what is wrong, and one picture shows everything that has to be judged. It also takes two small limits out of the factory
that alone break ten of the fifteen recipes. **Do steps 1 and 2 first and push them:** they help everybody at once.

## Read first
- `packages/creature-factory/README.md`: *Commands* and *From recipe to file*. Then `src/cli.ts`, `src/node/preview.ts`, `src/node/examine.ts`, `src/page/sheet.ts`, `src/page/portrait.ts` (all short; paths
  here and below start in `packages/creature-factory/`).
- `src/check/check.ts`: `examineLook`, `budgets`. `test/check.test.ts`: `good`, `messages`.

## What is there already
- `preview(names, options)` opens `loadWorld()`, `PagePool.open(3)` and `Examiner.open(world)` for every call and closes them again: 0.3 seconds plus the start of Chromium. A model takes about 0.3 seconds, a sticker with
  its Mist about 1.5. So **one picture with all views saves more than a browser that stays open.**
- `pool.run('model', look, optionsFor(recipe, world))` gives `{ glb, info, warnings }`, `pool.run('portrait', glb, shot, mist)` gives `{ picture, mist? }` (webp as base64), `pool.run('sheet', plan)` a png as base64. A sheet is
  a list of `Cell { glb?, shot, title, note?, warnings?, errors? }` with `columns` and `size`.
- The picture of the album is `{ clip: 'wave', at: 0.62, face: 'open', yaw: look.yaw ?? -18, ...look.portrait }`, see `withPictures` in `src/node/build.ts`. `silhouette()` in `src/page/portrait.ts` makes the Mist from it.
- `readIndex()` (`src/node/output.ts`): `Map<'creatures/snoozle', AssetEntry>` with `picture?.file` and `mist?.file` below `OUTPUT`. `loadWorld().species` is in the order of the album, with `realm`, `eventId`, `line`, `stage`.
- `Examiner` remembers its results in `build/cache/looks/checks.json`. On a fresh computer it knows no other outline, so `preview` never says *its outline is 95 % the same as ...* there.

## Steps
1. **Two limits of the factory.** This is tried out (geometry only, nobody has seen the pictures yet). If T-019 has done it already, go on with step 2. If somebody works on T-019 right now, `src` and the recipes are
   theirs: tell them in your page of the journal that the solution stands here, begin with step 3, and do steps 1 and 2 when they are done.
   ```ts
   // src/paint/color.ts: any number of shades after a colour ("b-12+30"), because 40 kit parts add their own to the one of the recipe
   const REFERENCE = /^(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}|[a-zA-Z_]+)(?:\*(#[0-9a-fA-F]{6}|[a-zA-Z_]+?)(\d+)?)?((?:[+-]\d+)*)$/;
   for (const step of m[4].match(/[+-]\d+/g) ?? []) c = shade(c, Number(step) / 100); // instead of the line with m[4] and m[5]
   // src/bake/face.ts: further faces are small, a coarser grid is enough
   const CELLS = { eye: 6, mouth: 4 }; // instead of EYE_CELLS and MOUTH_CELLS
   const FEWER = { eye: 4, mouth: 3 };
   const cells = face === assembly.look.face ? CELLS : FEWER; // first line of planFace, then res: cells.eye and res: cells.mouth
   // src/assemble.ts, assembleWithin(look, wanted): every further face brings eight expressions of its own
   const budget = wanted - 1000 * (look.faces?.length ?? 0);
   ```
   `allofuss`, `borrowatt`, `dandelawn`, `everybodear`, `jamboreep`, `mossquire`, `toastuvius`, `promisunday`, `whatiffin` and `washing-line-bridge` can then be built. Look at the small faces of the first seven.
   In the root `package.json` let `assets` build the sounds first: `npm run assets:sounds && npm run assets:creatures` (what T-048 has put in front stays there). A broken recipe then no longer costs the sounds.
2. **The checker sees what only the browser saw.** In `src/check/check.ts` add `...finished(look, kind)` after `...budgets(assembly, kind)` in `examineLook`, and move `MOST_TRIANGLES` and `MANY_TRIANGLES` there from
   `src/node/build.ts` (exported). Also tried out: 17 milliseconds more for a recipe, and it finds all that the build finds, except a file that is too large.
   ```ts
   /** What only the finished model shows: missing bones, colours that the kit has made, all triangles. */
   function finished(look: Look, kind: Kind): Problem[] {
     const assembly = assembleWithin(look, TRIANGLES[kind]);
     const color = makePalette(look.pal);
     const { indexOf } = buildSkeleton(assembly);
     const found = new Set<string>();
     const attempt = ({ group, name }: Piece, work: () => unknown) => {
       try { work(); } catch (problem) { found.add(`${group ?? name}: ${(problem as Error).message}`); }
     };
     for (const piece of assembly.pieces) {
       const { bone, spec: { c, side, bands = [], paint = [] } } = piece;
       if (bone) attempt(piece, () => indexOf(bone));
       for (const ref of [c, side, ...bands.map((b) => b[2]), ...paint.flatMap((p) => [p.c, p.cs])].flat())
         if (typeof ref === 'string') attempt(piece, () => color(ref));
     }
     if (found.size) return [...found].map(error);
     const face = facePatches(assembly, color).reduce((sum, { patch }) => sum + patch.triangles, 0);
     const all = assembly.triangles + face * (kind === 'creatures' ? 8 : 1);
     if (all > MOST_TRIANGLES) return [error(`${all} triangles: ${MOST_TRIANGLES} is the limit`)];
     return all > MANY_TRIANGLES[kind] ? [warning(`${all} triangles are many: fewer small parts`)] : [];
   }
   ```
   Let the message of `buildSkeleton` name the bones that exist. New cases for `test/check.test.ts`: `{ use: 'leaf', c: 'b-12' }` says nothing; a palette without `b` and `{ use: 'bow' }` says `bow: Unknown colour "b"`; a tube with
   `"id": "tail", "chain": 2, "wave": ["wag", 12, 1]` and a ball with `"bone": "tail"` says `Unknown bone "tail"`, with `"tail_1"` nothing; two more faces make a busy body coarser.
3. **`check` without a browser.** Split `Examiner.examine` into `remember(recipe)` (everything up to the memory) and `examine(recipe)` (that, and `twins`). `src/node/check.ts` exports `check(names): Promise<number>`: it lets the examiner
   `remember` all recipes, saves, then examines the chosen ones. Without names it prints all errors and one last line; with names every message. Last line: `346 recipes, 4 broken, 248 warnings (2.7 s)`. It returns the number of broken
   ones, so the command ends with 1. Tried out: 37 seconds the first time, then 0.5 for one recipe and 2.7 for all. Script `check` in the package, `"looks:check": "npm run check -w @game/creature-factory --"` in the root, so that
   `npm run looks:check -- knozzle` works. When T-019 is done and no error is left, put `npm run looks:check` into `npm run check` before `content:check`. Not earlier, or nobody can commit.
4. **The card.** `preview knozzle,wateringo --card` writes one picture for each recipe, `build/preview/<id>.png`, planned by a pure function in `src/node/card.ts`. A creature gets three rows of six pictures with 256 pixels. *All round:* the
   sticker (numbers, warnings and errors below it), side, back, from above, its shape in the Mist, small. *Faces, close:* `open`, `happy`, `sad`, `grumpy`, `asleep`, `wow`. *Moments:* `happy` 0.36, `misted` 1.5, `trick` 0.7, `trick` 1.05, `talk` 0.15,
   the front on night blue #1d2350. A thing gets one row: front, side, back, from above, small, the front on the ground of its globe (`theme.ground`, on water `theme.water`: add `theme` to `World.realms`).
   `Cell` gets `as?: 'mist' | 'small' | 'close'` and `ground?: string`. *Small* = the sticker with 96 pixels in the left half of the cell and its black outline in the right half. *Close*: `Shot` gets `close?: boolean`; then `photograph` aims at the box
   (`new THREE.Box3().setFromObject(mesh, true)`) of all meshes called `/^face\d*-open$/`, with half of its size as border.
5. **Among the others.** `--near`: the family (same `line`) and three neighbours before and after it in the album, for a thing all things of its globe; six columns. `--globe snowdrift-lane` (or a festival, without names): the finished stickers of the whole
   globe in the order of the album, ten columns of 160 pixels, below them its things. Only the named recipes are built; all others come from `readIndex()`, through a new `picture?: string` (webp as base64) in `Cell`. What is missing is a grey cell
   with its name and *not drawn yet*. Pure functions again: `near(id, world)` and `everyoneOf(globe, world)` return ids.
6. **Small things.** The default of `--out` becomes `build/preview/<first name>.png`. Today a forgotten `--out` writes `preview.png` into the repository, and git sees it. `preview` calls `remember` for all recipes and says at the end with how many outlines it compared.
   The key of a model (`version` in `src/node/build.ts`) contains the whole page program, so every change of the contact sheet builds all models again. Hash the bundle of a small new entry instead, `src/page/product.ts`, that exports only `buildModel`,
   `photograph`, `cropped` and `silhouette`.
7. **`--watch`**, last and only if time is left: keep world, pool and examiner open, `fs.watch` both folders of recipes, draw the same picture again 200 ms after a change of a named recipe or of one that it `extends`. A recipe that is broken for a moment
   prints its error and leaves the old picture alone.
8. **Say it in the guides.** Factory README: the commands, and `paint knit,gingham` (there is no `plaid`). Looks README: section 4, own corners of a `slab` must all be visible from its middle, or it folds over; section 6, the palette always needs `a` and `b`,
   because kit parts use them; section 12, the app does not play the movement of things yet; section 14, `looks:check` instead of `content:check`, and `--card`. The description of `bone` in `src/look/words.ts`: the end of a `chain` of 2 is `tail_1` (then
   `npm run reference -w @game/creature-factory`). `ADD_A_CREATURE.md` steps 3 and 4. Delete `packages/creature-factory/STATUS.md`: it is the log of one evening, and its numbers are wrong today.

### Repairs that were tried out for T-019 (checked without a browser; look at them)
| Recipe | Change |
|---|---|
| waitingale, packodile | `torso`: `"caps": [0.5, 0.5]`. `buckle`: `"bone": "tail_1"` |
| brrmuda | `flute.n` of `body` 26 to 9, no `flute` on `legR` and `legL`: 9,132 triangles |
| lampadour | `flute.n` of `shade` 22 to 12, `n` of `fringe` 18 to 12: 9,692 triangles, so the file gets smaller too |
| well-echo-attic | no `nu` and `nv` on bell, body, rug, record and light, `flute.n` of the bell 9 to 7 with `[[0.075,0],[0.13,0.2,0.1],[0.42,0.58,0.2],[0.88,0.8,0.03],[0.84,0.84,0.02],[0.4,0.66,0.1],[0,0.46]]`, without `spark2`: 4,201 |
| zesterday | the peel hides the face: `peel` `"at": [0, 0.98, -0.12]`, `"r": [0.49, 0.49, 0.2]`, without `nub` |
| couchameleon | the pair `eyestalk` is mirrored at x = 0, but the head is at 0.4: two balls `bumpR` `[0.61, 1.1, 0.28]` and `bumpL` `[0.19, 1.1, 0.28]`, `r` 0.165, face `"on": ["bump", "body"]`, `"gap": 0.42` |
| whyvern, notyettle | `puff` `"at": [0.34, 0.8, 0.7]`. `"yaw": -14` |

## Easy to get wrong
- The factory is deterministic: no time, no random numbers without a seed. Old recipes must look as before; only recipes with two shades or several faces may change.
- Steps 1, 4 and 6 change the key of every model: the next `npm run assets:creatures` takes four minutes for everybody. Say so in your page of the journal, and push 4 and 6 together.
- T-048 photographs clothes with `pool.run('portrait', glb, { size, yaw, pitch }, false)`: this call must go on working. Previews may run at the same time, two builds may not: they overwrite each other's
  `build/assets/index.json`.
- An agent looks at the card in one glance: at most 1,536 pixels wide, letters at least 13 pixels high. No picture goes into git.

## Done when
- [x] `npm run looks:check` finds the same errors as `npm run assets:creatures` (except the size of files), and `-- leakaboo` answers within two seconds the second time (0.5 s)
- [x] The cards of `leakaboo`, `yadapack` (two faces) and `teacup-boat`, `--near leakaboo` and `--globe` were looked at, and every cell shows what its title says
- [x] New tests for the checker and for the three planning functions; the guides are right; `git status` stays clean after a preview without `--out`

## Where it stands
Steps 1 to 6 and 8 are finished. Step 7 (`--watch`) was left out on purpose: a card takes about seven seconds, and nobody waited for it.

Found on the way and repaired in the factory: **`"mirror": true` inside a group mirrored at the middle of the world, not of the group.** The ears of `waithare` floated next to its head, `dandelawn` had half a pair of
scissors in the air, `zippato` lost a loop of its laces. Now the middle of the group is the mirror (`mirrorOf` in `src/geometry/math.ts`, tests in `test/assemble.test.ts`); thirteen creatures changed, all of them were
looked at. A part on a socket is mirrored at the middle of the creature as before, because the recipes that exist were drawn with that.

The key of a model changed, so the next `npm run assets:creatures` builds everything again once (about four minutes). After that a change of the contact sheets does not do that any more.
