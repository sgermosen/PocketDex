---
id: T-037
title: Draw the globe flat on phones without the 3D picture
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 12:47
by: 2026-12-30-a
needs: [T-021, T-031]
files: [apps/mobile/src/stage/flat/ (new), apps/mobile/src/stage/globe/use-map.ts (new), apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/stage/globe/GlobeScene.tsx, apps/mobile/src/stage/ar/TableGlobe.tsx, apps/mobile/src/stage/globe/Wild.tsx, apps/mobile/src/stage/globe/view.ts, apps/mobile/src/nav/Backdrop.tsx, apps/mobile/src/features/globe/GlobeScreen.tsx, apps/mobile/src/fx/painting.ts (new), apps/mobile/src/fx/RoundGlass.tsx (new), apps/mobile/src/features/place-globe/Glass.tsx, apps/mobile/src/features/place-globe/painter.ts, apps/mobile/src/features/place-globe/use-streets.ts, packages/globe/src/models/flat.ts (new), packages/globe/src/index.ts, packages/globe/test/flat.test.ts (new), apps/mobile/test/stage/flat.test.ts (new), e2e/flat-globe.spec.ts (new)]
verify: npx vitest run --project mobile stage/flat && npm run e2e -- flat-globe
parts: []
---

## Goal
When a phone cannot show the 3D picture, the game goes on in front of a painted sky. Every other screen draws its subject itself, but on the globe there is only an empty hill: no streets, no path, nobody to walk to. This task draws the
neighbourhood as a flat picture of cut felt behind the screens. Everything on it can be touched like the 3D one, so no screen has to know about it.

## Read first
- `apps/mobile/src/nav/Backdrop.tsx` (all of it): `Sky` is what such a phone shows. `apps/mobile/src/stage/director.ts`: `scene`, `margins`, `absent`, `tap()`
- `apps/mobile/src/features/globe/GlobeScreen.tsx`, the function `touched`: what every touch does
- `packages/globe/src/types.ts`: `GlobeMap`, `Neighbour`, `WellPlace`
- `apps/mobile/src/stage/globe/GlobeScene.tsx` and `Walkers.tsx`: what the 3D picture shows
- `apps/mobile/src/fx/RibbonStroke.tsx`: how this project draws with Skia (`Canvas`, `Path`, `Skia.PathBuilder.Make()`)

## What is there already
- `director.store` (zustand) goes on working without an engine: `scene` is what the front screen wants, `margins` what it covers at the edges. `director.tap(tap)` reaches every screen that listens with `useStageApi().onTap`
- `useWorld`: `map`, `pos` (metres, x east, y **north**), `headingDeg` (0 = north, clockwise), `near` (closest first, up to 190 m), `wells`, `route` (`x, y, x, y ...`, empty while standing). They change about once a second
- `freeArea(screen, margins)`, `Screen`, `Margins` in `src/stage/camera/shots.ts`; `homePlace(map)`, `gatePlace(map, home)` in `src/stage/globe/places.ts`; `themeOf(realm?)` in `src/stage/scenes/colours.ts` with `ground`, `groundAlt`, `path`, `water`, `accent`. All without the engine
- `BALANCE.reach.interactM` (45): inside of this circle somebody can be greeted. The keeper of the 3D picture sees creatures from `PEEK_M` = 85 m
- `Portrait` (`look="friend" | "shape"`, `prismatic`, `bare`), `Icon`, `Drawn` with `keeperDrawing(avatar)`, `shadow`, `highlight`, `mix` from `src/ui`. Icons `mist`, `stage-well`, `slot-lantern`, `tab-saga`
- All browser tests with `/?sky` run on this phone "without a 3D picture". So the pictures of every test on the globe get better with this task

