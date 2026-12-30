---
id: T-221
title: Find out whether two machines draw the same bytes
phase: 2
tier: sonnet
size: S
area: ops
status: done
needs: []
files: [packages/creature-factory/README.md]
verify: npx vitest run --project creature-factory packs
parts: []
---

## Goal
A phone knows a model and its pictures by the hash of their bytes, and the version of the whole list is made from these hashes. A release takes finished models from GitHub's cache, but the cache forgets after a week and does not know the one of another tag: then
everything is built from nothing, on whatever machine GitHub gives us that day. The factory promises the same bytes for the same recipe. That was only ever compared on **one** machine (T-101). If another processor draws a picture a hair differently, two things
happen with such a version of the server, although nobody has changed a model: families load the pictures of their later globes again, and after a way back every phone refuses the older list, so new globes wait as eggs.

## Read first
- `packages/creature-factory/README.md`, "Cache, packs and signature". `infra/README.md`, "New version, and the way back"
- `packages/creature-factory/src/node/build.ts` (`key` in `index.json`: recipe, options and program), `src/page/portrait.ts` (the pictures are drawn with WebGL, without a graphics card)

## Steps
1. GitHub has built commit `136fc81` on 29 December: 348 models in five minutes, last line `packs 9fec4e977190986e`. Do the same here, in a copy with packages of its own, at an hour when nobody needs the processors:
   ```bash
   mkdir -p /tmp/then && git archive 136fc81 | tar -x -C /tmp/then
   cd /tmp/then && npm ci && nice npm run assets:creatures | tail -1
   ```
2. **The same number?** Write one sentence with both processors into the README of the factory (`grep -m1 'model name' /proc/cpuinfo`), and this task is done.
3. **Another number?** Find out what differs: only the pictures, or models as well? Compare the hashes in `build/assets/index.json` with those of a second machine, for example a run of the workflow _Native_ whose artifact `app-assets` has the first globe.
   Then write a task for the repair. A suggestion: a release takes over the finished files of the last published image (`docker cp` out of it, before `npm run assets`). `index.json` remembers what each file was made from, so only what has really changed is
   built again, and everything else keeps its bytes.

## Easy to get wrong
- Another version of Chromium draws other pixels, that is known. Compare only builds with the same `package-lock.json`
- The key that signs the list does not matter here: the version is made from the files alone

## Done when
- [x] The README of the factory says for which machines the same bytes were seen, or a task for the repair exists

## Where it stands
**Answered on 30 December, 03:58 UTC: they do not.** A scratch test on a machine of GitHub wrote down the hashes of all models that lay in its cache, and they were compared with those of our container. 74 models had the same `key` on both sides, so they were made from the same recipe, options and program:

| | same bytes | other bytes |
|---|---|---|
| Models (`.glb`) | 64 | 10: `ladderador`, `patchlantic`, `birdcage-lamp`, `bulb-garland-post`, `hat-chimney`, `hatbox-tower`, `little-carousel`, `salt-shaker-lamp`, `sugar-cloud-bush`, `well-crumb-kingdom` |
| Portraits | 0 | 74 |
| Shapes in the Mist | 46 | 28 |

Step 1 (the commit of 29 December once more, here) is no longer needed: it would have given another number. The likely reason is the drawing without a graphics card, which uses other instructions on another processor. The repair is **T-141**, along the suggestion of step 3.
