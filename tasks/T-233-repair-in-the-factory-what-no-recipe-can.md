---
id: T-233
title: Repair in the factory what no recipe can repair, before every model is built again
phase: 2
tier: opus
size: M
area: art
status: open
needs: [T-090, T-091, T-092, T-093, T-094, T-165]
files: [packages/creature-factory/src/**, packages/creature-factory/test/**, packages/creature-factory/README.md, packages/content/looks/**, packages/glb/src/write.ts, packages/glb/test/glb.test.ts, tasks/T-166-decide-on-rounder-models.md]
verify: npx vitest run --project creature-factory && npm run looks:check
parts: []
---

## Goal
Five strict judges looked at 64 creatures and 46 things from close by on 30 December. Some of what they found is wrong in **every** model at once and cannot be cured in a recipe: a dark spot stays where an eye has closed, whoever hovers sinks into the ground, a creature with built eyebrows gets painted
ones on top. The factory makes all of them, so one repair there mends hundreds of faces. It has to happen in one go and before [T-166](T-166-decide-on-rounder-models.md), because every change of the program builds all 450 models again.

## Read first
- `packages/creature-factory/README.md` and `packages/content/looks/README.md`, the parts about faces, movement and the checker
- `src/bake/face.ts` (`brushes`, `shut`), `src/paint/eyes.ts` (`socketOf`), `src/rig/clips.ts` (`float`), `src/check/inspect.ts` (`ground`)

## What was seen
| What | Where | How it shows |
|---|---|---|
| **The shade around the eyes is one disc for all expressions**, 60 % opaque in its middle, colour `0.94 * skin^2.8`. It is baked into the skin, so it stays when the eye is closed | `socketOf`, `brushes` | A dark spot behind closed eyes (happy, asleep, wink): glowing red on Readish and Oopsorbet, like a bruise on Spoutfit, also Lostopus and Nopaw. By the formula 192 of the 292 creatures without a `face.skin` of their own are clearly off. The artists of T-090 gave each lid a lighter colour by hand |
| **`life.float` is a swing, not a height** | `clips.ts:56` and `:335`, `looks/README.md`: *"hovers this high above the ground"* | It swings around the rest position, so half of the time it is below the ground: Hushabye 0.49, Zappyjama 0.38, Eventufly 0.34, Rewindle 0.29, Prunaut 0.19, Hoppitopter 0.16, Soapiter and Splajesty 0.12 (measured before some of them were redrawn) |
| **The checker never looks at a movement**, and skips the ground for everybody who hovers | `inspect.ts`, `ground` | Wide creatures sink in when they lean: Floppool 0.16 (`misted`), Avalaunt 0.13 (`wave`), Knozzle, Thirstle, Ladderador 0.09 |
| **Painted eyebrows cannot be switched off** in `sad`, `grumpy`, `wow` | `eyes.ts` | Two pairs of brows on creatures with built ones: Thirstle, Palmitten, Smallegend, Yarnstick |
| **One eye alone is always a right eye** | `face.ts`, faces with `"eyes": 1` | On the left it slants the wrong way when sad or grumpy. And the trick `wink` always shuts the same eye: with `"wink": -1` both are shut |
| **The mouth `whistle` looks like the letters "lo"**: beside the round lips stands a curve for the breath, and from a distance it is part of the mouth | `mouths.ts`, `whistle` | Two people who saw the creatures for the first time took it for a broken or crossed-out mouth, weight 4 of 4. Pufftridge and Soxolo got another mouth for it (T-165). Wheezebra, Undercarrot, Windnocent, Gnomotion, Drawlrus, Covertorch, Splatrick, Mushrumour and Thumblot still have it |
| **The greeting always adds 112 degrees to the first arm**, also to one that is up already: it swings over and down again. At 0.62 s, the moment of the sticker, the hand of 36 of the 78 creatures with such an arm is lower than at rest: Byelong points at the ground, the arm of Bumpardon vanishes under the car, Lostopus covers its own face | `rig/motion.ts:191`, `rig/clips.ts:362` (`greet`) | Seen in these three, measured for the others. Turn the arm towards a raised angle instead of adding a fixed one |
| **The white of large eyes has steps** when a creature is about 700 points large (Boardquake, a little on Blankespeare and Tiglitter) | `bake/face.ts`, eyes of the kind `wide` | It is only about 67 pixels wide in the texture and ends in a hard edge |
| *"not drawn yet"* | `--near`, `--globe` | Stands on recipes that exist and are only not built. Say "not built yet" |
| **Every part with the outline `arch` loses its lower left corner** and looks like a guitar pick: windows of the bucket house, doors of the boot lighthouse and the slipper, the fireplace of Hearthold. 16 recipes use it, or the kit parts `window` and `door` | `geometry/outline-shapes.ts` (`roundPolygon`), `geometry/outlines.ts` (`outline`) | Measured by a judge: a corner with rounding 0 becomes 11 points at the same place, `outline()` counts a false turn between them and puts nearly all points on the arc. Cure, tried on a scratch copy: drop points that lie on each other. The largest error with 12 points falls from 0.52 to 0.03 |
| **Too many painted parts: nobody hears of it before the real build.** `patterns are 45 % sharp`, seven of 25 recipes, although check and pictures were quiet | `export/model.ts:95`, `check/*` | `looks:check` and the preview have to say it too, and the README should explain `density` |
| **Above 3,600 triangles every part silently becomes coarser**, and round things get corners: several recipes were built at 0.79 | `assemble.ts:462` | Print the quality that was used and the triangles of each part |
| **Boats are told that they are below the ground.** For them 0 is the line of the water | `inspect.ts:203` | A false warning |
| **A row with `closed` that ends before `u` 1 runs back through itself**, with doubled copies and a gap | `assemble.ts`, `#row` | Way around until then: five points from 0 to 1 |
| **The baked shadow counts an open shape as full** and paints a dark smudge on its neighbours | `geometry/occlusion.ts` | Nothing warns. A closed lid cured it at the biscuit well |

Told by the artists, **not checked by anybody else**: the spine is limited below the chin without a word (`assemble.ts:165-179`) · how far something sways does not grow with springs · bands get blurred
(`bake/skin.ts:55`, `STRIP` 64) · the kit part `bow` is a knot when it is small · an icon on a ball becomes twice as wide as high (`geometry/patch.ts`, `size()`) · the glow of a part ignores its paint and covers its edge (`bake/skin.ts`) · a `tube` with `up: "out"` pinches where its path is straight · a profile that runs downwards is turned round
without a word (`runsDown()`) · *Unexpected end of JSON input* when somebody else is just writing a recipe. Look first, repair only what you see yourself.

**The weakest things that are left** are the first ones of T-019, all with warnings: `well-backyard-wilds`, `bluebell-lamp`, `washing-line-bridge`, `cracked-slab-sprout`, `watering-can-falls`, and `cassette-bench` with ribbons like broken wires, although it is the most frequent thing of the attic. Step 5 is the moment for them.

## Steps
1. **Look before you touch anything**: one sheet with the twelve creatures named above, all expressions, and a second one with the lowest point of each clip against the ground. Keep both, they are the "before".
2. **The shade**: leave its middle free (an open eye covers it anyway), or let it fade with the lid. Idea of the judge, not tried. The creatures with a lid colour of their own have to look right afterwards too.
3. **Hover**: `float` becomes what the README says: the height of the lowest point, and the swing is a part of it. `ground` in the checker looks at the lowest point of **every clip**, says who sinks in by more than 0.05, and by how much.
4. Eyebrows, one eye alone, the wink, the word on the sheet: each with a test. The mouth `whistle` keeps its round lips and loses the curve beside them.
5. `looks:check` has 92 warnings. Read all of them with the pictures beside you, repair what is wrong and write `"meant": true` or the word that the checker knows for what is right, so that a new warning is seen again.
6. The README of the looks, with what cost the artists hours: `glow` 0.42 (the strength of `ember`) is a seventh of real light and does nothing on cream, 0.7 is seen; rounded corners in a `lathe` cost three to five rows each, the hidden ends of a `tube` two to four; a `slab` with a `bevel` below 0.015 costs half; soft boxes need `nu` 16 and `nv` 8;
   leaving out `nu` and `nv` makes a thing with many parts coarse; a `slab` fills the bay of a crescent; `dent` works only where `z` is above 0; `stripes.shift` moves the left edge; `fluteAt` fades out at both ends. And `face.skin` also decides the shade around closed eyes; the size of icons is in units, and icons are stretched on a ball; half balls have polar coordinates, so rings at a place do not show.
7. `npm run assets`, then the same two sheets as in step 1: "after". Look at the whole sheet of all 368 once more.

## Easy to get wrong
- The key of a model contains the program, so all of them are built again: 50 minutes on four processors, five on a machine of GitHub (`assets.yml`). Not while somebody else is drawing
- A creature that hovers higher needs more room: the camera of an encounter, the sticker of the album and the shadow on the ground take their numbers from the model
- Do not repair a face in the factory that only one recipe has wrong

## Done when
- [ ] No face of the "after" sheet has a dark spot behind a closed eye, looked at with 230 points
- [ ] No clip of any creature goes more than 0.05 below the ground, and the checker says so by itself
- [ ] `looks:check` has no warning left that nobody has decided about
- [ ] The two sheets were looked at by somebody who did not make the change

**Seen from outside** (2026-12-29-a, lane "little-world", 08:42 UTC): *models are not quite closed.* In an evening walk, 390 x 844 without smoothing, about a dozen single points of light and sky shine through the lower half of the roof of `home-lantern`. Counted in the finished files (corners at the same place are one corner): 51 edges with a triangle on
only one side, all between 0.58 and 0.74 of its height, and that is this roof. `lantern-gate` has 56, `gold-lantern-post` 146. Of the 86 things and 365 creatures that are built, 216 have an edge on which a corner of the neighbour lies in the middle, and there a point of the background can shine through; the most in Tiptoegether (160), Alphacrobat (112),
Beaterix (105), Allofuss and Pufftridge (104). Not proven: that this is the reason in the roof, where no such corner was found. On a phone one sees it hardly, on a tablet from close by perhaps. A count of open edges in `inspect.ts` would show it for every model.

**Seen from outside** (2026-12-29-a, lane "encounter", T-033, 09:45 UTC): ***the faces do not do what the clips say*, please take the finished change below into this rebuild.** Seen frame by frame in the browser, which plays the same engine as the phones (on a phone nobody has looked yet), counted in the 365 finished files:

| What one sees | Why | Cure |
|---|---|---|
| **Nobody ever blinks** (`idle`) or moves the mouth (`talk`), nobody smiles in `wave`, 319 show only their first face in the Mist (Snoozle never shuts its eyes there: exactly what a child has to recognise), and **208 have no face at all for 0.8 s in the middle of their trick**, only the shade around the eyes | `faceChannel` (`src/export/animation.ts:101`) writes `"STEP"`, and of many steps the engine shows only the first and the last one | the same keys as `"LINEAR"`, with the old value once more a thousandth of a second before each change |
| **Somebody jumps for joy without eyes and mouth, for seconds**: whenever `happy` or `sleep` cuts off a clip that was just changing the same face (a finger on a friend that shows its trick) | a face with one single key is not put on then | a key at both ends of the clip, for every face |
| **Eyes and mouth sit on the forehead**, until the next calm clip: whenever a clip is cut off in the middle of a jump | the face hangs on a joint. The factory leaves out what does not move, and what a clip leaves out stays where the clip before was cut off | the joints that carry a face are in every clip |

**Tried on a copy of the factory:** all 123 tests are green, with one new one (*one face at every moment*). Snoozle built with it was played in the game, 306 frames: `misted`, `talk`, and eight times one clip that cuts off another. Everything is right: it falls asleep, its head sinks, it is startled with wide eyes, it blinks and it talks.
**Also at the end of `wave`** (T-034, 30 December, 11:22 UTC): filmed in steps of 0.16 s over the real stage, Fortling has no face in the one picture between `wave` and `misted`. In the game *Statue* that is at every peek. Please look at it after the rebuild.

**Costs 7.6 KB for each model.** `tentrum` (495.5 KB) and `halfalion` (495.1) would then be above the limit of 500, where `brrmuda` (569) and `lampadour` (501) are already. 4.8 KB come back when `packages/glb/src/write.ts:208` does not write `"interpolation":"LINEAR"`: it is what the standard takes for granted anyway (not tried).
Many expressions become visible in motion with this for the first time, so look at `misted`, `talk` and `trick` in the "after". And the dark spots behind closed eyes are seen more often then, because everybody blinks.

**Taken into the program on 30 December**, with its test (*one face at every moment*); `write.ts` leaves out `LINEAR`.

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**The very next step:** the 43 warnings that are left of 117. `npm run looks:check` names them (41 of creatures, 2 of things that are built at a quarter of their detail: `cushion-pile`, `watering-can-falls`). Look at each picture, repair the recipe or write `"meant"`. The tea in the teapot was raised a minute before the pause, and the parts that reach below the ground were next (`dialong`, `firstdrop`, `ringadinghy`, `tortillow`, `wheezebra`).
Then what T-166 has to know, then the second pair of eyes with old and new side by side: `git worktree add --detach ../before $(git rev-list -1 --before=2026-12-30T05:31:00Z HEAD -- packages/creature-factory packages/content/looks) && ln -s "$PWD/node_modules" ../before/node_modules` brings back the program and all recipes of 05:30, and the helper at the end of this page draws the two. The folder in `/tmp` that is named below is gone.
Before `done`: `npm run reference -w @game/creature-factory`. After it all models are built once more (`assets.yml` does it on GitHub), and T-166 is free.

Changed in the pause (17:22 UTC): `test/export.test.ts` allowed the wishing well 5,000 triangles and was red. Since the limits follow `detail`, the well may have 5,400, so the test asks the rule of the factory now (`trianglesFor`).

**16:55 UTC, 30 December: forms, faces, movement, the checker, a better share of triangles and the guide for artists are done and tested. Next: the last 75 of 117 warnings with their pictures**, most of all the six weakest things (repair the recipe, or write `"meant"`), then
what T-166 has to know, then all sheets again. On the machine of 2026-12-29-a the program and all recipes as they were at 05:30 are kept in
`/tmp/claude-0/s/282883215684/scratchpad/lanes/T-233/before-repo`; `pair.mts` next to it draws every creature with the old and the new program side by side, `deep.mts` measures every clip.

- **Forms, with tests:** the lost corner of `arch` (points of an outline that lie on each other count once: five more outlines of recipes profit); the closed `row` (its last leg takes the short way over the seam); the baked shadow of open shapes (an open shape is a wall one cell thick, not a filled block; 27 of 456 recipes get
  visibly cleaner, most of all `covertorch`, `well-dreamlight-library`, `kindspector`)
- **Faces, with tests** (`test/faces.test.ts`): white of large eyes (every cell is drawn 4 times larger and shrunk, because a canvas without a page clips along whole pixels; no file grows); the shade behind a closed eye (a soft rim, the middle stays free); `"brow": false` holds in every mood; one eye alone knows whether it is left,
  right or in the middle (nearer than half an eye to the middle of the figure or of its part; two faces with one eye each are a pair); `wink` in the face and the trick `wink` shut exactly one eye; the mouth `whistle` without the curve, and 25 % larger, because without it the lips were only a dot
- **Brows:** whoever wears the kit part `brows` gets no painted ones by itself (`"brow": true` brings them back), brows made by hand say `"brow": false` in their recipe (19 of them do). `letgorilla` keeps the painted ones: its ridge is a bone and no hair
- **New word `chalk`** (in `eye`): lines of closed eyes, brows and thin mouths are light on a dark part, by itself (`holedini`, `tentimid`, `capsoon`, `undabed`, `fizzper`, `midnibble`, `yadapack`, `zuccolosso`, `chronocle` had closed eyes that nobody could see). Reason: `ink` colours pupils and lines alike, so no recipe could
  repair it. `noonight` and `siestory` had chosen a light ink and got blind white pupils in `sad` and `grumpy`: they have dark ink with `chalk` now
- **Colours of the skin come from the part on which each eye really lies** (`hatishoo`, `mittamigo`, `siestory`, `sledward`, `swapwich` had the shade of the wrong part)
- **The faces of the clips** (T-033) are in. `LINEAR` is not written any more, only `STEP`: still to be seen once in the browser with the real engine
- **Movement, with tests** (`test/movement.test.ts`): before, 200 clips of 88 creatures went more than 0.05 below the ground, now none does. The rules are in `src/rig/`, and `perform.ts` is everything that a model does, exactly as its file gets it:
  1. `float` is a height. Everything that is not on the bone `ground` is at least so high above the ground; whoever was drawn higher stays there. It swings by 0.4 of it. What lies on the bone `ground` (the slippers of `zappyjama`, the light of `rewindle`) stays below. Who hovers keeps its size, the air comes on top of it
  2. The greeting arm goes to a raised position (50 to 62 degrees up, on its own side, a little forwards) from wherever it rests, and the body leans away from it; who has its hand up already only waves. Long arms wave less far. `cartonaut` and `postalgia` have arms that cannot greet and hop now
  3. Wide creatures lean and nod less: rocking on an edge may lift nobody by more than 0.08. Nobody is made of rubber for this
  4. What still touches the ground: a tail or an arm is bent by it (at most 30 degrees), everybody else is lifted. Both begin three frames before the touch, so nobody twitches
- **The checker, with tests** (`src/check/`, `test/check.test.ts`):
  1. It plays every movement exactly as the file gets it (`moving.ts`) and says who gets more than 0.05 below the ground, in which clips and by how much. It also looks at the picture in the album (`look/portrait.ts` has its moment): a hand or a strawberry in front of the face is said
  2. How fine a model gets, which parts take most of its triangles, and how sharp its patterns are (`cost.ts`) stands behind every `ok`, on the sheets of the preview, and is a warning below 30 % and 70 %. All limits of a model are in one file now, `src/budget.ts`
  3. "Will hover" is only said when somebody who was drawn to stand at zero really hovers because another part reaches deeper. Boats (`on: 'water'`) may lie in the water. What touches the glass around it does not float, nor do the slippers of somebody who hovers
  4. **`"meant": ["beak covers 40 % of the eye"]`** in a recipe repeats warnings that somebody has looked at, word for word and without the advice behind them. They come back when a number changes by more than a quarter, are named when they are not true any more, and are not inherited. Reason for the words instead of a plain `true`: a new kind of warning about the same part has to be seen
  5. A shape that misses what it cannot do without (`slab` without `out`) gets a sentence instead of *Cannot read properties of undefined*
  6. `looks:check` without names prints the warnings of everybody, too: once all of them are decided, each new one is seen
- **Automatic numbers of segments have a floor** (`geometry/profile.ts`): at a very low quality some shapes had points that are no numbers
- **A better share of the triangles** (step 2 of T-166, done here because every model is built again now anyway, and it costs no byte): the rows of rounded edges, of cushions and of the ends of tubes never followed the quality, so a busy model had finely rounded edges on outlines with corners. Now they go first (`roundings` in
  `geometry/profile.ts`), and ribs give up columns in pairs, so that every rib keeps its height. The coarsest models get 30 to 60 % finer for the same triangles: creatures below 30 % detail 10 → 3, below 50 % 82 → 45; things below 30 % 15 → 10
- **A flat ribbon that curls** (`"up": "out"`) keeps its flat side where its path is straight or turns the other way. It was turned round there within a few rows and looked pinched. Only for flat sections: in the round body of `windnocent` it would move the stripes
- **Recipes repaired after a look at their pictures:** `slicely`, `generostar`, `bootswain`, `woolcano`, `crabaret`, `mittamigo`, `ketchuproar` (its feet move again), `libroar`, `promisunday` (both had more than 12 joints, now ears and beak move), `gnomotion`, `grittle`, `vasterpiece`, `wormbulance`, `fizzper`, `snapshut`, `nopaw`, `hearthold`,
  `mushrumour`, `nowhal`, `keepstone`, `drawlrus`, `byelong`

**The plan was:** outline `arch`, closed `row`, baked shadow (forms) → brows, one eye alone, wink, `whistle`, shade, white of large eyes, the faces of the clips (faces) → greeting, `float`, nobody below the ground (movement) → the check looks at movements, sharpness, quality, boats, and understands `meant` →
all warnings with pictures → both READMEs, T-166 → all sheets again.

**Seen from outside** (2026-12-30-a, T-279, 10:38 UTC): 14 Brumigos of Cozy Hollow have another feeling since today, and it is built into their `misted` clip: blanketeer, cushtellan, pairadise, cocoamoose, duvetta, creakle, boogentle, stackaroo, pillowallop, sewprise, lampadour, ouchitect, bedgehog, midnibble. Your next build of all
models takes it along by itself. If your machine has built them for the last time before that, `npm run build -w @game/creature-factory -- --only=<these> --kind=creatures` takes 20 seconds.

**Seen from outside** (2026-12-30-a, 14:13 UTC). Artists and judges of finished tasks learned this, and only their tasks say so. It belongs into `packages/content/looks/README.md`, which is in your list:
- Section 9: `wag` gets larger in the clip `wave`; for hands, tails and hems take `flap`. `pose.root` does nothing
- Section 6 or 13: a `ball` with two `sq` values looks square from the front, take a `lathe` with `rot` [90, 0, 0]. `stripes` with a `slant` over 2 leave one end without paint, take `bands`. A shiny front that looks upwards mirrors the lamp as a white spot: nod the head a few degrees
- Section 2: *Has your body a bite, a hole or a slant? Then say where the face goes, with `y`, `gap` and `eye.size`; `kneezer.json` is an example*
- Section 12: every wearable is drawn in `apps/mobile/src/stage/keeper`; a recipe with the same id may take its place

## Helper: old and new side by side
Save it as `packages/creature-factory/zz-pair.mts` (git does not see `zz-*`) and start it in that folder, for example `BEFORE=../../../before node zz-pair.mts ../../.shots/pair.png faces 230 snoozle,rumblebum`. It was tried at 17:29 UTC. It goes away together with this task.

```ts
// Draws each creature or thing twice, with the program of before and with the one of now. It lies in packages/creature-factory/zz-pair.mts.
//   BEFORE=../../../before node zz-pair.mts <out.png> <what> <size> <id,id,...>
// what: faces|sticker|clips|wave|angles|one, or JSON of shots. More: COLUMNS=, FACES=, ONLY=new|old, RECIPES=old (the recipes of before as well)
// Each id twice: the top row (or left cell) with the old program, the next with the new one. Models are remembered by hash.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const ROOT = new URL('../../', import.meta.url).pathname;
const BEFORE = `${resolve(process.env.BEFORE ?? '../before')}/`;
const [out, what, size, list] = process.argv.slice(2);
const CACHE = `${ROOT}.notes/pair/`;
mkdirSync(CACHE, { recursive: true });
const sha = (t: string) => createHash('sha256').update(t).digest('hex').slice(0, 24);
const sides = (process.env.ONLY ? [process.env.ONLY] : ['old', 'new']).map((side) => ({ side, F: `${side === 'old' ? BEFORE : ROOT}packages/creature-factory/src/` }));
const NEW = `${ROOT}packages/creature-factory/src/`;
const { loadWorld } = await import(NEW + 'node/species.ts');
const world = await loadWorld();
const { findRecipe } = await import(NEW + 'node/recipes.ts');
const { completeLook, optionsFor } = await import(NEW + 'node/make.ts');
const pools: any[] = [];
const made: Record<string, any> = {};
let drawer: any;
try {
  for (const { side, F } of sides) {
    const { PagePool, bundlePage, bundleProduct } = await import(F + 'node/pages.ts');
    const [script, product] = await Promise.all([bundlePage(), bundleProduct()]);
    const version = sha(product);
    let pool: any;
    const open = async () => (pool ??= await PagePool.open(Number(process.env.PAGES) || 2, script).then((p: any) => (pools.push(p), p)));
    await Promise.all(list.split(',').map(async (name) => {
      const [id, own] = name.split('=');
      const recipe = findRecipe(side === 'new' && own ? own : id);
      const look = side === 'old' && process.env.RECIPES === 'old' ? JSON.parse(readFileSync(`${BEFORE}packages/content/looks/${recipe.kind}/${id}.json`, 'utf8')) : completeLook(recipe);
      const options = optionsFor({ ...recipe, id }, world);
      const file = `${CACHE}${id}-${sha(version + JSON.stringify([look, options]))}.json`;
      if (!existsSync(file)) {
        const p = await open();
        const t = Date.now();
        const model = await p.run('model', look, options);
        writeFileSync(file, JSON.stringify(model));
        console.log(`${side} ${id} ${((Date.now() - t) / 1000).toFixed(1)} s ${model.info.triangles} triangles, ${Math.round((model.glb.length * 3) / 4 / 1024)} KB`);
      }
      made[`${side} ${id}`] = { side, id, look, ...JSON.parse(readFileSync(file, 'utf8')) };
    }));
    if (side === 'new' || sides.length === 1) drawer = await open();
  }
  const FACES = ['open', 'happy', 'sad', 'grumpy', 'asleep', 'wow', 'blink', 'talk'];
  const MOMENTS: [string, number][] = [['idle', 1.3], ['happy', 0.12], ['happy', 0.36], ['misted', 0.4], ['misted', 1.5], ['misted', 2.6], ['trick', 0.35], ['trick', 0.7], ['trick', 1.05], ['trick', 1.4], ['walk', 0.25], ['walk', 0.75], ['sleep', 1.2], ['talk', 0.15], ['wave', 0.5], ['wave', 0.95]];
  const cells = list.split(',').map((n) => n.split('=')[0]).flatMap((id) => sides.flatMap(({ side }) => {
    const { glb, look } = made[`${side} ${id}`];
    const yaw = look.yaw ?? -18;
    const say = (t: string) => `${id} ${t} (${side})`;
    if (what === 'faces') return FACES.slice(0, Number(process.env.FACES) || 6).map((face) => ({ glb, title: say(face), shot: { clip: 'idle', at: 0, face, yaw, close: true } }));
    if (what === 'sticker') return [{ glb, title: say(''), shot: { clip: 'wave', at: 0.62, face: 'open', yaw, ...look.portrait } }];
    if (what === 'wave') return [['idle', 0], ['wave', 0.3], ['wave', 0.62], ['wave', 0.95]].map(([clip, at]) => ({ glb, title: say(`${clip} ${at}`), shot: { clip, at, yaw, room: 1.25 } }));
    if (what === 'clips') return MOMENTS.map(([clip, at]) => ({ glb, title: say(`${clip} ${at}`), shot: { clip, at, yaw, room: 1.3 } }));
    if (what === 'angles') return [['front', 0, 8], ['left', 48, 8], ['side', 90, 8], ['back', 180, 8], ['above', 20, 42]].map(([title, yaw, pitch]: any) => ({ glb, title: say(title), shot: { yaw, pitch } }));
    if (what === 'one') return [{ glb, title: say(''), shot: { yaw } }];
    return JSON.parse(what).map(({ title, as, ground, ...shot }: any) => ({ glb, title: say(title ?? ''), as, ground, shot: { yaw, ...shot } }));
  }));
  const each = cells.length / list.split(',').length;
  const columns = Number(process.env.COLUMNS) || each / sides.length;
  const png = await drawer.run('sheet', { cells, columns, size: Number(size) });
  writeFileSync(out, Buffer.from(png, 'base64'));
  console.log(out);
} finally {
  for (const p of pools) await p.close();
}
```
