---
id: T-097
title: Build the view into the real room with everything that is asked before it opens
phase: 1
tier: opus
size: L
area: app
status: taken
since: 2026-12-30 01:22
by: 2026-12-30-a
needs: [T-021, T-066]
files: [apps/mobile/src/stage/ar/RealRoom.tsx (new), apps/mobile/src/stage/ar/RoomScene.tsx (new), apps/mobile/src/stage/ar/RoomSigns.tsx (new), apps/mobile/src/stage/ar/PretendRoom.tsx (new), apps/mobile/src/stage/ar/useRealRoom.ts (new), apps/mobile/src/stage/ar/entrance.ts (new), apps/mobile/src/stage/ar/room.ts (new), apps/mobile/src/stage/ar/floor.ts (new), apps/mobile/src/stage/clock.ts (new), apps/mobile/src/stage/scenes/EncounterCast.tsx (new), apps/mobile/src/services/harness/room.ts (new), apps/mobile/src/features/gallery/pages/Room.tsx (new), apps/mobile/test/stage/room.test.ts (new), apps/mobile/test/stage/clock.test.ts (new), e2e/room.spec.ts (new), apps/mobile/src/stage/Stage.tsx, apps/mobile/src/stage/Root.tsx, apps/mobile/src/stage/index.ts, apps/mobile/src/stage/hooks.ts, apps/mobile/src/stage/director.ts, apps/mobile/src/stage/picture.ts, apps/mobile/src/stage/picture.native.ts, apps/mobile/src/stage/actors/cast.ts, apps/mobile/src/stage/effects/Mist.tsx, apps/mobile/src/stage/effects/Ribbon.tsx, apps/mobile/src/stage/scenes/EncounterScene.tsx, apps/mobile/src/stage/look/materials.ts, apps/mobile/src/stage/look/moods.ts, apps/mobile/src/contracts/stage.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/create.ts, apps/mobile/src/services/create.native.ts, apps/mobile/src/services/assemble.ts, apps/mobile/src/services/assets/service.ts, apps/mobile/src/services/phone/files.ts, apps/mobile/src/services/harness/browser.ts, apps/mobile/src/debug/controls.ts, apps/mobile/src/Root.tsx, apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/ui/surfaces/Dialog.tsx, packages/i18n/src/en/ar.ts, packages/i18n/src/es/ar.ts, apps/mobile/test/stage/director.test.ts, docs/guides/ADD_A_SCREEN.md, docs/ARCHITECTURE.md, docs/COMPLIANCE.md]
verify: npx vitest run --project mobile stage/room stage/director && npm run e2e -- room
parts: [room/encounter, room/photo, texts/ar]
---

## Goal
A Brumigo on the own carpet is what the store pictures promise and what children ask for. This task builds the second 3D view that shows an `ArMode` in the real room (one creature during an encounter, up
to three friends for a photo), and everything that has to be asked before the camera goes on, in one hook, so that no screen can forget it. The doors in the screens and the globe on the table are T-098.

## Read first
- `apps/mobile/src/contracts/stage.ts`: `ArMode`, `StageApi`. `apps/mobile/src/stage/`: `Stage.tsx`, `Root.tsx`, `director.ts`, `scenes/EncounterScene.tsx`, `effects/Mist.tsx`, `effects/Ribbon.tsx`, `look/Weather.tsx`
- `node_modules/@reactvision/react-viro/components/AR/`: `ViroARSceneNavigator.tsx`, `ViroARScene.tsx`, both `.web.tsx`; `components/Web/viroVirtualCamera.ts`
- `docs/legal/STORE_FORMS.md` section 6, `docs/legal/RELEASE_CHECKLIST.md` section 8, `docs/UX_BLUEPRINT.md` sections 6 and 12, `docs/guides/ADD_A_SCREEN.md` sections 4, 8, 12, 15

