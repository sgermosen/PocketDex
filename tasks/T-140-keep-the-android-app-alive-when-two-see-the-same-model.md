---
id: T-140
title: Keep the Android app alive when the same model is loaded twice at once
phase: 1
tier: opus
size: S
area: app
status: taken
since: 2026-12-30 04:02
by: 2026-12-29-a
needs: [T-096]
files: [apps/mobile/src/stage/files/unpack.ts (new), apps/mobile/src/stage/files/use-file.ts (new), apps/mobile/src/stage/files/copy-out.ts (new), apps/mobile/src/stage/files/copy-out.native.ts (new), apps/mobile/src/stage/actors/Model.tsx, apps/mobile/test/stage/unpack.test.ts (new), docs/ARCHITECTURE.md]
verify: npx vitest run --project mobile unpack && npm run look -- phone -g "globe-asleep|campfire|showcase"
parts: []
---

## Goal
On a real Android phone the game disappears a few seconds after a scene with two equal things is built: two tulips, two lamps, a friend in a frame and on the stage. No browser shows it, and no first start either, because every model of the attic is there only once.

## What happens
Seen in both phone looks of 30 December, 03:29 UTC (jobs 163002787675 and 163003073265), after 10 and 35 seconds:

```text
Viro : Copied resource res:/2131755067 to [/data/user/0/…/cache/2131755067]
Viro : Copied resource res:/2131755067 to [/data/user/0/…/cache/2131755067]
libc : Fatal signal 11 (SIGSEGV), code 2 (SEGV_ACCERR), fault addr 0x7a7795fff000 in tid 4038 (pool-5-thread-3)
Viro : Copied resource res:/2131755067 to [/data/user/0/…/cache/2131755067]
```

A model that is part of the app is a resource of Android. The 3D engine (`viro_renderer-release.aar` of ViroReact 3.6.0) handles it like this:
1. `PlatformUtil.copyResourceToFile` writes it into **one file with a fixed name**, `cache/<number of the resource>`, every time and on the drawing thread
2. A pool of threads reads that file. `TinyGLTF::LoadBinaryFromMemory` believes the length that is written at the beginning of the file and never compares it with what it has read
3. So when a second view of the same model writes while the first one reads, the reader has half a file, goes on behind its end, and the process is gone

An address that begins with `file://` goes another way: `downloadURLToTempFile` gives every load a file of its own. That is how models of later globes and everything that the phone builds by itself arrive, and they never crashed.

## Steps
1. On Android a model of the app is put on the disk once (`expo-asset`, a file named after its content), and the engine gets the address of that file. In a browser and on an iPhone nothing changes
2. Two views that ask in the same moment wait for the same copy
3. The system may empty the cache while the game runs: when the engine cannot read such a file, it is copied once more before the egg appears
4. Prove it with the scenes that crashed

## Easy to get wrong
- `Model` tells the director what it waits for. That has to begin before the copy is there, or the curtain opens too early
- The engine loads again only when `source` changes. After a second copy the address is the same, so the view needs a new `key`

## Done when
- [ ] `globe-asleep`, `showcase-creature`, `showcase-keeper`, `match`, `campfire` have a picture from the real Android app
- [ ] The log of that run has no `Copied resource` and no `Fatal signal`
- [ ] A test holds two views, one copy, and the second try

## Where it stands
Just started.
