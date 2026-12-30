---
id: T-233
title: Repair in the factory what no recipe can repair, before every model is built again
phase: 2
tier: opus
size: M
area: art
status: taken
since: 2026-12-30 05:26
by: 2026-12-29-a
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

To put it in: `sed -n '/^```diff$/,/^```$/p' tasks/T-233-*.md | sed '1d;$d' | patch -p1`

```diff
--- a/packages/creature-factory/src/export/animation.ts
+++ b/packages/creature-factory/src/export/animation.ts
@@ -35,39 +35,52 @@
   return true;
 }
 
-/** Shared time lines: every channel with the same spacing uses the same key times. */
-class TimeLines {
-  readonly #known = new Map<string, Float32Array>();
+/** What many channels share is stored once: the key times of the same spacing, and everything that rests for a whole clip. */
+class Tracks {
+  readonly #times = new Map<string, Float32Array>();
+  readonly #resting = new Map<string, Float32Array>();
 
   even(frames: number, stride: number): Float32Array {
     const key = `${frames}/${stride}`;
-    let times = this.#known.get(key);
+    let times = this.#times.get(key);
     if (!times) {
       times = Float32Array.from({ length: frames / stride + 1 }, (_, i) => (i * stride) / FRAMES_PER_SECOND);
-      this.#known.set(key, times);
+      this.#times.set(key, times);
     }
     return times;
   }
+
+  /** The same value in the first and in the last moment. */
+  resting(value: readonly number[]): Float32Array {
+    const key = value.join();
+    let values = this.#resting.get(key);
+    if (!values) {
+      values = Float32Array.of(...value, ...value);
+      this.#resting.set(key, values);
+    }
+    return values;
+  }
 }
 
 function channel(
-  lines: TimeLines,
+  tracks: Tracks,
   node: number,
   path: Path,
   values: Float32Array,
   rest: readonly number[],
   frames: number,
+  needed: boolean,
 ): GlbChannel | null {
   const size = rest.length;
   const tolerance = TOLERANCE[path];
   let still = true;
   for (let i = 0; i < values.length && still; i++) still = Math.abs(values[i] - rest[i % size]) <= tolerance;
-  if (still) return null;
+  if (still) return needed ? { node, path, times: tracks.even(frames, frames), values: tracks.resting(rest) } : null;
   const stride = divisors(frames).find((s) => fits(values, size, s, tolerance)) ?? 1;
   const keys = new Float32Array((frames / stride + 1) * size);
   for (let i = 0; i <= frames / stride; i++)
     keys.set(values.subarray(i * stride * size, (i * stride + 1) * size), i * size);
-  return { node, path, times: lines.even(frames, stride), values: keys, interpolation: 'LINEAR' };
+  return { node, path, times: tracks.even(frames, stride), values: keys, interpolation: 'LINEAR' };
 }
 
 /** The shortest way between two turns needs neighbours on the same half of the sphere. */
@@ -90,35 +103,37 @@
 export interface FaceNodes {
   node: number;
   name: Expression;
+  /** Hangs on this joint of the skeleton. */
+  joint: number;
 }
 
-const shown = Float32Array.of(1, 1, 1);
-const hidden = Float32Array.of(SMALL, SMALL, SMALL);
-const start = Float32Array.of(0);
-
 export const faceScale = (visible: boolean): [number, number, number] => (visible ? [1, 1, 1] : [SMALL, SMALL, SMALL]);
 
-function faceChannel(clip: SampledClip, face: FaceNodes): GlbChannel {
-  const times: number[] = [];
-  const values: number[] = [];
-  let last: boolean | undefined;
-  clip.faces.forEach((name, frame) => {
-    const visible = name === face.name;
-    if (visible === last) return;
-    last = visible;
-    times.push(frame / FRAMES_PER_SECOND);
+/**
+ * Seconds for a change of face. A sudden step would be right, but the engine shows only the first and the last step of a clip: nobody would
+ * blink, and in the middle of a trick there would be no face at all.
+ */
+const CHANGE = 0.001;
+
+/** Has a key at both ends of the clip. With a single one the engine leaves the face as the clip before has left it when it was cut off. */
+function faceChannel(clip: SampledClip, face: FaceNodes, tracks: Tracks): GlbChannel {
+  const seen = clip.faces.map((name) => name === face.name);
+  const channel = { node: face.node, path: 'scale', interpolation: 'LINEAR' } as const;
+  if (seen.every((visible) => visible === seen[0]))
+    return { ...channel, times: tracks.even(clip.frames, clip.frames), values: tracks.resting(faceScale(seen[0])) };
+  const times = [0];
+  const values: number[] = faceScale(seen[0]);
+  const add = (time: number, visible: boolean): void => {
+    times.push(time);
     values.push(...faceScale(visible));
-  });
-  const path = 'scale' as const;
-  if (times.length === 1)
-    return { node: face.node, path, times: start, values: last ? shown : hidden, interpolation: 'STEP' };
-  return {
-    node: face.node,
-    path,
-    times: Float32Array.from(times),
-    values: Float32Array.from(values),
-    interpolation: 'STEP',
   };
+  seen.forEach((visible, frame) => {
+    if (!frame || visible === seen[frame - 1]) return;
+    add(frame / FRAMES_PER_SECOND - CHANGE, !visible);
+    add(frame / FRAMES_PER_SECOND, visible);
+  });
+  if (times[times.length - 1] < clip.seconds) add(clip.seconds, seen[seen.length - 1]);
+  return { ...channel, times: Float32Array.from(times), values: Float32Array.from(values) };
 }
 
 export function animate(
@@ -128,7 +143,10 @@
   faces: readonly FaceNodes[],
   space: FileSpace,
 ): GlbAnimation[] {
-  const lines = new TimeLines();
+  const tracks = new Tracks();
+  // a joint that a clip leaves out stays where the clip before was cut off. The body does not mind, but a face would hang in the air
+  const carriers = new Set<number>();
+  for (const { joint } of faces) for (let j = joint; j >= 0; j = skeleton.joints[j].parent) carriers.add(j);
   return Object.entries(clips).map(([name, clip]) => {
     const { frames, poses } = clip;
     const channels: GlbChannel[] = [];
@@ -147,9 +165,9 @@
       const turned = continuous(read(4, (p) => p.turn));
       const scaled = read(3, (p) => p.scale);
       for (const made of [
-        channel(lines, node, 'translation', moved, offset, frames),
-        channel(lines, node, 'rotation', turned, [0, 0, 0, 1], frames),
-        channel(lines, node, 'scale', scaled, [1, 1, 1], frames),
+        channel(tracks, node, 'translation', moved, offset, frames, carriers.has(j)),
+        channel(tracks, node, 'rotation', turned, [0, 0, 0, 1], frames, carriers.has(j)),
+        channel(tracks, node, 'scale', scaled, [1, 1, 1], frames, carriers.has(j)),
       ]) {
         if (made) channels.push(made);
       }
@@ -157,10 +175,14 @@
     // one channel always spans the whole clip, so that players know its length
     if (!channels.some((c) => c.times[c.times.length - 1] >= clip.seconds - 1e-4)) {
       const rest = placeJoint(skeleton.joints[0].offset, true, space);
-      const values = Float32Array.from([...rest, ...rest]);
-      channels.push({ node: jointNodes[0], path: 'translation', times: lines.even(frames, frames), values });
+      channels.push({
+        node: jointNodes[0],
+        path: 'translation',
+        times: tracks.even(frames, frames),
+        values: tracks.resting(rest),
+      });
     }
-    for (const face of faces) channels.push(faceChannel(clip, face));
+    for (const face of faces) channels.push(faceChannel(clip, face, tracks));
     return { name, channels };
   });
 }
--- a/packages/creature-factory/src/export/model.ts
+++ b/packages/creature-factory/src/export/model.ts
@@ -233,7 +233,7 @@
       first ??= part;
       const node = addMesh(`face${group ? group + 1 : ''}-${name}`, part, jointNodes[joint]);
       document.nodes[node].scale = faceScale(name === 'open');
-      return { node, name };
+      return { node, name, joint };
     });
   });
 }
--- a/packages/creature-factory/test/export.test.ts
+++ b/packages/creature-factory/test/export.test.ts
@@ -107,6 +107,38 @@
     }
   });
 
+  it('one face at every moment, in the way in which the engine really shows it', async () => {
+    const { glb, info } = await make(findRecipe('snoozle'));
+    const { nodes, animations } = readGlb(glb);
+    const all = nodes.map((_, i) => i);
+    const faces = all.filter((i) => nodes[i].name?.startsWith('face-'));
+    const above = (node: number): number[] => all.filter((i) => nodes[i].children?.includes(node));
+    const carriers = new Set<number>();
+    for (let level = faces.flatMap(above); level.length; level = level.flatMap(above))
+      for (const joint of level) carriers.add(joint);
+    expect(carriers.size).toBeGreaterThan(0);
+
+    for (const { name, channels } of animations) {
+      const of = (node: number, path: string) => channels.filter((c) => c.node === node && c.path === path);
+      const scales = faces.map((face) => of(face, 'scale')[0]);
+      for (const { times, interpolation } of scales) {
+        expect(interpolation, `${name}: of many steps it shows only the first and the last`).toBe('LINEAR');
+        expect([times[0], times[times.length - 1]], `${name}: a face without an end keeps the clip before`).toEqual([
+          0,
+          expect.closeTo(info.clips[name], 2),
+        ]);
+      }
+      for (let t = 0.02; t < info.clips[name]; t += 1 / 24) {
+        const seen = scales.filter(({ times, values }) => values[3 * times.findLastIndex((at) => at <= t)] === 1);
+        expect(seen.length, `${name} after ${t.toFixed(2)} s`).toBe(1);
+      }
+      // otherwise the face stays in the air when a clip is cut off in the middle of a jump
+      for (const joint of carriers)
+        for (const path of ['translation', 'rotation', 'scale'])
+          expect(of(joint, path).length, `${name}: ${path} of ${nodes[joint].name}`).toBe(1);
+    }
+  });
+
   it('are the same bytes every time, on a fresh page and after other recipes', async () => {
     const recipe = findRecipe('snoozle');
     const [first, , second] = await Promise.all([make(recipe), make(findRecipe('cocoamoo')), make(recipe)]);
```