## What is there already
**The engine**, the same components on phones and in the browser:
- `<ViroARSceneNavigator provider="none" initialScene={ROOM} hdrEnabled pbrEnabled bloomEnabled shadowsEnabled multisamplingEnabled onARSessionError={({ error, message }) => ...} />`. `ROOM = { scene: RoomScene }` is a constant
  of the module like `FIRST_SCENE` in `Stage.tsx`. Without `provider="none"` it is the maker's cloud. `ViroTelemetry.setEnabled(false)` in `Stage.tsx` covers it. Never `frontCameraEnabled`
- `<ViroARScene anchorDetectionTypes={['planesHorizontal']} onTrackingUpdated={(state, reason)} onAnchorFound onAnchorUpdated onAnchorRemoved={(anchor)} onAmbientLightUpdate={({ intensity })} onCameraTransformUpdate={({ position, forward })}>`
- `state` 1 nothing, 2 limited, 3 normal (`ViroTrackingStateConstants`); `reason` 2 moved too fast, 3 too little to see, 4 too dark, only Android (`ViroARTrackingReasonConstants`). `intensity` 1000 = a normal room
- Anchor: `{ anchorId, type, position, center, rotation, width, height, alignment }`, metres and degrees. `center` counts from `position` and is turned with the plane (0 in the browser). Floors and tables are `Horizontal` or `HorizontalUpward`
- Every direct child of `ViroARScene` is tied to the real room as soon as tracking is normal. So: one `ViroNode` for the place as a direct child, position and rotation as props, everything that moves inside of it
- `ViroGameLoop` works in it. `<ViroQuad arShadowReceiver>` shows only the shadow that falls on it. `onClick={(position) => ...}` works on quads and boxes
- Errors: `CAMERA_PERMISSIONS_NOT_GRANTED`, `AR_NOT_SUPPORTED`, and on Android `ARCORE_NOT_INSTALLED`, `ARCORE_USER_DECLINED_INSTALL`, `ARCORE_NEEDS_UPDATE`, `ARCORE_TRANSIENT` and more that begin with `ARCORE_`
- **A view of the engine throws all built materials away when it goes** (iPhone `clearAllMaterials`, Android `shouldReload` in the libraries). Whatever took its material before that moment keeps a dead one, and `paint` changes nothing
  visible any more. A browser does not show this mistake
- Browser only: `virtualCamera={{ planes, onReady }}` with `webRendererOptions={{ assetBaseUrl: '/viro/' }}`: no camera, tracking normal at once, no report about light. `planes` = `ArPlaneAnchor[]` of `@reactvision/viro-web-renderer`:
  `{ id, center, normal, rotation, width, height, alignment: 'HorizontalUpward', confidence }`; `[]` finds nothing, a changed list arrives as found, updated, removed. `onReady({ lookFrom(position, target) })` moves the camera, which sees
  67 degrees along the long side: looking straight ahead, the floor begins only 1.5 m away

**The stage and the phone:**
| Name | What it gives |
|---|---|
| `Figure` (`stage/actors/Figure.tsx`) | `creature height at={{ x, z, yaw }} from speed clip material shadow`. Another `at` = it walks there. Its touches need `Fingers`, because `Model` sets `ignoreEventHandling` |
| `trueHeight(creature)` (`actors/Creature.tsx`), `castMember(key)` (`actors/cast.ts`) | Metres in a real room · `.actor()` with `set once trick hearts hop push`, `.pilot.go(pose)` |
| `burst({ recipe, at, height, tint })`, `<Effects />` (`effects/Effects.tsx`) | `at` counts from the parent of `<Effects />` |
| `createHeroLight`, `createTimeline`, `createRamp`, `useCue`, `GroundRing` | What `EncounterScene` is made of |
| `useMade(name, build)`, `paintStudio(mood.studio)`, `useQuality()`, `useCalm()`, `paint`, `paintAll` | Light files made on the phone · what it can do · shader values, their meaning at the top of `look/shaders.ts` |
| `director.loading()`, `useStageMissing()` | The curtain waits until the result is called, at most 3.5 s · true = no 3D view on this phone |
| `services.device.arSupport()`, `.openSettings()`, `services.camera.status()`, `.request()`, `services.local` | Android says `full` also when Google's service is not installed: opening the view then leads to the Play Store |
| `useWorld` `calm` `tooFast` · `useDevice` `settings.arEncounters` `.readAloud` | `calm` = stands still for some seconds, always true in `stroll` and without an outing |
| `ask tell toast say Speaker Button` (`ui/index.ts`), `askGrownUp` (`nav/index.ts`), `openOutside(url)` (T-066) | `Speaker` reads its line aloud by itself. `stage/ar` may import `nav/index.ts`: that file does not import the stage |