## Steps
1. **One truth for both pictures.** Move `useMap` (with its `meadow`) from `MapLayer.tsx` to `stage/globe/use-map.ts`, because `MapLayer.tsx` pulls in the engine. Move `PEEK_M` from `Wild.tsx` to `stage/globe/view.ts` and export it.
2. **`flat.ts`**, pure, no React:
   ```ts
   /** scale = points per metre. x, y = where `middle` lies on the screen. */
   export interface FlatView { scale: number; x: number; y: number }
   export function flatView(kind: 'follow' | 'overview', screen: Screen, margins: Margins, radiusM: number): FlatView;
   export const toScreen = (view: FlatView, middle: Vec2, pos: Vec2): { x: number; y: number };
   export const toMap = (view: FlatView, middle: Vec2, point: { x: number; y: number }): Vec2;
   /** Only what touches the square around `middle`: a whole town is too much to draw while walking. */
   export function cut(map: GlobeMap, middle: Vec2, halfM: number): Pick<GlobeMap, 'roads' | 'parks' | 'water'>;
   export interface FlatThing { tap: StageTap; pos: Vec2; points: number }
   /** The closest thing under the finger, otherwise the ground. */
   export function flatTap(point: { x: number; y: number }, things: readonly FlatThing[], view: FlatView, middle: Vec2): StageTap;
   ```
   - `follow`: middle = the keeper, in the middle of `freeArea`. `scale` = min(free width, free height × 1.4) / 2 / 95, never below 1.4 or above 3: whoever peeks out fits beside the keeper
   - `overview`: middle = (0, 0). The whole globe fits: 0.94 × min(free width, free height) / 2 / `radiusM`
   - `cut`: the box around every road and outline is worked out once per map (a `WeakMap`), then compared. `flatTap`: `points` = radius of the drawing, at least 28; two under one finger → the closer one; `ground` carries `pos`
3. **`FlatGlobe({ screen, scene, margins })`**, three layers in one `View` with `aria-hidden`:
   - **Ground**, one Skia `Canvas` with `pointerEvents="none"`: outside of the globe `shadow(theme.ground, 0.35)`, a circle of `radiusM` in `theme.ground`, parks in `groundAlt`, water, then the roads: `path` 3 m wide, `street` 7 m, `major` 10 m, but never thinner than 1.2 points, round caps and joins. Below each group the
     same shape once more in `shadow(...)`, 1 m to the south: that makes it felt. `Group` with the transform `translateX, translateY, scale, scaleY: -1`. The cut is half a screen plus 50 m wide in each direction; build its paths again
     only when the keeper is more than 40 m away from its middle. In `overview` all of the map, once
   - **Things**, one `Animated.View` that carries all of them and moves as a whole: `near` within the screen, at most 12, the closest drawn last. Within `PEEK_M` a `Portrait` of 56 points, `friend` when `album[speciesId].purified > 0`, else `shape`; further on the icon `mist`, 36 points. `hidden` = a small white heap (a `View` with two round upper
     corners), without a name and without a tap. Wells `stage-well` 48, at half strength while `restsUntil` is set. `slot-lantern` 48 at home, `tab-saga` 48 at the gate, dots along `route`
   - **Keeper**, `Drawn` 60 on a white disc in the middle, with a small drop below it that turns with `headingDeg`; around it a soft ring of `interactM`; the buddy as a `Portrait` of 40 points at its side. In `overview` only the keeper, 40 points, at its place
4. **Moving.** `useWorld.subscribe` → shared values for x and y, `withTiming` of 900 ms, linear. With `settings.batterySaver` it jumps. More than 60 m at once → jump. No render of React for a new position: only `near`, `wells`, `map` and a new cut render.
5. **Touching.** `useTapGesture` as in `src/stage/Fingers.tsx` over the whole picture → `flatTap` → `director.tap`. No dragging, no zoom, north is up. The drawing under the finger hops (`glide`, scale 1.15 and back), before the screen answers.
6. **`Sky`** in `Backdrop.tsx` gets `covered`. When it is not covered and `director.store` has a scene of the kind `globe`, it draws `FlatGlobe` over the sky, with `FadeIn` of 300 ms per view; `pointerEvents` of `Sky` becomes `box-none`. No outing → over everything a night in `rgba(23,26,58,0.42)`.
7. **`GlobeScreen.tsx`**: `instead` goes away. The big portrait would now sit on top of the keeper. The `Portrait` in its panel stays.

## Easy to get wrong
- **No position leaves the drawing**: no log, no error message, no text with a place or a direction. The picture is not saved anywhere
- **Everything stays usable without this picture.** It is silent for screen readers, because the panel says the same in words. No test may need a tap on it, except the ones of this task
- y points to the north: a well with a larger `y` is higher on the screen. The first unit test
- Never show the feeling of a creature or the name of one that was not met: that is the first question of the meeting. What hides under snow is a surprise
- A `Canvas` as large as the whole globe would need gigabytes. It is as large as the screen, the drawing moves inside of it
- `Backdrop` is the lowest layer of the app. When `FlatGlobe` throws, the painted sky stays: a boundary like `OrSky` in the same file, whose answer is nothing. Not `<Careful>`: that one covers everything with a page. Try it with a road
  that has no points