## Where it stands
**15:10 UTC, 30 December: the forms are done, the faces are half done.** On the machine of 2026-12-29-a the program and all recipes as they were at 05:30 are kept in `/tmp/claude-0/s/282883215684/scratchpad/lanes/T-233/before-repo`; `pair.mts` next to it draws every creature with the old and the new program side by side.

- **Done, with tests:** the lost corner of `arch` (points of an outline that lie on each other count once: five more outlines of recipes profit); the closed `row` (its last leg takes the short way over the seam); the baked shadow of open shapes (an open shape is a wall one cell thick, not a filled block; 27 of 456 recipes get
  visibly cleaner, most of all `covertorch`, `well-dreamlight-library`, `kindspector`)
- **Done, tests are still missing:** white of large eyes (every cell is drawn 4 times larger and shrunk, because a canvas without a page clips along whole pixels; no file grows); the shade behind a closed eye (a soft rim, the middle stays free); `"brow": false` holds in every mood; one eye alone knows whether it is left, right or in the
  middle; `wink` in the face and the trick `wink` shut exactly one eye; the mouth `whistle` without the curve below it
- **New word `chalk`** (in `eye`): lines of closed eyes, brows and thin mouths are light on a dark part, by itself (`holedini`, `tentimid`, `capsoon`, `undabed`, `fizzper`, `midnibble`, `yadapack`, `zuccolosso`, `chronocle` had closed eyes that nobody could see). Reason: `ink` colours pupils and lines alike, so no recipe could
  repair it. `noonight` and `siestory` had chosen a light ink and got blind white pupils in `sad` and `grumpy`: they have dark ink with `chalk` now