## Steps
1. **One engine at a time.** Today `director.leave(away)` only sets a flag, `Stage.tsx` hides the normal view, and nobody calls it: with AR two engines and two clocks would run.
   - `director.ts`: `away` becomes `engine: 'stage' | 'none' | 'room'`, `leave` becomes `switchTo('stage' | 'room')`: `closing`, after `CLOSE_MS` `building` with `'none'`, after 250 ms `building` with the new one and `visit + 1`, then
     `opening`. The pause is there because of the dead materials. Called back while closing it opens again. It works without a wish and does nothing when `absent`. A scene that changes in between must not open the curtain: `follow()` does
     that today when the set stays the same. Tests for all of this in `director.test.ts`
   - `Stage.tsx`: inside `<View ref={view}>` stands `Viro3DSceneNavigator`, nothing, or `<RealRoom />`, the last one in an error boundary (pattern `OrSky` in `nav/Backdrop.tsx`) that goes back and says `ar.broken`. `<Fingers />` only
     with `'stage'`. `Curtain` lies above everything. `styles.hidden` and both `away ? null` in `stage/Root.tsx` go
   - `clock.ts`: `tick({ dt })` = `everyFrame` of `stage/Root.tsx`, for both roots. `keepGoing()` = a timer in `Stage.tsx` that steps the director when no frame came for 300 ms: without an engine or with one that does not start there are
     no frames, and the curtain would stay shut for ever. It steps only the director, never `loop.run`
2. **One encounter for both pictures.** Move the state, the timeline, `useCue` and the block with `Figure` and `Mist`, `Ribbon` and `GroundRing` of `EncounterScene.tsx` into `EncounterCast.tsx` with
   `creature mist charm height speed leaveTo floor camera?: { closer(), shake(strength) }`. The scene gives `rig.aim` and `rig.shake` as `camera`; in the room nobody moves the camera. `floor` = height of the feet in the world, default 0,
   for `stage_mist` (0 today) and `stage_ribbon` (the local `at[1]` today). `ArMode` encounter gets `charm?: ElementId`. The answers to `trick`, `clip`, `hearts` move from `stage/Root.tsx` into `actors/cast.ts` for both roots; in the room
   `confetti` bursts above the creature and `shake` does nothing.
3. **What can be wrong, without React** (`test/stage/room.test.ts`):
   - `entrance.ts`: `createEntrance(tools).enter(): Promise<boolean>`. Order, every "no" ends it: standing still (else a note `ar.stand` or `ar.fast`) → camera: `unasked` = `tell` with `ar.camera.*` and `common.button.continue`, then
     **in any case** `request()`; `denied` = `ask` with `ar.camera.off*`, `common.button.settings` → `askGrownUp()` → `openSettings()` → Android, once per phone (`services.local`, key `ar.google`): `askGrownUp()`,
     `useDevice.getState().closeParentArea()`, the notice `ar.google` → the safety sentences, **last and every time** → standing still once more. This is the only place that knows whether AR may open: the pause on the day of an eclipse
     (`docs/legal/SAFETY_CONCEPT.md` section 4) will be one more line here
   - `floor.ts`: `planeOf(anchor)`, `spotFor(planes, camera, { near: 0.8, far: 2.5, wish, space: 0.5 })` = where the middle of the picture meets a flat surface, wish 1.2 m for an encounter and 2 m for a photo; the turn towards the phone
   - `room.ts`: states `closed searching here lost`, hints `search slower bare dark nothing stand lost tap`, and `roomStore` with the mode that is shown. Nothing found after 15 s → `nothing`. Not `calm` for 3 s → `stand`, for 20 s →
     closes. `tooFast` closes at once. Lost for 2 s → `lost`. The engine and the pretend room call the same inputs