- The other scenes (encounter, garden, match) stay as they are: their screens draw their subject with `useStageMissing()`

## Done when
- [ ] `flat.test.ts`: there and back again (`toMap(toScreen(p)) = p`) for both views; north is up; on 320 and 820 points a creature at 85 m to the side is on the screen; `cut` keeps a road that only crosses the square and drops one far away; `flatTap` with two close together, with a heap of snow, on the bare ground
- [ ] e2e `flat-globe`: `g.call('snoozle')`, then a mouse click on the drawing says hello, the same as the button; a click on a well opens it; in stroll mode a click on the ground starts walking; a click on the lantern asks whether to go home
- [ ] Pictures at `small`, `phone` and `tablet`: asleep; walking on the meadow; walking in the invented town of the tests (`await g.place(400)`); a heap of snow in the globe `snowdrift-lane` (rule
      `snowfall`; the test sets `realm` and `realms['snowdrift-lane'].unlocked` of a guest in `g.stores.game`). Looked at
- [ ] `npm run e2e -- globe` and `-- outing` are still green, and do not need noticeably longer than before
- [ ] `npm run check` is green

### Seen from outside
- From 2026-12-30-a: on 320 x 568 without the 3D picture, the round portrait of a creature (`Instead` in `OnStage.tsx`) lies half behind the round buttons at the right. It needs the room that the scene leaves free, not the middle of the screen
- **Seen from outside** (2026-12-29-a, 13:07 UTC), **quickly, please: every browser test that shows the home screen is red with it.** `FlatGlobe.tsx`, `Ground`: `<Canvas style={[...]}>`. On the web Skia spreads this style into the one of a `div` (`Platform.web.tsx`), so a list becomes the keys 0 and 1:
  *Failed to set an indexed property [0] on 'CSSStyleDeclaration'*, and then *The flat globe broke: TypeError*. Way out: `StyleSheet.flatten([...])`. All other canvases of the app get one plain object. Seen in `e2e/pairing.spec.ts` with the state of 13:01. → Repaired by 13:10, thank you
- **Seen from outside** (2026-12-29-a, 13:06 UTC, from the lane of T-062): in the browser the picture breaks since 12:58, and with it every test that has a globe behind its page (`e2e/place-globe.spec.ts`, both tests with a camera: *Failed to set an indexed property [0] on 'CSSStyleDeclaration'*, then *The flat globe broke: TypeError*).
  `FlatGlobe.tsx:206` gives `<Canvas>` a list of styles, and the one for browsers spreads it into a plain `div` (`Platform.web.tsx` of Skia). `style={StyleSheet.flatten([...])}` is enough: tried at 13:11 in a build of our own, `place-globe.spec.ts:698` is green with it. Until then every test that begins at the globe is red, for everybody and on GitHub

## Where it stands
Built, and since 13:05 UTC in the browser for the first time. All small moves (`use-map.ts`, `PEEK_M`, `instead`) are done.

- `packages/globe/src/models/flat.ts`: the pattern of each realm as flat pieces, the same as on the 3D ground (`theme.floor`), and the trees
- `apps/mobile/src/stage/flat/`: `flat.ts` (view, cut, finger), `things.ts` (who stands where), `ground.ts` (the painter), `place.ts` (what moves), `FlatGlobe.tsx`, `Ball.tsx` (glass and foot while asleep), `Thing.tsx`, `Keeper.tsx`
- `fx/painting.ts` and `fx/RoundGlass.tsx` belong to this picture and to the map of the grown-ups (`features/place-globe`)

Next: look at the pictures of `npm run e2e -- flat-globe`, repair what they show, then `-- globe`, `-- outing`, `-- place-globe`, and `npm run look -- phone -g "without 3D: globe-walk|globe-evening"`.

**Seen from outside (2026-12-30-a, 13:09 UTC): the flat globe broke in the browser, in every test without the 3D picture** (`e2e/globe.spec.ts`, *waits for somebody who is riding*): "The flat globe broke: TypeError: Failed to set an indexed property [0] on 'CSSStyleDeclaration'". The `Canvas` of Skia spreads
its style in a browser (`Platform.web.js`), so a list of styles becomes the keys 0 and 1. Repaired in `FlatGlobe.tsx` with `StyleSheet.flatten`; every other `Canvas` of the app gets one object, too. Please look at the console in your own first run: `game.trouble` shows such things.
