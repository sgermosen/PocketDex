---
id: T-019
title: Repair fifteen models that cannot be built, and look at the faces of all the others
phase: 1
tier: sonnet
size: L
area: art
status: done
needs: []
files: [packages/content/looks/creatures/allofuss.json, packages/content/looks/creatures/borrowatt.json, packages/content/looks/creatures/brrmuda.json, packages/content/looks/creatures/dandelawn.json, packages/content/looks/creatures/everybodear.json, packages/content/looks/creatures/jamboreep.json, packages/content/looks/creatures/lampadour.json, packages/content/looks/creatures/mossquire.json, packages/content/looks/creatures/packodile.json, packages/content/looks/creatures/promisunday.json, packages/content/looks/creatures/toastuvius.json, packages/content/looks/creatures/waitingale.json, packages/content/looks/creatures/whatiffin.json, packages/content/looks/props/washing-line-bridge.json, packages/content/looks/props/well-echo-attic.json]
verify: npm run assets:creatures
---

## Goal
`npm run assets` stops with an error, so no release can be built, and the sounds after it are never made. Fifteen recipes were written down but never built. The other 340 build, but
nobody had looked at all of them: 263 warnings named covered eyes, floating parts and too much detail (state of 28 December, see *Where it stands* for today).

## Steps
1. Read `packages/content/looks/README.md` and `packages/creature-factory/README.md`. Look at one creature: `npm run preview -w @game/creature-factory -- snoozle --out .shots/look/snoozle.png`.
2. Repair what cannot be built, without making it plainer than it has to be:

   | Recipe | Problem |
   |---|---|
   | allofuss, borrowatt, brrmuda, dandelawn, everybodear, jamboreep, mossquire, toastuvius | 12,062 to 16,466 triangles, 12,000 is the limit |
   | brrmuda, lampadour | 569 and 501 KB, 500 KB is the limit |
   | packodile | Unknown bone "tail" |
   | promisunday, whatiffin, props/washing-line-bridge | colours "a-4-9", "a+10-8", "w+22-8" cannot be read |
   | waitingale | `torso.caps` has to be a list |
   | props/well-echo-attic | about 35,000 triangles instead of 3,600 |

3. Go through all creatures, one globe after the other, on contact sheets of twelve. A face is the most important thing: both eyes and the mouth can be seen from the front, nothing
   floats, nothing pokes through, and the creature still looks like its words in `packages/content/src`. Repair what is wrong. `zesterday` for example hides its whole face behind the peel.
4. The build prints warnings with numbers. Most of them are true; a warning that is wrong is a mistake of the checker in `packages/creature-factory/src`, so repair it there.

## Done when
- [x] `npm run assets` ends without an error and makes the sounds too
- [x] Every creature was looked at from the front and from the side
- [x] No warning about a covered face is left that is not meant that way (list below)

## Where it stands
All 346 recipes pass `npm run looks:check` (T-095), which is part of `npm run check` now. The fifteen broken ones can be built again; they and thirteen others that the repaired mirror has changed were looked at.
All creatures were looked at from the front. Beyond the table above these were repaired: `slicely` hid its face behind the berry it offers, the tongue of `zippato` hung next to its mouth, the visor of `mossquire` was shut.
From the side: the beaks of `critigull` and `waitingale` pointed to the sky, so the glasses of the gull hung in the air. The check says so now (`ahead` in `src/kit/part.ts`).

Warnings about covered faces that are **meant that way**, so nobody has to look for them again: `waithare` (counts with its ears over its eyes and lifts them when it is happy), `siestory` (sleeps under its book),
`spadoodle` (counts to twenty), `tiltoria` (icing over one eye), `bootswain`, `generostar`, `moondesto`, `shyberry`, `stirlock`, `foghankie`, `woolcano`, `fizzper` (a trunk, a leaf, a chimney or a scarf in front of the mouth).

**The complete build ran on an empty machine**: job "Models and sounds" of the run 52640766194 on GitHub (30 December): 348 recipes, 0 errors, 302 s, and all sounds, in 7.5 minutes.
Its 41 warnings about covered faces were looked at one by one. `notyettle` could not be read at all (the spout stood between its eyes): the spout is at its side now, and it holds it shut with an arm over its head. All others are glasses, beaks, cheeks or a hem that
cover a little and leave the face readable.