4. **`RealRoom.tsx` and `RoomScene.tsx`.** `<ViroGameLoop onUpdate={tick} />`, a loading mark until the first message about tracking, `cameraNow.scale = 1`. Every frame `paintAll('stage_fog', [0, 0, 0, 0])` and
   `paintAll('stage_fog_shape', [20, 60, 1, time % 3600])`. Light environment and sun as in `Weather.tsx`, but **without `Weather`: its sky would cover the camera**. Three strengths of a neutral studio beside `attic` in `moods.ts`,
   and a sun that follows `intensity / 1000` between 0.35 and 1.3, smoothed over a second. Then `switch (mode.mode) { case 'encounter': ... case 'photo': ... }` inside of one node for the place whose +z looks at the phone:
   `trueHeight` (beside real furniture a wrong size is seen at once), `arShadowReceiver` (a tap on it = `at`, it comes over), `<Effects />`, and per friend an invisible box (new material `touch`: alpha 0 in the colour, opacity stays
   1) that hops and calls `director.tap({ on: 'creature', key })`. Photo: up to three on an arc. Leaving = two metres and a puff, because there is a wall.
5. **The hook**, exported from `stage/index.ts` with `RoomSigns` and `useRoomSupport(): boolean`: `useRealRoom(mode: ArMode | null): { can: boolean; open: boolean; hint: RoomHint | null; enter(): Promise<boolean>; leave(): void }`.
   `can` = the phone has said that it can, the stage is not missing, and for encounters `settings.arEncounters` (that switch is about walks; a photo at home is always the wish of somebody). It closes when the screen goes, when
   another page lies above (`useInFront`), when `mode` is null and when the app goes to the background. A new `mist` or `clip` changes the picture without closing the curtain. `<RoomSigns room={room} />` = a `Speaker` with the hint
   and the button `ar.button.leave`; the screen says where. An error that begins with `ARCORE_` also forgets `ar.google`, so that the grown-up is there again the next time.
6. **Pictures.** One fixed name `stage-picture.jpg` in `picture.native.ts` (today every picture gets a new name and stays in the cache), `AssetService.discard(name)` beside `temporary` in all its places, `StageApi.forgetPicture()`.
   `RealRoom` hands its navigator to `setPictureRefs`, because the browser version takes the picture with it. Should the camera be missing on a picture of a real phone (T-005), the engine has its own `sceneNavigator.takeScreenshot(name, false)`;
   never `true`: that saves into the gallery at once, without the grown-up.
7. **The pretend room.** `services/harness/room.ts`: a store `{ support: 'none', floor: true, table: true, light: 1000, sight: 'good' }`, read by `arSupport` in `services/create.ts`, changed by `__game.room(change)`. `PretendRoom.tsx`
   (floor, two walls, rug, table 0.45 m high) comes with `require` only in the harness, like the tools in `src/Root.tsx`. The camera is 1.1 m high and looks down (`lookFrom`).
8. **The words** below. `Question` in `Dialog.tsx` gets `link?: { label: string; onPress: () => void }`, a quiet button under the text: Google wants its link to `https://policies.google.com/privacy`, and it opens with `openOutside`.
9. **Gallery page `room`** (`whole: true`, details `encounter` and `photo`), so that the browser and people with a phone can play it before the screens exist. In a debug build of a phone nothing opens the gallery today: in `src/Root.tsx`, only
   with `__DEV__` and not on `web`, `DevSettings.addMenuItem('Real room', () => nav.push('gallery', { page: 'room' }))` of `react-native`. `e2e/room.spec.ts` with `game.open({ age: 'kid', stage: true })` and `g.room({ support: 'full' })`.
   The hook and `room(change)` go into `ADD_A_SCREEN.md`, sections 8 and 16.

