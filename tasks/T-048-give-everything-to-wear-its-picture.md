---
id: T-048
title: Give everything to wear its own picture, and let every glass and every ribbon be seen
phase: 1
tier: sonnet
size: L
area: app
status: taken
since: 2026-12-30 01:00
by: 2026-12-30-a
needs: [T-021]
files: [apps/mobile/src/stage/globe/frost-face.ts (new), apps/mobile/src/stage/look/shaders.ts, apps/mobile/src/stage/keeper/keeper.ts, apps/mobile/src/stage/keeper/dressed.ts, apps/mobile/test/stage/keeper.test.ts, apps/mobile/src/stage/keeper/hats.ts, apps/mobile/src/stage/keeper/things.ts, apps/mobile/src/stage/keeper/clothes.ts, apps/mobile/src/stage/look/Air.tsx, tools/tsconfig.json, tools/test/bundle-assets.test.ts, docs/guides/ADD_ITEMS_AND_QUESTS.md, apps/mobile/src/ui/game/CosmeticPicture.tsx (new), apps/mobile/src/ui/icons/cosmetics.ts (new), apps/mobile/src/ui/icons/clothes.ts, apps/mobile/src/ui/index.ts, tools/cosmetic-pictures.ts (new), tools/bundle-assets.mjs, package.json, .github/workflows/assets.yml, apps/mobile/src/stage/globe/glass.ts (new), apps/mobile/src/stage/globe/Around.tsx, apps/mobile/src/stage/globe/GlobeScene.tsx, apps/mobile/src/stage/scenes/TitleScene.tsx, apps/mobile/src/fx/ribbon-look.ts (new), apps/mobile/src/fx/RibbonStroke.tsx, apps/mobile/src/fx/star.ts, apps/mobile/src/fx/index.ts, apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/features/gallery/pages/Cosmetics.tsx (new), apps/mobile/src/features/gallery/pages/Effects.tsx, apps/mobile/test/ui/cosmetics.test.ts (new), e2e/cosmetics.spec.ts (new), docs/ARCHITECTURE.md, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile ui/cosmetics && npm run assets:cosmetics && npm run e2e -- cosmetics
parts: []
---

## Goal
The game has 71 things to wear and to hold. Today a shelf with five hats would show the same hat five times, because there is only one icon per drawer. Five kinds of glass around the globe and seven ribbons can be earned or bought, some of them for real money, and
**hardly anybody ever sees them**: no code reads `equipped.globe`, and a ribbon shows two of its colours at the lantern, but never in the hand while it is tied. The `supporter-pack` for real money holds the starry glass and the rainbow ribbon: that is not fair to anybody. Afterwards everything looks like what it says.

## Read first
- `packages/content/src/cosmetics.ts`: 50 looks are models (`style.model`), 21 are effects (`style.fx`, `style.colors`)
- `apps/mobile/src/stage/globe/Trail.tsx`: `LOOKS` and `useLook()`. Footprints do it right already; glass and ribbon get the same pattern
- `apps/mobile/src/stage/keeper/keeper.ts`: `keeperFigure`; `hats.ts`: `HATS`, `hatStand`; `things.ts`: `PACKS`, `LANTERNS`. `apps/mobile/test/stage/keeper.test.ts` shows that they run in plain Node
- `packages/creature-factory/src/node/pages.ts`: `PagePool`; `src/page/portrait.ts`: `Shot`. `tools/bundle-assets.mjs`: `collect`

## What is there already
- `usePicture(id)` from `ui/bridge.ts` gives the picture with this name as soon as the app has one, else null. `Drawn { drawing, size }` in `Portrait.tsx` shows a `Drawing` (marks on a grid of 48 x 48, `ui/icons/draw.ts`: `tone(hex)`, `solid`, `stroke`,
  `leaf`, `star`, `heart`, `oval`, `place`). `slotIcons['slot-hat']` and so on in `ui/icons/clothes.ts`
- `pool.run('portrait', glbInBase64, { size, yaw, pitch }, false)` photographs any GLB in the light of all stickers, cuts the border away and answers with a transparent WebP. It needs `extras.bounds` in the file, and `GlbDocument.extras` can carry it
- The colour of the glass is the uniform `stage_glass` (rgb 0 to 1, a = how dense) of the materials `glass` (whole snow globe, seen from far) and `dome` (edge, seen from near). `paint(name, uniform, value)`, `painted(name, uniform)`, first value
  `[0.85, 0.93, 1, 1]`. `Air { kind: 'leaves' | 'stars' | 'snow' ..., room, size, amount }` lets things float
- `RibbonStroke { points, colour, width, sparkles }` draws in worklets on the UI thread; `strip(path, run, from, to)` fills a part of its width. The lantern of the keeper already wears the ribbon in its two colours (`stage/keeper/dressed.ts`)
- fx of the ribbons: `plain notes gold embers hearts rainbow`; of the glasses: `clear tint leaves frost aurora stars`; of the footprints: `leaves bubbles notes stars rainbow paint embers`

## Steps
1. **`CosmeticPicture.tsx`**, exactly like this. The stall (T-049) and the wardrobe (T-045) need it: whoever is first creates this file, with ``cosmeticDrawing = ({ slot }) => slotIcons[`slot-${slot}`]`` as a start, exports it from `ui/index.ts` and adds its row to section 9 of the guide.
   ```tsx
   /** A hat, a lantern, a ribbon...: the rendered picture, or a drawn one until there is one. Decoration: the parent has the label. */
   export const CosmeticPicture = memo(function CosmeticPicture({ cosmetic, size = 64 }: { cosmetic: CosmeticDef; size?: number }) {
     const source = usePicture(cosmetic.id);
     const drawing = useMemo(() => (source ? null : cosmeticDrawing(cosmetic)), [source, cosmetic]);
     if (!source) return <Drawn drawing={drawing!} size={size} />;
     return <Image source={source} style={{ width: size, height: size }} contentFit="contain" />; // expo-image
   });
   ```
2. **`ui/icons/cosmetics.ts`**, pure: `cosmeticDrawing(cosmetic: Pick<CosmeticDef, 'slot' | 'style'>): Drawing`. Models: the icon of the drawer. Effects are drawn from their `colors` and never get a rendered picture:
   - ribbon: the bow of the drawer in both colours (turn `slots.ribbon` in `clothes.ts` into a function `bow(main, knot)`), rainbow in five stripes; beside it one note, spark, ember or heart for its fx
   - trail: three marks on the way up, their colours take turns as in `Trail.tsx`: leaf, bubble, note, star, dot, shoe print, ember
   - globe: a ball of glass on its foot in the first colour, rim in the second: leaves inside, a frost flower at the bottom, two green bands, small stars on dark blue
3. **`tools/cosmetic-pictures.ts`** (`npm run assets:cosmetics`, run with `tsx`): for every look with `style.model`
   - hat, pack, lantern: `const kit = modeller(); HATS[id](hatStand(kit, [0, 0, 0], 0.5, 0)); kit.document(id)`, in the same way with `PACKS` and `LANTERNS`
   - outfit: `keeperFigure({ avatar: DEFAULT_AVATAR, equipped: { outfit: id } })`, because clothes without somebody inside look like a puddle
   - `document.extras = { bounds: { min, max } }` from `meshes[].parts[].positions`, `writeGlb`, then the portrait with `size: 256, yaw: -22, pitch: 12` (backpacks `yaw: 158`, we want to see their back) → `build/assets/cosmetics/<id>.webp`
   - `build/assets/cosmetics/index.json` remembers the hash of each GLB: what has not changed is not drawn again. Ids that are gone are deleted. One `PagePool` with one page, closed in `finally`
4. **Into the app:** `collect()` in `bundle-assets.mjs` adds `build/assets/cosmetics/*.webp` to `images` when the folder is there. `package.json`: `assets` = `assets:cosmetics`, then creatures, then sounds. `assets.yml`: add `apps/mobile/src/stage/keeper/**` and
   `apps/mobile/src/stage/clay/**` to the key of the cache. Afterwards `node tools/bundle-assets.mjs`, and `usePicture('hat-sun')` finds it.
5. **Gallery page `cosmetics`**: all 71 in groups per drawer, `CosmeticPicture` 72 with the name. **Look at every single one**: turn or tilt what cannot be recognised (a small table `{ [id]: Shot }` in the tool).
6. **`glass.ts`**, pure: `glassOf(style | undefined)` → `{ rgb, dense, inside: { kind, amount } | null, second: rgb | null }`: tint = mix of both colours; frost = denser (`a` 1.6) and `snow`, very little; leaves and stars = `Air` inside the glass; aurora = `second`, swings slowly between both
   colours (nine seconds, calm mode: stands still in the middle). There is a `glassOf(radiusM)` in `view.ts` already: choose another name, `glassLook`.
7. `SnowGlobe` and `Edge` get `look` as a prop. `GlobeScene` reads `equipped?.globe` as `Trail.tsx` reads the footprints. One effect paints `glass` and `dome`, also for the classic glass. `TitleScene` paints `glass` warm in every frame and nobody sets it back:
   remember `painted('glass', 'stage_glass')` when it begins, paint it back when it ends.
8. **`ribbon-look.ts`**, pure: `ribbonLook(style | undefined)` → `{ colour, shine, tints?, spark: 'star' | 'note' | 'ember' | 'heart', many }`. `RibbonStroke` gets the optional prop `look`; without it nothing changes. rainbow = five strips side by side, gold = twice as many sparks, embers = they
   rise, notes and hearts = own small shapes as worklets beside `star()` in `star.ts`. The gallery page `effects` → `Draw` gets a row of `IconButton`s, one per ribbon.
9. **Hand it on**: is `src/meet/RibbonBoard.tsx` (T-033) there already, give it `look={ribbonLook(...)}` from `player.wardrobe.equipped.ribbon`, and its first colour to the cue `trueColours`. If not, write one line about it into *Where it stands* of T-033.
10. Tests. Unit, over `rawContent.cosmetics`: every look has a drawing, no two effects of a drawer have the same one, no two glasses the same values, no two ribbons the same look, every `fx` of the content is known. `e2e/cosmetics.spec.ts`: gallery page `cosmetics` in all
    sizes; with `stage: true` the overview of the globe with `globe-berry`, `-autumn`, `-frosted`, `-aurora`, `-starry` (`g.give([{ type: 'cosmetic', id }])`, `g.run({ type: 'wardrobe.equip', slot: 'globe', id })`, `g.scene({ kind: 'globe', view: 'overview' })`).
11. Guide (`docs/guides/ADD_A_SCREEN.md`), section 9: one row for `CosmeticPicture`, if nobody has written it yet, and `look` in the line about `RibbonStroke`.

## Easy to get wrong
- **Do not touch `packages/creature-factory/src/page/`, `src/export/` or anything they import.** Its hash is part of the key of every model: one changed letter builds all creatures again, about four minutes
- `tools/` may import from `apps/mobile/src/stage/keeper` and `clay` (plain TypeScript), but not `dressed.ts`: it needs the services of the phone
- Glass must stay glass: through all five one can still read the map. Dark blue is a tint, not a wall. Compare with the clear one
- `useLook()` with a new object in every render restarts effects: select the id and the style, then `useMemo`
- The app grows by all pictures together: at most 1 MB. 256 points are enough
- A look that this version does not know (new content from the server) falls back to the icon of its drawer and to the clear glass, never to a crash

## Done when
- [x] Each of the 71 can be told apart at 60 points, looked at in the gallery on `phone` and `small`
- [ ] The five glasses and the seven ribbons were seen in the real scene and in the hand; calm mode stands still (glasses, ribbons and calm mode: seen. In the real encounter the ribbon is not wired yet: T-175)
- [x] A fresh copy without `npm run assets` shows the drawn icons and no errors
- [ ] `npm run check` is green, and `docs/ARCHITECTURE.md` names `assets:cosmetics` where it explains how models and stickers are made (the document does; the whole check was not run by the builder)

## Where it stands
**Works:** steps 1 to 8, 10 and 11; step 9 is handed on. `CosmeticPicture` with 50 rendered pictures (0.4 MB) and 21 drawn effects, `npm run assets:cosmetics`, the gallery page `cosmetics`, the five glasses in the overview and at our own edge, the ribbons in the gallery page `effects/ribbon`, unit tests and
`e2e/cosmetics.spec.ts`.

**Missing:** the encounter does not hand the ribbon on yet. T-033 was still in work on another machine, so nobody wrote in its files: [T-175](T-175-tie-the-own-ribbon-around-a-friend.md) says what to do, about eight lines.

**Looked at by 2026-12-30-a** (somebody who did not build it), all 71 at 60 points, all glasses on phone, small, tablet and at our own edge, all ribbons, the keeper from all sides and in the wheelchair. Changed:
- **Could not be recognised, built again:** the space helmet was a desk (now a box with a round window, foil and tape), the snowsuit a second jumper (quilted, with zip and hood), the seashell a stacking toy (a rolled-up shell), the *Boot* Lighthouse had no boot, the horses of the carousel were
  white eggs, the heart on the thank-you hat stood upside down, the stargazer looked like the keeper's coat (violet, with moon and stars), pyjama stars were dots
- **Too pale on paper:** chef's hat and cloud have blue shadows now. **Loose parts:** visor of the captain, arm of the teddy, staves of the firefly jar, ragged spots of light on four lanterns
- **In the glass:** the window in it was a white board when the glass was dense and covered the streets (`shaders.ts`); leaves of the autumn glass are red and gold instead of the colour of the ground; somebody has drawn a face on the frosted one, as its description says
- **In the hand:** notes, hearts and sparks have a light edge, so they are seen on every sky; gold gleams instead of being brown. The rainbow ribbon shows all five colours on the lantern, not two
- A picture that cannot be opened shows its drawing, not an empty plate. The tests use the real home screen now: the scene without its screen had the globe hidden behind the bubble

**Missing, both for a reason outside of this task:** the ribbon in the real encounter (T-175 waits for T-033, which somebody else has taken), and one whole `npm run check` (with many people in one folder only the lead runs it).

**Nobody has seen on a real phone** the leaves, stars, snow and the face in the glass: the particles hang below a node that shrinks with the distance (`Around.tsx`), look at their size there.

### Decisions
- **Outfits without head and hands**, and from a tall figure: on a plate the head took more room than the coat. The lantern is taken out of the picture as well
- **Hats, backpacks and lanterns are built where they are worn and only then moved to the middle** (`cosmetic-pictures.ts`), so a pattern is the same as on the keeper
- **The light in a lantern is darker in the picture than on the phone.** In a bright studio it was a pale spot
- **Small repairs of the models in `stage/keeper`**, because the pictures showed them: handles of nine lanterns ended in the air, knitted brims and collars had a slit, patterns of lanterns turned around the keeper instead of the lantern (the quilt had no patches), and the leaf looked like a melon
- **Coloured glass is much denser than step 6 said** (2.6 to 3.8 instead of 1.6): with 1.6 berry and clear could hardly be told apart. The limit in the unit test went from 0.12 to 0.2 with it. Its middle is still 81 % clear or more
- **Close to our own edge the glass is only coloured, never denser, and always light** (`edgeLight`): dark blue lay over the map like dirt
- **Leaves in the autumn glass have their own strong colours** (`Air` has `colors` now): orange ones were lost over an orange globe