- **Colours of the skin come from the part on which each eye really lies** (`hatishoo`, `mittamigo`, `siestory`, `sledward`, `swapwich` had the shade of the wrong part)

**The plan, in this order:** outline `arch`, closed `row`, baked shadow (forms) → brows, one eye alone, wink, `whistle`, shade, white of large eyes, the faces of the clips (faces) → greeting, `float`, nobody below the ground (movement) → the check looks at movements, sharpness, quality, boats, and understands `meant` →
all warnings with pictures → both READMEs, T-166 → all sheets again.

**Seen from outside** (2026-12-30-a, T-279, 10:38 UTC): 14 Brumigos of Cozy Hollow have another feeling since today, and it is built into their `misted` clip: blanketeer, cushtellan, pairadise, cocoamoose, duvetta, creakle, boogentle, stackaroo, pillowallop, sewprise, lampadour, ouchitect, bedgehog, midnibble. Your next build of all
models takes it along by itself. If your machine has built them for the last time before that, `npm run build -w @game/creature-factory -- --only=<these> --kind=creatures` takes 20 seconds.

**Seen from outside** (2026-12-30-a, 14:13 UTC). Artists and judges of finished tasks learned this, and only their tasks say so. It belongs into `packages/content/looks/README.md`, which is in your list:
- Section 9: `wag` gets larger in the clip `wave`; for hands, tails and hems take `flap`. `pose.root` does nothing
- Section 6 or 13: a `ball` with two `sq` values looks square from the front, take a `lathe` with `rot` [90, 0, 0]. `stripes` with a `slant` over 2 leave one end without paint, take `bands`. A shiny front that looks upwards mirrors the lamp as a white spot: nod the head a few degrees
- Section 2: *Has your body a bite, a hole or a slant? Then say where the face goes, with `y`, `gap` and `eye.size`; `kneezer.json` is an example*
- Section 12: every wearable is drawn in `apps/mobile/src/stage/keeper`; a recipe with the same id may take its place