| Keys of `ar`, several in one row | English | Spanish |
|---|---|---|
| `button.enter` · `room` · `table` · `leave` | See it right here · In our room · On our table · Close the camera | Verlo aquí mismo · En nuestro cuarto · En nuestra mesa · Cerrar la cámara |
| `safety.title` · `ready` | First we look around · All clear | Primero miramos alrededor · Todo despejado |
| `safety.words`, word for word | Play with your grown-up. Look around you first: steps, tables, streets, other people. Then stand still. | Juega con una persona mayor. Primero mira a tu alrededor: escalones, mesas, calles, otras personas. Después, quédate quieto. |
| `stand` | First we stand still. Then we play. | Primero nos quedamos quietos. Luego jugamos. |
| `fast` | We wait until you walk again. Never play while riding or driving. | Esperamos hasta que vuelvas a caminar. Nunca juegues mientras vas en bici o conduces. |
| `camera.title` · `words` | May I look through the camera? · Then your Brumigos stand right in front of you. What I see stays on this phone, and I keep no pictures. | ¿Puedo mirar por la cámara? · Así tus Brumigos estarán justo delante de ti. Lo que veo se queda en este teléfono y no guardo imágenes. |
| `camera.offTitle` · `offWords` | The camera is switched off · A grown-up can switch it on in the settings of this phone. Until then we play with the picture. It is just as lovely. | La cámara está desactivada · Una persona mayor puede activarla en los ajustes de este teléfono. Mientras tanto jugamos con el dibujo, que es igual de bonito. |
| `google.title` · `install` · `link` | For grown-ups: Google helps here · If it is not on this phone yet, Google asks to install it. · Google Privacy Policy | Para mayores: aquí ayuda Google · Si aún no está en este teléfono, Google pedirá instalarlo. · Política de Privacidad de Google |
| `google.words`, word for word | This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the Google Privacy Policy. | Esta aplicación funciona con Servicios de Google Play para RA (ARCore), que ofrece Google y que se rige por la Política de Privacidad de Google. |
| `sign.search` · `slower` | Look at the floor and move me slowly to and fro. · Slowly, slowly. I am getting dizzy. | Mira al suelo y muéveme despacio de un lado a otro. · Despacio, despacio. Me estoy mareando. |
| `sign.bare` · `dark` | I see too little here. Look at a carpet or a patterned floor. · It is too dark for my eyes. Some light, please. | Aquí veo poco. Busca una alfombra o un suelo con dibujos. · Está muy oscuro para mis ojos. Un poco de luz, por favor. |
| `sign.nothing` · `lost` | I cannot find a floor. Shall we go on with the picture? · Where are we? Show me the floor once more. | No encuentro el suelo. ¿Seguimos con el dibujo? · ¿Dónde estamos? Enséñame otra vez el suelo. |
| `sign.tap` · `table` · `snow` | Tap the floor, and it comes over. · Show me a table or a free spot on the floor. · Tap the glass. | Toca el suelo y vendrá. · Enséñame una mesa o un sitio libre en el suelo. · Toca el cristal. |
| `broken.title` · `words` | It does not work right now · We simply go on with the picture. | Ahora no funciona · Seguimos con el dibujo, sin problema. |

`button.table`, `sign.table` and `sign.snow` are for T-098. They are written here, so that only one task changes the two files.

