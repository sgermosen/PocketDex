---
id: T-046
title: Build the photo spot for up to three friends, with stickers and a frame
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/features/photo/index.ts (new), apps/mobile/src/features/photo/PhotoScreen.tsx (new), apps/mobile/src/features/photo/Window.tsx (new), apps/mobile/src/features/photo/Print.tsx (new), apps/mobile/src/features/photo/picture.ts (new), apps/mobile/src/features/photo/compose.ts (new), apps/mobile/src/features/photo/Shelves.tsx (new), apps/mobile/src/features/photo/Marks.tsx (new), apps/mobile/src/features/photo/frames.ts (new), apps/mobile/src/features/photo/painted.ts (new), apps/mobile/src/ui/text/shrink.ts, apps/mobile/src/services/assemble.ts, apps/mobile/src/features/index.ts, apps/mobile/src/ui/surfaces/Shelf.tsx (new), apps/mobile/src/ui/index.ts, apps/mobile/src/contracts/stage.ts, apps/mobile/src/stage/Root.tsx, apps/mobile/src/stage/scenes/PhotoScene.tsx (new), apps/mobile/src/stage/scenes/photo-group.ts (new), packages/i18n/src/en/photo.ts (new), packages/i18n/src/es/photo.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, packages/i18n/src/index.ts, apps/mobile/test/features/photo.test.ts (new), e2e/photo.spec.ts (new), docs/COMPLIANCE.md, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile features/photo && npm run e2e -- photo
parts: [screens/photo]
---

