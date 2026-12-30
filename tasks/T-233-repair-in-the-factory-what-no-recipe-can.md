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
files: [packages/creature-factory/src/paint/eyes.ts, packages/creature-factory/src/paint/mouths.ts, packages/creature-factory/src/bake/face.ts, packages/creature-factory/src/rig/clips.ts, packages/creature-factory/src/rig/motion.ts, packages/creature-factory/src/assemble.ts, packages/creature-factory/src/check/inspect.ts, packages/creature-factory/src/check/check.ts, packages/creature-factory/src/geometry/*, packages/creature-factory/src/export/model.ts, packages/creature-factory/test/*, packages/creature-factory/README.md, packages/content/looks/README.md]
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

**Seen from outside** (2026-12-29-a, lane "encounter", T-033, 09:05 UTC): ***no face moves while a clip plays*, please take it into this rebuild.** `faceChannel` (`src/export/animation.ts:101`) writes the expressions as channels with `"STEP"`, and of such a channel the engine shows only the first and the last key.
Counted in the 365 finished files: **nobody ever blinks** (`idle`) or moves the mouth (`talk`), nobody smiles in `wave`, 319 show only the first face in the Mist (Snoozle never shuts its eyes there: exactly what a child has to recognise), and **208 have no face at all for 0.8 s in the middle of their trick**, only the shade around the eyes
(1.46 s in Knozzle, Nopaw, Napkindly). Seen frame by frame in the browser, which plays the same engine: 29 frames of `misted`, 22 of `idle`, 17 of `talk`, 12 tricks. Nobody has looked at it on a phone.
**The cure, proven with the same frames:** the same keys as `"LINEAR"`, with the old value once more a thousandth of a second before each change (`0 on · 1.249 on · 1.25 off · 1.416 off · 1.417 on`). Then Snoozle falls asleep, its head sinks, it is startled with wide eyes, it blinks, and it talks. A channel with one single key can stay as it is.
Worth a test in `test/`: no channel with more than one key is a `STEP`, and at every moment of every clip exactly one expression is shown. The other expressions become visible with this for the first time in motion, so look at `misted`, `talk` and `trick` in the "after".

## Where it stands
Just started.