## Easy to get wrong
- AR replaces only the picture: the wish of `useStage` stays, the encounter goes on, and leaving AR shows the same state again
- Apple wants that an own explanation always leads to the question of the phone: no "Not now" before `request()`, and touching beside the window asks as well. Whoever says no there is not asked again in the same moment, and loses nothing
- After `askGrownUp()` the area stays open for five minutes: `closeParentArea()` before the child gets the phone back
- Touching beside the safety sentences is a no. Read them aloud (`say`) with `readAloud` or `ageBand` `little`: dialogs do not do that by themselves
- The Mist and the true colours flash at most three times a second; with `calmMotion` they only fade. The place never jumps after a friend stands there. A tap on the floor is a pleasure, never needed
- `occlusionMode` stays off: it makes phones hot and edges ugly. AR and scanner need the same camera: never both. Keeping the phone awake belongs to the screens (T-025)
- `calm` can be false for a moment while a child turns round: only the times in step 3 close the room
- No line of a log contains a position, no picture is kept. Do not write `case 'tabletop':` before T-098: `npm run status` would count it

## Done when
- [x] Both `verify` commands are green, and `npm run e2e -- stage` shows the same encounters as before
- [x] Tests prove the order of the entrance, and that nothing opens without the safety sentences, also the second time
- [x] Looked at in both languages: searching, Mist, true colours, three friends, every sign, camera refused. Five times in and out without an error in the console, and the Mist still thins afterwards
- [ ] `npm run status -- --details`: in `room` only `tabletop` is missing, and `ar` is no longer in the list of texts
- [x] `docs/ARCHITECTURE.md` (AR replaces the stage) and G10 in `docs/COMPLIANCE.md` are up to date. A push with `[native]` builds both apps; real phones are T-005

## Where it stands
- **All nine steps are written and seen in the browser.** One engine at a time (`director.ts`, `clock.ts`, `Stage.tsx`), one encounter for both pictures (`EncounterCast.tsx`), entrance, floor and visit without
  React (`stage/ar/entrance.ts`, `floor.ts`, `room.ts`), the room itself (`RealRoom.tsx`, `RoomScene.tsx`), the hook with `RoomSigns`, `forgetPicture`, the pretend room, the words, the gallery page `room`
- Tests: `stage/room`, `stage/director`, `stage/clock`. `e2e/room.spec.ts` has fourteen tests and needs about 17 minutes on a busy computer, so take it in three parts:
  `-g "a friend in the Mist|Wick says|camera is explained|little ones"`, `-g "another app|five times|no door|grandmother"` and `-g "four-year-old|no network|on a tablet|same questions|three friends|grown-up reads once"`
- **What nobody has seen: a real phone (T-005).** Look there first at: the shadow on the floor (material `shade`), the invisible box around a friend (material `touch`: the engine of the browser draws nothing, a phone could draw a
  sheet), the 250 ms between two engines, whether the camera is on the picture of `snapshot()`, and Google's service on Android
- **Looked at by 2026-12-30-a** (played as five people in the pretend room, the native engine read beside it). Repaired, each with a test:
  - in the background the engines changed places, and an iPhone ends an app that draws there: `keepGoing(away)` in `clock.ts` waits for the return
  - a *no* in the Play Store was never heard, because its question lies above us like another app and closes the room: the hook forgets `ar.google` when the camera had not looked yet
  - on 320 x 568 only two lines of the safety sentences could be read above the button, and Google's link not at all: a question on a low phone has a small picture now, with large letters none (`Dialog.tsx`, for all questions)
  - with three friends Wick said "it comes over": `ar.sign.tapMany`
  - without bloom (slow phones, battery saver) the Mist was soot, in every encounter: `colorWriteMask` in `THROUGH`. Sprites and particles have the same illness, that is T-182
  - Five more tests: a four-year-old who drums, another app in front, large letters with a voice, no network and a camera that is allowed later, a tablet that loses sight and somebody who runs
  - Read in the engine and found right: usage pings are off, the camera stops when the view goes, the events have the shapes that we expect, the pause of 250 ms is long enough even when the old view goes slowly
- The doors in the screens and the globe on the table are T-098. The list of texts in `npm run status` shows `ar` as begun until this task is `done`