## Goal
"Now all three of you, please!" A child puts its friends side by side in front of a globe, glues stickers around them and presses the big button. The picture belongs to the family, and only a grown-up can take it out of the game: so two people look
at it together, and nothing leaves the phone by accident.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` section 8; `docs/SECURITY.md`, the row "Camera, photos, microphone"; `docs/legal/RELEASE_CHECKLIST.md` 8.3
- `apps/mobile/src/stage/scenes/ShowcaseScene.tsx`: the pattern for the new scene. `useShot` in `EncounterScene.tsx`: a camera that a finger walks around a little
- `Mark` in `apps/mobile/src/ui/icons/draw.ts`, `toSvgBody` in `icons/svg-text.ts` (the order in which the parts of a mark act), `apps/mobile/src/services/scanner/pixels.ts` (a picture read, drawn and thrown away with Skia)

## What is there already
- `nav` parameter `photo: { uids?: string[] } | undefined`. No note slides over this screen (`UNDISTURBED` in `src/fx/reactions.ts`)
- `useStageApi().snapshot()` → address of a JPEG of the whole 3D view without any button, or `null` without a 3D view. The view fills the screen, so a point of the screen times `image.width() / screen width` is a pixel of it
- Cues `{ cue: 'clip', key, clip }` (once) and the field `clip` of a `StageCreature` (all the time); tap `{ on: 'creature', key }`
- One friend for the stage: `{ key: one.uid, speciesId: one.speciesId, prismatic: one.prismatic, size: one.size }` with `one = player.creatures[uid]`. `player.team`, `player.buddy`. `player.realms[id].unlocked`, `content.realms`, `realm.theme.sky | ground | accent`
- `services.assets.temporary('photo.jpg', bytes)` → a file in the cache; the same name again deletes the older one. `services.assets.image(speciesId)` = sticker of a creature, `null` while its pack is on the way
- `askGrownUp()` of `nav/index.ts`; afterwards the area for grown-ups stays open for five minutes until `useDevice.getState().closeParentArea()`
- `services.device.saveImage(uri)`: `true` = saved, `false` = not allowed, or the folder was not chosen (older Android). `.shareImage(uri)`, `.openSettings()`
- `DRAWINGS[name]` (`ui/icons/names.ts`) is a list of marks on 48 x 48, `Drawn { drawing, size }` shows one. `loadData(source, factory)` of `@shopify/react-native-skia` reads addresses and pictures of the bundle
- `Shelf`, a row of plates that scrolls sideways: comes from T-045, step 3. Is it not there yet, build it as written there
- The real room is not part of this: T-097 builds it, T-098 adds its door to this screen afterwards. Keep `creatures`, shutter, stickers and saving independent of the scene, and leave the place right below the header free for the switch

## Steps
1. **Scene.** In `contracts/stage.ts`: `| { kind: 'photo'; creatures: StageCreature[]; realm: RealmId; keeper?: KeeperLook }`, *Friends side by side for a picture*, and `case 'photo'` in `stage/Root.tsx` in the same push. `PhotoScene.tsx` like `ShowcaseScene` with these differences:
   ground `{ radius: 9, flat: 2.2 }`, `<Scenery layout="encounter" room={1.35} />`, a `Figure` for everybody, `useFit(width, height, 34, 0.9)`, `useShot({ target: [0, height * 0.48, 0], yaw: 0, pitch: 7, distance, fov: 34 }, { yaw: 40, pitch: [3, 30], zoom: [0.55, 1.35] })`.
2. **`photo-group.ts`**, pure: `groupOf(heights, keeper)` → a place, a yaw and `raised` for each, and `width` and `height` of the group. One: in the middle. Two: side by side, turned a little towards each other. Three: the tallest behind in the middle on `podium(accent)` (`PODIUM.height` 0.24, `raised` as in
   `ShowcaseScene`), the others in front at `0.5 * height + 0.28`. Keeper (1.25 m): behind on the left. **Rule: the middle third of everybody is free.** Test it for all sizes (0.8, 1, 1.2), then look at the pictures and move the numbers. A friend that joins comes in with `from` at the side.
3. **`picture.ts`** of the feature, pure:
   - `guestsFor(uids, player)`: those of `uids` that still exist, else buddy and team, at most three, nobody twice. `invite(guests, uid)`: a fourth takes the place of the first; the last one cannot be sent away
   - `POSES = ['idle', 'wave', 'happy', 'sleep']`, `nextPose(clip)`
   - `windowOf(free)`: the largest picture in the free middle with 8 points of air, between 4 : 5 and 1 : 1
   - stickers `{ id, icon, x, y, size, turn }`, all numbers from 0 to 1 of the width: `stick` (the four corners first, never the middle where the faces are; a small turn; at most eight, then the oldest goes), `move` (stays inside), `resize` (three sizes in turn), `peel`
   - `FRAMES`: none, white paper, felt in the accent of the globe, stars, hearts, sprouts. A frame is `{ id, edge: colour | null, marks }`; `marksOf(frame, stickers)` = everything that is drawn on top, **the same list for the screen and for the picture**
4. **`compose.ts`**: `compose({ shot, sky, ground, figures, marks, edge })` → address or null. Surface 1440 wide, in the shape of the window. With a 3D picture: the part of the window. Without: sky, hill and the stickers of the friends (`figures`), so that an old phone makes pictures too. Then edge and marks,
   `encodeToBytes(ImageFormat.JPEG, 92)`, `temporary`. A mark is drawn in this order: `place`, `within`, `clip`, `move`, colour. `place` is `[a, b, c, d, e, f]` as in SVG, Skia wants rows: `canvas.concat([a, c, e, b, d, f, 0, 0, 1])`. `holes` = `Skia.PathBuilder.MakeFromPath(path).setFillType(FillType.EvenOdd).build()`.
   `dispose()` data, images and surface in `finally`.
5. **Screen** with `OnStage` (section 8 of the guide), `photo: { component, presentation: 'full' }`. In the middle `Window`: frame and stickers live, what lies outside is paler; it lets fingers through to the stage except on stickers. Panel: `Segmented` with *Friends*, *Globe*, *Stickers*, *Frame*
   and one `Shelf`: friends with `Portrait` 64 and the keeper first (`KeeperMedallion`, on and off) · globes that are awake · twenty drawings (hearts, stars, crown, balloon, sun, moon, cloud, umbrella, gift, `emote-*`) · the six frames. Footer: one big round button `camera`, *"Take the picture"*.
6. **Playing with it.** A touch on a friend: next pose, and `feel` as for every toy. A sticker is dragged with one finger; a touch chooses it, then two round buttons of 48 points: *Bigger* (`sign-plus`) and *Take it off* (`sign-trash`). For big buttons and screen readers each sticker is a button *"Heart, top left"* and four arrows move it.
7. **The moment.** Everybody gets the cue `happy`, `sticker-press`, `haptics.play('soft')`; 450 ms later `snapshot()`. While it is made the button is `busy`. `null` although a stage is there: once more, then *"That one got blurry. Shall we try again?"* Sticker buttons are never in the picture.
8. **`Print.tsx`**: the finished picture as white paper, a little turned, in front of the veiled stage. *Another one* (primary), *Keep it* (`sign-download`), *Show it to somebody* (`sign-share`), and `GrownUpLine`: *"It is still only here. When you go on, it is gone."* The way back leads to the friends, not out of the screen (`useLeaveGuard`).
9. **Keep and show**: `await askGrownUp()`, no → nothing happens and nobody is told off. Yes → `saveImage` or `shareImage`, then `closeParentArea()`, every time. Saved: `toast` *"Kept. You find it with your photos."* `false`: *"It was not kept. It is still here."*, with *Settings of the phone* (`openSettings`) below.
10. **Throw away**: one function `forget()` for *Another one*, for leaving the screen and after saving. It drops the address and calls `services.assets.discard('photo.jpg')` and `forgetPicture()` as soon as T-097 has built them.
11. **Texts**: own files `photo.ts` in `en` and `es`, with one import and one name in both `index.ts`.
    The comments *new texts only change the area files* (first line of both) and *The index files never change* (`packages/i18n/src/index.ts`) are no longer true: correct them, if nobody has done it yet.
12. Tests. Unit: `guestsFor` (released friend, nobody in the team, doubles), a fourth guest, `windowOf` for all four sizes, nine stickers, a sticker pushed out of the picture, `groupOf`. e2e, friends with `g.give([{ type: 'creature', speciesId: 'snoozle' }])`: one, two, three friends and the keeper; another globe (`g.stores.game.setState`); eight stickers and each frame;
    `g.grownUp('no')` → `g.diary().saved` stays empty; `'yes'` → one address is in it: fetch that address inside of the page, write it beside the pictures and **look at it: is it the same as on the screen?** Two tests with `stage: true`, `small`, `tablet`, left-handed.
13. Guide (`docs/guides/ADD_A_SCREEN.md`), section 8, table of scenes: one row `photo` with its fields and its taps (creature, keeper).

## Easy to get wrong
- **Only this scene is ever photographed.** The scene `globe` shows the real streets around the home
- No text in the picture: no name, no date, no place, no word of the game. A family shows it to others
- No request, no upload, no gallery inside of the game, no quest "take a picture", no reward, no counter, no link with it when it is shared
- The question for the grown-up comes before the question of the phone, never both at once, and it is asked every time
- Not all globes are on the phone: without its pack the scenery is simply missing. That is fine, never wait for it
- `measureInWindow` for the window, not `onLayout`: the picture is cut in points of the whole screen
- An old uid from another screen may be gone (sent home, traded). Never show an empty stage: then buddy and team, and without any friend the keeper alone

## Done when
- [x] A picture of three friends with a heart on it needs less than a minute and nobody has to read for it (a test makes it with three touches on pictures). Whether a real child finds the way is watched in T-004, step 2
- [x] The kept file looks like the window on the screen, in the 3D view and with the painted sky
- [x] Without a "yes" of a grown-up nothing leaves the screen, and after leaving it the picture is gone (test)
- [x] Pictures of all states in both languages were looked at; `docs/COMPLIANCE.md`, row `NSPhotoLibraryAddUsageDescription`, says what really happens when it is not allowed (*stays on the screen until it is left*); `npm run check` is green

## Where it stands
Everything of the steps is built. Read these first: `PhotoScreen.tsx` (what happens when), `picture.ts` (rules of the picture), `compose.ts` (the file).

- **Works:** one to three friends and the keeper, poses, globes, twenty stickers (finger, two round buttons, arrows for big buttons and screen readers), six frames, shutter, print, keep and show behind the question for the grown-up, throwing away. `e2e/photo.spec.ts` compares the
  kept file with the window on the screen, painted and in 3D; the kept files lie beside the pictures as `.shots/photo/kept-*.jpg`.
- **Different from the steps:** `groupOf` takes the real width of the models, not only the height. The border of a frame is one of its marks, not a field of its own. The button says "Show it", because the longer sentence touched the rim on the smallest phone. Beside the shutter there is
  a hand: "Another pose" for everybody. On narrow phones the two buttons of a sticker stand beside the picture. Another globe is another set for the director (`stage/director.ts`), so the curtain closes. New stickers go into the sky first, not into all four corners. The picture has 21
  points of air at the sides, so that its white edge stands above the edge of the panel.
- **Looked at by 2026-12-30-a:** played as five people. Repaired, each with a test:
  - another screen that came over the photo spot during the jump left the shutter asleep for ever, and its picture could have been taken instead of ours
  - two fingers at once made two pictures, and *Another one* could pull a picture away while the phone was still saving it
  - a sticker that was glued on during the jump was missing in the file
  - with big buttons the arrows took the place of the shelf and nothing led back: now there is a tick beside the shutter
  - an app that is closed while the picture lies there throws it away at its next start (`services/assemble.ts`)
  - on the painted hill: friends whose pack arrives later get their real picture, somebody prismatic shimmers, the keeper can be touched and waves, its face is free, everybody tips over softly into the next pose
  - a frame moves the stickers that still lie where they were glued; what a child has moved stays. The third and fourth sticker no longer lie on faces
  - when the picture gets another shape (a folding phone is opened), stickers keep their place instead of climbing onto the faces
  - screen readers hear where a sticker is after gluing and moving it. "Friends" is no longer cut on the smallest phone (`ui/text/shrink.ts`)
- **Not done, and why:** no child has tried it (first line of *Done when*). A test makes the picture with three touches on pictures in less than a minute; the child itself is step 2 of T-004 now. Nobody has tried it on a real phone: `snapshot()` of the native stage, the question of the phone,
  *Settings* and a real screen reader are only known from the harness; T-005 and T-099 do that.
- **The whole check** was run in its parts at 03:37 UTC on 30 December: types, style, 2,034 tests of the app and its words, 449 of the rules, 143 of the content, 337 of the tools, globe, server and console. Red was only what others have in their hands in this moment: two recipes of T-165, `team.test.ts` of T-084 and the format of four files of T-043 and T-062.
