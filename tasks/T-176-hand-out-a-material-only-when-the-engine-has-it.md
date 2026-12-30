---
id: T-176
title: Show glows and beams on the phone as light, not as grey sheets
phase: 1
tier: opus
size: S
area: app
status: taken
since: 2026-12-30 02:39
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/stage/look/heard.ts (new), apps/mobile/src/stage/look/materials.ts, apps/mobile/src/stage/look/sprite-materials.ts, apps/mobile/src/stage/look/sprites.ts, apps/mobile/src/stage/look/Air.tsx, apps/mobile/src/stage/Stage.tsx, apps/mobile/src/stage/effects/Effects.tsx, apps/mobile/src/stage/effects/Mist.tsx, apps/mobile/src/stage/effects/Swarm.tsx, apps/mobile/src/stage/globe/Trail.tsx, apps/mobile/plugins/repair-engine.ts (new), apps/mobile/plugins/repair-engine.gradle (new), apps/mobile/app.config.ts, apps/mobile/test/stage/heard.test.ts (new), apps/mobile/test/stage/sprites.test.ts (new), docs/ARCHITECTURE.md]
verify: npm run typecheck -- mobile && npx vitest run --project mobile stage/heard stage/sprites && npm run e2e -- stage -g title
parts: []
---

## Goal
On the iPhone the light of the lantern and the moonlight in the attic are big grey sheets that cover half of the picture (GitHub run 52657292233, job "ios", pictures 2 and 3). Everything that is made of a sprite can look like
that: rings on the ground, beams over wells, soft shadows, footprints, the fire. In the browser and on Android nobody sees it.

## What was found out
- The console of the iPhone says six times `Unknown Material Name: "stage-shine-streak-5f74c4"`, and the same for `stage-shine-glow-ff9b3d`. The engine (`node_modules/@reactvision/react-viro/ios/ViroReact/Views/VRTNode.mm`,
  `applyMaterialsRecursive`) then gives up: the sheet keeps the plain white material that it was born with, for ever, because nobody sets the name a second time
- `ViroMaterials.createMaterials` was called *before* the sheet was drawn, but it is only a letter to the main thread. React Native puts up views on the main thread as well, and what it puts up is always the *newest* tree
  (`RCTMountingManager.mm`, `initiateTransaction`), also when an older one had asked for it. When the main thread was busy, the sheet overtakes its own material. A real iPhone is busy too when a scene is built
- Android remembers nodes whose material is missing and tries again (`VRTNode.retryWhenMaterialRegisters`). But in the picture of the emulator (run 52651852451, `3-later.png`) beams, glow and dust are missing altogether. Not explained yet:
  the log ends after 260 lines, before the attic is built

**Found in the pictures of the parade (T-261), Android only:**
- **Halos and beams are thinner and dimmer than in the browser** (measured on the beams of `title-lit`). Fresco loads every picture premultiplied (`nativeCreateImageFromBitmap`), and the engine multiplies with alpha again: soft edges
  get dark. The engine has no blend mode for premultiplied pictures (None, Alpha, Add, Subtract, Multiply, Screen)
- **Particles are hard white specks.** `VRTParticleEmitter.getValueArrayFromDict` and `getVecValueFromDict` hand `Color.red(int)` (0 to 255) to the engine as a float; the engine's own `ParticleModifierColor` divides by 255, this class does
  not. The shader replaces the colour of the picture with the colour of the particle (`mix` by its opacity), also when no colour is given (then it is white), so a picture that is painted already does not help

## Steps
1. `look/heard.ts`: a name counts only after the engine has answered. The question is asked right behind the letter, on the same way, so its answer proves that the letter was read. `Linking.getInitialURL()` goes that way on both phones and
   does nothing.
2. `spriteMaterial` gives `null` until then, `useSprites` draws again when something new is known, and the curtain waits (`director.loading`). Whoever uses a sprite writes `ready && spriteMaterial(...)`, in the same component.
3. The stage itself mounts its engine only when the engine knows the materials of the stage (`stage-sky` and the others).
4. What shines gets a picture without transparency (`drawSprite(…, 'shine')`): its light stands in the colours, black adds nothing. Particles and paint keep the clear one.
5. `plugins/repair-engine.gradle` makes a copy of the Android library with the six missing divisions, `plugins/repair-engine.ts` hangs it into the build and stops when the version of react-viro is another one. To try it without an Android
   SDK: a Gradle project with `:react_viro` and one line `apply from`, then compare the class with `javap -c -p`: twelve new lines, nothing else.
6. A push with `[native]`, then read the pictures in the log of "Start it once": the glow is soft, the beam is blue, and the log has no `Unknown Material Name`.

## Done when
- [ ] The pictures of the iPhone and of the Android emulator show the attic as `.shots/stage/title-dark.en.png` does
- [ ] No picture of the browser has changed

## Where it stands
**Works:** `stage/look/heard.ts` knows which names the engine has really heard of. The stage opens when that is true for ours, and a sheet with light on it is drawn when that is true for its material (`useSprites`, `spriteMaterial`). Four unit tests, one of them
looks at every place that uses `spriteMaterial`. In the browser the attic, the lantern, the walk and the overview look as before (`stage`, four tests green, pictures looked at on 30 December).
**Android, run 52665321906 (commit `35e2835`), picture `3-later.png`:** the warm glow around the lantern is there now, soft, over wall and table; before, nothing was. No complaint of the engine in the log. The blue beam below the window is still missing, and the wall is
darker than in the browser. Perhaps the picture was taken a moment too early, because both beams are drawn after the glow. The parade (T-261, `npm run look -- phone -g title`) shows the same scene later and says when it was ready.
**iPhone, same run, all three pictures:** two soft blue beams and a warm glow, exactly like the browser, and no `Unknown Material Name` any more. (The lantern and the table came a minute later than the light, and planks and walls have gaps: a simulator draws on the processor, that is
another matter, T-005 and T-224.)
**Android, first parade (`phone-my9ker99`):** in the lit attic both beams, the glow and the warm walls are there, so the material works. In the dark attic, the very first scene after the start, the beam is still missing. The step `title-late` of the parade shows the
same scene a minute later: if the beam is there, a slow emulator was only late; if not, the first mount is at fault.
**Written, not yet seen on a phone:** the pictures without transparency and the repair of the library (steps 4 and 5). Unit tests for both kinds of pictures are green, the repair was tried with Gradle 9.4.1, `expo prebuild` hangs it in.
**Missing:** the pictures of the browser before and after (`npm run look -- stage`), a native build with the repair, and a parade with that app.
**Next step:** read `.shots/phone/title-late.png`, `encounter-clear.png` and `campfire.png` of that parade: coloured petals and sparks, wide soft halos. Then tick the boxes.
